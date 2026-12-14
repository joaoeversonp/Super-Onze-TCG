// logo, abas do menu, livro de regras embutido, nome da fase e tela cheia
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await (await b.newContext({ viewport: { width: 1400, height: 860 } })).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1500);
  await pg.screenshot({ path: 'test/shots/ui16_menu.png' });
  await pg.click('[data-nav="rules"]'); await pg.waitForTimeout(1500);
  const rt = await pg.frames()[1].evaluate(() => document.title + ' | ' + document.body.innerText.slice(0, 80)).catch(e => 'ERRO ' + e.message);
  await pg.screenshot({ path: 'test/shots/ui16_rules.png' });
  await pg.click('[data-nav="menu"]'); await pg.waitForTimeout(300);
  await pg.click('[data-fs]'); await pg.waitForTimeout(500);
  const fs = await pg.evaluate(() => !!document.fullscreenElement);
  await pg.click('[data-fs]'); await pg.waitForTimeout(300);
  await pg.click('[data-nav="solo"]'); await pg.waitForTimeout(300); await pg.click('[data-start]');
  const seen = new Set();
  for (let i = 0; i < 30; i++) { await pg.waitForTimeout(100); const t = await pg.$$eval('.phaseb', e => e.map(x => x.innerText.replace(/\s+/g, ' '))); t.forEach(x => seen.add(x)); if (i === 6) await pg.screenshot({ path: 'test/shots/ui16_fase.png' }); }
  await pg.waitForTimeout(2500); await pg.screenshot({ path: 'test/shots/ui16_jogo.png' });
  console.log('regras:', rt, '| tela cheia:', fs, '| fases:', [...seen], '| erros:', errs);
  await b.close();
})();
