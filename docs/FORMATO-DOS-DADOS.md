# Formato dos dados

## 1. Documento principal

O arquivo exportado representa `TabletopDocument` e usa `version: 2`.

```json
{
  "version": 2,
  "title": "Nome da mesa",
  "world": { "width": 1600, "height": 1000 },
  "background": {},
  "grid": {},
  "objects": [],
  "tokens": [],
  "fog": { "baseHidden": false, "strokes": [], "exploration": false, "explored": [] },
  "drawings": [],
  "templates": [],
  "lighting": { "darkness": 0, "color": "#050914" },
  "audio": { "trackId": null, "volume": 1 },
  "scenes": [],
  "activeSceneId": "scene-...",
  "tokenLibrary": [],
  "objectLibrary": [],
  "audioLibrary": [],
  "updatedAt": "2026-08-03T12:00:00.000Z",
  "initiative": { "combatants": [], "round": 1, "currentTurnIndex": 0 },
  "playerSceneId": null
}
```

Os campos `background`, `grid`, `objects`, `tokens`, `fog`, `drawings`, `templates`, `lighting` e `audio` na raiz são a projeção da cena ativa. Eles coexistem com `scenes` para facilitar a edição. O aplicativo mantém a projeção e a cena ativa sincronizadas antes de salvar alterações.

O campo `initiative` pertence ao documento, não à cena: a ordem de combate é uma só para a mesa inteira e não muda ao trocar de cena.

`playerSceneId` fixa qual cena a tela dos jogadores exibe. Com `null`, ela acompanha `activeSceneId`, isto é, segue o mestre. Com o id de uma cena, os jogadores continuam nela mesmo enquanto o mestre edita outra. A normalização descarta o valor se ele não corresponder a nenhuma cena existente.

## 2. Fundo

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `color` | string | Cor hexadecimal no formato `#rrggbb`. |
| `imageDataUrl` | string ou `null` | Imagem incorporada como Data URL. |
| `imageName` | string ou `null` | Nome original informativo do arquivo. |
| `fit` | `cover`, `contain` ou `stretch` | Regra de ajuste da imagem. |

## 3. Grade

| Campo | Tipo | Faixa normalizada | Descrição |
| --- | --- | --- | --- |
| `visible` | boolean | — | Controla a renderização. |
| `size` | number | 8 a 400 | Tamanho lógico da célula. |
| `color` | string | `#rrggbb` | Cor das linhas. |
| `opacity` | number | 0 a 1 | Opacidade das linhas. |
| `metersPerCell` | number | 0,1 a 1.000 | Escala usada nas medições. |

## 4. Token de cena

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único na cena. |
| `name` | string | Nome exibido no editor e, opcionalmente, na etiqueta. |
| `x`, `y` | number | Centro do token dentro do mundo. |
| `size` | number | Dimensão de 12 a 600 após normalização. |
| `rotation` | number | Rotação normalizada no intervalo de 0 a menos de 360 graus. |
| `color` | string | Cor hexadecimal do marcador ou da moldura. |
| `imageDataUrl` | string ou `null` | Imagem ativa incorporada. Quando preenchida, também pertence a `variants`. |
| `variants` | string[] | Lista ordenada de até nove Data URLs; a primeira imagem ocupa o índice 0 e a tecla `1`. |
| `visible` | boolean | Define a presença na visão dos jogadores. |
| `locked` | boolean | Impede transformação direta na mesa. |
| `opacity` | number | Valor entre 0,1 e 1. |
| `mirrorX`, `mirrorY` | boolean | Espelhamento visual nos eixos. |
| `frame` | `circle`, `square` ou `none` | Moldura ou recorte visual. |
| `showLabel` | boolean | Exibição da etiqueta de nome. |
| `libraryId` | string ou `null` | Referência opcional ao item da biblioteca. |
| `stackOrder` | number | Ordem compartilhada com objetos; valores maiores aparecem na frente. |
| `hp` | objeto | Opcional. `current` e `max` inteiros de -99.999 a 99.999 (`max` a partir de 0). Com `max` maior que zero, o canvas desenha a barra de vida sob o token. |
| `hpHiddenFromPlayers` | boolean | Opcional. Esconde a barra de vida na tela dos jogadores; o mestre continua vendo. Só é preservado quando existe `hp`. |
| `pe` / `san` / `pd` | objeto | Opcionais, mesma forma de `hp`. São os recursos por instância do token, e quais aparecem depende do modo escolhido na ficha vinculada (`data.recurso`): `pe-san` (padrão) usa `pe` e `san`, `pd` usa só `pd`. Os que não pertencem ao modo atual continuam guardados, então alternar o modo de ida e volta não perde valores. |
| `conditions` | string[] | Opcional. Até 20 ids de condição (`poisoned`, `stunned`, `prone`, …). As cinco primeiras viram ícones acima do token. |
| `groupId` | string | Opcional. Id do grupo persistente a que o token pertence. Clicar em qualquer membro seleciona o grupo inteiro e arrastar um move todos juntos. Colar um grupo gera um `groupId` novo, para não fundir a cópia com o original. |

## 5. Item da biblioteca

`TokenLibraryItem` armazena os padrões usados para criar uma instância na cena. Ele contém `id`, `name`, `imageDataUrl`, `variants`, `color`, `frame`, `opacity`, `defaultSize`, `rotation`, `mirrorX`, `mirrorY` e `showLabel`.

O item não contém posição, visibilidade nem bloqueio, pois essas propriedades pertencem a cada instância colocada.

## 6. Objeto de cena

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único na cena. |
| `libraryId` | string | Referência obrigatória à definição em `objectLibrary`. |
| `name` | string | Nome da instância exibido no inspetor. |
| `x`, `y` | number | Centro do objeto dentro do mundo. |
| `width`, `height` | number | Dimensões independentes, normalizadas a partir de 12 unidades. |
| `rotation` | number | Rotação normalizada no intervalo de 0 a menos de 360 graus. |
| `visible` | boolean | Define a presença na visão dos jogadores. |
| `locked` | boolean | Impede transformação direta na mesa. |
| `opacity` | number | Valor entre 0,1 e 1. |
| `mirrorX`, `mirrorY` | boolean | Espelhamento visual nos eixos. |
| `lockAspectRatio` | boolean | Mantém a proporção durante o redimensionamento. |
| `layer` | `below-tokens` ou `above-tokens` | Preferência legada e padrão inicial vindo da biblioteca. |
| `stackOrder` | number | Ordem compartilhada com tokens; valores maiores aparecem na frente. |

Tokens e objetos são ordenados juntos por `stackOrder`. Em documentos antigos sem esse campo, o carregamento preserva o comportamento anterior: objetos `below-tokens`, depois tokens e, por fim, objetos `above-tokens`.

## 7. Definição da biblioteca de objetos

`ObjectLibraryItem` contém `id`, `name`, `imageDataUrl`, `defaultWidth`, `defaultHeight`, `defaultLayer` e `lockAspectRatio`. As instâncias referenciam essa definição em vez de copiar a imagem. Alterar a imagem da definição atualiza todas as suas instâncias; excluí-la também remove as instâncias relacionadas, após confirmação.

## 8. Névoa

O objeto `fog` possui:

- `baseHidden`: indica se toda a cena começa oculta;
- `strokes`: sequência ordenada de operações sobre a base;
- `exploration`: liga a memória de exploração da cena;
- `explored`: áreas já reveladas alguma vez, sempre com `mode: "reveal"`.

Cada `FogStroke` contém:

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único. |
| `mode` | `hide` ou `reveal` | Acrescenta ou remove névoa. |
| `shape` | `brush`, `rectangle` ou `ellipse` | Geometria da operação. |
| `points` | `{x, y}[]` | Trajeto do pincel ou dois extremos da forma. |
| `size` | number | Espessura do pincel, normalizada entre 1 e 800. |

### Névoa por exploração

Com `exploration: true`, todo traço de revelação também é acrescentado a `explored`. Na renderização, `explored` é desenhado como uma segunda máscara em `destination-out` com opacidade 0,58: uma área já vista e ocultada de novo volta em penumbra, não no breu total. Com `exploration: false`, `explored` é ignorado na tela. Ligar a memória semeia `explored` com os traços de revelação já existentes na cena; limpar a névoa esvazia os dois. A normalização descarta de `explored` qualquer traço que não seja `reveal` e aplica o mesmo teto de 5.000 traços.

## 9. Desenhos

`drawings` é uma lista ordenada de traços livres feitos com a ferramenta **Caneta**, usada para anotações visuais mostradas aos jogadores (não afeta a névoa nem a ocultação). Cada `DrawStroke` contém:

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único. |
| `color` | string | Cor hexadecimal do traço. |
| `size` | number | Espessura do traço, normalizada entre 1 e 60. |
| `points` | `{x, y}[]` | Trajeto livre percorrido pela caneta. |

A camada de desenhos fica abaixo da névoa: um traço feito sobre uma área ainda oculta permanece invisível aos jogadores até a área ser revelada. Ela também abriga a escuridão da cena e os gabaritos de área, nessa ordem.

## 9.1. Gabaritos de área

`templates` é a lista de gabaritos de magia posicionados na cena. Todos usam a mesma lógica de duas pontas da névoa: `points[0]` é a origem e `points[1]` define direção e alcance.

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único. |
| `shape` | `cone`, `circle`, `line` ou `square` | Geometria do gabarito. |
| `points` | `{x, y}[]` | Exatamente dois pontos: origem e extremidade. Menos que isso descarta o registro. |
| `color` | string | Cor hexadecimal do contorno; o preenchimento usa a mesma cor a 22% . |
| `size` | number | Largura da linha, de 1 a 800. Ignorado pelas demais formas. |

- **`circle`** — esfera centrada na origem, com raio igual à distância entre os pontos.
- **`cone`** — ápice na origem; na extremidade a largura iguala o comprimento (cone de 53°, como em D&D 5e).
- **`line`** — retângulo da origem até a extremidade, com espessura `size` (o padrão é uma célula da grade).
- **`square`** — quadrado alinhado aos eixos, com lado igual ao maior deslocamento e ancorado na origem.

Gabaritos são visíveis para os jogadores e ficam abaixo da névoa. Com a ferramenta de gabaritos ativa: arrastar de uma área vazia cria um novo; arrastar a partir de um gabarito existente o move (translada os dois pontos pelo mesmo delta, com clamp independente em cada ponto); um clique sem arrasto sobre um gabarito o remove. Fora dessa ferramenta os gabaritos não escutam eventos — outra ferramenta arrastando sobre a mesma área não os afeta.

## 9.2. Iluminação da cena

`lighting` é o interruptor de dia e noite da cena.

| Campo | Tipo | Faixa normalizada | Descrição |
| --- | --- | --- | --- |
| `darkness` | number | 0 a 1 | Opacidade do véu de escuridão sobre a cena. `0` é dia pleno; o preset de noite usa 0,72. |
| `color` | string | `#rrggbb` | Cor do véu. Padrão `#050914`. |

O mestre enxerga a cena mais clara que os jogadores: no editor a escuridão é renderizada a 60% do valor gravado, enquanto a tela dos jogadores e a apresentação usam o valor integral.

## 9.3. Portas e passagens

`doors` é a lista de portas da cena — segmentos de dois pontos que o mestre abre e fecha, mudando a névoa em tempo real. Não existe (ainda) um sistema de paredes ou linha de visão: a porta funciona reaproveitando a névoa já existente, não bloqueando/liberando visão de verdade.

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único. |
| `points` | `{x, y}[]` | Exatamente dois pontos: as extremidades do vão. Menos que isso descarta o registro. |
| `open` | boolean | Estado atual. Padrão `false` (fechada) na normalização. |

Abrir uma porta soma à cena um `FogStroke` de revelação (`shape: "rectangle"`, `mode: "reveal"`) com id fixo `door-fog-<id da porta>`, cobrindo a caixa delimitadora do segmento com uma margem de 24 unidades (`computeDoorFogBounds`, em `model.ts`). Fechar a porta remove esse traço específico de `fog.strokes` — não soma um traço de ocultação por cima, então a área volta a mostrar o que estava por baixo: escuridão total se nada mais a revelou, ou penumbra se `fog.exploration` está ligado e a área já tinha sido vista antes. Mover uma porta aberta translada também o traço de névoa vinculado a ela, para o furo acompanhar a porta. Duplicar uma cena gera novos ids para as portas e realinha os traços `door-fog-*` correspondentes, preservando o vínculo.

Com a ferramenta de portas ativa: arrastar de uma área vazia cria uma porta nova (sempre fechada); arrastar uma porta existente a move; um clique sem arrasto sobre ela alterna aberta/fechada. Fora dessa ferramenta as portas não escutam eventos — outro arraste por cima não as afeta. Portas são visíveis para os jogadores.

## 10. Áudio

O áudio se divide em dois lugares: `audioLibrary` no documento guarda as faixas disponíveis; `audio` na cena diz qual delas é a trilha daquela cena.

`audio` da cena:

| Campo | Tipo | Faixa normalizada | Descrição |
| --- | --- | --- | --- |
| `trackId` | string \| null | — | Faixa de `audioLibrary` tocada nesta cena. A normalização zera o valor se o id não existir mais na biblioteca. |
| `volume` | number | 0 a 1 | Volume da trilha nesta cena, multiplicado pelo volume da faixa e pelo volume geral. |

Cada item de `audioLibrary`:

| Campo | Tipo | Faixa normalizada | Descrição |
| --- | --- | --- | --- |
| `id` | string | — | Identificador único dentro da biblioteca. |
| `name` | string | 160 caracteres | Nome exibido no painel. |
| `kind` | `"music"` \| `"sfx"` | — | Música ambiente de cena ou efeito disparável. |
| `url` | string \| null | 2.048 caracteres | Endereço `http`/`https` externo. Qualquer outro protocolo é descartado. |
| `blobId` | string \| null | — | Chave do arquivo guardado localmente. Preenchido apenas quando `url` é `null`. |
| `volume` | number | 0 a 1 | Volume próprio da faixa. |
| `loop` | boolean | — | Repete ao terminar. Padrão `true` para música e `false` para efeito. |

**O áudio em si nunca entra no JSON.** Arquivos importados vão para o object store `tabletop-audio` do IndexedDB e o documento guarda só o `blobId`. Um item precisa de `url` ou `blobId` — sem nenhum dos dois, a normalização o descarta. Como consequência, um documento exportado leva as referências, não os arquivos: ao abri-lo em outro navegador, faixas com `blobId` aparecem no painel marcadas como indisponíveis, enquanto faixas com `url` continuam tocando.

## 11. Cena

Cada `TabletopScene` contém `id`, `name`, `world`, `background`, `grid`, `objects`, `tokens`, `fog`, `drawings`, `templates`, `doors`, `lighting` e `audio`. O campo `activeSceneId` do documento identifica a cena projetada na raiz.

## 12. Ordem de combate

`initiative` guarda a ordem de combate da mesa.

| Campo | Tipo | Faixa normalizada | Descrição |
| --- | --- | --- | --- |
| `combatants` | array | até 200 | Participantes, ordenados pela interface do maior para o menor `score`. |
| `round` | number | 1 a 9.999 | Rodada atual, inteira. |
| `currentTurnIndex` | number | 0 a `combatants.length - 1` | Índice do turno ativo; volta a 0 quando a lista está vazia. |

Cada item de `combatants`:

| Campo | Tipo | Faixa normalizada | Descrição |
| --- | --- | --- | --- |
| `id` | string | — | Identificador único dentro da lista. |
| `tokenId` | string | opcional | Vincula o participante a um token da cena, permitindo focá-lo pela lista. |
| `name` | string | 160 caracteres | Nome exibido. |
| `score` | number | -999 a 999 | Valor de iniciativa, inteiro. |
| `hp` | objeto | opcional | `current` de -9.999 a 9.999 e `max` de 0 a 9.999, ambos inteiros. |
| `conditions` | array | até 20 | Condições exibidas como etiquetas. |
| `color` | string | `#rrggbb` | Cor herdada do token na importação. |

## 13. Limites de normalização

| Recurso | Limite |
| --- | ---: |
| Cenas | 200 por documento |
| Tokens | 1.000 por cena |
| Objetos | 2.000 por cena |
| Itens da biblioteca | 1.000 por documento |
| Faixas de áudio | 200 por documento |
| Traços de névoa | 5.000 por cena |
| Traços de caneta | 5.000 por cena |
| Áreas lembradas por exploração | 5.000 por cena |
| Gabaritos de área | 100 por cena |
| Portas | 100 por cena |
| Pontos por traço | 20.000 |
| Variantes por token | 9 |
| Participantes da iniciativa | 200 por documento |
| Condições por participante | 20 |
| Condições por token | 20 |
| Ícones de condição desenhados no token | 5 |
| Texto normalizado | 160 caracteres |

Os controles da interface podem impor limites menores, como 48 caracteres para nomes de cenas, tokens e objetos e 64 para o título da mesa.

## 14. Compatibilidade e migração

A importação aceita versões 1 e 2. Documentos versão 1 são migrados automaticamente para a versão 2 com `objects` e `objectLibrary` vazios. Campos desconhecidos são ignorados e campos ausentes ou inválidos recebem valores padrão quando possível.

Para introduzir uma nova versão de documento, é necessário:

1. ampliar os tipos do modelo;
2. definir uma estratégia de migração;
3. atualizar a validação de importação em `App.tsx`;
4. ajustar a normalização em `model.ts`;
5. criar testes de compatibilidade com arquivos anteriores.
