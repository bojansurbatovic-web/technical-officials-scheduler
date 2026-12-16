// Multisports (CR Appendix A, 2 Dec 2026) through the screens: sport choice, formats of that sport, legs editor,
// paces of the legs, officials that follow the legs, athletes' guide and run sheet.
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
    A.edit(() => { A.ev.races = [E.newRace('sprint', 'elite_men', '10:00', null, '2027-05-01')]; });
    A.go('races');
  });
  const rid = await p.evaluate(() => WTP.App.ev.races[0].id);
  const res = {};
  // switch the race to duathlon: the format list shows only duathlon formats, the legs are run – bike – run
  await p.locator(`[data-k="r-${rid}-sport"]`).selectOption('duathlon');
  await p.waitForTimeout(150);
  res.fmtOptions = await p.locator(`[data-k="r-${rid}-fmt"] option`).allTextContents();
  res.race = await p.evaluate(() => { const r = WTP.App.ev.races[0]; return [r.sport, r.format, r.name, r.segments.map(x => x.d).join('-')]; });
  await p.locator('.race-card').first().locator('summary', { hasText: 'Course, laps and stations' }).click();
  res.legLabels = await p.locator('.race-card').first().locator('.flabel').allTextContents();
  const km0 = p.locator(`[data-k="r-${rid}-km0"]`);
  await km0.fill('6'); await km0.press('Tab'); await p.waitForTimeout(150);
  res.run1 = await p.evaluate(() => WTP.App.ev.races[0].segments[0].km);
  // pick the aquathlon cold-water format: swim – run, no bike paces
  await p.locator(`[data-k="r-${rid}-sport"]`).selectOption('aquathlon');
  await p.locator(`[data-k="r-${rid}-fmt"]`).selectOption('aq_sprint_cold');
  await p.waitForTimeout(150);
  await p.locator('.race-card').first().locator('summary', { hasText: 'Paces' }).click();
  res.paceLabels = (await p.locator('.race-card').first().locator('.flabel').allTextContents()).filter(t => /pace|speed/i.test(t));
  // winter: Chief Ski is needed, Chief Swim is not
  await p.locator(`[data-k="r-${rid}-sport"]`).selectOption('winter_triathlon');
  await p.waitForTimeout(150);
  res.winterLegs = await p.evaluate(() => WTP.E.legNames(WTP.App.ev.races[0]).join(' | '));
  await p.evaluate(() => WTP.App.go('positions'));
  const posText = await p.locator('main').innerText();
  res.chiefSkiNeeded = /Chief Ski/.test(posText);
  res.swimNotNeeded = await p.evaluate(() => !WTP.App.ev.races.some(r => WTP.E.raceApplies(r, 'swim')));
  // run sheet and guide name the legs
  await p.evaluate(() => WTP.App.go('timeline'));
  const tlText = await p.locator('main').innerText();
  res.runSheet = /Ski 1 leader starts/.test(tlText) && /Run \(snow\) 1/.test(tlText);
  res.guide = await p.evaluate(() => WTP.Athletes.rules(WTP.App.ev, '').join(' '));
  console.log(res, errors);
  const ok = res.fmtOptions.length === 9 && res.fmtOptions.every(t => /^Duathlon/.test(t)) &&
    res.race[0] === 'duathlon' && res.race[1] === 'du_super_sprint' && res.race[3] === 'run-bike-run' && /Duathlon super-sprint/.test(res.race[2]) &&
    res.legLabels.includes('Run 1 (km)') && res.legLabels.includes('Bike (km)') && res.legLabels.includes('Run 2 laps') && res.run1 === 6 &&
    res.paceLabels.join('|') === 'Swim pace (min/100 m)|Run pace (min/km)' &&
    res.winterLegs === 'Run (snow) 1 | Bike (snow) 1 | Ski 1 | Run (snow) 2 | Bike (snow) 2 | Ski 2' &&
    res.chiefSkiNeeded && res.swimNotNeeded && res.runSheet && /Skis are checked/.test(res.guide) && !/Wetsuit/.test(res.guide) && !errors.length;
  console.log(ok ? 'multisport ui ok' : 'multisport ui FAILED');
  await b.close(); process.exit(ok ? 0 : 1);
})();
