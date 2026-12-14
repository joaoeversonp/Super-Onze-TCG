// Modo on-line: duas janelas, cria sala, entra, joga clicando botões ao acaso e confere se as duas partidas ficam iguais
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
const N = +process.argv[2] || 250;
(async () => {
  const px = process.env.HTTPS_PROXY || process.env.https_proxy;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: [] });
  const mk = async () => { const ctx = await b.newContext({ viewport: { width: 1400, height: 860 } }); if (process.env.LOCAL_PEER !== '0') await ctx.addInitScript(() => { window.SO11_PEER_OPTS = { host: '127.0.0.1', port: 9000, path: '/myapp', secure: false, config: { iceServers: [] } }; }); const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', e => pg.errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') pg.errs.push('console: ' + m.text()); }); await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1500); return pg; };
  const A = await mk(), B = await mk();
  await A.click('[data-nav="online"]'); await A.fill('#nnick', 'João'); await A.click('[data-ncreate]');
  await A.waitForSelector('.netcode'); await A.waitForFunction(() => /Sala criada/.test(document.body.innerText), null, { timeout: 20000 });
  const code = await A.textContent('.netcode'); console.log('code', code);
  await B.click('[data-nav="online"]'); await B.fill('#nnick', 'Amigo'); await B.selectOption('#ndeck', { index: 1 });
  await B.fill('#ncode', code.toLowerCase()); await B.click('[data-njoin]');
  await A.waitForSelector('[data-nstart]:not([disabled])', { timeout: 30000 });
  await A.screenshot({ path: 'test/shots/net_lobby.png' });
  await A.click('[data-nstart]');
  await B.waitForSelector('#game', { timeout: 30000 }); await A.waitForTimeout(800);
  const hash = pg => pg.evaluate(() => __so11.net.hash(__so11.st.S));
  console.log('start hashes', await hash(A), await hash(B));
  let mism = 0;
  for (let i = 0; i < N; i++) {
    for (const pg of [A, B]) {
      await pg.evaluate(() => { const m = document.getElementById('modal'); if (m) { const ok = m.querySelector('[data-pk]'); if (ok) { ok.click(); const c = m.querySelector('#pkOk'); if (c && !c.disabled) c.click(); else m.querySelector('[data-close]')?.click(); } else m.querySelector('[data-close],button')?.click(); } });
      const acted = await pg.evaluate(() => {
        const r = Math.random();
        const disc = document.querySelector('.act [data-do="discard"],.act [data-do="pdiscard"]');
        if (disc) { if (!disc.disabled) { disc.click(); return 'disc'; } const h = document.querySelector('.hand [data-uid]:not(.sel2)'); if (h) { h.click(); return 'dsel'; } }
        if (r < 0.04) { const m = [...document.querySelectorAll('[data-sp],[data-draw],[data-man]')]; if (m.length) { m[Math.floor(Math.random() * m.length)].click(); return 'man'; } }
        const hand = [...document.querySelectorAll('.hand [data-uid]')];
        if (r < 0.35 && hand.length) { hand[Math.floor(Math.random() * hand.length)].click(); return 'hand'; }
        const line = [...document.querySelectorAll('.pitch .row:last-child [data-uid]')];
        if (r < 0.6 && line.length) { line[Math.floor(Math.random() * line.length)].click(); return 'line'; }
        const bt = [...document.querySelectorAll('.act button:not([disabled])')].filter(x => !x.matches('[data-quit],[data-concede],[data-again]'));
        const good = bt.filter(x => !x.matches('[data-do="pass"],[data-do="skip"],[data-do="noblock"]'));
        if (good.length && Math.random() < 0.7) { good[Math.floor(Math.random() * good.length)].click(); return 'good'; }
        if (bt.length) { bt[Math.floor(Math.random() * bt.length)].click(); return 'btn'; }
        return '';
      });
    }
    await A.waitForTimeout(120);
    if (i % 25 === 24) {
      await A.waitForTimeout(600);
      const [ha, hb] = [await hash(A), await hash(B)];
      const info = await A.evaluate(() => { const S = __so11.st.S; return `${S.half}T t${S.turn} ${S.phase} ${S.players[0].goals}x${S.players[1].goals} acts=${__so11.net.NET.acts.length}`; });
      console.log(i + 1, info, ha === hb ? 'IGUAL' : 'DIFERENTE ' + ha + ' ' + hb); if (ha !== hb) mism++;
      if (await A.evaluate(() => __so11.st.S.phase === 'over')) break;
    }
  }
  await A.screenshot({ path: 'test/shots/net_A.png' }); await B.screenshot({ path: 'test/shots/net_B.png' });
  console.log('erros A', A.errs.slice(0, 5), 'erros B', B.errs.slice(0, 5), 'divergências', mism);
  await b.close();
})();
