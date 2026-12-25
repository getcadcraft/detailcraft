#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-ties.mjs — closed ties and stirrups with 135° hooks (rc/bars.js, rc/elements.js): their cut length and shape against figures worked by hand.
 *   node bin/test-detailcraft-rc-ties.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await load('model.js'), R = await load('rc-detail.js'), B = await load('rc/bars.js'), L = await load('rc/loose.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } }, near = (a, b, m, tol = 0.5) => ok(Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);

// By hand: bend radius of the centre line 2.5 db (inside diameter 4 db, #3 to #5: ACI 318-19 table 25.3.2), tail max(6 db, 75 mm). A tie of outside size a x b, centre lines a - db by b - db,
// is four straight sides, each less a tangent of rc at both ends (8 rc in all), three bends of 90° and two of 135° (540° = 3π · rc) and two tails:
// 2 (a - db) + 2 (b - db) - 8 rc + 3π · rc + 2 tail
const DB = { '#3': 9.525, '#4': 12.7, '#5': 15.875 };
const hand = (bar, a, b) => { const db = DB[bar], rc = 2.5 * db; return 2 * (a - db) + 2 * (b - db) - 8 * rc + 3 * Math.PI * rc + 2 * Math.max(6 * db, 75); };
near(hand('#3', 320, 320), 1425.8, 'the hand formula, #3'); near(hand('#4', 320, 320), 1426.8, '#4'); near(hand('#5', 320, 320), 1463.5, '#5');

const column = (bar, w = 400, d = 400) => ({ id: 'c', kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w, d, cover: 40, long: { bar: '#8', nw: 3, nd: 3 }, ties: { bar, hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 } });
const beam = (bar, w = 300, h = 600) => ({ id: 'b', kind: 'beam', a: [0, 0, 0], b: [5000, 3000, 400], w, h, cover: 40, stir: { bar, hook: 135, s: 250, ends: { len: 1000, s: 125 }, first: 50 } });
const groups = (el) => { const m = new M.Model(M.emptyState('x')); m.change('a', (tx) => { const { id, ...rest } = el; tx.addRc(rest); }); return R.rcBuild(m.state).items[0].res.groups.filter((g) => g.shape === 'T'); };

const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
for (const bar of Object.keys(DB)) for (const [name, el, a, b] of [['column 400 x 400', column(bar), 320, 320], ['column 500 x 350', column(bar, 500, 350), 420, 270], ['sloping beam 300 x 600', beam(bar), 220, 520]]) {
  const gs = groups(el); ok(gs.length > 0, name + ' has ties');
  for (const g of gs) for (const pts of g.polys) {
    const db = DB[bar], rc = 2.5 * db, seg = B.segments(pts, g.rc), arcs = seg.filter((s) => s.k === 'A'), lines = seg.filter((s) => s.k === 'L').map((s) => dist(s.a, s.b)), at = bar + ' ' + name;
    near(g.rc, rc, at + ' bend radius', 0.01);
    // The ends are a bar apart along the piece, so the true path is a little longer than the flat one: under 1 mm.
    near(B.cutLength('T', pts, { set: 'astm', db }, g.rc), hand(bar, a, b), at + ' cut length', 1);
    near(lines[0], Math.max(6 * db, 75), at + ' first tail'); near(lines.at(-1), Math.max(6 * db, 75), at + ' second tail');
    ok(arcs.length === 5 && [135, 90, 90, 90, 135].every((v, i) => Math.abs(arcs[i].angle * 180 / Math.PI - v) < 3), at + ' bends');
    // Both hooks and the bend a corner bar sits in have one centre: the hooks go round the corner bar.
    ok(dist(arcs[0].c, arcs[4].c) < db + 1, at + ' both hooks round one bar: ' + dist(arcs[0].c, arcs[4].c));
    const o = B.outDims('T', pts, { db }, g.rc); near(Math.max(o.A, o.B), Math.max(a, b), at + ' long side'); near(Math.min(o.A, o.B), Math.min(a, b), at + ' short side'); near(o.C, Math.max(6 * db, 75), at + ' tail in the schedule');
    ok(L.classify(pts) === 'T', at + ' read back as a closed tie');
  }
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
