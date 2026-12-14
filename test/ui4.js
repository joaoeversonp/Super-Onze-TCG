const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(900);
  await pg.click('[data-nav=ai]'); await pg.waitForTimeout(300);
  console.log('decks:', await pg.$$eval('#dk0 option', o => o.map(x => x.textContent)), 'P2:', await pg.$eval('#dk1', s => s.selectedOptions[0].textContent));
  await pg.click('[data-start]'); await pg.waitForTimeout(1200);
  const n0 = await pg.evaluate(() => { const S = __so11.st.S; S.pending = [{ p: 0, n: 1, why: 'Masaru Gojo' }]; __so11.renderGame(); return S.players[0].hand.length; });
  await pg.waitForTimeout(300);
  console.log('panel:', (await pg.textContent('.act')).slice(0, 160));
  await pg.click('.hand .card >> nth=0'); await pg.waitForTimeout(450); 
  await pg.screenshot({ path: '/home/user/so/test/shots/pend.png' });
  await pg.click('[data-do=pdiscard]'); await pg.waitForTimeout(400);
  console.log('hand', n0, '->', await pg.evaluate(() => __so11.st.S.players[0].hand.length), 'pending', await pg.evaluate(() => __so11.st.S.pending.length));
  console.log(errs); await b.close();
})();
