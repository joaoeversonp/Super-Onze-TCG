# Super Onze TCG — projeto piloto

Jogo no navegador, sem instalação. Feito a partir do Livro de Regras v0.5 e da base `cartas 25.json`.

## Como jogar

- **Online:** https://joaoeversonp.github.io/Super-Onze-TCG/ (também dá para instalar como app no celular).
- **No seu computador:** dê dois cliques em `dist/super-onze-tcg.html`. Abre em qualquer navegador (Chrome, Edge, Firefox). Fora do claude.ai, os botões de download de JSON funcionam direto.

## Jogar on-line com um amigo

1. Os dois abrem o arquivo `super-onze-tcg.html` no navegador (Chrome, Edge ou Firefox) e escolhem **On-line** no menu. Os dois precisam ter a mesma versão do arquivo.
2. Um escolhe nome e deck e clica em **Criar sala**. Aparece um código de 5 letras: mande ao amigo (WhatsApp, por exemplo).
3. O amigo escolhe nome e deck, digita o código e clica em **Entrar**. Quem criou a sala clica em **Começar partida**.

Os computadores se conectam direto um ao outro (WebRTC). O serviço gratuito PeerJS só serve para um achar o outro. Não precisa de conta nem de servidor. Quem criou a sala precisa deixar a janela aberta; se a internet do amigo cair, ele volta sozinho, ou pode recarregar e entrar de novo com o mesmo código. Dentro do link do claude.ai o modo on-line não funciona (o claude.ai bloqueia conexões diretas).

## No celular (v0.7)

O mesmo jogo funciona em celular e tablet, em pé ou deitado. Nada muda no computador.

- **Em pé:** placar no topo, banco do adversário, campo, seu banco, sua mão (arraste para o lado) e o painel de ações fixo embaixo.
- **Deitado:** campo à esquerda, placar, bancos, mão e ações à direita.
- **Toques:** toque numa carta para selecionar; aparece uma barra com o nome, PB/PF, **🔍 Ver carta** e **Ajustes** (os ajustes manuais). Toque duas vezes ou segure o dedo numa carta para ampliar.
- **☰ (no placar):** narração completa, tela cheia, desistir e sair. A última linha da narração aparece no topo do painel de ações.
- **Decks:** abas "Cartas da base" e "Meu deck"; a lupa em cada carta amplia.
- **Instalar como app:** use a pasta `dist/web/` hospedada num endereço https (GitHub Pages, Netlify etc.). No Android: menu do Chrome > *Instalar app*. No iPhone: Safari > Compartilhar > *Adicionar à Tela de Início*. Depois de aberto uma vez, abre sem internet (o on-line continua precisando de internet). O service worker sempre busca a versão nova primeiro, para os dois jogadores do on-line ficarem na mesma versão.
- Celular e computador jogam on-line juntos, desde que usem a mesma versão do jogo.

## O que tem

- **Menu inicial:** Contra a IA, Contra outro jogador (2 pessoas no mesmo computador, com tela de troca que esconde a mão), Contra você mesmo (modo solo, você controla os dois lados) e Decks.
- **Decks:** base de cartas com busca e filtros (tipo, elemento, colégio), montagem com as regras de deck (41 cartas, 1+ Goleiro, Goleiro inicial, até 3 cópias, Goleiro/Super só 1, nome único), salvar no navegador, exportar e importar JSON. Também importa a base de cartas exportada pelo Editor de cartas.
- **Cartas:** desenhadas exatamente como no Editor de cartas (layouts de cada tipo, cores de contorno, fontes e layout próprio de cada carta).
- **Zoom de carta:** botão de lupa ao passar o mouse, dois cliques, clique direito (na partida), tecla Z sobre a carta ou "Ampliar carta" no painel da esquerda.
- **Partida:** 2 tempos de 7 turnos, turno pacífico, Espírito (início 1, teto 8, gerado pelo banco antes de baixar), banco grátis, escalação pagando Espírito, ataque com ajudantes adjacentes, bloqueio, pilha de resposta alternada, chute e duelo final, desgaste (PF + custo das Técnicas), desgaste e reset do Goleiro, esgotado, limite de mão 8, intervalo e prorrogação.

## O que o motor já entende sozinho nos textos das cartas

- Técnicas: tipo (Ataque, Bloqueio, Chute, Defesa, Combinação), bônus "+N PB", "se tiver marcado menos gols… ao invés disso", requisitos de cor, requisito de nomes ("só pode ser usada se *X* estiver chutando"), "para cada defensor", "descarte 1 defensor: some seus PB", "some os PB de *X* e *Y*", e **[Febre Goleadora]** (chute extra).
- Jogadores: [Artilheiro: N], [Driblador: N], "conta como 2 jogadores" (gera 2 Espírito no banco), bônus/penalidade quando o adversário ataca com 2+, "+N para cada outro jogador Raimon em campo", habilidades com custo (descartar carta, carta embaixo do Goleiro, mandar o jogador ao descarte, pagar Espírito).
- Efeitos negativos e do Instituto Imperial: **esgotar** um jogador adversário (PB contam como 0 na fase), **descarte forçado** (o adversário escolhe, ou ao acaso), adversário **não pode jogar mais cartas** na fase, Goleiro adversário **sem habilidades com custo**, "não pode ser alvo", "remova quaisquer efeitos negativos", **[Combo: X]**, "uma vez por turno", auras ("todos os seus outros jogadores roxos ganham +N"), bônus por companheiros atacando/defendendo, bônus quando está vencendo no placar.
- Otaku e Sobrenatural: [Entrada] (compra ao entrar em campo), [Descarte] (bônus quando descartado da mão), buscar Técnica no baralho, comprar cartas, mover jogadores para o banco (o seu ou o do adversário), "defendendo sozinho", "contra [Artilheiro]", "quando o adversário jogar uma técnica ou tática", travar o banco adversário, aumentar custo do banco (Cadeado Fantasma), Técnicas de Ataque/Bloqueio, travar Técnicas ou habilidades do adversário, [Febre Goleadora] em jogador e a Dimensão Torcida do Juzo Nata. Nomes de colégio nos textos ("jogadores Raimon", "Otaku"…) são reconhecidos.
- Selvagem e revisão geral: "tem todos os elementos", bônus para o time quando o jogador ataca/defende, habilidades na Preparação (Hebimaru, [Banco] do Saruta), [Posição Extra], entrar no combate depois de declarado (Shorinji, Owashi, Acelerador Turbo, Tomada Rápida, Deslize Veloz, Super Defesa Sólida), Chute Tarzan com repetição, descartar jogador da mão para somar PB, Técnicas de Ataque/Chute, O Muro na Fase de Chute, e as Táticas Recrutamento, Caderno de Daisuke e Trovão Trovão Explode!!!.
- O resto (Táticas, Treinadores, buscas no deck, efeitos especiais) é resolvido com os **ajustes manuais**, estilo Dueling Book: ±100 PB, deitar/levantar, mover entre mão, banco, linha, descarte e deck, trocar Goleiro, ±Espírito, comprar, ver e buscar no deck/descarte, e ±100 no combate.

## Arquivos

- `dist/super-onze-tcg.html`: o jogo pronto (um arquivo só, com as cartas embutidas).
- `dist/web/`: o mesmo jogo pronto para hospedar e instalar no celular (`index.html`, `manifest.webmanifest`, `sw.js` e ícones).
- `src/sw.js`: service worker da versão `dist/web/`.
- `src/engine.js`: regras e IA (sem tela; dá para testar no Node).
- `src/app.js`, `src/style.css`, `src/index.html`: telas (o modo on-line fica no fim de `app.js`, seção ON-LINE).
- `src/vendor/peerjs.min.js`: biblioteca PeerJS 1.5.5, embutida no HTML.
- `test/net1_online.js`, `test/net2_reconexao.js`: testes do on-line com duas janelas (precisam de um PeerServer local na porta 9000); `test/net3_determinismo.js`: confere que o motor dá a mesma partida nos dois computadores.
- `data/cartas.json`: a base de cartas usada no build.
- `build.py`: junta tudo em `dist/` (`python3 build.py`).
- `test/sim.js`: roda partidas IA × IA no Node (`node test/sim.js 300`).
- `test/ui21_celular.js`: joga no modo solo com toques em tela de celular (`node test/ui21_celular.js test/shots/cel p` ou `l` para deitado).
