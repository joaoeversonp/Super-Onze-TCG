const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
const SH = '/home/user/so/test/shots/';
process.on('unhandledRejection', async e => { console.log('ERR', e.message.split('\n')[0]); try { console.log(await global.PG.evaluate(() => { const m = document.querySelector('#modal'); return m ? m.innerText.slice(0, 300) : 'no modal'; })); await global.PG.screenshot({ path: SH + 'fail.png' }); } catch (x) {} process.exit(1); });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); global.PG = pg;
  const errs = [];
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(600);
  // export / import deck
  await pg.click('[data-nav=decks]'); await pg.waitForTimeout(300);
  await pg.click('[data-dexp]'); await pg.waitForTimeout(200);
  const txt = await pg.$eval('#exTx', e => e.value);
  await pg.click('[data-close]');
  await pg.click('[data-dimp]'); await pg.fill('#imT', txt.replace('Raimon (exemplo)', 'Importado')); await pg.click('#imGo'); await pg.waitForTimeout(300);
  console.log('decks:', await pg.$$eval('#dsel option', o => o.map(x => x.textContent)));
  await pg.fill('#fq', 'chute'); await pg.waitForTimeout(200);
  console.log('filtered cells:', (await pg.$$('.gcell')).length);
  // solo
  await pg.click('[data-nav=menu]'); await pg.click('[data-nav=solo]'); await pg.click('[data-start]'); await pg.waitForTimeout(1300);
  for (let k = 0; k < 120; k++) {
    if (await pg.$('#modal')) await pg.keyboard.press('Escape');
    const st = await pg.evaluate(() => { const h = document.querySelector('.act h3'); return h ? h.textContent : ''; });
    if (/venceu|Empate/.test(st)) break;
    if (/Preparação/.test(st)) {
      const can = await pg.$$('.hand .card.can');
      if (can.length && Math.random() < .75) { await can[can.length - 1].click(); const bt = (await pg.$('[data-do=deploy]:not([disabled])')) || (await pg.$('[data-do=bench]:not([disabled])')); if (bt) { await bt.click(); continue; } }
      if (await pg.$('#modal')) await pg.keyboard.press('Escape'); await pg.click('[data-do=toattack]'); await pg.waitForTimeout(1300); continue;
    }
    if (/Declare/.test(st)) { const c = await pg.$('.row .card.can'); if (c) { await c.click(); const h = await pg.$('.row .card.can'); if (h) await h.click(); await pg.click('[data-do=declare]'); } else await pg.click('[data-do=skip]'); continue; }
    if (/^Bloqueio/.test(st)) { const c = await pg.$('.row .card.can'); if (c) { await c.click(); await pg.click('[data-do=block]'); } else await pg.click('[data-do=noblock]'); continue; }
    if (/Fase de Chute/.test(st)) { await pg.click('[data-kick]'); continue; }
    if (/Combate|Duelo/.test(st)) {
      if (k > 30 && !(await pg.$('#done7'))) { await pg.screenshot({ path: SH + '7solo.png' }); await pg.evaluate(() => { const d = document.createElement('i'); d.id = 'done7'; document.body.append(d); }); }
      const ab = await pg.$('[data-abil]'); if (ab && Math.random() < .5) { await ab.click(); await pg.waitForTimeout(150); const pk = await pg.$('#modal [data-pk]'); if (pk) { await pk.click(); await pg.click('#pkOk'); } continue; }
      const t = await pg.$('[data-tech]'); if (t && Math.random() < .5) { await t.click(); continue; }
      await pg.click('[data-do=pass]'); continue;
    }
    if (/Limite/.test(st)) { for (let i = 0; i < 30 && await pg.$('[data-do=discard][disabled]'); i++) { if (await pg.$('#modal')) await pg.keyboard.press('Escape'); await pg.click(`.hand .card >> nth=${i}`); } await pg.click('[data-do=discard]'); continue; }
    await pg.waitForTimeout(300);
  }
  // manual action on a line card
  const lc = await pg.$('.row .card'); if (lc) { await lc.click(); await pg.waitForTimeout(100); if (await pg.$('[data-man=pb]')) await pg.click('[data-man=pb]'); }
  await pg.screenshot({ path: SH + '8solo-manual.png' });
  console.log((await pg.$$eval('.log div', d => d.slice(-4).map(x => x.textContent))));
  // pvp handoff
  await pg.click('[data-quit]'); await pg.click('#cfOk'); await pg.click('[data-nav=pvp]'); await pg.click('[data-start]'); await pg.waitForTimeout(500);
  await pg.screenshot({ path: SH + '9pvp.png' });
  const p = await pg.$('[data-handoff]'); console.log('handoff shown at start:', !!p);
  if (p) await p.click();
  await pg.click('[data-do=toattack]'); await pg.waitForTimeout(400);
  console.log('handoff after turn:', !!(await pg.$('[data-handoff]')));
  console.log(errs.slice(0, 10));
  await b.close();
})();
