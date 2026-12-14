/* Super Onze TCG — motor de regras (Livro de Regras v0.5)
   Sem DOM: roda no navegador e no Node (para testes). */
(function (G) {
'use strict';
const R = { SPIRIT_START: 1, SPIRIT_CAP: 8, HAND_START: 5, HAND_LIMIT: 8, LINE: 5, BENCH: 5, TURNS: 7, DECK: 41 };
const ELEM = {
  Vermelho: ['#D64545', '#6E1C1C'], Azul: ['#3B7DD8', '#16407D'], Verde: ['#3FAE5A', '#17532A'],
  Roxo: ['#8A56C9', '#3F1F6C']
};
const KIND_LABEL = { jogador: 'Jogador', goleiro: 'Goleiro', tecnica: 'Técnica', tatica: 'Tática', treinador: 'Treinador' };
const COLOR_RX = [[/vermelh/, 'Vermelho'], [/\bazu(l|is)\b/, 'Azul'], [/\bverde/, 'Verde'], [/\broxo|\broxa/, 'Roxo']];

const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const clean = s => (s || '').replace(/\*/g, '').replace(/(^|[\s(])\/(?=\S)/g, '$1').replace(/(\S)\/(?=[\s.,)]|$)/g, '$1');
const colorsIn = t => COLOR_RX.filter(([rx]) => rx.test(t)).map(c => c[1]);
const plus = t => [...t.matchAll(/\+\s?(\d+)\s?pb/g)].map(m => +m[1]);

const allEl = c => /este jogador tem todos os elementos/.test(norm(c.abilities));
const hasEl = (c, col) => c.element === col || allEl(c);
function matchWord(c, w) {
  w = norm(w).replace(/[^a-z]/g, ''); if (!w) return false;
  if (colorsIn(w).length && (c.kind === 'jogador' || c.kind === 'goleiro') && allEl(c)) return true;
  const el = norm(c.element), sc = norm(c.school).replace(/[^a-z]/g, '');
  const w1 = w.replace(/s$/, '');
  if (sc && (sc === w || sc === w1 || (w1.length >= 4 && (sc.includes(w1) || w1.includes(sc))))) return true;
  if (el && w.startsWith(el.slice(0, 4))) return true;
  if (c.element && colorsIn(w).includes(c.element)) return true;
  if (/^defens/.test(w)) return /defens/.test(norm(c.position));
  if (/^atac/.test(w)) return /atac/.test(norm(c.position));
  return false;
}
function pos(c) {
  const p = norm(c.position);
  const mid = /meio/.test(p);
  return { atk: /atac/.test(p) || mid, blk: /defens/.test(p) || mid, def: /defens/.test(p) };
}
// v0.6: sem cartas Super. Até 3 cópias de cada carta (Goleiros inclusive) e até 3 somando as cartas de mesmo nome.
const MAX_PER_NAME = 3;
function maxCopies(c) { return 3; }
function techType(c) {
  const p = norm(c.position);
  if (/ataq/.test(p) && /bloq/.test(p)) return 'ambos';
  if (/ataq/.test(p) && /chut/.test(p)) return 'atkchute';
  if (/bloq/.test(p)) return 'bloqueio'; if (/chut/.test(p)) return 'chute';
  if (/defes/.test(p)) return 'defesa'; if (/comb/.test(p)) return 'combinacao'; return 'ataque';
}
const TECH_LABEL = { ambos: 'Ataque/Bloqueio', atkchute: 'Ataque/Chute', ataque: 'Ataque', bloqueio: 'Bloqueio', chute: 'Chute', defesa: 'Defesa', combinacao: 'Combinação' };

/* ---------- leitura dos textos das cartas ---------- */
function blocks(text) {
  const out = []; let cur = null;
  for (const raw of (text || '').split('\n')) {
    const line = clean(raw).trim(); if (!line) continue;
    if (/^[\[<]/.test(line)) {
      const nm = (line.match(/\[([^\]]+)\]/) || [])[1] || '';
      const ph = norm((line.match(/<([^>]+)>/) || [])[1] || '');
      cur = { name: nm, phase: /chut/.test(ph) ? 'shot' : /ataq/.test(ph) ? 'attack' : /prep/.test(ph) ? 'prep' : '', body: '', raw: raw };
      const rest = line.replace(/\[[^\]]*\]/g, '').replace(/<[^>]*>/g, '').trim();
      if (rest) cur.body += rest + ' ';
      out.push(cur);
    } else {
      if (!cur) { cur = { name: '', phase: '', body: '', raw: '' }; out.push(cur); }
      cur.body += line + ' '; cur.raw += '\n' + raw;
    }
  }
  return out;
}

function parsePlayer(c) {
  const all = norm(clean(c.abilities));
  const fx = { passive: [], act: [], spirit: 1, aura: [], onSuccess: 0, onBlock: 0, untarget: /nao pode escolher este jogador como alvo/.test(all),
    combos: [...(c.abilities || '').matchAll(/\[combo:\s*([^\]]+)\]/gi)].map(m => norm(m[1]).replace(/\s+/g, '')) };
  if (/conta como 2 jogadores/.test(all)) { fx.spirit = 2; fx.wide = true; }
  fx.allEl = /este jogador tem todos os elementos/.test(all); fx.auraWhen = [];
  fx.benchLock = /enquanto este jogador estiver em campo, seu adversario nao pode mover jogadores do banco para o campo/.test(all);
  for (const b of blocks(c.abilities)) {
    const body = norm(b.body).replace(/\s+/g, " "), nm = norm(b.name);
    const kw = b.name.match(/:\s*(\d+)/); const kwN = kw ? +kw[1] : 0;
    let m;
    if ((m = body.match(/se o seu ataque tiver exito e este jogador participou, seu adversario deve descartar aleatoriamente (\d+) carta/))) { fx.onSuccess = +m[1]; continue; }
    if ((m = body.match(/se este jogador estiver defendendo, seu adversario deve descartar (\d+) carta/))) { fx.onBlock = +m[1]; continue; }
    if ((m = body.match(/se tiver marcado mais gols que seu adversario, este jogador ganha \+\s?(\d+)/))) { fx.passive.push({ when: 'ahead', v: +m[1], label: b.name || 'Vantagem no placar' }); continue; }
    if ((m = body.match(/para cada um de seus outros jogadores (\S+) atacando ou defendendo, este jogador ganha \+\s?(\d+)/))) { fx.passive.push({ when: 'side', per: m[1], v: +m[2], label: b.name || 'Equipe' }); continue; }
    if ((m = body.match(/para cada um de seus outros jogadores (\S+) atacando, este jogador ganha \+\s?(\d+)/))) { fx.passive.push({ when: 'sideAtk', per: m[1], v: +m[2], label: b.name || 'Equipe' }); continue; }
    if ((m = body.match(/para cada um de seus outros jogadores (\S+) defendendo, este jogador ganha \+\s?(\d+)/))) { fx.passive.push({ when: 'sideDef', per: m[1], v: +m[2], label: b.name || 'Equipe' }); continue; }
    if ((m = body.match(/^todos os seus outros jogadores (\S+) ganham \+\s?(\d+)/))) { fx.aura.push({ per: m[1], v: +m[2], label: b.name || c.name }); continue; }
    if (/^\[?combo/.test(nm) || /^combo/.test(nm)) continue;
    if (/^febre goleadora/.test(nm)) { fx.febre = true; continue; }
    if (/este jogador tem todos os elementos/.test(body)) continue;
    if ((m = body.match(/quando este jogador estiver (atacando|defendendo), cada um de seus jogadores (\S+) ganham \+\s?(\d+)/))) { fx.auraWhen.push({ when: m[1] === 'atacando' ? 'attack' : 'block', per: m[2], v: +m[3], label: c.name }); continue; }
    if (/este jogador pode participar como atacante ou defensor, inclusive se nao estiver participando/.test(body)) { fx.act.push({ name: b.name || c.name, phase: 'attack', v: 0, effect: 'join', both: true, alt: 0, target: 'self', once: false, cost: { t: 'none' }, perColor: '' }); continue; }
    if (/pode participar como atacante se estiver na posicao adjacente ao jogador atacando/.test(body)) { fx.extraAtk = true; continue; }
    if ((m = body.match(/deite este jogador: escolha 1 de seus jogadores (\S+) no banco, mova-o para o campo/))) { fx.prepBench = m[1]; continue; }
    if (/^entrada/.test(nm) && (m = body.match(/compre (\d+) carta/))) { fx.onEnterDraw = +m[1]; continue; }
    if (/^descarte/.test(nm) && (m = body.match(/adicione seus pb a um dos seus jogadores (\S+) em campo/))) { fx.onDiscardBuff = m[1]; continue; }
    if ((m = body.match(/quando seu ataque tiver exito e este jogador participou, coloque uma tecnica (\S+) do seu baralho/))) { fx.tutor = m[1]; continue; }
    if ((m = body.match(/se o ataque do seu adversario teve exito e este jogador participou, compre (\d+) carta/))) { fx.defFailDraw = +m[1]; continue; }
    if (/quando este jogador estiver defendendo, seu adversario deve mover um dos jogadores dele do campo para o banco/.test(body)) { fx.onBlockBench = true; continue; }
    if ((m = body.match(/se este jogador estiver defendendo sozinho, ganha \+\s?(\d+)/))) { fx.passive.push({ when: 'blockAlone', v: +m[1], label: b.name || 'Defendendo sozinho' }); continue; }
    if ((m = body.match(/se o seu adversario tiver um jogador \[?artilheiro\]? atacando, este jogador ganha \+\s?(\d+)/))) { fx.passive.push({ when: 'vsArtilheiro', v: +m[1], label: b.name || 'Contra Artilheiro' }); continue; }
    if ((m = body.match(/quando o seu adversario jogar uma tecnica ou tatica, este jogador ganha \+\s?(\d+)/))) { fx.passive.push({ when: 'oppPlays', v: +m[1], label: b.name || 'Reação' }); continue; }
    if (/enquanto este jogador estiver em campo, seu adversario nao pode mover/.test(body)) continue;
    if (/estiver chutando/.test(body) && !/:/.test(body.split('quando')[0])) {
      fx.passive.push({ when: 'shot', v: kwN || plus(body)[0] || 0, label: b.name || 'Chute' }); continue;
    }
    if (/estiver atacando/.test(body) && /quando este jogador/.test(body)) {
      fx.passive.push({ when: 'attack', v: kwN || plus(body)[0] || 0, label: b.name || 'Ataque' }); continue;
    }
    if ((m = body.match(/atacando com (\d+) ou mais jogadores, este jogador (ganha|perde) [+-]?\s?(\d+)/))) {
      fx.passive.push({ when: 'block', minAtk: +m[1], v: (m[2] === 'perde' ? -1 : 1) * +m[3], label: b.name || 'Marcação' }); continue;
    }
    if ((m = body.match(/^pa[rd]a cada um de seus outros jogadores (\S+) em campo, este jogador ganha \+\s?(\d+)/))) {
      fx.passive.push({ when: 'any', per: m[1].replace(/[^a-z]/g, ''), v: +m[2], label: b.name || 'Equipe' }); continue;
    }
    if ((m = body.match(/reduza os pb deste jogador em -?\s?(\d+): este jogador pode participar como atacante/))) {
      fx.act.push({ name: b.name || c.name, phase: 'attack', v: 0, effect: 'join', alt: 0, target: 'self', once: false, cost: { t: 'pb', n: +m[1] }, perColor: '' }); continue;
    }
    if ((m = body.match(/^para cada jogador (\S+) (?:em|no) seu banco, este jogador ganha \+\s?(\d+)/))) {
      fx.passive.push({ when: 'bench', per: m[1].replace(/[^a-z]/g, ''), v: +m[2], label: b.name || 'Banco' }); continue;
    }
    if ((m = body.match(/^descarte (\d+) carta[^:]*: escolha 1 de seus jogadores adjacentes a este, esse jogador participa do ataque atual/))) {
      fx.act.push({ name: b.name || c.name, phase: 'attack', v: 0, effect: 'joinAdj', alt: 0, target: 'adj', once: false, cost: { t: 'discard', n: +m[1], el: colorsIn(body.split(':')[0])[0] || '', kind: '' }, perColor: '' }); continue;
    }
    if (c.kind === 'goleiro' && (m = body.match(/^descarte (\d+) carta[^:]*: este jogador pode participar do ataque atual/))) {
      fx.act.push({ name: b.name || c.name, phase: 'attack', v: 0, effect: 'gkAtk', alt: 0, target: 'self', once: false, cost: { t: 'discard', n: +m[1], el: colorsIn(body.split(':')[0])[0] || '', kind: '' }, perColor: '' }); continue;
    }
    if (c.kind === 'goleiro' && (m = body.match(/se o seu goleiro atual for (.+?), voce pode move-lo para a pilha de descarte e colocar este jogador em seu lugar/))) { fx.evolveGk = m[1].replace(/\*/g, '').trim(); continue; }
    const ci = body.indexOf(':');
    if (ci > 0) {
      const cost = body.slice(0, ci), eff = body.slice(ci + 1);
      const bon = plus(eff), twist = /revele a carta do topo do seu baralho, se for uma tecnica, a fase de chute e finalizada/.test(eff);
      const fromDiscard = /ganha pb igual aos pb do jogador descartado/.test(eff), gkJoin = /este jogador participa como defensor no ataque atual/.test(eff);
      if (!bon.length && !twist && !fromDiscard && !gkJoin) continue;
      const a = { name: b.name || c.name, phase: b.phase, v: bon[0] || 0, effect: twist ? 'twist' : gkJoin ? 'gkJoin' : '', fromDiscard, alt: /menos gols/.test(eff) && bon[1] ? bon[1] : 0,
        target: /goleiro ganha/.test(eff) ? 'gk' : 'self', once: /uma vez por turno/.test(body), cost: null, perColor: '' };
      const pc = eff.match(/cada um de seus jogadores (\S+) ganh/); if (pc) { a.perColor = pc[1]; a.target = 'side'; }
      const pl = eff.match(/para cada um de seus outros jogadores (\S+) em campo/) || eff.match(/por cada jogador (\S+) seu em campo/); if (pl) a.perLine = pl[1];
      if ((m = cost.match(/descarte (\d+) (carta|tecnica|jogador)/))) a.cost = { t: 'discard', n: +m[1], el: colorsIn(cost)[0] || '', kind: m[2] === 'carta' ? '' : m[2] };
      else if (/(abaixo|embaixo) deste jogador/.test(cost)) { const mx = body.match(/tiver (\d+) ou mais cartas abaixo/); a.cost = { t: 'under', max: mx ? +mx[1] : /se houver uma carta (embaixo|abaixo)/.test(body) ? 1 : 99 }; }
      else if (/mova este jogador/.test(cost)) a.cost = { t: 'self' };
      else if ((m = cost.match(/pague (\d+) espirito/))) a.cost = { t: 'spirit', n: +m[1] };
      else continue;
      if (!a.phase) a.phase = a.target === 'gk' ? 'shot' : '';
      if (/por cada carta descartada desta forma durante este turno/.test(eff)) a.turnBuff = true;
      fx.act.push(a);
    }
  }
  return fx;
}

function parseTech(c) {
  const raw = c.abilities || '', t = norm(clean(raw));
  const fx = { type: techType(c), pf: +c.cost || 0, v: 0, alt: 0, perDef: false, colors: [], req: null, sacDef: false, sumNames: null, febre: false, febreIfBehind: false };
  const bon = plus(t); fx.v = bon[0] || 0;
  if (/menos gols/.test(t) && /ao inves disso/.test(t) && bon[1]) fx.alt = bon[1];
  if (/menos gols/.test(t) && /ao inves disso/.test(t) && !bon[1]) { const m = t.match(/ao inves disso.*?\+\s?(\d+)/); if (m) fx.alt = +m[1]; }
  fx.perDef = /para cada um de seus jogadores defensores/.test(t);
  fx.sacDef = /descarte 1 jogador defensor/.test(t) && /some seus pb/.test(t);
  const req = raw.match(/s[oó] pode ser (?:usada|jogada) se (.*?)\.\s*(?:\n|$)/i);
  const combo = raw.match(/possuir \*?\[combo:\s*([^\]]+)\]/i);
  if (combo) fx.combo = norm(combo[1]).replace(/\s+/g, '');
  if (req) {
    const cl = req[1].split(/,\s*|\s+e\s+(?=\*|o seu|seu )/).map(part => ({ names: [...part.matchAll(/\*([^*]+)\*/g)].map(x => x[1]).filter(n => !/^\[/.test(n)).map(n => norm(n)), where: /chutando/i.test(part) ? 'kick' : /em campo/i.test(part) ? 'field' : /goleiro/i.test(part) ? 'gk' : 'any' })).filter(q => q.names.length);
    if (cl.length) { fx.req = cl.map(q => q.names); fx.reqWhere = cl.map(q => q.where); }
  }
  // "ganha uma quantidade de PB igual aos PB do seu *X* em campo (+N PB)"
  const po = raw.match(/igual aos PB d[oe]s? seus? \*([^*]+)\*(?: e \*([^*]+)\*)? em campo/i);
  if (po) fx.pbOf = [po[1], po[2]].filter(Boolean).map(n => norm(n));
  // "Quando realizar a próxima Chance de Ouro, revele 1 carta a mais"
  { const g = norm(clean(raw)).match(/proxima chance de ouro, revele (\d+) carta/); if (g) fx.goldExtra = +g[1]; }
  // "Quando você jogar a Técnica *X*, você pode jogar esta carta sobrepondo-a"
  { const o = raw.match(/jogar a T[ée]cnica \*([^*]+)\*,? voc[êe] pode jogar esta carta sobrepondo/i); if (o) fx.overlay = norm(o[1]); }
  const sn = raw.match(/[Ss]ome os PB d[eo]s? seus jogadores (.*?) (?:que estejam )?em campo/);
  if (sn) fx.sumNames = [...sn[1].matchAll(/\*([^*]+)\*/g)].map(x => norm(x[1]));
  fx.colors = colorsIn(t.replace(/s[o] pode ser (usada|jogada) se.*?\./, '').replace(/escolha 1 dos jogadores adversarios.*$/m, ''));
  if (fx.sacDef) fx.colors = colorsIn(t.split(':').slice(1).join(':'));
  let m;
  if ((m = t.match(/escolha 1 de seus jogadores (\S+) em campo que nao esteja chutando:? (?:e mova-o|mova este jogador) para (a pilha de descarte|o banco)/))) { if (/banco/.test(m[2])) fx.benchAny = m[1]; else fx.sacAny = m[1]; }
  if ((m = t.match(/escolha 1 jogador de custo (\d+) ou menos do seu adversario (em campo|atacando|defendendo): mova este jogador para o banco/))) { fx.pull = +m[1]; fx.pullWhere = m[2] === 'em campo' ? '' : m[2] === 'atacando' ? 'att' : 'def'; }
  if ((m = t.match(/compre (\d+) carta/))) fx.draw = +m[1];
  if ((m = t.match(/em seguida, descarte (\d+) carta/))) fx.selfDiscard = +m[1];
  if ((m = t.match(/<fase de chute>\s*escolha um defensor (\S+) seu em campo: este jogador paga (\d+) pf e seu goleiro ganha \+\s?(\d+)/))) fx.shotAlt = { w: m[1], pay: +m[2], v: +m[3] };
  if ((m = t.match(/descarte 1 jogador (\S+): some seus pb aos pb do seu jogador/))) fx.discardHand = { t: 'discard', kind: 'jogador', el: colorsIn(m[1])[0] || '' };
  if ((m = t.match(/seus jogadores (\S+) ganham \+\s?(\d+)/))) fx.perPart = m[1];
  if ((m = t.match(/escolha 1 jogador (\S+) no seu campo: este jogador pode participar do ataque atual/))) { fx.joinAny = m[1]; fx.colors = []; }
  if (/permita que outro jogador defensor seu participe desta defesa/.test(t)) { fx.joinDef = true; fx.colors = []; }
  if ((m = t.match(/escolha 1 jogador (\S+) no seu banco: mova-o para o campo, sem pagar o seu custo/))) { fx.benchJoin = m[1]; fx.colors = []; }
  if ((m = t.match(/coloque a carta do topo do seu baralho na sua pilha de descarte: se esta carta for um jogador, .*?ganha \+\s?(\d+)/))) { fx.mill = { v: +m[1], more: +((t.match(/pode ser usado mais (\d+) vez/) || [])[1] || 0) }; fx.v = 0; }
  fx.abLock = /os jogadores do seu adversario nao podem mais usar habilidades que tenham um custo/.test(t);
  fx.turnLong = /nao pode(?:m)? mais [^.]*durante este turno/.test(t);
  if ((m = t.match(/escolha 1 dos jogadores adversarios (defendendo|atacando): esgote este jogador/))) fx.exhaust = m[1] === 'defendendo' ? 'def' : 'att';
  if (!fx.perDef && (m = t.match(/para cada um de seus (?:outros )?jogadores (\S+) em campo/))) { fx.perWord = m[1]; fx.colors = colorsIn(t.replace(m[0], '').replace(/s[o] pode ser (usada|jogada) se.*?\./, '')); }
  fx.lockOpp = /seu adversario nao pode mais jogar cartas nesta fase/.test(t) ? 'all' : /seu adversario nao pode mais jogar tecnicas/.test(t) ? 'tech' : false;
  fx.gkLock = /goleiro adversario nao pode usar suas habilidades que tenham um custo/.test(t);
  fx.oppDiscard = +((t.match(/seu adversario deve descartar (?:aleatoriamente )?(\d+) carta/) || [])[1] || 0);
  fx.oppDiscardRandom = /seu adversario deve descartar aleatoriamente/.test(t);
  fx.oncePerTurn = /so pode ser usada uma vez por turno/.test(t);
  fx.febre = /\[febre goleadora\]/.test(t);
  fx.febreIfBehind = fx.febre && /seguinte efeito/.test(t);
  return fx;
}
function parseTactic(c) { return { cost: +c.cost || 0 }; }

/* ---------- utilidades ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- validação de deck ---------- */
function deckList(deck, db) {
  const out = [];
  for (const [id, n] of Object.entries(deck.cards || {})) { const c = db[id]; if (c && n > 0) out.push({ c, n }); }
  return out;
}
function nameCount(deck, db, name) { const k = norm(name); return deckList(deck, db).filter(x => norm(x.c.name) === k).reduce((s, x) => s + x.n, 0); }
function validateDeck(deck, db) {
  const errs = [], list = deckList(deck, db);
  const total = list.reduce((s, x) => s + x.n, 0);
  if (total !== R.DECK) errs.push(`O deck tem ${total} cartas (precisa de exatamente ${R.DECK}).`);
  const gks = list.filter(x => x.c.kind === 'goleiro');
  if (!gks.length) errs.push('Falta pelo menos 1 Goleiro.');
  if (!deck.gk || !gks.some(x => x.c.id === deck.gk)) errs.push('Escolha o Goleiro inicial entre os Goleiros do deck.');
  for (const x of list) if (x.n > maxCopies(x.c)) errs.push(`${x.c.name}: no máximo ${maxCopies(x.c)} cópia(s).`);
  const byName = {};
  for (const x of list) { const k = norm(x.c.name); (byName[k] = byName[k] || { name: x.c.name, n: 0 }).n += x.n; }
  for (const k in byName) if (byName[k].n > MAX_PER_NAME) errs.push(`${byName[k].name}: no máximo ${MAX_PER_NAME} cópias somando as cartas com esse nome (tem ${byName[k].n}).`);
  const missing = Object.keys(deck.cards || {}).filter(id => !db[id]);
  if (missing.length) errs.push(`${missing.length} carta(s) do deck não existem na base atual.`);
  return { ok: !errs.length, errs, total };
}

/* ---------- partida ---------- */
let UID = 1;
function inst(c, owner) { return { uid: 'u' + (UID++), id: c.id, owner, pb: +c.power || 0, tapped: false, part: false, debt: 0, under: [], usedOnce: {} }; }

function newGame(decks, db, opt = {}) {
  UID = 1; // ids iguais nos dois computadores (modo on-line)
  const r = rng(opt.seed || (Date.now() ^ (Math.random() * 1e9)));
  const S = { db, r: null, seed: opt.seed, players: [], half: 1, turn: 0, ot: false, otRound: 0, otFirst: 0, otGoals: null,
    first: opt.first != null ? opt.first : (r() < .5 ? 0 : 1), active: 0, phase: 'setup', cb: null, log: [], winner: null, events: [] };
  S._r = r;
  decks.forEach((d, p) => {
    const P = { name: opt.names ? opt.names[p] : 'Jogador ' + (p + 1), deck: [], hand: [], discard: [], line: [null, null, null, null, null], bench: [null, null, null, null, null], gk: null, spirit: R.SPIRIT_START, goals: 0 };
    let gkDone = false;
    for (const { c, n } of deckList(d, db)) for (let i = 0; i < n; i++) {
      const x = inst(c, p);
      if (c.id === d.gk && !gkDone) { P.gk = x; gkDone = true; } else P.deck.push(x);
    }
    if (!P.gk) { const i = P.deck.findIndex(x => db[x.id].kind === 'goleiro'); if (i >= 0) P.gk = P.deck.splice(i, 1)[0]; }
    shuffle(P.deck, r);
    for (let i = 0; i < R.HAND_START; i++) draw(S, P);
    S.players.push(P);
  });
  log(S, `Sorteio: ${S.players[S.first].name} começa a partida.`);
  startTurn(S);
  return S;
}
const card = (S, x) => S.db[x.id];
function log(S, msg, cls) { S.log.push({ msg, cls: cls || '', t: S.turn }); if (S.log.length > 400) S.log.shift(); }
function draw(S, P) { const x = P.deck.shift(); if (x) P.hand.push(x); return x; }
function opp(p) { return 1 - p; }
function find(S, uid) {
  for (let p = 0; p < 2; p++) {
    const P = S.players[p];
    for (const zone of ['hand', 'deck', 'discard']) { const i = P[zone].findIndex(x => x.uid === uid); if (i >= 0) return { p, zone, i, x: P[zone][i] }; }
    for (const zone of ['line', 'bench']) { const i = P[zone].findIndex(x => x && x.uid === uid); if (i >= 0) return { p, zone, i, x: P[zone][i] }; }
    if (P.gk && P.gk.uid === uid) return { p, zone: 'gk', i: 0, x: P.gk };
  }
  return null;
}
function remove(S, loc) {
  const P = S.players[loc.p];
  if (loc.zone === 'line' || loc.zone === 'bench') P[loc.zone][loc.i] = null;
  else if (loc.zone === 'gk') P.gk = null;
  else P[loc.zone].splice(loc.i, 1);
}
function toDiscard(S, uid) {
  const loc = find(S, uid); if (!loc) return;
  remove(S, loc); const x = loc.x; x.tapped = false; x.part = false; x.debt = 0; x.tax = 0; x.pb = +card(S, x).power || 0;
  if (x.under.length) { S.players[loc.p].discard.push(...x.under); x.under = []; }
  S.players[loc.p].discard.push(x);
}

function isPeaceful(S) { return !S.ot && S.turn === 1; }
function activeFor(S) {
  if (S.ot) return S.turn % 2 === 1 ? S.otFirst : opp(S.otFirst);
  const starter = S.half === 1 ? S.first : opp(S.first);
  return S.turn % 2 === 1 ? starter : opp(starter);
}
function phaseLabel(S) {
  return { prep: 'Fase de Preparação', attack: 'Fase de Ataque', block: 'Fase de Ataque · Bloqueio', combat: 'Fase de Ataque · Combate',
    kick: S.cb && S.cb.extra ? 'Fase de Chute extra' : 'Fase de Chute', shot: S.cb && S.cb.extra ? 'Fase de Chute extra · Duelo final' : 'Fase de Chute · Duelo final', discard: 'Fase Final · Limite de mão', over: 'Fim de jogo' }[S.phase] || '';
}
function halfLabel(S) { return S.ot ? `Prorrogação · rodada ${S.otRound}` : `${S.half}º tempo`; }

function startTurn(S) {
  S.turn++;
  if (!S.ot && S.turn > R.TURNS) {
    if (S.half === 1) {
      S.half = 2; S.turn = 1;
      log(S, '— Intervalo: Espírito zerado e todos os jogadores se levantam. —', 'sys');
      for (const P of S.players) { P.spirit = 0; for (const x of [...P.line, ...P.bench]) if (x) x.tapped = false; }
    } else {
      const [a, b] = S.players.map(P => P.goals);
      if (a !== b) return finish(S, a > b ? 0 : 1);
      startOT(S);
    }
  } else if (S.ot && S.turn > 2) {
    const g = S.players.map(P => P.goals);
    if (g[0] !== g[1]) return finish(S, g[0] > g[1] ? 0 : 1);
    if (S.otRound >= 30) return finish(S, -1);
    startOT(S);
  }
  S.active = activeFor(S);
  const A = S.players[S.active];
  S.cb = null; S.febreUsed = false; S.turnUsed = {}; S.pending = []; S.tlock = { ab: {}, tech: {} };
  log(S, `${halfLabel(S)} · Turno ${S.turn}${S.ot ? '' : '/' + R.TURNS}: vez de ${A.name}${isPeaceful(S) ? ' (turno pacífico)' : ''}.`, 'turn');
  // Fase de Compra
  for (const P of S.players) draw(S, P);
  for (const x of A.line) if (x) x.tapped = false;
  for (const x of A.bench) if (x) x.tapped = false;
  // Fase de Preparação: gera Espírito antes de baixar ao banco
  let gain = 0;
  for (const x of A.bench) if (x && card(S, x).kind === 'jogador') gain += parsePlayer(card(S, x)).spirit;
  const before = A.spirit; A.spirit = Math.min(R.SPIRIT_CAP, A.spirit + gain);
  if (gain) log(S, `${A.name} gera ${A.spirit - before} Espírito pelo banco (total ${A.spirit}).`);
  S.phase = 'prep';
}
function startOT(S) {
  S.ot = true; S.otRound++; S.turn = 1; S.otFirst = S._r() < .5 ? 0 : 1;
  log(S, `— Prorrogação, rodada ${S.otRound}: ${S.players[S.otFirst].name} ataca primeiro. —`, 'sys');
}
function finish(S, w) {
  S.phase = 'over'; S.winner = w;
  log(S, w < 0 ? 'Fim de jogo: empate após 30 rodadas de prorrogação.' : `Fim de jogo! ${S.players[w].name} vence por ${S.players[w].goals} a ${S.players[opp(w)].goals}.`, 'goal');
}

/* ---------- Fase de Preparação ---------- */
function namesOnField(S, p) {
  const P = S.players[p];
  return [...P.line, ...P.bench].filter(Boolean).map(x => norm(card(S, x).name));
}
/* Cartas que "contam como 2 jogadores" ocupam 2 lugares no banco e na linha. */
function slotsOf(S, x) { if (!x) return 0; const c = card(S, x); return c.kind === 'jogador' && parsePlayer(c).wide ? 2 : 1; }
function freeIn(S, arr) { return arr.length - arr.reduce((s, x) => s + slotsOf(S, x), 0); }
function lockedIdx(S, arr) {
  const empty = arr.map((x, i) => x ? -1 : i).filter(i => i >= 0), extra = empty.length - Math.max(0, freeIn(S, arr));
  if (extra <= 0) return [];
  const wides = arr.map((x, i) => x && slotsOf(S, x) === 2 ? i : -1).filter(i => i >= 0);
  const out = [];
  for (const w of wides) { const near = empty.filter(i => !out.includes(i)).sort((a, b) => Math.abs(a - w) - Math.abs(b - w) || b - a)[0]; if (near != null && out.length < extra) out.push(near); }
  return out;
}
function openIdx(S, arr, x, pref) {
  if (freeIn(S, arr) < slotsOf(S, x)) return -1;
  const lk = lockedIdx(S, arr), ok = i => !arr[i] && !lk.includes(i);
  if (pref != null && ok(pref)) return pref;
  return arr.findIndex((_, i) => ok(i));
}
// vizinhos na linha: só os lugares imediatamente à esquerda e à direita. O 2º lugar de uma carta dupla fica travado (vazio) e separa quem está do outro lado.
function adjIdx(S, line, i) {
  return [i - 1, i + 1].filter(j => j >= 0 && j < line.length);
}
function canBench(S, p, uid) {
  if (S.phase !== 'prep' || S.active !== p) return 'Só na sua Fase de Preparação.';
  const P = S.players[p], x = P.hand.find(h => h.uid === uid); if (!x) return 'Carta não está na mão.';
  const c = card(S, x); if (c.kind !== 'jogador' && c.kind !== 'treinador') return 'Só Jogadores e Treinadores vão ao banco.';
  if (c.kind === 'jogador' && namesOnField(S, p).includes(norm(c.name))) return 'Já existe um jogador com esse nome no campo ou banco.';
  if (freeIn(S, P.bench) < slotsOf(S, x)) {
    if (c.kind === 'treinador' && P.bench.some(b => b && card(S, b).kind === 'treinador')) return '';
    return slotsOf(S, x) === 2 ? 'Este jogador ocupa 2 lugares e o banco não tem espaço.' : 'O banco está cheio (5 lugares).';
  }
  return '';
}
function doBench(S, p, uid, slot) {
  const why = canBench(S, p, uid); if (why) return why;
  const P = S.players[p], i = P.hand.findIndex(h => h.uid === uid), x = P.hand[i];
  slot = openIdx(S, P.bench, x, slot);
  if (slot < 0) { // treinador substitui treinador
    slot = P.bench.findIndex(b => b && card(S, b).kind === 'treinador');
    const old = P.bench[slot]; P.bench[slot] = null; P.discard.push(old);
    log(S, `${card(S, old).name} é substituído e vai ao descarte.`);
  }
  P.hand.splice(i, 1); P.bench[slot] = x;
  log(S, `${P.name} baixa ${card(S, x).name} ao banco.`);
  return '';
}
function canDeploy(S, p, uid) {
  if (S.phase !== 'prep' || S.active !== p) return 'Só na sua Fase de Preparação.';
  const loc = find(S, uid); if (!loc || loc.p !== p || (loc.zone !== 'hand' && loc.zone !== 'bench')) return 'Escale da mão ou do banco.';
  const c = card(S, loc.x), P = S.players[p];
  if (c.kind !== 'jogador') return 'Só Jogadores entram na linha.';
  if (loc.zone === 'bench' && S.players[opp(p)].line.some(y => y && parsePlayer(card(S, y)).benchLock)) return 'Um jogador adversário impede mover jogadores do banco para o campo.';
  const cost = deployCost(S, p, loc);
  if (cost > P.spirit) return `Custa ${cost} Espírito (você tem ${P.spirit}).`;
  if (loc.zone === 'hand' && namesOnField(S, p).includes(norm(c.name))) return 'Já existe um jogador com esse nome no campo ou banco.';
  if (freeIn(S, P.line) < slotsOf(S, loc.x)) return slotsOf(S, loc.x) === 2 ? 'Este jogador ocupa 2 lugares e a linha não tem espaço.' : 'A linha está cheia.';
  return '';
}
function deployCost(S, p, loc) { return (+card(S, loc.x).cost || 0) + (loc.zone === 'bench' ? (loc.x.tax || 0) : 0); }
function doDeploy(S, p, uid, slot) {
  const why = canDeploy(S, p, uid); if (why) return why;
  const P = S.players[p], loc = find(S, uid), c = card(S, loc.x), cost = deployCost(S, p, loc);
  { const lk = lockedIdx(S, P.line), ok = i => !P.line[i] && !lk.includes(i); if (slot == null || !ok(slot)) slot = [2, 1, 3, 0, 4].find(ok); }
  remove(S, loc); P.line[slot] = loc.x; P.spirit -= cost;
  log(S, `${P.name} escala ${c.name} ${loc.zone === 'bench' ? 'do banco' : 'da mão'} para a linha (−${cost} Espírito).`);
  const ed = parsePlayer(c).onEnterDraw; if (ed) { for (let i = 0; i < ed; i++) draw(S, P); log(S, `[Entrada] ${c.name}: ${P.name} compra ${ed} carta(s).`, 'tech'); }
  return '';
}
function canTactic(S, p, uid) {
  const P = S.players[p], x = P.hand.find(h => h.uid === uid); if (!x) return 'Carta não está na mão.';
  const c = card(S, x); if (c.kind !== 'tatica') return 'Não é Tática.';
  if (S.phase === 'over') return 'Partida encerrada.';
  if (!(S.phase === 'prep' || S.phase === 'combat' || S.phase === 'shot')) return 'Táticas: na Preparação ou durante um combate/chute.';
  if ((S.phase === 'combat' || S.phase === 'shot') && S.cb.prio !== p) return 'Espere a sua vez de responder.';
  const ph = (norm(c.abilities).match(/<fase de ([a-z]+)/) || [])[1] || '';
  if (ph.startsWith('prep') && S.phase !== 'prep') return 'Esta Tática é da Fase de Preparação.';
  if ((ph.startsWith('ataq') && S.phase !== 'combat') || (ph.startsWith('chut') && S.phase !== 'shot')) return `Esta Tática é da Fase de ${ph.startsWith('ataq') ? 'Ataque' : 'Chute'}.`;
  if (S.cb && S.cb.lock && S.cb.lock[p] === 'all') return 'O adversário impediu você de jogar cartas nesta fase.';
  if (+c.cost > P.spirit) return `Custa ${c.cost} Espírito.`;
  const tf = tacticFx(c);
  if (tf.discard && P.hand.filter(h => h !== x && costOk(S, h, tf.discard.filter)).length < tf.discard.n) return `Precisa de ${tf.discard.n} ${tf.discard.filter.kind === 'jogador' ? 'Jogadores' : 'Técnicas'} ${tf.discard.filter.el} na mão para descartar.`;
  return '';
}
function tacticFx(c) {
  const t = norm(clean(c.abilities)), fx = {}; let m;
  if ((m = t.match(/adicione 1 (jogador|tecnica) (\S+) de custo (\d+) ou inferior do seu baralho a sua mao/))) fx.tutor = { kind: m[1], w: m[2], maxCost: +m[3] };
  else if ((m = t.match(/adicione 1 (jogador|tecnica) (\S+) do seu baralho a sua mao/))) fx.tutor = { kind: m[1], w: m[2] };
  if ((m = t.match(/descarte (\d+) (jogador|tecnica)e?s? (\S+) em sua mao:/))) fx.discard = { n: +m[1], filter: { t: 'discard', kind: m[2], el: colorsIn(m[3])[0] || '' } };
  fx.cleanse = /remova quaisquer efeitos negativos/.test(t);
  return fx;
}
function doTactic(S, p, uid) {
  const why = canTactic(S, p, uid); if (why) return why;
  const P = S.players[p], i = P.hand.findIndex(h => h.uid === uid), x = P.hand[i], c = card(S, x);
  P.hand.splice(i, 1); P.spirit -= +c.cost; P.discard.push(x);
  log(S, `${P.name} joga a Tática ${c.name} (−${c.cost} Espírito). Efeito: ${clean(c.abilities).replace(/\n/g, ' ')}`, 'tech');
  const tn = norm(clean(c.abilities)); let m;
  if ((m = tn.match(/aumenta o custo de todos os jogadores no banco do seu adversario em \+\s?(\d+)/))) {
    const O = S.players[opp(p)], cap = +((tn.match(/nao pode ser aumentado em mais de (\d+)/) || [])[1] || 99);
    const hit = O.bench.filter(y => y && card(S, y).kind === 'jogador');
    for (const y of hit) y.tax = Math.min(cap, (y.tax || 0) + +m[1]);
    log(S, hit.length ? `Custo aumentado para sempre: ${hit.map(y => `${card(S, y).name} (+${y.tax})`).join(', ')}.` : `Não há jogadores no banco de ${O.name}.`, 'ko');
  }
  if (S.cb && S.cb.stage === 'combat') { S.cb.played = S.cb.played || [0, 0]; S.cb.played[p]++; }
  const tf = tacticFx(c);
  if (tf.discard) { (S.pending = S.pending || []).push({ p, n: tf.discard.n, filter: tf.discard.filter, why: c.name }); log(S, `${P.name} deve descartar ${tf.discard.n} ${tf.discard.filter.kind === 'jogador' ? 'Jogador(es)' : 'Técnica(s)'} ${tf.discard.filter.el} (${c.name}).`); }
  if (tf.tutor) {
    if (tutorOptions(S, p, tf.tutor).length) (S.pending = S.pending || []).push({ p, kind: 'tutor', f: tf.tutor, n: 1, why: c.name });
    else log(S, `${c.name}: nenhuma carta válida no baralho.`);
  }
  if (tf.cleanse) {
    for (const y of [...P.line, ...P.bench]) if (y && y.tax) { y.tax = 0; }
    if (S.tlock) { delete S.tlock.ab[p]; delete S.tlock.tech[p]; }
  }
  if (S.cb && tf.cleanse) {
    const mine = u => { const l = find(S, u); return l && l.p === p; };
    if (S.cb.exh) S.cb.exh = S.cb.exh.filter(u => !mine(u));
    if (S.cb.lock) delete S.cb.lock[p];
    if (S.cb.gkLock === p) S.cb.gkLock = null;
    if (S.cb.abLock) delete S.cb.abLock[p];
    S.cb.notes = S.cb.notes.filter(n => !(n.side === sideOf(S, p) && n.v < 0 && !n.manual));
  }
  if (tf.cleanse) log(S, `Efeitos negativos nos jogadores de ${P.name} foram removidos.`, 'tech');
  if (S.cb) { S.cb.passes = 0; S.cb.prio = opp(p); }
  S.events.push({ t: 'tactic', p, uid });
  return '';
}

/* ---------- Fase de Ataque ---------- */
function toAttack(S) {
  if (S.phase !== 'prep') return;
  if (isPeaceful(S)) return endTurn(S);
  S.phase = 'attack';
  const P = S.players[S.active];
  if (!P.line.some(x => x && !x.tapped && pos(card(S, x)).atk)) { log(S, `${P.name} não tem Atacante ou Meio-campo em pé: ataque perdido.`, 'sys'); endTurn(S); }
}
function helpersOk(S, p, mainI, idxs, role) {
  const P = S.players[p];
  const adj = adjIdx(S, P.line, mainI);
  return idxs.every(i => adj.includes(i) && P.line[i] && !P.line[i].tapped && (pos(card(S, P.line[i]))[role] || (role === 'atk' && card(S, P.line[i]).kind === 'jogador' && parsePlayer(card(S, P.line[i])).extraAtk)));
}
function declare(S, mainI, helpers = []) {
  if (S.phase !== 'attack') return 'Não é a Fase de Ataque.';
  const p = S.active, P = S.players[p], x = P.line[mainI];
  if (!x || x.tapped || !pos(card(S, x)).atk) return 'Escolha um Atacante ou Meio-campo em pé.';
  if (!helpersOk(S, p, mainI, helpers, 'atk')) return 'Ajudantes precisam ser Atacantes/Meio-campos adjacentes e em pé.';
  const att = [mainI, ...helpers].map(i => P.line[i]);
  att.forEach(a => { a.tapped = true; a.part = true; });
  S.cb = { stage: 'combat', att: att.map(a => a.uid), main: x.uid, def: [], dmain: null, mods: [0, 0], notes: [], prio: p, passes: 0, refused: false };
  log(S, `${P.name} ataca com ${att.map(a => card(S, a).name).join(' + ')}.`, 'atk');
  S.phase = 'block';
  if (!S.players[opp(p)].line.some(y => y && !y.tapped && pos(card(S, y)).blk) && !abilities(S, opp(p)).some(a => a.a.effect === 'gkJoin')) { log(S, `${S.players[opp(p)].name} não tem quem bloqueie.`); return noBlock(S); }
  return '';
}
function skipAttack(S) { if (S.phase !== 'attack') return; log(S, `${S.players[S.active].name} não ataca neste turno.`); endTurn(S); }
function block(S, mainI, helpers = []) {
  if (S.phase !== 'block') return 'Não é hora de bloquear.';
  const d = opp(S.active), P = S.players[d], gkOnly = mainI == null && S.cb.gkPre && P.gk, x = gkOnly ? null : P.line[mainI];
  if (!gkOnly) {
    if (!x || x.tapped || !pos(card(S, x)).blk) return 'Escolha um Defensor ou Meio-campo em pé.';
    if (!helpersOk(S, d, mainI, helpers, 'blk')) return 'Ajudantes precisam ser Defensores/Meio-campos adjacentes e em pé.';
  }
  const def = gkOnly ? [] : [mainI, ...helpers].map(i => P.line[i]);
  def.forEach(a => { a.tapped = true; a.part = true; });
  Object.assign(S.cb, { def: def.map(a => a.uid), dmain: x ? x.uid : P.gk.uid });
  if (S.cb.gkPre && P.gk) { S.cb.def.push(P.gk.uid); P.gk.gkCombat = true; }
  log(S, `${P.name} bloqueia com ${[...def, ...(S.cb.gkPre && P.gk ? [P.gk] : [])].map(a => card(S, a).name).join(' + ')}.`, 'def');
  S.phase = 'combat'; S.cb.prio = S.active; S.cb.passes = 0;
  for (const y of def) { const n = parsePlayer(card(S, y)).onBlock; if (n) forceDiscard(S, S.active, n, card(S, y).name); }
  for (const y of def) if (parsePlayer(card(S, y)).onBlockBench) {
    const A = S.players[S.active];
    if (!A.line.some(Boolean)) continue;
    if (freeIn(S, A.bench) < slotsOf(S, y)) { log(S, `${card(S, y).name}: o banco de ${A.name} está cheio, nenhum jogador é movido.`); continue; }
    (S.pending = S.pending || []).push({ p: S.active, kind: 'bench', n: 1, why: card(S, y).name });
    log(S, `${A.name} deve mover 1 jogador da linha para o banco (${card(S, y).name}).`, 'ko');
  }
  return '';
}
function noBlock(S) {
  if (S.phase !== 'block') return '';
  if (S.cb.gkPre && S.players[opp(S.active)].gk) return block(S, null);
  log(S, `${S.players[opp(S.active)].name} recusa o bloqueio. O ataque passa!`, 'def');
  S.cb.refused = true; onAttackSuccess(S); return toKick(S);
}

/* totais */
function passiveBonus(S, x, when, ctx) {
  // ctx.side: participantes do mesmo lado (instâncias); ctx.nAtk: nº de atacantes
  const c = card(S, x); if (c.kind !== 'jogador') return [];
  const out = [], side = ctx.side || [], P = S.players[x.owner];
  for (const f of parsePlayer(c).passive) {
    if (f.when === when && !f.minAtk) out.push({ v: f.v, why: `${c.name} [${f.label}]` });
    if (f.when === 'block' && when === 'block' && ctx.nAtk >= f.minAtk) out.push({ v: f.v, why: `${c.name} (ataque com ${ctx.nAtk})` });
    if (f.when === 'blockAlone' && when === 'block' && side.length === 1) out.push({ v: f.v, why: `${c.name} [${f.label}]` });
    if (f.when === 'vsArtilheiro' && when === 'block' && (ctx.opp || []).some(y => /\[artilheiro/i.test(card(S, y).abilities || ''))) out.push({ v: f.v, why: `${c.name} (contra Artilheiro)` });
    if (f.when === 'oppPlays' && (when === 'attack' || when === 'block') && S.cb && S.cb.played) { const n = S.cb.played[opp(x.owner)] || 0; if (n) out.push({ v: n * f.v, why: `${c.name} (+${f.v} × ${n} carta(s) do adversário)` }); }
    if (f.when === 'ahead' && P.goals > S.players[opp(x.owner)].goals) out.push({ v: f.v, why: `${c.name} (vencendo no placar)` });
    if (f.when === 'bench' && (when === 'attack' || when === 'block' || when === 'shot')) {
      const n = P.bench.filter(y => y && card(S, y).kind === 'jogador' && matchWord(card(S, y), f.per)).length;
      if (n) out.push({ v: n * f.v, why: `${c.name} (+${f.v} × ${n} no banco)` });
    }
    if (f.when === 'any' && (when === 'attack' || when === 'block' || when === 'shot')) {
      const n = P.line.filter(y => y && y !== x && matchWord(card(S, y), f.per)).length;
      if (n) out.push({ v: n * f.v, why: `${c.name} (+${f.v} × ${n})` });
    }
    if ((f.when === 'side' && (when === 'attack' || when === 'block')) || (f.when === 'sideAtk' && when === 'attack') || (f.when === 'sideDef' && when === 'block')) {
      const n = side.filter(y => y !== x && matchWord(card(S, y), f.per)).length;
      if (n) out.push({ v: n * f.v, why: `${c.name} (+${f.v} × ${n})` });
    }
  }
  return out;
}
// bônus [Contínuo] "para cada um de seus outros jogadores X em campo" de um jogador em campo (vale no ataque, bloqueio e chute)
function contPB(S, x) {
  const l = x && find(S, x.uid); if (!l || l.zone !== 'line') return 0;
  const c = card(S, x); if (c.kind !== 'jogador') return 0;
  const P = S.players[x.owner]; let v = 0;
  for (const f of parsePlayer(c).passive) {
    if (f.when === 'any') v += f.v * P.line.filter(y => y && y !== x && matchWord(card(S, y), f.per)).length;
    if (f.when === 'bench') v += f.v * P.bench.filter(y => y && card(S, y).kind === 'jogador' && matchWord(card(S, y), f.per)).length;
  }
  return v;
}
function exhausted(S, x) { return !!(S.cb && S.cb.exh && S.cb.exh.includes(x.uid)); }
function auraBonus(S, p, side) {
  // [Contínuo]-like: "Todos os seus outros jogadores X ganham +N" de jogadores na linha
  const out = [];
  for (const src of S.players[p].line) {
    if (!src) continue; const c = card(S, src); if (c.kind !== 'jogador') continue;
    for (const a of parsePlayer(c).aura) {
      const n = side.filter(y => y !== src && !exhausted(S, y) && matchWord(card(S, y), a.per)).length;
      if (n) out.push({ v: n * a.v, why: `${c.name} (+${a.v} × ${n})` });
    }
  }
  return out;
}
function totals(S) {
  const cb = S.cb; if (!cb) return null;
  const get = u => find(S, u);
  const res = [{ base: 0, items: [] }, { base: 0, items: [] }];
  const a = S.active, d = opp(a);
  if (cb.stage === 'combat') {
    const A = cb.att.map(get).filter(Boolean).map(l => l.x), D = cb.def.map(get).filter(Boolean).map(l => l.x);
    for (const x of A) { if (exhausted(S, x)) { res[0].items.push({ v: 0, why: `${card(S, x).name} esgotado (PB 0)` }); continue; } res[0].base += x.pb; res[0].items.push(...passiveBonus(S, x, 'attack', { side: A })); }
    for (const x of D) { if (exhausted(S, x)) { res[1].items.push({ v: 0, why: `${card(S, x).name} esgotado (PB 0)` }); continue; } res[1].base += x.pb; res[1].items.push(...passiveBonus(S, x, 'block', { nAtk: A.length, side: D, opp: A })); }
    for (const [i, L] of [[0, A], [1, D]]) for (const x of L) if (x.tb && !exhausted(S, x)) res[i].items.push({ v: x.tb, why: `${card(S, x).name} (bônus do turno)` });
    res[0].items.push(...auraBonus(S, a, A)); if (D.length) res[1].items.push(...auraBonus(S, d, D));
    for (const [i, L, when] of [[0, A, 'attack'], [1, D, 'block']]) for (const src of L) {
      const c = card(S, src); if (c.kind !== 'jogador') continue;
      for (const f of parsePlayer(c).auraWhen) if (f.when === when) { const n = L.filter(y => !exhausted(S, y) && matchWord(card(S, y), f.per)).length; if (n) res[i].items.push({ v: n * f.v, why: `${c.name} (+${f.v} × ${n})` }); }
    }
  } else {
    const k = get(cb.kicker); if (k) { res[0].base = exhausted(S, k.x) ? 0 : k.x.pb; res[0].items.push(...passiveBonus(S, k.x, 'shot', { side: [k.x] })); if (k.x.tb && !exhausted(S, k.x)) res[0].items.push({ v: k.x.tb, why: `${card(S, k.x).name} (bônus do turno)` }); }
    const g = S.players[d].gk; if (g) res[1].base = g.pb;
  }
  for (const n of cb.notes) res[n.side].items.push(n);
  res.forEach(r => { r.items = r.items.filter(i => i.v !== 0 || /esgotado/.test(i.why)); r.total = Math.max(0, r.base + r.items.reduce((s, i) => s + i.v, 0)); });
  return { att: res[0], def: res[1], attWins: res[0].total > res[1].total };
}

/* efeitos negativos: descarte forçado */
function forceDiscard(S, p, n, why, random) {
  const P = S.players[p]; n = Math.min(n, P.hand.length); if (n <= 0) return;
  if (random) {
    for (let i = 0; i < n; i++) { const x = P.hand[Math.floor(S._r() * P.hand.length)]; discardFromHand(S, p, x, `${P.name} descarta ${card(S, x).name} ao acaso (${why}).`); }
    return;
  }
  (S.pending = S.pending || []).push({ p, n, why });
  log(S, `${P.name} deve descartar ${n} carta(s) (${why}).`, 'ko');
}
function onHandDiscard(S, p, x) {
  const c = card(S, x); if (c.kind !== 'jogador') return;
  const w = parsePlayer(c).onDiscardBuff; if (!w) return;
  const P = S.players[p], cands = P.line.filter(y => y && matchWord(card(S, y), w));
  if (!cands.length) { log(S, `[Descarte] ${c.name}: nenhum jogador ${w} seu na linha, sem efeito.`); return; }
  const v = +c.power || 0;
  if (cands.length === 1) return applyBuff(S, cands[0], v, c.name);
  (S.pending = S.pending || []).push({ p, kind: 'buff', w, v, n: 1, why: c.name });
  log(S, `[Descarte] ${c.name}: ${P.name} escolhe 1 jogador ${w} para ganhar +${v} PB neste turno.`, 'tech');
}
function applyBuff(S, t, v, why) { t.tb = (t.tb || 0) + v; log(S, `[Descarte] ${why}: ${card(S, t).name} ganha +${v} PB neste turno.`, 'tech'); }
function buffOptions(S, pd) { return S.players[pd.p].line.filter(y => y && matchWord(card(S, y), pd.w)); }
function pendingBuff(S, uid) {
  const pd = S.pending && S.pending[0]; if (!pd || pd.kind !== 'buff') return 'Nada a escolher.';
  const t = buffOptions(S, pd).find(y => y.uid === uid); if (!t) return `Escolha um jogador ${pd.w} seu na linha.`;
  S.pending.shift(); applyBuff(S, t, pd.v, pd.why); return '';
}
function discardFromHand(S, p, x, msg) {
  const P = S.players[p], i = P.hand.indexOf(x); if (i < 0) return;
  P.hand.splice(i, 1); P.discard.push(x); if (msg) log(S, msg);
  onHandDiscard(S, p, x);
}
function toBench(S, uid, why) {
  const loc = find(S, uid); if (!loc || loc.zone !== 'line') return false;
  const P = S.players[loc.p], slot = openIdx(S, P.bench, loc.x); if (slot < 0) return false;
  remove(S, loc); const x = loc.x; x.tapped = false; x.part = false; x.debt = 0;
  P.bench[slot] = x;
  if (S.cb) { S.cb.att = S.cb.att.filter(u => u !== uid); S.cb.def = S.cb.def.filter(u => u !== uid); }
  log(S, `${card(S, x).name} vai para o banco${why ? ' (' + why + ')' : ''}.`, 'ko');
  return true;
}
function pendingBench(S, uid) {
  const pd = S.pending && S.pending[0]; if (!pd || pd.kind !== 'bench') return 'Nada a mover.';
  const loc = find(S, uid); if (!loc || loc.p !== pd.p || loc.zone !== 'line') return 'Escolha um jogador seu na linha.';
  if (!toBench(S, uid, pd.why)) return 'O banco está cheio.';
  S.pending.shift(); return '';
}
function tutorOptions(S, p, f) {
  if (typeof f === 'string') f = { kind: 'tecnica', w: f };
  return S.players[p].deck.filter(d => { const c = card(S, d); return c.kind === f.kind && (!f.w || matchWord(c, f.w)) && (f.maxCost == null || (+c.cost || 0) <= f.maxCost); });
}
function tutorValue(S, x) { const c = card(S, x); return c.kind === 'tecnica' ? parseTech(c).v : (+c.power || 0); }
function pendingTutor(S, uid) {
  const pd = S.pending && S.pending[0]; if (!pd || pd.kind !== 'tutor') return 'Nada a escolher.';
  const P = S.players[pd.p], t = tutorOptions(S, pd.p, pd.f || pd.w).find(d => d.uid === uid); if (!t) return 'Escolha uma carta válida.';
  P.deck.splice(P.deck.indexOf(t), 1); P.hand.push(t); shuffle(P.deck, S._r); S.pending.shift();
  log(S, `${pd.why}: ${P.name} coloca ${card(S, t).name} na mão e embaralha o baralho.`, 'tech');
  return '';
}
function pendingDiscard(S, uids) {
  const pd = S.pending && S.pending[0]; if (!pd || pd.kind) return 'Nada a descartar.';
  const P = S.players[pd.p];
  const elig = P.hand.filter(h => !pd.filter || costOk(S, h, pd.filter));
  const pick = uids.map(u => elig.find(h => h.uid === u)).filter(Boolean).slice(0, pd.n);
  if (pick.length !== Math.min(pd.n, elig.length)) return `Escolha ${pd.n} carta(s)${pd.filter ? ' válida(s)' : ''}.`;
  S.pending.shift();
  for (const x of pick) discardFromHand(S, pd.p, x, `${P.name} descarta ${card(S, x).name}.`);
  return '';
}

/* técnicas e habilidades na pilha */
function sideOf(S, p) { return p === S.active ? 0 : 1; }
// no duelo final só o chutador (atacante) ou o goleiro (defensor) está disputando
function dueling(S, p) { const cb = S.cb; if (cb && cb.stage === 'shot') { const k = p === S.active ? (cb.kicker && find(S, cb.kicker)) : null; return p === S.active ? (k ? [k.x] : []) : (S.players[p].gk ? [S.players[p].gk] : []); } return participants(S, p); }
function participants(S, p) {
  const cb = S.cb; if (!cb) return [];
  const list = p === S.active ? cb.att : (cb.stage === 'combat' ? cb.def : []);
  const out = list.map(u => find(S, u)).filter(Boolean).map(l => l.x);
  if (cb.stage === 'shot' && p !== S.active && S.players[p].gk) out.push(S.players[p].gk);
  return out;
}
function behind(S, p) { return S.players[p].goals < S.players[opp(p)].goals; }
function canTech(S, p, uid) {
  const cb = S.cb; if (!cb || !(S.phase === 'combat' || S.phase === 'shot')) return 'Técnicas só durante um combate ou chute.';
  if (cb.prio !== p) return 'Espere a sua vez de responder.';
  const P = S.players[p], x = P.hand.find(h => h.uid === uid); if (!x) return 'Carta não está na mão.';
  const c = card(S, x); if (c.kind !== 'tecnica') return 'Não é Técnica.';
  const fx = parseTech(c), atk = p === S.active;
  if (cb.lock && cb.lock[p]) return 'O adversário impediu você de jogar cartas nesta fase.';
  if (S.tlock && S.tlock.tech[p]) return 'O adversário impediu você de jogar Técnicas neste turno.';
  if (fx.oncePerTurn && S.turnUsed && S.turnUsed[p] && S.turnUsed[p].includes(c.name)) return 'Esta Técnica só pode ser usada uma vez por turno.';
  const muro = fx.shotAlt && cb.stage === 'shot' && !atk;
  if (muro) { if (!muroCands(S, p, fx).length) return `Precisa de um Defensor ${fx.shotAlt.w} seu na linha.`; }
  const ok = muro || { atkchute: atk && (cb.stage === 'combat' || cb.stage === 'shot'), ambos: cb.stage === 'combat', ataque: cb.stage === 'combat' && atk, combinacao: cb.stage === 'combat' && atk, bloqueio: cb.stage === 'combat' && !atk,
    chute: cb.stage === 'shot' && atk, defesa: cb.stage === 'shot' && !atk }[fx.type];
  if (!ok) return `Técnica de ${TECH_LABEL[fx.type]}: ${({ atkchute: 'só o atacante, no combate ou no chute', ambos: 'só durante o combate', ataque: 'só o atacante, no combate', combinacao: 'só o atacante, no combate', bloqueio: 'só o defensor, no combate', chute: 'só o atacante, no duelo final', defesa: 'só o defensor, no duelo final' })[fx.type]}.`;
  const parts = participants(S, p);
  if (fx.type === 'combinacao' && parts.length < 2) return 'Combinação exige 2 ou mais jogadores deitados.';
  if (!muro) for (const col of fx.colors) if (!parts.some(y => hasEl(card(S, y), col))) return `Requer jogador ${col} participando.`;
  if (fx.combo) {
    const k = cb.kicker ? find(S, cb.kicker) : null;
    if (!k || !parsePlayer(card(S, k.x)).combos.includes(fx.combo)) return 'O jogador chutando precisa ter o [Combo] desta Técnica.';
  }
  if (fx.sacAny && !S.players[p].line.some(y => y && y.uid !== cb.kicker && matchWord(card(S, y), fx.sacAny))) return 'Precisa de outro jogador da cor pedida em campo para descartar.';
  if (fx.exhaust && !exhaustTargets(S, p, fx).length) return 'Não há jogador adversário que possa ser esgotado.';
  if (fx.discardHand && !P.hand.some(h => h !== x && costOk(S, h, fx.discardHand))) return `Precisa de um Jogador ${fx.discardHand.el} na mão para descartar.`;
  if (fx.joinAny && !joinAnyCands(S, p, fx).length) return `Precisa de um jogador ${fx.joinAny} seu em pé na linha, fora do combate.`;
  if (fx.joinDef && !joinDefCands(S, p).length) return 'Precisa de outro Defensor seu em pé na linha, fora da defesa.';
  if (fx.benchJoin) {
    if (S.players[opp(p)].line.some(y => y && parsePlayer(card(S, y)).benchLock)) return 'Um jogador adversário impede mover jogadores do banco para o campo.';
    if (freeIn(S, P.line) < 1) return 'Sua linha está cheia.';
    if (!benchJoinCands(S, p, fx).length) return `Precisa de um jogador ${fx.benchJoin} no seu banco.`;
  }
  if (fx.benchAny) {
    if (!S.players[p].line.some(y => y && y.uid !== cb.kicker && matchWord(card(S, y), fx.benchAny))) return `Precisa de outro jogador ${fx.benchAny} seu na linha, que não esteja chutando.`;
    if (freeIn(S, S.players[p].bench) < 1) return 'Seu banco está cheio: não há para onde mover o jogador.';
  }
  if (fx.pull) {
    if (freeIn(S, S.players[opp(p)].bench) < 1) return 'O banco do adversário está cheio.';
    if (!pullTargets(S, p, fx).length) return `Nenhum jogador adversário de custo ${fx.pull} ou menos${fx.pullWhere === 'att' ? ' atacando' : fx.pullWhere === 'def' ? ' defendendo' : ''} pode ser escolhido.`;
  }
  if (fx.req) {
    const P2 = S.players[p];
    const names = new Set(), nm = y => norm(card(S, y).name);
    const kk = cb.stage === 'shot' && atk ? find(S, cb.kicker) : null;
    if (cb.stage === 'shot' && atk) { if (kk) names.add(nm(kk.x)); } else parts.forEach(y => names.add(nm(y)));
    if (P2.gk) names.add(nm(P2.gk));
    const sets = { any: names, kick: new Set(kk ? [nm(kk.x)] : []), field: new Set([...P2.line.filter(Boolean), ...(P2.gk ? [P2.gk] : [])].map(nm)), gk: new Set(P2.gk ? [nm(P2.gk)] : []) };
    const W = fx.reqWhere || [];
    const bad = fx.req.findIndex((alts, i) => !alts.some(n => sets[W[i] || 'any'].has(n)));
    if (bad >= 0) { const w = W[bad] || 'any', who = fx.req[bad].map(n => (Object.values(S.db).find(c => norm(c.name) === n) || {}).name || n).join(' ou ');
      return w === 'kick' ? `Precisa de ${who} chutando.` : w === 'field' ? `Precisa de ${who} em campo.` : w === 'gk' ? `${who} precisa ser o seu goleiro.` : 'Requisito de nomes da técnica não cumprido.'; }
  }
  if (fx.sacDef && !S.players[p].line.some(y => y && pos(card(S, y)).def && (!fx.colors.length || fx.colors.includes(card(S, y).element)) && !cb.att.includes(y.uid) && y.uid !== cb.kicker)) return 'Precisa de um Defensor seu em campo para descartar.';
  if (fx.overlay && !overlayNote(S, p, fx)) return `Só pode ser jogada sobre a Técnica ${(Object.values(S.db).find(c => norm(c.name) === fx.overlay) || {}).name || fx.overlay} que você jogou nesta fase.`;
  if (fx.pbOf && !S.players[p].line.some(y => y && fx.pbOf.includes(norm(card(S, y).name)))) return `Precisa de ${fx.pbOf.map(n => (Object.values(S.db).find(c => norm(c.name) === n) || {}).name || n).join(' ou ')} em campo.`;
  return '';
}
function overlayNote(S, p, fx) { const cb = S.cb; return cb && cb.notes.find(n => n.tech && n.by === p && n.techName === fx.overlay && !n.covered); }
function joinAdjCands(S, p, uid) {
  const cb = S.cb, L = S.players[p].line, i = L.findIndex(y => y && y.uid === uid); if (i < 0 || !cb) return [];
  return adjIdx(S, L, i).map(j => L[j]).filter(y => y && !y.tapped && !cb.att.includes(y.uid) && !cb.def.includes(y.uid) && card(S, y).kind === 'jogador');
}
// Goleiro que evolui: "Se o seu goleiro atual for X, você pode movê-lo para a pilha de descarte e colocar este jogador em seu lugar" (da mão, na sua Preparação)
function canEvolveGk(S, p, uid) {
  if (S.phase !== 'prep' || S.active !== p) return 'Só na sua Fase de Preparação.';
  const P = S.players[p], x = P.hand.find(h => h.uid === uid); if (!x) return 'Carta não está na mão.';
  const c = card(S, x), w = c.kind === 'goleiro' && parsePlayer(c).evolveGk; if (!w) return 'Esta carta não substitui o goleiro.';
  if (!P.gk || norm(card(S, P.gk).name) !== norm(w)) return `Seu goleiro atual precisa ser ${w.replace(/\b\w/g, l => l.toUpperCase())}.`;
  return '';
}
function doEvolveGk(S, p, uid) {
  const why = canEvolveGk(S, p, uid); if (why) return why;
  const P = S.players[p], i = P.hand.findIndex(h => h.uid === uid), x = P.hand[i], old = P.gk;
  P.hand.splice(i, 1); toDiscard(S, old.uid); P.gk = x; x.tapped = false; x.part = false; x.debt = 0; x.pb = +card(S, x).power || 0;
  log(S, `${P.name} troca o goleiro: ${card(S, old).name} vai ao descarte e ${card(S, x).name} assume o gol (${x.pb} PB).`, 'tech');
  return '';
}
function muroCands(S, p, fx) { return S.players[p].line.filter(y => y && pos(card(S, y)).def && matchWord(card(S, y), fx.shotAlt.w)); }
function joinAnyCands(S, p, fx) { const cb = S.cb; return S.players[p].line.filter(y => y && !y.tapped && !cb.att.includes(y.uid) && !cb.def.includes(y.uid) && matchWord(card(S, y), fx.joinAny)); }
function joinDefCands(S, p) { const cb = S.cb; return S.players[p].line.filter(y => y && !y.tapped && !cb.def.includes(y.uid) && pos(card(S, y)).def); }
function benchJoinCands(S, p, fx) { return S.players[p].bench.filter(y => y && card(S, y).kind === 'jogador' && matchWord(card(S, y), fx.benchJoin) && slotsOf(S, y) <= freeIn(S, S.players[p].line)); }
function joinCombat(S, p, y, why) {
  const cb = S.cb; y.tapped = true; y.part = true;
  (p === S.active ? cb.att : cb.def).push(y.uid);
  log(S, `${card(S, y).name} entra no ${p === S.active ? 'ataque' : 'bloqueio'}${why ? ' (' + why + ')' : ''}.`, 'tech');
}
function enterLine(S, p, x, why) {
  const P = S.players[p]; if (freeIn(S, P.line) < slotsOf(S, x)) return false;
  const lk = lockedIdx(S, P.line), slot = [2, 1, 3, 0, 4].find(i => !P.line[i] && !lk.includes(i)); if (slot == null) return false;
  const loc = find(S, x.uid); if (loc) remove(S, loc); x.tapped = false; P.line[slot] = x;
  log(S, `${card(S, x).name} vai do banco para a linha${why ? ' (' + why + ')' : ''}.`);
  const ed = parsePlayer(card(S, x)).onEnterDraw; if (ed) { for (let i = 0; i < ed; i++) draw(S, P); log(S, `[Entrada] ${card(S, x).name}: ${P.name} compra ${ed} carta(s).`, 'tech'); }
  return true;
}
function benchAnyCands(S, p, fx) {
  const P = S.players[p]; if (freeIn(S, P.bench) < 1) return [];
  return P.line.filter(y => y && y.uid !== S.cb.kicker && matchWord(card(S, y), fx.benchAny));
}
function pullTargets(S, p, fx) {
  const O = S.players[opp(p)]; if (freeIn(S, O.bench) < 1) return [];
  return O.line.filter(y => y && card(S, y).kind === 'jogador' && (+card(S, y).cost || 0) <= fx.pull && !parsePlayer(card(S, y)).untarget
    && (!fx.pullWhere || S.cb[fx.pullWhere].includes(y.uid)));
}
function techTargets(S, p, uid) {
  const x = S.players[p].hand.find(h => h.uid === uid); if (!x) return null;
  const fx = parseTech(card(S, x)), cb = S.cb, P = S.players[p];
  if (fx.shotAlt && cb.stage === 'shot' && p !== S.active) return { label: `Escolha o Defensor que paga ${fx.shotAlt.pay} PF`, list: muroCands(S, p, fx) };
  if (fx.discardHand) return { label: `Escolha o Jogador ${fx.discardHand.el} da mão para descartar`, list: P.hand.filter(h => h !== x && costOk(S, h, fx.discardHand)) };
  if (fx.joinAny) return { label: 'Escolha o jogador que entra no combate', list: joinAnyCands(S, p, fx) };
  if (fx.joinDef) return { label: 'Escolha o Defensor que entra na defesa', list: joinDefCands(S, p) };
  if (fx.benchJoin) return { label: 'Escolha o jogador do banco que entra no combate', list: benchJoinCands(S, p, fx) };
  if (fx.sacAny) return { label: 'Escolha o jogador seu que vai para o descarte', list: P.line.filter(y => y && y.uid !== cb.kicker && matchWord(card(S, y), fx.sacAny)) };
  if (fx.benchAny) return { label: 'Escolha o jogador seu que vai para o banco', list: benchAnyCands(S, p, fx) };
  if (fx.pull) return { label: 'Escolha o jogador adversário que vai para o banco', list: pullTargets(S, p, fx) };
  if (fx.exhaust) return { label: 'Escolha o jogador adversário que será esgotado', list: exhaustTargets(S, p, fx) };
  if (fx.sacDef) return { label: 'Escolha o Defensor seu que vai para o descarte', list: P.line.filter(y => y && pos(card(S, y)).def && (!fx.colors.length || fx.colors.includes(card(S, y).element)) && !cb.att.includes(y.uid)) };
  return null;
}
function exhaustTargets(S, p, fx) {
  const cb = S.cb, list = fx.exhaust === 'def' ? cb.def : cb.att;
  return list.map(u => find(S, u)).filter(l => l && l.p !== p).map(l => l.x)
    .filter(y => !exhausted(S, y) && !parsePlayer(card(S, y)).untarget);
}
function payer(S, p) {
  const cb = S.cb;
  if (cb.stage === 'shot') return p === S.active ? find(S, cb.kicker)?.x : S.players[p].gk;
  return find(S, p === S.active ? cb.main : cb.dmain)?.x;
}
function doTech(S, p, uid, pick) {
  const why = canTech(S, p, uid); if (why) return why;
  const P = S.players[p], i = P.hand.findIndex(h => h.uid === uid), x = P.hand[i], c = card(S, x), fx = parseTech(c), cb = S.cb, side = sideOf(S, p);
  P.hand.splice(i, 1); P.discard.push(x);
  let v = (fx.alt && behind(S, p)) ? fx.alt : fx.v, why2 = c.name;
  const pk0 = Array.isArray(pick) ? pick : [pick];
  if (fx.shotAlt && cb.stage === 'shot' && p !== S.active) {
    const cs = muroCands(S, p, fx), y = cs.find(z => pk0.includes(z.uid)) || cs.sort((a, b) => b.pb - a.pb)[0];
    v = fx.shotAlt.v; y.pb -= fx.shotAlt.pay; why2 += ` (${card(S, y).name} paga ${fx.shotAlt.pay} PF)`;
    log(S, `${card(S, y).name} paga ${fx.shotAlt.pay} PF (fica com ${Math.max(0, y.pb)} PB).`);
    if (y.pb <= 0) { log(S, `${card(S, y).name} fica atordoado e vai ao descarte. [Atordoado]`, 'ko'); toDiscard(S, y.uid); }
  }
  if (fx.perDef) { const n = P.line.filter(y => y && pos(card(S, y)).def).length; v = v * n; why2 += ` (${n} defensor(es))`; }
  if (fx.perWord) { const n = P.line.filter(y => y && matchWord(card(S, y), fx.perWord)).length; v = v * n; why2 += ` (× ${n})`; }
  const pk = Array.isArray(pick) ? pick : [pick];
  if (fx.sacAny) {
    const cands = P.line.filter(y => y && y.uid !== cb.kicker && matchWord(card(S, y), fx.sacAny));
    const y = cands.find(z => pk.includes(z.uid)) || cands.sort((a, b) => b.pb - a.pb)[0];
    v += y.pb; why2 += ` (descarta ${card(S, y).name}: +${y.pb})`; toDiscard(S, y.uid);
  }
  if (fx.exhaust) {
    const ts = exhaustTargets(S, p, fx), y = ts.find(z => pk.includes(z.uid)) || ts.sort((a, b) => b.pb - a.pb)[0];
    if (y) { (cb.exh = cb.exh || []).push(y.uid); log(S, `${P.name} esgota ${card(S, y).name}: os PB dele contam como 0 nesta fase.`, 'ko'); }
  }
  if (fx.benchAny) {
    const cands = benchAnyCands(S, p, fx), y = cands.find(z => pk.includes(z.uid)) || cands.sort((a, b) => b.pb - a.pb)[0];
    const add = exhausted(S, y) ? 0 : y.pb; v += add; why2 += ` (${card(S, y).name} vai ao banco: +${add})`; toBench(S, y.uid, c.name);
  }
  if (fx.pull) {
    const ts = pullTargets(S, p, fx), inCb = u => cb.att.includes(u) || cb.def.includes(u);
    const y = ts.find(z => pk.includes(z.uid)) || ts.sort((a, b) => (inCb(b.uid) - inCb(a.uid)) || (b.pb - a.pb))[0];
    toBench(S, y.uid, c.name);
  }
  const when = fx.turnLong ? 'neste turno' : 'nesta fase';
  if (fx.discardHand) {
    const cs = P.hand.filter(h => costOk(S, h, fx.discardHand)), y = cs.find(z => pk.includes(z.uid)) || cs.sort((a, b) => (+card(S, b).power || 0) - (+card(S, a).power || 0))[0];
    const add = +card(S, y).power || 0; discardFromHand(S, p, y, `${P.name} descarta ${card(S, y).name}.`); v += add; why2 += ` (+${add} de ${card(S, y).name})`;
  }
  if (fx.perPart) { const n = dueling(S, p).filter(y => matchWord(card(S, y), fx.perPart)).length; v = v * n; why2 += ` (× ${n})`; }
  if (fx.joinAny) { const cs = joinAnyCands(S, p, fx), y = cs.find(z => pk.includes(z.uid)) || cs.sort((a, b) => b.pb - a.pb)[0]; joinCombat(S, p, y, c.name); }
  if (fx.joinDef) { const cs = joinDefCands(S, p), y = cs.find(z => pk.includes(z.uid)) || cs.sort((a, b) => b.pb - a.pb)[0]; joinCombat(S, p, y, c.name); }
  if (fx.benchJoin) { const cs = benchJoinCands(S, p, fx), y = cs.find(z => pk.includes(z.uid)) || cs.sort((a, b) => b.pb - a.pb)[0]; enterLine(S, p, y, c.name); joinCombat(S, p, y, c.name); }
  if (fx.abLock) { if (fx.turnLong) S.tlock.ab[opp(p)] = true; else (cb.abLock = cb.abLock || {})[opp(p)] = true; log(S, `Os jogadores de ${S.players[opp(p)].name} não podem usar habilidades com custo ${when}.`, 'ko'); }
  if (fx.lockOpp) { if (fx.turnLong && fx.lockOpp === 'tech') S.tlock.tech[opp(p)] = true; else (cb.lock = cb.lock || {})[opp(p)] = fx.lockOpp; log(S, `${S.players[opp(p)].name} não pode mais jogar ${fx.lockOpp === 'tech' ? 'Técnicas' : 'cartas'} ${when}.`, 'ko'); }
  if (cb.stage === 'combat') { cb.played = cb.played || [0, 0]; cb.played[p]++; }
  if (fx.gkLock) { cb.gkLock = opp(p); log(S, `O goleiro de ${S.players[opp(p)].name} não pode usar habilidades com custo nesta fase.`, 'ko'); }
  if (fx.oncePerTurn) { S.turnUsed = S.turnUsed || {}; (S.turnUsed[p] = S.turnUsed[p] || []).push(c.name); }
  if (fx.sumNames) {
    const k = find(S, cb.kicker)?.x;
    const extra = P.line.filter(y => y && y !== k && fx.sumNames.includes(norm(card(S, y).name))).reduce((s, y) => s + y.pb, 0);
    v += extra; if (extra) why2 += ` (+${extra} dos companheiros)`;
  }
  if (fx.sacDef) {
    const cands = P.line.filter(y => y && pos(card(S, y)).def && (!fx.colors.length || fx.colors.includes(card(S, y).element)) && !cb.att.includes(y.uid));
    const y = cands.find(z => pk.includes(z.uid)) || cands.sort((a, b) => b.pb - a.pb)[0];
    v += y.pb; why2 += ` (descarta ${card(S, y).name}: +${y.pb})`; toDiscard(S, y.uid);
  }
  if (fx.pbOf) { const ys = P.line.filter(y => y && fx.pbOf.includes(norm(card(S, y).name))), add = ys.reduce((q, y) => q + (exhausted(S, y) ? 0 : y.pb), 0); v += add; why2 += ` (+${add} de ${ys.map(y => card(S, y).name).join(' e ')})`; }
  if (fx.overlay) { const on = overlayNote(S, p, fx); if (on) { on.covered = true; on.v = 0; const pp = payer(S, p); if (pp && on.pf) pp.debt = Math.max(0, pp.debt - on.pf); on.why += ` (substituída por ${c.name})`; log(S, `${c.name} é jogada sobre ${card(S, { id: on.techId }).name || ''}: o efeito e o custo anteriores são substituídos.`, 'tech'); } }
  if (fx.goldExtra) { P.goldExtra = (P.goldExtra || 0) + fx.goldExtra; log(S, `${P.name} vai revelar ${fx.goldExtra} carta(s) a mais na próxima Chance de Ouro.`, 'tech'); }
  cb.notes.push({ side, v, why: why2, tech: true, by: p, techName: norm(c.name), techId: c.id, pf: fx.pf });
  const pay = payer(S, p); if (pay) pay.debt += fx.pf;
  if (fx.febre && (!fx.febreIfBehind || behind(S, p))) cb.febre = true;
  log(S, `${P.name} usa a Técnica ${c.name}: +${v} PB (custo ${fx.pf} PF${pay ? ' de ' + card(S, pay).name : ''}).`, 'tech');
  if (fx.oppDiscard) forceDiscard(S, opp(p), fx.oppDiscard, c.name, fx.oppDiscardRandom);
  if (fx.draw) { for (let i = 0; i < fx.draw; i++) draw(S, P); log(S, `${P.name} compra ${fx.draw} carta(s) (${c.name}).`); }
  if (fx.mill) { millOnce(S, p, fx.mill.v, c.name); if (fx.mill.more && P.deck.length) (S.pending = S.pending || []).push({ p, kind: 'repeat', left: fx.mill.more, v: fx.mill.v, why: c.name }); }
  if (fx.selfDiscard) forceDiscard(S, p, fx.selfDiscard, c.name);
  cb.passes = 0; cb.prio = opp(p);
  return '';
}
function millOnce(S, p, v, why) {
  const P = S.players[p], t = P.deck.shift(); if (!t) { log(S, `${why}: baralho vazio.`); return; }
  P.discard.push(t); const tc = card(S, t), hit = tc.kind === 'jogador';
  log(S, `${why}: ${P.name} descarta do topo ${tc.name} (${KIND_PT[tc.kind]})${hit ? ` → +${v} PB` : ' → nada'}.`, hit ? 'tech' : '');
  if (hit) S.cb.notes.push({ side: sideOf(S, p), v, why: `${why} (${tc.name})` });
}
function pendingRepeat(S, yes) {
  const pd = S.pending && S.pending[0]; if (!pd || pd.kind !== 'repeat') return 'Nada a repetir.';
  if (!yes) { S.pending.shift(); log(S, `${S.players[pd.p].name} para o ${pd.why}.`); return ''; }
  millOnce(S, pd.p, pd.v, pd.why); pd.left--;
  if (pd.left <= 0 || !S.players[pd.p].deck.length) S.pending.shift();
  return '';
}
function abilities(S, p) {
  // habilidades ativadas disponíveis agora para o jogador p
  const cb = S.cb, out = []; if (!cb) return out;
  const blockPh = S.phase === 'block'; if (blockPh ? p === S.active : cb.prio !== p) return out;
  const costLocked = (cb.abLock && cb.abLock[p]) || (S.tlock && S.tlock.ab[p]);
  const P = S.players[p], atk = p === S.active;
  const consider = [...P.line.filter(Boolean)]; if (P.gk) consider.push(P.gk);
  for (const x of consider) {
    const c = card(S, x); if (c.kind !== 'jogador' && c.kind !== 'goleiro') continue;
    parsePlayer(c).act.forEach((a, idx) => {
      let ok = false;
      if (a.phase === 'prep') return;
      if (costLocked && a.cost.t !== 'none') return;
      if (a.effect === 'gkJoin') ok = c.kind === 'goleiro' && x === P.gk && cb.stage === 'combat' && !atk && !cb.gkPre && !cb.def.includes(x.uid) && cb.gkLock !== p;
      else if (a.effect === 'gkAtk') ok = !blockPh && c.kind === 'goleiro' && x === P.gk && cb.stage === 'combat' && atk && !cb.att.includes(x.uid);
      else if (a.effect === 'joinAdj') ok = !blockPh && cb.stage === 'combat' && atk && cb.att.includes(x.uid) && joinAdjCands(S, p, x.uid).length > 0;
      else if (blockPh) ok = false;
      else if (a.target === 'gk') ok = cb.stage === 'shot' && !atk;
      else if (c.kind === 'goleiro') ok = cb.stage === 'shot' && !atk && x === P.gk && cb.gkLock !== p;
      else if (a.effect === 'join') ok = cb.stage === 'combat' && (atk || a.both) && !cb.att.includes(x.uid) && !cb.def.includes(x.uid) && !x.tapped && (a.both || pos(c).atk);
      else if (a.phase === 'shot') ok = cb.stage === 'shot' && atk && cb.kicker === x.uid;
      else ok = cb.stage === 'combat' && (cb.att.includes(x.uid) || cb.def.includes(x.uid));
      if (!ok) return;
      if (a.once && x.usedOnce[idx]) return;
      const cs = a.cost; let can = true;
      if (cs.t === 'discard') can = P.hand.filter(h => costOk(S, h, cs)).length >= cs.n;
      if (cs.t === 'under') can = P.hand.length > 0 && x.under.length < cs.max;
      if (cs.t === 'spirit') can = P.spirit >= cs.n;
      if (cs.t === 'pb') can = x.pb > cs.n;
      if (cs.t === 'none') can = true;
      if (can) out.push({ uid: x.uid, idx, a, name: c.name });
    });
  }
  return out;
}
const atkSide = (S, p) => p === S.active;
/* habilidades da Fase de Preparação (linha: <Fase de Preparo>; banco: [Banco]) */
function prepAbilities(S, p) {
  const out = []; if (S.phase !== 'prep' || S.active !== p) return out;
  const P = S.players[p];
  for (const x of P.line) if (x && card(S, x).kind === 'jogador') parsePlayer(card(S, x)).act.forEach((a, idx) => {
    if (a.phase !== 'prep') return; const cs = a.cost;
    if (cs.t === 'discard' && P.hand.filter(h => costOk(S, h, cs)).length < cs.n) return;
    out.push({ uid: x.uid, idx, a, name: card(S, x).name, kind: 'act' });
  });
  const blocked = S.players[opp(p)].line.some(y => y && parsePlayer(card(S, y)).benchLock);
  for (const x of P.bench) if (x && !x.tapped && card(S, x).kind === 'jogador') {
    const w = parsePlayer(card(S, x)).prepBench; if (!w || blocked || freeIn(S, P.line) < 1) continue;
    if (prepBenchCands(S, p, x.uid).length) out.push({ uid: x.uid, idx: -1, a: { name: card(S, x).name, cost: { t: 'tap' }, w }, name: card(S, x).name, kind: 'bench' });
  }
  return out;
}
function prepBenchCands(S, p, uid) { const x = find(S, uid).x, w = parsePlayer(card(S, x)).prepBench; return S.players[p].bench.filter(y => y && card(S, y).kind === 'jogador' && matchWord(card(S, y), w) && slotsOf(S, y) <= freeIn(S, S.players[p].line)); }
function doPrepAbility(S, p, uid, idx, picks = []) {
  const av = prepAbilities(S, p).find(o => o.uid === uid && o.idx === idx); if (!av) return 'Habilidade indisponível agora.';
  const P = S.players[p], x = find(S, uid).x;
  if (av.kind === 'bench') {
    const cs = prepBenchCands(S, p, uid), y = cs.find(z => picks.includes(z.uid)) || cs.sort((a, b) => (+card(S, b).cost || 0) - (+card(S, a).cost || 0))[0];
    x.tapped = true; log(S, `${P.name} deita ${av.name} no banco.`, 'tech'); enterLine(S, p, y, av.name); if (y === x) x.tapped = true; return '';
  }
  const a = av.a, elig = P.hand.filter(h => costOk(S, h, a.cost));
  const h = elig.find(z => picks.includes(z.uid)) || elig.sort((m, n) => cardValue(S, m) - cardValue(S, n))[0];
  discardFromHand(S, p, h, `${P.name} descarta ${card(S, h).name}.`);
  const k = parsePlayer(card(S, x)).act.slice(0, idx).filter(q => q.phase === 'prep').length, body = (blocks(card(S, x).abilities).filter(b => b.phase === 'prep')[k] || {}).body || '';
  if (/durante este turno/.test(norm(clean(body)))) { x.tb = (x.tb || 0) + a.v; log(S, `${av.name}: +${a.v} PB neste turno (total +${x.tb}).`, 'tech'); }
  else { x.pb += a.v; log(S, `${av.name}: +${a.v} PB (fica com ${x.pb}).`, 'tech'); }
  return '';
}
function costOk(S, h, cs) {
  const c = card(S, h);
  return (!cs.el || hasEl(c, cs.el)) && (!cs.kind || c.kind === cs.kind || (cs.kind === 'jogador' && c.kind === 'goleiro'));
}
function costText(a) {
  const c = a.cost; return c.t === 'discard' ? `descarte ${c.n} ${c.kind === 'tecnica' ? 'Técnica' : c.kind === 'jogador' ? 'Jogador' : 'carta'}${c.el ? ' ' + c.el : ''}` : c.t === 'under' ? 'coloque 1 carta da mão embaixo dele' : c.t === 'self' ? 'mande este jogador ao descarte' : c.t === 'pb' ? `reduza ${c.n} PB deste jogador` : c.t === 'none' ? 'sem custo' : `pague ${c.n} Espírito`;
}
function doAbility(S, p, uid, idx, picks = []) {
  const av = abilities(S, p).find(o => o.uid === uid && o.idx === idx); if (!av) return 'Habilidade indisponível agora.';
  const P = S.players[p], x = find(S, uid).x, a = av.a, cb = S.cb;
  const elig = P.hand.filter(h => costOk(S, h, a.cost));
  const chosen = () => { const sel = picks.map(u => elig.find(h => h.uid === u)).filter(Boolean); while (sel.length < (a.cost.n || 1)) { const nx = elig.filter(h => !sel.includes(h)).sort((m, n) => cardValue(S, m) - cardValue(S, n))[0]; sel.push(nx); } return sel; };
  let discarded = [];
  if (a.cost.t === 'discard') for (const h of (discarded = chosen())) discardFromHand(S, p, h, `${P.name} descarta ${card(S, h).name}.`);
  if (a.cost.t === 'under') { const h = chosen()[0]; P.hand.splice(P.hand.indexOf(h), 1); x.under.push(h); }
  if (a.cost.t === 'spirit') P.spirit -= a.cost.n;
  if (a.cost.t === 'self') toDiscard(S, x.uid);
  if (a.once) x.usedOnce[idx] = true;
  if (a.cost.t === 'pb') x.pb -= a.cost.n;
  if (a.effect === 'join') {
    x.tapped = true; x.part = true; (atkSide(S, p) ? cb.att : cb.def).push(x.uid);
    log(S, `${P.name} ativa ${av.name} (${costText(a)}): ele entra no ${atkSide(S, p) ? 'ataque' : 'bloqueio'}! (PB ${x.pb})`, 'tech');
    cb.passes = 0; cb.prio = opp(p); return '';
  }
  if (a.effect === 'gkAtk') {
    cb.att.push(x.uid); x.part = true; x.gkAtk = true;
    log(S, `${P.name} ativa ${av.name} [${a.name}] (${costText(a)}): o goleiro entra no ataque! (+${x.pb} PB)`, 'tech');
    cb.passes = 0; cb.prio = opp(p); return '';
  }
  if (a.effect === 'joinAdj') {
    const cs = joinAdjCands(S, p, x.uid), y = cs.find(z => picks.includes(z.uid)) || cs.sort((m, n) => n.pb - m.pb)[0];
    log(S, `${P.name} ativa ${av.name} [${a.name}] (${costText(a)}).`, 'tech'); joinCombat(S, p, y, av.name);
    cb.passes = 0; cb.prio = opp(p); return '';
  }
  if (a.effect === 'gkJoin' && S.phase === 'block') {
    cb.gkPre = true;
    log(S, `${P.name} ativa ${av.name} [${a.name}] (${costText(a)}): o goleiro vai participar do bloqueio.`, 'tech');
    return '';
  }
  if (a.effect === 'gkJoin') {
    cb.def.push(x.uid); x.gkCombat = true;
    log(S, `${P.name} ativa ${av.name} [${a.name}] (${costText(a)}): o goleiro entra na defesa! (+${x.pb} PB)`, 'tech');
    cb.passes = 0; cb.prio = opp(p); return '';
  }
  if (a.effect === 'twist') {
    log(S, `${P.name} ativa ${av.name} [${a.name}] (${costText(a)}).`, 'tech');
    const t = P.deck.shift();
    if (!t) log(S, 'O baralho está vazio: nada é revelado.');
    else {
      P.deck.push(t); const tc = card(S, t);
      log(S, `${P.name} revela ${tc.name} (${KIND_PT[tc.kind]}) e coloca no fundo do baralho.`);
      if (tc.kind === 'tecnica') { log(S, `É uma Técnica! A fase de chute é finalizada sem gol.`, 'def'); S.players[p].gk && (S.players[p].gk.part = true); endTurn(S); return ''; }
    }
    cb.passes = 0; cb.prio = opp(p); return '';
  }
  let v = (a.alt && behind(S, p)) ? a.alt : a.v, extra = '';
  if (a.fromDiscard) { v = discarded.reduce((q, h) => q + (+card(S, h).power || 0), 0); extra = ` (PB de ${discarded.map(h => card(S, h).name).join(', ')})`; }
  if (a.perColor) { const n = participants(S, p).filter(y => matchWord(card(S, y), a.perColor)).length; v = v * n; extra = ` (× ${n})`; }
  if (a.perLine) { const n = P.line.filter(y => y && y !== x && matchWord(card(S, y), a.perLine)).length; v = v * n; extra = ` (× ${n})`; }
  cb.notes.push({ side: sideOf(S, p), v, why: `${av.name} [${a.name}]${extra}` });
  log(S, `${P.name} ativa ${av.name} [${a.name}] (${costText(a)}): +${v} PB.`, 'tech');
  cb.passes = 0; cb.prio = opp(p);
  return '';
}
function manualMod(S, p, side, v) {
  if (!S.cb) return; S.cb.notes.push({ side, v, why: 'Ajuste manual', manual: true });
  log(S, `${S.players[p].name} ajusta manualmente o ${side === 0 ? 'ataque' : 'defesa'}: ${v > 0 ? '+' : ''}${v} PB.`, 'sys');
}
function pass(S, p) {
  const cb = S.cb; if (!cb || cb.prio !== p) return;
  cb.passes++; cb.prio = opp(p);
  if (cb.passes >= 2) resolve(S);
}
function onAttackSuccess(S) {
  for (const u of S.cb.att) { const l = find(S, u); if (!l) continue; const n = parsePlayer(card(S, l.x)).onSuccess; if (n) forceDiscard(S, opp(S.active), n, card(S, l.x).name, true); }
  for (const u of S.cb.att) {
    const l = find(S, u); if (!l) continue; const w = parsePlayer(card(S, l.x)).tutor; if (!w) continue;
    const P = S.players[S.active];
    if (!tutorOptions(S, S.active, w).length) { log(S, `${card(S, l.x).name}: nenhuma Técnica válida no baralho.`); continue; }
    (S.pending = S.pending || []).push({ p: S.active, kind: 'tutor', w, n: 1, why: card(S, l.x).name });
    log(S, `${card(S, l.x).name}: ${P.name} escolhe 1 Técnica ${w} do baralho.`, 'tech');
  }
  for (const u of S.cb.def) {
    const l = find(S, u); if (!l) continue; const n = parsePlayer(card(S, l.x)).defFailDraw; if (!n) continue;
    const D = S.players[l.p]; for (let i = 0; i < n; i++) draw(S, D);
    log(S, `${card(S, l.x).name}: ${D.name} compra ${n} carta(s).`, 'tech');
  }
}
function chanceDeOuro(S) {
  const cb = S.cb; let T = totals(S), round = 0;
  while (T.att.total === T.def.total && round < 50) {
    const sides = [S.active, opp(S.active)];
    if (sides.every(p => !S.players[p].deck.length)) break;
    round++;
    log(S, `✦ Chance de Ouro${round > 1 ? ' (' + round + 'ª)' : ''}! Empate em ${T.att.total} PB: os dois revelam o topo do baralho.`, 'goal');
    sides.forEach((p, side) => {
      const P = S.players[p], n = 1 + (P.goldExtra || 0); P.goldExtra = 0;
      if (n > 1) log(S, `${P.name} revela ${n} cartas nesta Chance de Ouro.`);
      for (let k = 0; k < n; k++) {
        const x = P.deck.shift();
        if (!x) { log(S, `${P.name} não tem cartas no baralho: +0 PB.`); return; }
        const c = card(S, x), v = c.kind === 'goleiro' || c.kind === 'treinador' ? 0 : c.kind === 'tecnica' ? (+c.cost || 0) : (+c.cost || 0) * 100;
        P.discard.push(x);
        cb.notes.push({ side, v, why: `Chance de Ouro: ${c.name}` });
        log(S, `${P.name} revela ${c.name} (${KIND_PT[c.kind] || c.kind}${c.kind === 'goleiro' || c.kind === 'treinador' ? ', sem custo' : ', custo ' + c.cost}): +${v} PB.`);
      }
    });
    T = totals(S);
  }
  return T;
}
const KIND_PT = { jogador: 'Jogador', goleiro: 'Goleiro', tecnica: 'Técnica', tatica: 'Tática', treinador: 'Treinador' };
function resolve(S) {
  const cb = S.cb, T = chanceDeOuro(S);
  if (cb.stage === 'combat') {
    log(S, `Combate: ataque ${T.att.total} × bloqueio ${T.def.total}. ${T.attWins ? 'O ataque fura a defesa!' : (T.att.total === T.def.total ? 'Empate sem cartas para a Chance de Ouro: a defesa segura.' : 'A defesa segura!')}`, T.attWins ? 'atk' : 'def');
    if (T.attWins) { onAttackSuccess(S); toKick(S); } else endTurn(S);
  } else {
    const k = find(S, cb.kicker), A = S.players[S.active], D = S.players[opp(S.active)];
    D.gk && (D.gk.part = true);
    if (T.attWins) {
      A.goals++; cb.goal = true;
      log(S, `⚽ GOL de ${k ? card(S, k.x).name : A.name}! Chute ${T.att.total} × Goleiro ${T.def.total}. Placar ${S.players[0].goals} × ${S.players[1].goals}.`, 'goal');
      S.events.push({ t: 'goal', p: S.active });
      if (cb.febre && !S.febreUsed) { // só uma fase de chute extra por turno
        S.febreUsed = true; log(S, 'Febre Goleadora! Fase de chute extra.', 'goal'); return toKick(S, true); }
    } else log(S, `${D.gk ? card(S, D.gk).name : 'O goleiro'} defende! Chute ${T.att.total} × Goleiro ${T.def.total}.`, 'def');
    endTurn(S);
  }
}

/* ---------- Fase de Chute ---------- */
function canKickLoc(S, l) { return !!l && ((l.zone === 'line' && pos(card(S, l.x)).atk) || (l.zone === 'gk' && l.p === S.active && l.x.gkAtk)); }
function kickCands(S) { return S.cb ? S.cb.att.filter(u => canKickLoc(S, find(S, u))) : []; }
function toKick(S, extra) {
  const cb = S.cb;
  const cands = kickCands(S);
  if (!cands.length) { log(S, 'Ninguém para chutar (só Atacantes e Meio-campos chutam).'); return endTurn(S); }
  cb.stage = 'kick'; cb.notes = []; cb.extra = !!extra; cb.febre = false;
  cb.exh = []; cb.lock = {}; cb.abLock = {}; cb.played = [0, 0];
  S.phase = 'kick';
  return '';
}
function kick(S, uid) {
  const cb = S.cb; if (S.phase !== 'kick' || !cb.att.includes(uid) || !find(S, uid)) return 'Escolha um jogador que participou do ataque.';
  if (!canKickLoc(S, find(S, uid))) return 'Só Atacantes e Meio-campos chutam (Defensores só com efeito de carta).';
  cb.kicker = uid; cb.stage = 'shot'; cb.prio = S.active; cb.passes = 0;
  if (parsePlayer(card(S, find(S, uid).x)).febre) cb.febre = true;
  S.phase = 'shot';
  log(S, `${card(S, find(S, uid).x).name} chuta contra ${S.players[opp(S.active)].gk ? card(S, S.players[opp(S.active)].gk).name : 'o gol'}!`, 'atk');
  if (!S.players[opp(S.active)].gk) { S.cb.notes.push({ side: 0, v: 1, why: 'Gol vazio' }); }
  return '';
}

/* ---------- Fase Final ---------- */
function endTurn(S) {
  const cb = S.cb;
  for (const P of S.players) for (const x of P.line) if (x && x.part) {
    const c = card(S, x), loss = (+c.support || 0) + x.debt; x.pb -= loss;
    if (x.debt) log(S, `${c.name} perde ${loss} PB (PF ${c.support} + técnicas ${x.debt}).`);
    else log(S, `${c.name} perde ${loss} PB de desgaste.`);
    x.part = false; x.debt = 0;
    if (x.pb <= 0) { log(S, `${c.name} fica atordoado e vai ao descarte. [Atordoado]`, 'ko'); toDiscard(S, x.uid); }
  }
  const D = S.players[opp(S.active)], g = D.gk;
  const nDef = g && cb && (g.gkCombat || cb.stage === 'shot') ? 1 : 0; // cansaço uma vez por turno, mesmo defendendo no combate e no chute
  if (g && cb && cb.stage === 'shot' && cb.goal) { g.pb = +card(S, g).power; log(S, `${card(S, g).name} sofreu gol: PB voltam a ${g.pb}.`); }
  else if (nDef) { const c = card(S, g), loss = (+c.support || 0) + g.debt; g.pb = Math.max(0, g.pb - loss); log(S, `${c.name} perde ${loss} PB pela defesa (fica com ${g.pb}).`); }
  const ag = S.players[S.active].gk; // goleiro que entrou no ataque (ex.: Mamoru Endo): desgaste como um jogador deitado
  if (ag && ag.gkAtk) { const c = card(S, ag), loss = (+c.support || 0) + ag.debt; ag.pb = Math.max(0, ag.pb - loss); log(S, `${c.name} perde ${loss} PB por ter atacado (fica com ${ag.pb}).`); }
  for (const P of S.players) if (P.gk) { P.gk.debt = 0; P.gk.part = false; P.gk.gkCombat = false; P.gk.gkAtk = false; }
  for (const P of S.players) for (const x of [...P.line, ...P.bench]) if (x) { x.usedOnce = {}; x.tb = 0; }
  if (P_gk(S)) P_gk(S).usedOnce = {};
  S.cb = null;
  const A = S.players[S.active];
  if (A.hand.length > R.HAND_LIMIT) { S.phase = 'discard'; return ''; }
  startTurn(S); return '';
}
function concede(S, p) {
  if (S.phase === 'over') return '';
  S.pending = []; S.cb = null;
  log(S, `🏳 ${S.players[p].name} desiste da partida.`, 'ko');
  finish(S, opp(p)); S.conceded = p; return '';
}
function P_gk(S) { return S.players[S.active].gk; }
function discardHand(S, uids) {
  const A = S.players[S.active];
  for (const u of uids) { const i = A.hand.findIndex(q => q.uid === u); if (i >= 0) A.discard.push(A.hand.splice(i, 1)[0]); }
  if (A.hand.length > R.HAND_LIMIT) return `Ainda precisa descartar ${A.hand.length - R.HAND_LIMIT}.`;
  log(S, `${A.name} descarta até ficar com ${A.hand.length} cartas.`);
  startTurn(S); return '';
}

/* quem decide agora */
function controller(S) {
  if (S.pending && S.pending.length && S.phase !== 'over') return S.pending[0].p;
  switch (S.phase) {
    case 'prep': case 'attack': case 'kick': case 'discard': return S.active;
    case 'block': return opp(S.active);
    case 'combat': case 'shot': return S.cb.prio;
    default: return -1;
  }
}

/* ---------- ações manuais (estilo Dueling Book) ---------- */
function manual(S, p, op, uid, arg) {
  const loc = find(S, uid); if (!loc) return 'Carta não encontrada.';
  const P = S.players[loc.p], c = card(S, loc.x), x = loc.x;
  const say = m => log(S, `[manual] ${S.players[p].name}: ${m}`, 'sys');
  switch (op) {
    case 'pb': x.pb = Math.max(0, x.pb + arg); say(`${c.name} ${arg > 0 ? '+' : ''}${arg} PB (agora ${x.pb}).`); break;
    case 'tap': x.tapped = !x.tapped; say(`${c.name} ${x.tapped ? 'deitado' : 'levantado'}.`); break;
    case 'discard': if (loc.zone === 'hand') { say(`${c.name} vai ao descarte.`); discardFromHand(S, loc.p, x); } else { toDiscard(S, uid); say(`${c.name} vai ao descarte.`); } break;
    case 'hand': remove(S, loc); x.tapped = false; P.hand.push(x); say(`${c.name} volta para a mão.`); break;
    case 'top': remove(S, loc); P.deck.unshift(x); say(`${c.name} vai para o topo do deck.`); break;
    case 'bench': { const s = openIdx(S, P.bench, x); if (s < 0) return 'Banco cheio.'; remove(S, loc); x.tapped = false; P.bench[s] = x; say(`${c.name} vai para o banco.`); break; }
    case 'line': { const lk = lockedIdx(S, P.line), ok = i => !P.line[i] && !lk.includes(i), s = freeIn(S, P.line) < slotsOf(S, x) ? null : arg != null && ok(arg) ? arg : [2, 1, 3, 0, 4].find(ok); if (s == null) return 'Linha cheia.'; remove(S, loc); P.line[s] = x; say(`${c.name} vai para a linha (sem custo).`); break; }
    case 'gk': { if (c.kind !== 'goleiro') return 'Não é Goleiro.'; remove(S, loc); if (P.gk) { const old = P.gk; old.pb = +card(S, old).power; P.discard.push(old); } x.pb = +c.power; P.gk = x; say(`${c.name} assume o gol.`); break; }
    case 'swap': { if (loc.zone !== 'line') return ''; const j = arg; const t = P.line[j]; P.line[j] = x; P.line[loc.i] = t; say(`${c.name} troca de lugar na linha.`); break; }
    default: return 'Ação desconhecida.';
  }
  return '';
}
function shuffleDeck(S, p) { shuffle(S.players[p].deck, S._r); log(S, `${S.players[p].name} embaralha o deck.`, 'sys'); }
function drawManual(S, p) { const x = draw(S, S.players[p]); log(S, `[manual] ${S.players[p].name} compra 1 carta.`, 'sys'); return x; }
function spiritManual(S, p, v) { const P = S.players[p]; P.spirit = Math.max(0, Math.min(R.SPIRIT_CAP, P.spirit + v)); log(S, `[manual] ${P.name}: Espírito ${v > 0 ? '+' : ''}${v} (agora ${P.spirit}).`, 'sys'); }

/* ---------- IA ---------- */
function cardValue(S, x) { const c = card(S, x); if (c.kind === 'tecnica') return 500 + (parseTech(c).v || 0); if (c.kind === 'goleiro') return 50; return (+c.power || 0) + (+c.cost || 0) * 10; }
function aiStep(S) {
  const p = controller(S); if (p < 0) return false;
  const P = S.players[p];
  if (S.pending && S.pending.length && S.pending[0].kind === 'repeat') { pendingRepeat(S, true); return true; }
  if (S.pending && S.pending.length && S.pending[0].kind === 'buff') {
    const pd = S.pending[0], o = buffOptions(S, pd), inCb = S.cb ? participants(S, p) : [];
    const t = o.find(y => S.cb && y.uid === S.cb.kicker && p === S.active) || o.filter(y => inCb.includes(y)).sort((a, b) => b.pb - a.pb)[0] || o.sort((a, b) => b.pb - a.pb)[0];
    if (!t || pendingBuff(S, t.uid)) S.pending.shift(); return true;
  }
  if (S.pending && S.pending.length && S.pending[0].kind === 'tutor') {
    const o = tutorOptions(S, p, S.pending[0].f || S.pending[0].w).sort((a, b) => tutorValue(S, b) - tutorValue(S, a))[0];
    if (!o || pendingTutor(S, o.uid)) S.pending.shift(); return true;
  }
  if (S.pending && S.pending.length && S.pending[0].kind === 'bench') {
    const cb = S.cb, inCb = u => cb && (cb.att.includes(u) || cb.def.includes(u));
    const L = P.line.filter(Boolean).sort((a, b) => (inCb(a.uid) - inCb(b.uid)) || (a.pb - b.pb));
    if (!L.length || pendingBench(S, L[0].uid)) S.pending.shift();
    return true;
  }
  if (S.pending && S.pending.length) {
    const n = S.pending[0].n, fl = S.pending[0].filter;
    pendingDiscard(S, [...P.hand].filter(h => !fl || costOk(S, h, fl)).sort((a, b) => cardValue(S, a) - cardValue(S, b)).slice(0, n).map(x => x.uid)); return true;
  }
  if (S.phase === 'prep') {
    // 1) baixar ao banco: jogadores baratos (economia) e treinadores
    const hp = P.hand.filter(h => ['jogador', 'treinador'].includes(card(S, h).kind));
    const lineFree = freeIn(S, P.line);
    for (const h of hp.sort((a, b) => (+card(S, a).cost || 0) - (+card(S, b).cost || 0))) {
      const c = card(S, h);
      const benchN = R.BENCH - freeIn(S, P.bench);
      const wantBench = c.kind === 'treinador' || (+c.cost <= 2 && benchN < 3) || (+c.cost > P.spirit + benchN && benchN < 4) || (lineFree === 0 && benchN < 5);
      if (wantBench && !canBench(S, p, h.uid)) { doBench(S, p, h.uid); return true; }
    }
    // 2) escalar: melhor PB que cabe no Espírito
    const hasAtk = P.line.some(x => x && pos(card(S, x)).atk), hasBlk = P.line.some(x => x && pos(card(S, x)).blk);
    const cands = [...P.hand, ...P.bench.filter(Boolean)].filter(x => !canDeploy(S, p, x.uid));
    if (cands.length && freeIn(S, P.line) > 0) {
      const score = x => { const c = card(S, x), f = pos(c); let s = x.pb; if (!hasAtk && f.atk) s += 400; if (!hasBlk && f.blk) s += 300; if (P.bench.includes(x)) s -= 60; return s; };
      cands.sort((a, b) => score(b) - score(a));
      const x = cands[0], f = pos(card(S, x));
      // atacantes no centro, defensores ao lado
      const order = f.atk && !f.blk ? [2, 1, 3, 0, 4] : f.blk && !f.atk ? [1, 3, 0, 4, 2] : [2, 1, 3, 0, 4];
      doDeploy(S, p, x.uid, order.find(i => !P.line[i] && !lockedIdx(S, P.line).includes(i)));
      return true;
    }
    for (const pa of prepAbilities(S, p)) if (pa.kind === 'bench') { doPrepAbility(S, p, pa.uid, pa.idx); return true; }
    for (const h of P.hand) {
      const c = card(S, h); if (c.kind !== 'tatica' || canTactic(S, p, h.uid)) continue;
      const tf = tacticFx(c);
      if (tf.tutor && !tf.discard && P.hand.length < R.HAND_LIMIT && tutorOptions(S, p, tf.tutor).length) { doTactic(S, p, h.uid); return true; }
      if (tf.discard && tf.tutor && P.hand.filter(q => costOk(S, q, tf.discard.filter)).length >= tf.discard.n + 1 && tutorOptions(S, p, tf.tutor).length) { doTactic(S, p, h.uid); return true; }
      if (/aumenta o custo de todos os jogadores no banco do seu adversario/.test(norm(c.abilities)) && S.players[opp(p)].bench.filter(b => b && card(S, b).kind === 'jogador' && (b.tax || 0) < 6).length >= 2) { doTactic(S, p, h.uid); return true; }
    }
    toAttack(S); return true;
  }
  if (S.phase === 'attack') {
    const L = P.line; let best = -1, bv = -1;
    L.forEach((x, i) => { if (x && !x.tapped && pos(card(S, x)).atk) { const v = x.pb + passiveBonus(S, x, 'shot', {}).reduce((s, b) => s + b.v, 0); if (v > bv) { bv = v; best = i; } } });
    if (best < 0) { skipAttack(S); return true; }
    const helpers = adjIdx(S, L, best).filter(i => L[i] && !L[i].tapped && (pos(card(S, L[i])).atk || parsePlayer(card(S, L[i])).extraAtk) && L[i].pb >= 300 && L[i].pb > (+card(S, L[i]).support || 0));
    declare(S, best, helpers); return true;
  }
  if (S.phase === 'block') {
    const L = P.line, atkT = totals(S).att.total; let best = -1, bt = -1, bh = [];
    L.forEach((x, i) => {
      if (!(x && !x.tapped && pos(card(S, x)).blk)) return;
      const hs = adjIdx(S, L, i).filter(j => L[j] && !L[j].tapped && pos(card(S, L[j])).blk);
      const t = x.pb + hs.reduce((s, j) => s + L[j].pb, 0);
      if (t > bt) { bt = t; best = i; bh = hs; }
    });
    if (best >= 0 && bt >= atkT * 0.6) {
      // usa só os ajudantes necessários
      const need = []; let t = L[best].pb; for (const j of bh.sort((a, b) => L[b].pb - L[a].pb)) { if (t > atkT) break; need.push(j); t += L[j].pb; }
      block(S, best, need);
    } else noBlock(S);
    return true;
  }
  if (S.phase === 'kick') {
    const cands = kickCands(S).map(u => find(S, u).x);
    cands.sort((a, b) => (b.pb + passiveBonus(S, b, 'shot', {}).reduce((s, q) => s + q.v, 0)) - (a.pb + passiveBonus(S, a, 'shot', {}).reduce((s, q) => s + q.v, 0)));
    kick(S, cands[0].uid); return true;
  }
  if (S.phase === 'combat' || S.phase === 'shot') {
    const T = totals(S), mine = sideOf(S, p), diff = mine === 0 ? T.def.total - T.att.total + 1 : T.att.total - T.def.total;
    if (diff > 0) {
      // estou perdendo: procura a jogada mais barata que vira
      const opts = [];
      for (const h of P.hand) if (card(S, h).kind === 'tecnica' && !canTech(S, p, h.uid)) {
        const fx = parseTech(card(S, h)); let v = (fx.alt && behind(S, p)) ? fx.alt : fx.v;
        if (fx.perDef) v *= P.line.filter(y => y && pos(card(S, y)).def).length;
        if (fx.sacDef) v += Math.max(0, ...P.line.filter(y => y && pos(card(S, y)).def && !S.cb.att.includes(y.uid)).map(y => y.pb));
        if (fx.perWord) v *= P.line.filter(y => y && matchWord(card(S, y), fx.perWord)).length;
        if (fx.sacAny) v += Math.max(0, ...P.line.filter(y => y && y.uid !== S.cb.kicker && matchWord(card(S, y), fx.sacAny)).map(y => y.pb));
        if (fx.exhaust) v += Math.max(0, ...exhaustTargets(S, p, fx).map(y => y.pb));
        if (fx.benchAny) v += Math.max(0, ...benchAnyCands(S, p, fx).map(y => y.pb));
        if (fx.discardHand) v += Math.max(0, ...P.hand.filter(q => q !== h && costOk(S, q, fx.discardHand)).map(q => +card(S, q).power || 0));
        if (fx.perPart) v *= dueling(S, p).filter(y => matchWord(card(S, y), fx.perPart)).length;
        if (fx.joinAny) v += Math.max(0, ...joinAnyCands(S, p, fx).map(y => y.pb));
        if (fx.joinDef) v += Math.max(0, ...joinDefCands(S, p).map(y => y.pb));
        if (fx.benchJoin && freeIn(S, P.line) >= 1) v += Math.max(0, ...benchJoinCands(S, p, fx).map(y => y.pb));
        if (fx.mill) v += fx.mill.v * (1 + fx.mill.more) / 2;
        if (fx.pull) v += Math.max(0, ...pullTargets(S, p, fx).filter(y => S.cb.att.includes(y.uid) || S.cb.def.includes(y.uid)).map(y => y.pb + (y.tb || 0)));
        if (fx.sumNames) { const k = find(S, S.cb.kicker); v += P.line.filter(y => y && (!k || y !== k.x) && fx.sumNames.includes(norm(card(S, y).name))).reduce((q, y) => q + y.pb, 0); }
        if (fx.pbOf) v += P.line.filter(y => y && fx.pbOf.includes(norm(card(S, y).name))).reduce((q, y) => q + y.pb, 0);
        if (fx.overlay) { const on = overlayNote(S, p, fx); v -= on ? on.v : 0; }
        if (v <= 0) continue;
        const pay = payer(S, p), risky = pay && pay !== P.gk && pay.pb - (+card(S, pay).support || 0) - pay.debt - fx.pf <= 0 && S.phase === 'combat';
        opts.push({ v, cost: fx.pf / 100 + (risky ? 4 : 0) + (fx.sacDef ? 3 : 0), go: () => doTech(S, p, h.uid) });
      }
      let twist = null;
      for (const ab of abilities(S, p)) { if (ab.a.effect === 'twist') { twist = ab; continue; } if (ab.a.fromDiscard) { const v = Math.max(0, ...P.hand.filter(q => costOk(S, q, ab.a.cost)).map(q => +card(S, q).power || 0)); opts.push({ v, cost: 1.5, go: () => doAbility(S, p, ab.uid, ab.idx) }); continue; } if (ab.a.effect === 'gkJoin') { opts.push({ v: P.gk.pb, cost: 2, go: () => doAbility(S, p, ab.uid, ab.idx) }); continue; } if (ab.a.effect === 'join') { const y = find(S, ab.uid).x; opts.push({ v: y.pb - (ab.a.cost.n || 0), cost: ab.a.cost.t === 'none' ? 0.5 : 2.5, go: () => doAbility(S, p, ab.uid, ab.idx) }); continue; } let v = (ab.a.alt && behind(S, p)) ? ab.a.alt : ab.a.v; if (ab.a.perLine) { const y = find(S, ab.uid).x; v *= P.line.filter(z => z && z !== y && matchWord(card(S, z), ab.a.perLine)).length; } if (!v) continue; opts.push({ v, cost: ab.a.cost.t === 'self' ? 3 : 1.5, go: () => doAbility(S, p, ab.uid, ab.idx) }); }
      const win = opts.filter(o => o.v >= diff).sort((a, b) => a.cost - b.cost);
      const pick = win[0] || opts.sort((a, b) => b.v - a.v)[0];
      if (pick && (win.length || opts.reduce((s, o) => s + o.v, 0) >= diff)) { pick.go(); return true; }
      if (twist) { doAbility(S, p, twist.uid, twist.idx); return true; }
    }
    pass(S, p); return true;
  }
  if (S.phase === 'discard') {
    const extra = P.hand.length - R.HAND_LIMIT;
    const sorted = [...P.hand].sort((a, b) => cardValue(S, a) - cardValue(S, b));
    discardHand(S, sorted.slice(0, extra).map(x => x.uid)); return true;
  }
  return false;
}

G.SO = { kickCands, contPB, canEvolveGk, doEvolveGk, joinAdjCands, R, ELEM, KIND_LABEL, TECH_LABEL, norm, clean, pos, maxCopies, MAX_PER_NAME, nameCount, techType, parsePlayer, parseTech, parseTactic,
  validateDeck, deckList, newGame, card, find, controller, phaseLabel, halfLabel, isPeaceful, totals, participants,
  canBench, doBench, canDeploy, doDeploy, canTactic, doTactic, toAttack, declare, skipAttack, block, noBlock,
  canTech, doTech, abilities, doAbility, costText, manualMod, pass, kick, discardHand, manual, shuffleDeck, drawManual, spiritManual,
  aiStep, endTurn, opp, sideOf, log, concede, pendingDiscard, pendingBench, pendingTutor, tutorOptions, pendingRepeat, prepAbilities, prepBenchCands, doPrepAbility, pendingBuff, buffOptions, techTargets, costOk, exhaustTargets, pullTargets, benchAnyCands, matchWord, exhausted, deployCost, slotsOf, freeIn, lockedIdx, adjIdx };
})(typeof window !== 'undefined' ? window : globalThis);
