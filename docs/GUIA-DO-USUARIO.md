# Guia do usuário

## 1. Visão geral da interface

A interface principal é destinada ao mestre e contém quatro áreas:

- cabeçalho, com nome da mesa, estado do salvamento, histórico e operações de arquivo;
- barra de ferramentas, com os modos de interação da mesa;
- abas de cenas, para alternar o conteúdo ativo;
- área da mesa e painéis laterais de propriedades.

O aplicativo inicia com uma mesa chamada **Nova mesa** e uma cena chamada **Cena 1**. O mundo lógico de cada cena mede 1.600 por 1.000 unidades.

## 2. Mapas e fundo

Uma imagem pode ser definida como fundo por três meios:

1. arrastar o arquivo para a área da mesa;
2. selecionar **Escolher mapa** no estado inicial;
3. abrir **Fundo** e escolher uma imagem.

São aceitos PNG, JPEG, WebP e GIF com até 50 MB. GIFs usados em tokens são reproduzidos de forma animada na mesa e na visão dos jogadores. SVG não é aceito.

O painel **Fundo** oferece:

- remoção ou substituição da imagem;
- ajuste **Preencher**, que cobre a mesa e pode cortar as bordas;
- ajuste **Conter**, que mostra toda a imagem e pode deixar áreas livres;
- ajuste **Esticar**, que ocupa toda a mesa sem preservar necessariamente a proporção;
- cores predefinidas e cor personalizada;
- exibição ou ocultação da grade;
- tamanho das células entre 16 e 160 unidades na interface;
- escala em metros por célula.

A grade é apenas uma referência visual: tokens e objetos são sempre posicionados livremente, exatamente onde forem soltos.

## 3. Cenas

Cada cena possui fundo, grade, tokens, objetos, névoa e desenhos próprios. As bibliotecas e o título pertencem à mesa inteira.

Na barra de cenas é possível:

- selecionar uma cena;
- renomear a cena ativa;
- adicionar uma cena vazia;
- duplicar a cena ativa, incluindo mapa, grade, tokens, objetos, névoa e desenhos;
- fechar uma cena após confirmação.

Confirmações rotineiras são refletidas diretamente na interface; mensagens temporárias ficam reservadas para erros e impedimentos que exigem atenção.

A mesa deve conservar pelo menos uma cena. Ao excluir a cena ativa, o aplicativo seleciona uma cena adjacente.

## 4. Tokens

### 4.1 Criação e seleção

Selecione **Token** e clique em um ponto da mesa. O novo token recebe nome, cor e tamanho padrão e mantém exatamente a posição escolhida.

No modo **Selecionar**, clique em um token para abrir suas propriedades. Arrastar diretamente um token que não está selecionado apenas muda sua posição, sem abrir o painel; um clique continua selecionando-o para edição. Tokens bloqueados podem ser selecionados, mas não podem ser arrastados ou redimensionados diretamente na mesa.

### 4.2 Propriedades

O painel do token permite alterar:

- nome;
- até nove imagens ordenadas, com a primeira imagem ocupando a variante 1;
- cor do marcador;
- moldura circular, quadrada ou transparente;
- opacidade;
- tamanho;
- rotação;
- espelhamento horizontal e vertical;
- coordenadas X e Y;
- ordem na mesa, um nível para trás ou para frente entre tokens e objetos;
- visibilidade na apresentação;
- bloqueio de posição;
- exibição da etiqueta com o nome.

Quando o token não tem imagem, suas iniciais são usadas como representação. A moldura transparente é mais apropriada para PNG ou WebP com transparência.

As ações finais do painel permitem salvar ou atualizar o token na biblioteca, guardar o token e retirá-lo da cena, duplicá-lo ou excluí-lo.

### 4.3 Biblioteca

A ferramenta **Biblioteca** abre o catálogo de tokens reutilizáveis. É possível pesquisar por nome, criar um item, editar sua aparência, colocá-lo na cena ou excluí-lo.

O cabeçalho informa a quantidade total de itens. O catálogo aceita até 1.000 tokens e renderiza somente a região visível durante a rolagem, mantendo a pesquisa e a seleção disponíveis sem montar todos os cartões simultaneamente. Selecione um cartão para abrir o modo **Editar**; use o controle **Catálogo** para retornar à pesquisa e à lista.

Salvar um token selecionado cria uma ligação com o item da biblioteca. Um salvamento posterior atualiza esse item. **Retirar da tela** salva ou atualiza o item e remove a instância da cena. Excluir um item da biblioteca não exclui suas instâncias já colocadas; apenas remove a ligação delas com o catálogo.

## 5. Objetos de cenário

Selecione **Objeto** ou pressione `O` e clique na mesa para criar uma nova instância. O objeto também é incluído automaticamente na biblioteca; clique em sua prévia no inspetor para escolher uma imagem PNG, JPEG ou WebP. Com essa ferramenta ativa, também é possível arrastar uma dessas imagens diretamente para a posição desejada na mesa; fora dela, uma imagem solta continua sendo usada como fundo.

O inspetor permite alterar nome, largura, altura, rotação, opacidade, espelhamento, posição e proporção. **Enviar para trás** e **Trazer para frente** movem o objeto um nível na ordem compartilhada com todos os tokens e objetos. As opções de visibilidade e bloqueio funcionam como nos tokens.

O botão **Objetos** abre a biblioteca reutilizável. Criar um item na biblioteca não o coloca imediatamente na cena; use **Colocar na mesa** ou o botão de adição do cartão. A imagem pertence à definição da biblioteca e é compartilhada por todas as instâncias, enquanto tamanho, posição, ordem visual e visibilidade pertencem a cada instância. Excluir uma definição também exclui suas instâncias, após confirmação.

## 6. Névoa de guerra

Use **Ocultar** para acrescentar névoa e **Revelar** para remover partes dela. Estão disponíveis três formas:

- **Pincel**: desenha um traço livre com espessura configurável entre 24 e 360 pixels na interface;
- **Retângulo**: delimita uma região retangular;
- **Círculo**: delimita uma região elíptica.

Ao desenhar retângulos ou elipses, mantenha `Shift` pressionado para criar, respectivamente, um quadrado ou um círculo.

**Ocultar tudo** substitui a névoa atual por uma base totalmente oculta. **Limpar** remove toda a névoa e deixa o mapa revelado. Ambas as operações descartam os traços anteriores e podem ser revertidas pelo histórico enquanto permanecerem entre as 60 operações mantidas.

## 7. Caneta

Selecione **Caneta** ou pressione `P` e arraste sobre a mesa para riscar um traço livre. O traço aparece imediatamente para os jogadores, inclusive enquanto ainda está sendo desenhado.

O painel flutuante da caneta oferece:

- uma paleta de cores predefinidas e um seletor de cor personalizada;
- espessura ajustável entre 2 e 40 pixels na interface;
- **Limpar**, que remove todos os traços da cena atual.

Um traço desenhado sobre uma área ainda oculta pela névoa permanece invisível aos jogadores até a área ser revelada, assim como tokens e objetos.

## 8. Medições

**Trena** mede a distância entre dois pontos. **Medir área** calcula a área do retângulo delimitado pelo arraste. Os resultados usam a configuração **Metros por célula** e o tamanho atual da grade.

A medição é visual e temporária: não integra o documento salvo e é substituída pela próxima medição.

## 9. Navegação na mesa

- Use **Mover** e arraste para deslocar a visualização.
- Mantenha a barra de espaço pressionada para mover temporariamente, independentemente da ferramenta selecionada.
- Arraste com o botão direito para mover a visualização.
- Use a roda do mouse para aproximar ou afastar o ponto sob o cursor.
- Em dispositivo sensível ao toque, use dois dedos para zoom e deslocamento.
- Use os controles no canto da mesa para alterar o zoom ou reenquadrar o conteúdo.

O intervalo de zoom interno é de 15% a 400%.

## 10. Tela dos jogadores

O botão **Jogadores** abre uma janela com o parâmetro `?view=players`. Essa janela:

- mostra apenas a cena ativa;
- omite tokens e objetos marcados como não visíveis;
- aplica a névoa de guerra e mostra os traços da caneta;
- não oferece os controles do mestre;
- pode ser colocada em tela cheia;
- acompanha alterações da mesa e movimentos de tokens ou objetos.

A atualização imediata usa `BroadcastChannel` e exige que as duas janelas pertençam à mesma origem e ao mesmo perfil do navegador. Como contingência, a tela dos jogadores consulta o salvamento local a cada 1,5 segundo. O navegador deve permitir a abertura de pop-ups.

Ative **Sincronizar Visão** para enviar também o enquadramento e o zoom do mestre à janela dos jogadores.

Por padrão a tela dos jogadores acompanha a cena que o mestre está editando. O botão de olho em cada aba da barra de cenas fixa os jogadores naquela cena: a partir daí você pode preparar outra cena à vontade sem que eles vejam. Clicar no olho da cena fixada volta a seguir o mestre. Movimentos feitos em cenas que não estão sendo exibidas não chegam aos jogadores.

## 11. Salvamento, importação e exportação

O cabeçalho informa os estados **Abrindo**, **Salvando**, **Salvo neste navegador** ou **Não salvo**. O salvamento é local e automático.

No menu de opções:

- **Exportar mesa** baixa o documento completo em JSON;
- **Importar mesa** abre um JSON de versão 1 e substitui a mesa atual após normalização;
- **Nova mesa vazia** cria outro documento e solicita confirmação.

A criação de uma mesa vazia entra no histórico e pode ser desfeita na sessão atual. Ainda assim, a exportação é a proteção adequada contra limpeza de dados do navegador ou perda da sessão.

## 12. Atalhos de teclado

| Atalho | Ação |
| --- | --- |
| `V` | Selecionar. |
| `H` | Mover a visualização. |
| `T` | Criar token. |
| `O` | Criar objeto. |
| `F` | Ocultar com névoa. |
| `R` | Revelar névoa. |
| `P` | Caneta. |
| `M` | Medir distância. |
| `A` | Medir área. |
| `G` | Exibir ou ocultar a grade. |
| `D` | Duplicar o token ou objeto selecionado. |
| `L` | Bloquear ou desbloquear a entidade selecionada. |
| `1` a `9` | Aplicar a imagem correspondente ao token selecionado; a primeira imagem usa a tecla `1`. |
| `Espaço` | Ativar temporariamente o deslocamento da visualização. |
| `Delete` ou `Backspace` | Excluir o token ou objeto selecionado. |
| `Ctrl+S` ou `Command+S` | Exportar a mesa para um arquivo JSON. |
| `Ctrl+Z` ou `Command+Z` | Desfazer. |
| `Ctrl+Shift+Z` ou `Command+Shift+Z` | Refazer. |
| `Ctrl+Y` ou `Command+Y` | Refazer. |
| `Esc` | Fechar painéis ou cancelar a seleção. |

Os atalhos de ferramenta e de variantes não são executados enquanto o foco está em um campo de texto.

## 13. Limitações operacionais

- A sincronização não conecta navegadores, dispositivos ou origens diferentes.
- Não há contas, permissões por usuário ou sessões remotas.
- As imagens aumentam diretamente o tamanho do documento salvo e exportado.
- A quantidade efetiva de dados persistidos depende da cota concedida pelo navegador.
- Alterações na biblioteca não atualizam automaticamente todas as instâncias já colocadas nas cenas.
