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
  "fog": { "baseHidden": false, "strokes": [] },
  "drawings": [],
  "effects": [],
  "scenes": [],
  "activeSceneId": "scene-...",
  "tokenLibrary": [],
  "objectLibrary": [],
  "updatedAt": "2026-08-03T12:00:00.000Z",
  "initiative": { "combatants": [], "round": 1, "currentTurnIndex": 0 },
  "playerSceneId": null
}
```

Os campos `background`, `grid`, `objects`, `tokens`, `fog`, `drawings` e `effects` na raiz são a projeção da cena ativa. Eles coexistem com `scenes` para facilitar a edição. O aplicativo mantém a projeção e a cena ativa sincronizadas antes de salvar alterações.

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
- `strokes`: sequência ordenada de operações sobre a base.

Cada `FogStroke` contém:

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único. |
| `mode` | `hide` ou `reveal` | Acrescenta ou remove névoa. |
| `shape` | `brush`, `rectangle` ou `ellipse` | Geometria da operação. |
| `points` | `{x, y}[]` | Trajeto do pincel ou dois extremos da forma. |
| `size` | number | Espessura do pincel, normalizada entre 1 e 800. |

## 9. Desenhos

`drawings` é uma lista ordenada de traços livres feitos com a ferramenta **Caneta**, usada para anotações visuais mostradas aos jogadores (não afeta a névoa nem a ocultação). Cada `DrawStroke` contém:

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | string | Identificador único. |
| `color` | string | Cor hexadecimal do traço. |
| `size` | number | Espessura do traço, normalizada entre 1 e 60. |
| `points` | `{x, y}[]` | Trajeto livre percorrido pela caneta. |

A camada de desenhos fica abaixo da névoa: um traço feito sobre uma área ainda oculta permanece invisível aos jogadores até a área ser revelada.

## 10. Efeitos visuais

Cada cena aceita até 20 registros em `effects`. O formato de `SceneEffect` é:

| Campo | Tipo | Faixa normalizada | Descrição |
| --- | --- | --- | --- |
| `id` | string | texto normalizado | Identificador único dentro da cena. |
| `type` | ver lista abaixo | — | Renderizador visual. |
| `enabled` | boolean | — | Controla a renderização sem excluir a configuração. |
| `intensity` | number | 0 a 1 | Quantidade, velocidade ou força da animação. |
| `opacity` | number | 0 a 1 | Transparência global do efeito. |
| `color` | string | `#rrggbb` | Cor primária. |
| `position` | `{x, y}` ou `null` | limites do mundo | Origem no mundo; `null` usa o comportamento global do tipo. |
| `radius` | number | 0 a 1.600 | Área de influência de efeitos localizados. |

Tipos aceitos: `fire`, `rain`, `snow`, `smoke`, `sparkle`, `light`, `embers`, `fireflies`, `dust`, `leaves`, `bubbles`, `lightning`, `aurora`, `portal`, `ripple` e `bats`.

Fogo e brasas sem posição nascem ao longo da borda inferior; luz e portal sem posição usam o centro da cena. Chuva, neve, poeira, folhas, bolhas, relâmpagos e aurora cobrem o mundo. Fogo, luz, brasas, vagalumes, portal, ondulações e morcegos podem ser posicionados pelo próximo clique na mesa após acionar **Posicionar** no painel.

## 11. Cena

Cada `TabletopScene` contém `id`, `name`, `world`, `background`, `grid`, `objects`, `tokens`, `fog`, `drawings` e `effects`. O campo `activeSceneId` do documento identifica a cena projetada na raiz.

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
| Traços de névoa | 5.000 por cena |
| Traços de caneta | 5.000 por cena |
| Efeitos visuais | 20 por cena |
| Pontos por traço | 20.000 |
| Variantes por token | 9 |
| Participantes da iniciativa | 200 por documento |
| Condições por participante | 20 |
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
