require('../src/engine.js'); const SO = globalThis.SO;
const raw = require('../data/cartas.json').cartas; const db = {}; for (const c of raw) db[c.id] = c;
const by = (n, cost) => raw.find(c => c.name === n && (cost == null || c.cost == cost)).id;
const D = { gk: by('Mamoru Endo'), cards: {} }; D.cards[D.gk] = 1;
for (const n of ['Shishido & Kurimatsu','Ichirota Kazemaru','Heigoro Kabeyama','Ryugo Someoka','Asuka Domon','Ayumu Shorinji','Kusuke Matsuno','Shinichi Handa','Jin Kageno']) D.cards[by(n)] = 3; D.cards[by('Shuya Goenji',5)] = 3;
for (const n of ['O Muro','Recrutamento','Caderno de Daisuke','Trovão Trovão Explode!!!']) D.cards[by(n)] = 2; D.cards[by('Impacto Dragão')] = 2; D.cards[by('Mão Fantasma')] = 2;
let ok = 0, bad = 0; const t = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log('FALHOU:', name, extra || ''); } };
const fresh = () => { const S = SO.newGame([D, D], db, { seed: 5, first: 0 }); return S; };
const take = (S, p, n) => { const P = S.players[p]; for (const z of ['deck', 'hand']) { const i = P[z].findIndex(x => db[x.id].name === n); if (i >= 0) return P[z].splice(i, 1)[0]; } };
// Shorinji join
{ const S = fresh(), P = S.players[0]; const g = take(S,0,'Ryugo Someoka'), sh = take(S,0,'Ayumu Shorinji'); P.line = [g, null, sh, null, null];
  S.turn = 2; g.tapped = true; S.phase = 'combat'; S.cb = { stage: 'combat', att: [g.uid], main: g.uid, def: [], notes: [], prio: 0, passes: 0 };
  const ab = SO.abilities(S, 0).find(a => a.a.effect === 'join'); t('Shorinji oferece entrar', !!ab);
  if (ab) { SO.doAbility(S, 0, ab.uid, ab.idx); t('Shorinji entrou', S.cb.att.includes(sh.uid) && sh.pb === 300, sh.pb); } }
// Matsuno no chute
{ const S = fresh(), P = S.players[0]; const m = take(S,0,'Kusuke Matsuno'), a = take(S,0,'Ryugo Someoka'), b = take(S,0,'Jin Kageno'); P.line = [a, m, b, null, null];
  S.turn = 2; S.phase = 'shot'; S.cb = { stage: 'shot', att: [m.uid], main: m.uid, kicker: m.uid, def: [], notes: [], prio: 0, passes: 0 };
  t('Matsuno +200 no chute', SO.totals(S).att.total === 600, SO.totals(S).att.total); }
// O Muro no chute (defensor)
{ const S = fresh(), P = S.players[1]; const k = take(S,0,'Ryugo Someoka'); S.players[0].line[2] = k; const d = take(S,1,'Heigoro Kabeyama'); P.line[1] = d; const mu = take(S,1,'O Muro'); P.hand.push(mu);
  S.turn = 2; S.phase = 'shot'; S.cb = { stage: 'shot', att: [k.uid], main: k.uid, kicker: k.uid, def: [], notes: [], prio: 1, passes: 0 };
  t('O Muro liberado no chute', !SO.canTech(S, 1, mu.uid), SO.canTech(S, 1, mu.uid));
  SO.doTech(S, 1, mu.uid); t('O Muro: goleiro +200 e defensor paga 200', SO.totals(S).def.total === 700 && d.pb === 400, JSON.stringify([SO.totals(S).def.total, d.pb])); }
// Recrutamento
{ const S = fresh(), P = S.players[0]; const r = take(S,0,'Recrutamento'); P.hand.push(r); P.spirit = 3;
  t('Recrutamento liberado', !SO.canTactic(S, 0, r.uid), SO.canTactic(S, 0, r.uid)); SO.doTactic(S, 0, r.uid);
  const pd = S.pending[0]; t('Recrutamento abre busca', pd && pd.kind === 'tutor');
  const opts = SO.tutorOptions(S, 0, pd.f); t('Só jogadores vermelhos custo<=3', opts.length && opts.every(x => db[x.id].kind === 'jogador' && +db[x.id].cost <= 3 && db[x.id].element === 'Vermelho'));
  const n = P.hand.length; SO.pendingTutor(S, opts[0].uid); t('Carta foi para a mão', P.hand.length === n + 1); }
// Caderno
{ const S = fresh(), P = S.players[0]; const c = take(S,0,'Caderno de Daisuke'); P.hand = [c]; P.spirit = 3;
  t('Caderno bloqueado sem 2 jogadores', !!SO.canTactic(S, 0, c.uid));
  const a = take(S,0,'Ryugo Someoka'), b = take(S,0,'Jin Kageno'), x = take(S,0,'Impacto Dragão'); P.hand.push(a, b, x);
  t('Caderno liberado', !SO.canTactic(S, 0, c.uid), SO.canTactic(S, 0, c.uid)); SO.doTactic(S, 0, c.uid);
  t('Descartar técnica recusado', !!SO.pendingDiscard(S, [x.uid, a.uid]));
  t('Descarta 2 jogadores', !SO.pendingDiscard(S, [a.uid, b.uid]));
  const pd = S.pending[0]; t('Depois busca técnica vermelha', pd && pd.kind === 'tutor' && SO.tutorOptions(S, 0, pd.f).every(y => db[y.id].kind === 'tecnica')); }
// Trovão remove custo extra
{ const S = fresh(), P = S.players[0]; const y = take(S,0,'Ryugo Someoka'); y.tax = 4; P.bench[0] = y; const tr = take(S,0,'Trovão Trovão Explode!!!'); P.hand.push(tr); P.spirit = 3;
  SO.doTactic(S, 0, tr.uid); t('Trovão remove custo extra do banco', y.tax === 0); }
// Carta dupla (conta como 2 jogadores) ocupa 2 lugares: entrada pelo banco respeita isso
{ const S = fresh(), P = S.players[0]; const w = take(S,0,'Shishido & Kurimatsu'), a = take(S,0,'Ryugo Someoka'), b = take(S,0,'Jin Kageno'), c = take(S,0,'Ichirota Kazemaru'), e = take(S,0,'Asuka Domon');
  P.line = [w, null, a, b, null]; t('Linha com dupla: 1 lugar livre', SO.freeIn(S, P.line) === 1, SO.freeIn(S, P.line));
  P.bench = [c, null, null, null, null]; P.line[4] = e; t('Linha cheia com dupla', SO.freeIn(S, P.line) === 0); }
// Selvagem: Saruta move a si mesmo (fica deitado), goleiro que entra na defesa se cansa, Acelerador só no ataque
{ const raw2 = raw; const SD = { gk: by('Hyogo Inokuchi'), cards: {} }; SD.cards[SD.gk] = 1;
  for (const c of raw2.filter(c => c.kind === 'jogador' && /Selvagem/i.test(c.school || ''))) SD.cards[c.id] = 3; SD.cards[by('Acelerador Turbo')] = 3;
  const S = SO.newGame([SD, D], db, { seed: 3, first: 0 }), P = S.players[0];
  const sa = take(S,0,'Noboru Saruta'); P.bench = [sa, null, null, null, null]; P.line = [null, null, null, null, null]; S.phase = 'prep'; S.active = 0;
  const pa = SO.prepAbilities(S, 0).find(o => o.uid === sa.uid); t('Saruta oferece mover', !!pa);
  if (pa) { t('Saruta pode escolher a si mesmo', SO.prepBenchCands(S, 0, sa.uid).includes(sa)); SO.doPrepAbility(S, 0, sa.uid, -1, [sa.uid]); t('Saruta na linha e deitado', P.line.includes(sa) && sa.tapped); }
  const S2 = SO.newGame([D, SD], db, { seed: 3, first: 0 }), Q = S2.players[1], g = Q.gk;
  const k = take(S2,0,'Ryugo Someoka'); S2.players[0].line[2] = k; const dd = take(S2,1,'Noboru Saruta'); Q.line[2] = dd; dd.tapped = true; dd.part = true;
  S2.turn = 2; S2.phase = 'combat'; k.tapped = true; S2.cb = { stage: 'combat', att: [k.uid], main: k.uid, def: [dd.uid], notes: [], prio: 1, passes: 0 };
  Q.hand.push(take(S2,1,'Acelerador Turbo') || Q.deck[0]);
  const ac = Q.hand.find(h => db[h.id].name === 'Acelerador Turbo'); if (ac) t('Acelerador não serve na defesa', !!SO.canTech(S2, 1, ac.uid));
  const ab = SO.abilities(S2, 1).find(a => a.a.effect === 'gkJoin'); t('Goleiro pode entrar na defesa', !!ab);
  if (ab) { const pb0 = g.pb; SO.doAbility(S2, 1, ab.uid, ab.idx); SO.endTurn(S2); t('Goleiro se cansou', g.pb === pb0 - (+db[g.id].support || 0), [pb0, g.pb]); } }
// Super Tatu no chute conta só o chutador
{ const SD = { gk: by('Hyogo Inokuchi'), cards: {} }; SD.cards[SD.gk] = 1; for (const c of raw.filter(c => c.kind === 'jogador' && /Selvagem/i.test(c.school || ''))) SD.cards[c.id] = 3; SD.cards[by('Super Tatu')] = 3;
  const S = SO.newGame([SD, D], db, { seed: 4, first: 0 }), P = S.players[0];
  const gs = P.deck.filter(x => db[x.id].kind === 'jogador' && db[x.id].element === 'Verde').slice(0, 2); for (const g of gs) P.deck.splice(P.deck.indexOf(g), 1);
  P.line = [null, gs[0], gs[1], null, null]; const st = take(S,0,'Super Tatu'); P.hand.push(st); P.spirit = 5;
  S.turn = 2; S.phase = 'shot'; S.cb = { stage: 'shot', att: gs.map(g => g.uid), main: gs[0].uid, kicker: gs[0].uid, def: [], notes: [], prio: 0, passes: 0 };
  const before = SO.totals(S).att.total; const e = SO.canTech(S, 0, st.uid); if (!e) SO.doTech(S, 0, st.uid);
  t('Super Tatu +300 no chute (só o chutador)', !e && SO.totals(S).att.total - before === 300, [e, SO.totals(S).att.total - before]); }
// Hebimaru: +100 PB permanente por carta descartada
{ const SD = { gk: by('Hyogo Inokuchi'), cards: {} }; SD.cards[SD.gk] = 1; for (const c of raw.filter(c => c.kind === 'jogador' && /Selvagem/i.test(c.school || ''))) SD.cards[c.id] = 3;
  const S = SO.newGame([SD, D], db, { seed: 6, first: 0 }), P = S.players[0]; const h = take(S,0,'Shoma Hebimaru'); P.line = [null, null, h, null, null]; S.phase = 'prep'; S.active = 0;
  const pa = SO.prepAbilities(S, 0).find(o => o.uid === h.uid); const pb0 = h.pb; SO.doPrepAbility(S, 0, h.uid, pa.idx); SO.doPrepAbility(S, 0, h.uid, pa.idx);
  t('Hebimaru +200 em PB após 2 descartes', h.pb === pb0 + 200 && !h.tb, [pb0, h.pb, h.tb]); SO.endTurn(S); t('Hebimaru mantém o ganho', h.pb === pb0 + 200, h.pb); }
// Inokuchi: Super Defesa Sólida até 2 cartas embaixo
{ const g = Object.values(db).find(c => c.name === 'Hyogo Inokuchi'); const a = SO.parsePlayer(g).act.find(q => q.effect === 'gkJoin'); t('Super Defesa Sólida limite 2', a && a.cost.t === 'under' && a.cost.max === 2, a && JSON.stringify(a.cost)); }
console.log(`${ok} ok, ${bad} falharam`);
