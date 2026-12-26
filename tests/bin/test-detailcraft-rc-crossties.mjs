#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-crossties.mjs — cross-ties in rectangular columns (rc/crossties.js, rc/bars.js): which middle bars get one, the bar's
 * shape and cut length against figures worked by hand, the check, the schedule, the section drawing, and a file from before. DOM-free.
 *   node bin/test-detailcraft-rc-crossties.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await load('model.js'), R = await load('rc-detail.js'), B = await load('rc/bars.js'), E = await load('rc/elements.js'), X = await load('rc/crossties.js'), S = await load('rc/sheets.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, m, tol = 0.5) => ok(Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);

// #3 tie 9.525 mm, #8 bar 25.4 mm, 40 mm cover (ACI 318-19)
const db = 9.525, rc = 2.5 * db, tail = 75;   // tie bend radius (inside diameter 4 db); both tails max(6 db, 75) for #3
const column = (o = {}) => ({ id: 'c', kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: 600, d: 400, cover: 40, long: { bar: '#8', nw: 5, nd: 3 }, ties: { bar: '#3', hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 }, ...o });
const build = (els, settings = {}) => R.rcBuild({ rc: R.cleanRc({ settings, elements: els.map((e, i) => ({ ...e, id: 'r' + i })) }) });
const item = (o, settings) => build([column(o)], settings).items[0];
const xties = (it) => it.res.groups.filter((g) => g.role === 'xtie');
const count = (gs) => gs.reduce((s, g) => s + g.count, 0);
const chk = (it) => it.checks.find((c) => c.id === 'crossties');

// ---- which middle bars need one
const need = (n, s, code = 'aci') => X.crossTiesNeeded(n, s, 25.4, code);
same(need(2, 300), [], '2 bars: none'); same(need(3, 150), [], '3 bars, 125 mm clear: none'); same(need(3, 200), [1], '3 bars, 175 mm clear');
same(need(4, 120), [2], '4 bars close together: one of the two'); same(need(5, 120), [2], '5 bars close together: the middle one');
same(need(6, 120), [2, 3], '6 bars: every other bar'); same(need(5, 200), [1, 2, 3], '175 mm clear: every middle bar');
same(need(3, 140, 'ec2'), [], 'EN: 140 mm between centers'); same(need(3, 160, 'ec2'), [1], 'EN: 160 mm between centers');
same(need(4, 120, 'ec2'), [], 'EN: both middle bars 120 mm from a corner bar'); same(need(5, 120, 'ec2'), [2], 'EN: the middle bar is 240 mm from a corner bar');
same(need(5, 60, 'ec2'), [], 'EN: 60 mm apart, all within 150 mm');

// ---- an older file: nothing changes
const old = E.cleanElement(column(), { has: () => true, get: R.barOf }).element;
ok(!('crossTies' in old), 'no cross-ties field unless turned on');
const was = item({});
ok(xties(was).length === 0 && was.res.groups.every((g) => g.role === 'long' || g.role === 'tie'), 'no cross-ties drawn');
ok(chk(was)?.status === 'fail' && chk(was).code === 'crossties-alt', '5 bars on a face with no cross-tie still warns', chk(was));
ok(!R.checkText(chk(was)).includes('{'), 'the warning reads in words', R.checkText(chk(was)));
const three = item({ w: 400, long: { bar: '#8', nw: 3, nd: 3 } });
ok(!chk(three), '3 bars within 150 mm: no check line, as before');

// ---- chosen automatically
const auto = item({ crossTies: { mode: 'auto' } });
// 600 wide: bar centers at xm = 300 - 40 - 9.525 - 12.7 = 237.775, spaced 118.9 (93.5 clear): the middle one of 5. 400 deep with 3 bars:
// centers 137.775 apart (112.4 clear): none.
same([auto.res.info.crossTies.w, auto.res.info.crossTies.d], [[2], []], 'the middle bar of the width faces');
const levels = auto.res.info.stations;
ok(count(xties(auto)) === levels.length, 'one at every tie level, the closer ones at the ends too', [count(xties(auto)), levels.length]);
ok(chk(auto)?.status === 'ok', 'the check passes', chk(auto));
ok(R.rcProblems(build([column({ crossTies: { mode: 'auto' } })])).every((p) => !/crossties/.test(p.code)), 'and is not listed as a problem');

// ---- shape, place and cut length. Out to out 400 - 2 x 40 = 320. Centre line: a leg of 320 - db between the outsides of the bends, less rc
// at each end, the two bends 135° and 90° (5π/4 · rc) and the two tails.
const [g] = xties(auto);
const cut = 320 - db - 2 * rc + 1.25 * Math.PI * rc + 2 * tail;
ok(g.shape === 'CT' && xties(auto).length === 1, 'one kind of bar, shape CT');
near(g.length, cut, 'cut length');
near(g.dims.A, 320, 'A out to out'); near(g.dims.B, tail, 'B the 135° tail'); near(g.dims.C, tail, 'C the 90° tail');
g.polys.forEach((pts, level) => {
  const seg = B.segments(pts, g.rc), arcs = seg.filter((s) => s.k === 'A').map((s) => Math.round(s.angle * 180 / Math.PI));
  const end = level % 2 ? -1 : 1;
  same(arcs, [135, 90], 'bends of cross-tie ' + level);
  ok(Math.sign(pts[1][1]) === end && Math.sign(pts[2][1]) === -end, 'the 90° hook alternates end for end, level ' + level);
  near(Math.max(...B.tessellate(pts, g.rc, 24).map((p) => Math.abs(p[1]))) + db / 2, 160, 'the bends reach the cover line, level ' + level);
  near(pts[1][0], -(25.4 + db) / 2, 'the leg beside the middle bar (x = 0), level ' + level, 0.01);
  near(pts[0][2], levels[level] + db, 'lying on the tie of its level', 0.01);
});

// ---- the schedule
const rows = build([column({ crossTies: { mode: 'auto' } })]).schedule.rows, row = rows.find((r) => r.shape === 'CT');
ok(row && row.count === levels.length && row.mark === '3C2', 'a schedule row of its own', row && [row.count, row.mark]);
near(row.totalWeight, row.count * cut * R.barOf('#3').mass / 1000, 'weight', 0.05);
same(rows.filter((r) => r.shape !== 'CT').map((r) => [r.mark, r.count, Math.round(r.length)]), build([column()]).schedule.rows.map((r) => [r.mark, r.count, Math.round(r.length)]), 'the other bars and their marks are as without');

// ---- by hand
const hand = item({ crossTies: { mode: 'hand', w: [1, 3, 3, 9, 0], d: [1] } });
same(hand.res.info.crossTies.w, [1, 3], 'only middle bars that exist, once each');
ok(count(xties(hand)) === 3 * levels.length && chk(hand).status === 'ok', 'two at the width faces and one at the depth faces: the middle bar between held ones may go without', chk(hand));
ok(chk(item({ crossTies: { mode: 'hand', w: [1], d: [] } })).code === 'crossties-alt', 'one at bar 1 leaves two side by side');
ok(chk(item({ crossTies: { mode: 'hand', w: [2], d: [] } })).status === 'ok', 'the middle one by hand answers it');
const across = xties(hand).find((x) => Math.abs(x.dims.A - 520) < 1);
ok(across && across.count === levels.length, 'the one across the width is 600 - 2 x 40 out to out', across?.dims);
near(across.polys[0][0][2], levels[0] + 2 * db, 'and lies on the other', 0.01);
const short = item({ w: 700, long: { bar: '#8', nw: 4, nd: 3 }, crossTies: { mode: 'hand', w: [1], d: [] } });   // 191.85 mm between centers, 166.45 clear
ok(chk(short).status === 'fail' && chk(short).code === 'crossties' && Math.abs(chk(short).found.value - 166.45) < 0.1, 'an unheld bar past 150 mm clear warns with the distance', chk(short));

// ---- larger ties: the 90° tail is 12 db (ACI 318-19 Table 25.3.2), and flipping the ends is still one bar
const big = item({ crossTies: { mode: 'auto' }, ties: { bar: '#6', hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 } });
ok(xties(big).length === 1, 'one kind of bar'); near(xties(big)[0].dims.B, 6 * 19.05, '#6 135° tail'); near(xties(big)[0].dims.C, 12 * 19.05, '#6 90° tail');

// ---- Eurocode
const ec = item({ long: { bar: 'H25', nw: 5, nd: 3 }, ties: { bar: 'H10', hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 } }, { code: 'ec2' });
ok(chk(ec)?.status === 'fail' && chk(ec).clause.endsWith('9.5.3 (6)'), 'EN 1992-1-1 9.5.3 (6) warns', chk(ec));
ok(!R.checkText(chk(ec)).includes('{'), 'in words', R.checkText(chk(ec)));
const ecAuto = item({ long: { bar: 'H25', nw: 5, nd: 3 }, ties: { bar: 'H10', hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 }, crossTies: { mode: 'auto' } }, { code: 'ec2' });
ok(chk(ecAuto)?.status === 'ok' && count(xties(ecAuto)) > 0, 'and automatic answers it', chk(ecAuto));

// ---- turning it on and off in a model, and the file
const m = new M.Model(M.emptyState('x'));
const { id, ...rest } = column();
m.change('a', (tx) => tx.addRc(rest));
const rcId = m.state.rc.elements[0].id;
m.change('b', (tx) => tx.updateRc(rcId, { crossTies: { mode: 'auto' } }));
m.change('c', (tx) => tx.updateRc(rcId, { crossTies: { mode: 'hand', w: [2], d: [] } }));
same(R.cleanRc(JSON.parse(JSON.stringify(m.state.rc))).elements[0].crossTies, { mode: 'hand', w: [2], d: [] }, 'saved and read back');
m.change('d', (tx) => tx.updateRc(rcId, { crossTies: null }));
ok(!('crossTies' in m.state.rc.elements[0]), 'turned off again, the field is gone');

// ---- the drawings: the section cuts the column with its cross-tie on it
const paper = { w: 420, h: 297, key: 'A3', k: 1 };
const sheet = (o) => { const r = build([column(o)]), it = r.items[0]; return S.elementSheet({ el: it.el, res: it.res, marks: r.schedule.byElement.get(it.el.id) }, { paper, textWidth: (s, h) => s.length * h * 0.6, w: (k) => k, bar: R.barOf, barLabel: (x) => x }); };
const paths = (sh) => sh.items.filter((i) => i.k === 'path').length, circles = (sh) => sh.items.filter((i) => i.k === 'circle').length;
const plain = sheet({}), crossed = sheet({ crossTies: { mode: 'auto' } });
ok(circles(crossed) === circles(plain), 'the section shows the same bars as dots');
ok(paths(crossed) >= paths(plain) + levels.length + 1, 'every cross-tie in the elevation and one in the section', [paths(plain), paths(crossed)]);
ok(crossed.labels.includes('3C2') && !plain.labels.includes('3C2'), 'with its mark', crossed.labels);

// ---- IFC: the cross-ties go out as ligatures, and the column's definition (which is what is read back) keeps the setting
const Ifc = await load('ifc.js'), Mk = await load('marks.js'), { build: parts } = await load('build.js');
const out = new M.Model(M.starterState('A'));
out.change('a', (tx) => tx.addRc({ ...rest, crossTies: { mode: 'auto' } }));
const b = Object.assign(parts(out.state), { rc: R.rcBuild(out.state) });
const text = Ifc.writeIfc(out.state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), b.rc.schedule, { now: new Date('2026-01-01T00:00:00Z') });
const ligatures = text.split('\n').filter((l) => l.includes('IFCREINFORCINGBAR(') && l.includes('.LIGATURE.'));
ok(ligatures.length === 2 * b.rc.items[0].res.info.stations.length, 'every tie and every cross-tie is a ligature', ligatures.length);
ok(text.includes('"crossTies":{"mode":"auto"}'), 'the definition keeps the setting');

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
