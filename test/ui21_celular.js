// Celular (390x844 em pé ou 844x390 deitado): joga no modo solo só com toques, abre zoom com toque longo e o menu ☰. Uso: node test/ui21_celular.js [pasta] [p|l]
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
const out = process.argv[2] || 'test/shots/mobile_' + (process.argv[3] || 'p'), vp = process.argv[3] === 'l' ? { width: 844, height: 390 } : { width: 390, height: 844 };
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const pg = await ctx.newPage();  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1200);
  await pg.tap('[data-nav="solo"]'); await pg.waitForTimeout(300); await pg.tap('[data-start]'); await pg.waitForTimeout(2500);
  const S = () => pg.evaluate(() => { const S = __so11.st.S; return { phase: S.phase, active: S.active, turn: S.turn }; });
  // tap a jogador card in the active player's hand
  const tapHandPlayer = async () => {
    const ok = await pg.evaluate(() => { const S = __so11.st.S, P = S.players[S.active]; const x = P.hand.find(h => S.db[h.id].kind === 'jogador'); if (!x) return null; const el = document.querySelector(`.hand [data-uid="${x.uid}"]`); el.scrollIntoView({ inline: 'center', block: 'nearest' }); return x.uid; });
    if (ok) await pg.tap(`.hand [data-uid="${ok}"]`); await pg.waitForTimeout(300); return ok;
  };
  for (let t = 0; t < 6; t++) {
    let s = await S();
    if (s.phase === 'prep') {
      for (let k = 0; k < 3; k++) { const u = await tapHandPlayer(); if (!u) break; if (t === 2 && k === 0) await pg.screenshot({ path: out + '/a_sel.png' });
        const bb = await pg.$('[data-do="bench"]:not([disabled])'); if (bb) { await bb.tap(); await pg.waitForTimeout(250); } else break; }
      // deploy from bench
      const bu = await pg.evaluate(() => { const S = __so11.st.S, P = S.players[S.active]; const x = P.bench.find(Boolean); return x && x.uid; });
      if (bu) { if (await pg.$("#modal")) { await pg.screenshot({ path: out + "/modal.png" }); console.log("MODAL", await pg.$eval("#modal", e => e.innerText.slice(0, 200))); await pg.tap("#modal [data-close]"); } await pg.tap(`.bench [data-uid="${bu}"]`); await pg.waitForTimeout(250); const tg = await pg.$('.slot.target'); if (tg) { await tg.tap(); await pg.waitForTimeout(300); } }
      if (t === 3) await pg.screenshot({ path: out + '/b_prep.png' });
      await pg.tap('[data-do="toattack"]'); await pg.waitForTimeout(400);
    }
    s = await S();
    if (s.phase === 'attack') {
      const can = await pg.$$('#game .card.can'); if (can.length) { await can[0].tap(); await pg.waitForTimeout(300); }
      await pg.screenshot({ path: out + `/c_atk${t}.png` });
      const d = await pg.$('[data-do="declare"]:not([disabled])'); if (d) await d.tap(); else await pg.tap('[data-do="skip"]'); await pg.waitForTimeout(400);
      for (let i = 0; i < 12; i++) { s = await S(); if (s.phase === 'prep' || s.phase === 'over') break;
        if (s.phase === 'block') { const c2 = await pg.$$('#game .card.can'); if (c2.length) { await c2[0].tap(); await pg.waitForTimeout(200); } const bl = await pg.$('[data-do="block"]:not([disabled])'); if (bl) await bl.tap(); else { const nb = await pg.$('[data-do="noblock"],[data-do="gkblock"]'); await nb.tap(); } }
        else if (s.phase === 'combat' || s.phase === 'shot') { await pg.screenshot({ path: out + `/d_${s.phase}${t}.png` }); await pg.tap('[data-do="pass"]'); }
        else if (s.phase === 'kick') { await pg.tap('[data-kick]'); }
        else if (s.phase === 'discard') { break; }
        else { const btn = await pg.$('.act .btns button'); if (btn) await btn.tap(); }
        await pg.waitForTimeout(400); }
    }
    await pg.waitForTimeout(1200);
  }
  // long press zoom
  const card = await pg.$('#game .pitch .card[data-uid]'); const bx = await card.boundingBox();
  const cdp = await ctx.newCDPSession(pg);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bx.x + bx.width / 2, y: bx.y + bx.height / 2 }] });
  await pg.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await pg.waitForTimeout(400);
  console.log('zoom aberto após toque longo:', !!(await pg.$('#modal .zoom')));
  await pg.screenshot({ path: out + '/e_zoom.png' });
  await pg.tap('#modal [data-close]'); await pg.waitForTimeout(200);
  await pg.tap('[data-gmenu]'); await pg.waitForTimeout(300); await pg.screenshot({ path: out + '/f_menu.png' });
  await pg.tap('#gmLog'); await pg.waitForTimeout(300); await pg.screenshot({ path: out + '/g_log.png' });
  console.log(await S(), errs);
  await b.close();
})();
