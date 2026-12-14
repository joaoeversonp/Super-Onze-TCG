# Super Onze TCG

Jogo de cartas (TCG) de futebol estilo anime, jogável no navegador.

**Jogar:** https://joaoeversonp.github.io/super-onze-tcg/

- `src/` — código do jogo (motor, telas, estilos)
- `data/` — base de cartas e decks iniciais
- `livro-de-regras/` — Livro de Regras (embutido no jogo)
- `editor/` — Editor de cartas
- `docs/` — documentação do projeto
- `dist/` — jogo pronto (`super-onze-tcg.html`) e versão web (`dist/web/`, publicada no GitHub Pages)
- `build.py` — gera `dist/` (`python3 build.py`)

Mais detalhes em [LEIAME.md](LEIAME.md).

A cada push na branch `main`, o GitHub Actions publica `dist/web/` no GitHub Pages.
Para atualizar o jogo on-line: rode `python3 build.py` e faça commit de `dist/`.
