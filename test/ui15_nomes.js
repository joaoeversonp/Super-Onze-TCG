// v0.6: cartas diferentes com o mesmo nome (até 3 somando) e Goleiro com até 3 cópias
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await (await b.newContext({ viewport: { width: 1300, height: 900 } })).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1200);
  const ids = await pg.evaluate(() => { const v = Object.values(__so11.db()); return { g: v.filter(c => c.name === 'Shuya Goenji').sort((a, b) => a.cost - b.cost).map(c => c.id), gk: v.find(c => c.name === 'Mamoru Endo').id }; });
  await pg.click('[data-nav="decks"]'); await pg.waitForTimeout(400);
  await pg.click('[data-dnew]'); await pg.waitForTimeout(300);
  const add = async id => { await pg.click(`[data-addb="${id}"]`); await pg.waitForTimeout(80); };
  await add(ids.g[0]); await add(ids.g[0]); await add(ids.g[1]); await add(ids.g[1]); // 4ª deve falhar
  for (let i = 0; i < 4; i++) await add(ids.gk); // 4ª deve falhar
  const cards = await pg.evaluate(() => __so11.st.edit.cards);
  const toast = await pg.evaluate(() => document.body.innerText.match(/limite de 3[^\n]*/g));
  const cnt = await pg.$eval(`[data-addb="${ids.g[0]}"]`, e => e.parentElement.innerText.replace(/\s+/g, ' '));
  console.log('Goenji 3/5:', cards[ids.g[0]], cards[ids.g[1]], '| Endo:', cards[ids.gk], '| contador:', cnt, '| avisos:', toast, '| erros:', errs);
  const ok = cards[ids.g[0]] === 2 && cards[ids.g[1]] === 1 && cards[ids.gk] === 3 && !errs.length;
  await pg.screenshot({ path: 'test/shots/ui15.png' });
  console.log(ok ? 'OK' : 'FALHOU'); process.exitCode = ok ? 0 : 1; await b.close();
})();
