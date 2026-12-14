// Ryota Tori [Posição Extra]: pode ajudar no ataque ao lado do atacante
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
  const ids = await pg.evaluate(() => { const S = __so11.st.S, P = S.players[0], db = S.db;
    const take = n => { for (const z of [P.deck, P.hand, P.bench]) { const i = z.findIndex(x => x && db[x.id].name === n); if (i >= 0) { const x = z[i]; z.splice(i, 1); return x; } } };
    const a = P.line.find(x => x && SO.pos(db[x.id]).atk) || take('Shoma Hebimaru'); const t = take('Ryota Tori');
    P.line = [null, a, t, null, null]; S.turn = 2; S.phase = 'attack'; __so11.renderGame(); return [a.uid, t.uid, SO.pos(db[a.id]).atk]; });
  await pg.click(`.line [data-uid="${ids[0]}"], [data-uid="${ids[0]}"]`); await pg.waitForTimeout(450);
  await pg.click(`[data-uid="${ids[1]}"]`); await pg.waitForTimeout(300);
  const pick = await pg.evaluate(() => __so11.st.pick);
  console.log('atacante ok:', ids[2], 'pick:', JSON.stringify(pick));
  if (!(pick.main === 1 && pick.helpers.includes(2))) { console.log('FALHOU'); process.exitCode = 1; }
  console.log(errs); await b.close();
})();
