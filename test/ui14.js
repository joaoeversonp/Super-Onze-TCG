// carta salva no navegador mais antiga que a base embutida: vale a embutida
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await b.newContext(), pg = await ctx.newPage();
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(900);
  await pg.evaluate(async () => { const db = JSON.parse(JSON.stringify(__so11.base())); const t = Object.values(db).find(c => c.name === 'Ryota Tori'); t.cost = 3; t.updatedAt = 1;
    const x = Object.values(db).find(c => c.name === 'Mamoru Endo'); x.updatedAt = 9e15; x.power = 999; await __so11.idb.set('cards', db); });
  await pg.reload(); await pg.waitForTimeout(1200);
  const r = await pg.evaluate(() => { const v = Object.values(__so11.db()); return [v.find(c => c.name === 'Ryota Tori').cost, v.find(c => c.name === 'Mamoru Endo').power]; });
  console.log('Tori custo', r[0], '| Endo importado mais novo', r[1]);
  if (+r[0] !== 2 || +r[1] !== 999) { console.log('FALHOU'); process.exitCode = 1; }
  await b.close();
})();
