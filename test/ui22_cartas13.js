// Cartas novas pela interface: trocar goleiro (Endo novo), Endo no ataque e chutando, Kido chama vizinho
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await (await b.newContext({ viewport: { width: 1400, height: 860 } })).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1200);
  await pg.click('[data-nav="solo"]'); await pg.waitForTimeout(200); await pg.click('[data-start]'); await pg.waitForTimeout(600);
  const out = {};
  await pg.evaluate(() => { const st = __so11.st, S = st.S, db = __so11.db(), P = S.players[0];
    const mk = (id, i) => { S.db[id] = db[id]; return { uid: 'N' + i, id, owner: 0, pb: +db[id].power, tapped: false, part: false, debt: 0, under: [], usedOnce: {} }; };
    const oldEndo = Object.values(db).find(c => c.name === 'Mamoru Endo' && c.id !== 'cmxi8pnksfkh').id;
    P.gk = mk(oldEndo, 0); P.hand = [mk('cmxi8pnksfkh', 1), mk('cmxi9relkthm', 2), mk('cmxi9relkthm', 3), mk('cmxi9relkthm', 4)];
    const some = Object.values(db).find(c => c.name === 'Ryugo Someoka').id, heig = Object.values(db).find(c => c.name === 'Heigoro Kabeyama').id;
    P.line = [mk(some, 5), null, mk('cmxi9cvswihr', 6), mk(heig, 7), null];
    S.active = 0; S.phase = 'prep'; S.turn = 2; S.cb = null; st.sel = 'N1'; __so11.renderGame(); });
  out.evolveBtn = !!(await pg.$('[data-do="evolve"]:not([disabled])'));
  await pg.click('[data-do="evolve"]'); await pg.waitForTimeout(200);
  out.gk = await pg.evaluate(() => __so11.st.S.players[0].gk.uid);
  // ataque com Someoka, depois Kido chama Heigoro e Endo entra
  await pg.evaluate(() => { const S = __so11.st.S, P = S.players[0]; S.phase = 'combat'; P.line[0].tapped = true; P.line[0].part = true;
    S.cb = { stage: 'combat', att: ['N5'], main: 'N5', def: [], notes: [], prio: 0, passes: 0, exh: [], lock: {}, abLock: {}, played: [0, 0] }; S.players[1].hand = []; __so11.renderGame(); });
  await pg.evaluate(() => { const S = __so11.st.S, k = S.players[0].line[2]; k.tapped = true; k.part = true; S.cb.att.push('N6'); __so11.renderGame(); });
  const kidoBtn = await pg.$('[data-abil="N6"]'); out.kidoBtn = !!kidoBtn;
  if (kidoBtn) { await kidoBtn.click(); await pg.waitForTimeout(200); await pg.click('.modal [data-pk]'); await pg.click('#pkOk'); await pg.waitForTimeout(200); }
  out.heigoroIn = await pg.evaluate(() => __so11.st.S.cb.att.includes('N7'));
  await pg.evaluate(() => { const S = __so11.st.S; S.cb.prio = 0; __so11.renderGame(); });
  const endoBtn = await pg.$('[data-abil="N1"]'); out.endoBtn = endoBtn ? await endoBtn.textContent() : null;
  if (endoBtn) { await endoBtn.click(); await pg.waitForTimeout(200); await pg.click('.modal [data-pk]'); await pg.click('#pkOk'); await pg.waitForTimeout(200); }
  out.endoIn = await pg.evaluate(() => __so11.st.S.cb.att.includes('N1'));
  await pg.evaluate(() => { const S = __so11.st.S; S.cb.notes.push({ side: 0, v: 9999, why: 't' }); S.cb.prio = 0; S.cb.passes = 0; __so11.renderGame(); });
  for (let i = 0; i < 2; i++) { const p = await pg.$('[data-do="pass"]'); if (p) { await p.click(); await pg.waitForTimeout(250); } }
  out.kickEndo = !!(await pg.$('[data-kick="N1"]'));
  await pg.screenshot({ path: 'test/shots/ui22.png' });
  console.log(JSON.stringify(out), errs);
  const ok = out.evolveBtn && out.gk === 'N1' && out.kidoBtn && out.heigoroIn && out.endoBtn && out.endoIn && out.kickEndo && !errs.length;
  console.log(ok ? 'OK' : 'FALHOU'); await b.close();
})();
