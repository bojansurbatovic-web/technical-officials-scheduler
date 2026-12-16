// Checks the JS engine against tests/golden.json (made by the Python engine of the Ubuntu app).
const assert = require('assert');
const W = require('./load')(['reference.js', 'engine.js']);
const E = W.E, ref = W.ref;
const golden = require('./golden.json');
const rnd = x => x == null ? null : Math.round(x * 1e6) / 1e6;
let fails = 0;
function same(name, what, a, b) {
  a = JSON.parse(JSON.stringify(a)); b = JSON.parse(JSON.stringify(b));
  try { assert.deepStrictEqual(a, b); }
  catch (e) {
    fails++;
    console.log(`FAIL ${name}: ${what}`);
    const A = JSON.stringify(a), B = JSON.stringify(b);
    let i = 0; while (i < A.length && A[i] === B[i]) i++;
    console.log('   js:', A.slice(Math.max(0, i - 120), i + 160));
    console.log('   py:', B.slice(Math.max(0, i - 120), i + 160));
  }
}
for (const g of golden) {
  const ev = JSON.parse(JSON.stringify(g.input));
  E.normalise(ev);
  E.autoAssign(ev, true);
  const res = E.evaluate(ev), x = g.expected;
  const sk = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
  same(g.name, 'assignments', sk(ev.assignments), sk(x.assignments));
  same(g.name, 'timelines', Object.fromEntries(Object.entries(res.timelines).map(([k, tl]) =>
    [k, Object.fromEntries(Object.entries(tl).filter(([m]) => m[0] !== '_').map(([m, v]) => [m, rnd(v)]))])), x.timelines);
  same(g.name, 'legs', Object.fromEntries(Object.entries(res.timelines).map(([k, tl]) =>
    [k, tl._legs.map(l => [l.d, rnd(l.min), l.t === null ? null : rnd(l.t)])])), x.legs);
  same(g.name, 'milestones', Object.fromEntries(ev.races.map(r => [r.id, E.milestones(r).map(m => m[0])])), x.milestones);
  same(g.name, 'sessions', res.sessions.map(s => [s.id, s.date, rnd(s.start), rnd(s.end), s.enabled, s.people, s.name, rnd(s.s)]), x.sessions);
  same(g.name, 'rows', res.rows.map(r => [r.key, r.official, r.status, r.role, rnd(r.start), rnd(r.end), r.date, r.race]), x.rows);
  same(g.name, 'conflicts', res.conflicts.map(c => [c.official, c.a, c.b, c.level, c.gap, c.a_time, c.b_time]), x.conflicts);
  same(g.name, 'officials', res.officials.map(o => [o.name, o.primary, o.secondary, o.conflicts, o.duties.length, rnd(o.busy_min), o.races]), x.officials);
  same(g.name, 'wt', res.wt_officials.map(w => [w.name, w.duties.length, w.conflicts]), x.wt);
  same(g.name, 'radios', res.radios, x.radios);
  same(g.name, 'warnings', res.warnings, x.warnings);
  same(g.name, 'daylight', res.daylight, x.daylight);
  same(g.name, 'dates', res.dates, x.dates);
  same(g.name, 'counts', [res.multiday, res.n_conflict, res.n_tight], [x.multiday, x.n_conflict, x.n_tight]);
  same(g.name, 'fmt', [0, 599.5, 1439.99, 1500.25, 3000].map(res.fmt), x.fmt);
  same(g.name, 'run_sheet', E.runSheet(ev, res).map(r => [r.race, r.item, rnd(r.time)]), x.run_sheet);
  console.log((fails ? '..' : 'ok') + `  ${g.name}`);
}
// multisports: plans saved before 1.1.0 open with the same timeline; a format change resets the legs
(function () {
  var old = E.newEvent('Old', '2027-06-12', [E.newRace('standard', 'elite_women', '10:00')]);
  var want = E.raceTimeline(old.races[0]), r = old.races[0];
  delete r.segments; delete r.sport;
  r.swim_m = 1500; r.bike_km = 40; r.run_km = 10; r.laps = { swim: 2, bike: 8, run: 4 };
  ['mtb_speed', 'snowbike_speed', 'trail_pace', 'snow_pace', 'ski_speed', 'skate_speed'].forEach(k => delete r.paces[k]);
  E.normalise(old);
  assert.strictEqual(r.sport, 'triathlon');
  var got = E.raceTimeline(r);
  ['swim_last_out', 't1_last', 't2_last', 'run_lap_last', 'winner', 'last_finisher'].forEach(k => assert.ok(Math.abs(got[k] - want[k]) < 1e-6, k));
  E.applyFormat(r, 'aq_sprint_cold');
  assert.strictEqual(JSON.stringify([r.sport, r.segments.map(x => x.d), 'swim_m' in r]), JSON.stringify(['aquathlon', ['swim', 'run'], false]));
  E.applyFormat(r, 'sprint');
  assert.deepStrictEqual([r.swim_m, r.laps.bike], [750, 4]);
  assert.strictEqual(E.legNames(E.newRace('du_sprint', 'elite_men')).join('|'), 'Run 1|Bike|Run 2');
  ref.FORMAT_ORDER.forEach(function (f) {
    var ev = E.newEvent('All', '2027-06-12', [E.newRace(f, 'age_group')]), res = E.evaluate(ev), tl = res.timelines[ev.races[0].id];
    assert.ok(tl.start < tl.winner && tl.winner <= tl.last_finisher, f);
  });
})();
// a few unit checks
assert.strictEqual(E.fmtHHMM(600.5), '10:01');
assert.strictEqual(E.fmtHHMM(-15), '-00:15');
assert.strictEqual(E.parseHHMM('9h05'), 545);
assert.strictEqual(E.parseHHMM('25:00'), null);
assert.strictEqual(E.parseDate('2027-02-30'), null);
assert.strictEqual(E.dayLabel('2026-11-21'), 'Sat 21.11.');
assert.strictEqual(E.protestMinutes({ format: 'long', category: 'elite_men' }), 45);
// Competition Rules 2 Dec 2026: plans saved before carry the old water temperature window 62-50 min -> 70-60;
// a window the person changed is kept; the 2.7 b(x) warning is not shown at Major Games
(function () {
  var old = E.newEvent('Old', '2027-06-12'); delete old.rules; old.settings.water_temp_start = 62; old.settings.water_temp_end = 50;
  E.normalise(old);
  assert.deepStrictEqual([old.settings.water_temp_start, old.settings.water_temp_end, old.rules], [70, 60, ref.RULES_EDITION]);
  var mine = E.newEvent('Mine', '2027-06-12'); delete mine.rules; mine.settings.water_temp_start = 75; mine.settings.water_temp_end = 55;
  E.normalise(mine);
  assert.deepStrictEqual([mine.settings.water_temp_start, mine.settings.water_temp_end], [75, 55]);
  var again = E.newEvent('New', '2027-06-12'); again.settings.water_temp_start = 62; again.settings.water_temp_end = 50;
  E.normalise(again);   // already on the 2027 rules: the person's own 62-50 stays
  assert.deepStrictEqual([again.settings.water_temp_start, again.settings.water_temp_end], [62, 50]);
  var ev = E.newEvent('Moved', '2027-06-12', [E.newRace('standard', 'elite_women', '10:00')]);
  ev.sessions = { 'athletes_briefing:elite': { start: '15:00', end: '16:00' } };
  assert.ok(E.startWindowWarnings(ev).some(function (w) { return /CR 2\.7 b\(x\)/.test(w); }));
  ev.event.major_games = true;
  assert.ok(!E.startWindowWarnings(ev).some(function (w) { return /2\.7 b/.test(w); }));
  ev.event.briefing_days = 2;
  var br = E.buildSessions(ev).filter(function (s) { return s.key === 'athletes_briefing'; })[0];
  assert.strictEqual(br.date, '2027-06-10');
})();
if (fails) { console.log(fails + ' differences'); process.exit(1); }
console.log(golden.length + ' golden events reproduced exactly');
