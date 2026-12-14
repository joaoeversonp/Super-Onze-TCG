const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file:///home/user/so/dist/super-onze-tcg.html'); await pg.waitForTimeout(900);
  await pg.click('[data-nav=solo]'); await pg.waitForTimeout(300);
  await pg.selectOption('#dk0', { label: 'Selvagem (exemplo)' }); await pg.selectOption('#first', '0'); await pg.waitForTimeout(200);
  await pg.click('[data-start]'); await pg.waitForTimeout(900);
  // Saruta + Hebimaru na preparação
  await pg.evaluate(() => { const S = __so11.st.S, P = S.players[0], db = S.db;
    const take = n => { for (const z of [P.deck, P.hand]) { const i = z.findIndex(x => db[x.id].name === n); if (i >= 0) return z.splice(i, 1)[0]; } };
    P.bench = [take('Noboru Saruta'), take('Chita Suizenji'), take('Ko Shishio'), null, null]; P.line = [null, null, take('Shoma Hebimaru'), null, null]; __so11.renderGame(); });
  await pg.waitForTimeout(300);
  console.log('prep btns:', await pg.$$eval('[data-prepab]', b => b.map(x => x.textContent)));
  await pg.click('[data-prepab][data-idx="-1"]'); await pg.waitForTimeout(300);
  await pg.click('#modal [data-pk] >> nth=1'); await pg.click('#pkOk'); await pg.waitForTimeout(300);
  await pg.click('[data-prepab][data-idx="0"]'); await pg.waitForTimeout(300);
  await pg.click('#modal [data-pk] >> nth=0'); await pg.click('#pkOk'); await pg.waitForTimeout(300);
  console.log(await pg.evaluate(() => __so11.st.S.log.slice(-5).map(l => l.msg)));
  // Chute Tarzan com repetição
  const tz = await pg.evaluate(() => { const S = __so11.st.S, P = S.players[0], db = S.db; const k = P.line.find(Boolean);
    const i = P.deck.findIndex(x => db[x.id].name === 'Chute Tarzan'); const t = P.deck.splice(i, 1)[0]; P.hand.push(t);
    S.turn = 2; S.phase = 'shot'; S.cb = { stage: 'shot', att: [k.uid], main: k.uid, kicker: k.uid, def: [], notes: [], prio: 0, passes: 0 }; __so11.renderGame(); return t.uid; });
  await pg.waitForTimeout(300); await pg.click(`[data-tech="${tz}"]`); await pg.waitForTimeout(300);
  console.log('panel:', (await pg.textContent('.act')).slice(0, 110));
  await pg.screenshot({ path: '/home/user/so/test/shots/tarzan.png' });
  await pg.click('[data-rep="1"]'); await pg.waitForTimeout(200); await pg.click('[data-rep="0"]'); await pg.waitForTimeout(300);
  console.log(await pg.evaluate(() => __so11.st.S.log.slice(-4).map(l => l.msg)), 'pending', await pg.evaluate(() => __so11.st.S.pending.length));
  console.log(errs); await b.close();
})();
