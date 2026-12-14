// decks iniciais Vermelho/Azul/Verde/Roxo: navegador novo e troca dos exemplos antigos
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
const URL = 'file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); let bad = 0;
  const show = async pg => pg.evaluate(() => __so11.st.decks.map(d => `${d.name}: ${Object.values(d.cards).reduce((a, n) => a + n, 0)} ${SO.validateDeck(d, __so11.db()).ok ? 'ok' : 'INVÁLIDO'}`));
  { const pg = await (await b.newContext()).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(URL); await pg.waitForTimeout(1500); const r = await show(pg); console.log('novo:', r, errs);
    if (r.join() !== 'Vermelho: 41 ok,Azul: 41 ok,Verde: 41 ok,Roxo: 41 ok' || errs.length) bad++;
    await pg.reload(); await pg.waitForTimeout(1200); if ((await show(pg)).length !== 4) { bad++; console.log('duplicou'); } }
  { const ctx = await b.newContext(); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(URL); await pg.waitForTimeout(1200);
    await pg.evaluate(k => { localStorage.removeItem('so11.start1'); localStorage.setItem(k, JSON.stringify([{ id: 'dA', name: 'Raimon (exemplo)', gk: null, cards: {} }, { id: 'dB', name: 'Meu deck', gk: null, cards: {} }, { id: 'dC', name: 'Selvagem (exemplo)', gk: null, cards: {} }])); }, await pg.evaluate(() => Object.keys(localStorage).find(k => /deck/i.test(k))));
    await pg.reload(); await pg.waitForTimeout(1500); const r = await show(pg); console.log('antigo:', r, errs);
    if (r.length !== 5 || !r.some(x => x.startsWith('Meu deck')) || r.some(x => /exemplo/.test(x))) bad++; }
  console.log(bad ? 'FALHOU' : 'OK'); process.exitCode = bad ? 1 : 0; await b.close();
})();
