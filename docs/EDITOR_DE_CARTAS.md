# Editor de cartas — Super Onze TCG

Documentação do **Editor de cartas** (versão 34, 5 de dezembro de 2026), a ferramenta usada para criar, organizar, validar, exportar e simular as cartas do Super Onze TCG.

- Artefato: https://claude.ai/artifact/UgiPgaeXUCBuWRvf76KgKF
- Arquivo-fonte: `editor-cartas.html` (página única com HTML, CSS e JavaScript puros, sem build)
- Regras de referência: Livro de Regras v0.5

---

## 1. Visão geral

A página tem duas abas:

| Aba | Para que serve |
|---|---|
| **Cartas** | Criar e editar cartas, ajustar o visual, organizar em pastas, validar, exportar e importar JSON |
| **Baralhos e simulação** | Montar baralhos de 41 cartas com as cartas validadas e simular partidas entre dois baralhos |

A última aba aberta fica lembrada no navegador.

---

## 2. Aba Cartas

### 2.1 Tipos de carta

| Tipo | O que aparece na carta | Campo "custo" | Aba direita (posição ou tipo) |
|---|---|---|---|
| Jogador | tudo: custo, nome, colégio, brasão, imagem, abas, habilidades, PB e PF | Espírito, de 1 a 6 | Atacante, Meio-campo, Defensor, Defensor/Meio, Meio/Atacante |
| Goleiro | sem o círculo de custo (Goleiros são gratuitos); tem PB e PF | não usado | Goleiro |
| Técnica | sem colégio, brasão, PB e PF | **PF**, em centenas, a partir de 100, sem teto | Ataque, Bloqueio, Chute, Defesa, Combinação |
| Tática | igual à Técnica | Espírito | Preparação, Reação |
| Treinador | como o Jogador, sem PB e PF | não usado na simulação | Banco, Treinador |

Trocar o tipo de uma carta aplica os textos padrão do tipo e apaga o layout próprio da carta.

### 2.2 Campos do formulário

- **Tipo de carta**, **Nome**, **Pasta** (opcional; escolha uma existente ou digite uma nova).
- **Colégio**, **Elemento** (Vermelho, Azul, Verde, Roxo, Dourado), **Custo**.
- **Texto da aba direita** (posição ou tipo) e **Texto da aba esquerda**.
- **Pontos de Batalha (PB)**, de 100 a 1200, em centenas.
- **Pontos de Fôlego (PF)**, em centenas, a partir de 100.
- **Habilidades** (texto livre com formatação, ver 2.4).
- **Imagens:** imagem do jogador, imagem do colégio (brasão) e ícone do elemento, cada uma com botão "Remover".
- **Ajustar imagem do jogador:** zoom, horizontal, vertical, rotação, espelhar e restaurar. Também dá para arrastar a imagem na carta e usar a roda do mouse para o zoom.
- **Cores dos contornos:** uma cor por parte da carta (carta, nome, colégio, imagem, abas, habilidades, PB, PF), com "Restaurar cores padrão". O padrão segue a cor do elemento.
- **Fonte do texto:** para cada elemento de texto (nome, custo, colégio, abas, habilidades, PB, PF), escolha a cor e ligue ou desligue negrito e itálico.

### 2.3 Botões da carta

| Botão | O que faz |
|---|---|
| Salvar carta | Salva no banco (exige nome). Remove a marca de validação da carta |
| Nova carta | Abre uma carta em branco do mesmo tipo, mantendo a pasta aberta |
| Copiar carta | Cria uma cópia não salva com " (cópia)" no nome, na mesma pasta |
| Exportar carta | Baixa a carta aberta num arquivo `.json` |
| Excluir carta | Pede confirmação com um segundo clique |

### 2.4 Caixa de habilidades

- `*texto*` vira **negrito** e `/texto/` vira *itálico*. O símbolo precisa estar colado ao texto e separado das palavras vizinhas por espaço.
- Tudo entre colchetes, como `[Artilheiro: 200]`, sai em negrito.
- Palavras de cor saem **em negrito na cor do elemento**: Vermelho/Vermelha, Azul/Azuis, Verde/Verdes, Roxo/Roxa e plurais, com qualquer combinação de maiúsculas.
- O negrito comum acompanha a cor do texto da caixa (preto por padrão).
- Se o texto for grande, a fonte diminui sozinha até caber na caixa (mínimo de 1,2 cqw).

Notação usada nas habilidades (Livro de Regras v0.5): `[Gatilho]`, `[Palavra-chave: valor]`, `[Ativar: Nome]` e `<Fase>` (Fase de Compra, Preparação, Ataque, Chute ou Final).

### 2.5 Layout da carta

Marque **Editar layout da carta** abaixo da prévia:
- Clique num elemento para selecioná-lo, arraste para mover e use o ponto azul para redimensionar.
- Ajuste fino nos campos X, Y, Largura, Altura e Fonte.

| Botão | O que faz |
|---|---|
| Salvar layout deste tipo | Vira o padrão de todas as cartas do tipo |
| Salvar layout só nesta carta | Guarda só as diferenças nesta carta e salva a carta |
| Voltar ao layout do tipo | Remove o layout próprio da carta (aparece só quando ela tem um) |
| Restaurar original | Volta ao layout original do tipo e tira o layout próprio da carta aberta |

Layout padrão (unidades em `cqw`, relativas à largura da carta):

```js
{gem:{x:5,y:1.8,w:11.5,h:11.5,fs:8},   // custo e ícone
 nm:{x:20.5,y:1.8,w:56,h:11.5,fs:7.6}, // nome
 sn:{x:76.5,y:1.5,w:20,h:3.6,fs:3.2},  // nome do colégio
 cr:{x:82.5,y:5.4,w:8,h:8},            // brasão
 art:{x:5,y:14.5,w:90,h:68},           // imagem
 tj:{x:5,y:76.5,w:24,h:6,fs:3.5},      // aba esquerda
 tp:{x:71,y:76.5,w:24,h:6,fs:3.5},     // aba direita
 ab:{x:5,y:84,w:90,h:39,fs:3.8},       // habilidades
 pw:{x:5,y:123.7,w:26,h:12.5,fs:12.5}, // PB
 sp:{x:69,y:123.7,w:26,h:12.5,fs:12.5}}// PF
```

### 2.6 Cartas salvas e pastas

- Botões de filtro: **Todas**, **Sem pasta** e uma pasta por nome, com a contagem. Em "Todas", as cartas aparecem agrupadas por pasta.
- **+ Nova pasta** cria uma pasta, que fica guardada mesmo vazia.
- **Renomear pasta** aparece com uma pasta aberta e move todas as cartas dela para o novo nome.
- Clicar numa miniatura abre a carta para edição.
- Cada miniatura mostra ✓ (válida) ou ✗ (inválida) depois da validação.
- No banco podem existir cartas diferentes com o mesmo nome. A restrição de nome único vale só dentro do baralho.

### 2.7 Validação

O botão **Validar pasta** confere as cartas do filtro atual (a pasta aberta, "Sem pasta" ou todas). Ele grava o resultado em cada carta e mostra um relatório com:
- **Erros**, que reprovam a carta;
- **Avisos**, que não reprovam;
- **Na simulação**, o que a carta faz no simulador.

| Tipo | Erros |
|---|---|
| Todos | Falta o nome; tipo desconhecido; elemento inválido (exceto Técnica e Tática); `[ ]` ou `< >` desbalanceados |
| Jogador | Custo fora de 1 a 6; PB fora das centenas ou de 100 a 1200; PF fora das centenas ou abaixo de 100; posição não reconhecida |
| Goleiro | PB fora das centenas ou de 100 a 1200; PF fora das centenas ou abaixo de 100 |
| Técnica | Custo em PF fora das centenas ou abaixo de 100; tipo inválido |
| Tática | Custo fora de 0 a 8 |

Avisos: PB fora da média estimada para o custo (custo 1 = 200; 2 = 200 a 400; 3 = 400 a 600; 4 = 600 a 800; 5 = 800 a 1000; 6 = 1000 a 1200), Jogador sem colégio, habilidade que a simulação não usa, Goleiro com habilidades, Técnica sem bônus "+N PB", Tática com momento não reconhecido.

Salvar uma carta apaga a validação dela, então ela precisa ser validada de novo. Só cartas validadas aparecem no montador de baralhos.

### 2.8 Exportar e importar JSON

- **Exportar carta** (no formulário): baixa a carta aberta.
- **Selecionar cartas:** liga o modo de seleção, em que clicar numa miniatura marca ou desmarca a carta. Os botões **Selecionar todas desta pasta**, **Limpar seleção** e **Exportar selecionadas (N)** completam o modo. **Sair da seleção** volta ao modo normal.
- **Importar JSON:** aceita um ou vários arquivos.
  - Formatos aceitos: o arquivo exportado pelo editor, uma lista de cartas ou uma carta sozinha.
  - Cada carta precisa de `kind` válido e `name`. As outras são ignoradas e contadas.
  - Se o `id` já existir no banco, a carta entra como cópia com um id novo (nada é sobrescrito).
  - As cartas chegam sem validação.

Formato do arquivo exportado (as imagens vão em base64 dentro dele):

```json
{
  "formato": "super-onze-tcg/cartas",
  "versao": 1,
  "exportadoEm": "2026-12-05T03:10:00.000Z",
  "cartas": [ { "id": "...", "kind": "jogador", "name": "Shuya Goenji", "...": "..." } ]
}
```

No claude.ai o arquivo é salvo pela capacidade `downloads`, e o navegador pode pedir confirmação. Fora dele, o editor usa um download comum do navegador.

---

## 3. Aba Baralhos e simulação

### 3.1 Montador de baralhos

1. Clique em **Novo baralho** (ou escolha um salvo) e dê um nome.
2. Filtre por **Pasta** e **Tipo** e use **+** e **−** para pôr e tirar cópias. Só aparecem cartas validadas.
3. O **+** trava no limite: **1** cópia para Goleiros e cartas Super (elemento Dourado), **3** para as outras.
4. Escolha o **Goleiro inicial** entre os Goleiros do baralho.
5. Quando aparecer "✓ Baralho pronto para simular", clique em **Salvar baralho**.

O baralho fica pronto quando tem:
- exatamente **41 cartas**, contando todos os Goleiros;
- pelo menos 1 Goleiro, com o Goleiro inicial escolhido;
- cópias dentro dos limites e nenhuma carta diferente com o mesmo nome;
- todas as cartas ainda existentes e validadas.

O painel **Conteúdo** mostra o total, a contagem por tipo, a lista de cartas e os problemas que faltam resolver.

### 3.2 Simulação

Escolha o **Baralho A** e o **Baralho B** (pode ser o mesmo dos dois lados). Os ajustes são: partidas, limite de mão, jogadores no banco da IA, Espírito inicial e Espírito guardado para Táticas. O teto de Espírito é 8.

- **Rodar simulação** mostra a % de vitórias de cada baralho, empates após 30 rodadas de prorrogação, gols por partida, % de partidas com prorrogação, ataques perdidos, combates vencidos pelo ataque, chutes e conversão em gol, Técnicas e habilidades usadas, jogadores esgotados e PB perdido pelos Goleiros.
- **Ver uma partida** mostra o relato de um jogo inteiro, turno a turno.

O que a simulação entende das cartas:

| Tipo | Como é usado |
|---|---|
| Jogador | Atacante e Meio atacam; Defensor e Meio bloqueiam. Habilidades com `<Fase de Chute>` ou `<Fase de Ataque>` e bônus "+N PB" (ou o valor de `[Palavra: N]`) valem sempre na fase; com custo antes dos dois pontos ("Descarte N", "Pague N Espírito") ou `[Ativar: ...]` viram habilidades ativadas, usadas na pilha quando ajudam a vencer. "Uma vez por turno" é respeitado |
| Goleiro | O inicial defende com o seu PB e desgasta o seu PF por defesa. Os outros ficam no deck sem uso (a troca depende de efeitos) |
| Técnica | Bônus = primeiro "+N PB" do texto. As cores citadas no texto viram requisito de jogador deitado (Dourado vale por qualquer cor). Combinação exige 2 ou mais participantes |
| Tática | "compre N" compra cartas; "recupera N PB" cura um jogador; "+N PB" soma ao ataque |
| Treinador | "recupera N PB" cura 1 vez por tempo; "+N PB" soma por participante nos combates e no chute |

Ainda não são simulados: [Entrada], [Banco], [Contínuo], [Sinergia], [Atordoado], [Descarte], [Posição extra] e a troca de Goleiro.

A IA é simples e controla os dois lados:
- **Banco:** baixa Treinadores e jogadores de custo até 2 ao banco.
- **Escalação:** escala o maior PB possível, garantindo alguém para atacar e alguém para bloquear, sem nomes repetidos.
- **Ataque:** ataca com o mais forte e os ajudantes adjacentes com PB de 300 ou mais.
- **Bloqueio:** bloqueia quando o bloqueio soma pelo menos 60% do ataque.
- **Técnicas e habilidades:** usa só quando está perdendo e o recurso vira o resultado.

Por isso, os números servem para comparar baralhos e regras, não como jogo ótimo.

---

## 4. Armazenamento

O editor usa a capacidade `db` dos artefatos do claude.ai (API no estilo Firestore). Sem ela, os dados ficam só na sessão aberta.

| Coleção ou documento | Conteúdo |
|---|---|
| `cards/<id>` | Uma carta (modelo abaixo) |
| `decks/<id>` | `{name, cards: {idDaCarta: cópias}, gk: idDoGoleiroInicial, updatedAt}` |
| `templates/padrao` | Layout padrão do Jogador: `{layout, updatedAt}` |
| `templates/<tipo>` | Layout padrão de goleiro, tecnica, tatica e treinador |
| `meta/folders` | `{names: [...]}`: pastas criadas, inclusive vazias |

Modelo de uma carta:

```json
{
  "id": "cmx5fajp5n7w",
  "kind": "jogador",
  "folder": "VERMELHO",
  "name": "Shuya Goenji",
  "tabLabel": "JOGADOR",
  "school": "Raimon",
  "element": "Vermelho",
  "cost": 5,
  "position": "ATACANTE",
  "power": 800,
  "support": 300,
  "abilities": "*[Furacão de Fogo] <Fase de Chute>*\nDescarte 1 carta: ...",
  "img": "data:image/jpeg;base64,...",
  "crest": "data:image/png;base64,...",
  "icon": "",
  "imgZoom": 1, "imgX": 0, "imgY": 0, "imgRot": 0, "imgFlip": false,
  "cl": {"card": "#000000"},
  "ft": {"nm": {"c": "#ffffff", "b": true, "i": false}},
  "lay": {"ab": {"x": 5, "y": 84}},
  "val": {"ok": true, "errs": [], "warns": [], "notes": [], "at": 1796403000000},
  "updatedAt": 1796235336706
}
```

- `power` = PB e `support` = PF. O nome do campo é histórico: antes, PF eram "Pontos de Apoio".
- `cl` são as cores de contorno e `ft` as fontes por elemento: `c` cor, `b` negrito, `i` itálico.
- `lay` guarda só as diferenças do layout próprio da carta.
- `val` é apagado sempre que a carta é salva.
- Tamanho das imagens: a do jogador é reduzida para até 640 px (JPEG), o brasão para 128 px e o ícone para 160 px (PNG).
- Elementos com nomes antigos (Força, Fogo, Vento, Montanha, Relâmpago etc.) são convertidos para as cores atuais ao abrir a carta.

---

## 5. Mapa do código

O arquivo tem dois blocos `<script>`. O primeiro é o editor; o segundo traz validação, baralhos, simulação e JSON.

| Área | Funções e constantes principais |
|---|---|
| Constantes | `EL` (paleta), `OLD` (elementos antigos), `KINDS`, `HID` (o que cada tipo esconde), `DEF`, `POSBY`, `DL` (layout padrão), `NEW(kind)` |
| Desenho da carta | `cardHTML(c)`, `draw()`, `drawPrev()`, `fitAb()` (fonte automática das habilidades) |
| Formulário | `fill()`, `applyKind()`, `syncAdj()`, `syncCols()`, `syncFont()`, `setFont()` |
| Lista e pastas | `drawList()` / `drawList0()`, `folderNames()`, `fsel` (filtro atual) |
| Layout | `lyOf(c)`, `setL()`, `pick()`, modo `lay`, botões `l_save`, `l_card`, `l_clear`, `l_reset` |
| Validação | `validate(c)`, `parsePlayer(c)`, `abBlocks()`, `posFlags()`, `colorsIn()`, `pbBonus()`, `validateFolder()`, `showRep()` |
| Baralhos | `deckIssues(d)`, `renderBuilder()`, `initBuilder()`, `loadDecks()` |
| Motor de partida | `toEngine(c)`, `deckTemplate(d)`, `playDecks(o, seed, TA, TB)`, `simRun()`, `simOne()` |
| JSON | `saveJson()`, `wrap()`, `markSel()`, `setSelMode()`, importação em `#xfile` |
| Ganchos | `window.afterCards()`: chamado depois de cada redesenho da lista |

---

## 6. Limitações conhecidas e próximos passos

- Não há campo de **raridade**: hoje "Super" é deduzido pelo elemento Dourado.
- Exportação e importação de **baralhos** ainda não existem (só de cartas).
- A simulação ignora boa parte dos gatilhos (ver 3.2).
- Ao migrar para fora do claude.ai, é preciso trocar o `db` e o `downloads` por outra forma de armazenar e salvar arquivos (JSON em disco, IndexedDB ou um backend).
- Sugestão para o Claude Code: separar o motor (`validate`, `parsePlayer`, `toEngine`, `playDecks`) do HTML para testar e simular pelo terminal com Node.
