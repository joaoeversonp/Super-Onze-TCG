const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(900);
  await pg.click('[data-nav=ai]'); await pg.click('[data-start]'); await pg.waitForTimeout(1500);
  console.log(await pg.textContent('.hand-count'));
  const u = await pg.evaluate(() => { const S = __so11.st.S; const t = S.players[0].hand.find(h => S.db[h.id].kind === 'tecnica'); return t && t.uid; });
  if (u) { await pg.click(`[data-uid="${u}"]`); await pg.waitForTimeout(300); console.log(await pg.textContent('.side.detail .meta')); }
  await pg.screenshot({ path: '/home/user/so/test/shots/hc.png' });
  console.log(errs); await b.close();
})();
