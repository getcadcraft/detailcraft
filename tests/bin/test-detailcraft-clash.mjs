#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-clash.mjs — the clash check read assembly by assembly and by cause, the proposals that were tried first, and bolts (clash-fix.js).
 * Expected figures are worked by hand, beside each case. Invented examples only.
 *   node bin/test-detailcraft-clash.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Cl = await load('clash.js'), Fx = await load('clash-fix.js'), Pr = await load('profiles.js'), { sampleModel } = await load('sample.js'), Pl = await load('plantsteel/plantsteel.js');
const { drawingSet } = await load('drawings.js'), { shopSet } = await load('shop.js'), Nc = await load('nc1.js'), { writeIfc } = await load('ifc.js'), { bendingSchedule } = await load('rebar.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);

const model = (fn) => { const m = new Md.Model(Md.starterState('Clash')), id = {}; m.change('set', (tx) => { tx.addProfile({ name: 'ROD 20', kind: 'CHS', D: 20, t: 9.9 }); fn(tx, id); }); return { m, id }; };
const marksOf = (m, b) => Object.assign(Mk.markParts(b), { footingMark: Mk.markFootings(m.state.footings) });
const look = (m, o = {}) => { const b = build(m.state), k = marksOf(m, b), l = [...Cl.clashCheck(m.state, b, o).clashes, ...Fx.boltClashes(m.state, b, o)]; return { b, k, l, r: Fx.reviewClashes(m.state, b, k, l, o) }; };
const causes = (q) => q.r.groups.map((g) => g.cause + ' ' + g.places.length).join();
const fixesOf = (q, cause = null) => Fx.fixesOf(q.r, q.r.groups.filter((g) => !cause || g.cause === cause).flatMap((g) => g.places));
const settle = (m, q, cause) => { const fixes = fixesOf(q, cause); m.change('fix', (tx) => Fx.applyFixes(tx, fixes)); return { fixes, after: look(m) }; };
const column = (tx, x, y = 0, H = 5000) => tx.addMember({ type: 'column', profile: 'W14x68', start: [x, y, 0], end: [x, y, H], rotation: 0 });
const W14 = Pr.getProfile('W14x68'), W12 = Pr.getProfile('W12x26');

// ---- the sample and old files ----
{
  const m = sampleModel(), text = JSON.stringify(m.state), b = build(m.state), built = JSON.stringify([b.parts, b.bolts, b.welds]);
  const steel = Cl.clashCheck(m.state, b).clashes, q = look(m), fixes = fixesOf(q);
  ok(steel.length === 6 && steel.every((c) => c.kind !== 'bolt'), 'the check of the parts finds what it did: the sample brace\'s six');
  ok(q.r.groups.reduce((n, g) => n + g.count, 0) === q.l.length && q.r.groups.every((g) => g.count === g.places.reduce((n, p) => n + p.clashes.length, 0)), 'every clash is in one group');
  ok(fixes.length === 2 && fixes.every((f) => f.kind === 'connect' && f.conn.type === 'gusset'), 'a gusset is proposed at each end of the brace', fixes);
  ok(JSON.stringify(m.state) === text && JSON.stringify([b.parts, b.bolts, b.welds]) === built && !m.undoStack.length, 'checking and trying change neither the model nor its parts');
  const s = settle(m, q);
  ok(!s.after.l.length, 'with them nothing clashes, bolts and all', s.after.l);
  // what is written is what an older version knows: two gussets with the sizes a gusset starts with, nothing else
  const was = JSON.parse(text), now = JSON.parse(JSON.stringify(m.state)), added = now.connections.splice(was.connections.length), plain = new Md.Model(was);
  plain.change('same by hand', (tx) => { for (const f of fixes) tx.addConnection({ ...f.conn }); });
  ok(added.length === 2 && JSON.stringify(plain.state) === JSON.stringify(m.state) && Object.keys(now).join() === Object.keys(JSON.parse(text)).join(), 'the file is the one made with Gusset by hand');
  m.undo(); ok(JSON.stringify(m.state.members) === JSON.stringify(JSON.parse(text).members) && m.state.connections.length === JSON.parse(text).connections.length, 'one undo step takes them back');
}

// ---- crossing braces and ends with no connection ----
{   // an X of rods of 20 between two columns, their ends on the columns' lines
  const { m } = model((tx) => { column(tx, 0); column(tx, 6000); for (const [a, b] of [[500, 4500], [4500, 500]]) tx.addMember({ type: 'brace', profile: 'ROD 20', start: [0, 0, a], end: [6000, 0, b] }); });
  const q = look(m), at = (c) => q.r.groups.filter((g) => g.cause === c).flatMap((g) => g.places);
  ok(at('cross').length === 1 && at('end').length === 4 && q.r.groups.length === 2, 'one crossing, and four like ends in one line', causes(q));
  ok(q.r.groups.at(-1).cause === 'cross', 'the gravest first: the crossing is last');
  const s = settle(m, q), cut = s.fixes.filter((f) => f.kind === 'shorten'), shift = s.fixes.filter((f) => f.kind === 'shift');
  // two rods in one plane: 10 + 10 to touch, and 2 clear
  ok(cut.length === 4 && shift.length === 1 && shift[0].by === 22 && Math.abs(shift[0].vec[1]) === 22 && !shift[0].vec[0] && !shift[0].vec[2], 'one rod moves 22 across the plane', shift);
  // the slope is 4000 in 6000: cos = 0.83205, sin = 0.5547. The corner of the square end is 10 sin nearer the column than its middle; it is clear at d / 2
  const need = (W14.d / 2 + 10 * 0.5547) / 0.83205;
  ok(cut.every((f) => f.by % 5 === 0 && f.by >= need && f.by <= need + 10), 'the ends are cut back past the flange, by fives, with no more than the 5 to spare and the rounding', [need, ...cut.map((f) => f.by)]);
  ok(!s.after.l.length, 'and nothing clashes', s.after.l);
  // the model with them applied: saved, opened again and drawn
  const again = new Md.Model(Md.readModel(m.toJSON()).state), o = look(again), all = (l) => { const st = l === o ? again.state : m.state, k = l.k; return JSON.stringify([[...k.partMark], drawingSet(st, l.b, k), shopSet(l.b, k), l.b.parts.filter((p) => !Nc.ncRefusal(p)).map((p) => Nc.writeNc1(p, { mark: k.partMark.get(p.id), count: 1 })), writeIfc(st, l.b, k, bendingSchedule([]), { now: new Date('2026-12-07T00:00:00Z') })]); };
  const text = all(o), cutLen = o.b.parts.find((p) => p.id === cut[0].member).length, both = cut.filter((f) => f.member === cut[0].member).reduce((n, f) => n + f.by, 0);
  ok(!o.l.length && text === all(s.after) && !/NaN/.test(text), 'saved and opened again: the same marks, drawings, NC and IFC, and no clash');
  near(cutLen, Math.hypot(6000, 4000) - both, 0.01, 'the rod is as long as its line less the two cuts');   // 7211.10
  m.undo(); ok(look(m).l.length === q.l.length, 'one undo step');
}
{   // an end through a thin web, square to it: the end is 100 past the web's middle, half the web is on this side of it
  const { m, id } = model((tx, i) => { i.g = tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, -2000, 3000], end: [0, 2000, 3000] }); i.r = tx.addMember({ type: 'brace', profile: 'ROD 20', start: [-100, 0, 3000], end: [4000, 0, 3000] }); tx.addHole(i.r, { face: 'web', x: 2100, y: 0, d: 6 }); });
  const q = look(m), hole = () => { const p = build(m.state).byId.get(id.r); return p.frame.o[0] + p.holes[0].x; }, x0 = hole();
  const s = settle(m, q), need = 100 + W12.tw / 2;
  ok(s.fixes.length === 1 && s.fixes[0].kind === 'shorten' && s.fixes[0].end === 'start' && s.fixes[0].by >= need && s.fixes[0].by <= need + 10, 'cut back past the web, not only out of the points looked at', [need, s.fixes]);
  ok(!s.after.l.length, 'and it is clear', s.after.l);
  near(x0, 2000, 1e-6, 'a hole 2100 from the start'); near(hole(), 2000, 1e-6, 'stays where it is when the start is cut back');
}
{   // the same web of 5.8, ends 50 to 280 past it, level and sloped: wherever the check finds one, the cut is past the web's middle and not more than it takes
  let n = 0; const bad = [];
  for (const e of [50, 85, 127, 162, 197, 267]) for (const rise of [0, 700]) {
    const { m } = model((tx) => { tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, -2000, 3000], end: [0, 2000, 3000] }); tx.addMember({ type: 'brace', profile: 'ROD 20', start: [-e, 0, 3000], end: [4000, 0, 3000 + rise] }); }), q = look(m);
    if (!q.l.length) continue;
    const by = fixesOf(q)[0]?.by, along = Math.hypot(4000 + e, rise) / (4000 + e), need = (e + W12.tw / 2) * along; n++;   // the rod's own thickness adds 10 sin on a slope: less than 2
    if (!(by >= need && by <= need + 12)) bad.push([e, rise, need, by]);
  }
  ok(n >= 10 && !bad.length, 'a thin web is not stepped over when a cut is tried', [n, bad]);
}
{   // past an end that needs more than 300, and one with something made at it, nothing is proposed
  const far = model((tx) => { tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, -2000, 3000], end: [0, 2000, 3000] }); tx.addMember({ type: 'brace', profile: 'ROD 20', start: [-310, 0, 3000], end: [4000, 0, 3000] }); }).m, q = look(far);
  ok(causes(q) === 'end 1' && Fx.fixOf(q.r, q.r.groups[0].places[0]) === null, 'an end 310 past the web: by hand', causes(q));
  const held = model((tx, i) => { column(tx, 0); i.r = tx.addMember({ type: 'brace', profile: 'ROD 20', start: [0, 0, 500], end: [4000, 0, 3000] }); i.p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [200, 0, 625], end: [300, 0, 687.5], position: 'middle', rotation: 90 }); tx.setAttach([i.p], i.r, 5); }).m, h = look(held);
  ok(h.l.length && h.r.groups.every((g) => g.places.every((p) => Fx.fixOf(h.r, p) === null)), 'a rod with a plate near its end is left alone', causes(h));
}
{   // a flat welded along the rod, or the rod welded to another member: neither the rod nor what it is welded to is cut or moved
  const set = (along, held) => { const { m } = model((tx) => { tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, -2000, 3000], end: [0, 2000, 3000] }); const r = tx.addMember({ type: 'brace', profile: 'ROD 20', start: [-100, 0, 3000], end: [4000, 0, 3000] }); if (along) tx.setAttach([tx.addMember({ type: 'plate', profile: 'PL6x20', start: [150, 0, 3013], end: [3900, 0, 3013], position: 'middle' })], r, 4); if (held) tx.setAttach([r], tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [3000, 200, 3200], end: [3000, 2000, 3200] }), 5); }), q = look(m); return [q.l.length > 0, fixesOf(q).length].join(); };
  ok(set(false, false) === 'true,1' && set(true, false) === 'true,0' && set(false, true) === 'true,0', 'what is welded together is left as it is', [set(false, false), set(true, false), set(false, true)]);
  const cross = (held) => { const { m } = model((tx) => { const ids = [[0, 4000], [4000, 0]].map(([a, b]) => tx.addMember({ type: 'brace', profile: 'ROD 20', start: [0, 0, a], end: [4000, 0, b] })), g = tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [8000, 0, 0], end: [9000, 0, 0] }); if (held) tx.setAttach(ids, g, 5); }); return fixesOf(look(m)).length; };
  ok(cross(false) === 1 && cross(true) === 0, 'nor is a brace welded to another member moved', [cross(false), cross(true)]);
}
{   // a member a pipe rack made: cut back, it is the person's own, and the rack's next change leaves it as it is
  const rec = Pl.clean(Pl.defaults('rack')), gens = [{ key: 'X', type: 'brace', profile: 'ROD 20', material: 'A36', start: [-100, 0, 3000], end: [4000, 0, 3000], rotation: 0, position: 'middle' }], { m } = model((tx, i) => { tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, -2000, 3000], end: [0, 2000, 3000] }); i.w = tx.addPlant({ rec, phase: 1 }, gens).id; });
  const id = m.state.members.find((x) => x.gen).id, s = settle(m, look(m)), x = m.member(id).start[0];
  m.change('rack', (tx) => tx.updatePlant(m.state.plant[0].id, rec, gens));
  ok(s.fixes.length === 1 && x === s.fixes[0].by - 100 && m.member(id).start[0] === x && !m.member(id).gen && !look(m).l.length, 'and the clash does not come back with it', [s.fixes, x, m.member(id)]);
}
{   // a rod is not moved into the nut of a bolt: the plate at y 39 has its nut from 18 to 34, where the rod would be moved to (12 to 32)
  const at = (nut) => { const { m } = model((tx) => { for (const [a, b] of [[0, 4000], [4000, 0]]) tx.addMember({ type: 'brace', profile: 'ROD 20', start: [0, 0, a], end: [4000, 0, b] }); if (nut) { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [2300, nut * 39, 1600], end: [2300, nut * 39, 1800], position: 'middle', rotation: 90 }); tx.addHole(p, { face: 'plate', x: 100, y: 0, d: 22 }); tx.addBolt({ d: 20, length: 50, grade: 'A325', head: [2300, nut * 34, 1700], axis: [0, nut, 0] }); } }); const q = look(m), s = settle(m, q); return { n: q.l.length, y: s.fixes[0]?.vec[1], left: s.after.l.length }; };
  const free = at(0), a = at(1), b = at(-1);
  ok(free.n === 1 && Math.abs(free.y) === 22 && a.y === -22 && b.y === 22 && !a.left && !b.left, 'it goes to the side with no bolt', [free, a, b]);
}

// ---- joints with no connection ----
{
  const { m, id } = model((tx, i) => { i.a = column(tx, 0); i.b = column(tx, 6000); i.g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top' }); i.br = tx.addMember({ type: 'brace', profile: 'L4X4X3/8', start: [0, 0, 500], end: [6000, 0, 3000] }); });
  const q = look(m), s = settle(m, q), of = (type, k) => s.fixes.filter((f) => f.kind === 'connect' && f.conn.type === type && f.conn[k] === (type === 'gusset' ? id.br : id.g)).map((f) => f.conn.end).sort().join();
  ok(s.fixes.length === 4 && of('sheartab', 'beam') === 'end,start' && of('gusset', 'brace') === 'end,start', 'a beam and an angle with nothing at their ends: shear tabs and gussets', s.fixes);
  ok(!s.after.l.length && !s.after.b.problems.some((p) => p.hard), 'and it is clear', s.after.l);
}
{   // a proposal that would not clear it is not made: a plate stands where the shear tab goes
  const { m, id } = model((tx, i) => { i.a = column(tx, 0); i.g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top' }); i.p = tx.addMember({ type: 'plate', profile: 'PL12x100', start: [230, -60, 4300], end: [230, 60, 4300], position: 'middle' }); });
  const q = look(m), tab = (l) => l.filter((f) => f.kind === 'connect').length;
  ok(q.l.some((c) => [c.aPart, c.bPart].includes(id.p)) && tab(fixesOf(q)) === 0, 'no shear tab where it would run into something', [causes(q), fixesOf(q)]);
  m.change('gone', (tx) => tx.removeMembers([id.p])); ok(tab(fixesOf(look(m))) === 1, 'without the plate it is proposed');
}

// ---- causes told but not settled ----
{   // a beam falling 10 in 72 with an end plate that stands on the column: the end is square to the beam, so a corner goes into the column
  const { m } = model((tx, i) => { column(tx, 0); i.g = tx.addMember({ type: 'beam', profile: 'W12x26', start: [W14.d / 2 + 20, 0, 4000], end: [6000, 0, 3194], position: 'top' }); const p = tx.addMember({ type: 'plate', profile: 'PL20x200', start: [W14.d / 2 + 10, 0, 3650], end: [W14.d / 2 + 10, 0, 4050], position: 'middle' }); tx.setAttach([p], i.g, 6); });
  const q = look(m); ok(causes(q) === 'square 1' && Fx.fixOf(q.r, q.r.groups[0].places[0]) === null, 'a square end on a slope is told as that, with no proposal', causes(q));
}
{
  const { m } = model((tx) => { const c = column(tx, 0); tx.addFooting({ x: 0, y: 0, top: 100 }); const g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [500, 3000, 4500], end: [6000, 3000, 4500], position: 'top' }); tx.addMember({ type: 'plate', profile: 'PL12x200', start: [3000, 3000, 4500], end: [3400, 3000, 4500], position: 'middle' }); void c; void g; });
  const q = look(m), foot = q.r.groups[0];
  ok(causes(q) === 'concrete 1,plate 1' && foot.places[0].asm.some((a) => a.startsWith('footing:')) && foot.marks.every(Boolean) && foot.marks.includes([...marksOf(m, q.b).footingMark.values()][0]), 'a column 100 in its footing before a plate in a flange, both sides by their mark', [causes(q), foot.marks]);
}

// ---- like places ----
{
  const { m } = model((tx) => { for (const y of [0, 5000, 10000]) { tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, y - 2000, 3000], end: [0, y + 2000, 3000] }); tx.addMember({ type: 'brace', profile: 'ROD 20', start: [-100, y, 3000], end: [4000, y, 3000] }); } });
  const q = look(m), g = q.r.groups; ok(g.length === 1 && g[0].places.length === 3 && g[0].count === 3, 'three like places are one line', causes(q));
  const s = settle(m, q); ok(s.fixes.length === 3 && new Set(s.fixes.map((f) => f.by)).size === 1 && !s.after.l.length && m.undoStack.length === 2, 'and are settled in one step', s.fixes);
}

// ---- bolts ----
const say = (l) => l.map((c) => c.how + ' ' + c.depth).join();
/** Two plates of 10 on each other, tops at 5 and 15, a hole in each, and a bolt from above. */
const two = (h1, h2, d, dx = 0) => { const { m } = model((tx) => { for (const [z, h] of [[0, h1], [10, h2]]) { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [0, 0, z], end: [300, 0, z] }); if (h) tx.addHole(p, { face: 'plate', x: 150, y: 0, d: h }); } tx.addBolt({ d, length: 60, grade: 'A325', head: [150 + dx, 0, 15], axis: [0, 0, -1] }); }); return Fx.boltClashes(m.state, build(m.state)); };
ok(two(22, 22, 20).length === 0, 'M20 in 22 fits');
ok(two(0, 22, 20).length === 1 && two(0, 22, 20)[0].how === 'hole', 'a plate with no hole for it', say(two(0, 22, 20)));
ok(say(two(22, 22, 30)) === 'small 4,small 4', 'M30 in 22: (30 - 22) / 2 = 4 of steel in its way, in both', say(two(22, 22, 30)));
ok(say(two(14, 22, 20)) === 'small 3', 'M20 in 14: 3, in that plate only', say(two(14, 22, 20)));
ok(say(two(19, 22, 20)) === 'small 0.5', 'and by less than the check\'s tolerance', say(two(19, 22, 20)));
ok(two(22, 22, 20, 25).length === 2, '25 beside its holes: in neither');
{   // two flanges, two holes: a bolt of 20 through the top one, whose hole is 14, is not told to be in the bottom one's 22
  const at = (top, bottom, z) => { const { m } = model((tx) => { const id = tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, 0, 0], end: [3000, 0, 0] }); for (const [face, d] of [['top', top], ['bottom', bottom]]) if (d) tx.addHole(id, { face, x: 1000, y: 40, d }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [1000, 40, z], axis: [0, 0, -1] }); }); return say(Fx.boltClashes(m.state, build(m.state))); };
  ok(at(14, 22, 180) === 'small 3' && at(14, 22, -130) === '', 'the hole of the flange it is in: (20 - 14) / 2 = 3 at the top, room at the bottom', at(14, 22, 180) + ' / ' + at(14, 22, -130));
  ok(at(0, 22, 180).startsWith('hole') && at(22, 0, 180) === '', 'a hole in the other flange only is no hole for it', at(0, 22, 180));
}
{   // where the head and the nut of a loose bolt go. The steel is from -5 to 15; the head is about 13 high and 32 wide, the nut 16 to 18 high
  const put = (length, z, plates = []) => { const { m, id } = model((tx, i) => { for (const [k, at] of [['a', 0], ['b', 10]]) { i[k] = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, at], end: [400, 0, at], position: 'middle' }); tx.addHole(i[k], { face: 'plate', x: 200, y: 0, d: 22 }); } tx.addBolt({ d: 20, length, grade: 'A325', head: [200, 0, z], axis: [0, 0, -1] }); for (const at of plates) tx.addMember({ type: 'plate', profile: 'PL10x100', start: [212, 0, at], end: [300, 0, at], position: 'middle' }); }); return Fx.boltClashes(m.state, build(m.state)).filter((c) => c.bPart !== id.a && c.bPart !== id.b); };
  ok(!put(60, 15).length, 'clear on both sides: nothing');
  ok(say(put(60, 15, [-14])).startsWith('head') && put(60, 15, [-14]).length === 1, 'a plate where its nut goes', put(60, 15, [-14]));
  ok(put(60, 15, [21]).length === 1, 'a plate where its head goes');
  ok(!put(28, 15, [-14]).length, 'only 8 past the steel, less than half of 20: threaded in, no nut');
  ok(put(72, 27, [21]).length === 1 && !put(72, 27).length, 'a length measured from the top of its head: the head is still taken to sit on the steel');
}
{   // where a loose bolt's steel ends: a part not shown is still held, and an opening in a plate's outline is a hole of it
  const at = (z2, { opening = null, by = null } = {}) => { const { m } = model((tx) => {
    const a = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 1000], end: [400, 0, 1000], position: 'middle' }); tx.addHole(a, { face: 'plate', x: 200, y: 0, d: 22 });
    const b = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, z2], end: [400, 0, z2], position: 'middle', phase: 2, ...(opening ? { outline: { pts: [[0, -100], [400, -100], [400, 100], [0, 100]], inner: [opening] } } : {}) }); if (!opening) tx.addHole(b, { face: 'plate', x: 200, y: 0, d: 22 });
    if (by) tx.addMember({ type: 'plate', profile: by[1], start: [212, 0, by[0]], end: [300, 0, by[0]], position: 'middle' });
    tx.addBolt({ d: 20, length: 70, grade: 'A325', head: [200, 0, 1005], axis: [0, 0, -1] }); }), b = build(m.state); return (...phases) => Fx.boltClashes(m.state, b, { phases: phases.length ? new Set(phases) : null }).filter((c) => c.how === 'head').length; };
  const gap = at(970, { by: [985, 'PL20x100'] }), beside = at(990, { by: [976, 'PL10x100'] }), slot = [[179, -11], [221, -11], [221, 11], [179, 11]];
  ok(gap() === 0 && gap(1) === 0, 'a plate not shown is still held: no nut between the two', [gap(), gap(1)]);
  ok(beside() === 1 && beside(1) === 1, 'and the plate at its nut is found', [beside(), beside(1)]);
  ok(at(990, { opening: slot })() === 0 && at(990, { opening: slot, by: [976, 'PL10x100'] })() === 1, 'an opening in the outline of a plate');
}
{   // the bolts of a connection: in their own holes nothing; a plate at a nut is found, by the connection's grip and, as loose bolts, by the steel
  const { m } = model((tx, i) => { i.a = column(tx, 0); i.g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top' }); tx.addConnection({ type: 'endplate', beam: i.g, end: 'start', column: i.a }); });
  ok(!look(m).l.length, 'an end plate\'s bolts: nothing', look(m).l);
  const e = build(m.state).bolts.find((x) => x.conn), at = (g) => e.head.map((v, k) => v + e.axis[k] * g);
  m.change('w', (tx) => { for (const g of [e.grip + 10, -8]) { const w = at(g); tx.addMember({ type: 'plate', profile: 'PL10x300', start: [w[0] - 60, w[1], w[2] + 8], end: [w[0], w[1], w[2] + 8], position: 'middle' }); } });
  const b = build(m.state), told = (l) => JSON.stringify(l.map((c) => [c.bolt, c.bPart, c.how]).sort()), own = Fx.boltClashes(m.state, b);
  const apart = Fx.boltClashes(m.state, { ...b, bolts: b.bolts.map((x, i) => ({ ...x, conn: null, loose: 'k' + i, grip: 0 })) });
  ok(own.length > 0 && told(own) === told(apart), 'the same bolts as loose ones meet the same parts', told(own) + ' ' + told(apart));
  const q = look(m), g = q.r.groups.find((x) => x.cause === 'bolt'); ok(g && g.parts.some((p) => p.includes('*')) && Fx.fixOf(q.r, g.places[0]) === null, 'listed as bolts, with no proposal');
}
{   // every kind of connection, with the sizes it starts with: its bolts are in their holes
  const kinds = {
    sheartab: (tx) => { const c = column(tx, 0), g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top' }); tx.addConnection({ type: 'sheartab', beam: g, end: 'start', column: c }); },
    baseplate: (tx) => tx.addConnection({ type: 'baseplate', column: column(tx, 0) }),
    splice: (tx) => { const [a, b] = [[0, 3000], [3000, 6000]].map(([x0, x1]) => tx.addMember({ type: 'beam', profile: 'W16x36', start: [x0, 0, 4500], end: [x1, 0, 4500], position: 'top' })); tx.addConnection({ type: 'splice', a, aEnd: 'end', b }); },
    mitre: (tx) => { const a = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4500], end: [3000, 0, 4500], position: 'middle' }), b = tx.addMember({ type: 'beam', profile: 'W16x36', start: [3000, 0, 4500], end: [6000, 0, 3500], position: 'middle' }); tx.addConnection({ type: 'mitre', a, aEnd: 'end', b, bEnd: 'start' }); },
  };
  for (const p of ['L4X4X3/8', 'PL10x100', 'HSS4x4x1/4']) kinds['gusset ' + p] = (tx) => { const c = column(tx, 0), br = tx.addMember({ type: 'brace', profile: p, start: [0, 0, 500], end: [4000, 0, 3000], ...(p.startsWith('PL') ? { rotation: 90 } : {}) }); tx.addConnection({ type: 'gusset', brace: br, end: 'start', support: c }); };
  for (const [name, fn] of Object.entries(kinds)) { const { m } = model(fn), b = build(m.state), l = Fx.boltClashes(m.state, b); ok(!b.problems.some((x) => x.hard) && b.parts.some((p) => p.conn) && !l.length, name + ': no bolt clash', [say(l), b.problems.map((x) => x.text)]); }
}

// ---- the assistants' tool ----
{
  const m = sampleModel(), b = build(m.state), k = marksOf(m, b), app = { model: () => m, built: () => b, marks: () => k };
  const v = (await load('agents.js')).detailTools(app).find((t) => t.name === 'clash_check').run({}), n = Cl.clashCheck(m.state, b).clashes.length;
  ok(v.total === n && v.clashes.length === n && v.clashes.every((c) => c.kind !== 'bolt'), 'clash_check: clashes and total are of the parts, as before');
  ok(v.boltsTotal === v.bolts.length && v.boltsTotal === Fx.boltClashes(m.state, b).length && v.bolts.every((c) => c.part.part && ['hole', 'small', 'head'].includes(c.why)), 'the bolts by themselves');
  ok(v.groupsTotal === v.groups.length && v.groups.some((g) => g.fix?.kind === 'connect' && g.fix.conn.type === 'gusset') && JSON.parse(JSON.stringify(v)).groups.length === v.groups.length, 'and the groups with their proposal');
}

// ---- the words ----
{
  const en = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
  for (const c of ['end', 'square', 'cross', 'member', 'plate', 'concrete', 'bolt']) ok(en['clash.cause.' + c] && en['clash.do.' + c], 'cause ' + c + ' has its name and what to do');
}

console.log(`detailcraft clash: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
