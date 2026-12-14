const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(900);
  await pg.click('[data-nav=ai]'); await pg.click('[data-start]'); await pg.waitForTimeout(1500);
  await pg.click('[data-concede]'); await pg.waitForTimeout(300); await pg.click('#cfOk'); await pg.waitForTimeout(1200);
  console.log((await pg.textContent('.act')).slice(0, 120));
  await pg.screenshot({ path: '/home/user/so/test/shots/concede.png' });
  console.log(errs); await b.close();
})();
