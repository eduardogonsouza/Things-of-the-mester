# Mester Tabletop

Mester Tabletop é uma mesa virtual local para sessões de RPG. O aplicativo permite preparar mapas, organizar cenas, posicionar tokens, controlar a névoa de guerra, realizar medições e abrir uma visualização separada destinada aos jogadores. A interface utiliza componentes do shadcn/ui sobre Base UI e Tailwind CSS.

O projeto funciona integralmente no navegador. Não há servidor de aplicação, autenticação, banco de dados remoto ou colaboração pela internet. Os dados são mantidos no navegador em uso e podem ser transportados por arquivos JSON.

## Funcionalidades

- Criação e gerenciamento de múltiplas cenas independentes.
- Definição de imagem, cor e modo de ajuste do fundo.
- Grade configurável, com encaixe opcional e escala em metros por célula.
- Criação, edição, duplicação, movimentação, bloqueio e ocultação de tokens.
- Imagens de token em PNG, JPEG, WebP ou GIF animado, com até 50 MB por arquivo.
- Variantes visuais, molduras, opacidade, rotação, espelhamento e etiquetas.
- Biblioteca reutilizável de até 1.000 tokens, com catálogo virtualizado.
- Névoa de guerra por pincel, retângulo ou elipse.
- Medição de distância e área conforme a escala da grade.
- Histórico local de até 60 operações para desfazer e refazer.
- Visualização dos jogadores em outra janela, sincronizada no mesmo navegador.
- Modo de apresentação em tela cheia.
- Salvamento automático local e importação ou exportação em JSON.

## Requisitos

- Node.js compatível com Vite 7.
- npm.
- Navegador moderno com suporte a Canvas, IndexedDB e, para atualização imediata da tela dos jogadores, `BroadcastChannel`.
- Google Chrome ou Microsoft Edge para o teste de navegação fornecido.

## Instalação e execução

```bash
npm install
npm run dev
```

O servidor de desenvolvimento utiliza `http://localhost:5173` por padrão e aceita conexões pela rede local porque está configurado com o endereço `0.0.0.0`.

Para gerar e visualizar a versão de produção:

```bash
npm run build
npm run preview
```

A pré-visualização utiliza a porta `4173`.

## Comandos disponíveis

| Comando                | Finalidade                                                       |
| ---------------------- | ---------------------------------------------------------------- |
| `npm run dev`          | Inicia o servidor de desenvolvimento do Vite.                    |
| `npm run build`        | Executa a compilação TypeScript e gera a distribuição em `dist`. |
| `npm run preview`      | Serve localmente a distribuição de produção.                     |
| `npm test`             | Executa os testes unitários com Vitest.                          |
| `npm run test:browser` | Executa o roteiro de navegação com Playwright Core.              |
| `npm run check`        | Executa a verificação TypeScript e os testes unitários.          |

O teste de navegador procura uma instalação local do Chrome ou Edge. Quando o executável não for localizado automaticamente, defina a variável `PLAYWRIGHT_CHROME_PATH` com o caminho completo do navegador.

## Utilização básica

1. Abra o aplicativo e informe o nome da mesa no cabeçalho.
2. Arraste uma imagem para a área central ou use a ferramenta **Fundo** para selecionar o mapa.
3. Ajuste a grade, a escala e o enquadramento do fundo no painel lateral.
4. Use a ferramenta **Token** e clique na mesa, ou coloque um item pela biblioteca.
5. Selecione um token para editar suas propriedades.
6. Use **Ocultar** e **Revelar** para controlar a névoa de guerra.
7. Abra **Jogadores** para exibir a cena em uma janela separada.
8. Exporte periodicamente a mesa pelo menu de opções para manter uma cópia fora do navegador.

A documentação operacional completa está em [Guia do usuário](docs/GUIA-DO-USUARIO.md). A estrutura interna e o formato dos dados estão descritos em [Arquitetura](docs/ARQUITETURA.md) e [Formato dos dados](docs/FORMATO-DOS-DADOS.md).

## Persistência e privacidade

O salvamento ocorre automaticamente, aproximadamente 450 ms após uma alteração. O aplicativo usa IndexedDB como armazenamento principal e recorre ao `localStorage` quando o IndexedDB não está disponível.

Mapas e imagens de tokens são convertidos em Data URLs e armazenados dentro do documento. Por esse motivo, mesas com muitas imagens podem consumir uma quantidade relevante da cota do navegador. Limpar os dados do site, usar outro perfil ou trocar de navegador pode tornar o salvamento inacessível. A exportação em JSON é a forma indicada de cópia de segurança e transferência.

Nenhum dado é enviado automaticamente para serviços externos.

## Compatibilidade do arquivo

O aplicativo importa documentos JSON com `version` igual a `1`. Durante a importação, os dados são normalizados: valores inválidos são substituídos por padrões, identificadores duplicados são corrigidos e registros danificados podem ser ignorados sem invalidar todo o arquivo.

## Estrutura do projeto

```text
.
|-- components/
|   `-- ui/
|       `-- componentes instalados pelo CLI do shadcn/ui
|-- lib/
|   `-- utils.ts
|-- scripts/
|   `-- smoke.mjs
|-- src/
|   |-- components/
|   |   |-- Icons.tsx
|   |   |-- TabletopStage.tsx
|   |   `-- TokenLibraryPanel.tsx
|   |-- App.tsx
|   |-- PlayerView.tsx
|   |-- files.ts
|   |-- liveSync.ts
|   |-- model.ts
|   |-- storage.ts
|   `-- styles.css
|-- index.html
|-- components.json
|-- package.json
`-- vite.config.ts
```
