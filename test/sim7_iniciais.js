// os 4 decks iniciais uns contra os outros: trava/erro e quais efeitos aparecem no relato
require('../src/engine.js'); const SO = globalThis.SO;
const raw = require('../data/cartas.json').cartas; const db = {}; for (const c of raw) db[c.id] = c;
const names = ['Vermelho', 'Azul', 'Verde', 'Roxo'];
const decks = names.map(n => { const o = require('../data/decks/' + n + '.json'); const d = { name: n, gk: o.goleiroInicial, cards: {} }; for (const x of o.cartas) d.cards[x.id] = (d.cards[x.id] || 0) + x.copias; return d; });
const N = +process.argv[2] || 10, logs = [], res = {};
for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) for (let g = 0; g < N; g++) {
  const S = SO.newGame([decks[a], decks[b]], db, { seed: a * 1000 + b * 100 + g + 1 }); let s = 0;
  try { while (S.phase !== 'over' && s < 9000) { if (!SO.aiStep(S)) { console.log('TRAVOU', names[a], names[b], g, S.phase, JSON.stringify(S.pending)); break; } s++; } }
  catch (e) { console.log('ERRO', names[a], names[b], g, e.stack.split('\n').slice(0, 3).join(' ')); continue; }
  if (s >= 9000) console.log('LOOP', names[a], names[b], g);
  const k = names[a] + ' x ' + names[b]; res[k] = res[k] || [0, 0, 0]; res[k][S.winner < 0 ? 2 : S.winner]++;
  for (const l of S.log) logs.push(l.msg);
}
console.log('vitórias [1º,2º,empate]:', JSON.stringify(res));
const all = logs.join('\n'); require('fs').writeFileSync('/tmp/sim7.log', all);
console.log('linhas de relato:', logs.length);
