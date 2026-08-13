# Manutenção e testes

## 1. Organização das verificações

O projeto possui quatro níveis de verificação:

- TypeScript em modo estrito, executado por `tsc -b`;
- testes unitários com Vitest;
- teste funcional em navegador com Playwright Core;
- benchmark de desempenho da mesa, separado do gate funcional.

O comando recomendado para a verificação estática e unitária é:

```bash
npm run check
```

O teste de navegador é executado separadamente:

```bash
npm run test:browser
```

O benchmark de desempenho é um gate próprio, deliberadamente separado do
funcional: o smoke valida comportamento e precisa ser estável, o benchmark mede
tempo e é naturalmente ruidoso.

```bash
npm run test:perf
```

Ele compila um build de produção, sobe o `vite preview`, semeia fixtures densas
direto no IndexedDB (1/200/1.000 tokens, 500 objetos, 2.000 traços de névoa,
50/200 cenas), executa gestos reais e lê contadores de
`window.__mesterPerf`. Sai com código diferente de zero quando um gesto não
atinge as metas de `input-to-paint`, de long tasks ou de redraw por camada.

Opções úteis:

```bash
node scripts/tabletop-performance.mjs --fixture=dense-tokens-1000
node scripts/tabletop-performance.mjs --gesture=wheel-burst
node scripts/tabletop-performance.mjs --headed --json=perf.json
node scripts/tabletop-performance.mjs --no-viewport-cache   # A/B do cache de viewport
```

A instrumentação vive em `src/perf/instrumentation.ts` e é **inerte por
padrão**. Ela só liga com `?perf=1` na URL, com
`localStorage["mester:perf"] = "1"` ou por `window.__mesterPerf.enable()`.
Nenhum monkey patch de Konva e nenhuma escrita de `data-*` por quadro deve ficar
ativa em produção — se você adicionar um diagnóstico no caminho quente, coloque-o
atrás de `import.meta.env.DEV` ou atrás dessa instrumentação.

Duas armadilhas que o benchmark já cobre e que vale conhecer ao editá-lo:

- fixtures precisam escrever os campos de projeção **na raiz e na cena ativa**,
  porque `normalizeImportedDocument` projeta a cena ativa sobre a raiz ao carregar
  (ver `docs/ARQUITETURA.md` §4). Uma fixture que só escreve na raiz é descartada
  silenciosamente;
- o token que os gestos arrastam fica no centro do mundo de propósito. Os cantos
  do canvas ficam sob as barras flutuantes, e um gesto que acerta um painel em vez
  da entidade mediria nada. O benchmark falha explicitamente quando um gesto de
  arraste não registra nenhum `drag.start`, em vez de reportar zeros como sucesso.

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
