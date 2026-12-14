# Super Onze TCG — Documento de migração

Este arquivo reúne tudo o que foi criado até agora para o **Super Onze TCG**: as decisões de design, o Livro de Regras v0.6 completo, o modelo de dados das cartas, como funcionam o editor de cartas e o simulador, as cartas já criadas e o que ainda está em aberto. A ideia é servir de `CLAUDE.md` (ou de documento de referência) num repositório do Claude Code.

Data da compilação: 4 de dezembro de 2026.

---

## 1. Resumo do projeto

- **O que é:** um jogo de cartas (TCG) original para dois jogadores, baseado na franquia Super Onze (inspirada em Inazuma Eleven). Cada partida é um jogo de futebol.
- **Inspirações:** Inazuma Eleven TCG (Takara Tomy) e One Piece Card Game (Bandai). As inspirações são só ponto de partida: o jogo é original.
- **Papel do Claude até aqui:** desenvolvedor de TCG. Fez perguntas de design, manteve o Livro de Regras, construiu o editor de cartas e o simulador de partidas.
- **Idioma:** tudo em português do Brasil. Termo padronizado para as cartas de campo: **"Jogador"** (não "personagem").

### Artefatos existentes (claude.ai)

| Artefato | O que é | Link |
|---|---|---|
| Livro de Regras v0.5 | Documento (Claude Docs) com as regras oficiais. Cópia também no Project em `regras/Livro_de_Regras_v0.5.md` | https://claude.ai/artifact/RQUwrQgBrn9VV28toWpx1c |
| Editor de cartas | Página HTML única (editor + validação + baralhos + simulação), com banco de dados do artefato | https://claude.ai/artifact/UgiPgaeXUCBuWRvf76KgKF |
| Simulador de batalha (antigo) | Página HTML de testes de regras com cartas genéricas; não lê o banco de cartas | https://claude.ai/artifact/EaWVwVXxZSEY8C537qkGfi |
| Ideias de Cartas e Baralhos | Documento antigo, **descartado** pelo usuário (escala antiga, não usar). Deve ser apagado manualmente em Artifacts | https://claude.ai/artifact/8PBwBRaY48BZmi3L4ew63k |

Os arquivos-fonte que acompanham este documento:
- `editor-cartas.html`: o editor completo (versão 32).
- `simulador.html`: o simulador antigo (versão 7).

---

## 2. Livro de Regras v0.6 (texto completo)

### 2.1 Visão geral
Um jogo de cartas para dois jogadores, em que cada partida é um jogo de futebol em **2 tempos**. Para marcar um gol, o atacante precisa **furar a defesa** (combate entre jogadores na linha) e depois **vencer o goleiro** (duelo final). Não há aleatoriedade nos combates: tudo se resolve com números, técnicas e o desgaste dos jogadores, o que abre espaço para leitura do oponente.

Vence quem marcar mais gols ao fim do 2º tempo. Em caso de empate, vai à prorrogação.

### 2.2 Montagem do deck
- Deck único de **41 cartas**.
- **1 Goleiro no mínimo.** O deck pode ter mais de um Goleiro, com até **3 cópias de cada**, como qualquer outra carta. O jogador escolhe o **Goleiro inicial**; os demais são embaralhados no deck. Todos os Goleiros contam entre as 41 cartas.
- Cópias por carta: até **3** de cada carta (Jogadores, Goleiros, Técnicas, Táticas e Treinadores).
- **Limite por nome:** o deck pode ter cartas **diferentes** com o mesmo nome, mas a soma das cópias de um mesmo nome é no máximo **3**. Ex.: 2x Shuya Goenji de custo 3 e 1x Shuya Goenji de custo 5.
- Não há mínimo de jogadores por posição: a posição define quem pode atacar e quem pode bloquear.
- Escala numérica: **Pontos de Batalha (PB)** de 100 a 1200 (100 é fraquíssimo, como Kakeru Megane; 1000 é um craque de nível mundial, como Edgar) e **Pontos de Fôlego (PF)** em centenas, a partir de 100. **Todos os valores do jogo são sempre em centenas** (PB, PF, desgaste do Goleiro, custos de PF das Técnicas). O PF é o desgaste em PB que o jogador sofre ao participar de um combate.
- **PB médio por custo de jogador (estimativa, não obrigação):** custo 1 = 200; custo 2 = 200 a 400; custo 3 = 400 a 600; custo 4 = 600 a 800; custo 5 = 800 a 1000; custo 6 = 1000 ou mais (máximo 1200).
- **Custo de escalação** dos jogadores: de **1 a 6** de Espírito. As Técnicas não custam Espírito: custam **PF**.
- **Raridades:** Comum, Incomum e Rara.

### 2.3 Tipos de carta
- **Jogador:** posição (Atacante, Meio-campo ou Defensor), elemento, escola/time, PB, PF e custo de escalação (1 a 6). Algumas cartas têm 2 posições (ex.: Meio/Atacante), mais versáteis, porém mais fracas ou caras.
- **Goleiro:** o deck tem 1 ou mais, com até 3 cópias de cada. O Goleiro inicial entra **gratuitamente** na Zona do Goleiro antes do 1º turno e não conta entre as 5 cartas da mão inicial. Tem PB base (ex.: 500) e **PF** (geralmente 100), que é o seu desgaste por defesa. Sofre desgaste ao defender chutes e ao usar Técnicas de Defesa. **Nunca é atordoado** e nunca vai ao descarte por desgaste.
  - **Substituir o Goleiro:** um Goleiro da mão só pode substituir o Goleiro atual por meio de um efeito de Técnica, Tática, Treinador ou habilidade, nunca por conta própria. O Goleiro substituído vai à pilha de descarte, e o novo entra com os PB cheios (valor original da carta).
  - Ao sofrer um gol, seus PB voltam ao valor original no fim do turno.
  - Goleiros **não têm custo de Espírito**.
- **Técnica Hissatsu:** ver 2.9.
- **Tática:** efeito que dura até o fim do turno atual.
- **Treinador:** só pode ser colocado no banco, onde **ocupa uma vaga** e **não gera Espírito**. Não entra em campo. Tem efeitos no banco ou ao ser descartado.

#### Gatilhos de habilidade dos jogadores
- **[Entrada]** Quando este jogador for escalado ao campo (do banco ou da mão), [efeito]. Ex.: "[Entrada] Escolha 1 jogador seu em campo. Ele ganha +100 de PB até o fim do turno."
- **[Banco]** Enquanto este jogador estiver no banco, [efeito]. Ex.: "[Banco] Seus jogadores Vermelhos custam 1 a menos para escalar."
- **[Descarte]** Quando este jogador for descartado da mão ou do banco, por custo ou por efeito de carta, [efeito]. Sair do jogo por PB zerados não conta como descarte.
- **[Atordoado]** Quando os PB deste jogador chegarem a zero ou menos (ele sai do jogo e vai ao descarte), [efeito]. Só ativa [Atordoado], não [Descarte]. Ex.: "[Atordoado] Ganhe 1 Espírito."
- **[Contínuo]** Enquanto este jogador estiver em campo, [efeito]. Ex.: "[Contínuo] Seus jogadores adjacentes ganham +100 de PB."
- **[Sinergia: critério]** Se houver [condição] entre os jogadores adjacentes, [bônus]. Ex.: "[Sinergia: Raimon] Se houver um jogador de Raimon adjacente, este jogador ganha +100 de PB até o fim do turno."
- **[Posição extra]** Neste turno, este jogador age como [posição]. Ex.: "[Posição extra] Pague 1 Espírito: este jogador age como Meio-campo até o fim do turno."
- **[Palavra-chave: valor]** Habilidade com nome e valor, que vale de forma automática na fase indicada. Ex.: "[Artilheiro: 300] <Fase de Chute> Quando este jogador estiver chutando, ele ganha +300 PB até o fim do Duelo final."
- **[Ativar: Nome]** Habilidade ativada pelo dono. O custo vem antes dos dois pontos e o efeito depois. Ex.: "[Ativar: Furacão de Fogo] <Fase de Chute> Descarte 1 carta: este jogador ganha +300 PB até o fim do Duelo final. Uma vez por turno."

> Notação: `[Ativar: Nome]` e `<Fase>` ficam **apenas como exemplos**, não como notação oficial obrigatória (decisão do usuário). Nomes de habilidade iguais a nomes de cartas ou técnicas são permitidos.

#### Regras gerais de habilidades
- Cada texto de carta diz se o efeito é obrigatório ou opcional ("você pode").
- A duração de qualquer bônus ou penalidade vem **sempre escrita na carta**.
- **<Fase>:** o texto pode indicar a fase em que a habilidade vale ou pode ser usada (Fase de Compra, Fase de Preparação, Fase de Ataque, Fase de Chute ou Fase Final). Sem indicação, vale em qualquer fase.
- **Habilidades ativadas** entram na pilha de resposta como as Técnicas. O limite de uso (ex.: "uma vez por turno") vem escrito na carta.
- Descartar uma carta da mão como custo ativa o [Descarte] dela, mas nunca o [Atordoado].
- Recursos que as habilidades podem gerar: PB temporário (+100 a +300), recuperação de PB perdidos, Espírito extra (+1 imediato), compra de cartas (até 1 por habilidade), busca de um jogador específico no deck e recuperação de uma carta do descarte.
- Efeitos específicos também são permitidos: trocar de posição, trocar dois jogadores de lugar na linha, reduzir o PB temporário dos adversários, descartar cartas da mão do oponente e impedir o oponente de usar Técnicas. Efeitos disruptivos são permitidos em qualquer raridade, mas devem ser leves (ex.: descartar 1 carta aleatória, impedir só 1 Técnica).

### 2.4 Elementos
Quatro elementos, identificados apenas pela cor. Não há ciclo de vantagem.

| Elemento | Cor principal | Cor escura |
|---|---|---|
| Vermelho | `#D64545` | `#6E1C1C` |
| Azul | `#3B7DD8` | `#16407D` |
| Verde | `#3FAE5A` | `#17532A` |
| Roxo | `#8A56C9` | `#3F1F6C` |

- Elementos e escolas aparecem de duas formas:
  1. **Requisitos de técnica:** as técnicas exigem jogadores de certos elementos **deitados** (participando do combate do seu lado). O Espírito é genérico e não tem cor.
  2. **Sinergia de vizinhança:** só ativa quando há um jogador com efeito relacionado entre os adjacentes. Nos demais casos, os PB só se somam.

### 2.5 O campo
Cada jogador tem: uma **linha de 5 lugares**, **1 Zona do Goleiro** e **1 Banco** com até **5** lugares.

- **Posições e funções:** só Atacantes e Meio-campos podem iniciar um ataque, e só Defensores e Meio-campos podem bloquear. O mesmo vale para os ajudantes adjacentes. Cartas com 2 posições têm as duas funções. Efeitos de cartas podem permitir agir como outra posição enquanto durar o efeito.
- **Nomes repetidos:** só pode haver 1 jogador com o mesmo nome entre a linha e o banco, mesmo que sejam cartas diferentes. Uma cópia na mão só pode ser jogada quando a outra tiver saído do jogo.
- **Deitar e levantar:** um jogador **deitado** (virado de lado) já participou de um combate e não pode atacar nem bloquear. Ele se levanta no início do próximo turno do seu dono. Só jogadores deitados sofrem desgaste de PF. **Adjacentes** são os jogadores imediatamente à esquerda e à direita.

### 2.6 Espírito (recurso)
- Cada jogador começa a partida com **1 Espírito**.
- Jogadores são baixados da mão ao **banco gratuitamente**, até 5 lugares. O Treinador também ocupa um lugar.
- Cada jogador no banco gera **1 Espírito** na **Fase de Preparação do próprio turno**, inclusive no turno pacífico, **antes** de novos jogadores serem baixados ao banco. No turno do oponente não gera Espírito. O que sobra **acumula**, com **teto de 8 Espírito** (fixado após simulações).
- Treinadores no banco não geram Espírito.
- Um jogador que vai ao campo deixa de gerar Espírito. **Tensão central do jogo:** poder em campo contra economia no banco.
- O Espírito é usado **exclusivamente** para escalar jogadores (custo 1 a 6), ativar Táticas e pagar efeitos de habilidades. **Técnicas Hissatsu não custam Espírito.**
- A escalação ao campo, do banco ou direto da mão, só acontece na Fase de Preparação do próprio turno.
- Jogadores em campo **não voltam ao banco** durante um tempo (só no intervalo ou por efeito de carta), e um lugar ocupado da linha não aceita outro jogador.
- No **intervalo**, o Espírito acumulado zera, cada jogador reorganiza banco e campo livremente, e todos os jogadores deitados se levantam.

### 2.7 Estrutura da partida
- **Preparação inicial:** sorteio define quem inicia. Cada jogador começa com **1 Espírito** e compra **5 cartas** (o Goleiro inicial não conta; os outros Goleiros são embaralhados no deck antes da compra).
- **Duração:** 2 tempos de **7 turnos** (14 turnos). O 1º turno de cada tempo é **pacífico** (sem ataque), seguido de 6 turnos de ataque alternados, com **3 ataques para cada jogador** por tempo:
  - 1º tempo: turno 1 pacífico (A), depois B, A, B, A, B, A.
  - 2º tempo: quem começou o 1º tempo joga em segundo: turno 1 pacífico (B), depois A, B, A, B, A, B.
- **Turno:** 5 fases, nesta ordem: **Fase de Compra, Fase de Preparação, Fase de Ataque, Fase de Chute e Fase Final**. No turno pacífico só há Compra, Preparação e Final. A Fase de Chute só acontece se o ataque for bem-sucedido.
- **Limite de mão:** 8 cartas, conferido na Fase Final do próprio turno. O jogador descarta, à sua escolha, até ficar com 8 ou menos (esse descarte não tem importância para gatilhos).

### 2.8 Sequência de um turno
1. **Fase de Compra:** os dois jogadores compram 1 carta, e o jogador ativo **levanta** seus jogadores deitados.
2. **Fase de Preparação:** o jogador ativo, nesta ordem, gera Espírito (1 por jogador já no banco), baixa jogadores ao banco gratuitamente, escala jogadores à linha (pagando Espírito) e pode jogar Táticas. Quem defende só pode jogar Táticas. No turno pacífico, segue direto para a Fase Final.
3. **Fase de Ataque** (da Declaração até a Resolução):
   - **Declaração do ataque:** o atacante **deita** um Atacante ou Meio-campo em pé (o **atacante principal**) e pode deitar também os adjacentes que sejam Atacantes ou Meio-campos para ajudar. Sem nenhum Atacante ou Meio-campo em pé, o ataque é perdido.
   - **Bloqueio:** o defensor pode **recusar** o bloqueio ou **deitar** um Defensor ou Meio-campo em pé para bloquear, podendo deitar também os adjacentes que sejam Defensores ou Meio-campos.
   - **Combate:** total de PB do ataque contra total de PB do bloqueio. Técnicas de Ataque e de Bloqueio e habilidades ativadas entram numa **pilha de resposta**: os jogadores alternam até os dois passarem; o atacante age primeiro. As Técnicas custam PF (subtraídos na Fase Final), e seus requisitos só podem ser cumpridos por jogadores deitados (ou pelo Goleiro, quando a carta permitir).
   - **Resolução:** maior total vence. Se o atacante perder, não há Fase de Chute. Se vencer, ou se o bloqueio foi recusado, o ataque é bem-sucedido.
4. **Fase de Chute** (só se o ataque for bem-sucedido):
   - **Chute:** qualquer jogador deitado no ataque pode ser o **chutador**. O PB do chute é só o PB do chutador, mais Técnicas de Chute.
   - **Duelo final:** PB do chutador contra os PB atuais do Goleiro, com Técnicas de Chute e de Defesa e habilidades ativadas na pilha, nas mesmas regras do combate. Se o chutador vencer, **é gol**.
5. **Fase Final:**
   - **Desgaste dos jogadores de linha:** todo jogador deitado que participou de ataque ou defesa subtrai dos PB atuais o seu PF mais o custo de PF de todas as Técnicas que ativou no turno. Com PB zero ou menos, sai do jogo, vai ao descarte e ativa [Atordoado]. Pode-se ativar uma Técnica mesmo que o custo vá zerar os PB. O desgaste acontece uma única vez por combate.
   - **Desgaste do Goleiro:** sempre que defende um chute, subtrai dos PB o **seu PF** (geralmente 100, definido na carta) mais o custo de PF das Técnicas de Defesa usadas. Com 0 PB, continua na Zona do Goleiro.
   - **Reset após o gol:** quando o Goleiro sofre gol, seus PB voltam ao valor original no fim do turno. PB perdidos pelo Goleiro **não** voltam no intervalo, só ao sofrer gol ou por efeito de carta.
   - PB perdidos só se recuperam por efeitos de cartas (Técnicas, Táticas e Treinadores).
   - **Limite de mão:** o jogador ativo descarta até ficar com 8 cartas ou menos.

**Empates — Chance de Ouro:** quando a disputa de PB empata (no combate ou no duelo final do chute), acontece a fase **Chance de Ouro**:
1. Os dois jogadores revelam a carta do topo do próprio baralho.
2. Se a carta revelada for um **Jogador** ou uma **Tática**, o lado de quem revelou ganha **custo da carta × 100 PB** (ex.: Jogador de custo 3 = +300 PB). Goleiro e Treinador contam como Jogador, mas não têm custo: rendem **+0 PB**.
3. Se for uma **Técnica**, o lado de quem revelou ganha **PB iguais ao custo** da Técnica (ex.: Técnica de 300 PF = +300 PB).
4. O bônus vale só para esta disputa. As cartas reveladas vão para a pilha de descarte.
5. Se empatar de novo, repete-se a Chance de Ouro. Quem não tiver cartas no baralho ganha +0. Se nenhum dos dois tiver cartas, **o defensor vence**.

### 2.9 Técnicas, Táticas e Treinadores
Tipos de Técnica Hissatsu:
- **Ataque:** soma PB ao ataque no combate.
- **Bloqueio:** soma PB ao bloqueio no combate.
- **Chute:** soma PB no chute.
- **Defesa:** reforça o Goleiro no duelo final. O Goleiro paga o custo de PF.
- **Combinação:** exige 2 ou mais jogadores deitados que cumpram os requisitos da carta; efeito forte. Salvo indicação, o custo de PF é pago pelo jogador principal do combate. É a única forma de o Goleiro participar do ataque (a carta precisa dizer); participar não tem custo e ele continua defendendo.

Todas as Técnicas têm custo em **PF**, sempre em centenas e **sem teto** (ex.: 100, 200, 300 PF), e **não custam Espírito**. O custo é subtraído no fim do turno dos PB de quem ativou. Requisitos de elemento são cumpridos pelos jogadores deitados ou pelo Goleiro (Técnicas de Defesa).

- **Táticas:** duram até o fim do turno atual. Cada Tática diz quando pode ser jogada e quanto Espírito custa.
- **Treinadores:** ficam no banco, ocupam uma vaga, não geram Espírito e não entram em campo. Têm efeitos no banco ou quando descartados. Um Treinador só sai do banco sendo substituído por outra carta, e só se não houver espaço livre no banco. O [Descarte] dele não ativa quando é substituído.

### 2.10 Efeitos negativos
Efeitos negativos são efeitos que uma carta aplica **contra o adversário** ou contra os jogadores dele. Valem só pelo tempo escrito na carta; quando esse tempo acaba, tudo volta ao normal. Se a carta não disser a duração, o efeito vale até o fim da fase em que foi aplicado.

- **Esgotamento (verbo "esgote"):** os PB do jogador alvo **passam a valer 0** pelo tempo descrito na carta (ex.: Subjulgar e Terremoto: durante a fase de combate atual).
  - O jogador **continua em campo** e continua participando do ataque ou da defesa; só a força dele deixa de contar. Os bônus que o próprio jogador daria a si mesmo também ficam em 0; Técnicas jogadas pelo lado dele continuam somando ao total normalmente.
  - Ele **não** vai ao descarte e **não** ativa [Atordoado]: os PB reais dele não mudam; eles só "contam como 0" enquanto o efeito durar.
  - O desgaste (PF e custo de Técnicas) acontece normalmente no fim do combate, calculado sobre os PB reais.
  - Atenção à diferença: **Esgotamento** é temporário e vem de um efeito; **[Atordoado]** é o gatilho de quando os PB reais chegam a zero e o jogador sai do jogo.
- **Descarte forçado:** o adversário descarta cartas da mão (ex.: Zona Mortal, Impulso Duplo). Se a carta disser "aleatoriamente" (ex.: Shuichiro Domen, Escâner Defensivo), a carta é sorteada; caso contrário, **quem descarta escolhe**. Se a mão tiver menos cartas que o pedido, descarta o que tiver.
- **Bloqueio de cartas:** o adversário não pode jogar mais cartas (Técnicas e Táticas) durante o tempo indicado (ex.: Deslize Mortal: até o fim da fase). Habilidades já em campo continuam podendo ser ativadas, salvo se a carta disser o contrário.
- **Bloqueio de habilidades do Goleiro:** o Goleiro adversário não pode ativar habilidades que tenham custo durante o tempo indicado (ex.: Zona Mortal). Habilidades sem custo e Técnicas de Defesa continuam permitidas.
- **Penalidades de PB:** reduções temporárias dos PB do adversário ou do próprio lado (ex.: "−100 PB durante esta fase"). O total de um lado no combate nunca fica abaixo de 0.
- **Proteção contra alvo:** um jogador com o texto "seu adversário não pode escolher este jogador como alvo" (ex.: Jin Kageno) não pode ser escolhido por efeitos negativos como o Esgotamento.
- **Remoção:** efeitos que dizem "remova quaisquer efeitos negativos" (ex.: Trovão Trovão Explode!!!) cancelam na hora todos os efeitos negativos ativos sobre o seu lado: Esgotamento, bloqueios e penalidades de PB. Cartas já descartadas não voltam.
- **Acúmulo:** efeitos negativos diferentes se somam. O mesmo jogador esgotado duas vezes continua com PB 0 (não fica negativo).

### 2.11 Fim da partida
Vence quem tiver mais gols ao fim do 2º tempo. Empate: **prorrogação** por rodadas completas (os dois atacam 1 vez; vence quem marcar enquanto o outro não marca). Repete-se até haver vencedor. Quem ataca primeiro em cada rodada é sorteado.

### 2.12 Primeiro set
- Lançamento com **2 Starter Decks** e nenhum booster: **Raimon** (elemento prioritário **Vermelho**) e **Instituto Imperial** (elemento prioritário **Roxo**).
- Raridades Comum, Incomum e Rara.
- Composição prevista de cada deck (41 cartas): 1 Goleiro, 20 Jogadores, 15 Técnicas e 5 Treinadores, com cópias. Sem Táticas. *(Com a regra de vários Goleiros, a composição dos starters ainda será redefinida pelo usuário.)*

---

## 3. Editor de cartas (`editor-cartas.html`)

Página HTML única, sem build, com JavaScript puro. Usa a capacidade `db` dos artefatos do claude.ai (`await window.claude.use("db")`, API estilo Firestore: `collection`, `doc`, `set`, `update`, `delete`, `orderBy`, `onSnapshot`). Sem `db`, funciona só na sessão (dados em memória). **Ao migrar para fora do claude.ai, esse armazenamento precisa ser trocado** (ex.: arquivos JSON, SQLite, IndexedDB ou um backend).

Fonte: Barlow / Barlow Condensed (Google Fonts). Tema claro e escuro.

### 3.1 Abas
1. **Cartas:** formulário de edição, prévia da carta, layout, cartas salvas, pastas e validação.
2. **Baralhos e simulação:** montador de baralhos e simulador com as cartas validadas.

### 3.2 Tipos de carta e campos
`KINDS = {jogador, goleiro, tecnica, tatica, treinador}`

| Tipo | Elementos visíveis na carta | Observações |
|---|---|---|
| Jogador | tudo (custo, nome, colégio, brasão, imagem, abas, habilidades, PB, PF) | custo 1 a 6 Espírito |
| Goleiro | sem custo (gem); tem PB e PF | Goleiros são gratuitos |
| Técnica | sem colégio, brasão, PB e PF | campo custo = **PF** (centenas, mín. 100, sem teto); aba direita = tipo (Ataque, Bloqueio, Chute, Defesa, Combinação) |
| Tática | igual à Técnica | custo em Espírito; aba direita = Preparação ou Reação |
| Treinador | como Jogador, sem PB e PF | aba direita = Banco/Treinador |

### 3.3 Modelo de dados de uma carta (coleção `cards`)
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
  "imgZoom": 1.06, "imgX": -2.94, "imgY": 0.43, "imgRot": 0, "imgFlip": false,
  "cl": {"card": "#000000", "name": "#000000", "school": "#000000", "img": "#000000", "tabJ": "#000000", "tabP": "#000000", "ab": "#000000"},
  "ft": {"nm": {"c": "#fff", "b": true, "i": false}},
  "lay": {"ab": {"x": 5, "y": 84}},
  "val": {"ok": true, "errs": [], "warns": [], "notes": [], "at": 1796403000000},
  "updatedAt": 1796235336706
}
```
- `power` = **PB**; `support` = **PF** (nome histórico do campo; antes era "Pontos de Apoio").
- `cl`: cor do contorno por elemento da carta. `ft`: cor, negrito e itálico da fonte por elemento (`nm` nome, `gem` custo, `sn` colégio, `tj`/`tp` abas, `ab` habilidades, `pw` PB, `sp` PF).
- `lay`: layout próprio só desta carta (diferenças em relação ao layout do tipo).
- `val`: resultado da última validação. **É apagado ao salvar a carta** (editar exige validar de novo).
- Imagens ficam em base64 dentro do documento (imagem do jogador redimensionada para até 640 px em JPEG; brasão 128 px e ícone 160 px em PNG).

Outras coleções e documentos:
- `templates/padrao` (layout do Jogador) e `templates/<tipo>` (layouts dos outros tipos): `{layout, updatedAt}`.
- `meta/folders`: `{names: [...]}`, pastas criadas vazias.
- `decks`: `{name, cards: {cardId: copias}, gk: cardIdGoleiroInicial, updatedAt}`.

### 3.4 Layout da carta
Proporção em `cqw` (container query width). Layout padrão `DL`:
```js
{gem:{x:5,y:1.8,w:11.5,h:11.5,fs:8}, nm:{x:20.5,y:1.8,w:56,h:11.5,fs:7.6},
 sn:{x:76.5,y:1.5,w:20,h:3.6,fs:3.2}, cr:{x:82.5,y:5.4,w:8,h:8},
 art:{x:5,y:14.5,w:90,h:68}, tj:{x:5,y:76.5,w:24,h:6,fs:3.5}, tp:{x:71,y:76.5,w:24,h:6,fs:3.5},
 ab:{x:5,y:84,w:90,h:39,fs:3.8}, pw:{x:5,y:123.7,w:26,h:12.5,fs:12.5}, sp:{x:69,y:123.7,w:26,h:12.5,fs:12.5}}
```
- Modo "Editar layout da carta": clicar seleciona, arrastar move, ponto azul redimensiona; campos X, Y, Largura, Altura e Fonte.
- Botões: **Salvar layout deste tipo**, **Salvar layout só nesta carta**, **Voltar ao layout do tipo**, **Restaurar original**.

### 3.5 Recursos do editor
- Upload e ajuste da imagem (zoom, arrastar, rotação, espelhar), brasão do colégio e ícone do elemento.
- Cores de contorno por parte da carta; cor, negrito e itálico da fonte por elemento de texto.
- Caixa de habilidades:
  - `*texto*` vira **negrito** e `/texto/` vira *itálico* (símbolo colado ao texto e separado das palavras vizinhas).
  - `[...]` sai em negrito.
  - Palavras de cor (Vermelho/a, Azul/Azuis, Verde/s, Roxo/a, com plurais e sem diferenciar maiúsculas) saem em **negrito na cor do elemento**.
  - Negrito comum herda a cor do texto (preto por padrão).
  - A fonte **diminui automaticamente** até o texto caber na caixa (mínimo 1,2 cqw).
- **Copiar carta:** cria uma cópia não salva, com " (cópia)" no nome e a mesma pasta.
- **Pastas:** campo "Pasta", filtro por pasta, agrupamento em "Todas", criar pasta vazia e renomear pasta (move todas as cartas).
- **Nova carta** mantém a pasta aberta.

### 3.6 Validação (botão "Validar pasta")
Valida as cartas do filtro atual (uma pasta, "Sem pasta" ou todas), grava `val` em cada carta e mostra um relatório com ✓/✗, **erros**, **avisos** e **o que a carta faz na simulação**.

Erros (reprovam a carta):
- Todos: falta o nome; tipo desconhecido; elemento inválido (exceto Técnica e Tática); colchetes `[ ]` ou sinais `< >` desbalanceados.
- Jogador: custo fora de 1 a 6; PB fora das centenas ou de 100 a 1200; PF fora das centenas ou abaixo de 100; posição não reconhecida (aceita textos com "atac", "meio", "defens").
- Goleiro: PB fora das centenas ou de 100 a 1200; PF fora das centenas ou abaixo de 100.
- Técnica: custo em PF fora das centenas ou abaixo de 100; tipo inválido.
- Tática: custo fora de 0 a 8.

Avisos (não reprovam):
- **PB fora da média estimada para o custo** (a faixa por custo é só estimativa).
- Jogador sem colégio; habilidades que a simulação não usa; Goleiro com habilidades; Técnica sem "+N PB"; Tática com momento não reconhecido; efeitos de Tática/Treinador não usados.

### 3.7 Montador de baralhos
- Só lista cartas **validadas** (`val.ok`), com filtro por pasta e tipo, botões + e −.
- O + trava no limite: **3** por carta e **3** somando as cartas de mesmo nome.
- Mostra total X / 41, contagem por tipo, seleção do **Goleiro inicial** e lista de problemas.
- Baralho pronto quando: exatamente 41 cartas (contando todos os Goleiros); ao menos 1 Goleiro; Goleiro inicial escolhido entre os do baralho; cópias dentro do limite; no máximo 3 cópias somando as cartas de mesmo nome; todas as cartas ainda validadas e existentes.
- Observação: o editor **não tem campo de raridade**. As cartas Super foram descartadas na v0.6 (podem voltar numa expansão).

### 3.8 Simulador dentro do editor
IA simples controla os dois baralhos (A e B). Regras da v0.5 com teto 8 de Espírito. Configurações: partidas, limite de mão, jogadores no banco da IA, Espírito inicial, Espírito guardado para táticas. Saídas: % de vitórias de cada baralho, empates após 30 rodadas de prorrogação, gols por partida, % com prorrogação, ataques perdidos, combates vencidos pelo ataque, chutes, conversão, técnicas e habilidades usadas, atordoados, PB perdido pelos Goleiros; e o relato de uma partida.

Como as cartas viram dados do motor (`toEngine`):
- **Jogador:** `atk` (Atacante ou Meio), `blk` (Defensor ou Meio), cor, custo, PB, PF e habilidades interpretadas:
  - Blocos `[Nome] <Fase> texto`. Fase de Chute ou de Ataque + bônus `+N PB` (ou o valor de `[Palavra: N]`).
  - Sem custo → bônus **sempre ativo** na fase (`shotP` ou `atkP`).
  - Com custo antes dos dois pontos (`Descarte N`, `Pague N Espírito`) ou `[Ativar: ...]` → **habilidade ativada** usada na pilha quando ajuda a vencer; "uma vez por turno" é respeitado.
  - Outras habilidades são ignoradas.
- **Goleiro:** o inicial vai à Zona do Goleiro; os outros ficam no deck como cartas sem uso (a troca depende de efeitos, ainda não simulados).
- **Técnica:** tipo, custo em PF, bônus = primeiro `+N PB` do texto, requisitos = cores citadas no texto. Combinação exige 2+ participantes.
- **Tática:** "compre N" → compra; "recupera N PB" → cura; "+N PB" → soma ao ataque.
- **Treinador:** "recupera N PB" → cura 1 vez por tempo; "+N PB" → soma por participante nos combates e no chute.

IA (resumo): baixa Treinadores e jogadores de custo ≤ 2 ao banco (até o limite configurado), escala o melhor PB possível garantindo alguém que ataque e alguém que bloqueie (sem nomes repetidos na linha), ataca com o mais forte e ajudantes adjacentes com PB ≥ 300, bloqueia se o bloqueio somar ao menos 60% do ataque, usa Técnicas e habilidades só quando estão perdendo e o recurso vira o resultado, chuta com o maior PB + bônus de chute.

---

## 4. Simulador antigo (`simulador.html`)

Ferramenta de calibragem de regras com **cartas genéricas** (não lê o banco). Baralho fixo: 20 jogadores (Atacantes, Meio-campos, Defensores com custos 1 a 5), 12 técnicas, 4 táticas e 4 treinadores. Parâmetros editáveis: tetos de Espírito a comparar, partidas, limite de mão, banco da IA, PF dos jogadores, PB por custo (1 a 5), Espírito inicial, PF e PB do Goleiro, reserva para táticas.

Achados das simulações:
- Teto de Espírito quase irrelevante (~1% de desperdício com teto 8) → teto fixado em **8**.
- O **PB do Goleiro** é a principal alavanca de gols: Goleiro 400 → ~2,2 gols/partida e 24% de prorrogação; 500 → ~1,6 gols e 30%; 600 → ~1,4 gols e 43%.
- **Início lento:** 39 a 45% dos primeiros ataques são perdidos por falta de Atacante/Meio em pé, por causa do Espírito inicial 1 e da geração antes de baixar o banco. Sugestões não decididas: Espírito inicial 2 ou 3, ou gerar Espírito depois de baixar o banco.

---

## 5. Cartas já criadas (pasta VERMELHO)

Ambas seguem o Livro de Regras v0.6.

| Nome | Tipo | Elemento | Colégio | Posição | Custo | PB | PF | Habilidade |
|---|---|---|---|---|---|---|---|---|
| Shuya Goenji | Jogador | Vermelho | Raimon | Atacante | 5 | 800 | 300 | *[Furacão de Fogo] <Fase de Chute>* Descarte 1 carta: este jogador ganha +300 PB durante este chute. Uma vez por turno. |
| Ryugo Someoka | Jogador | Vermelho | Raimon | Atacante | 2 | 400 | 100 | *[Artilheiro: 200] <Fase de Chute>* Quando este jogador estiver chutando, ele ganha +200 PB durante este chute. |

As cartas completas (com imagens em base64) estão no banco do artefato Editor de cartas. Para exportá-las, peça ao Claude no claude.ai para ler a coleção `cards` e salvar um JSON, ou adicione um botão de exportação ao editor.

---

## 6. Histórico de decisões importantes

- Elementos: começaram como Força/Velocidade/Controle/União, depois Fogo/Floresta/Vento/Montanha/Relâmpago, e terminaram como **cores**: Vermelho, Azul, Verde, Roxo e Dourado (Super). O editor converte nomes antigos (`OLD`).
- "Poder/Apoio" → "Pontos de Batalha/Pontos de Apoio" → **PB/PF (Pontos de Fôlego)**.
- Escala: começou em 100–1000, hoje **100–1200**, tudo em centenas.
- Campo horizontal com mecânica de **deitar** (estilo "tap") e PF de desgaste.
- Teto de Espírito: 6 → **8**.
- Técnicas passaram a custar **PF** em vez de Espírito.
- Goleiro: sem desgaste → desgaste fixo 100 → **desgaste = PF da carta**; reset após sofrer gol; sem custo; vários Goleiros por deck (até 3 cópias de cada, desde a v0.6), troca só por efeito.
- Fases do turno nomeadas: Compra, Preparação, Ataque, Chute, Final.
- Habilidades ativadas entram na pilha; descarte como custo ativa só [Descarte].
- Faixa de PB por custo é **estimativa**, não regra.
- Gatilho **[Esgotado] renomeado para [Atordoado]** (o nome "Esgotamento" ficou para o efeito negativo que zera os PB).
- Empates de PB deixaram de ir direto ao defensor: agora vão para a **Chance de Ouro**.
- **Efeitos negativos** (seção 2.10): Esgotamento = PB contam como 0 pelo tempo da carta, sem sair do jogo e sem ativar [Atordoado].

---

## 7. Pendências e ideias em aberto

1. Composição dos **starter decks** com a regra de vários Goleiros (o usuário vai definir).
2. **Início lento** da partida (Espírito inicial / ordem de geração), ainda sem decisão.
3. Criar as cartas dos starters Raimon e Instituto Imperial no editor (até lá, não há 41 cartas válidas para simular).
4. Campo de **raridade** no editor (as cartas Super e o elemento Dourado foram descartados na v0.6).
5. Simulador: efeitos de troca de Goleiro, [Entrada], [Banco], [Contínuo], [Sinergia], [Atordoado], [Descarte] e [Posição extra] ainda não são simulados.
6. Exportação/importação das cartas e baralhos em JSON (útil para a migração).
7. Livro de Regras: o parágrafo "Limite de mão" da seção 7 e o item da Fase Final repetem a mesma regra (pode-se remover um).
8. Apagar manualmente o documento "Ideias de Cartas e Baralhos" (descartado).

---

## 8. Sugestão de estrutura no Claude Code

```
super-onze-tcg/
├── CLAUDE.md                  # este documento (ou um resumo apontando para docs/)
├── docs/
│   └── livro-de-regras.md     # seção 2 deste arquivo
├── data/
│   ├── cards.json             # exportação da coleção `cards`
│   └── decks.json             # exportação da coleção `decks`
├── src/
│   ├── editor/                # editor-cartas.html quebrado em HTML/CSS/JS
│   ├── engine/                # motor de partida (playDecks, toEngine, validate)
│   └── sim-legacy/            # simulador.html
└── tests/                     # testes do validador e do motor
```

Ao separar o motor (`validate`, `parsePlayer`, `toEngine`, `playDecks`) do HTML, fica fácil escrever testes e rodar simulações em lote pelo terminal com Node.
