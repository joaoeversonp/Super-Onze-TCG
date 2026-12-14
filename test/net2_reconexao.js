// Modo on-line: queda de conexão e recarregar a página do convidado no meio da partida
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const mk = async () => { const ctx = await b.newContext({ viewport: { width: 1400, height: 860 } }); await ctx.addInitScript(() => { window.SO11_PEER_OPTS = { host: '127.0.0.1', port: 9000, path: '/myapp', secure: false, config: { iceServers: [] } }; }); const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', e => pg.errs.push(e.message)); await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1500); return pg; };
  const A = await mk(), B = await mk();
  await A.click('[data-nav="online"]'); await A.click('[data-ncreate]');
  await A.waitForFunction(() => /Sala criada/.test(document.body.innerText), null, { timeout: 20000 });
  const code = await A.textContent('.netcode');
  await B.click('[data-nav="online"]'); await B.fill('#ncode', code); await B.click('[data-njoin]');
  await A.waitForSelector('[data-nstart]:not([disabled])', { timeout: 30000 }); await A.click('[data-nstart]');
  await B.waitForSelector('#game'); await A.waitForTimeout(500);
  const hash = pg => pg.evaluate(() => __so11.net.hash(__so11.st.S));
  // algumas jogadas: passa a fase com o botão principal de quem está na vez
  const step = async () => { for (const pg of [A, B]) await pg.evaluate(() => {
    const disc = document.querySelector('.act [data-do="discard"],.act [data-do="pdiscard"]');
    if (disc) { if (!disc.disabled) return disc.click(); const h = document.querySelector('.hand [data-uid]:not(.sel2)'); if (h) return h.click(); }
    const pr = ['pass','skip','noblock','toattack','gkblock']; for (const k of pr) { const x = document.querySelector(`.act [data-do="${k}"]:not([disabled])`); if (x) return x.click(); }
    const bt = [...document.querySelectorAll('.act button:not([disabled])')].filter(x => !x.matches('[data-quit],[data-concede],[data-again]')); if (bt.length) bt[0].click(); }); await A.waitForTimeout(200); };
  const info = async () => (await A.evaluate(() => { const S = __so11.st.S; return `${S.half}T t${S.turn} ${S.phase} acts=${__so11.net.NET.acts.length}`; })) + ' B.lost=' + (await B.evaluate(() => __so11.net.NET.lost + ' acts=' + __so11.net.NET.acts.length));
  for (let i = 0; i < 15; i++) await step();
  console.log(await info(),'antes', await hash(A), await hash(B));
  await B.evaluate(() => __so11.net.NET.conn.close());
  await A.waitForTimeout(1500);
  console.log('banner A:', await A.textContent('#netbar'), '| B:', await B.textContent('#netbar'));
  for (let i = 0; i < 3; i++) await step(); // host joga enquanto o outro está fora
  await B.waitForFunction(() => document.querySelector('#netbar') && document.querySelector('#netbar').className === 'ok', null, { timeout: 20000 });
  await A.waitForTimeout(800);
  console.log(await info(),'após reconectar', await hash(A), await hash(B), 'banner B:', await B.textContent('#netbar'));
  for (let i = 0; i < 10; i++) await step();
  console.log('jogando de novo', await hash(A), await hash(B));
  await B.reload(); await B.waitForTimeout(1500);
  await B.click('[data-nav="online"]'); await B.fill('#ncode', code); await B.click('[data-njoin]');
  await B.waitForSelector('#game', { timeout: 20000 }); await B.waitForTimeout(800);
  console.log(await info(),'após recarregar', await hash(A), await hash(B));
  for (let i = 0; i < 10; i++) await step();
  console.log(await info(),'final', await hash(A), await hash(B), await A.evaluate(() => __so11.net.NET.acts.length));
  await B.screenshot({ path: 'test/shots/net_reconexao_B.png' });
  // sair: o outro recebe aviso
  await B.evaluate(() => { document.querySelector('[data-quit]').click(); }); await B.waitForTimeout(300); await B.evaluate(() => { const b = [...document.querySelectorAll('#modal button')].find(x => /Sair/.test(x.textContent)); b && b.click(); });
  await A.waitForTimeout(1500); console.log('A após B sair:', await A.textContent('#netbar'));
  console.log('erros', A.errs, B.errs); await b.close();
})();
