// testes das 13 cartas novas
require('/mnt/project-files/super-onze-tcg/src/engine.js'); const SO = globalThis.SO;
const raw = require('/mnt/project-files/super-onze-tcg/data/cartas.json').cartas; const db = {}; for (const c of raw) db[c.id] = c;
const byId = id => raw.find(c => c.id === id);
const N = { goenji5: 'cmxia6yt4kbd', kido3: 'cmxi9cvswihr', ichi: 'cmxi98t5b0n7', kaze4: 'cmxi96ymkj1i', endo5: 'cmxi8pnksfkh', fogo2: 'cmxjqri5edaw', final: 'cmxjqcokz5b2', fenix: 'cmxjpxvymoou', demon: 'cmxjpafvxjmw', zig: 'cmxi9relkthm', cata: 'cmxi9po7y207', destr: 'cmxi9zh5br86' };
const old = n => raw.find(c => c.name === n && !Object.values(N).includes(c.id)).id;
const D = { gk: old('Mamoru Endo'), cards: {} }; D.cards[D.gk] = 1; D.cards[N.endo5] = 1;
for (const k of ['goenji5','kido3','ichi','kaze4']) D.cards[N[k]] = 3; for (const n of ['Asuka Domon','Ryugo Someoka','Jin Kageno','Heigoro Kabeyama']) D.cards[old(n)] = 3;
for (const k of ['fogo2','final','fenix','demon','zig','cata','destr']) D.cards[N[k]] = 2;
let ok = 0, bad = 0; const t = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log('FALHOU:', name, extra === undefined ? '' : JSON.stringify(extra)); } };
let U = 0; const mk = (id, own = 0) => ({ uid: 'z' + (U++), id, owner: own, pb: +byId(id).power, tapped: false, part: false, debt: 0, under: [], usedOnce: {} });
const fresh = () => SO.newGame([D, D], db, { seed: 3, first: 0 });
const shot = (S, kick, att) => { S.turn = 2; S.active = 0; S.phase = 'shot'; S.cb = { stage: 'shot', att: att || [kick.uid], main: kick.uid, kicker: kick.uid, def: [], notes: [], prio: 0, passes: 0, exh: [], lock: {}, abLock: {}, played: [0, 0] }; };
const hand = (S, id, p = 0) => { const x = mk(id, p); S.players[p].hand.push(x); return x; };
// A Fênix: Ichinose chutando, Domon em campo, Endo goleiro
{ const S = fresh(), P = S.players[0]; const ic = mk(N.ichi), dm = mk(old('Asuka Domon')), go = mk(N.goenji5); P.line = [ic, null, null, null, null]; shot(S, ic);
  const f = hand(S, N.fenix); t('A Fênix sem Domon bloqueada', /Asuka Domon em campo/.test(SO.canTech(S, 0, f.uid)), SO.canTech(S, 0, f.uid));
  P.line[1] = dm; t('A Fênix liberada', !SO.canTech(S, 0, f.uid), SO.canTech(S, 0, f.uid));
  const ff = hand(S, N.final); t('Furacão Final sem A Fênix bloqueado', !!SO.canTech(S, 0, ff.uid));
  const base = SO.totals(S).att.total; SO.doTech(S, 0, f.uid); t('A Fênix +1200', SO.totals(S).att.total === base + 1200, SO.totals(S).att.total - base);
  S.cb.prio = 0; t('Furacão Final sem Goenji em campo bloqueado', /Shuya Goenji em campo/.test(SO.canTech(S, 0, ff.uid)), SO.canTech(S, 0, ff.uid));
  P.line[2] = go; t('Furacão Final liberado sobre A Fênix', !SO.canTech(S, 0, ff.uid), SO.canTech(S, 0, ff.uid));
  SO.doTech(S, 0, ff.uid); t('Furacão Final substitui: +2000 no total', SO.totals(S).att.total === base + 2000, SO.totals(S).att.total - base);
  t('Só o PF do Furacão Final é cobrado', ic.debt === 500, ic.debt);
  t('Febre ligada', S.cb.febre === true);
  P.gk = mk(N.endo5); S.cb.prio = 0; const f2 = hand(S, N.fenix); t('A Fênix com Endo novo como goleiro também vale', !SO.canTech(S, 0, f2.uid), SO.canTech(S, 0, f2.uid)); }
// Furacão de Fogo novo: Goenji chutando, +800
{ const S = fresh(), P = S.players[0]; const g = mk(N.goenji5), k = mk(old('Ryugo Someoka')); P.line = [g, k, null, null, null]; shot(S, k, [g.uid, k.uid]);
  const f = hand(S, N.fogo2); t('Furacão de Fogo novo exige Goenji chutando', /Shuya Goenji chutando/.test(SO.canTech(S, 0, f.uid)), SO.canTech(S, 0, f.uid));
  S.cb.kicker = g.uid; t('Goenji novo: Artilheiro +200', SO.totals(S).att.total === 1000, SO.totals(S).att.total);
  SO.doTech(S, 0, f.uid); t('Furacão de Fogo +800', SO.totals(S).att.total === 1800, SO.totals(S).att.total); t('Febre do Furacão de Fogo novo sempre', S.cb.febre === true); }
// Relâmpago Destruidor: combo do Goenji novo + Endo goleiro + PB do Kido +500
{ const S = fresh(), P = S.players[0]; const g = mk(N.goenji5), kd = mk(N.kido3); P.line = [g, kd, null, null, null]; shot(S, g);
  const r = hand(S, N.destr); t('Relâmpago Destruidor liberado', !SO.canTech(S, 0, r.uid), SO.canTech(S, 0, r.uid));
  const b = SO.totals(S).att.total; SO.doTech(S, 0, r.uid); t('Relâmpago Destruidor = PB do Kido + 500', SO.totals(S).att.total === b + 400 + 500, SO.totals(S).att.total - b);
  const S2 = fresh(), P2 = S2.players[0]; const g2 = mk(old('Shuya Goenji')); P2.line = [g2, mk(N.kido3), null, null, null]; shot(S2, g2); const r2 = hand(S2, N.destr); t('Goenji antigo não tem o combo', !!SO.canTech(S2, 0, r2.uid));
  const S3 = fresh(), P3 = S3.players[0]; const g3 = mk(N.goenji5); P3.line = [g3, mk(N.kido3), null, null, null]; P3.gk = mk(old('Juzo Nata') ); shot(S3, g3); const r3 = hand(S3, N.destr); t('Relâmpago Destruidor exige Endo goleiro', /goleiro/.test(SO.canTech(S3, 0, r3.uid)), SO.canTech(S3, 0, r3.uid)); }
// Catavento de Fogo: PB do Kazemaru + Chance de Ouro com 1 carta a mais
{ const S = fresh(), P = S.players[0]; const k = mk(old('Ryugo Someoka')), kz = mk(N.kaze4); P.line = [k, null, null, null, null]; shot(S, k);
  const c = hand(S, N.cata); t('Catavento exige Kazemaru em campo', !!SO.canTech(S, 0, c.uid)); P.line[1] = kz;
  const b = SO.totals(S).att.total; SO.doTech(S, 0, c.uid); t('Catavento +PB do Kazemaru', SO.totals(S).att.total === b + 500, SO.totals(S).att.total - b);
  t('Chance de Ouro marcada', P.goldExtra === 1);
  const T = SO.totals(S); S.cb.notes.push({ side: 1, v: T.att.total - T.def.total, why: 'empate' }); const n0 = P.discard.length, m0 = S.players[1].discard.length;
  S.cb.prio = 0; S.cb.passes = 0; SO.pass(S, 0); SO.pass(S, 1);
  t('Chance de Ouro: 2 cartas reveladas por quem jogou Catavento', S.log.some(l => /revela 2 cartas/.test(l.msg)), S.log.slice(-8).map(l => l.msg)); t('goldExtra consumido', !P.goldExtra); }
// Mão Demoníaca e Mão Fantasma
{ const S = fresh(), P = S.players[0], O = S.players[1]; const k = mk(old('Ryugo Someoka')); P.line = [k, null, null, null, null]; shot(S, k); S.cb.prio = 1;
  const m = hand(S, N.demon, 1); const b = SO.totals(S).def.total; t('Mão Demoníaca liberada', !SO.canTech(S, 1, m.uid), SO.canTech(S, 1, m.uid)); SO.doTech(S, 1, m.uid); t('Mão Demoníaca +1000', SO.totals(S).def.total === b + 1000, SO.totals(S).def.total - b);
  const mf = raw.find(c => c.id === 'cmx6oc9hfpd1'); t('Mão Fantasma: texto novo', /Seu goleiro vermelho ganha \+500/.test(mf.abilities)); }
// Centelha Zig-Zag no combate
{ const S = fresh(), P = S.players[0]; const a = mk(old('Ryugo Someoka')); P.line = [a, null, null, null, null]; S.turn = 2; S.active = 0; S.phase = 'combat'; a.tapped = true; a.part = true;
  S.cb = { stage: 'combat', att: [a.uid], main: a.uid, def: [], notes: [], prio: 0, passes: 0, exh: [], lock: {}, abLock: {}, played: [0, 0] };
  const z = hand(S, N.zig); const b = SO.totals(S).att.total; t('Centelha liberada', !SO.canTech(S, 0, z.uid), SO.canTech(S, 0, z.uid)); SO.doTech(S, 0, z.uid); t('Centelha +400', SO.totals(S).att.total === b + 400); }
// Kido: descarta 1 e chama um vizinho para o ataque
{ const S = fresh(), P = S.players[0]; const a = mk(old('Ryugo Someoka')), kd = mk(N.kido3), v = mk(old('Heigoro Kabeyama')); P.line = [a, null, kd, v, null]; S.turn = 2; S.active = 0; S.phase = 'combat'; a.tapped = true; a.part = true;
  S.cb = { stage: 'combat', att: [a.uid], main: a.uid, def: [], notes: [], prio: 0, passes: 0, exh: [], lock: {}, abLock: {}, played: [0, 0] }; P.hand = [mk(N.zig)];
  t('Kido fora do ataque não chama vizinho', !SO.abilities(S, 0).some(q => q.a.effect === 'joinAdj'));
  kd.tapped = true; kd.part = true; S.cb.att.push(kd.uid);
  const ab = SO.abilities(S, 0).find(q => q.a.effect === 'joinAdj'); t('Kido oferece chamar vizinho', !!ab);
  t('Vizinhos do Kido: só Heigoro (lugar 1 vazio)', JSON.stringify(SO.joinAdjCands(S, 0, kd.uid).map(y => y.uid)) === JSON.stringify([v.uid]));
  const b = SO.totals(S).att.total; SO.doAbility(S, 0, ab.uid, ab.idx); t('Heigoro entrou no ataque', S.cb.att.includes(v.uid) && SO.totals(S).att.total === b + v.pb, SO.totals(S).att.total - b); t('Kido: carta descartada', P.hand.length === 0); }
// Ichinose: +100 por jogador vermelho no banco
{ const S = fresh(), P = S.players[0]; const ic = mk(N.ichi); P.line = [ic, null, null, null, null]; P.bench = [mk(old('Jin Kageno')), mk(old('Asuka Domon')), null, null, null]; shot(S, ic);
  t('Ichinose +200 com 2 vermelhos no banco', SO.totals(S).att.total === 600, SO.totals(S).att.total); t('contPB do Ichinose', SO.contPB(S, ic) === 200, SO.contPB(S, ic)); }
// Endo novo: evolução, entra no ataque, pode chutar, Punho de Explosivo
{ const S = fresh(), P = S.players[0]; S.turn = 2; S.active = 0; S.phase = 'prep'; const e = hand(S, N.endo5); const oldGk = P.gk;
  t('Evolução liberada com Endo antigo no gol', !SO.canEvolveGk(S, 0, e.uid), SO.canEvolveGk(S, 0, e.uid)); SO.doEvolveGk(S, 0, e.uid);
  t('Endo novo no gol, antigo no descarte', P.gk === e && P.discard.includes(oldGk) && e.pb === 700, e.pb);
  const a = mk(old('Ryugo Someoka')); P.line = [a, null, null, null, null]; S.phase = 'combat'; a.tapped = true; a.part = true;
  S.cb = { stage: 'combat', att: [a.uid], main: a.uid, def: [], notes: [], prio: 0, passes: 0, exh: [], lock: {}, abLock: {}, played: [0, 0] }; P.hand = [mk(N.zig), mk(N.zig)];
  const ab = SO.abilities(S, 0).find(q => q.a.effect === 'gkAtk'); t('Endo oferece entrar no ataque', !!ab);
  const b = SO.totals(S).att.total; SO.doAbility(S, 0, ab.uid, ab.idx); t('Endo soma no ataque', SO.totals(S).att.total === b + 700, SO.totals(S).att.total - b);
  S.cb.notes.push({ side: 0, v: 9999, why: 'x' }); S.cb.prio = 0; S.cb.passes = 0; SO.pass(S, 0); SO.pass(S, 1);
  t('Fase de chute', S.phase === 'kick', S.phase); t('Endo pode chutar', !SO.kick(S, e.uid)); t('Endo chutando', S.cb.kicker === e.uid && SO.totals(S).att.total === 700, SO.totals(S).att.total);
  S.players[1].gk.pb = 99999; S.cb.prio = 0; S.cb.passes = 0; SO.pass(S, 0); SO.pass(S, 1);
  t('Endo perde desgaste por ter atacado', e.pb === 500, e.pb);
  // defendendo: Punho de Explosivo
  const S2 = fresh(); const P2 = S2.players[1]; P2.gk = mk(N.endo5, 1); const k = mk(old('Ryugo Someoka')); S2.players[0].line = [k, null, null, null, null]; shot(S2, k); S2.cb.prio = 1; P2.hand = [mk(N.zig, 1)];
  const pu = SO.abilities(S2, 1).find(q => q.a.name === 'Punho de Explosivo'); t('Punho de Explosivo disponível', !!pu); const b2 = SO.totals(S2).def.total; SO.doAbility(S2, 1, pu.uid, pu.idx); t('Punho +300', SO.totals(S2).def.total === b2 + 300); }
// Defensor (Kazemaru com Posição Extra) ataca mas não chuta
{ const S = fresh(), P = S.players[0]; const a = mk(old('Ryugo Someoka')), kz = mk(N.kaze4); P.line = [a, kz, null, null, null]; S.turn = 2; S.active = 0; S.phase = 'combat';
  S.cb = { stage: 'combat', att: [a.uid, kz.uid], main: a.uid, def: [], notes: [{ side: 0, v: 9999, why: 'x' }], prio: 0, passes: 0, exh: [], lock: {}, abLock: {}, played: [0, 0] };
  SO.pass(S, 0); SO.pass(S, 1); t('Chute: só o Someoka é candidato', JSON.stringify(SO.kickCands(S)) === JSON.stringify([a.uid]), SO.kickCands(S)); t('Kazemaru não pode chutar', !!SO.kick(S, kz.uid)); }
console.log(`${ok} ok, ${bad} falharam`);
