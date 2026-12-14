{
'use strict';
const SO_RAW = window.SO;
/* no modo on-line, toda jogada passa pela rede: o anfitrião decide a ordem e os dois computadores aplicam a mesma sequência */
const NET_FNS = new Set(['spiritManual', 'drawManual', 'manual', 'concede', 'doBench', 'doDeploy', 'doTactic', 'toAttack', 'declare', 'skipAttack', 'block', 'noBlock', 'pass', 'pendingTutor', 'pendingRepeat', 'doPrepAbility', 'pendingBuff', 'pendingBench', 'pendingDiscard', 'discardHand', 'kick', 'doTech', 'doAbility', 'doEvolveGk', 'manualMod', 'shuffleDeck', 'endTurn']);
const SO = new Proxy(SO_RAW, { get(o, k) { const f = o[k]; return typeof f === 'function' && NET_FNS.has(k) ? (...a) => netCall(k, f, a) : f; } });
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const KIND_ORDER = { goleiro: 0, jogador: 1, tecnica: 2, tatica: 3, treinador: 4 };
const LS_DECKS = 'so11.decks';

let DB = {}, BASE_DB = {};
const IMG = {};
const st = { screen: 'menu', mode: null, decks: [], S: null, viewer: 0, humans: [true, true], hideHands: true, sel: null,
  pick: { main: null, helpers: [] }, disc: [], aiTimer: null, shownCtrl: -1, handoff: false, seenEv: 0, turnKey: '',
  edit: null, dirty: false, filt: { q: '', kind: '', el: '', school: '' }, setup: null, dbSource: 'original' };

/* ---------- armazenamento ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const idb = {
  open() { return new Promise((res, rej) => { try { const r = indexedDB.open('so11', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
  async get(k) { const d = await this.open(); return new Promise(res => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); },
  async set(k, v) { const d = await this.open(); return new Promise(res => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); }); },
  async del(k) { const d = await this.open(); return new Promise(res => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => res(true); }); }
};

// As imagens ficam guardadas aqui e entram nas <img> depois do desenho (data: URI funciona em qualquer visualizador).
const IMGS = {};
function imgURL(c) {
  if (!c.img) return '';
  const key = 'i' + (c.id + ':' + (c.updatedAt || '') + ':' + c.img.length).replace(/[^\w:.-]/g, '_');
  if (!IMGS[key]) IMGS[key] = /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(c.img) ? c.img : '';
  return IMGS[key] ? key : '';
}
function hydrate(root) {
  (root || document).querySelectorAll('img[data-ik]').forEach(im => { if (!im.getAttribute('src') && IMGS[im.dataset.ik]) im.src = IMGS[im.dataset.ik]; });
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) hydrate(n); }).observe(document.documentElement, { childList: true, subtree: true });
function imgField(c, f) {
  const v = c[f]; if (!v) return '';
  return imgURL({ id: c.id + ':' + f, updatedAt: c.updatedAt, img: v });
}
function cardsFromJSON(obj) {
  const arr = Array.isArray(obj) ? obj : (obj.cartas || obj.cards || []);
  if (!Array.isArray(arr) || !arr.length) throw new Error('Nenhuma carta encontrada no arquivo.');
  const out = {};
  for (const c of arr) { if (!c || !c.id || !c.name || !c.kind) continue; if (c.kind === 'tecnica' || c.kind === 'tatica') c.school = ''; out[c.id] = c; }
  if (!Object.keys(out).length) throw new Error('As cartas precisam ter id, name e kind.');
  return out;
}

/* ---------- formatação de texto ---------- */
const COLOR_WORDS = /\b(vermelh[oa]s?|azu(?:l|is)|verdes?|rox[oa]s?)\b/gi;
function elOf(w) { const n = SO.norm(w); return n.startsWith('verm') ? 'Vermelho' : n.startsWith('azu') ? 'Azul' : n.startsWith('verd') ? 'Verde' : 'Roxo'; }
function fmt(t) {
  let s = esc(t || '');
  s = s.replace(/(^|[\s(>])\/([^/\n]+?)\/(?=[\s.,)<]|$)/g, '$1<i>$2</i>');
  s = s.replace(/\*([^*\n]+)\*/g, '<b>$1</b>');
  s = s.replace(/\[([^\]]+)\]/g, '<b>[$1]</b>');
  s = s.replace(/&lt;([^&]+?)&gt;/g, '<span class="chip">$1</span>');
  s = s.replace(COLOR_WORDS, w => `<b style="color:${SO.ELEM[elOf(w)][0]}">${w}</b>`);
  return s.replace(/\n/g, '<br>');
}
function posShort(p) { return esc((p || '').replace(/MEIO-CAMPISTA/i, 'MEIO-CAMPO').toUpperCase()); }
function tagOf(c) {
  if (c.kind === 'jogador') return posShort(c.position);
  if (c.kind === 'goleiro') return 'GOLEIRO';
  if (c.kind === 'tecnica') return `${SO.TECH_LABEL[SO.techType(c)].toUpperCase()} · ${esc(c.cost)} PF`;
  if (c.kind === 'tatica') return 'TÁTICA';
  return 'TREINADOR';
}
/* ---------- desenho da carta: igual ao Editor de cartas (v34) ---------- */
const E_EL = { Vermelho: ['#d64545', '#6e1c1c'], Azul: ['#3b7dd8', '#16407d'], Verde: ['#3fae5a', '#17532a'], Roxo: ['#8a56c9', '#3f1f6c'] };
const E_OLD = { 'Força': 'Vermelho', 'Fogo': 'Vermelho', 'Velocidade': 'Verde', 'Floresta': 'Verde', 'Controle': 'Azul', 'Vento': 'Azul', 'União': 'Roxo', 'Montanha': 'Roxo' };
const E_HID = { jogador: [], goleiro: ['gem'], tecnica: ['sn', 'cr', 'pw', 'sp'], tatica: ['sn', 'cr', 'pw', 'sp'], treinador: ['pw', 'sp'] };
const E_DL = { gem: { x: 5, y: 1.8, w: 11.5, h: 11.5, fs: 8 }, nm: { x: 20.5, y: 1.8, w: 56, h: 11.5, fs: 7.6 }, sn: { x: 76.5, y: 1.5, w: 20, h: 3.6, fs: 3.2 }, cr: { x: 82.5, y: 5.4, w: 8, h: 8 }, art: { x: 5, y: 14.5, w: 90, h: 68 }, tj: { x: 5, y: 76.5, w: 24, h: 6, fs: 3.5 }, tp: { x: 71, y: 76.5, w: 24, h: 6, fs: 3.5 }, ab: { x: 5, y: 84, w: 90, h: 39, fs: 3.8 }, pw: { x: 5, y: 123.7, w: 26, h: 12.5, fs: 12.5 }, sp: { x: 69, y: 123.7, w: 26, h: 12.5, fs: 12.5 } };
// layouts salvos no Editor (templates/padrao, templates/tatica, templates/tecnica)
const E_LS = {
  jogador: { ab: { fs: 3.8, h: 39, w: 90, x: 5, y: 84 }, art: { h: 69, w: 90, x: 5, y: 14.5 }, cr: { h: 9, w: 10.5, x: 84, y: 1.5 }, gem: { fs: 12, h: 12, w: 12.5, x: 3.5, y: -2 }, nm: { fs: 9, h: 12, w: 58, x: 19.5, y: 1.5 }, pw: { fs: 12.5, h: 12.5, w: 26, x: 5, y: 123.7 }, sn: { fs: 3.2, h: 3.6, w: 20, x: 79, y: 10.5 }, sp: { fs: 12.5, h: 12.5, w: 26, x: 69, y: 123.7 }, tj: { fs: 3.5, h: 6, w: 24, x: 5, y: 77.5 }, tp: { fs: 3.5, h: 6, w: 24, x: 71, y: 77.5 } },
  tatica: { ab: { fs: 3.8, h: 50, w: 90, x: 5, y: 84 }, art: { h: 69, w: 90, x: 5, y: 14.5 }, cr: { h: 9, w: 10.5, x: 84, y: 1.5 }, gem: { fs: 12, h: 12, w: 12.5, x: 3.5, y: -2 }, nm: { fs: 10, h: 12, w: 58, x: 37.5, y: 1.5 }, pw: { fs: 12.5, h: 12.5, w: 26, x: 5, y: 123.7 }, sn: { fs: 3.2, h: 3.6, w: 20, x: 79, y: 10.5 }, sp: { fs: 12.5, h: 12.5, w: 26, x: 69, y: 123.7 }, tj: { fs: 3.5, h: 6, w: 24, x: 71, y: 77.5 }, tp: { fs: 3.5, h: 6, w: 24, x: 71, y: 77.5 } },
  tecnica: { ab: { fs: 3.8, h: 50, w: 90, x: 5, y: 84 }, art: { h: 69, w: 90, x: 5, y: 14.5 }, cr: { h: 8, w: 8, x: 82.5, y: 5.4 }, gem: { fs: 12, h: 11.5, w: 11.5, x: 5.5, y: -1 }, nm: { fs: 10, h: 11, w: 57.5, x: 36.5, y: 1.5 }, pw: { fs: 12.5, h: 12.5, w: 26, x: 5, y: 123.7 }, sn: { fs: 3.2, h: 3.6, w: 20, x: 76.5, y: 1.5 }, sp: { fs: 12.5, h: 12.5, w: 26, x: 69, y: 123.7 }, tj: { fs: 3.5, h: 6, w: 24, x: 5, y: 77.5 }, tp: { fs: 3.5, h: 6, w: 24, x: 71, y: 77.5 } }
};
const E_CK = ['card', 'name', 'school', 'img', 'tabJ', 'tabP', 'ab', 'cost', 'pow', 'sup'];
const E_DFC = { gem: '#ffffff', nm: '#ffffff', sn: '#ffffff', ab: '#2a1d14', pw: '#ffffff', sp: '#ffffff' };
const eLay = c => { const o = JSON.parse(JSON.stringify(E_LS[c.kind] || E_LS.jogador)); if (c.lay) for (const k in c.lay) if (o[k]) Object.assign(o[k], c.lay[k]); return o; };
const eDefCol = (k, el) => ({ card: '#ffffff', img: '#ffffff', pow: '#000000', sup: '#000000', cost: '#000000' }[k] || (E_EL[E_OLD[el] || el] || E_EL.Vermelho)[1]);
const eCol = (c, k) => (c.cl && c.cl[k]) || (k === 'tabJ' || k === 'tabP' ? eCol(c, 'img') : eDefCol(k, c.element));
const eTc = h => { const n = parseInt(String(h).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150 ? '#111111' : '#ffffff'; };
const eFS = (c, k) => { const f = c.ft && c.ft[k]; return f ? (f.c ? `color:${f.c};` : '') + (f.b == null ? '' : `font-weight:${f.b ? 700 : 400};`) + (f.i ? 'font-style:italic;' : '') : ''; };
const eTf = c => `translate(${+c.imgX || 0}%,${+c.imgY || 0}%) rotate(${+c.imgRot || 0}deg) scale(${(c.imgFlip ? -1 : 1) * (+c.imgZoom || 1)},${+c.imgZoom || 1})`;
const safeCol = v => /^#[0-9a-f]{3,8}$/i.test(String(v)) ? v : '#000000';
const AB_FS = {};
function eAbText(t) {
  return esc(t || '').replace(/(^|[\s(])\/([^\/\n]+?)\/(?=$|[\s.,;:!?)])/g, '$1<i>$2</i>').replace(/(^|[\s(])\*([^*\n]+?)\*(?=$|[\s.,;:!?)])/g, '$1<b>$2</b>').replace(/\[([^\]]+)\]/g, '<b>[$1]</b>')
    .replace(/(^|[^\wÀ-ÿ#-])(vermelh[oa]s?|azul|azuis|verdes?|rox[oa]s?)(?![\wÀ-ÿ])/gi, (m, p, w) => { const l = w.toLowerCase(), h = l.startsWith('verm') ? '#D64545' : l[0] === 'a' ? '#3B7DD8' : l[0] === 'v' ? '#3FAE5A' : '#8A56C9'; return p + '<b style="color:' + h + '">' + w + '</b>'; })
    .replace(/\n/g, '<br>');
}
function cardHTML(c, o = {}) {
  if (o.back || !c) return `<div class="card back ${o.cls || ''}" ${o.attrs || ''}></div>`;
  const [e, d] = E_EL[E_OLD[c.element] || c.element] || E_EL.Vermelho;
  const hid = E_HID[c.kind] || [], LL = eLay(c);
  const S = (k, x = '') => { const q = LL[k]; return `style="left:${q.x}cqw;top:${q.y}cqw;width:${q.w}cqw;height:${q.h}cqw;${q.fs ? `font-size:${q.fs}cqw;` : ''}${eFS(c, k)}${x}"`; };
  const n = c.name || 'Nome da carta', nfs = LL.nm.fs * (n.length > 20 ? .63 : n.length > 14 ? .82 : 1);
  const vars = E_CK.map(k => `--o_${k}:${safeCol(eCol(c, k))}`).join(';') + `;--o_ttj:${eTc(eCol(c, 'tabJ'))};--o_ttp:${eTc(eCol(c, 'tabP'))}`;
  const cpb = o.x && st.S && o.x.owner != null ? SO.contPB(st.S, o.x) : 0, pb = o.x ? o.x.pb + cpb : c.power, hurt = o.x && +o.x.pb < +c.power;
  const im = imgURL(c), cr = imgField(c, 'crest'), ic = imgField(c, 'icon');
  const fkey = c.id + ':' + (c.updatedAt || '');
  const abfs = AB_FS[fkey];
  return `<div class="card ${o.x && o.x.tapped ? 'tapped' : ''} ${o.cls || ''}" data-cid="${esc(c.id)}" ${o.x ? `data-uid="${o.x.uid}"` : ''} ${o.attrs || ''}>
<div class="ec" style="--e:${e};--d:${d};${vars}">
${hid.includes('gem') ? '' : `<div class="e-gem" ${S('gem')}>${ic ? `<i class="ic"><img alt="" data-ik="${ic}"></i>` : ''}<b>${esc(c.cost)}</b></div>`}
<div class="e-nm" ${S('nm', `font-size:${nfs}cqw;`)}>${esc(n)}</div>
${hid.includes('sn') || (!c.school && (c.kind === 'tecnica' || c.kind === 'tatica')) ? '' : `<div class="e-sn" ${S('sn')}>${esc(c.school || 'Colégio')}</div>`}
${hid.includes('cr') ? '' : `<div class="e-cr" ${S('cr')}>${cr ? `<img alt="" data-ik="${cr}">` : ''}</div>`}
<div class="e-art" ${S('art')}>${im ? `<img alt="" style="transform:${eTf(c)}" data-ik="${im}">` : 'Imagem'}</div>
${c.tabLabel === '' ? '' : `<div class="e-tb j" ${S('tj')}>${esc(c.tabLabel == null ? 'Jogador' : c.tabLabel)}</div>`}${c.position === '' || c.position == null ? '' : `<div class="e-tb" ${S('tp')}>${esc(c.position)}</div>`}
<div class="e-ab" data-fk="${esc(fkey)}" ${S('ab', abfs ? `font-size:${abfs}cqw;` : '')}>${eAbText(c.abilities)}</div>
${hid.includes('pw') ? '' : `<div class="e-st p${hurt ? ' hurt' : ''}${cpb > 0 ? ' buff' : ''}" ${S('pw')} ${cpb > 0 ? `title="Inclui +${cpb} PB do [Contínuo]"` : ''}><b>${esc(pb)}</b></div>`}
${hid.includes('sp') ? '' : `<div class="e-st s" ${S('sp')}><b>${esc(c.support)}</b></div>`}
</div>${o.x && o.x.under && o.x.under.length ? `<div class="under">+${o.x.under.length}</div>` : ''}${o.nozoom ? '' : `<span class="zb" data-zoom="${esc(c.id)}" ${o.x ? `data-zuid="${o.x.uid}"` : ''} title="Ampliar carta (ou dê dois cliques)" role="button" aria-label="Ampliar ${esc(c.name)}">${ZOOM_SVG}</span>`}</div>`;
}
// Ajusta a fonte das habilidades até caber (como o fitAb do Editor). O resultado é guardado por carta,
// porque em cqw ele vale para qualquer tamanho de carta.
function fitAbs(root) {
  (root || document).querySelectorAll('.e-ab[data-fk]').forEach(el => {
    const k = el.dataset.fk; if (AB_FS[k]) return;
    if (el.clientWidth < 120) return; // mede só em cartas grandes o bastante
    let f = parseFloat(el.style.fontSize) || 3.8, n = 0; el.style.fontSize = f + 'cqw';
    while (el.scrollHeight > el.clientHeight + 1 && f > 1.2 && n++ < 80) { f = Math.round((f - .1) * 100) / 100; el.style.fontSize = f + 'cqw'; }
    AB_FS[k] = f;
  });
  (root || document).querySelectorAll('.e-ab[data-fk]').forEach(el => { const f = AB_FS[el.dataset.fk]; if (f) el.style.fontSize = f + 'cqw'; });
}
function prefitAll() {
  // mede todas as cartas uma vez num contêiner escondido
  const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-9999px;top:0;width:300px;visibility:hidden';
  box.innerHTML = Object.values(DB).map(c => cardHTML(c, { nozoom: true })).join('');
  box.querySelectorAll('.card').forEach(el => el.style.setProperty('--cw', '300px'));
  document.body.appendChild(box); fitAbs(box); box.remove();
}

const ZOOM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/></svg>';
function zoomCard(c, x) {
  if (!c) return;
  const fighter = c.kind === 'jogador' || c.kind === 'goleiro';
  const meta = [SO.KIND_LABEL[c.kind], c.element, c.school, c.kind === 'jogador' ? c.position : c.kind === 'tecnica' ? 'Técnica de ' + SO.TECH_LABEL[SO.techType(c)] : ''].filter(Boolean).join(' · ');
  const st2 = [];
  if (c.kind === 'jogador') st2.push(['Custo', c.cost + ' Esp.']);
  if (c.kind === 'tatica') st2.push(['Custo', c.cost + ' Esp.']);
  if (c.kind === 'tecnica') st2.push(['Custo', c.cost + ' PF']);
  if (fighter) { st2.push(['PB', x ? x.pb : c.power]); if (x && x.pb !== +c.power) st2.push(['PB original', c.power]); st2.push(['PF', c.support]); }
  if (x && x.tapped) st2.push(['Estado', 'Deitado']);
  if (x && x.under && x.under.length) st2.push(['Embaixo', x.under.length]);
  modal(`<div class="zc">${cardHTML(c, { x: x ? { ...x, tapped: false } : null, nozoom: true })}</div>
<div><h3>${esc(c.name)}</h3><div class="zmeta">${esc(meta)}</div>
${st2.length ? `<div class="zst">${st2.map(([k, v]) => `<div><b>${esc(v)}</b><small>${esc(k)}</small></div>`).join('')}</div>` : ''}
<div class="ztxt">${fmt(c.abilities) || '<i>Sem habilidade.</i>'}</div>
<div class="zfoot"><button class="go" data-close>Fechar</button><span class="stats">Esc também fecha.</span></div></div>`);
  const m = document.querySelector('#modal .modal'); if (m) { m.classList.add('zoom'); fitAbs(m); }
}
function zoomFrom(el) {
  const cid = el.dataset.zoom || el.dataset.cid, uid = el.dataset.zuid || el.dataset.uid;
  let x = null, c = DB[cid];
  if (st.screen === 'game' && st.S) { if (uid) { const loc = SO.find(st.S, uid); if (loc) { if (loc.zone === 'hand' && !canSee(loc.p)) return; x = loc.x; } } c = st.S.db[cid] || c; }
  zoomCard(c, x);
}
function detailHTML(c, x, owner) {
  if (!c) return '<p class="meta">Passe o mouse ou clique numa carta para ver os detalhes.</p>';
  const meta = [SO.KIND_LABEL[c.kind], c.element, c.school, c.kind === 'jogador' ? `Custo ${c.cost} Espírito` : c.kind === 'tecnica' ? `Custo ${c.cost} PF` : c.kind === 'tatica' ? `Custo ${c.cost} Espírito` : ''].filter(Boolean).join(' · ');
  const fighter = c.kind === 'jogador' || c.kind === 'goleiro';
  return `<div class="big">${cardHTML(c, { x: x ? { ...x, tapped: false } : null })}</div>
<div class="meta">${esc(meta)}</div>
${fighter ? `<div class="meta">PB <b>${x ? x.pb : c.power}</b>${x && x.pb !== +c.power ? ` (original ${esc(c.power)})` : ''} · PF <b>${esc(c.support)}</b>${x && x.tapped ? ' · <b>deitado</b>' : ''}</div>` : ''}
<div class="txt">${fmt(c.abilities) || '<i>Sem habilidade.</i>'}</div>
<div class="acts"><button class="sm blue" data-zoom="${esc(c.id)}" ${x ? `data-zuid="${x.uid}"` : ''}>Ampliar carta</button></div>`;
}

/* ---------- decks ---------- */
const uidD = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// decks iniciais (data/decks/*.json, embutidos no build)
const STARTERS = "/*__DECKS__*/";
const OLD_SAMPLES = ['Raimon (exemplo)', 'Instituto Imperial (exemplo)', 'Otaku + Sobrenatural (exemplo)', 'Selvagem (exemplo)'];
function starterDecks() {
  return (Array.isArray(STARTERS) ? STARTERS : []).map(o => {
    const d = { id: 'start-' + SO.norm(o.nome).replace(/[^a-z0-9]+/g, '-'), name: o.nome, gk: o.goleiroInicial, cards: {}, updatedAt: Date.now() };
    for (const x of o.cartas || []) if (DB[x.id]) d.cards[x.id] = (d.cards[x.id] || 0) + (+x.copias || 0);
    return d;
  }).filter(d => DB[d.gk]);
}
function saveDecks() { if (!store.set(LS_DECKS, st.decks)) toast('Não consegui salvar no navegador (armazenamento bloqueado). Use Exportar para guardar o deck.'); }
function deckToExport(d) {
  return { formato: 'super-onze-tcg/deck', versao: 1, nome: d.name, goleiroInicial: d.gk,
    cartas: Object.entries(d.cards).filter(([, n]) => n > 0).map(([id, n]) => ({ id, nome: DB[id] ? DB[id].name : '?', copias: n })) };
}
function deckFromImport(o) {
  const d = { id: uidD(), name: o.nome || o.name || 'Deck importado', gk: o.goleiroInicial || o.gk || null, cards: {}, updatedAt: Date.now() };
  const add = (id, nome, n) => {
    if (!DB[id] && nome) { const m = Object.values(DB).find(c => SO.norm(c.name) === SO.norm(nome)); if (m) id = m.id; }
    d.cards[id] = (d.cards[id] || 0) + (+n || 0);
  };
  if (Array.isArray(o.cartas)) o.cartas.forEach(x => add(x.id, x.nome || x.name, x.copias ?? x.n ?? 1));
  else if (o.cards && typeof o.cards === 'object') Object.entries(o.cards).forEach(([id, n]) => add(id, null, n));
  else throw new Error('Formato de deck não reconhecido.');
  if (d.gk && !DB[d.gk]) d.gk = null;
  if (!d.gk) { const g = Object.keys(d.cards).find(id => DB[id] && DB[id].kind === 'goleiro'); d.gk = g || null; }
  return d;
}

/* ---------- utilidades de UI ---------- */
function toast(msg) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#0b2a66;color:#fff;padding:10px 16px;border-radius:12px;z-index:90;max-width:90vw;box-shadow:0 6px 20px #0008;font-weight:600';
  clearTimeout(t._h); t._h = setTimeout(() => t.remove(), 3200);
}
function modal(html, onReady) {
  closeModal();
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'modal';
  ov.innerHTML = `<div class="modal" role="dialog">${html}</div>`;
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) closeModal(); });
  document.body.appendChild(ov); onReady && onReady(ov);
}
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
function confirmBox(msg, okLabel, fn) {
  modal(`<h3 class="disp">Confirmar</h3><p>${esc(msg)}</p><div class="dbtns"><button class="hot" id="cfOk">${esc(okLabel)}</button><button data-close>Cancelar</button></div>`,
    ov => ov.querySelector('#cfOk').onclick = () => { closeModal(); fn(); });
}
function exportBox(title, obj, filename) {
  const txt = JSON.stringify(obj, null, 2), big = txt.length > 400000;
  modal(`<h3 class="disp">${esc(title)}</h3>
<p>Baixe o arquivo <b>${esc(filename)}</b> ou copie o texto e salve como <b>.json</b>. Dentro do claude.ai o download pode ser bloqueado; nesse caso use Copiar.</p>
<div class="dbtns"><button class="go" id="exDl">Baixar arquivo</button><button class="blue" id="exCp">Copiar JSON</button><button data-close>Fechar</button></div>
${big ? '<p class="stats">O arquivo é grande (tem as imagens), por isso o texto não aparece aqui; o botão Copiar funciona mesmo assim.</p>' : `<textarea readonly id="exTx">${esc(txt)}</textarea>`}`, ov => {
    ov.querySelector('#exDl').onclick = async () => {
      try { const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (dl) { await dl.save({ filename, data: txt }); toast('Arquivo salvo.'); return; } } catch (e) { if (window.claude) { toast('Download cancelado ou bloqueado. Use Copiar.'); return; } }
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); toast('Download iniciado (se o navegador permitir).'); } catch (e) { toast('Download bloqueado aqui. Use Copiar.'); }
    };
    ov.querySelector('#exCp').onclick = async () => {
      try { await navigator.clipboard.writeText(txt); toast('JSON copiado!'); } catch (e) { const ta = ov.querySelector('#exTx'); if (ta) { ta.select(); toast('Selecionei o texto: use Ctrl+C.'); } else toast('Não consegui copiar aqui.'); }
    };
  });
}
function importBox(title, hint, fn) {
  modal(`<h3 class="disp">${esc(title)}</h3><p>${hint}</p>
<div class="field"><label for="imF">Arquivo .json</label><input type="file" id="imF" accept=".json,application/json"></div>
<div class="field"><label for="imT">…ou cole o JSON aqui</label><textarea id="imT" placeholder="{ ... }"></textarea></div>
<div class="dbtns"><button class="go" id="imGo">Importar</button><button data-close>Cancelar</button></div>`, ov => {
    ov.querySelector('#imF').onchange = async e => { const f = e.target.files[0]; if (f) ov.querySelector('#imT').value = await f.text(); };
    ov.querySelector('#imGo').onclick = async () => {
      const txt = ov.querySelector('#imT').value.trim(); if (!txt) return toast('Escolha um arquivo ou cole o JSON.');
      try { await fn(JSON.parse(txt)); closeModal(); } catch (e) { toast('Erro ao importar: ' + e.message); }
    };
  });
}
function go(screen, extra) { stopAI(); if (NET.role && screen !== 'lobby' && screen !== 'game') netClose(); st.screen = screen; Object.assign(st, extra || {}); render(); window.scrollTo(0, 0); }

/* ---------- render principal ---------- */
function render() {
  const app = $('#app');
  if (st.screen === 'menu') app.innerHTML = menuHTML();
  else if (st.screen === 'setup') app.innerHTML = setupHTML();
  else if (st.screen === 'decks') app.innerHTML = decksHTML();
  else if (st.screen === 'rules') { app.innerHTML = rulesHTML(); const f = app.querySelector('iframe.rules'); if (f) f.srcdoc = RULES_DOC; }
  else if (st.screen === 'game') { app.innerHTML = gameHTML(); afterGameRender(); }
  else if (st.screen === 'lobby') app.innerHTML = lobbyHTML();
  netBanner();
  fitAbs(app);
}

/* ---------- MENU ---------- */
const LOGO = '/*__LOGO__*/', LOGO_SM = '/*__LOGO_SM__*/';
const RULES_DOC = "/*__RULES__*/";
function menuHTML() {
  const all = Object.values(DB), find1 = (n, f) => all.find(c => c.name === n && (!f || f(c)));
  const fan = [find1('Mamoru Endo'), find1('Ryugo Someoka'), find1('Shuya Goenji', c => +c.cost === 5) || find1('Shuya Goenji')].filter(Boolean);
  const pick = fan.length === 3 ? fan : all.filter(c => c.kind === 'jogador' || c.kind === 'goleiro').slice(0, 3);
  return `<div id="menu"><nav class="mtabs" aria-label="Menu principal">
<button class="on" aria-current="page">Jogar</button><button data-nav="decks">Decks</button><button data-nav="rules">Livro de Regras</button><span class="sp"></span>${fsBtnHTML()}</nav>
<div class="menu-box">
<div class="brand"><h1><img class="logo" src="${LOGO}" alt="Super Onze Trading Card Game"></h1><p>Dois tempos, onze jogadores e um goleiro para vencer. Monte seu deck e entre em campo.</p></div>
<div class="menu-btns">
<button data-nav="ai"><b class="ix">01</b><span>Contra a IA</span><small>você contra o computador</small></button>
<button data-nav="pvp"><b class="ix">02</b><span>Contra outro jogador</span><small>2 pessoas, mesmo aparelho</small></button>
<button data-nav="solo"><b class="ix">03</b><span>Contra você mesmo</span><small>controle os dois lados</small></button>
<button data-nav="online"><b class="ix">04</b><span>On-line</span><small>jogue com um amigo pela internet</small></button>
</div>
<div class="menu-foot">Livro de Regras v0.6 · Base com ${Object.keys(DB).length} cartas${st.dbSource === 'imported' ? ' (importada)' : ''} · <a href="https://claude.ai/artifact/UgiPgaeXUCBuWRvf76KgKF" target="_blank" rel="noopener" style="color:inherit">Editor de cartas ↗</a> · Projeto piloto</div>
</div><div class="fan" aria-hidden="true">${pick.map(c => cardHTML(c, { nozoom: true })).join('')}</div></div>`;
}

/* ---------- LIVRO DE REGRAS ---------- */
const RULES_URL = 'https://claude.ai/artifact/Ps4UQCqLNJnTU2Q39Y3qxM';
function rulesHTML() {
  return `<div class="screen" style="height:100vh"><div class="topbar"><button data-nav="menu">◀ Menu</button><h2 class="disp">Livro de Regras v0.6</h2><span class="sp"></span><a class="ext" href="${RULES_URL}" target="_blank" rel="noopener">Abrir a versão online ↗</a>${fsBtnHTML()}</div>
<iframe class="rules" title="Livro de Regras" src="about:blank"></iframe></div>`;
}

/* ---------- TELA CHEIA ---------- */
const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function fsBtnHTML() { return `<button class="fsb" data-fs title="${fsOn() ? 'Sair da tela cheia' : 'Tela cheia'}" aria-label="${fsOn() ? 'Sair da tela cheia' : 'Tela cheia'}">${fsOn() ? '⤡' : '⛶'}</button>`; }
async function toggleFS() {
  const d = document, el = d.documentElement;
  try {
    if (fsOn()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const f = el.requestFullscreen || el.webkitRequestFullscreen; if (!f || d.fullscreenEnabled === false) throw new Error('bloqueado'); await f.call(el); }
  } catch (e) { toast('Este navegador não deixou entrar em tela cheia aqui. Abra o arquivo do jogo direto no navegador ou use F11.'); }
}
const syncFS = () => document.querySelectorAll('[data-fs]').forEach(b => { const on = fsOn(); b.textContent = on ? '⤡' : '⛶'; b.title = b.ariaLabel = on ? 'Sair da tela cheia' : 'Tela cheia'; });
document.addEventListener('fullscreenchange', syncFS); document.addEventListener('webkitfullscreenchange', syncFS);

/* ---------- SETUP ---------- */
function setupHTML() {
  const s = st.setup, title = { ai: 'Contra a IA', pvp: 'Contra outro jogador', solo: 'Contra você mesmo' }[s.mode];
  const opts = sel => st.decks.map(d => `<option value="${d.id}" ${d.id === sel ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
  const side = i => {
    const d = st.decks.find(x => x.id === s.deck[i]); const v = d ? SO.validateDeck(d, DB) : { ok: false, errs: ['Escolha um deck.'] };
    const who = s.mode === 'ai' && i === 1 ? 'IA' : `Jogador ${i + 1}`;
    return `<div class="box"><h3 class="disp">${who}</h3>
<div class="field"><label for="nm${i}">Nome</label><input id="nm${i}" data-sn="${i}" value="${esc(s.names[i])}"></div>
<div class="field"><label for="dk${i}">Deck</label><select id="dk${i}" data-sd="${i}">${opts(s.deck[i])}</select></div>
${v.ok ? '<div class="ok">Deck válido: 41 cartas ✓</div>' : `<ul class="errs">${v.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`}</div>`;
  };
  const ok = [0, 1].every(i => { const d = st.decks.find(x => x.id === s.deck[i]); return d && SO.validateDeck(d, DB).ok; });
  return `<div class="screen"><div class="topbar"><button data-nav="menu">◀ Menu</button><h2 class="disp">${title}</h2><span class="sp"></span>${fsBtnHTML()}</div>
<div class="wrap"><div class="setup">${side(0)}${side(1)}
<div class="box"><h3 class="disp">Partida</h3>
<div class="field"><label for="first">Quem começa</label><select id="first"><option value="-1">Sorteio</option><option value="0" ${s.first === 0 ? 'selected' : ''}>${esc(s.names[0])}</option><option value="1" ${s.first === 1 ? 'selected' : ''}>${esc(s.names[1])}</option></select></div>
${s.mode === 'pvp' ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="hide" ${st.hideHands ? 'checked' : ''}> Esconder a mão do adversário (tela de troca entre jogadores)</label>` : ''}
<p class="stats">2 tempos de 7 turnos · Espírito inicial 1, teto 8 · mão inicial 5, limite 8. ${s.mode === 'solo' ? 'No modo solo você vê as duas mãos e joga pelos dois lados.' : ''}</p>
<div class="dbtns"><button class="go" data-start ${ok ? '' : 'disabled'}>Começar partida ▶</button><button data-nav="decks">Editar decks</button></div></div>
</div></div></div>`;
}

/* ---------- DECKS ---------- */
function filteredCards() {
  const f = st.filt, q = SO.norm(f.q);
  return Object.values(DB).filter(c => (!f.kind || c.kind === f.kind) && (!f.el || c.element === f.el) && (!f.school || c.school === f.school) &&
    (!q || SO.norm(c.name + ' ' + c.abilities + ' ' + c.school + ' ' + c.position).includes(q)))
    .sort((a, b) => (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]) || ((+a.cost || 0) - (+b.cost || 0)) || a.name.localeCompare(b.name));
}
function decksHTML() {
  const E = st.edit, v = SO.validateDeck(E, DB), list = SO.deckList(E, DB);
  const schools = [...new Set(Object.values(DB).map(c => c.school).filter(Boolean))].sort();
  const cells = filteredCards().map(c => {
    const n = E.cards[c.id] || 0;
    return `<div class="gcell">${cardHTML(c, { attrs: `data-add="${esc(c.id)}"` })}
<div class="cnt"><button class="sm" data-rem="${esc(c.id)}" ${n ? '' : 'disabled'} aria-label="Tirar uma cópia">−</button><b>${n}</b>/${SO.maxCopies(c)}${(() => { const t = SO.nameCount(E, DB, c.name); return t > n ? `<small title="Cópias somando as cartas com este nome">nome ${t}/${SO.MAX_PER_NAME}</small>` : ''; })()}<button class="sm" data-addb="${esc(c.id)}" aria-label="Adicionar uma cópia">+</button></div></div>`;
  }).join('') || '<p class="stats">Nenhuma carta com esses filtros.</p>';
  const groups = ['goleiro', 'jogador', 'tecnica', 'tatica', 'treinador'].map(k => {
    const items = list.filter(x => x.c.kind === k).sort((a, b) => ((+a.c.cost || 0) - (+b.c.cost || 0)) || a.c.name.localeCompare(b.c.name));
    if (!items.length) return '';
    const sum = items.reduce((s, x) => s + x.n, 0);
    return `<div class="dgroup"><h4>${SO.KIND_LABEL[k]}s (${sum})${k === 'goleiro' ? ' · marque o Goleiro inicial' : ''}</h4>${items.map(({ c, n }) => `
<div class="drow"><span class="pip" style="background:${(SO.ELEM[c.element] || ['#888'])[0]}"></span>
<span class="nm" data-cid="${esc(c.id)}">${k === 'goleiro' ? `<input type="radio" name="gk" data-gk="${esc(c.id)}" ${E.gk === c.id ? 'checked' : ''} aria-label="Goleiro inicial"> ` : ''}${esc(c.name)} <small>${c.kind === 'jogador' ? `${esc(c.cost)}★ · ${esc(c.power)} PB` : c.kind === 'tecnica' ? SO.TECH_LABEL[SO.techType(c)] : ''}</small></span>
<span class="q"><button class="sm" data-rem="${esc(c.id)}">−</button><b>${n}</b><button class="sm" data-addb="${esc(c.id)}">+</button></span><span></span></div>`).join('')}</div>`;
  }).join('');
  const kinds = Object.keys(SO.KIND_LABEL).map(k => `<option value="${k}" ${st.filt.kind === k ? 'selected' : ''}>${SO.KIND_LABEL[k]}</option>`).join('');
  const els = Object.keys(SO.ELEM).map(k => `<option ${st.filt.el === k ? 'selected' : ''}>${k}</option>`).join('');
  return `<div class="screen dks" style="height:100vh"><div class="topbar"><button data-nav="menu">◀ Menu</button><h2 class="disp">Decks</h2><span class="sp"></span>${fsBtnHTML()}
<button class="sm go" data-dbimp title="Importa o JSON do botão “Enviar ao jogo” do Editor de cartas">Importar cartas do Editor</button><button class="sm" data-dbexp>Exportar base</button>${st.dbSource === 'imported' ? '<button class="sm" data-dbreset>Voltar à base original</button>' : ''}</div>
<div class="dktabs" role="tablist"><button role="tab" data-dktab="db" class="${st.dkTab !== 'deck' ? 'on' : ''}">Cartas da base</button><button role="tab" data-dktab="deck" class="${st.dkTab === 'deck' ? 'on' : ''}">Meu deck <b class="${v.total === 41 ? 'okc' : ''}">${v.total}/41</b></button></div>
<div class="dk ${st.dkTab === 'deck' ? 'tab-deck' : 'tab-db'}"><section class="dk-db"><div class="filters">
<input type="search" id="fq" placeholder="Buscar nome, texto, colégio…" value="${esc(st.filt.q)}" aria-label="Buscar">
<select id="fk" aria-label="Tipo"><option value="">Todos os tipos</option>${kinds}</select>
<select id="fe" aria-label="Elemento"><option value="">Todos os elementos</option>${els}</select>
<select id="fs" aria-label="Colégio"><option value="">Todos os colégios</option>${schools.map(s => `<option ${st.filt.school === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
</div><div class="stats" style="margin-bottom:6px">Clique numa carta para adicionar. Base: ${Object.keys(DB).length} cartas.</div><div class="grid" id="dgrid">${cells}</div></section>
<section class="dk-deck"><div class="dhead"><select id="dsel" aria-label="Deck salvo">${st.decks.map(d => `<option value="${d.id}" ${d.id === E.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}${st.decks.some(d => d.id === E.id) ? '' : '<option selected>(novo, não salvo)</option>'}</select>
<input id="dname" value="${esc(E.name)}" aria-label="Nome do deck"></div>
<div style="display:flex;align-items:baseline;gap:10px;margin-top:6px"><span class="dtotal ${v.total === 41 ? 'full' : ''}">${v.total} / 41</span><span class="stats">${['jogador', 'tecnica', 'tatica', 'treinador', 'goleiro'].map(k => `${SO.KIND_LABEL[k]}s ${list.filter(x => x.c.kind === k).reduce((s, x) => s + x.n, 0)}`).join(' · ')}</span></div>
${v.ok ? '<div class="ok">Deck pronto para jogar ✓</div>' : `<ul class="errs">${v.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`}
<div class="dlist">${groups || '<p class="stats">Deck vazio. Adicione cartas da base ao lado.</p>'}</div>
<div class="dbtns"><button class="go" data-dsave>${st.dirty ? 'Salvar *' : 'Salvar'}</button><button data-dnew>Novo</button><button data-ddup>Duplicar</button><button data-ddel>Excluir</button><button class="blue" data-dexp>Exportar JSON</button><button class="blue" data-dimp>Importar JSON</button></div>
</section></div></div>`;
}
function addCard(id, n) {
  const E = st.edit, c = DB[id]; if (!c) return;
  const cur = E.cards[id] || 0;
  if (n > 0) {
    if (cur >= SO.maxCopies(c)) return toast(`${c.name}: limite de ${SO.maxCopies(c)} cópia(s).`);
    if (SO.nameCount(E, DB, c.name) >= SO.MAX_PER_NAME) return toast(`${c.name}: limite de ${SO.MAX_PER_NAME} cópias somando as cartas com esse nome.`);
    const total = SO.deckList(E, DB).reduce((s, x) => s + x.n, 0); if (total >= 41) return toast('O deck já tem 41 cartas.');
  }
  const nv = Math.max(0, cur + n); if (nv) E.cards[id] = nv; else delete E.cards[id];
  if (c.kind === 'goleiro' && n > 0 && !E.gk) E.gk = id;
  if (c.kind === 'goleiro' && !nv && E.gk === id) E.gk = Object.keys(E.cards).find(x => DB[x] && DB[x].kind === 'goleiro') || null;
  st.dirty = true; renderKeepScroll();
}
function renderKeepScroll() {
  const g = $('#dgrid'), l = $('.dlist'); const a = g ? g.scrollTop : 0, b = l ? l.scrollTop : 0, y = window.scrollY;
  render(); if ($('#dgrid')) $('#dgrid').scrollTop = a; if ($('.dlist')) $('.dlist').scrollTop = b; if (y) window.scrollTo(0, y);
}
function openDecks(id) {
  const d = st.decks.find(x => x.id === id) || st.decks[0];
  st.edit = d ? JSON.parse(JSON.stringify(d)) : { id: uidD(), name: 'Novo deck', gk: null, cards: {} };
  st.dirty = false; go('decks');
}

/* ---------- JOGO ---------- */
function startGame() {
  const s = st.setup;
  const decks = s.deck.map(id => st.decks.find(d => d.id === id));
  st.S = SO.newGame(decks, DB, { names: s.names, first: s.first >= 0 ? s.first : undefined });
  st.humans = s.mode === 'ai' ? [true, false] : [true, true];
  st.mode = s.mode; st.viewer = 0; st.sel = null; st.pick = { main: null, helpers: [] }; st.disc = [];
  st.seenEv = 0; st.turnKey = ''; st.shownCtrl = -1; st.handoff = false;
  st.screen = 'game'; render();
}
const S_ = () => st.S;
window.__so11 = { st, renderGame: () => renderGame(), db: () => DB, base: () => BASE_DB, idb };
function ctrl() { return SO.controller(S_()); }
function canAct(p) { if (p < 0) return false; if (st.mode === 'solo') return true; return st.humans[p] && p === st.viewer; }
function canManual(p) { return st.mode === 'solo' || (st.humans[p] && p === st.viewer); }
function stopAI() { clearTimeout(st.aiTimer); st.aiTimer = null; }
function afterGameRender() {
  const S = S_(); if (!S) return;
  // efeitos visuais
  const ev = S.events.slice(st.seenEv); st.seenEv = S.events.length;
  if (ev.some(e => e.t === 'goal')) { burst('GOOOOL!'); st.turnKey = S.ot + ':' + S.half + ':' + S.turn; }
  else { const k = S.ot + ':' + S.half + ':' + S.turn; if (k !== st.turnKey && S.phase !== 'over') { st.turnKey = k; burst(`Vez de ${S.players[S.active].name}`, true); st.phaseKey = null; phaseBanner('Fase de Compra'); } }
  if (S.phase !== 'over') { const pk = st.turnKey + '|' + SO.phaseLabel(S); if (pk !== st.phaseKey) { st.phaseKey = pk; phaseBanner(SO.phaseLabel(S)); } }
  const c = ctrl();
  if (S.phase === 'over') { stopAI(); return; }
  if (!st.humans[c]) {
    if (!st.aiTimer) st.aiTimer = setTimeout(() => { st.aiTimer = null; if (st.screen !== 'game' || st.S !== S) return; if (!st.humans[ctrl()]) SO.aiStep(S); renderGame(); }, 650);
  } else if (st.mode === 'pvp' && c !== st.viewer) {
    st.viewer = c; st.sel = null; st.pick = { main: null, helpers: [] };
    if (st.hideHands) { st.handoff = true; } renderGame();
  }
}
function renderGame() { const l = $('.log'); const keep = l ? l.scrollHeight - l.scrollTop - l.clientHeight < 40 : true; const hs = [...document.querySelectorAll('#game .hand')].map(h => h.scrollLeft); render(); const n = $('.log'); if (n && keep) n.scrollTop = n.scrollHeight; document.querySelectorAll('#game .hand').forEach((h, i) => { if (hs[i]) h.scrollLeft = hs[i]; }); }
/* nome da fase passando pela tela */
const PB_Q = [];
function phaseBanner(label) {
  if (!label) return;
  const [main, sub] = label.split(' · ');
  if (PB_Q.length && PB_Q[PB_Q.length - 1].main === main && !sub) return;
  PB_Q.push({ main, sub }); if (PB_Q.length > 3) PB_Q.splice(0, PB_Q.length - 3);
  if (PB_Q.length === 1) runBanner();
}
function runBanner() {
  const it = PB_Q[0]; if (!it) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const b = document.createElement('div'); b.className = 'phaseb' + (reduce ? ' still' : ''); b.setAttribute('aria-hidden', 'true');
  b.innerHTML = `<div><b>${esc(it.main)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div>`;
  document.body.appendChild(b);
  setTimeout(() => { b.remove(); PB_Q.shift(); runBanner(); }, reduce ? 900 : 1250);
}
function burst(text, small) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const b = document.createElement('div'); b.className = 'burst' + (small ? ' turnb' : ''); b.innerHTML = `<b>${esc(text)}</b>`;
  document.body.appendChild(b); setTimeout(() => b.remove(), small ? 1100 : 1800);
}

function lockedSlotHTML(S, arr, i) {
  const w = arr.map((x, j) => x && SO.slotsOf(S, x) === 2 ? j : -1).filter(j => j >= 0).sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0];
  const nm = w != null ? S.db[arr[w].id].name : '';
  return `<div class="slot empty locked" title="Lugar ocupado por ${esc(nm)} (conta como 2 jogadores)"><span>${esc(nm)}<br>2º lugar</span></div>`;
}
function lineSlotHTML(S, p, i, x) {
  const c = x ? S.db[x.id] : null;
  let cls = '';
  if (x) {
    if (st.sel === x.uid) cls += ' sel';
    if ((S.phase === 'attack' && p === S.active) || (S.phase === 'block' && p !== S.active)) {
      if (st.pick.main === i) cls += ' sel'; else if (st.pick.helpers.includes(i)) cls += ' sel2';
      else if (canAct(ctrl()) && eligiblePick(S, p, i)) cls += ' can';
    }
    if (S.phase === 'kick' && SO.kickCands(S).includes(x.uid) && canAct(ctrl())) cls += ' can';
    if (S.cb && (S.cb.att.includes(x.uid) || S.cb.def.includes(x.uid) || S.cb.kicker === x.uid)) cls += ' lift';
    return `<div class="slot">${cardHTML(c, { x, cls })}</div>`;
  }
  if (SO.lockedIdx(S, S.players[p].line).includes(i)) return lockedSlotHTML(S, S.players[p].line, i);
  const tgt = st.sel && S.phase === 'prep' && p === S.active && canAct(p) && !SO.canDeploy(S, p, st.sel);
  return `<div class="slot empty ${tgt ? 'target' : ''}" data-slot="line" data-p="${p}" data-i="${i}" ${tgt ? 'title="Escalar aqui"' : ''}></div>`;
}
function eligiblePick(S, p, i) {
  const P = S.players[p], x = P.line[i]; if (!x || x.tapped) return false;
  const role = S.phase === 'attack' ? 'atk' : 'blk', c = S.db[x.id];
  const extra = role === 'atk' && c.kind === 'jogador' && SO.parsePlayer(c).extraAtk; // [Posição Extra]: só como ajudante ao lado do atacante
  if (!SO.pos(c)[role] && !(extra && st.pick.main != null)) return false;
  if (st.pick.main == null) return true;
  return SO.adjIdx(S, P.line, st.pick.main).includes(i);
}
function sideStrip(S, p, top) {
  const P = S.players[p], showHand = st.mode === 'solo' || (p === st.viewer && !st.handoff);
  const bench = P.bench.map((x, i) => {
    if (!x && SO.lockedIdx(S, P.bench).includes(i)) return lockedSlotHTML(S, P.bench, i);
    if (!x) { const tgt = st.sel && S.phase === 'prep' && p === S.active && canAct(p) && !SO.canBench(S, p, st.sel); return `<div class="slot empty ${tgt ? 'target' : ''}" data-slot="bench" data-p="${p}" data-i="${i}"></div>`; }
    const can = S.phase === 'prep' && p === S.active && canAct(p) && !SO.canDeploy(S, p, x.uid);
    return `<div class="slot">${cardHTML(S.db[x.id], { x, cls: (st.sel === x.uid ? 'sel ' : '') + (can ? 'can' : '') })}</div>`;
  }).join('');
  const topD = P.discard[P.discard.length - 1];
  const piles = `<div class="pile" data-pile="deck" data-p="${p}" title="Deck">${P.deck.length ? cardHTML(null, { back: true }) : '<div class="empty"></div>'}<span>Deck ${P.deck.length}</span></div>
<div class="pile" data-pile="discard" data-p="${p}" title="Descarte">${topD ? cardHTML(S.db[topD.id]) : '<div class="empty"></div>'}<span>Descarte ${P.discard.length}</span></div>`;
  const tools = canManual(p) ? `<div class="mini-tools" style="flex-direction:column"><span class="sp-pill"><i></i>${P.spirit} Espírito</span><div class="mini-tools"><button data-sp="${p}" data-v="-1" aria-label="Menos Espírito">−</button><button data-sp="${p}" data-v="1" aria-label="Mais Espírito">+</button><button data-draw="${p}">Comprar</button></div></div>` : `<span class="sp-pill"><i></i>${P.spirit} Espírito</span>`;
  const ohand = top && !(st.mode === 'solo') ? `<div class="ohand" title="Mão do adversário: ${P.hand.length} carta(s)">${P.hand.map(() => cardHTML(null, { back: true })).join('')}</div><span class="hand-count" title="Cartas na mão do adversário">✋ ${P.hand.length} na mão</span>` : '';
  return `<div class="strip ${top ? 'top' : 'me'}"><span class="lbl">${esc(P.name)}</span>${piles}<div class="bench" aria-label="Banco">${bench}</div>${ohand}${tools}</div>`;
}
function handHTML(S, p) {
  const P = S.players[p];
  const cards = P.hand.map(x => {
    const c = S.db[x.id]; let cls = 'lift';
    if (st.sel === x.uid) cls += ' sel';
    if (st.disc.includes(x.uid)) cls += ' sel2';
    if (canAct(p) && ctrl() === p) {
      if (S.phase === 'prep' && (!SO.canBench(S, p, x.uid) || !SO.canDeploy(S, p, x.uid) || !SO.canTactic(S, p, x.uid))) cls += ' can';
      if ((S.phase === 'combat' || S.phase === 'shot') && (!SO.canTech(S, p, x.uid) || !SO.canTactic(S, p, x.uid))) cls += ' can';
      if ((S.phase === 'combat' || S.phase === 'shot') && c.kind === 'tecnica' && SO.canTech(S, p, x.uid)) cls += ' dim';
    }
    return cardHTML(c, { x, cls });
  }).join('');
  return `<div class="hand" aria-label="Mão de ${esc(P.name)}">${cards || '<span style="color:#fff;opacity:.7">Mão vazia</span>'}</div>`;
}
function gameHTML() {
  const S = S_(), me = st.viewer, op = 1 - me, A = S.players[S.active];
  const P0 = S.players[0], P1 = S.players[1];
  const gkSlot = (p) => { const g = S.players[p].gk; return g ? `<div class="slot">${cardHTML(S.db[g.id], { x: g, cls: (st.sel === g.uid ? 'sel ' : '') + (S.phase === 'shot' && S.active !== p ? 'lift' : '') })}</div>` : '<div class="slot empty"></div>'; };
  const lineRow = (p, rev) => { const idx = [0, 1, 2, 3, 4]; if (rev) idx.reverse(); return idx.map(i => lineSlotHTML(S, p, i, S.players[p].line[i])).join(''); };
  const selX = st.sel ? SO.find(S, st.sel) : null;
  const opHand = st.mode === 'solo' ? `<div class="ophand" style="background:rgba(255,255,255,.05);border-radius:12px">${handHTML(S, op).replace('class="hand"', 'class="hand small" style="--cw:calc(var(--cwb)*.72);min-height:0"')}</div>` : '';
  return `<div id="game" class="${st.mode}">
<div class="score"><div class="team">${esc(P0.name)} <span class="sp-pill"><i></i>${P0.spirit}</span>${S.active === 0 ? ' <span class="turnmark" title="Vez deste jogador"></span>' : ''}</div>
<div class="gl">${P0.goals}</div><div class="mid"><div class="ph">${S.ot ? 'Prorrogação ' + S.otRound : 'Tempo ' + S.half} · Turno ${S.turn}${S.ot ? '' : '/7'}</div><small>${esc(SO.phaseLabel(S))} · vez de ${esc(A.name)}${SO.isPeaceful(S) ? ' · turno pacífico' : ''}</small></div><div class="gl">${P1.goals}</div>
<div class="team r">${S.active === 1 ? '<span class="turnmark" title="Vez deste jogador"></span> ' : ''}<span class="sp-pill"><i></i>${P1.spirit}</span> ${esc(P1.name)}</div>${fsBtnHTML()}<button class="gmenu" data-gmenu aria-label="Menu da partida" title="Menu da partida">☰</button></div>
<div class="gbody">
<aside class="side detail">${selX ? detailHTML(S.db[selX.x.id], selX.zone === 'hand' && !canSee(selX.p) ? null : selX.x, selX.p) + manualHTML(S, selX) : `<div id="hov">${detailHTML(null)}</div>`}<div class="acts">${S.phase !== 'over' ? '<button class="sm" data-concede>Desistir</button>' : ''}<button class="sm" data-quit>Sair para o menu</button></div></aside>
<div class="center">
${opHand}${sideStrip(S, op, true)}
<div class="pitch"><div class="goal top"><div class="box18"></div>${gkSlot(op)}</div>
<div class="row">${lineRow(op, true)}</div><div class="row">${lineRow(me, false)}</div>
<div class="goal bot"><div class="box18"></div>${gkSlot(me)}</div></div>
${sideStrip(S, me, false)}
${st.handoff ? '' : handHTML(S, me)}
</div>
<div class="panel"><div class="act">${tickerHTML(S)}${selbarHTML(S, selX)}${actHTML(S)}</div><div></div><div class="log">${S.log.map(l => `<div class="${l.cls}">${esc(l.msg)}</div>`).join('')}</div></div>
</div></div>
${st.handoff ? `<div class="handoff"><div><b>Vez de ${esc(S.players[st.viewer].name)}</b><p>Passe o aparelho. O outro jogador não deve olhar.</p><button class="go" data-handoff>Estou pronto ▶</button></div></div>` : ''}`;
}
/* barra da carta selecionada e narração curta: aparecem quando o painel da esquerda some (celular e telas estreitas) */
function selbarHTML(S, selX) {
  if (!selX || (selX.zone === 'hand' && !canSee(selX.p))) return '';
  const c = S.db[selX.x.id], x = selX.x, fighter = c.kind === 'jogador' || c.kind === 'goleiro';
  const info = fighter ? `${x.pb} PB${x.pb !== +c.power ? ` <s>${esc(c.power)}</s>` : ''} · ${esc(c.support)} PF${x.tapped ? ' · deitado' : ''}` : esc(SO.KIND_LABEL[c.kind] + (c.kind === 'tecnica' ? ' · ' + c.cost + ' PF' : c.cost != null && c.cost !== '' ? ' · custo ' + c.cost : ''));
  const man = manualHTML(S, selX) ? '<button class="sm" data-manopen>Ajustes</button>' : '';
  return `<div class="selbar"><div class="sb-t"><b>${esc(c.name)}</b><small>${info}</small></div><button class="sm blue" data-zoom="${esc(c.id)}" data-zuid="${x.uid}">🔍 Ver carta</button>${man}<button class="sm" data-unsel aria-label="Tirar a seleção">✕</button></div>`;
}
function tickerHTML(S) {
  const l = S.log[S.log.length - 1];
  return `<button class="ticker" data-glog title="Ver a narração completa"><span>${l ? esc(l.msg) : ''}</span><b>Narração ▸</b></button>`;
}
function logModal(S) {
  modal(`<h3 class="disp">Narração</h3><div class="log" style="max-height:62vh">${S.log.map(l => `<div class="${l.cls}">${esc(l.msg)}</div>`).join('')}</div><div class="dbtns" style="margin-top:10px"><button class="go" data-close>Fechar</button></div>`, ov => { const g = ov.querySelector('.log'); g.scrollTop = g.scrollHeight; });
}
function gameMenu(S) {
  modal(`<h3 class="disp">Partida</h3>
<div class="gm-list"><button class="blue" id="gmLog">📜 Narração da partida</button><button class="blue" id="gmFs">${fsOn() ? '⤡ Sair da tela cheia' : '⛶ Tela cheia'}</button>
${S.phase !== 'over' ? '<button id="gmConcede">🏳 Desistir</button>' : ''}<button id="gmQuit">◀ Sair para o menu</button></div>
<p class="stats">Toque numa carta para selecionar. Toque duas vezes ou segure o dedo numa carta para ampliar.</p>
<div class="dbtns"><button class="go" data-close>Voltar ao jogo</button></div>`, ov => {
    ov.querySelector('#gmLog').onclick = () => logModal(S);
    ov.querySelector('#gmFs').onclick = () => { closeModal(); toggleFS(); };
    const cc = ov.querySelector('#gmConcede'); if (cc) cc.onclick = () => gameButton({ dataset: { concede: '' } }, S);
    ov.querySelector('#gmQuit').onclick = () => gameButton({ dataset: { quit: '' } }, S);
  });
}
function manualModal(S) {
  const loc = st.sel ? SO.find(S, st.sel) : null; if (!loc) return;
  modal(`<h3 class="disp">${esc(S.db[loc.x.id].name)}</h3>${manualHTML(S, loc)}<div class="dbtns" style="margin-top:12px"><button data-close>Fechar</button></div>`, ov => {
    ov.querySelectorAll('[data-man]').forEach(b => b.onclick = () => { closeModal(); gameButton(b, S_()); });
  });
}
function canSee(p) { return st.mode === 'solo' || p === st.viewer; }
function manualHTML(S, loc) {
  if (!canManual(loc.p) || (loc.zone === 'hand' && !canSee(loc.p))) return '';
  const c = S.db[loc.x.id], fighter = c.kind === 'jogador' || c.kind === 'goleiro', b = (op, label, arg) => `<button class="sm" data-man="${op}" ${arg != null ? `data-arg="${arg}"` : ''}>${label}</button>`;
  const btns = [];
  if (fighter && loc.zone !== 'hand' && loc.zone !== 'discard' && loc.zone !== 'deck') btns.push(b('pb', '+100 PB', 100), b('pb', '−100 PB', -100));
  if (loc.zone === 'line') btns.push(b('tap', loc.x.tapped ? 'Levantar' : 'Deitar'));
  if (loc.zone !== 'discard' && loc.zone !== 'gk') btns.push(b('discard', 'Mandar ao descarte'));
  if (loc.zone !== 'hand' && loc.zone !== 'gk') btns.push(b('hand', 'Voltar à mão'));
  if (c.kind === 'jogador' && loc.zone !== 'bench') btns.push(b('bench', 'Ir ao banco'));
  if (c.kind === 'jogador' && loc.zone !== 'line') btns.push(b('line', 'Ir à linha (grátis)'));
  if (c.kind === 'goleiro' && loc.zone !== 'gk') btns.push(b('gk', 'Assumir o gol'));
  if (loc.zone !== 'deck') btns.push(b('top', 'Topo do deck'));
  return `<h4>Ajustes manuais (para efeitos de texto)</h4><div class="acts">${btns.join('')}</div>`;
}
function actHTML(S) {
  const c = ctrl(), P = c >= 0 ? S.players[c] : null, mine = canAct(c);
  if (S.phase === 'over') {
    const w = S.winner;
    return `<h3 class="disp">${w < 0 ? 'Empate!' : esc(S.players[w].name) + ' venceu!'}</h3><p>Placar final: ${S.players[0].goals} × ${S.players[1].goals}${S.conceded != null ? ` · ${esc(S.players[S.conceded].name)} desistiu` : ''}</p><div class="btns"><button class="go" data-again>Jogar de novo</button><button data-quit>Menu</button></div>`;
  }
  if (!mine) return `<h3 class="disp">Vez de ${esc(P.name)}</h3><p>${st.humans[c] ? 'Aguardando o outro jogador…' : 'A IA está pensando…'}</p>${S.cb ? versusHTML(S) : ''}`;
  const who = st.mode === 'solo' ? `<p class="who"><b>Você joga como ${esc(P.name)}.</b></p>` : '';
  const sel = st.sel ? SO.find(S, st.sel) : null;
  if (S.pending && S.pending.length && S.pending[0].p === c && S.pending[0].kind === 'repeat') {
    const pd = S.pending[0];
    return `<h3 class="disp">${esc(pd.why)}</h3>${who}<p>Quer descartar mais uma carta do topo do baralho? Se for um Jogador, +${pd.v} PB. Restam <b>${pd.left}</b> uso(s).</p><div class="btns"><button class="hot" data-rep="1">Descartar do topo</button><button data-rep="0">Parar</button></div>${S.cb ? versusHTML(S) : ''}`;
  }
  if (S.pending && S.pending.length && S.pending[0].p === c && S.pending[0].kind === 'buff') {
    const pd = S.pending[0], ok = sel && SO.buffOptions(S, pd).some(y => y.uid === sel.x.uid);
    return `<h3 class="disp">Escolher jogador</h3>${who}<p>Efeito de <b>${esc(pd.why)}</b>: clique num jogador <b>${esc(pd.w)}</b> seu na linha para ganhar <b>+${pd.v} PB</b> neste turno.</p><div class="btns"><button class="hot" data-do="pbuff" ${ok ? '' : 'disabled'}>${ok ? 'Dar +' + pd.v + ' PB a ' + esc(S.db[sel.x.id].name) : 'Escolha um jogador'}</button></div>${S.cb ? versusHTML(S) : ''}`;
  }
  if (S.pending && S.pending.length && S.pending[0].p === c && S.pending[0].kind === 'tutor') {
    const pd = S.pending[0], seen = new Set(), opts = SO.tutorOptions(S, c, pd.f || pd.w).filter(x => !seen.has(x.id) && seen.add(x.id));
    return `<h3 class="disp">Buscar no baralho</h3>${who}<p>Efeito de <b>${esc(pd.why)}</b>: escolha 1 carta para colocar na mão. Depois o baralho é embaralhado.</p><div class="btns">${opts.map(x => { const cd = S.db[x.id]; return `<button class="blue" data-tutor="${x.uid}">${esc(cd.name)} · ${cd.kind === 'tecnica' ? esc(cd.cost) + ' PF' : 'custo ' + esc(cd.cost) + (cd.kind === 'jogador' ? ' · ' + esc(cd.power) + ' PB' : '')}</button>`; }).join('')}</div>`;
  }
  if (S.pending && S.pending.length && S.pending[0].p === c && S.pending[0].kind === 'bench') {
    const pd = S.pending[0], ok = sel && sel.p === c && sel.zone === 'line';
    return `<h3 class="disp">Mover para o banco</h3>${who}<p>Efeito de <b>${esc(pd.why)}</b>: escolha <b>1</b> jogador seu da linha para ir ao banco (clique nele).</p><div class="btns"><button class="hot" data-do="pbench" ${ok ? '' : 'disabled'}>${ok ? 'Mover ' + esc(S.db[sel.x.id].name) : 'Escolha um jogador'}</button></div>${S.cb ? versusHTML(S) : ''}`;
  }
  if (S.pending && S.pending.length && S.pending[0].p === c) {
    const pd = S.pending[0], need = Math.min(pd.n, P.hand.filter(h => !pd.filter || SO.costOk(S, h, pd.filter)).length);
    const what = pd.filter ? `${pd.filter.kind === 'jogador' ? 'Jogador(es)' : 'Técnica(s)'} ${pd.filter.el || ''}` : 'carta(s)';
    return `<h3 class="disp">${pd.filter ? 'Descartar' : 'Descarte forçado'}</h3>${who}<p>Efeito de <b>${esc(pd.why)}</b>: escolha <b>${need}</b> ${esc(what)} da sua mão para descartar (clique na mão).</p><div class="btns"><button class="hot" data-do="pdiscard" ${st.disc.length === need ? '' : 'disabled'}>Descartar ${st.disc.length}/${need}</button></div>${S.cb ? versusHTML(S) : ''}`;
  }
  switch (S.phase) {
    case 'prep': {
      let btn = '';
      if (sel && sel.p === c && (sel.zone === 'hand' || sel.zone === 'bench')) {
        const cd = S.db[sel.x.id], wb = SO.canBench(S, c, sel.x.uid), wd = SO.canDeploy(S, c, sel.x.uid), wt = SO.canTactic(S, c, sel.x.uid);
        if (sel.zone === 'hand' && (cd.kind === 'jogador' || cd.kind === 'treinador')) btn += `<button data-do="bench" ${wb ? `disabled title="${esc(wb)}"` : ''}>Baixar ao banco (grátis)</button>`;
        if (cd.kind === 'jogador') btn += `<button class="blue" data-do="deploy" ${wd ? `disabled title="${esc(wd)}"` : ''}>Escalar à linha (${SO.deployCost(S, c, sel)} Espírito)</button>`;
        if (sel.zone === 'hand' && cd.kind === 'goleiro' && SO.parsePlayer(cd).evolveGk) { const we = SO.canEvolveGk(S, c, sel.x.uid); btn += `<button class="blue" data-do="evolve" ${we ? `disabled title="${esc(we)}"` : ''}>Trocar o goleiro por esta carta</button>`; if (we) btn += `<p class="stats">${esc(we)}</p>`; }
        if (cd.kind === 'tatica') btn += `<button class="blue" data-do="tactic" ${wt ? `disabled title="${esc(wt)}"` : ''}>Jogar Tática (${esc(cd.cost)} Espírito)</button>`;
        const why = [cd.kind === 'jogador' ? wd : '', sel.zone === 'hand' ? wb : ''].filter(Boolean)[0];
        if (why && btn) btn += `<p class="stats">${esc(why)}</p>`;
        if (cd.kind === 'tecnica') btn += '<p class="stats">Técnicas são usadas durante o combate ou o chute.</p>';
      }
      return `<h3 class="disp">Fase de Preparação</h3>${who}<p>Você tem <b>${P.spirit} Espírito</b>. Clique numa carta da mão ou do banco; depois use os botões ou clique num lugar vazio (amarelo).</p>
<div class="btns">${btn}</div>${(() => { const pa = SO.prepAbilities(S, c); return pa.length ? `<div class="btns">${pa.map(a => `<button class="blue" data-prepab="${a.uid}" data-idx="${a.idx}">${esc(a.name)}: ${a.kind === 'bench' ? 'deitar e levar 1 jogador do banco à linha' : esc(SO.costText(a.a)) + ' → +' + a.a.v + ' PB'}</button>`).join('')}</div>` : ''; })()}<div class="btns"><button class="go" data-do="toattack">${SO.isPeaceful(S) ? 'Encerrar turno pacífico ▶' : 'Ir para a Fase de Ataque ▶'}</button></div>`;
    }
    case 'attack': case 'block': {
      const atk = S.phase === 'attack';
      const tot = !atk ? SO.totals(S) : null;
      return `<h3 class="disp">${atk ? 'Declare o ataque' : 'Bloqueio'}</h3>${who}
${tot ? `<p>Ataque adversário: <b>${tot.att.total} PB</b>.</p>` : ''}
<p>Clique no ${atk ? 'Atacante ou Meio-campo' : 'Defensor ou Meio-campo'} principal (em pé). Depois clique nos vizinhos para ajudar (opcional).</p>
${!atk && S.cb.gkPre ? `<p>O goleiro <b>${esc(S.db[P.gk.id].name)}</b> vai participar do bloqueio (+${P.gk.pb} PB). Escolha defensores para bloquear junto, ou bloqueie só com ele.</p>` : ''}
<div class="btns"><button class="hot" data-do="${atk ? 'declare' : 'block'}" ${st.pick.main == null ? 'disabled' : ''}>${atk ? 'Atacar!' : 'Bloquear!'} ${st.pick.main != null ? '(' + pickTotal(S) + ' PB)' : ''}</button>
${!atk && S.cb.gkPre ? `<button class="hot" data-do="gkblock">Bloquear só com o goleiro</button>` : `<button data-do="${atk ? 'skip' : 'noblock'}">${atk ? 'Não atacar' : 'Recusar bloqueio'}</button>`}
${atk ? '' : SO.abilities(S, c).filter(a => a.a.effect === 'gkJoin').map(a => `<button class="blue" data-abil="${a.uid}" data-idx="${a.idx}" title="${esc(SO.costText(a.a))}">${esc(a.name)} [${esc(a.a.name)}] (entrar no bloqueio)</button>`).join('')}</div>`;
    }
    case 'kick': {
      const cands = SO.kickCands(S).map(u => SO.find(S, u));
      return `<h3 class="disp">Fase de Chute${S.cb.extra ? ' extra' : ''}</h3>${who}<p>Quem vai chutar? Só o PB do chutador conta, mais as Técnicas de Chute.</p>
<div class="btns">${cands.map(l => `<button class="hot" data-kick="${l.x.uid}">${esc(S.db[l.x.id].name)} (${l.x.pb + SO.contPB(S, l.x)} PB)</button>`).join('')}</div>`;
    }
    case 'combat': case 'shot': {
      const techs = P.hand.filter(x => S.db[x.id].kind === 'tecnica' && !SO.canTech(S, c, x.uid));
      const tacts = P.hand.filter(x => S.db[x.id].kind === 'tatica' && !SO.canTactic(S, c, x.uid));
      const abil = SO.abilities(S, c);
      const side = SO.sideOf(S, c);
      return `<h3 class="disp">${S.phase === 'combat' ? 'Combate' : 'Duelo final'}</h3>${who}${versusHTML(S)}
<p><b>${esc(P.name)}</b>, sua vez de responder. ${S.cb.passes ? 'O adversário passou: se você passar, o resultado fica assim.' : ''}</p>
<div class="btns">${techs.map(x => { const cd = S.db[x.id], fx = SO.parseTech(cd); return `<button class="blue" data-tech="${x.uid}">${esc(cd.name)} · ${fx.pf} PF</button>`; }).join('')}
${abil.map(a => `<button class="blue" data-abil="${a.uid}" data-idx="${a.idx}" title="${esc(SO.costText(a.a))}">${esc(a.name)} [${esc(a.a.name)}] ${a.a.effect === 'twist' ? '(revelar topo)' : a.a.effect === 'join' ? '(entrar no combate)' : a.a.effect === 'gkJoin' ? '(entrar na defesa)' : a.a.effect === 'gkAtk' ? '(goleiro entra no ataque)' : a.a.effect === 'joinAdj' ? '(vizinho entra no ataque)' : a.a.fromDiscard ? '(+PB do descartado)' : '+' + a.a.v}</button>`).join('')}
${tacts.map(x => `<button data-tactic="${x.uid}">Tática: ${esc(S.db[x.id].name)}</button>`).join('')}</div>
<div class="btns"><button class="go" data-do="pass">Passar</button><button class="sm" data-mod="${side}" data-v="100">+100 meu lado</button><button class="sm" data-mod="${side}" data-v="-100">−100 meu lado</button><button class="sm" data-mod="${1 - side}" data-v="-100">−100 adversário</button></div>
${!techs.length && !abil.length ? '<p class="stats">Nenhuma Técnica ou habilidade disponível agora.</p>' : ''}
${(() => { const bl = P.hand.filter(x => S.db[x.id].kind === 'tecnica' && SO.canTech(S, c, x.uid)).map(x => [S.db[x.id].name, SO.canTech(S, c, x.uid)]).filter(([, w]) => !/^Técnica de /.test(w)); return bl.length ? `<p class="stats">Indisponíveis agora: ${bl.map(([n, w]) => `<b>${esc(n)}</b>: ${esc(w)}`).join(' · ')}</p>` : ''; })()}`;
    }
    case 'discard': {
      const need = P.hand.length - SO.R.HAND_LIMIT;
      return `<h3 class="disp">Limite de mão</h3>${who}<p>Você tem ${P.hand.length} cartas. Selecione <b>${need}</b> para descartar (clique na mão).</p><div class="btns"><button class="hot" data-do="discard" ${st.disc.length === need ? '' : 'disabled'}>Descartar ${st.disc.length}/${need}</button></div>`;
    }
  }
  return '';
}
function pickTotal(S) {
  const p = S.phase === 'attack' ? S.active : 1 - S.active, L = S.players[p].line;
  const gk = S.phase === 'block' && S.cb && S.cb.gkPre && S.players[p].gk ? S.players[p].gk.pb : 0;
  return gk + [st.pick.main, ...st.pick.helpers].reduce((s, i) => s + (L[i] ? L[i].pb + SO.contPB(S, L[i]) : 0), 0);
}
function versusHTML(S) {
  const T = SO.totals(S); if (!T) return '';
  const li = items => items.length ? `<ul class="items">${items.map(i => `<li>${i.v > 0 ? '+' : ''}${i.v} ${esc(i.why)}</li>`).join('')}</ul>` : '';
  const sh = S.cb.stage === 'shot';
  return `<div class="versus"><div><span class="n a">${T.att.total}</span><small>${sh ? 'Chute' : 'Ataque'} (base ${T.att.base})</small></div><b class="disp" style="font-size:24px">VS</b><div><span class="n d">${T.def.total}</span><small>${sh ? 'Goleiro' : 'Bloqueio'} (base ${T.def.base})</small></div></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${li(T.att.items) || '<span></span>'}${li(T.def.items) || '<span></span>'}</div>
<p class="stats">${T.attWins ? 'Agora o ataque vence.' : T.att.total === T.def.total ? 'Empate: se ficar assim, vai para a Chance de Ouro.' : 'Agora a defesa vence.'}</p>`;
}

/* ---------- eventos ---------- */
function onGameClick(e) {
  const S = S_(), t = e.target;
  const btn = t.closest('button');
  if (btn) return gameButton(btn, S);
  const slot = t.closest('[data-slot]');
  if (slot && st.sel) {
    const p = +slot.dataset.p, i = +slot.dataset.i, z = slot.dataset.slot;
    const r = z === 'line' ? SO.doDeploy(S, p, st.sel, i) : SO.doBench(S, p, st.sel, i);
    if (r) toast(r); else st.sel = null; return renderGame();
  }
  const pile = t.closest('[data-pile]'); if (pile) return pileModal(+pile.dataset.p, pile.dataset.pile);
  const cEl = t.closest('[data-uid]');
  if (!cEl) { if (st.sel && !t.closest('.side,.act,.log')) { st.sel = null; renderGame(); } return; }
  const uid = cEl.dataset.uid, loc = SO.find(S, uid); if (!loc) return;
  if (loc.zone === 'hand' && !canSee(loc.p)) return;
  const now = Date.now();
  if (st.lastClick && st.lastClick.uid === uid && now - st.lastClick.t < 400) { st.lastClick = null; return zoomFrom(cEl); }
  st.lastClick = { uid, t: now };
  if (S.phase === 'discard' || S.phase === 'attack' || (S.pending && S.pending.length) || S.phase === 'block') { /* cliques de seleção continuam abaixo */ }
  else if (st.sel === uid) { renderGame(); return; }
  const c = ctrl();
  if ((S.phase === 'attack' || S.phase === 'block') && loc.zone === 'line' && canAct(c) && loc.p === c) {
    const i = loc.i;
    if (st.pick.main === i) st.pick = { main: null, helpers: [] };
    else if (st.pick.helpers.includes(i)) st.pick.helpers = st.pick.helpers.filter(h => h !== i);
    else if (st.pick.main != null && eligiblePick(S, loc.p, i)) st.pick.helpers.push(i);
    else { st.pick = { main: null, helpers: [] }; if (eligiblePick(S, loc.p, i)) st.pick.main = i; }
  }
  const pend = S.pending && S.pending.length ? S.pending[0] : null;
  if (pend && loc.zone === 'hand' && loc.p === pend.p && canAct(pend.p)) {
    st.disc = st.disc.includes(uid) ? st.disc.filter(u => u !== uid) : (st.disc.length < pend.n && (!pend.filter || SO.costOk(S, loc.x, pend.filter)) ? [...st.disc, uid] : st.disc);
  } else if (S.phase === 'discard' && loc.zone === 'hand' && loc.p === S.active && canAct(S.active)) {
    st.disc = st.disc.includes(uid) ? st.disc.filter(u => u !== uid) : [...st.disc, uid];
  }
  st.sel = uid;
  renderGame();
}
function gameButton(b, S) {
  const d = b.dataset, c = ctrl(); st.lastClick = null;
  let r = '';
  if (d.concede != null) {
    const who = st.mode === 'ai' ? (st.humans[0] ? 0 : 1) : st.mode === 'online' ? st.viewer : (ctrl() >= 0 ? ctrl() : S.active);
    return confirmBox(`${S.players[who].name}: desistir da partida? ${S.players[1 - who].name} vence.`, 'Desistir', () => { stopAI(); SO.concede(S, who); renderGame(); });
  }
  if (d.quit != null) return confirmBox(st.mode === 'online' ? 'Sair da partida? A conexão com seu amigo será encerrada.' : 'Sair da partida e voltar ao menu?', 'Sair', () => { if (st.mode === 'online') netClose(); go('menu'); });
  if (d.again != null) return st.mode === 'online' ? netAgain() : startGame();
  if (d.handoff != null) { st.handoff = false; return renderGame(); }
  if (d.gmenu != null) return gameMenu(S);
  if (d.glog != null) return logModal(S);
  if (d.manopen != null) return manualModal(S);
  if (d.unsel != null) { st.sel = null; return renderGame(); }
  if (d.sp) { SO.spiritManual(S, +d.sp, +d.v); return renderGame(); }
  if (d.draw) { SO.drawManual(S, +d.draw); return renderGame(); }
  if (d.man) { const ml = st.sel && SO.find(S, st.sel); if (!ml) { st.sel = null; return renderGame(); } r = SO.manual(S, ml.p, d.man, st.sel, d.arg != null ? +d.arg : undefined); if (r) toast(r); if (['discard', 'top'].includes(d.man)) st.sel = null; return renderGame(); }
  if (!canAct(c)) return;
  if (d.do === 'bench') r = SO.doBench(S, c, st.sel);
  else if (d.do === 'evolve') r = SO.doEvolveGk(S, c, st.sel);
  else if (d.do === 'deploy') r = SO.doDeploy(S, c, st.sel);
  else if (d.do === 'tactic') r = SO.doTactic(S, c, st.sel);
  else if (d.do === 'toattack') { SO.toAttack(S); st.sel = null; st.pick = { main: null, helpers: [] }; }
  else if (d.do === 'declare') { r = SO.declare(S, st.pick.main, st.pick.helpers); if (!r) st.pick = { main: null, helpers: [] }; }
  else if (d.do === 'skip') SO.skipAttack(S);
  else if (d.do === 'block') { r = SO.block(S, st.pick.main, st.pick.helpers); if (!r) st.pick = { main: null, helpers: [] }; }
  else if (d.do === 'noblock') SO.noBlock(S);
  else if (d.do === 'gkblock') r = SO.block(S, null);
  else if (d.do === 'pass') SO.pass(S, c);
  else if (d.tutor) r = SO.pendingTutor(S, d.tutor);
  else if (d.rep != null) r = SO.pendingRepeat(S, d.rep === '1');
  else if (d.prepab) {
    const pa = SO.prepAbilities(S, c).find(a => a.uid === d.prepab && a.idx === +d.idx); if (!pa) return;
    if (pa.kind === 'bench') { const list = SO.prepBenchCands(S, c, pa.uid); if (list.length > 1) return pickModal(S, pa.name, 'Escolha o jogador do banco que vai para a linha', list, u => SO.doPrepAbility(S, c, pa.uid, pa.idx, [u])); r = SO.doPrepAbility(S, c, pa.uid, pa.idx); }
    else { const list = S.players[c].hand.filter(h => SO.costOk(S, h, pa.a.cost)); return pickModal(S, pa.name, 'Escolha a carta da mão para descartar', list, u => SO.doPrepAbility(S, c, pa.uid, pa.idx, [u])); }
  }
  else if (d.do === 'pbuff') { r = SO.pendingBuff(S, st.sel); if (!r) st.sel = null; }
  else if (d.do === 'pbench') { r = SO.pendingBench(S, st.sel); if (!r) st.sel = null; }
  else if (d.do === 'pdiscard') { r = SO.pendingDiscard(S, st.disc); st.disc = []; }
  else if (d.do === 'discard') { r = SO.discardHand(S, st.disc); st.disc = []; }
  else if (d.kick) r = SO.kick(S, d.kick);
  else if (d.tech) { const tg = SO.techTargets(S, c, d.tech); if (tg && tg.list.length > 1) return chooseTarget(S, c, d.tech, tg); r = SO.doTech(S, c, d.tech); }
  else if (d.tactic) r = SO.doTactic(S, c, d.tactic);
  else if (d.abil) {
    const ab = SO.abilities(S, c).find(a => a.uid === d.abil && a.idx === +d.idx);
    if (ab && (ab.a.cost.t === 'discard' || ab.a.cost.t === 'under')) return chooseCost(S, c, ab);
    r = SO.doAbility(S, c, d.abil, +d.idx);
  }
  else if (d.mod != null) SO.manualMod(S, c, +d.mod, +d.v);
  if (r) toast(r);
  if (['bench', 'deploy', 'tactic', 'evolve'].includes(d.do) && !r) st.sel = null;
  renderGame();
}
function chooseCost(S, p, ab) {
  const P = S.players[p], a = ab.a, n = a.cost.n || 1;
  const elig = P.hand.filter(h => SO.costOk(S, h, a.cost));
  const picked = [];
  modal(`<h3 class="disp">${esc(ab.name)} [${esc(a.name)}]</h3><p>Custo: ${esc(SO.costText(a))}. Escolha ${n} carta(s) da mão.</p>
<div class="mgrid">${elig.map(x => cardHTML(S.db[x.id], { x, nozoom: true, attrs: `data-pk="${x.uid}"` })).join('')}</div>
<div class="dbtns" style="margin-top:10px"><button class="go" id="pkOk" disabled>Confirmar</button><button data-close>Cancelar</button></div>`, ov => {
    ov.querySelectorAll('[data-pk]').forEach(el => el.onclick = () => {
      const u = el.dataset.pk; const i = picked.indexOf(u);
      if (i >= 0) picked.splice(i, 1); else { if (picked.length >= n) picked.shift(); picked.push(u); }
      ov.querySelectorAll('[data-pk]').forEach(e2 => e2.classList.toggle('sel', picked.includes(e2.dataset.pk)));
      ov.querySelector('#pkOk').disabled = picked.length !== n;
    });
    ov.querySelector('#pkOk').onclick = () => {
      closeModal();
      if (a.effect === 'joinAdj') { const list = SO.joinAdjCands(S, p, ab.uid); if (list.length > 1) return pickModal(S, ab.name, 'Escolha o jogador adjacente que entra no ataque', list, u => SO.doAbility(S, p, ab.uid, ab.idx, [...picked, u])); }
      const r = SO.doAbility(S, p, ab.uid, ab.idx, picked); if (r) toast(r); renderGame();
    };
  });
}
function pickModal(S, title, label, list, fn) {
  let picked = null;
  modal(`<h3 class="disp">${esc(title)}</h3><p>${esc(label)}.</p>
<div class="mgrid">${list.map(x => `<div>${cardHTML(S.db[x.id], { x: { ...x, tapped: false }, nozoom: true, attrs: `data-pk="${x.uid}"` })}</div>`).join('')}</div>
<div class="dbtns" style="margin-top:10px"><button class="go" id="pkOk" disabled>Confirmar</button><button data-close>Cancelar</button></div>`, ov => {
    ov.querySelectorAll('[data-pk]').forEach(el => el.onclick = () => { picked = el.dataset.pk; ov.querySelectorAll('[data-pk]').forEach(e2 => e2.classList.toggle('sel', e2.dataset.pk === picked)); ov.querySelector('#pkOk').disabled = false; });
    ov.querySelector('#pkOk').onclick = () => { const r = fn(picked); closeModal(); if (r) toast(r); renderGame(); };
  });
}
function chooseTarget(S, p, uid, tg) {
  const cd = S.db[S.players[p].hand.find(h => h.uid === uid).id];
  let picked = null;
  modal(`<h3 class="disp">${esc(cd.name)}</h3><p>${esc(tg.label)}.</p>
<div class="mgrid">${tg.list.map(x => cardHTML(S.db[x.id], { x: { ...x, tapped: false }, nozoom: true, attrs: `data-pk="${x.uid}"` }) + `<div class="stats" style="text-align:center">${x.pb} PB</div>`).map(h => `<div>${h}</div>`).join('')}</div>
<div class="dbtns" style="margin-top:10px"><button class="go" id="pkOk" disabled>Confirmar</button><button data-close>Cancelar</button></div>`, ov => {
    ov.querySelectorAll('[data-pk]').forEach(el => el.onclick = () => {
      picked = el.dataset.pk;
      ov.querySelectorAll('[data-pk]').forEach(e2 => e2.classList.toggle('sel', e2.dataset.pk === picked));
      ov.querySelector('#pkOk').disabled = false;
    });
    ov.querySelector('#pkOk').onclick = () => { const r = SO.doTech(S, p, uid, [picked]); closeModal(); if (r) toast(r); renderGame(); };
  });
}
function pileModal(p, pile) {
  const S = S_(), P = S.players[p], own = canManual(p);
  if (pile === 'deck' && !own) return toast(`Deck de ${P.name}: ${P.deck.length} cartas.`);
  const list = pile === 'deck' ? P.deck : [...P.discard].reverse();
  modal(`<h3 class="disp">${pile === 'deck' ? 'Deck' : 'Descarte'} de ${esc(P.name)} (${list.length})</h3>
${own ? `<p class="stats">${pile === 'deck' ? 'Use para efeitos de busca: clique numa carta para colocá-la na mão. Depois embaralhe.' : 'Clique numa carta para devolvê-la à mão (para efeitos de recuperação).'}</p>` : ''}
<div class="mgrid">${list.map(x => cardHTML(S.db[x.id], { x, nozoom: true, attrs: own ? `data-pk="${x.uid}"` : '' })).join('') || '<p>Vazio.</p>'}</div>
<div class="dbtns" style="margin-top:10px">${own && pile === 'deck' ? '<button class="blue" id="shf">Embaralhar</button>' : ''}<button data-close>Fechar</button></div>`, ov => {
    ov.querySelectorAll('[data-pk]').forEach(el => el.onclick = () => { SO.manual(S, p, 'hand', el.dataset.pk); closeModal(); renderGame(); });
    const sh = ov.querySelector('#shf'); if (sh) sh.onclick = () => { SO.shuffleDeck(S, p); closeModal(); renderGame(); };
  });
}

/* ---------- eventos gerais ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  const zb = t.closest('[data-zoom]'); if (zb) { e.stopPropagation(); return zoomFrom(zb); }
  if ($('#modal') && $('#modal').contains(t)) return;
  if (t.closest('[data-fs]')) return toggleFS();
  const nav = t.closest('[data-nav]');
  if (nav) {
    const n = nav.dataset.nav;
    if (n === 'menu') return go('menu');
    if (n === 'rules') return go('rules');
    if (n === 'decks') return openDecks(st.edit ? st.edit.id : null);
    if (n === 'online') return openLobby();
    const valid = st.decks.find(d => SO.validateDeck(d, DB).ok) || st.decks[0];
    const valid2 = st.decks.find(d => d !== valid && SO.validateDeck(d, DB).ok);
    st.setup = { mode: n, names: n === 'ai' ? ['Você', 'IA'] : ['Jogador 1', 'Jogador 2'], deck: [valid && valid.id, (valid2 || valid) && (valid2 || valid).id], first: -1 };
    return go('setup');
  }
  if (st.screen === 'setup') { if (t.closest('[data-start]')) startGame(); return; }
  if (st.screen === 'lobby') return lobbyClick(t);
  if (st.screen === 'game') return onGameClick(e);
  if (st.screen === 'decks') return decksClick(t);
});
function decksClick(t) {
  const tb = t.closest('[data-dktab]'); if (tb) { st.dkTab = tb.dataset.dktab; render(); window.scrollTo(0, 0); return; }
  const b = t.closest('[data-add],[data-addb],[data-rem],[data-dsave],[data-dnew],[data-ddup],[data-ddel],[data-dexp],[data-dimp],[data-dbimp],[data-dbexp],[data-dbreset]');
  if (!b) return; const d = b.dataset, E = st.edit;
  if (d.add || d.addb) return addCard(d.add || d.addb, 1);
  if (d.rem) return addCard(d.rem, -1);
  if (d.dsave != null) {
    E.updatedAt = Date.now(); const i = st.decks.findIndex(x => x.id === E.id);
    if (i >= 0) st.decks[i] = JSON.parse(JSON.stringify(E)); else st.decks.push(JSON.parse(JSON.stringify(E)));
    saveDecks(); st.dirty = false; toast('Deck salvo.'); return renderKeepScroll();
  }
  const leave = fn => st.dirty ? confirmBox('Há mudanças não salvas neste deck. Continuar mesmo assim?', 'Continuar', fn) : fn();
  if (d.dnew != null) return leave(() => { st.edit = { id: uidD(), name: 'Novo deck', gk: null, cards: {} }; st.dirty = true; render(); });
  if (d.ddup != null) { st.edit = { ...JSON.parse(JSON.stringify(E)), id: uidD(), name: E.name + ' (cópia)' }; st.dirty = true; return render(); }
  if (d.ddel != null) return confirmBox(`Excluir o deck "${E.name}"?`, 'Excluir', () => { st.decks = st.decks.filter(x => x.id !== E.id); saveDecks(); openDecks(); });
  if (d.dexp != null) return exportBox('Exportar deck', deckToExport(E), (E.name || 'deck').replace(/[^\w\-]+/g, '_') + '.json');
  if (d.dimp != null) return importBox('Importar deck', 'Aceita o JSON exportado aqui ou o formato do Editor de cartas (<code>{name, cards:{id:cópias}, gk}</code>). Também aceita uma lista de decks.', o => {
    const arr = Array.isArray(o) ? o : (o.decks || [o]); const got = arr.map(deckFromImport);
    st.decks.push(...got); saveDecks(); st.edit = JSON.parse(JSON.stringify(got[0])); st.dirty = false; toast(`${got.length} deck(s) importado(s).`); render();
  });
  if (d.dbexp != null) return exportBox('Exportar base de cartas', { formato: 'super-onze-tcg/cartas', versao: 1, exportadoEm: new Date().toISOString(), cartas: Object.values(DB) }, 'cartas.json');
  if (d.dbimp != null) return importBox('Importar cartas do Editor', 'No Editor de cartas, clique em <b>⚽ Enviar ao jogo</b> (ou <b>Copiar para o jogo</b>) e traga o arquivo ou o texto para cá. Também aceita qualquer JSON exportado pelo editor (<code>{"formato":"super-onze-tcg/cartas","cartas":[...]}</code>). As cartas novas são adicionadas, as que têm o mesmo id são atualizadas e ficam salvas neste navegador.', async o => {
    const nw = cardsFromJSON(o), upd = Object.keys(nw).filter(id => DB[id]).length; DB = { ...DB, ...nw }; st.dbSource = 'imported';
    try { await idb.set('cards', DB); } catch (e) { toast('Base carregada só nesta sessão (o navegador bloqueou o armazenamento).'); }
    toast(`${Object.keys(nw).length - upd} carta(s) nova(s), ${upd} atualizada(s).`); prefitAll(); render();
  });
  if (d.dbreset != null) return confirmBox('Voltar à base original de cartas? As cartas importadas serão esquecidas.', 'Voltar', async () => { DB = { ...BASE_DB }; st.dbSource = 'original'; try { await idb.del('cards'); } catch (e) { } render(); });
}
document.addEventListener('input', e => {
  const t = e.target;
  if (st.screen === 'decks') {
    if (t.id === 'fq') { st.filt.q = t.value; const pos = t.selectionStart; renderKeepScroll(); const n = $('#fq'); n.focus(); n.setSelectionRange(pos, pos); }
    if (t.id === 'dname') { st.edit.name = t.value; st.dirty = true; }
  }
  if (st.screen === 'setup' && t.dataset.sn != null) st.setup.names[+t.dataset.sn] = t.value;
  if (st.screen === 'lobby') lobbyInput(t);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (st.screen === 'decks') {
    if (t.id === 'fk') st.filt.kind = t.value; if (t.id === 'fe') st.filt.el = t.value; if (t.id === 'fs') st.filt.school = t.value;
    if (t.dataset.gk) { st.edit.gk = t.dataset.gk; st.dirty = true; }
    if (t.id === 'dsel') { const id = t.value; const fn = () => openDecks(id); return st.dirty ? confirmBox('Há mudanças não salvas. Trocar de deck mesmo assim?', 'Trocar', fn) : fn(); }
    if (t.id !== 'dname' && t.id !== 'fq') renderKeepScroll();
  }
  if (st.screen === 'setup') {
    if (t.dataset.sd != null) st.setup.deck[+t.dataset.sd] = t.value;
    if (t.id === 'first') st.setup.first = +t.value;
    if (t.id === 'hide') st.hideHands = t.checked;
    render();
  }
});
document.addEventListener('mouseover', e => {
  if (st.screen !== 'game' && st.screen !== 'decks') return;
  const el = e.target.closest('[data-cid]'); if (!el) return;
  if (st.screen === 'game') {
    const h = $('#hov'); if (!h) return; const S = S_(); const u = el.dataset.uid; const loc = u ? SO.find(S, u) : null;
    if (loc && loc.zone === 'hand' && !canSee(loc.p)) return;
    h.innerHTML = detailHTML(DB[el.dataset.cid] || S.db[el.dataset.cid], loc ? loc.x : null);
  }
});
document.addEventListener('dblclick', e => {
  if ($('#modal') || st.screen !== 'game') return;
  const el = e.target.closest('[data-cid]'); if (el && !el.classList.contains('back')) zoomFrom(el);
});
document.addEventListener('keydown', e => {
  if ((e.key === 'z' || e.key === 'Z') && !$('#modal') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    const el = [...document.querySelectorAll('[data-cid]:hover')].pop(); if (el) zoomFrom(el);
  }
});
document.addEventListener('contextmenu', e => {
  if (Date.now() - TOUCH.last < 1200) { if (e.target.closest('[data-cid]')) e.preventDefault(); return; }
  if (st.screen === 'game') { const el = e.target.closest('[data-cid]'); if (el) { e.preventDefault(); return zoomFrom(el); } }
  if (st.screen === 'decks') { const el = e.target.closest('[data-add]'); if (el) { e.preventDefault(); addCard(el.dataset.add, -1); } }
});
/* toque longo numa carta amplia (celular e tablet) */
const TOUCH = { last: 0, lp: null };
document.addEventListener('touchstart', e => {
  TOUCH.last = Date.now();
  if (e.touches.length !== 1 || $('#modal')) { TOUCH.lp = null; return; }
  const el = e.target.closest('[data-cid]'); if (!el || el.classList.contains('back') || el.closest('.drow')) { TOUCH.lp = null; return; }
  const t = e.touches[0], lp = { x: t.clientX, y: t.clientY, fired: false };
  lp.timer = setTimeout(() => { lp.fired = true; zoomFrom(el); try { navigator.vibrate && navigator.vibrate(15); } catch (er) { } }, 480);
  TOUCH.lp = lp;
}, { passive: true });
document.addEventListener('touchmove', e => { const lp = TOUCH.lp; if (!lp) return; const t = e.touches[0]; if (Math.abs(t.clientX - lp.x) > 10 || Math.abs(t.clientY - lp.y) > 10) { clearTimeout(lp.timer); TOUCH.lp = null; } }, { passive: true });
document.addEventListener('touchend', e => { TOUCH.last = Date.now(); const lp = TOUCH.lp; if (!lp) return; clearTimeout(lp.timer); TOUCH.lp = null; if (lp.fired && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('touchcancel', () => { const lp = TOUCH.lp; if (lp) clearTimeout(lp.timer); TOUCH.lp = null; }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); if (st.screen === 'game') { st.sel = null; st.pick = { main: null, helpers: [] }; renderGame(); } } });

/* ---------- ON-LINE (PeerJS: os dois navegadores conversam direto; o serviço público só apresenta um ao outro) ---------- */
const NET_PREFIX = 'superonze11-', NET_PROTO = 1, LS_NICK = 'so11.nick', LS_NDECK = 'so11.ndeck';
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const NET = { peer: null, conn: null, role: null, code: '', status: '', err: '', guest: null, game: null, acts: [], replaying: false,
  token: store.get('so11.ntoken', '') || (() => { const t = Math.random().toString(36).slice(2); store.set('so11.ntoken', t); return t; })(), lastRx: 0, ping: null, lost: false, joinCode: '', retry: null, closing: false };
function netReady() { return typeof window.Peer === 'function' && typeof window.RTCPeerConnection === 'function' && !netSandboxed(); }
function netSandboxed() { return /claudeusercontent|claude\.ai|claude\.site/.test(location.hostname) || location.origin === 'null' && window.top !== window; }
function netStateHash(S) {
  let s = S.phase + '|' + S.turn + '|' + S.half + '|' + S.active + '|' + S.log.length;
  for (const P of S.players) s += '|' + P.spirit + ',' + P.goals + ',' + P.deck.length + ',' + P.hand.map(x => x.uid).join('.') + ',' + P.discard.length + ',' + P.line.map(x => x ? x.uid + (x.tapped ? 't' : '') + x.pb : '-').join('.') + ',' + P.bench.map(x => x ? x.uid : '-').join('.') + ',' + (P.gk ? P.gk.uid + P.gk.pb : '');
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h;
}
function netSend(m) { try { if (NET.conn && NET.conn.open) NET.conn.send(m); } catch (e) { } }
/* chamada de uma função do motor que muda a partida */
function netCall(k, f, a) {
  if (st.mode !== 'online' || NET.replaying || !st.S || a[0] !== st.S) return f.apply(SO_RAW, a);
  const args = JSON.parse(JSON.stringify(a.slice(1), (key, v) => v === undefined ? null : v));
  if (NET.role === 'host') return netApply({ fn: k, args, from: 0 });
  if (!NET.conn || !NET.conn.open) { toast('Sem conexão com o anfitrião. Aguarde reconectar.'); return ''; }
  netSend({ t: 'act', fn: k, args });
  return undefined;
}
/* anfitrião: aplica, guarda e repassa */
function netApply(m) {
  const S = st.S; if (!S || !NET_FNS.has(m.fn) || !Array.isArray(m.args)) return '';
  const args = m.args.map(v => v === null ? undefined : v);
  NET.replaying = true; let r; try { r = SO_RAW[m.fn](S, ...args); } catch (e) { r = 'Erro: ' + e.message; } NET.replaying = false;
  NET.acts.push({ fn: m.fn, args: m.args });
  netSend({ t: 'do', n: NET.acts.length, fn: m.fn, args: m.args, from: m.from, h: netStateHash(S) });
  if (m.from === 1) { if (r && typeof r === 'string') netSend({ t: 'err', msg: r }); afterNetChange(); }
  return r;
}
function afterNetChange() { if (st.screen === 'game') renderGame(); }
function netGameFrom(g) {
  st.S = SO_RAW.newGame(g.decks, g.cards, { seed: g.seed, first: g.first, names: g.names });
  st.mode = 'online'; st.humans = [true, true]; st.viewer = NET.role === 'host' ? 0 : 1; st.sel = null; st.pick = { main: null, helpers: [] }; st.disc = [];
  st.seenEv = 0; st.turnKey = ''; st.shownCtrl = -1; st.handoff = false; st.screen = 'game';
}
function netReplay(acts) {
  NET.replaying = true;
  for (const a of acts) { try { SO_RAW[a.fn](st.S, ...a.args.map(v => v === null ? undefined : v)); } catch (e) { } }
  NET.replaying = false; NET.acts = acts.slice();
}
function deckCards(d) { const out = {}; for (const id of Object.keys(d.cards || {})) if (DB[id]) out[id] = DB[id]; if (d.gk && DB[d.gk]) out[d.gk] = DB[d.gk]; return out; }
function myNetDeck() { const d = st.decks.find(x => x.id === NET.deckId); return d && SO.validateDeck(d, DB).ok ? d : null; }
function netHostStart() {
  const d = myNetDeck(); if (!d) return toast('Escolha um deck válido.');
  if (!NET.guest) return toast('Aguarde seu amigo entrar na sala.');
  const gd = NET.guest.deck, cards = { ...NET.guest.cards, ...deckCards(d) };
  const mine = { id: d.id, name: d.name, gk: d.gk, cards: { ...d.cards } };
  NET.game = { seed: (Math.random() * 4294967295) >>> 0 || 7, first: NET.first >= 0 ? NET.first : (Math.random() < .5 ? 0 : 1), names: [NET.nick || 'Anfitrião', NET.guest.name || 'Convidado'], decks: [mine, gd], cards };
  NET.acts = []; netGameFrom(NET.game);
  netSend({ t: 'sync', game: NET.game, acts: [] });
  stopAI(); render(); window.scrollTo(0, 0);
}
function netAgain() {
  if (NET.role === 'host') { if (!NET.conn || !NET.conn.open) return toast('Seu amigo não está conectado.'); NET.first = -1; return netHostStart(); }
  netSend({ t: 'again' }); toast('Pedido de revanche enviado ao anfitrião.');
}
function netWire(conn) {
  NET.conn = conn; NET.lastRx = Date.now();
  conn.on('data', m => { NET.lastRx = Date.now(); if (NET.lost) { NET.lost = false; netBanner(); } try { netOnData(m); } catch (e) { console.error(e); } });
  conn.on('close', () => { if (NET.conn === conn) netLost(); });
  conn.on('error', () => { if (NET.conn === conn) netLost(); });
  clearInterval(NET.ping);
  NET.ping = setInterval(() => { netSend({ t: 'ping' }); if (NET.conn && Date.now() - NET.lastRx > 15000 && !NET.lost) netLost(); }, 4000);
}
function netLost() {
  if (NET.closing) return;
  NET.lost = true;
  if (st.screen === 'lobby') { if (NET.role === 'host') { NET.guest = null; NET.status = 'Seu amigo saiu. Aguardando alguém entrar com o código…'; } else NET.status = 'Conexão perdida.'; render(); }
  netBanner();
  if (NET.role === 'guest' && NET.game) netTryReconnect();
}
function netTryReconnect() {
  clearTimeout(NET.retry);
  NET.retry = setTimeout(() => {
    if (!NET.lost || NET.role !== 'guest' || !NET.peer || NET.closing) return;
    if (NET.peer.disconnected) try { NET.peer.reconnect(); } catch (e) { }
    netConnectTo(NET.code); netTryReconnect();
  }, 3000);
}
function netBanner() {
  let b = document.getElementById('netbar');
  if (st.screen !== 'game' || st.mode !== 'online') { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'netbar'; document.body.appendChild(b); }
  b.className = NET.lost ? 'lost' : 'ok';
  b.textContent = NET.lost ? (NET.role === 'guest' ? 'Conexão perdida. Tentando reconectar…' : 'Seu amigo caiu. Aguardando ele voltar com o mesmo código…') : `On-line · sala ${NET.code} · você é ${st.S ? st.S.players[st.viewer].name : ''}`;
}
function netOnData(m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'ping') return;
  if (NET.role === 'host') {
    if (m.t === 'act') netApply({ fn: m.fn, args: m.args, from: 1 });
    else if (m.t === 'resync') { if (NET.game) netSend({ t: 'sync', game: NET.game, acts: NET.acts }); }
    else if (m.t === 'again') { if (st.S && st.S.phase === 'over') { toast(`${NET.guest ? NET.guest.name : 'Seu amigo'} pediu revanche.`); NET.first = -1; netHostStart(); } }
    else if (m.t === 'bye') { toast('Seu amigo saiu da partida.'); netLost(); }
    return;
  }
  // convidado
  if (m.t === 'wait') { NET.status = `Conectado à sala de ${String(m.host || 'anfitrião')}. Aguardando ele começar a partida…`; if (st.screen === 'lobby') render(); }
  else if (m.t === 'bye') { NET.err = m.msg || 'O anfitrião encerrou.'; NET.status = ''; if (st.screen === 'lobby') render(); else toast(NET.err); }
  else if (m.t === 'sync') {
    NET.game = m.game; NET.lost = false; clearTimeout(NET.retry);
    const keepScreen = st.screen === 'game' && st.S;
    netGameFrom(m.game); netReplay(m.acts || []);
    if (!keepScreen) window.scrollTo(0, 0);
    render(); netBanner();
  }
  else if (m.t === 'do') {
    if (!st.S || !NET.game) return;
    if (m.n !== NET.acts.length + 1) { netSend({ t: 'resync' }); return; }
    NET.replaying = true; let r;
    try { r = SO_RAW[m.fn](st.S, ...m.args.map(v => v === null ? undefined : v)); } catch (e) { }
    NET.replaying = false; NET.acts.push({ fn: m.fn, args: m.args });
    if (m.from === 1 && r && typeof r === 'string') toast(r);
    if (netStateHash(st.S) !== m.h) { netSend({ t: 'resync' }); return; }
    afterNetChange();
  }
  else if (m.t === 'err') { /* já mostrado ao aplicar */ }
}
function newPeer(id) {
  const o = { debug: 0, ...(window.SO11_PEER_OPTS || {}) }; // SO11_PEER_OPTS: só para testes com servidor local
  return id ? new window.Peer(id, o) : new window.Peer(o);
}
function netErrText(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable') return 'Não achei essa sala. Confira o código (e se o anfitrião ainda está com a sala aberta).';
  if (t === 'unavailable-id') return 'Esse código já está em uso. Tente criar a sala de novo.';
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'Não consegui falar com o serviço de conexão. Verifique a internet. Se estiver jogando pelo link do claude.ai, abra o arquivo HTML do jogo direto no navegador.';
  if (t === 'browser-incompatible') return 'Este navegador não suporta o modo on-line. Use Chrome, Edge ou Firefox atualizados.';
  return 'Erro de conexão' + (t ? ` (${t})` : '') + '.';
}
/* anfitrião: primeira mensagem de uma conexão nova */
function netHostHello(c, m) {
  const rej = msg => { try { c.send({ t: 'bye', msg }); } catch (e) { } setTimeout(() => { try { c.close(); } catch (e) { } }, 500); };
  if (!m || m.t !== 'hello') return rej('Conexão inválida.');
  if (m.v !== NET_PROTO) return rej('Versões diferentes do jogo. Use o mesmo arquivo do anfitrião.');
  const back = !!(NET.guest && m.token === NET.guest.token);
  if (!back) {
    if (NET.guest && NET.conn && NET.conn.open && !NET.lost) return rej('A sala já tem dois jogadores.');
    if (NET.guest && NET.game && st.S && st.S.phase !== 'over') return rej('A sala já está em partida.');
    const v = m.deck ? SO.validateDeck(m.deck, m.cards || {}) : { ok: false };
    if (!v.ok) return rej('O deck do convidado não é válido.');
    NET.guest = { name: String(m.name || 'Convidado').slice(0, 24), deck: { id: 'g', name: String(m.deck.name || 'Deck').slice(0, 60), gk: m.deck.gk, cards: m.deck.cards }, cards: m.cards, token: m.token };
    if (st.screen === 'game' && NET.game) NET.game = null;
  }
  if (NET.conn && NET.conn !== c) { const o = NET.conn; NET.conn = null; try { o.close(); } catch (e) { } }
  netWire(c); NET.lost = false;
  if (back && NET.game) { netSend({ t: 'sync', game: NET.game, acts: NET.acts }); toast(`${NET.guest.name} voltou para a partida.`); netBanner(); return; }
  NET.status = `${NET.guest.name} entrou com o deck “${NET.guest.deck.name}”. Clique em Começar partida.`;
  netSend({ t: 'wait', host: NET.nick });
  if (st.screen === 'lobby') render(); else { toast(`${NET.guest.name} entrou na sala. Clique em Jogar de novo para começar.`); netBanner(); }
}
function netCreate() {
  if (!netReady()) return toast('O modo on-line não carregou neste navegador.');
  if (!myNetDeck()) return toast('Escolha um deck válido antes.');
  netClose(true);
  NET.closing = false; NET.role = 'host'; NET.err = ''; NET.guest = null; NET.game = null; NET.acts = []; NET.first = -1;
  NET.code = Array.from({ length: 5 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
  NET.status = 'Criando a sala…'; render();
  const peer = NET.peer = newPeer(NET_PREFIX + NET.code);
  peer.on('open', () => { NET.status = 'Sala criada. Mande o código para seu amigo e aguarde ele entrar…'; if (st.screen === 'lobby') render(); });
  peer.on('connection', c => {
    c.on('open', () => {
      const t0 = setTimeout(() => { try { c.close(); } catch (e) { } }, 15000);
      c.once('data', m => { clearTimeout(t0); try { netHostHello(c, m); } catch (e) { console.error(e); } });
    });
  });
  peer.on('disconnected', () => { if (!NET.closing) setTimeout(() => { try { if (NET.peer === peer && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) { } }, 2000); });
  peer.on('error', e => { if (e.type === 'peer-unavailable') return; NET.err = netErrText(e); NET.status = ''; if (st.screen === 'lobby') render(); else toast(NET.err); });
}
function netJoin(code) {
  if (!netReady()) return toast('O modo on-line não carregou neste navegador.');
  if (!myNetDeck()) return toast('Escolha um deck válido antes.');
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) return toast('O código tem 5 letras/números.');
  netClose(true);
  NET.closing = false; NET.role = 'guest'; NET.code = code; NET.err = ''; NET.game = null; NET.acts = [];
  NET.status = 'Procurando a sala…'; render();
  const peer = NET.peer = newPeer();
  peer.on('open', () => netConnectTo(code));
  peer.on('disconnected', () => { if (!NET.closing) setTimeout(() => { try { if (NET.peer === peer && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) { } }, 2000); });
  peer.on('error', e => {
    if (NET.game && NET.lost) return; // reconectando: continua tentando
    NET.err = netErrText(e); NET.status = ''; if (st.screen === 'lobby') render(); else toast(NET.err);
  });
}
function netConnectTo(code) {
  if (!NET.peer || NET.peer.destroyed) return;
  if (NET.pending && Date.now() - NET.pending.t < 9000) return;
  const c = NET.peer.connect(NET_PREFIX + code, { reliable: true });
  if (!c) return;
  NET.pending = { c, t: Date.now() };
  c.on('open', () => {
    if (NET.pending && NET.pending.c === c) NET.pending = null;
    if (NET.conn && NET.conn !== c) try { NET.conn.close(); } catch (e) { }
    netWire(c);
    const d = myNetDeck() || (NET.game ? null : null);
    const deck = d ? { name: d.name, gk: d.gk, cards: { ...d.cards } } : null;
    netSend({ t: 'hello', v: NET_PROTO, token: NET.token, name: NET.nick || 'Convidado', deck, cards: d ? deckCards(d) : {} });
    if (!NET.game) { NET.status = 'Conectado! Aguardando o anfitrião…'; if (st.screen === 'lobby') render(); }
  });
}
function netClose(silent) {
  NET.closing = true; clearInterval(NET.ping); clearTimeout(NET.retry);
  if (NET.conn) { try { NET.conn.send({ t: 'bye', msg: 'Seu amigo saiu.' }); } catch (e) { } const c = NET.conn; setTimeout(() => { try { c.close(); } catch (e) { } }, 300); }
  if (NET.peer) { const p = NET.peer; setTimeout(() => { try { p.destroy(); } catch (e) { } }, 400); }
  NET.peer = null; NET.conn = null; NET.role = null; NET.game = null; NET.guest = null; NET.lost = false; NET.acts = [];
  if (!silent) { NET.status = ''; NET.err = ''; }
  netBanner();
}
function openLobby() {
  NET.nick = NET.nick || store.get(LS_NICK, '') || '';
  const saved = store.get(LS_NDECK, null);
  if (!NET.deckId || !st.decks.find(d => d.id === NET.deckId)) NET.deckId = (st.decks.find(d => d.id === saved && SO.validateDeck(d, DB).ok) || st.decks.find(d => SO.validateDeck(d, DB).ok) || {}).id;
  go('lobby');
}
function lobbyHTML() {
  const opts = st.decks.map(d => `<option value="${d.id}" ${d.id === NET.deckId ? 'selected' : ''}>${esc(d.name)}${SO.validateDeck(d, DB).ok ? '' : ' (inválido)'}</option>`).join('');
  const dk = myNetDeck();
  const inRoom = !!NET.role;
  if (!netReady()) return `<div class="screen"><div class="topbar"><button data-nav="menu">◀ Menu</button><h2 class="disp">On-line</h2><span class="sp"></span>${fsBtnHTML()}</div>
<div class="wrap"><div class="setup lobby"><div class="box" style="grid-column:1/-1"><h3 class="disp">Abra o arquivo do jogo para jogar on-line</h3>
<p>${netSandboxed() ? 'Aqui dentro do claude.ai o modo on-line não funciona, porque o claude.ai bloqueia conexões diretas entre computadores.' : 'Este navegador não tem suporte a conexões diretas entre computadores.'}</p>
<p>Abra o arquivo <b>super-onze-tcg.html</b> direto no Chrome, Edge ou Firefox (dois cliques no arquivo) e escolha <b>On-line</b> no menu. Seu amigo faz o mesmo com o arquivo dele.</p></div></div></div></div>`;
  const hostBox = NET.role === 'host' ? `<div class="box netroom"><h3 class="disp">Sua sala</h3>
<p>Mande este código para seu amigo:</p><div class="netcode" aria-label="Código da sala">${esc(NET.code)}</div>
<div class="dbtns"><button data-ncopy>Copiar código</button></div>
${NET.guest ? `<div class="field"><label for="nfirst">Quem começa</label><select id="nfirst"><option value="-1">Sorteio</option><option value="0" ${NET.first === 0 ? 'selected' : ''}>${esc(NET.nick || 'Você')}</option><option value="1" ${NET.first === 1 ? 'selected' : ''}>${esc(NET.guest.name)}</option></select></div>` : ''}
<div class="dbtns"><button class="go" data-nstart ${NET.guest ? '' : 'disabled'}>Começar partida ▶</button><button data-nleave>Fechar sala</button></div></div>` : '';
  const guestBox = NET.role === 'guest' ? `<div class="box netroom"><h3 class="disp">Sala ${esc(NET.code)}</h3><div class="dbtns"><button data-nleave>Sair da sala</button></div></div>` : '';
  return `<div class="screen"><div class="topbar"><button data-nav="menu">◀ Menu</button><h2 class="disp">On-line</h2><span class="sp"></span>${fsBtnHTML()}</div>
<div class="wrap"><div class="setup lobby">
<div class="box"><h3 class="disp">Você</h3>
<div class="field"><label for="nnick">Seu nome</label><input id="nnick" maxlength="24" value="${esc(NET.nick)}" placeholder="Como seu amigo vai te ver" ${inRoom ? 'disabled' : ''}></div>
<div class="field"><label for="ndeck">Seu deck</label><select id="ndeck" ${inRoom ? 'disabled' : ''}>${opts}</select></div>
${dk ? '<div class="ok">Deck válido: 41 cartas ✓</div>' : '<ul class="errs"><li>Escolha um deck válido (dá para montar em Decks).</li></ul>'}</div>
${inRoom ? hostBox + guestBox : `<div class="box"><h3 class="disp">Criar sala</h3><p class="stats">Você vira o anfitrião: recebe um código e manda para seu amigo. Deixe esta janela aberta durante a partida.</p>
<div class="dbtns"><button class="go" data-ncreate ${dk ? '' : 'disabled'}>Criar sala</button></div></div>
<div class="box"><h3 class="disp">Entrar na sala</h3><div class="field"><label for="ncode">Código que seu amigo mandou</label><input id="ncode" maxlength="7" value="${esc(NET.joinCode)}" placeholder="EX: K7Q2M" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em;font-size:22px"></div>
<div class="dbtns"><button class="go" data-njoin ${dk ? '' : 'disabled'}>Entrar ▶</button></div></div>`}
${NET.status ? `<p class="netstatus">${esc(NET.status)}</p>` : ''}${NET.err ? `<p class="neterr">${esc(NET.err)}</p>` : ''}
<p class="stats netnote">Os dois precisam estar na internet e usar a mesma versão do jogo. Funciona melhor abrindo o arquivo HTML direto no Chrome, Edge ou Firefox. Cada um vê só a própria mão.</p>
</div></div></div>`;
}
function lobbyClick(t) {
  if (t.closest('[data-ncreate]')) return netCreate();
  if (t.closest('[data-njoin]')) { const i = $('#ncode'); return netJoin(i ? i.value : NET.joinCode); }
  if (t.closest('[data-nstart]')) return netHostStart();
  if (t.closest('[data-nleave]')) { netClose(); return render(); }
  if (t.closest('[data-ncopy]')) { const txt = NET.code; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Código copiado.'), () => toast('Código: ' + txt)); }
}
function lobbyInput(t) {
  if (t.id === 'nnick') { NET.nick = t.value.slice(0, 24); store.set(LS_NICK, NET.nick); }
  if (t.id === 'ncode') NET.joinCode = t.value;
  if (t.id === 'ndeck' && NET.deckId !== t.value) { NET.deckId = t.value; store.set(LS_NDECK, t.value); render(); }
  if (t.id === 'nfirst') NET.first = +t.value;
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && st.screen === 'lobby' && document.activeElement && document.activeElement.id === 'ncode') netJoin(document.activeElement.value); });
window.__so11.net = { NET, hash: netStateHash };
window.addEventListener('beforeunload', () => { if (NET.conn) try { NET.conn.send({ t: 'bye', msg: 'Seu amigo fechou o jogo.' }); } catch (e) { } });

/* cartas excluídas da coleção (somem também da base salva no navegador e dos decks) */
const REMOVED_IDS = ['cmxc6sudrvrq', 'cmxadu055cb5', 'cmxado3sqhlt'];
/* ---------- início ---------- */
(async function boot() {
  try { BASE_DB = cardsFromJSON(JSON.parse($('#cards-db').textContent)); } catch (e) { BASE_DB = {}; }
  DB = { ...BASE_DB };
  try { const saved = await idb.get('cards'); if (saved && Object.keys(saved).length) { for (const c of Object.values(saved)) if (c.kind === 'tecnica' || c.kind === 'tatica') c.school = '';
    // a base embutida no jogo vence quando a carta dela é mais nova que a salva no navegador
    let newer = 0; for (const id of REMOVED_IDS) if (saved[id]) { delete saved[id]; newer++; }
    for (const [id, b] of Object.entries(BASE_DB)) if (!saved[id] || (+b.updatedAt || 0) > (+saved[id].updatedAt || 0)) { saved[id] = b; newer++; }
    DB = saved; st.dbSource = 'imported'; if (newer) { try { await idb.set('cards', DB); } catch (e) { } } } } catch (e) { }
  st.decks = store.get(LS_DECKS, []);
  { let ch = 0; for (const d of st.decks) for (const id of REMOVED_IDS) if (d.cards && d.cards[id]) { delete d.cards[id]; ch = 1; }
    if (ch) saveDecks(); }
  // troca única dos decks de exemplo antigos pelos decks iniciais Vermelho, Azul, Verde e Roxo
  if (Object.keys(DB).length && (!st.decks.length || !store.get('so11.start1', 0))) {
    const mine = st.decks.filter(d => !OLD_SAMPLES.includes(d.name) && !/^start-/.test(d.id));
    st.decks = [...starterDecks(), ...mine]; saveDecks(); store.set('so11.start1', 1);
  }
  try { if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  prefitAll();
  render();
})();
}
