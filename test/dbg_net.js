const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const mk = async (tag) => { const ctx = await b.newContext({ viewport: { width: 1400, height: 860 } }); await ctx.addInitScript(() => { window.SO11_PEER_OPTS = { host: '127.0.0.1', port: 9000, path: '/myapp', secure: false, debug: 2, config: { iceServers: [] } }; }); const pg = await ctx.newPage(); pg.on('console', m => console.log(tag, m.text().slice(0, 200))); await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1500); return pg; };
  const A = await mk('A'), B = await mk('B');
  await A.click('[data-nav="online"]'); await A.click('[data-ncreate]');
  await A.waitForFunction(() => /Sala criada/.test(document.body.innerText), null, { timeout: 20000 });
  const code = await A.textContent('.netcode');
  await B.click('[data-nav="online"]'); await B.fill('#ncode', code); await B.click('[data-njoin]');
  await A.waitForSelector('[data-nstart]:not([disabled])', { timeout: 30000 }); await A.click('[data-nstart]');
  await B.waitForSelector('#game'); await A.waitForTimeout(500);
  console.log('---- close');
  await B.evaluate(() => __so11.net.NET.conn.close());
  await A.waitForTimeout(9000);
  console.log('B lost', await B.evaluate(() => __so11.net.NET.lost));
  await b.close();
})();
