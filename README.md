# Mester Tabletop

Mester Tabletop é uma mesa virtual para sessões de RPG. O aplicativo permite preparar mapas, organizar cenas, posicionar tokens e objetos de cenário, controlar a névoa de guerra, realizar medições e abrir uma visualização separada destinada aos jogadores. A interface utiliza componentes do shadcn/ui sobre Base UI e Tailwind CSS.

O editor continua funcionando integralmente no navegador no modo convidado, sem backend ou cadastro. Quando `VITE_API_BASE_URL` e as variáveis do Supabase estão configuradas, o aplicativo também oferece conta protegida por TOTP, campanhas, biblioteca global, armazenamento privado de imagens e sincronização de mesas por meio da API companion. A tela de jogadores usa outra janela do mesmo navegador; transmissão colaborativa pela internet ainda não faz parte deste frontend.

## Funcionalidades

- Criação e gerenciamento de múltiplas cenas independentes.
- Definição de imagem, cor e modo de ajuste do fundo.
- Grade configurável, com encaixe opcional e escala em metros por célula.
- Criação, edição, duplicação, movimentação, bloqueio e ocultação de tokens.
- Imagens de token em PNG, JPEG, WebP ou GIF animado, com até 50 MB por arquivo.
- Variantes visuais, molduras, opacidade, rotação, espelhamento e etiquetas.
- Biblioteca reutilizável de até 1.000 tokens, com catálogo virtualizado.
- Objetos reutilizáveis para portas, móveis e decoração, com largura e altura livres.
- Ordem livre de sobreposição entre tokens e objetos, bloqueio e visibilidade para jogadores.
- Névoa de guerra por pincel, retângulo ou elipse.
- Medição de distância e área conforme a escala da grade.
- Histórico local de até 60 operações para desfazer e refazer, com limite de memória para versões antigas de imagens.
- Visualização dos jogadores em outra janela, sincronizada no mesmo navegador.
- Modo de apresentação em tela cheia.
- Salvamento automático local e importação ou exportação em JSON.
- Conta opcional com campanhas, biblioteca global, TOTP e sincronização remota.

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
5. Use **Objeto** para criar um elemento na posição desejada, arraste uma imagem para a mesa com essa ferramenta ativa ou coloque um item pela biblioteca de objetos.
6. Selecione um token ou objeto para editar suas propriedades.
7. Use **Ocultar** e **Revelar** para controlar a névoa de guerra.
8. Abra **Jogadores** para exibir a cena em uma janela separada.
9. Exporte periodicamente a mesa pelo menu de opções para manter uma cópia fora do navegador.

A documentação operacional completa está em [Guia do usuário](docs/GUIA-DO-USUARIO.md). A estrutura interna e o formato dos dados estão descritos em [Arquitetura](docs/ARQUITETURA.md) e [Formato dos dados](docs/FORMATO-DOS-DADOS.md).

## Persistência e privacidade

O salvamento ocorre automaticamente, aproximadamente 450 ms após uma alteração. O aplicativo usa IndexedDB como armazenamento principal e recorre ao `localStorage` quando o IndexedDB não está disponível.

Mapas e imagens de tokens ou objetos são convertidos em Data URLs e armazenados dentro do documento. Instâncias do mesmo objeto reutilizam a imagem mantida na biblioteca, mas bibliotecas com muitos arquivos ainda podem consumir uma quantidade relevante da cota do navegador. Limpar os dados do site, usar outro perfil ou trocar de navegador pode tornar o salvamento inacessível. A exportação em JSON é a forma indicada de cópia de segurança e transferência.

No modo convidado, nenhum dado é enviado a serviços externos. Em uma conta configurada, snapshots e imagens são enviados à API para sincronização e permanecem vinculados ao proprietário autenticado.
