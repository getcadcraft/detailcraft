#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-short-member.mjs — a member shorter than the connections at its ends need (short-member.js): listed under Problems as a warning, the
 * model and its parts as they were. Every kind of connection just under and just over its need, both ends together, ends cut at an angle, kept results.
 *   node bin/test-detailcraft-short-member.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const T = await load('i18n.js');
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), EN = words('en');
T.init({ strings: EN });
const Md = await load('model.js'), { build } = await load('build.js'), P = await load('problems-detailcraft.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const SHORT = 'build.err.member-short', SIDE = 'build.err.member-short-side';
const scene = (f) => { const m = new Md.Model(Md.starterState('Short')); let id; m.change('set', (tx) => { id = f(tx); }); return { m, id }; };
/** What Problems says of a member being too short: [{ code, need, has, severity }]. */
const shorts = (b, state, id) => P.dcProblems(b, state, { strings: EN }).filter((p) => (p.code === SHORT || p.code === SIDE) && p.about[0]?.id === id)
  .map((p) => ({ code: p.code, need: p.req?.value, has: p.found?.value, severity: p.severity, text: p.text }));
const near = (a, b, tol = 0.11) => Math.abs(a - b) <= tol;

// ---- as found: a W16x26 with an end plate on a column at its start, then "End x" typed down to 180 ----
{
  const { m, id } = scene((tx) => {
    const c = tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000] });
    const b = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [0, 0, 3000], end: [5000, 0, 3000] });
    tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c });
    return b;
  });
  const typed = (x) => { m.change('End x', (tx) => tx.updateMember(id, { end: [x, 0, 3000] })); const b = build(m.state); return { b, part: b.byId.get(id), all: b.problems, got: shorts(b, m.state, id) }; };
  ok(!typed(5000).all.length, 'the beam as drawn: no problem');
  const was = JSON.stringify(m.state), q = typed(180);
  ok(q.part && q.part.length > 1 && q.part.length < 8, 'End x 180 leaves a few millimeters of beam', q.part?.length);
  ok(q.got.length === 1 && q.got[0].code === SHORT && q.got[0].need === 8 && near(q.got[0].has, q.part?.length), 'it is listed, with what the weld needs and what there is', JSON.stringify(q.got));
  ok(q.got[0]?.severity === 'warning', 'as a warning');
  ok(/^This member is too short for its connections: their welds and bolts need 8 mm of its length and it has \d+(\.\d)? mm\.$/.test(q.got[0]?.text || ''), 'in these words', q.got[0]?.text);
  ok(q.b.parts.filter((p) => p.conn).length === 1 && q.b.bolts.length === 8, 'its plate and bolts are made as before');
  ok(m.state.members.find((x) => x.id === id).end[0] === 180, 'the end typed is kept');
  const gone = typed(160);
  ok(!gone.part && !gone.got.length && gone.all.filter((p) => p.ref === id).length === 1 && gone.all.find((p) => p.ref === id).text === EN['build.err.cut-to-nothing'], 'nothing left of it: that message only', gone.all.map((p) => p.text).join(' | '));
  m.undo(); m.undo();
  ok(JSON.stringify(m.state) === was && !build(m.state).problems.length, 'undone: as drawn, no problem');
}

// ---- every kind of connection: `left` mm of member left by its cut-back; what it needs worked out by hand ----
const col = (tx, x = 0) => tx.addMember({ type: 'column', profile: 'W14x90', material: 'S355', start: [x, 0, 0], end: [x, 0, 8000] });   // 355.6 deep, its face 177.8 out
const bm = (tx, a, b) => tx.addMember({ type: 'beam', profile: 'W16x31', material: 'S355', start: a, end: b });   // tf 11.2
const FACE = 177.8, HOLE = { aisc: 26, en: 1.2 * 22 };   // the edge distance of an M20: Table J3.4M, or 1.2 · hole
const atColumn = (type, params, back) => (left) => [1, -1].map((dir) => scene((tx) => {
  const c = col(tx), N = [0, 0, 4000], O = [FACE + back + left, 0, 4000], b = dir > 0 ? bm(tx, N, O) : bm(tx, O, N);
  tx.addConnection({ type, beam: b, end: dir > 0 ? 'start' : 'end', column: c, params });
  return b;
}));
const upright = (params) => (left) => [scene((tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x90', material: 'S355', start: [0, 0, 0], end: [0, 0, left + 25] }); tx.addConnection({ type: 'baseplate', column: c, params }); return c; })];
const spliced = (first) => (left) => [scene((tx) => {
  const x = first ? left + 5 : 3000, a = bm(tx, [0, 0, 3000], [x, 0, 3000]), b = bm(tx, [x, 0, 3000], [x + (first ? 3000 : left + 5), 0, 3000]);
  tx.addConnection({ type: 'splice', a, aEnd: 'end', b });
  return first ? a : b;
})];
const brace = (profile, params) => (left) => {   // the cut-back is worked out by the gusset: read it from a long one, then draw the brace to leave `left`
  const make = (L) => scene((tx) => { const c = col(tx), k = L * Math.SQRT1_2, r = tx.addMember({ type: 'brace', profile, material: 'S355', start: [0, 0, 1000], end: [k, 0, 1000 + k] }); tx.addConnection({ type: 'gusset', brace: r, end: 'start', support: c, params }); return r; });
  const long = make(3000), back = 3000 - build(long.m.state).byId.get(long.id).length;
  return [make(back + left)];
};
const KINDS = [
  ['end plate, the fillet', atColumn('endplate', {}, 20), 8],
  ['end plate, a bigger fillet', atColumn('endplate', { weld: 12 }, 20), 12],
  ['end plate, a 45° bevel through the flange', atColumn('endplate', { fJoint: 1, fBevel: 45 }, 20), 11.2],
  ['end plate, beveled from both faces: the web fillet is longer', atColumn('endplate', { fJoint: 1, fBevel: 45, fDouble: 1 }, 20), 8],
  ['end plate, a partial bevel 9 deep', atColumn('endplate', { fJoint: 2, fBevel: 45, fDepth: 9, fThroat: 6, weld: 5 }, 20), 9],
  ['end plate with a haunch', atColumn('endplate', { haunchD: 200, haunchL: 500 }, 20), 500],
  ['shear tab', atColumn('sheartab', {}, 13), 65 - 13 + HOLE.aisc],
  ['shear tab, EN bolts', atColumn('sheartab', { grade: '8.8' }, 13), 65 - 13 + HOLE.en],
  ['clip angles bolted to the web', atColumn('clipangle', {}, 13), 60 - 13 + HOLE.aisc],
  ['clip angles welded to the web: the leg and its fillet', atColumn('clipangle', { webWeld: 1 }, 13), 101.6 - 13 + 6],
  ['a seated beam', atColumn('clipangle', { seat: 1 }, 13), 64 - 13 + HOLE.aisc],
  ['flange plates', atColumn('moment', { weld: 6, fpWeld: 10 }, 13), 50 + 2 * 75 + HOLE.aisc],
  ['base plate', upright({}), 8],
  ['base plate with stiffeners', upright({ stiffeners: 2 }), 150],
  ['base plate with four stiffeners', upright({ stiffeners: 4, stiffH: 180 }), 180],
  ['splice, the first piece', spliced(true), 40 + 2 * 75 + HOLE.aisc],
  ['splice, the second piece', spliced(false), 40 + 2 * 75 + HOLE.aisc],
  ['an angle on its gusset', brace('L4x4x3/8', {}), 40 + 2 * 75 + HOLE.aisc],
  ['a tube slotted over its gusset', brace('HSS4x4x1/4', {}), 200],
  ['a tube with a plate in its end', brace('HSS4x4x1/4', { tube: 1, lap: 180 }), 180],
];
for (const [name, make, need] of KINDS) for (const [left, flagged] of [[need - 0.4, true], [need + 0.4, false], [need * 0.5, true], [need + 3000, false]]) make(left).forEach(({ m, id }, i) => {
  const b = build(m.state), part = b.byId.get(id), got = shorts(b, m.state, id), at = name + (i ? ' at its other end' : '') + ', ' + left.toFixed(1) + ' mm left';
  ok(part && near(part.length, left), at + ': the scene', part?.length);
  ok(flagged ? got.length === 1 && got[0].code === SHORT && near(got[0].need, need) && near(got[0].has, left) : !got.length, at + (flagged ? ': listed' : ': quiet'), JSON.stringify(got) + ' need ' + need.toFixed(1));
});

// ---- both ends: added where they are on the same face, not where they pass each other ----
const both = (a, b, left) => scene((tx) => {
  const [t1, p1, k1] = a, [t2, p2, k2] = b, X = 2 * FACE + k1 + k2 + left, c = col(tx), d = col(tx, X), r = bm(tx, [0, 0, 4000], [X, 0, 4000]);
  tx.addConnection({ type: t1, beam: r, end: 'start', column: c, params: p1 }); tx.addConnection({ type: t2, beam: r, end: 'end', column: d, params: p2 });
  return r;
});
const PLATE = ['endplate', {}, 20], TAB = ['sheartab', {}, 13], SEAT = ['clipangle', { seat: 1 }, 13], TWO = [
  ['two shear tabs', TAB, TAB, 2 * 78],
  ['a shear tab and a seat', TAB, SEAT, 78],                        // web, and flanges
  ['a shear tab and an end plate', TAB, PLATE, 78 + 8],
  ['two end plates: a 70 mm bolt and its 13 mm head go in between', PLATE, PLATE, 70 + 13],
  ['two haunches', ['endplate', { haunchD: 200 }, 20], ['endplate', { haunchD: 200, haunchL: 400 }, 20], 1000],
];
for (const [name, a, b, need] of TWO) for (const [left, flagged] of [[need - 0.4, true], [need + 0.4, false]]) for (const [p, q] of [[a, b], [b, a]]) {
  const { m, id } = both(p, q, left), B = build(m.state), got = shorts(B, m.state, id);
  ok(near(B.byId.get(id)?.length, left), name + ', ' + left.toFixed(1) + ' mm left: the scene', B.byId.get(id)?.length);
  ok(flagged ? got.length === 1 && near(got[0].need, need) : !got.length, name + ', ' + left.toFixed(1) + ' mm left' + (flagged ? ': listed' : ': quiet'), JSON.stringify(got));
}
{
  const g = build(both(PLATE, PLATE, 500).m.state).bolts[0];
  ok(g.length === 70 && g.d === 20, 'the bolt of that sum', g.length + ' × ' + g.d);
}

// ---- an end cut at an angle: its shortest side is what the welds have ----
{
  const mitred = (h) => scene((tx) => { const a = tx.addMember({ type: 'column', profile: 'W16x31', material: 'S355', start: [0, 0, 0], end: [0, 0, 3000] }), b = bm(tx, [0, 0, 3000], [h, 0, 3000]); tx.addConnection({ type: 'mitre', a, aEnd: 'end', b, bEnd: 'start', params: { plates: 1 } }); return b; });
  for (const [side, flagged] of [[3, true], [7.5, true], [8.5, false], [400, false]]) {
    const { m, id } = mitred(side + 403.86 / 2 + 20 * Math.SQRT2), b = build(m.state), got = shorts(b, m.state, id);   // a W16x31 is 403.86 deep, square to the column; the plate, 20 thick, lies on the slope
    ok(near(b.byId.get(id).length, side + 403.86), 'a miter with ' + side + ' mm on its inside: the scene', b.byId.get(id).length);
    ok(flagged ? got.length === 1 && got[0].code === SIDE && got[0].need === 8 && near(got[0].has, side) : !got.length, 'a miter with ' + side + ' mm on its inside' + (flagged ? ': listed, by its shortest side' : ': quiet'), JSON.stringify(got));
  }
  const skewed = (L) => scene((tx) => { const c = col(tx), b = bm(tx, [0, 0, 4000], [L * Math.cos(Math.PI / 6), L * Math.sin(Math.PI / 6), 4000]); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { width: 220 } }); return b; });
  const a = skewed(270), b = skewed(400), A = build(a.m.state), B = build(b.m.state), got = shorts(A, a.m.state, a.id);
  ok(got.length === 1 && got[0].code === SIDE && A.byId.get(a.id).length > 80, 'an end plate at 30°: 80 mm along its middle, nothing on one side', JSON.stringify(got));
  ok(!shorts(B, b.m.state, b.id).length, 'and longer: quiet');
}

// ---- beams of ordinary length, level, sloped and skewed, with a joint at both ends: quiet ----
{
  let made = 0; const loud = [];
  for (const [t1, p1] of [PLATE, TAB, SEAT, ['clipangle', {}], ['clipangle', { webWeld: 1 }], ['moment', {}]]) for (const slope of [0, 10, 25, 40]) for (const skew of [0, 15, 35]) for (const X of [1500, 6000]) {
    const { m, id } = scene((tx) => {
      const y = X * Math.tan(skew * Math.PI / 180), z = 4000 + X * Math.tan(slope * Math.PI / 180), c = col(tx), d = tx.addMember({ type: 'column', profile: 'W14x90', material: 'S355', start: [X, y, 0], end: [X, y, 12000] }), r = bm(tx, [0, 0, 4000], [X, y, z]);
      for (const [end, column] of [['start', c], ['end', d]]) tx.addConnection({ type: t1, beam: r, end, column, params: p1 });
      return r;
    });
    const b = build(m.state);
    if (b.parts.some((p) => p.conn)) made++;
    if (shorts(b, m.state, id).length) loud.push([t1, slope, skew, X].join(' '));
  }
  ok(made > 50 && !loud.length, 'beams 1.5 and 6 m long are quiet', made + ' made; ' + loud.join(', '));
}

// ---- results kept between builds say the same, and a purlin or a member with no connection is let be ----
{
  const { m, id } = both(TAB, PLATE, 3000), cache = {}, far = m.state.members.find((x) => x.id === id).end[0];
  const same = (what) => { const a = build(m.state, { cache }), b = build(m.state); ok(JSON.stringify(a.problems) === JSON.stringify(b.problems), 'kept results: ' + what); return shorts(a, m.state, id).length; };
  same('first');
  const cols = m.state.members.filter((x) => x.type === 'column').map((x) => x.id), to = (x) => m.change('x', (tx) => { tx.updateMember(cols[1], { start: [x, 0, 0], end: [x, 0, 8000] }); tx.updateMember(id, { end: [x, 0, 4000] }); });
  to(440); ok(same('moved in') === 1, 'the second column moved in: listed');
  m.change('w', (tx) => tx.updateConnection(m.state.connections[0].id, { eh: 40, width: 90 })); same('its tab changed');
  to(far); ok(same('moved back') === 0, 'moved back: quiet');
  const p = scene((tx) => { const s = bm(tx, [0, 0, 3000], [0, 6000, 3000]), r = tx.addMember({ type: 'beam', profile: 'HSS4x4x1/4', start: [-60, 3000, 3252.75], end: [60, 3000, 3252.75], position: 'middle' }); tx.addConnection({ type: 'purlin', support: s, purlin: r }); return r; });
  ok(!shorts(build(p.m.state), p.m.state, p.id).length, 'a purlin over its cleat has no end there');
  const lone = scene((tx) => bm(tx, [0, 0, 0], [5, 0, 0]));
  ok(!build(lone.m.state).problems.length, 'a 5 mm piece with no connection is a 5 mm piece');
}

// ---- the languages the messages are written in ----
for (const l of ['es-ES', 'es-MX']) { const w = words(l); for (const k of [SHORT, SIDE]) ok(w[k] && w[k] !== EN[k] && ['{min}', '{l}'].every((v) => w[k].includes(v)), l + ' has ' + k); }

console.log((fail ? 'FAILED: ' : 'ok: ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
