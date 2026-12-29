#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gusset.mjs — a brace tube with a plate slotted into its end and bolted to the gusset: the connection's own gusset or a plate that
 * is already there, its drawings, NC and IFC, files and templates, and gussets that do not use it. Invented examples only; the figures are worked by hand.
 *   node bin/test-detailcraft-gusset.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Cn = await load('connections.js'), Cl = await load('clash.js'), Dw = await load('drawings.js');
const Nc = await load('nc1.js'), { writeIfc } = await load('ifc.js'), Pt = await load('plate.js'), Fd = await load('field-details.js'), Tf = await load('transform.js'), Tp = await load('conn-templates.js'), Jc = await load('joint-check.js'), Ag = await load('agents.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), sub = (a, b) => a.map((v, i) => v - b[i]);
const text = (b, ref) => b.problems.filter((x) => x.ref === ref).map((x) => x.text).join(' | ');
const words = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const holesAt = (p) => p.holes.map((h) => Dw.holeGeom(p, h).c);
/** Every bolt of a connection goes through one hole in each of two parts, within its grip. */
const through = (b, conn) => { const all = b.parts.flatMap(holesAt); return b.bolts.filter((x) => x.conn === conn).every((x) => all.filter((h) => { const q = sub(h, x.head), s = dot(q, x.axis); return s > 0 && s < x.grip && Math.hypot(...q.map((v, i) => v - s * x.axis[i])) < 0.02; }).length === 2); };

/** A W14x68 (355.6 deep) standing on a base plate, a brace leaving it at 3 in 4 from 500 up. */
const joint = (profile, params, o = {}) => {
  const m = new Md.Model(Md.starterState('Example')), id = {};
  m.change('make', (tx) => {
    id.c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 5000] });
    id.b = tx.addMember({ type: 'brace', profile, start: [0, 0, 500], end: [4000, 0, 3500], ...o });
    tx.addConnection({ type: 'baseplate', column: id.c });
    id.j = tx.addConnection({ type: 'gusset', brace: id.b, end: 'start', support: id.c, params });
  });
  return { m, id, b: build(m.state) };
};
const D = [0.8, 0, 0.6];

// its own gusset, on either side
for (const tubeSide of [0, 1]) {
  const { m, id, b } = joint('HSS6x6x1/4', { tube: 1, tubeSide }), tag = tubeSide ? 'other side' : 'one side', k = Mk.markParts(b);
  const g = b.byId.get(id.j + '.gusset'), p = b.byId.get(id.j + '.plate'), br = b.byId.get(id.b);
  ok(g && p && !text(b, id.j) && !Cl.clashCheck(m.state, b).clashes.length, tag + ': a gusset and a plate, no warning, no clash ' + text(b, id.j));
  // the plate: 80 + 2 × 40 = 160 for the bolts, 152.4 + 2 × 6 = 164.4 for the tube and its welds: 165. It stands out 40 + 2 × 75 + 50 = 240 and goes 200 in
  near(p.profile.b, 165, 1e-6, tag + ': its width'); near(p.length, 440, 1e-6, tag + ': its length');
  near(dot(sub(p.start, br.start), D), -240, 1e-6, tag + ': how far it stands out');
  // its lower corner clears the flange by 25: 0.8 (s - 240) - 0.6 × 82.5 = 177.8 + 25
  near(br.setback.start, 240 + (177.8 + 25 + 49.5) / 0.8, 0.01, tag + ': the tube is cut back');
  near(p.start[1], 0, 1e-6, tag + ': the plate in the tube\'s middle'); near(Math.abs(g.start[1]), 12, 1e-6, tag + ': the gusset against it');
  ok(Math.sign(g.start[1]) === (Math.sign(joint('HSS6x6x1/4', { tube: 1 }).b.byId.get(id.j + '.gusset').start[1]) * (tubeSide ? -1 : 1)), tag + ': on the side asked for');
  // the farthest bolt at 505.375 along the brace: 0.8 × 505.375 + 0.6 × 40 + 40 from the column's axis; 234 along the column = 0.6 × 150 + 0.8 × 80 + 2 × 40
  near(g.profile.b, 0.8 * 505.375 + 64 - 177.8, 0.01, tag + ': the gusset out from the column'); near(g.length, 234, 0.01, tag + ': and along it');
  near(Math.max(...Pt.worldCorners(g).map((c) => dot(sub(c, br.start), D))), -10, 0.01, tag + ': it stops 10 short of the tube (50 less 40)');
  ok(g.outline.pts.length === 5, tag + ': one corner cut');
  const bolts = b.bolts.filter((x) => x.conn === id.j);
  ok(bolts.length === 6 && bolts.every((x) => x.grip === 24 && x.length === 55) && through(b, id.j), tag + ': six bolts, 24 + 30 long, through both plates');
  ok(k.asmOf.get(g.id) === id.c && k.asmOf.get(p.id) === id.b, tag + ': the gusset is the column\'s, the plate the brace\'s');
  const [w1, w2] = b.welds.filter((w) => w.conn === id.j);
  ok(w1.between.join() === [id.c, g.id].join() && Math.abs(w1.length - 468) < 0.02 && w2.between.join() === [id.b, p.id].join() && w2.length === 800, tag + ': welds 2 × 234 and 4 × 200');
  const set = Dw.drawingSet(m.state, b, k, {}).sheets, asm = set.find((s) => s.id === 'assembly:' + k.asmMark.get(id.b));
  ok(words(asm).some((s) => /both walls slotted for the 12 mm plate p\d+, 200 mm deep/.test(s)), tag + ': the brace\'s drawing says how to slot it');
  const [f] = Fd.fieldTypes(m.state, b, k); ok(f.type === 'gusset' && !f.fieldWelds.length && f.bolts.length === 6, tag + ': bolts and no weld on site');
  ok(dot(sub(p.start, g.start), f.main.N) > 11 && Math.abs(dot(f.main.N, [0, 1, 0])) > 0.999, tag + ': the detail is seen from the plate\'s side');
}

// a round tube, a rectangular one, one leaving downward, one on a web and an end of its own: all go together
for (const [profile, o] of [['HSS5.000x0.250', {}], ['HSS8x4x1/4', {}], ['HSS6x6x1/4', { start: [0, 0, 3500], end: [4000, 0, 500] }], ['HSS6x6x1/4', { start: [0, 0, 1000], end: [0, 3000, 4000] }]]) {
  const { m, id, b } = joint(profile, { tube: 1 }, o);
  ok(through(b, id.j) && b.bolts.filter((x) => x.conn === id.j).length === 6 && !text(b, id.j) && !Cl.clashCheck(m.state, b).clashes.length, profile + ' ' + JSON.stringify(o) + ' ' + text(b, id.j));
}
near(joint('HSS8x4x1/4', { tube: 1 }).b.parts.find((p) => p.role === 'Plate in the brace\'s end').profile.b, 220, 1e-6, 'a tube 203.2 across the gusset: 203.2 + 12, to the next 5');

// told or refused
{
  const say = (params, o) => { const { b, id } = joint('HSS6x6x1/4', { tube: 1, grade: '8.8', ...params }, o); return text(b, id.j); };
  ok(/160 mm wide: it needs 164.4 mm/.test(say({ tubeW: 160 })), 'a plate too narrow for both walls: ' + say({ tubeW: 160 }));
  ok(/25 mm from the edge of a plate, less than 1.2 d0 = 26.4/.test(say({ tubeEnd: 25 })), 'the gusset\'s edge by the tube: ' + say({ tubeEnd: 25 }));
  ok(/25 mm from the edge/.test(say({ braceEdge: 25 })) && /45/.test(say({ bracePitch: 45 })) && /50/.test(say({ tubeGauge: 50 })), 'edges and pitches both ways');
  for (const p of [{ tubeT: 0 }, { tubeW: 0.001 }, { lap: 0 }]) ok(/needs a thickness, a width and a lap/.test(say(p)), 'nothing is made of a plate of no size: ' + JSON.stringify(p));
  ok(/Turn the tube/.test(say({}, { rotation: 30 })), 'a tube turned 30°');
}

// NC and IFC
{
  const { m, id, b } = joint('HSS6x6x1/4', { tube: 1 }), k = Mk.markParts(b);
  for (const key of ['.gusset', '.plate']) {
    const nc = Nc.readNc1(Nc.writeNc1(b.byId.get(id.j + key), { order: 'T', mark: 'p1', count: 1 }));
    ok(nc.blocks.filter((x) => x.type === 'BO').flatMap((x) => x.rows).length === 6, key + ': six holes in its NC file');
  }
  const ifc = writeIfc(m.state, b, k, null, { now: new Date(0) });
  ok(/Plate in the brace''s end/.test(ifc), 'the plate is in the IFC file');
}

// a plate that is already there: a tube standing up to z = 2000 beside a PL10 from z = 2010 to 2300, 300 wide
const onPlate = (o = {}, params = {}) => {
  const m = new Md.Model(Md.starterState('Example')), id = {}, top = o.top ?? 2000;
  m.change('make', (tx) => {
    id.g = tx.addMember({ type: 'beam', profile: 'W16x31', start: [-2000, 0, 2300], end: [2000, 0, 2300], position: 'bottom' });
    id.p = tx.addMember({ type: 'plate', profile: 'PL10x290', start: [-150, 0, 2155], end: [150, 0, 2155], rotation: 90 }); tx.setAttach([id.p], id.g, 6);
    id.b = tx.addMember({ type: 'brace', profile: 'HSS6x6x1/4', start: [0, o.y ?? 11, 0], end: [0, o.y ?? 11, top] });
  });
  id.todo = Cn.gussetsFor(m.state, [id.p, id.b]);
  m.change('join', (tx) => { [id.j] = id.todo.map((c) => tx.addConnection({ ...c, params: { ...c.params, ...params } })); });
  return { m, id, b: build(m.state) };
};
{
  const { m, id, b } = onPlate(), k = Mk.markParts(b), pl = b.byId.get(id.p);
  ok(id.todo.length === 1 && id.todo[0].end === 'end' && id.todo[0].support === id.p, 'a tube and a plate selected: the nearer end goes on that plate');
  ok(!text(b, id.j) && !Cl.clashCheck(m.state, b).clashes.length && through(b, id.j), 'bolted to it: ' + text(b, id.j));
  ok(pl.holes.length === 6 && b.parts.filter((p) => p.conn).length === 1 && b.byId.get(id.b).length === 2000, 'the plate is only drilled, the tube keeps its length');
  ok(holesAt(pl).map((c) => [Math.round(Math.abs(c[0])), Math.round(c[2])].join()).sort().join(' ') === '40,2050 40,2050 40,2125 40,2125 40,2200 40,2200', 'rows 50, 125 and 200 past the tube, 80 apart');
  const [f] = Fd.fieldTypes(m.state, b, k);
  ok(f.places[0].a === k.asmMark.get(id.g) && f.places[0].b === k.asmMark.get(id.b) && f.plates.length === 2, 'the site detail joins the beam and the brace');
  ok(!Cn.gussetsFor(m.state, [id.p, id.b]).length, 'an end is taken once');
  const told = (o, p) => { const q = onPlate(o, { grade: '8.8', ...p }); return text(q.b, q.id.j); };
  ok(/5 mm past the tube's end/.test(told({ top: 2015 })), 'the tube 5 mm into the plate: ' + told({ top: 2015 }));
  ok(/20 mm from the edge/.test(told({}, { tubeGauge: 260, tubeW: 340 })), 'bolts 130 off, 20 from its edge: ' + told({}, { tubeGauge: 260, tubeW: 340 }));
  ok(/11 mm from the middle/.test(told({ y: 0 })) && /15 mm from the middle/.test(told({}, { tubeT: 20 })), 'not beside the plate: refused, with the distance it takes: ' + told({ y: 0 }));
  ok(!told({ y: 15 }, { tubeT: 20 }) && !told({ y: -11 }), 'at that distance, or on the plate\'s other face, it is made');
  m.change('gone', (tx) => tx.removeMembers([id.p])); ok(!m.state.connections.length, 'without the plate there is no connection');
}

// a mirrored joint is the mirror image
{
  const { m, id, b } = joint('HSS6x6x1/4', { tube: 1 }), y0 = b.byId.get(id.j + '.gusset').start[1];
  m.change('mirror', (tx) => Tf.transformRefs(tx, tx.s, [id.c, id.b].map((i) => ({ kind: 'member', id: i })), Tf.mirrorXf([0, 1000], [1000, 1000])));
  near(build(m.state).byId.get(id.j + '.gusset').start[1], 2000 - y0, 0.01, 'mirrored in y = 1000');
}

// the same with a support that is turned end for end in the mirror (an unequal angle)
{
  const m = new Md.Model(Md.starterState('Example')), id = {};
  m.change('make', (tx) => {
    id.c = tx.addMember({ type: 'column', profile: 'L6x4x1/2', start: [0, 0, 0], end: [0, 0, 5000] });
    id.b = tx.addMember({ type: 'brace', profile: 'HSS6x6x1/4', start: [0, 0, 2500], end: [4000, 0, 5500] });
    id.j = tx.addConnection({ type: 'gusset', brace: id.b, end: 'start', support: id.c, params: { tube: 1 } });
  });
  const y0 = build(m.state).byId.get(id.j + '.gusset').start[1], b0 = build(m.state).byId.get(id.b).start[1];
  m.change('mirror', (tx) => Tf.transformRefs(tx, tx.s, [id.c, id.b].map((i) => ({ kind: 'member', id: i })), Tf.mirrorXf([0, 1000], [1000, 1000])));
  const b = build(m.state); near(b.byId.get(id.j + '.gusset').start[1] - b.byId.get(id.b).start[1], b0 - y0, 0.01, 'and on an angle column');
}

// kept in files and templates; the check says it does not cover it
{
  const { m, id, b } = joint('HSS6x6x1/4', { tube: 1, tubeW: 180, tubeSide: 1 });
  const again = Md.readModel(JSON.stringify(m.state));
  const p = again.state.connections.find((c) => c.type === 'gusset').params;
  ok(p.tube === 1 && p.tubeW === 180 && p.tubeSide === 1, 'opened again as it was: ' + JSON.stringify(p));
  const tpl = Tp.templateFromConn(m.state.connections.find((c) => c.id === id.j), 'Bolted tube'), other = joint('HSS6x6x1/4', {});
  const use = Tp.planUse(other.m.state, tpl, [other.id.j]).set[0].params; ok(use.tube === 1 && use.tubeW === 180, 'a template carries it');
  const plain = Tp.templateFromConn(other.m.state.connections.find((c) => c.id === other.id.j), 'Welded tube'); ok(Tp.planUse(m.state, plain, [id.j]).set[0].params.tube === 0, 'and one of a welded tube makes this one welded');
  const r = Jc.checkOne(m.state, m.state.connections.find((c) => c.id === id.j), b, { NEd: 100 }); ok(!r.checked, 'its strength is not checked, and nothing is claimed: ' + r.notes.join());
}

// the assistant's tools set it up as the panel does
{
  const { m, id } = joint('HSS6x6x1/4', {}), tool = Object.fromEntries(Ag.detailTools({ model: () => m, built: () => build(m.state), marks: () => Mk.markParts(build(m.state)), busy: () => null }).map((x) => [x.name, x]));
  const r = tool.connection_set.run({ ids: [id.j], params: { tube: 1, tubeCols: 3, bogus: 1 } });
  ok(r.params[id.j].tube === 1 && r.params[id.j].tubeCols === 3 && r.ignored.join() === 'bogus' && !r.problems.length && build(m.state).bolts.filter((x) => x.conn === id.j).length === 9, 'connection_set: 3 rows of 3, only the unknown name ignored: ' + r.ignored.join());
}

// a gusset away from the model's origin, across the gusset's plane: the bolts still go from the brace toward the gusset (the side was
// read from the joint's place in the model, not from the joint: bolts hung outside the steel on one side of the origin)
for (const y of [0, 5000, -5000]) {
  const m = new Md.Model(Md.starterState('Example'));
  let j;
  m.change('make', (tx) => {
    const c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, y, 0], end: [0, y, 5000] });
    const br = tx.addMember({ type: 'brace', profile: 'L4x4x3/8', start: [0, y, 500], end: [4000, y, 3500] });
    tx.addConnection({ type: 'baseplate', column: c });
    j = tx.addConnection({ type: 'gusset', brace: br, end: 'start', support: c });
  });
  const b = build(m.state), bolts = b.bolts.filter((x) => x.conn === j);
  ok(bolts.length > 1 && through(b, j), 'bolted angle brace at y = ' + y + ': every bolt goes through the angle and the gusset');
}

// a gusset that does not use it: nothing in the file, the same rectangle and weld
{
  const { m, id, b } = joint('HSS6x6x1/4', {}), c = m.state.connections.find((x) => x.id === id.j), g = b.byId.get(id.j + '.gusset');
  ok(!Object.keys(c.params).some((k) => k.startsWith('tube')), 'no new settings are written'); ok(!g.outline && !b.byId.has(id.j + '.plate') && b.welds.some((w) => w.conn === id.j && /slotted tube/.test(w.where)), 'slotted over the gusset and welded');
  const tpl = Tp.templateFromConn(c, 'Welded'); ok(!Object.keys(tpl.params).some((k) => k.startsWith('tube')), 'nor in a template');
  const angle = joint('L4x4x3/8', { tube: 1 }), plain = joint('L4x4x3/8', {}); ok(JSON.stringify(angle.b.parts) === JSON.stringify(plain.b.parts), 'an angle does not read them');
  ok(!Cn.gussetHides(c.params, 'tube', 'RHS', false) && Cn.gussetHides(c.params, 'tubeT', 'RHS', false) && Cn.gussetHides(c.params, 'tube', 'L', false) && !Cn.gussetHides({ tube: 1 }, 'tubeT', 'CHS', false) && Cn.gussetHides({ tube: 1 }, 'tp', 'CHS', true) && !Cn.gussetHides(c.params, 'bolts', 'L', false), 'the panel shows what the brace can use');
}
console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
