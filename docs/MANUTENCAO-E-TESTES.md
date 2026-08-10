# Manutenção e testes

## 1. Organização das verificações

O projeto possui três níveis de verificação:

- TypeScript em modo estrito, executado por `tsc -b`;
- testes unitários com Vitest;
- teste funcional em navegador com Playwright Core.

O comando recomendado para a verificação estática e unitária é:

```bash
npm run check
```

O teste de navegador é executado separadamente:

```bash
npm run test:browser
```

## 2. Testes unitários

`src/model.test.ts` cobre, entre outros comportamentos:

- criação do documento inicial;
- normalização de documentos importados;
- limites numéricos e descarte de entradas inválidas;
- unicidade de identificadores;
- sincronização e projeção de cenas;
- utilitários de encaixe e limitação.

`src/files.test.ts` cobre:

- normalização segura de nomes de arquivo;
- remoção de caracteres inseguros e travessia de caminho;
- proteção de nomes reservados do Windows;
- formatos e tamanho permitido para imagens.

## 3. Teste funcional

`scripts/smoke.mjs` inicia o Vite na porta 4175, abre um navegador em modo sem interface e exercita o fluxo principal. O roteiro verifica:

- renderização inicial e responsividade;
- envio do mapa e da imagem de token;
- edição visual do token;
- cenas com conteúdo independente;
- biblioteca reutilizável;
- biblioteca, camadas, visibilidade, persistência e movimento ao vivo de objetos;
- biblioteca virtualizada com 1.000 itens e quantidade limitada de cartões montados;
- movimentação sincronizada de tokens e objetos, sem abrir o inspetor ao apenas arrastar uma entidade não selecionada;
- janela dos jogadores;
- deslocamento com botão direito;
- medição de distância e área;
- névoa retangular e elíptica;
- persistência no IndexedDB;
- recarregamento e modo de apresentação;
- ausência de erros no console do navegador.

As capturas produzidas são gravadas na pasta temporária do sistema, não no repositório.

## 4. Estado de validação em 4 de agosto de 2026

O comando `npm run check` conclui a verificação TypeScript e executa 33 testes unitários distribuídos em dois arquivos de teste.

## 5. Procedimento de alteração

Ao modificar o modelo ou a interface:

1. atualize os tipos e a normalização em conjunto;
2. preserve a compatibilidade do JSON de versão 1 ou altere a versão com uma migração explícita;
3. verifique a projeção da cena ativa e as cópias de tokens, objetos, variantes e traços;
4. confirme a persistência nos dois mecanismos de armazenamento;
5. valide a tela dos jogadores com e sem `BroadcastChannel`;
6. execute os testes unitários e o roteiro funcional.

Novos componentes de interface devem ser adicionados pelo CLI oficial, preservando a configuração de `components.json`:

```bash
npx shadcn@latest add nome-do-componente
```

## 6. Pontos de atenção

- Alterações frequentes devem evitar criar uma entrada de histórico por evento de ponteiro ou digitação.
- Novos campos do documento precisam de valor padrão, normalização, clonagem e cobertura de testes.
- Novos tipos de imagem precisam ser aceitos de modo consistente em `files.ts` e `model.ts`.
- Mudanças no nome do canal, banco, object store ou chave de armazenamento afetam a compatibilidade dos dados existentes.
- A tela dos jogadores deve continuar sem controles administrativos e sem tokens ou objetos ocultos.
- O conteúdo da imagem é persistido em base64; imagens grandes ampliam o JSON e pressionam a cota local.
- Listas extensas devem conservar chaves persistentes, `overscan` moderado e uma medição compatível com os pontos de quebra responsivos.
