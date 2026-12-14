// Competition Rules 2 Dec 2026 through the screens: Major Games briefing days, AG relay team confirmation,
// bike equipment check position, athletes' guide rules, Rules & references page.
const { chromium } = require('playwright');
const URL = process.env.APP_URL || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = []; p.on('pageerror', e => errors.push(String(e)));
  await p.goto(URL);
  await p.waitForFunction(() => window.WTP && WTP.App && WTP.App.res);
  await p.evaluate(() => {
    const A = WTP.App, E = WTP.E;
    A.edit(() => {
      A.ev.races = [E.newRace('sprint', 'elite_women', '09:00', null, '2027-06-12'), E.newRace('standard', 'age_group', '08:00', null, '2027-06-13'),
        E.newRace('mixed_relay', 'age_group', '14:00', null, '2027-06-13')];
    });
    A.go('event');
  });
  const briefDate = () => p.evaluate(() => WTP.E.buildSessions(WTP.App.ev).find(s => s.id === 'athletes_briefing:elite').date);
  const before = await briefDate();
  const noSelectBefore = await p.locator('[data-k="ev-bd"]').count();
  await p.locator('[data-k="ev-mg"]').check();
  await p.locator('[data-k="ev-bd"]').selectOption('2');
  const after = await briefDate();
  const tc = await p.evaluate(() => WTP.E.buildSessions(WTP.App.ev).filter(s => s.key === 'team_confirmation').map(s => [s.date, s.start, s.end]));
  // positions: the optional bike check is offered, unticked
  await p.evaluate(() => WTP.App.go('positions'));
  const posText = await p.locator('main').innerText();
  const bikeCheckOff = await p.evaluate(() => WTP.App.ev.positions.bike_check.enabled === false);
  // athletes' guide rules
  const rules = await p.evaluate(() => WTP.Athletes.rules(WTP.App.ev, '').join('\n'));
  // rules page
  await p.evaluate(() => WTP.App.go('references'));
  const refText = await p.locator('main').innerText();
  const res = { before, after, noSelectBefore, tc, bikeCheckOff, errors };
  console.log(res);
  const ok = before === '2027-06-11' && after === '2027-06-10' && noSelectBefore === 0 &&
    JSON.stringify(tc) === JSON.stringify([['2027-06-12', 1140, 1200]]) && bikeCheckOff &&
    /Bike equipment check at check-in/.test(posText) &&
    /riding in transition means disqualification/.test(rules) && /CR 5\.2 g/.test(rules) && /safety buoy/.test(rules) &&
    /decided 1 hour before the start/.test(rules) &&
    /CR 4\.4 f/.test(refText) && /2 December 2026/.test(refText) && /CR 16\.13 e/.test(refText) && !errors.length;
  console.log(ok ? 'rules 2027 ui ok' : 'rules 2027 ui FAILED');
  await b.close(); process.exit(ok ? 0 : 1);
})();
