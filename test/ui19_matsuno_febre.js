// Matsuno [Contínuo] visível em campo e Febre Goleadora: no máximo uma fase de chute extra por turno
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const pg = await (await b.newContext({ viewport: { width: 1400, height: 860 } })).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1500);
  await pg.click('[data-nav="solo"]'); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const st = __so11.st; const v = st.decks.find(d => /Vermelho/.test(d.name)); st.setup.deck = [v.id, v.id]; });
  await pg.click('[data-start]'); await pg.waitForTimeout(800);
  const r = await pg.evaluate(() => {
    const st = __so11.st, S = st.S, db = __so11.db(), P = S.players[0];
    const byName = n => Object.values(db).find(c => c.name === n && c.kind === 'jogador');
    // monta a linha: Matsuno + 3 jogadores Raimon
    const mk = (c, i) => ({ uid: 'T' + i, id: c.id, owner: 0, pb: +c.power, tapped: false });
    const mat = byName('Kusuke Matsuno');
    const others = Object.values(db).filter(c => c.kind === 'jogador' && /raimon/i.test(c.school || '') && c.name !== 'Kusuke Matsuno').slice(0, 3);
    P.line = [mk(mat, 0), ...others.map((c, i) => mk(c, i + 1)), null].slice(0, P.line.length);
    S.db[mat.id] = mat; others.forEach(c => S.db[c.id] = c);
    const bonus = SO.contPB(S, P.line[0]);
    __so11.renderGame();
    const shown = document.querySelector('[data-uid="T0"] .e-st.p b')?.textContent;
    const buff = !!document.querySelector('[data-uid="T0"] .e-st.p.buff');
    // Febre encadeada: chute com febre, gol, chute extra com febre, gol -> segundo extra
    S.active = 0; S.cb = { stage: 'shot', att: ['T0', 'T1'], def: [], notes: [{ side: 0, v: 99999, why: 'teste' }], kicker: 'T0', febre: true, exh: [], lock: {}, abLock: {}, played: [0, 0] };
    S.phase = 'shot'; S.febreUsed = false; S.cb.prio = 0; S.cb.passes = 0;
    SO.pass(S, 0); SO.pass(S, 1);
    const after1 = { phase: S.phase, extra: S.cb && S.cb.extra };
    S.cb.kicker = 'T1'; S.cb.stage = 'shot'; S.phase = 'shot'; S.cb.notes = [{ side: 0, v: 99999, why: 'teste' }]; S.cb.febre = true; S.cb.prio = 0; S.cb.passes = 0;
    SO.pass(S, 0); SO.pass(S, 1);
    const after2 = { phase: S.phase, extra: S.cb && S.cb.extra };
    const febres = S.log.filter(l => /Febre Goleadora/.test(l.msg)).length;
    return { mat: mat.power, bonus, shown, buff, after1, after2, febres };
  });
  console.log(JSON.stringify(r), errs);
  await pg.screenshot({ path: 'test/shots/ui19.png' });
  const ok = r.bonus === 300 && +r.shown === +r.mat + 300 && r.buff && r.after1.phase === 'kick' && r.after2.phase !== 'kick' && r.febres === 1 && !errs.length;
  console.log(ok ? 'OK' : 'FALHOU'); await b.close();
})();
