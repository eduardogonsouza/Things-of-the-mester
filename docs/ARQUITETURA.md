# Arquitetura

## 1. Visão técnica

O projeto é uma aplicação de página única escrita em React 19 e TypeScript. Vite fornece o servidor de desenvolvimento e a compilação. A interface reutilizável utiliza shadcn/ui sobre Base UI e Tailwind CSS. A mesa interativa é desenhada em Canvas por Konva e `react-konva`; um segundo Canvas transparente, gerenciado por PixiJS, desenha os efeitos visuais. O catálogo extenso da biblioteca usa `@tanstack/react-virtual`.

Não existe camada de servidor. Modelo, interface, persistência e sincronização local são executados no navegador.

## 2. Fluxo principal

```text
index.html
  -> src/main.tsx
     -> App
        |-> EditorApp, na rota comum
        `-> PlayerView, quando a consulta contém view=players

EditorApp
  |-> estado TabletopDocument
  |-> TabletopStage
  |-> Inspector, ObjectInspector e bibliotecas de tokens/objetos
  |-> IndexedDB, com fallback para localStorage
  `-> BroadcastChannel para a janela dos jogadores
```

O componente `EditorApp` concentra o estado da mesa e aplica alterações imutáveis. Antes de cada atualização persistível, a projeção da cena ativa é sincronizada com a entrada correspondente em `scenes`. A troca de cena realiza o processo inverso e projeta o conteúdo selecionado nos campos de trabalho do documento.

## 3. Responsabilidades dos módulos

| Módulo | Responsabilidade |
| --- | --- |
| `components/ui/*` | Fontes dos componentes do shadcn/ui instalados pelo CLI. |
| `lib/utils.ts` | Composição de classes usada pelos componentes do shadcn/ui. |
| `components.json` | Configuração do registro, aliases e tema do shadcn/ui. |
| `src/main.tsx` | Inicialização da raiz React e carregamento dos estilos. |
| `src/App.tsx` | Estado do editor, histórico, comandos, painéis, arquivos, cenas, tokens e objetos. |
| `src/PlayerView.tsx` | Visualização restrita dos jogadores e recepção das atualizações locais. |
| `src/components/TabletopStage.tsx` | Renderização Canvas, transformação do viewport, tokens, objetos, grade, névoa e medições. |
| `src/components/PixiEffectsOverlay.tsx` | Canvas PixiJS transparente, sincronização do viewport e ciclo dos renderizadores de efeitos. |
| `src/components/EffectsPanel.tsx` | Inclusão, configuração, posicionamento e remoção dos efeitos da cena ativa. |
| `src/effects/*` | Fábrica e renderizadores animados dos 16 tipos de efeito visual. |
| `src/hooks/usePixiApp.ts` | Inicialização, redimensionamento e descarte seguro da aplicação PixiJS. |
| `src/components/TokenLibraryPanel.tsx` | Catálogo virtualizado, pesquisa e edição dos modelos reutilizáveis de token. |
| `src/components/ObjectLibraryPanel.tsx` | Catálogo, pesquisa, edição e colocação das definições reutilizáveis de objeto. |
| `src/components/ObjectInspector.tsx` | Aparência, dimensões, posição, ordem compartilhada e visibilidade da instância selecionada. |
| `src/components/Icons.tsx` | Ícones vetoriais usados pela interface. |
| `src/model.ts` | Tipos, valores padrão, identificadores, cenas, normalização e limites dos dados. |
| `src/storage.ts` | Leitura, gravação e exclusão no IndexedDB ou `localStorage`. |
| `src/files.ts` | Validação de imagens, leitura de arquivos e importação ou download de JSON. |
| `src/liveSync.ts` | Contratos das mensagens e criação do canal de comunicação. |
| `src/useLoadedImage.ts` | Conversão de Data URL em imagem utilizável pelo Canvas. |
| `src/useRenderableImage.ts` | Decodificação, composição e reprodução dos quadros GIF usados por tokens. |
| `src/styles.css` | Tema, componentes, responsividade e estados visuais. |
| `src/styles/menu-layout.css` | Posicionamento flutuante e agrupamento estrutural dos menus da mesa. |
| `scripts/smoke.mjs` | Teste de fluxo completo em um navegador instalado localmente. |

## 4. Estado e histórico

`TabletopDocument` é a fonte de verdade do editor. `tabletopRef` mantém a versão corrente para callbacks estáveis, enquanto o estado React solicita a renderização.

A função central de alteração:

1. recebe o documento atual;
2. calcula o candidato;
3. atualiza `updatedAt`;
4. sincroniza a cena ativa;
5. registra o documento anterior no histórico, quando solicitado;
6. limpa a fila de refazer e publica o novo estado.

O histórico mantém até 60 documentos anteriores. Um orçamento adicional de mídia impede que versões antigas de imagens incorporadas ultrapassem 160 MiB estimados; uma mesa que já exceda esse valor continua funcionando, mas não acumula snapshots para desfazer até voltar ao limite. Algumas alterações contínuas, como digitação e pré-visualização do movimento, evitam criar uma entrada para cada evento.

## 5. Renderização da mesa

`TabletopStage` separa o conteúdo em camadas do Konva:

- fundo e imagem do mapa;
- linhas da grade;
- pilha compartilhada de tokens e objetos, ordenada por `stackOrder`, e transformadores da seleção;
- traços da caneta de anotação;
- névoa de guerra;
- indicação temporária de medição.

As coordenadas do documento pertencem ao mundo fixo de 1.600 por 1.000 unidades. O viewport converte essas coordenadas em posição e escala do Canvas. O ajuste inicial pode conter ou cobrir a área disponível; a tela dos jogadores usa cobertura.

A névoa revelada usa composição `destination-out`, enquanto a névoa adicionada usa `source-over`. Retângulos e elipses são calculados a partir de dois pontos; o pincel conserva uma sequência de pontos.

A ferramenta **Caneta** grava traços livres (`DrawStroke`) com cor e espessura próprias em `drawings`, projetados e sincronizados da mesma forma que a névoa. A camada de desenhos fica abaixo da névoa, então marcações sobre áreas ocultas continuam invisíveis aos jogadores até a área ser revelada. O traço em andamento é replicado aos jogadores em tempo real pelo mesmo canal de overlay usado pela névoa e pela medição.

Cada instância de objeto referencia uma definição em `objectLibrary`. A definição mantém a imagem uma única vez; a instância conserva posição, dimensões, rotação, opacidade, espelhamento, visibilidade, bloqueio e ordem visual. Essa separação evita duplicar a mesma Data URL quando o mestre espalha várias cópias de um elemento pela cena.

### 5.1 Camada de efeitos PixiJS

`TabletopStage` mantém o Canvas Konva no nível visual 1 e monta `PixiEffectsOverlay` no nível 2. O overlay cobre a mesma área, tem fundo transparente e usa `pointer-events: none`; clique, arraste, roda, toque e pinça continuam sendo processados exclusivamente pelo Konva.

`useLoadedImage` mantém um cache com contagem de referências, de modo que mapa, objetos e tokens com a mesma fonte compartilhem a imagem decodificada enquanto estiverem montados. Para GIFs, `useRenderableImage` mantém uma única reprodução por fonte: usa a decodificação incremental nativa por WebCodecs quando disponível e um fallback compartilhado com orçamento de memória nos demais navegadores. Os quadros deixam de ser descomprimidos integralmente e repetidos dentro do heap JavaScript para cada instância ou prévia.

O overlay contém um `Container` de mundo. A posição e a escala desse container recebem os mesmos valores `{x, y, scale}` do viewport Konva, de modo que efeitos localizados permanecem presos às coordenadas da cena durante pan e zoom. O próprio elemento do overlay recorta o conteúdo que sair da área visível.

Cada efeito habilitado cria um container especializado:

- `rain`: linhas inclinadas que caem e são recicladas;
- `snow`: círculos com queda lenta e oscilação senoidal;
- `fire`: brasas ascendentes locais ou distribuídas na base;
- `smoke`: círculos grandes com blur e deriva orgânica;
- `sparkle`: pontos pulsantes com composição aditiva;
- `light`: círculos concêntricos com composição aditiva e flicker.
- `embers`: faíscas leves que sobem e deixam pequenos rastros;
- `fireflies`: luzes errantes com movimento orgânico e pulso irregular;
- `dust`: partículas suspensas com deriva lenta;
- `leaves`: folhas geométricas que caem, giram e oscilam;
- `bubbles`: círculos ascendentes com reflexo interno;
- `lightning`: descargas ramificadas, intermitentes e aleatórias;
- `aurora`: faixas celestes ondulantes com composição aditiva;
- `portal`: anéis segmentados, núcleo pulsante e partículas orbitais;
- `ripple`: ondas circulares que se expandem e desaparecem;
- `bats`: silhuetas com asas animadas em movimento de enxame.

O ticker da aplicação chama `updateEffects` a cada quadro. Cada renderizador mantém partículas em estruturas simples e redesenha um único `Graphics`, reduzindo o número de objetos Pixi. A densidade cai automaticamente em telas estreitas, ponteiro por toque ou CPUs com poucos núcleos.

`usePixiApp` inicializa o renderer WebGL de forma assíncrona, limita a densidade a 2×, redimensiona sem recriar a aplicação e destrói Canvas, stage e recursos ao desmontar. Se a inicialização falhar, a mesa Konva permanece funcional sem o overlay.

### 5.2 Virtualização da biblioteca

A biblioteca aceita até 1.000 itens. O catálogo divide os itens filtrados em linhas responsivas e entrega essas linhas ao TanStack Virtual. Somente as linhas visíveis e três linhas de `overscan` em cada direção são montadas no DOM. Cada linha usa uma chave derivada do identificador persistente do primeiro item e é medida após a renderização, permitindo que mudanças responsivas de altura permaneçam corretas.

A virtualização reduz o número de elementos React e nós DOM, mas não remove do documento as imagens ou metadados dos tokens. As imagens incorporadas como Data URL continuam ocupando memória e espaço no armazenamento enquanto fizerem parte da mesa.

## 6. Persistência

O banco IndexedDB usa:

- nome: `things-of-the-mester`;
- versão: `1`;
- object store: `tabletop-documents`;
- chave: `active`.

Se o IndexedDB estiver indisponível ou falhar, o aplicativo usa a chave `things-of-the-mester:tabletop:v1` no `localStorage`. Antes de salvar e depois de ler, o documento passa pela normalização do modelo.

O editor aguarda 450 ms após a alteração antes de gravar. Esse atraso reduz gravações durante mudanças sucessivas.

## 7. Sincronização local

O canal `mester-tabletop-live-v1` transporta quatro tipos de mensagem:

| Tipo | Conteúdo | Finalidade |
| --- | --- | --- |
| `ready` | sem dados adicionais | A tela dos jogadores solicita o estado corrente. |
| `state` | documento completo | Atualiza cena, propriedades e conteúdo. |
| `token-move` | identificador, X e Y | Atualiza o arraste antes da próxima persistência completa. |
| `object-move` | identificador, X e Y | Atualiza o arraste de um objeto antes da próxima persistência completa. |
| `viewport` | X, Y e escala | Sincroniza a visualização quando a opção está ativa. |

Na ausência de `BroadcastChannel`, `PlayerView` consulta o armazenamento a cada 1.500 ms. Quando o canal está disponível, o polling permanece desligado e os estados completos enviados pelo editor são agrupados em uma janela curta; movimentos ao vivo continuam usando mensagens pequenas por quadro. Esse mecanismo é uma contingência local, não um protocolo de rede.

## 8. Importação e defesa de dados

Arquivos externos são tratados como não confiáveis. A normalização:

- força as dimensões fixas do mundo;
- limita números a intervalos aceitos;
- valida cores hexadecimais e Data URLs de imagens suportadas;
- limita coleções e tamanhos de texto;
- cria identificadores únicos quando necessário;
- descarta registros estruturalmente inválidos;
- remove referências a itens inexistentes da biblioteca.

Essa validação protege o funcionamento do editor, mas não substitui controle de acesso: qualquer arquivo importado deve ser considerado conteúdo fornecido pelo usuário.

## 9. Compilação

O TypeScript usa modo estrito, alvo ES2022, resolução de módulos para bundlers e emissão desativada. O Vite produz blocos manuais separados para React, para o Canvas interativo (`konva` e `react-konva`) e para a camada de efeitos (`pixi.js` e pacotes `@pixi`).

O servidor de desenvolvimento usa a porta 5173; a pré-visualização usa a porta 4173. Ambos escutam em `0.0.0.0`.
