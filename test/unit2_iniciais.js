// efeitos que a IA quase não usa nas simulações dos decks iniciais
require('../src/engine.js'); const SO = globalThis.SO;
const raw = require('../data/cartas.json').cartas; const db = {}; for (const c of raw) db[c.id] = c;
const dk = n => { const o = require('../data/decks/' + n + '.json'); const d = { name: n, gk: o.goleiroInicial, cards: {} }; for (const x of o.cartas) d.cards[x.id] = (d.cards[x.id] || 0) + x.copias; return d; };
const V = dk('Vermelho'), A = dk('Azul'), G = dk('Verde'), R = dk('Roxo');
let ok = 0, bad = 0; const t = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log('FALHOU:', name, extra === undefined ? '' : extra); } };
const take = (S, p, n, f) => { const P = S.players[p]; for (const z of ['deck', 'hand']) { const i = P[z].findIndex(x => db[x.id].name === n && (!f || f(db[x.id]))); if (i >= 0) return P[z].splice(i, 1)[0]; } throw new Error('sem ' + n); };
const combat = (S, att, def, prio) => { S.turn = 2; S.phase = 'combat'; att.forEach(x => x.tapped = true); def.forEach(x => x.tapped = true); S.cb = { stage: 'combat', att: att.map(x => x.uid), main: att[0].uid, def: def.map(x => x.uid), notes: [], prio, passes: 0 }; };
// Escâner Defensivo: Roxo defendendo, adversário descarta 1 aleatória
{ const S = SO.newGame([V, R], db, { seed: 3, first: 0 }); const a = take(S, 0, 'Ryugo Someoka'), d = take(S, 1, 'Kyo Murobushi'); S.players[0].line[2] = a; S.players[1].line[2] = d;
  combat(S, [a], [d], 1); const e = take(S, 1, 'Escâner Defensivo'); S.players[1].hand.push(e); const n = S.players[0].hand.length;
  t('Escâner liberado', !SO.canTech(S, 1, e.uid), SO.canTech(S, 1, e.uid)); SO.doTech(S, 1, e.uid); t('Escâner: adversário perdeu 1 carta', S.players[0].hand.length === n - 1, [n, S.players[0].hand.length]); }
// Confusão: Azul atacando, adversário não joga mais técnicas no turno
{ const S = SO.newGame([A, R], db, { seed: 3, first: 0 }); const a = take(S, 0, 'Hideo Muteki'), d = take(S, 1, 'Kyo Murobushi'); S.players[0].line[2] = a; S.players[1].line[2] = d;
  combat(S, [a], [d], 0); const c = take(S, 0, 'Confusão'); S.players[0].hand.push(c); const tr = take(S, 1, 'Terremoto'); S.players[1].hand.push(tr);
  t('Confusão liberada', !SO.canTech(S, 0, c.uid), SO.canTech(S, 0, c.uid)); SO.doTech(S, 0, c.uid); t('Confusão: Terremoto bloqueado', !!SO.canTech(S, 1, tr.uid)); }
// Abraço das Sombras: habilidades com custo do adversário bloqueadas no turno (testa no chute, com o goleiro Endo)
{ const S = SO.newGame([A, V], db, { seed: 3, first: 0 }); const a = take(S, 0, 'Hideo Muteki'), k = take(S, 1, 'Ichirota Kazemaru'); S.players[0].line[2] = a; S.players[1].line[2] = k;
  combat(S, [a], [k], 0); const ab = take(S, 0, 'Abraço das Sombras'); S.players[0].hand.push(ab);
  const toShot = () => { S.phase = 'shot'; S.cb = { stage: 'shot', att: [a.uid], main: a.uid, kicker: a.uid, def: [], notes: [], prio: 1, passes: 0 }; };
  const costly = () => SO.abilities(S, 1).filter(x => x.a.cost && x.a.cost.t !== 'none').length;
  const S0 = JSON.parse(JSON.stringify(S)); S0.db = S.db; Object.setPrototypeOf(S0, Object.getPrototypeOf(S));
  t('Abraço liberado', !SO.canTech(S, 0, ab.uid), SO.canTech(S, 0, ab.uid)); SO.doTech(S, 0, ab.uid); toShot(); const after = costly();
  const T = SO.newGame([A, V], db, { seed: 3, first: 0 }); const a2 = take(T, 0, 'Hideo Muteki'); T.players[0].line[2] = a2; T.turn = 2; T.phase = 'shot'; T.cb = { stage: 'shot', att: [a2.uid], main: a2.uid, kicker: a2.uid, def: [], notes: [], prio: 1, passes: 0 };
  const before = SO.abilities(T, 1).filter(x => x.a.cost && x.a.cost.t !== 'none').length;
  t('Abraço: habilidades com custo do goleiro somem', before > 0 && after === 0, [before, after]); }
// Super Defesa Sólida: Hyogo entra como defensor
{ const S = SO.newGame([V, G], db, { seed: 3, first: 0 }); const a = take(S, 0, 'Ryugo Someoka'), d = take(S, 1, 'Ko Shishio'); S.players[0].line[2] = a; S.players[1].line[2] = d;
  combat(S, [a], [d], 1); const P = S.players[1]; if (!P.hand.length) P.hand.push(take(S, 1, 'Super Tatu'));
  const ab = SO.abilities(S, 1).find(x => x.a.effect === 'gkJoin'); t('Super Defesa Sólida oferecida', !!ab, JSON.stringify(SO.abilities(S, 1).map(x => x.a.name)));
  if (ab) { const r = SO.doAbility(S, 1, ab.uid, ab.idx); const def = SO.totals(S).def; t('Hyogo entrou na defesa', !r && (S.cb.gkIn || JSON.stringify(S.cb).includes(P.gk.uid)), r || JSON.stringify(S.cb)); } }
// Passivas: Artilheiro no chute, Driblador no ataque, Marcação
{ const S = SO.newGame([V, R], db, { seed: 3, first: 0 }); const g = take(S, 0, 'Shuya Goenji', c => /Artilheiro/.test(c.abilities)); S.players[0].line[2] = g; S.turn = 2; S.phase = 'shot'; S.cb = { stage: 'shot', att: [g.uid], main: g.uid, kicker: g.uid, def: [], notes: [], prio: 0, passes: 0 };
  t('Artilheiro soma no chute', SO.totals(S).att.total === g.pb + 300, [SO.totals(S).att.total, g.pb]); }
{ const S = SO.newGame([V, R], db, { seed: 3, first: 0 }); const s = take(S, 0, 'Shishido & Kurimatsu'), d = take(S, 1, 'Kyo Murobushi'); S.players[0].line[2] = s; S.players[1].line[2] = d; combat(S, [s], [d], 0);
  t('Driblador soma no ataque', SO.totals(S).att.total === s.pb + 200, [SO.totals(S).att.total, s.pb]); }
{ const S = SO.newGame([R, V], db, { seed: 3, first: 0 }); const a1 = take(S, 0, 'Kenya Narukami'), a2 = take(S, 0, 'Wataru Henmi'), k = take(S, 1, 'Ichirota Kazemaru'); S.players[0].line = [null, a1, a2, null, null]; S.players[1].line[2] = k; combat(S, [a1, a2], [k], 1);
  t('Marcação: Kazemaru +300 contra 2 atacantes', SO.totals(S).def.total === k.pb + 300, [SO.totals(S).def.total, k.pb]); }
console.log(ok, 'ok,', bad, 'falharam');
