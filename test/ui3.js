const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
const SH = '/home/user/so/test/shots/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(900);
  await pg.click('[data-nav=decks]'); await pg.waitForTimeout(300);
  await pg.hover('.gcell .card >> nth=0'); await pg.click('.gcell .card >> nth=0 >> .zb'); await pg.waitForTimeout(300);
  await pg.screenshot({ path: SH + 'z2deckzoom.png' });
  console.log('deck count after zoom click:', await pg.$eval('.dtotal', e => e.textContent));
  await pg.keyboard.press('Escape');
  await pg.click('[data-nav=menu]'); await pg.click('[data-nav=ai]'); await pg.click('[data-start]'); await pg.waitForTimeout(1500);
  await pg.dblclick('.hand .card >> nth=1'); await pg.waitForTimeout(300);
  await pg.screenshot({ path: SH + 'z3gamezoom.png' });
  console.log(errs);
  await b.close();
})();
