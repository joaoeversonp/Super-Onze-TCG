const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
const SH = '/home/user/so/test/shots/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(800);
  await pg.screenshot({ path: SH + '1menu.png' });
  await pg.click('[data-nav=decks]'); await pg.waitForTimeout(400); await pg.screenshot({ path: SH + '2decks.png' });
  await pg.click('[data-nav=menu]'); await pg.click('[data-nav=ai]'); await pg.waitForTimeout(300); await pg.screenshot({ path: SH + '3setup.png' });
  await pg.click('[data-start]'); await pg.waitForTimeout(1500);
  let shot4 = false, shot5 = false;
  for (let k = 0; k < 600; k++) {
    if (await pg.$('#modal .zoom')) await pg.keyboard.press('Escape');
    const st = await pg.evaluate(() => { const h = document.querySelector('.act h3'); return h ? h.textContent : ''; });
    if (/venceu|Empate/.test(st)) break;
    if (/Preparação/.test(st)) {
      const can = await pg.$$('.hand .card.can');
      if (can.length && Math.random() < .7) {
        await can[0].click();
        const bt = (await pg.$('[data-do=deploy]:not([disabled])')) || (await pg.$('[data-do=bench]:not([disabled])'));
        if (bt) { await bt.click(); continue; }
      }
      if (!shot4 && k > 15) { shot4 = true; await pg.screenshot({ path: SH + '4game.png' }); }
      await pg.click('[data-do=toattack]'); await pg.waitForTimeout(300); continue;
    }
    if (/Declare/.test(st)) { const c = await pg.$('.row .card.can'); if (c) { await c.click(); await pg.click('[data-do=declare]'); } else await pg.click('[data-do=skip]'); continue; }
    if (/^Bloqueio/.test(st)) { const c = await pg.$('.row .card.can'); if (c) { await c.click(); await pg.click('[data-do=block]'); } else await pg.click('[data-do=noblock]'); continue; }
    if (/Fase de Chute/.test(st)) { await pg.click('[data-kick]'); continue; }
    if (/Combate|Duelo/.test(st) && await pg.$('[data-do=pass]')) {
      if (!shot5) { shot5 = true; await pg.screenshot({ path: SH + '5combat.png' }); }
      const t = await pg.$('[data-tech]'); if (t && Math.random() < .5) { await t.click(); continue; }
      await pg.click('[data-do=pass]'); continue;
    }
    if (/Limite/.test(st)) { const cs = await pg.$$('.hand .card'); const need = cs.length - 8; for (let i = 0; i < need; i++) await cs[i].click(); await pg.click('[data-do=discard]'); continue; }
    await pg.waitForTimeout(400);
  }
  await pg.screenshot({ path: SH + '6end.png' });
  console.log(await pg.evaluate(() => document.querySelector('.act').innerText));
  console.log(errs.slice(0, 10));
  await b.close();
})();
