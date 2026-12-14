// O motor é determinístico: mesma semente e mesmas decisões => mesma partida (base do modo on-line)
const vm = require('vm'), fs = require('fs');
const code = fs.readFileSync(__dirname + '/../src/engine.js', 'utf8');
const cards = JSON.parse(fs.readFileSync(__dirname + '/../data/cartas.json', 'utf8')).cartas; const db = {}; for (const c of cards) db[c.id] = c;
const decks = ['Vermelho', 'Azul', 'Verde', 'Roxo'].map(n => JSON.parse(fs.readFileSync(__dirname + '/../data/decks/' + n + '.json', 'utf8')));
const conv = o => { const d = { name: o.nome || o.name, gk: null, cards: {} }; for (const x of o.cartas || []) d.cards[x.id] = x.copias; d.gk = o.goleiroInicial || o.gk || Object.keys(d.cards).find(id => db[id] && db[id].kind === 'goleiro'); return d; };
const ds = decks.map(conv);
const mk = () => { const ctx = { console, globalThis: null }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(code, ctx); return ctx.SO; };
let bad = 0, goals = 0;
for (let g = 0; g < 40; g++) {
  const A = mk(), B = mk(); const seed = 1000 + g, pair = [ds[g % 4], ds[(g + 1) % 4]];
  const dbA = JSON.parse(JSON.stringify(db)), dbB = JSON.parse(JSON.stringify(db));
  const SA = A.newGame(pair, dbA, { seed, names: ['a', 'b'] }), SB = B.newGame(pair, dbB, { seed, names: ['a', 'b'] });
  for (let i = 0; i < 4000 && SA.phase !== 'over'; i++) { A.aiStep(SA); B.aiStep(SB); }
  const ja = JSON.stringify(SA.log), jb = JSON.stringify(SB.log);
  if (ja !== jb) bad++; goals += SA.players[0].goals + SA.players[1].goals;
}
console.log('partidas diferentes:', bad, 'de 40; gols no total', goals);
