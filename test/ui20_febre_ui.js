// Febre Goleadora pelo fluxo real da interface: chutar, jogar a Técnica pelo botão, passar, gol -> painel "Fase de Chute extra"
const root = require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root + '/playwright');
const TECHS = process.argv[2] ? [process.argv[2]] : ['Gol Relâmpago', 'Furacão de Fogo', 'Baque Ultrassônico', 'Zona Mortal', 'Pinguim Imperial Nº 2', 'Furacão Dragão'];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  let allOk = true;
  for (const tech of TECHS) {
    const pg = await (await b.newContext({ viewport: { width: 1400, height: 860 } })).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack||'').split('\n').slice(1,4).join(' | ')));
    await pg.goto('file:///mnt/project-files/super-onze-tcg/dist/super-onze-tcg.html'); await pg.waitForTimeout(1200);
    await pg.click('[data-nav="solo"]'); await pg.waitForTimeout(200);
    await pg.click('[data-start]'); await pg.waitForTimeout(600);
    const setup = await pg.evaluate((tech) => {
      const st = __so11.st, S = st.S, db = __so11.db(), P = S.players[0], O = S.players[1];
      const all = Object.values(db); const tc = all.find(c => c.name === tech && c.kind === 'tecnica');
      const el = tc.element; const fx = SO.parseTech(tc);
      const mk = (c, i, own) => { S.db[c.id] = c; return { uid: 'U' + own + i, id: c.id, owner: own, pb: +c.power, tapped: false, debt: 0, tax: 0, under: [], part: false }; };
      // chutador: o primeiro jogador que satisfaz a Técnica
      const players = all.filter(c => c.kind === 'jogador');
      const def = players.find(c => c.element === el && SO.pos(c).def && !SO.pos(c).atk) || players.find(c => SO.pos(c).def);
      const mates = players.filter(c => c.element === el && c.school === tc.school);
      let found = null;
      for (const k of players.filter(c => SO.pos(c).atk || SO.pos(c).mid)) {
        P.line = [mk(k, 0, 0), mk(def, 1, 0), ...mates.slice(0, 3).map((c, i) => mk(c, i + 2, 0))].slice(0, P.line.length);
        const gkE = all.find(c => c.kind === 'goleiro' && /Endo/.test(c.name)); if (gkE) P.gk = mk(gkE, 9, 0);
        S.active = 0; S.phase = 'shot'; S.players[1].goals = 1; S.players[0].goals = 0; S.febreUsed = false;
        S.cb = { stage: 'shot', att: ['U00', 'U02'], def: [], notes: [], kicker: 'U00', prio: 0, passes: 0, exh: [], lock: {}, abLock: {}, played: [0, 0] };
        const x = { uid: 'TT', id: tc.id, owner: 0 }; S.db[tc.id] = tc; P.hand = [x];
        if (!SO.canTech(S, 0, 'TT')) { found = k.name; break; }
      }
      if (!found) return { err: 'nenhum chutador serve' };
      O.hand = []; if (O.gk) O.gk.pb = 0; for (const x of O.line) if (x) x.pb = 0;
      S.phase = 'kick'; S.cb.stage = 'kick'; delete S.cb.kicker; S.log.push({ msg: '--teste--' });
      st.sel = null; __so11.renderGame(); return { kicker: found };
    }, tech);
    if (setup.err) { console.log(tech, setup.err); allOk = false; await pg.close(); continue; }
    await pg.click('[data-kick="U00"]'); await pg.waitForTimeout(200);
    await pg.click('[data-tech="TT"]'); await pg.waitForTimeout(200);
    if (await pg.$('#pkOk')) { const o = await pg.$('.modal [data-pk], .modal .opt, .modal button:not(#pkOk)'); if (o) await o.click(); await pg.click('#pkOk'); await pg.waitForTimeout(200); }
    for (let i = 0; i < 2; i++) { const p = await pg.$('[data-do="pass"]'); if (p) { await p.click(); await pg.waitForTimeout(250); } }
    const r = await pg.evaluate(() => { const S = __so11.st.S; const i = S.log.findIndex(l => l.msg === '--teste--'); return { phase: S.phase, extra: S.cb && S.cb.extra, panel: (document.querySelector('.panel h3, h3.disp') || {}).textContent, log: S.log.slice(i + 1).map(l => l.msg) }; });
    const ok = r.phase === 'kick' && r.extra && /extra/.test(r.panel || '') && !errs.length;
    if (!ok) allOk = false;
    console.log(ok ? 'OK' : 'FALHOU', tech, '| chutador', setup.kicker, '|', r.phase, r.panel, errs.join(';'), ok ? '' : '\n  ' + r.log.join('\n  '));
    await pg.close();
  }
  console.log(allOk ? 'TUDO OK' : 'HÁ FALHAS'); await b.close();
})();
