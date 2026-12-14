// Inokuchi [Super Defesa Sólida] na fase de bloqueio
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(900);
  await pg.click('[data-nav=solo]'); await pg.waitForTimeout(300);
  await pg.selectOption('#dk0', { label: 'Selvagem (exemplo)' }); await pg.selectOption('#first', '1'); await pg.waitForTimeout(200);
  await pg.click('[data-start]'); await pg.waitForTimeout(900);
  for (const alone of [false, true]) {
    await pg.evaluate((alone) => { const S = __so11.st.S, A = S.players[1], P = S.players[0], db = S.db;
      const take = (Q, n) => { for (const z of [Q.deck, Q.hand, Q.bench]) { const i = z.findIndex(x => x && db[x.id].name === n); if (i >= 0) { const x = z[i]; z.splice(i, 1); return x; } } };
      const k = A.deck.find(x => db[x.id].kind === 'jogador' && SO.pos(db[x.id]).atk); A.deck.splice(A.deck.indexOf(k), 1); k.tapped = true; A.line = [null, null, k, null, null];
      const d = P.deck.find(x => db[x.id].kind === 'jogador' && SO.pos(db[x.id]).blk); P.deck.splice(P.deck.indexOf(d), 1);
      P.line = [null, null, alone ? null : d, null, null]; P.gk.under = []; P.gk.gkCombat = false; if (!P.hand.length) P.hand.push(P.deck.shift());
      S.active = 1; S.turn = 3; S.phase = 'block'; S.pending = [];
      S.cb = { stage: 'combat', att: [k.uid], main: k.uid, def: [], dmain: null, mods: [0, 0], notes: [], prio: 1, passes: 0, refused: false };
      __so11.st.pick = { main: null, helpers: [] }; __so11.renderGame(); }, alone);
    await pg.waitForTimeout(300);
    const btn = await pg.$('[data-abil]'); console.log(alone ? 'só goleiro' : 'com defensor', 'botão:', btn ? await btn.textContent() : 'NENHUM');
    if (!btn) { process.exitCode = 1; continue; }
    await btn.click(); await pg.waitForTimeout(300);
    if (await pg.$('#modal [data-pk]')) { await pg.click('#modal [data-pk] >> nth=0'); await pg.click('#pkOk'); await pg.waitForTimeout(300); }
    if (alone) await pg.click('[data-do="gkblock"]');
    else { await pg.click('.line [data-uid], [data-uid]', { trial: true }).catch(() => {});
      const uid = await pg.evaluate(() => __so11.st.S.players[0].line[2].uid); await pg.click(`[data-uid="${uid}"]`); await pg.waitForTimeout(450); await pg.click('[data-do="block"]'); }
    await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => { const S = __so11.st.S; return { phase: S.phase, def: S.cb && S.cb.def.map(u => S.db[SO.find(S, u).x.id].name), log: S.log.slice(-3).map(l => l.msg) }; });
    console.log(JSON.stringify(r));
    if (!r.def || !r.def.includes('Hyogo Inokuchi') || r.def.length !== (alone ? 1 : 2)) { console.log('FALHOU'); process.exitCode = 1; }
  }
  console.log(errs); await b.close();
})();
