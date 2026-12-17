#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-fx852.mjs — FX.852: plates of any outline, the tapered welded beam, IFC outlines, NC, DXF and drawings.
 *
 *   node bin/test-detailcraft-fx852.mjs [--build dev] [--out dir] [--verbose]
 *
 * Outside checks when the tools are there (tools/detailcraft-test/venv: IfcOpenShell, ezdxf; tools/detailcraft-test/dstv/bin:
 * DSTV.Net and the Rust dstv crate), and the steel-files add-on's own NC engine. --out keeps the PDFs, NC and DXF files.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', opt('--build', 'dev'));
const OUT = opt('--out', fs.mkdtempSync(path.join(os.tmpdir(), 'dc-fx852-')));
fs.mkdirSync(OUT, { recursive: true });
const VERBOSE = args.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const P = await load('plate.js'), B = await load('builtup.js'), Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js');
const Tf = await load('transform.js'), Cb = await load('clipboard.js'), Nc = await load('nc1.js'), { plateDxf, cutFiles } = await load('cutfile.js');
const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), Rb = await load('rebar.js'), W = await load('ifc/api.js');
const { shopDrawing } = await load('shop.js'), Dw = await load('drawings.js'), { toPdf } = await load('pdf.js'), G = await load('geom.js'), { clashCheck } = await load('clash.js');
const api = new W.IfcAPI(); await api.Init();

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const section = (s) => console.log('\n' + s);
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
const RHO = 7850;
const world = (st) => { const b = build(st), m = Mk.markParts(b); return { b, m }; };
const steelKg = (b) => b.parts.reduce((s, p) => s + p.weight, 0);
/** The corners of every plate, both faces, as a sorted list of rounded points: the same steel in the same place gives the same list. */
const cloud = (b, ids = null) => b.parts.filter((p) => !ids || ids.includes(p.id)).flatMap((p) => [-1, 1].flatMap((s) => P.worldLoops(p, s * p.profile.t / 2, 15).flat())).map((q) => q.map((v) => Math.round(v * 10) / 10 + 0));
const sameCloud = (a, b, tol = 0.15) => a.length === b.length && a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= tol)) && b.every((p) => a.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= tol));
const exportIfc = (st) => { const { b, m } = world(st); return writeIfc(st, b, Object.assign(m, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date('2026-12-07T00:00:00Z') }); };
const importText = (t) => importIfc(W, api, new TextEncoder().encode(t));
const empty = () => new Md.Model(Md.emptyState('fx852'));

const TRAP = { pts: [[0, -100], [1000, -100], [1000, 100], [0, 0]] };
const addTrap = (tx, over = {}) => tx.addMember({ type: 'plate', profile: 'PL12x200', material: 'S355', start: [0, 0, 0], end: [1000, 0, 0], outline: TRAP, position: 'middle', rotation: 0, ...over });

section('Outline geometry');
{
  ok(near(P.outlineArea(TRAP), 150000), 'trapezoid 100→200 over 1000: 150,000 mm²');
  ok(near(P.loopArea([[0, 0, 1], [100, 0, 1]]), Math.PI * 2500, 1e-6) && near(P.loopLength([[0, 0, 1], [100, 0, 1]]), Math.PI * 100, 1e-6), 'two half circles make a disc: exact area and length');
  const k = P.bulgeFromRadius([0, 0], [100, 0], 80);
  ok(near(P.radiusOf([0, 0], [100, 0], k), 80, 1e-9) && P.bulgeFromRadius([0, 0], [100, 0], 40) === null, 'radius ↔ bulge; a radius too small is refused');
  const g = P.arcOf([0, 0], [100, 0], k);
  ok(g.c[1] > 0 && g.sweep > 0, 'positive bulge runs counter-clockwise (below the chord, outward on a CCW outline)', JSON.stringify(g));
  ok(near(P.bulgeThrough([0, 0], [50, -50], [100, 0]), 1, 1e-9) && near(P.bulgeThrough([0, 0], [50, 50], [100, 0]), -1, 1e-9), 'three-point arcs, either side');
  ok(P.cleanOutline({ pts: [[0, 0], [100, 100], [100, 0], [0, 100]] }).error !== undefined, 'a crossing outline is refused');
  ok(P.cleanOutline({ pts: [[0, 0], [100, 0]] }).error === 'few' && P.cleanOutline({ pts: [[0, 0], [100, 0], [200, 0]] }).error !== undefined, 'two points or no area refused');
  ok(P.cleanOutline({ ...TRAP, inner: [[[2000, 0], [2100, 0], [2100, 50]]] }).error === 'inner', 'a cutout outside the plate is refused');
  const cw = P.cleanOutline({ pts: [...TRAP.pts].reverse() }).outline;
  ok(P.loopArea(cw.pts) > 0, 'a clockwise outline is turned counter-clockwise');
  // the same piece however it is drawn
  const move = (o, deg, mirror, shift) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); const f = ([x, y]) => { const yy = mirror ? -y : y; return [x * c - yy * s + 37, x * s + yy * c - 12]; }; const pts = o.pts.map(f); const l = P.cleanOutline({ pts: [...pts.slice(shift), ...pts.slice(0, shift)] }).outline; return l; };
  const base = P.canonicalPlate(TRAP).sig;
  ok([[0, false, 1], [90, false, 2], [180, true, 3], [33.3, false, 0], [200, true, 1]].every((a) => P.canonicalPlate(move(TRAP, ...a)).sig === base), 'marks form: turned, mirrored and renumbered outlines compare equal');
  ok(P.canonicalPlate({ pts: [[0, -100], [1000, -100], [1000, 100], [0, 10]] }).sig !== base, 'marks form: another outline in the same box differs');
}

section('The shaped plate in the model');
{
  const m = empty();
  let id;
  m.change('add', (tx) => { id = addTrap(tx); });
  let { b, m: mk } = world(m.state);
  const part = b.byId.get(id);
  ok(near(part.weight, 150000 * 12 * RHO / 1e9, 1e-9) && part.weight.toFixed(2) === '14.13', 'weight from the true area: 14.13 kg at 7850', String(part.weight));
  ok(part.profileName === 'PL12x200' && near(part.length, 1000), 'profile and length are the outline box');
  const text = m.toJSON();
  ok(JSON.parse(text).version === 3, 'a model with an outline is written as version 3 (older builds refuse it)');
  const m2 = new Md.Model();
  const { warnings } = m2.load(text);
  ok(!warnings.length && JSON.stringify(m2.state.members) === JSON.stringify(m.state.members), 'save → open: the same members');
  const plain = empty(); plain.change('add', (tx) => tx.addMember({ type: 'plate', profile: 'PL12x200', start: [0, 0, 0], end: [1000, 0, 0], outline: P.rectOutline(1000, 200) }));
  ok(!plain.state.members[0].outline && JSON.parse(plain.toJSON()).version === 2, 'a rectangular outline is an ordinary plate (version 2)');
  m.undo(); ok(!m.state.members.length, 'undo takes it away'); m.redo(); ok(JSON.stringify(m.state.members[0].outline) === JSON.stringify(TRAP), 'redo brings the outline back');

  // holes stay on the steel when a corner moves the box
  m.change('hole', (tx) => tx.addHole(id, { face: 'plate', x: 500, y: -20, d: 22 }));
  const holeAt = () => { const q = world(m.state).b.byId.get(id); const h = q.holes[0]; return G.toWorld(q.frame, h.x, h.y, 0, q.voff).map((v) => Math.round(v * 100) / 100 + 0); };
  const before = holeAt();
  m.change('points', (tx) => tx.updateMember(id, { outline: { pts: [[-200, -100], [1000, -100], [1000, 160], [-200, 0]] } }));
  const mm = m.member(id);
  ok(near(G.dist(mm.start, mm.end), 1200, 0.01) && mm.profile === 'PL12x260', 'moving corners refits the line and the width', mm.profile);
  ok(JSON.stringify(holeAt()) === JSON.stringify(before), 'the hole stays where it was on the steel', JSON.stringify([before, holeAt()]));
  m.undo();
  ok(throws(() => m.change('bad', (tx) => tx.updateMember(id, { outline: { pts: [[0, 0], [10, 10], [10, 0], [0, 10]] } })), /./) && JSON.stringify(m.state.members[0].outline) === JSON.stringify(TRAP), 'a bad edit is refused and changes nothing');

  // move, rotate, mirror, copy
  const ref = [{ kind: 'member', id }];
  const orig = cloud(world(m.state).b);
  for (const [name, xf] of [['move', Tf.moveXf(100, 200, 300)], ['rotate', Tf.rotateXf([0, 0], 37)], ['mirror', Tf.mirrorXf([0, 500], [1000, 900])]]) {
    m.change(name, (tx) => Tf.transformRefs(tx, m.state, ref, xf));
    const now = cloud(world(m.state).b);
    ok(sameCloud(now, orig.map((q) => Tf.applyPt(xf, q))), name + ': every corner lands where the transform sends it');
    ok(world(m.state).b.byId.get(id).weight.toFixed(2) === '14.13', name + ': weight unchanged');
    m.undo();
  }
  const clip = Cb.readClip(JSON.stringify(Cb.copyClip(m.state, ref).clip));
  m.change('paste', (tx) => Cb.pasteInto(tx, clip, [0, 3000, 0]));
  ({ b, m: mk } = world(m.state));
  ok(b.parts.length === 2 && new Set(b.parts.map((p) => mk.partMark.get(p.id))).size === 1, 'a pasted copy has the same part mark');
  m.change('other', (tx) => addTrap(tx, { start: [0, 6000, 0], end: [1000, 6000, 0], outline: { pts: [[0, -100], [1000, -100], [1000, 100], [0, 20]] } }));
  // the same piece drawn the other way round: its mirror image (a flat plate can be flipped), with the same hole
  m.change('turned', (tx) => { const q = addTrap(tx, { start: [1000, 9000, 0], end: [0, 9000, 0], outline: { pts: [[0, -100], [1000, -100], [1000, 0], [0, 100]] } }); tx.addHole(q, { face: 'plate', x: 500, y: -20, d: 22 }); });
  ({ b, m: mk } = world(m.state));
  const marks = b.parts.map((p) => mk.partMark.get(p.id));
  ok(marks[2] !== marks[0] && marks[3] === marks[0], 'another outline of the same box has its own mark; the same shape turned over shares it', marks.join());
  const bom = Mk.bomTables(mk, []);
  ok(near(bom.totalWeight, steelKg(b), 1e-9) && mk.parts.reduce((s, r) => s + r.count, 0) === 4, 'bill of materials totals the true weights');
}

section('Tapered welded beam');
{
  const m = empty();
  let ids;
  m.change('tb', (tx) => { ids = B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, P: [0, 0, 0], x: [1, 0, 0], material: 'S355' }); });
  let { b, m: mk } = world(m.state);
  const kg = [14.13, 11.304, 11.3604].map((v) => v);
  const w = b.byId.get(ids.web), bf = b.byId.get(ids.bottom), tf = b.byId.get(ids.top);
  ok(near(w.weight, kg[0], 0.001) && near(bf.weight, kg[1], 0.001) && near(tf.weight, kg[2], 0.001), 'web 14.13, bottom 11.30, top 11.36 kg', [w.weight, bf.weight, tf.weight].join());
  ok(mk.assemblies.length === 1 && mk.assemblies[0].mark === 'B1' && mk.assemblies[0].members.length === 3 && near(mk.assemblies[0].weight, w.weight + bf.weight + tf.weight), 'one assembly B1 of three parts');
  ok(b.welds.length === 2 && b.welds.every((x) => x.size === 6 && x.between[0] === ids.web), 'two 6 mm fillets');
  const zs = (p) => P.worldLoops(p, 0)[0].map((q) => q[2]);
  ok(near(Math.min(...zs(w)), 12, 0.01) && near(Math.max(...zs(w)), 212, 0.01), 'web stands on the bottom flange: z 12 to 212');
  const at0 = P.worldLoops(w, 0)[0].filter((q) => q[0] < 1).map((q) => q[2]);
  ok(near(Math.max(...at0) - Math.min(...at0), 100, 0.01), 'web 100 deep at the start');
  ok(near(G.dist(tf.start, tf.end), Math.hypot(1000, 100), 0.01), 'top flange follows the slope: 1004.99 long');
  ok(clashCheck(m.state, b).clashes.length === 0, 'no clashes between its own plates');
  {
    const { constructability } = await load('constructability.js');
    const s2 = JSON.parse(JSON.stringify(m.state));
    for (const q of s2.members) if (q.weld) q.weld = 3;
    const found = constructability(s2, build(s2), { cache: new Map() });
    const list = Array.isArray(found) ? found : found.problems || [];
    const refs = list.flatMap((x) => x.about || []);
    ok(refs.length === 1 && refs[0].kind === 'member', 'an undersized weld of the beam is reported against its web, not a connection', JSON.stringify(list).slice(0, 400));
  }
  m.change('size', (tx) => B.updateBuiltup(tx, m.state, ids.top, { d1: 300, tw: 10 }));
  ({ b, m: mk } = world(m.state));
  ok(m.state.members.length === 3 && b.byId.get(ids.web).profileName === 'PL10x300' && near(b.byId.get(ids.web).weight, 200000 * 10 * RHO / 1e9, 0.001), 'new sizes remake the same three members');
  ok(B.builtupOf(m.state, ids.bottom)?.spec.d1 === 300, 'the sizes are read back from any of its plates');
  // move, mirror, then resize: the beam stays itself
  const refs = Object.values(ids).map((id) => ({ kind: 'member', id }));
  const orig = cloud(b);
  const xf = Tf.mirrorXf([0, 2000], [500, 2600]);
  m.change('mirror', (tx) => Tf.transformRefs(tx, m.state, refs, xf));
  ok(sameCloud(cloud(world(m.state).b), orig.map((q) => Tf.applyPt(xf, q))), 'mirrored as a whole');
  const mirrored = cloud(world(m.state).b);
  m.change('same', (tx) => B.updateBuiltup(tx, m.state, ids.web, {}));
  ok(sameCloud(cloud(world(m.state).b), mirrored), 'applying the same sizes after a mirror changes nothing');
  // equal depths: the web is a rectangle
  m.change('flat', (tx) => B.updateBuiltup(tx, m.state, ids.web, { d0: 300 }));
  ok(!m.member(ids.web).outline && world(m.state).m.assemblies[0].mark === 'B1', 'equal depths: a rectangular web, still B1');
  m.undo();
  const clip = Cb.copyClip(m.state, refs).clip;
  m.change('paste', (tx) => Cb.pasteInto(tx, clip, [0, 5000, 0]));
  ({ b, m: mk } = world(m.state));
  ok(mk.assemblies.length === 1 && mk.assemblies[0].count === 2, 'a pasted beam is a second B1', JSON.stringify(mk.assemblies.map((a) => [a.mark, a.count])));
  const copy = m.state.members.filter((q) => !Object.values(ids).includes(q.id));
  ok(copy.filter((q) => q.attach).every((q) => copy.some((c) => c.id === q.attach)), 'the copy is welded to its own web');
  m.change('del', (tx) => tx.removeMembers([ids.web]));
  ok(!m.member(ids.bottom).attach && !m.member(ids.top).attach, 'deleting the web leaves the flanges loose');
  m.undo();
  m.change('edit web', (tx) => tx.updateMember(ids.web, { outline: { pts: [[0, -150], [1000, -150], [1000, 150], [0, -30]] } }));
  ok(!B.builtupOf(m.state, ids.web) && m.member(ids.top).attach === ids.web, 'reshaping the web by hand: the sizes are forgotten, the assembly stays');
  const loaded = new Md.Model(); loaded.load(m.toJSON());
  ok(JSON.stringify(loaded.state.members) === JSON.stringify(m.state.members), 'assemblies save and open');
  ok(throws(() => m.change('bad', (tx) => B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, d0: 0, P: [0, 0, 0], x: [1, 0, 0] })), /Web depth at start/), 'a bad size is refused by name');
}

section('IFC: the customer\'s two files');
const FX = path.join(ROOT, 'testfiles/detailcraft/fx852');
let tilted = null;
if (!fs.existsSync(FX)) console.log('  (testfiles/detailcraft/fx852 is not here: skipped)');
else {
  const one = await importIfc(W, api, fs.readFileSync(path.join(FX, 'independent-tilted.ifc')));
  tilted = one.state;
  let { b, m } = world(one.state);
  ok(b.parts.length === 1 && !one.report.notConverted.length, 'tilted plate: brought in, nothing left out', JSON.stringify(one.report.notConverted));
  const p = b.parts[0];
  ok(p.material === 'S355' && p.profileName === 'PL12x200' && p.weight.toFixed(2) === '14.13' && m.partMark.get(p.id) === 'p1', 'tilted plate: S355, PL12x200, 14.13 kg, p1');
  // where the file puts it, worked out here from its placement (origin, Axis, RefDirection) and extrusion
  const O = [1234, 2345, 3456], Z = [0.267261241912424, 0.534522483824849, 0.801783725737273], X = [0.894427190999916, -0.447213595499958, 0], Y = G.cross(Z, X);
  const want = [0, 12].flatMap((t) => [[0, 0], [0, 100], [1000, 200], [1000, 0]].map(([x, y]) => [0, 1, 2].map((i) => O[i] + X[i] * x + Y[i] * y + Z[i] * t)));
  ok(sameCloud(cloud(b).map((q) => q), want.map((q) => q.map((v) => Math.round(v * 10) / 10))), 'tilted plate: all eight corners where the file has them');
  const grp = await importIfc(W, api, fs.readFileSync(path.join(FX, 'tapered-beam-group.ifc')));
  ({ b, m } = world(grp.state));
  ok(b.parts.length === 3 && !grp.report.notConverted.length && grp.report.converted.IfcElementAssembly === 1, 'tapered group: three plates and their assembly, nothing left out', JSON.stringify(grp.report));
  const by = Object.fromEntries(b.parts.map((q) => [q.name, q]));
  ok(near(by.WEB.weight, 14.13, 0.001) && near(by.BOTTOM.weight, 11.304, 0.001) && near(by.TOP.weight, 11.360379, 0.001), 'tapered group: 14.13, 11.30, 11.36 kg', b.parts.map((q) => q.weight).join());
  ok(m.assemblies.length === 1 && m.assemblies[0].mark === 'P1' && m.partMark.get(by.TOP.id) === 'p1' && m.partMark.get(by.BOTTOM.id) === 'p2' && m.partMark.get(by.WEB.id) === 'p3' && by.TOP.attachTo === by.WEB.id && by.BOTTOM.attachTo === by.WEB.id, 'tapered group: P1 led by the web, marks p1 top, p2 bottom, p3 web');
  const xz = P.worldLoops(by.WEB, 0)[0].map((q) => [q[0], q[2]].map((v) => Math.round(v) + 0).join()).sort();
  ok(JSON.stringify(xz) === JSON.stringify(['0,0', '0,100', '1000,0', '1000,200'].sort()), 'tapered group: web corners at x 0/1000, z 0/100/200', xz.join(' '));
  ok(b.parts.every((q) => q.material === 'S355'), 'tapered group: S355');
  const again = await importText(exportIfc(grp.state));
  const r2 = world(again.state);
  ok(sameCloud(cloud(r2.b), cloud(b)) && r2.m.assemblies[0].mark === 'P1' && near(steelKg(r2.b), steelKg(b), 0.001), 'tapered group: exported and read again, the same steel and P1');
}

section('IFC: round trip of outlines, arcs, holes and cutouts, in any placement');
let shaped = null;
{
  const outline = { pts: [[0, -150], [600, -150], [600, 50, 0.41421356], [500, 150], [0, 150, -1], [0, -50]], inner: [[[100, -50], [200, -50], [200, 40]], [[300, 0, 1], [420, 0, 1]]] };
  const m = empty();
  let id;
  m.change('add', (tx) => { id = tx.addMember({ type: 'plate', profile: 'PL15x300', material: 'S275', start: [100, 200, 300], end: [700, 200, 300], outline, rotation: 0, position: 'middle' }); });
  m.change('h', (tx) => { tx.addHole(id, { face: 'plate', x: 500, y: -80, d: 18 }); tx.addHole(id, { face: 'plate', x: 450, y: 60, d: 26 }); });
  const st = m.member(id);
  const { b } = world(m.state);
  const part = b.byId.get(id);
  shaped = { part, state: m.state };
  ok(near(part.weight, P.outlineArea(part.outline) * 15 * RHO / 1e9, 1e-9) && part.weight > 0, 'weight takes the cutouts off, not the round holes');
  // twelve placements, including upright and upside down
  let good = 0, tried = 0;
  const dirs = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [-1, 0, 0], [1, 1, 0], [1, 2, 3], [-3, 1, -2], [0.2, -1, 0.7], [5, 0, 5], [1, -1, 1], [0, -2, 1]];
  for (const [k, d] of dirs.entries()) {
    const x = G.norm(d), n = k * 37;
    const t = empty();
    t.change('add', (tx) => { const q = tx.addMember({ ...st, start: [1000 + k, -500, 250], end: G.add([1000 + k, -500, 250], G.mul(x, G.dist(st.start, st.end))), rotation: n }); for (const h of st.holes) tx.addHole(q, h); });
    const before = world(t.state).b;
    const r = await importText(exportIfc(t.state));
    const after = world(r.state).b;
    tried++;
    const holes = (bb) => bb.parts[0].holes.map((h) => G.toWorld(bb.parts[0].frame, h.x, h.y, 0, bb.parts[0].voff).map((v) => Math.round(v * 10) / 10 + 0));
    if (after.parts.length === 1 && sameCloud(cloud(after), cloud(before)) && near(steelKg(after), steelKg(before), 0.002) && after.parts[0].holes.length === 2 && sameCloud(holes(after), holes(before))) good++;
    else if (VERBOSE) console.log('   placement', k, JSON.stringify(r.report.notConverted), after.parts.length, steelKg(after), steelKg(before));
  }
  ok(good === tried, 'arcs, holes and cutouts come back in the same place in all ' + tried + ' placements', good + ' of ' + tried);
  // exported text as other software writes it: a composite curve with a circle trimmed by degrees, a disc, a mapped-free IFC2X3 style
  const file = (profile, extra = '') => `ISO-10303-21;
HEADER;
FILE_DESCRIPTION((''),'2;1');
FILE_NAME('','',(''),(''),'','','');
FILE_SCHEMA(('IFC4'));
ENDSEC;
DATA;
#1=IFCCARTESIANPOINT((0.,0.,0.));
#2=IFCDIRECTION((0.,0.,1.));
#4=IFCAXIS2PLACEMENT3D(#1,$,$);
#5=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-06,#4,$);
#6=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);
#60=IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.);
#61=IFCMEASUREWITHUNIT(IFCPLANEANGLEMEASURE(0.0174532925199433),#60);
#62=IFCDIMENSIONALEXPONENTS(0,0,0,0,0,0,0);
#63=IFCCONVERSIONBASEDUNIT(#62,.PLANEANGLEUNIT.,'DEGREE',#61);
#7=IFCUNITASSIGNMENT((#6,#63));
#8=IFCPROJECT('2yT3zGDAb9_AqdIS33crBP',$,'t',$,$,$,$,(#5),#7);
#9=IFCLOCALPLACEMENT($,#4);
${profile}
#21=IFCEXTRUDEDAREASOLID(#15,#4,#2,10.);
#22=IFCSHAPEREPRESENTATION(#5,'Body','SweptSolid',(#21));
#23=IFCPRODUCTDEFINITIONSHAPE($,$,(#22));
${extra || "#24=IFCPLATE('28mlKWzgDBuB$aEtoKYzJ7',$,'p',$,$,#9,#23,'T',.SHEET.);"}
ENDSEC;
END-ISO-10303-21;
`;
  const comp = await importText(file(`#30=IFCCARTESIANPOINT((100.,0.));
#31=IFCCARTESIANPOINT((0.,0.));
#32=IFCCARTESIANPOINT((0.,100.));
#33=IFCPOLYLINE((#32,#31,#30));
#34=IFCAXIS2PLACEMENT2D(#31,$);
#35=IFCCIRCLE(#34,100.);
#36=IFCTRIMMEDCURVE(#35,(IFCPARAMETERVALUE(0.)),(IFCPARAMETERVALUE(90.)),.T.,.PARAMETER.);
#37=IFCCOMPOSITECURVESEGMENT(.CONTINUOUS.,.T.,#33);
#38=IFCCOMPOSITECURVESEGMENT(.CONTINUOUS.,.T.,#36);
#39=IFCCOMPOSITECURVE((#37,#38),.F.);
#15=IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,'Q',#39);`));
  ok(comp.state.members.length === 1 && near(P.outlineArea(comp.state.members[0].outline), Math.PI * 100 * 100 / 4, 0.5), 'composite curve with a quarter circle (degrees): a quarter disc', JSON.stringify([comp.report.notConverted, comp.state.members[0]?.outline]));
  const disc = await importText(file(`#31=IFCCARTESIANPOINT((0.,0.));
#34=IFCAXIS2PLACEMENT2D(#31,$);
#15=IFCCIRCLEPROFILEDEF(.AREA.,'D',#34,150.);`));
  ok(disc.state.members.length === 1 && near(P.outlineArea(disc.state.members[0].outline), Math.PI * 150 * 150, 0.5), 'a circular IfcPlate: a disc');
  const tri = `#30=IFCCARTESIANPOINT((0.,0.));
#31=IFCCARTESIANPOINT((300.,0.));
#32=IFCCARTESIANPOINT((0.,200.));
#33=IFCPOLYLINE((#30,#31,#32,#30));
#15=IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,'T',#33);`;
  const asBeam = await importText(file(tri.replace(/10\./, '10.'), "#24=IFCBEAM('28mlKWzgDBuB$aEtoKYzJ7',$,'p',$,$,#9,#23,'T',.BEAM.);"));
  ok(asBeam.state.members.length === 1 && asBeam.state.members[0].type === 'plate', 'a thin triangle exported as a beam: still a plate');
  const long = await importText(file(tri).replace('#4,#2,10.);', '#4,#2,3000.);'));
  ok(!long.state.members.length && /cross-section/.test(long.report.notConverted[0]?.why || ''), 'a triangle extruded 3 m is a section, not a plate: said so', JSON.stringify(long.report.notConverted));
  // a tapered beam of ours keeps its sizes through IFC
  const tm = empty();
  tm.change('tb', (tx) => B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, P: [0, 0, 3000], x: [0, 1, 0], material: 'S355' }));
  const back = await importText(exportIfc(tm.state));
  const web = back.state.members.find((q) => q.builtup);
  const { m: mk2 } = world(back.state);
  ok(web && B.builtupOf(back.state, web.id)?.spec.d1 === 200 && B.builtupOf(back.state, web.id).spec.weld === 6 && mk2.assemblies[0].mark === 'B1', 'our tapered beam comes back as one: sizes, welds, B1', JSON.stringify(mk2.assemblies.map((a) => a.mark)));
}

section('IFC read by IfcOpenShell');
{
  const py = path.join(ROOT, 'tools/detailcraft-test/venv/bin/python');
  if (!fs.existsSync(py)) console.log('  (no venv: skipped)');
  else {
    const m = empty();
    m.change('tb', (tx) => { B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, P: [0, 0, 0], x: [1, 0, 0], material: 'S355' }); const id = tx.addMember({ ...shaped.state.members[0], start: [0, 2000, 0], end: [600, 2000, 0] }); for (const h of shaped.state.members[0].holes) tx.addHole(id, h); });
    const f = path.join(OUT, 'fx852.ifc');
    fs.writeFileSync(f, exportIfc(m.state));
    const script = `
import ifcopenshell, ifcopenshell.geom, ifcopenshell.validate, ifcopenshell.util.shape, json, logging, sys
f = ifcopenshell.open(sys.argv[1])
class H(logging.Handler):
    def __init__(s): super().__init__(); s.n=[]
    def emit(s, r): s.n.append(r.getMessage()[:200])
h=H(); log=logging.getLogger('v'); log.addHandler(h)
ifcopenshell.validate.validate(f, log)
s = ifcopenshell.geom.settings()
out=[]
for p in f.by_type('IfcPlate'):
    g = ifcopenshell.geom.create_shape(s, p).geometry
    out.append([p.Name, p.Tag, ifcopenshell.util.shape.get_volume(g)])
print(json.dumps({'errors': h.n, 'plates': out, 'asm': [a.Tag for a in f.by_type('IfcElementAssembly')]}))
`;
    const sf = path.join(OUT, 'check_ifc.py');
    fs.writeFileSync(sf, script);
    const r = JSON.parse(execFileSync(py, ['-I', sf, f], { encoding: 'utf8' }));
    ok(!r.errors.length, 'schema validation: no errors', r.errors.slice(0, 3).join(' | '));
    ok(r.plates.length === 4 && r.asm.includes('B1'), 'four plates and the assembly B1');
    const { b } = world(m.state);
    const want = b.parts.map((p) => (p.outline ? P.outlineArea(p.outline) * p.profile.t : p.length * p.profile.b * p.profile.t) * 1e-9 - p.holes.reduce((s, h) => s + Math.PI * (h.d / 2) ** 2 * p.profile.t * 1e-9, 0)).sort();
    const got = r.plates.map((q) => q[2]).sort();
    // straight-edged plates exactly; the plate with arcs within what the reader's own faceting takes (it cuts a half circle in as few as four pieces)
    ok(want.every((v, i) => Math.abs(v - got[i]) / v < (v > 0.00215 ? 0.015 : 1e-6)), 'IfcOpenShell meshes the same volumes (straight plates exact, arcs within its faceting)', JSON.stringify([want, got]));
  }
}

section('DSTV NC');
const ncDir = path.join(OUT, 'nc');
fs.mkdirSync(ncDir, { recursive: true });
{
  const trap = tilted ? world(tilted).b.parts[0] : null;
  const m = empty(); let id; m.change('a', (tx) => { id = addTrap(tx); });
  const part = world(m.state).b.byId.get(id);
  const txt = Nc.writeNc1(part, { order: 'fx852', mark: 'p1', count: 1 });
  const rd = Nc.readNc1(txt);
  const ak = rd.blocks.find((x) => x.type === 'AK').rows.map((r) => r.nums.slice(0, 3).join());
  ok(JSON.stringify(ak) === JSON.stringify(['0,0,0', '1000,0,0', '1000,200,0', '0,100,0', '0,0,0']), 'trapezoid: AK is the true contour, counter-clockwise, closed', ak.join(' '));
  ok(rd.header.code === 'B' && rd.header.length === 1000 && rd.header.height === 200 && rd.header.webThickness === 12, 'header: plate 1000 x 200 x 12');
  if (trap) ok(JSON.stringify(Nc.readNc1(Nc.writeNc1(trap, { mark: 'p1' })).blocks.find((x) => x.type === 'AK').rows.map((r) => r.nums.slice(0, 2).join())) === JSON.stringify(['0,0', '1000,0', '1000,200', '0,100', '0,0']), 'the customer\'s tilted plate gives the same contour');
  const s = shaped.part;
  const st = Nc.writeNc1(s, { order: 'fx852', mark: 'p2', count: 1 });
  const rs = Nc.readNc1(st);
  ok(rs.blocks.filter((x) => x.type === 'IK').length === 2 && rs.blocks.find((x) => x.type === 'BO').rows.length === 2, 'arcs plate: two inner contours (IK) and two holes (BO)');
  fs.writeFileSync(path.join(ncDir, 'p1.nc1'), txt);
  fs.writeFileSync(path.join(ncDir, 'p2.nc1'), st);
  // the steel-files add-on's own engine reads the radii: the same area means the arcs turn the right way
  const steel = path.join(ROOT, 'addons/steel-files');
  if (!fs.existsSync(steel)) console.log('  (the steel-files add-on is not here: skipped)');
  else {
    const { loadNc1 } = await import(pathToFileURL(path.join(steel, 'nc1.js')).href);
    const { toDetail } = await import(pathToFileURL(path.join(steel, 'detail.js')).href);
    const engine = await loadNc1(fs.readFileSync(path.join(steel, 'engine/ccnc1.wasm')));
    const read = engine.read(new TextEncoder().encode(st));
    const got = toDetail(read, 'p2.nc1');
    const imp = Md.modelFromImport({ ...got, notes: ['keep me', 'contour'], members: got.members.map((q) => ({ ...q, ...(q.contourKey ? { contourNote: 'contour' } : {}) })) });
    const q = world(imp.model.state).b.parts[0];
    ok(q.outline && near(P.outlineArea(q.outline), P.outlineArea(s.outline), 2) && P.canonicalPlate(q.outline, q.holes).sig === P.canonicalPlate(s.outline, s.holes).sig, 'steel-files engine → DetailCraft: the same outline, arcs, cutouts and holes', JSON.stringify([q.outline, got.notes]));
    ok(JSON.stringify(imp.notes) === JSON.stringify(['keep me']), 'the "outline is not a rectangle" note is dropped when the contour came in');
  }
  const bin = path.join(ROOT, 'tools/detailcraft-test/dstv/bin');
  const net = path.join(bin, 'dstvnet/dstvnet-runner'), rsr = path.join(bin, 'dstv-rs');
  const files = [path.join(ncDir, 'p1.nc1'), path.join(ncDir, 'p2.nc1')];
  if (fs.existsSync(net)) {
    let out = '';
    try { out = execFileSync(net, files, { encoding: 'utf8' }); } catch (e) { out = e.stdout || String(e); }
    const res = out.trim().split('\n').map((l) => JSON.parse(l));
    ok(res.length === 2 && res.every((r) => r.result.ok && !r.libraryLog), 'DSTV.Net reads both, no warnings', out.slice(0, 600));
    const c = res[1].result.contours;
    ok(c.length === 3 && c.every((x) => x.closed) && c[0].points.some((pt) => pt[2] > 0) && c[0].points.some((pt) => pt[2] < 0), 'DSTV.Net: three closed contours, radii both ways', JSON.stringify(c.map((x) => [x.type, x.closed, x.points.length])));
  } else console.log('  (DSTV.Net runner not built: skipped)');
  if (fs.existsSync(rsr)) {
    let out = '';
    try { out = execFileSync(rsr, files, { encoding: 'utf8' }); } catch (e) { out = 'Error ' + (e.stdout || e.message); }
    ok(!/^Error|panic/i.test(out) && (out.match(/closed=true/g) || []).length === 2 && (out.match(/IK points=/g) || []).length === 2 && (out.match(/rows parsed == rows in file/g) || []).length === 2, 'the Rust dstv reader reads both: closed contours, both cutouts, every row', out.slice(0, 900));
  } else console.log('  (dstv-rs not built: skipped)');
}

section('DXF cutting files');
{
  const m = empty();
  m.change('tb', (tx) => { B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, P: [0, 0, 0], x: [1, 0, 0], material: 'S355' }); const id = tx.addMember({ ...shaped.state.members[0], start: [0, 2000, 0], end: [600, 2000, 0] }); for (const h of shaped.state.members[0].holes) tx.addHole(id, h); });
  const { b, m: mk } = world(m.state);
  const files = cutFiles(b, mk);
  ok(files.length === 4 && files.every((f) => / t\d+ S\d+ x1\.dxf$/.test(f.name)), 'one file per plate mark, named mark, thickness, material, quantity', files.map((f) => f.name).join(', '));
  const dir = path.join(OUT, 'dxf');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of files) fs.writeFileSync(path.join(dir, f.name), f.data);
  const py = path.join(ROOT, 'tools/detailcraft-test/venv/bin/python');
  if (!fs.existsSync(py)) console.log('  (no venv: skipped)');
  else {
    const script = `
import ezdxf, json, sys, math
from ezdxf import path as P
out=[]
for f in sys.argv[1:]:
    doc = ezdxf.readfile(f); a = doc.audit()
    rows=[]
    for e in doc.modelspace():
        if e.dxftype()=='CIRCLE':
            rows.append(['CIRCLE', e.dxf.layer, e.dxf.center.x, e.dxf.center.y, 2*e.dxf.radius]); continue
        pts=list(P.make_path(e).flattening(0.01))
        ar=sum(pts[i].x*pts[(i+1)%len(pts)].y-pts[(i+1)%len(pts)].x*pts[i].y for i in range(len(pts)))/2
        rows.append([e.dxftype(), e.dxf.layer, bool(e.is_closed), abs(ar), min(p.x for p in pts), min(p.y for p in pts), max(p.x for p in pts), max(p.y for p in pts)])
    out.append({'errors': len(a.errors), 'units': doc.header.get('$INSUNITS'), 'rows': rows})
print(json.dumps(out))
`;
    const sf = path.join(OUT, 'check_dxf.py');
    fs.writeFileSync(sf, script);
    const res = JSON.parse(execFileSync(py, ['-I', sf, ...files.map((f) => path.join(dir, f.name))], { encoding: 'utf8' }));
    ok(res.every((r) => r.errors === 0), 'ezdxf reads every file, audit clean');
    let good = true, holes = 0, why = '';
    files.forEach((f, i) => {
      const row = mk.parts.find((p) => f.name.startsWith(p.mark + ' ')), p = b.byId.get(row.ids[0]), o = P.outlineOf(p);
      const outer = res[i].rows.find((r) => r[1] === 'OUTLINE'), cut = res[i].rows.filter((r) => r[1] === 'CUTOUTS'), circ = res[i].rows.filter((r) => r[1] === 'HOLES');
      holes += circ.length;
      const area = outer[3] - cut.reduce((s, r) => s + r[3], 0);
      if (!(outer[2] && Math.abs(area - P.outlineArea(o)) < 1e-4 * P.outlineArea(o) && Math.abs(outer[4]) < 0.01 && Math.abs(outer[5]) < 0.01 && Math.abs(outer[6] - p.length) < 0.02 && Math.abs(outer[7] - p.profile.b) < 0.02 && cut.length === (o.inner || []).length && circ.length === p.holes.length)) { good = false; why = JSON.stringify([f.name, outer, area]); }
    });
    ok(good && holes === 2, 'true outlines and cutouts at full size from the lower left corner, both holes as circles', why);
  }
}

section('Cut list');
{
  const { plateCutTable } = await load('nest.js');
  const m = empty();
  m.change('tb', (tx) => B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, P: [0, 0, 0], x: [1, 0, 0], material: 'S355' }));
  const { b, m: mk } = world(m.state);
  const rows = plateCutTable(b, mk);
  const web = rows.find((r) => r[0] === 'p3');
  ok(rows.length === 5 && web && web[5] === 'Shaped' && web[7] === '0.1500' && web[8] === '14.13' && rows[4][9] === '36.79', 'plates to cut: three marks and a total, the web by its true area', JSON.stringify(rows));
}

section('Drawings');
{
  const m = empty();
  m.change('tb', (tx) => B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, P: [0, 0, 0], x: [1, 0, 0], material: 'S355' }));
  const { b, m: mk } = world(m.state);
  mk.footingMark = new Map();
  const web = b.parts.find((p) => p.outline);
  const sheet = shopDrawing(web, { mark: mk.partMark.get(web.id), asmMark: 'B1', count: 1, model: 'fx852', date: '2026-12-07' });
  const dims = sheet.dims.map((d) => d.dir + d.value);
  ok(['h1000', 'v200', 'v100'].every((d) => dims.includes(d)), 'shop drawing of the web: 1000 long, 200 and 100 deep', dims.join());
  const text = sheet.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(text.includes('Outline points') && text.includes('14.1 kg'), 'point table and the true weight');
  const ssheet = shopDrawing(shaped.part, { mark: 'p9', count: 1 });
  ok(ssheet.items.filter((i) => i.k === 'circle').length === 2 && ssheet.items.some((i) => i.k === 'text' && /^Ø18 at X /.test(i.s)), 'shaped plate with holes: holes drawn and positioned');
  const set = Dw.drawingSet(m.state, b, mk, { date: '2026-12-07' });
  const asm = set.sheets.find((s) => s.id === 'assembly:B1');
  ok(!!asm && ['100', '200', '1000'].every((v) => asm.items.some((i) => i.k === 'text' && i.s === v)), 'assembly drawing B1 with the two web depths', asm && asm.items.filter((i) => i.k === 'text').map((i) => i.s).join('|'));
  const all = [sheet, ssheet, ...set.sheets];
  const { bytes } = await toPdf(all, { title: 'fx852' });
  fs.writeFileSync(path.join(OUT, 'fx852-drawings.pdf'), bytes);
  ok(bytes.length > 2000, 'PDF written (' + all.length + ' sheets)');
}

section('Free single bolts and spot welds (free-ui.js model side)');
{
  const Wl = await load('weld-list.js');
  const m = empty();
  m.change('plate', (tx) => addTrap(tx));
  const { b: b0 } = world(m.state);
  const ids = [];
  m.change('bolts', (tx) => { ids.push(tx.addBolt({ d: 16, length: 50, grade: '8.8', kind: 'BOLT', head: [500, 0, 0], axis: [0, 0, 2], phase: 1 })); ids.push(tx.addBolt({ d: 24, length: 400, grade: '4.6', kind: 'ANCHORBOLT', head: [100, 10, 0], axis: [0, 0, -1], phase: 1 })); });
  ok(m.state.bolts.length === 2 && m.state.bolts[0].axis.join() === '0,0,1' && ids[0] !== ids[1], 'two loose bolts: axis normalized, ids unique');
  ok(throws(() => m.change('bad', (tx) => tx.addBolt({ d: 16, length: 50, head: [0, 0, 0], axis: [0, 0, 0] })), /./), 'a bolt with no direction is refused and nothing is added');
  ok(m.state.bolts.length === 2, 'the refused bolt left the model as it was');
  const { b } = world(m.state);
  ok(b.bolts.filter((x) => x.loose).length === 2 && b.parts.length === b0.parts.length, 'the build lists both loose bolts and no extra part');
  ok(exportIfc(m.state).split('\n').filter((l) => /IFCMECHANICALFASTENER\(/i.test(l)).length === 2, 'the IFC export carries both bolts');
  m.undo();
  ok(m.state.bolts.length === 0, 'one undo step takes the whole batch away');
  m.redo();
  m.change('remove', (tx) => tx.removeBolts([ids[0]]));
  ok(m.state.bolts.length === 1 && m.state.bolts[0].id === ids[1], 'one bolt removed by id');
  // a spot weld goes to the face of the nearest plate within the tolerance
  const shapes = Wl.plateShapes(b.parts);
  const hit = Wl.snapPoint(shapes, [500, 20, 2], 5);
  ok(hit && hit.on === b.parts[0].id && near(Math.abs(hit.p[2]), 6, 1e-6), 'a point 4 mm off the plate snaps onto its face (6 mm from the middle)', JSON.stringify(hit));
  ok(Wl.snapPoint(shapes, [500, 20, 60], 5) === null && Wl.snapPoint(shapes, [5000, 5000, 0], 5) === null, 'a point farther than the tolerance finds no plate');
  m.change('weld', (tx) => tx.addSpotWelds([{ p: hit.p, on: hit.on, d: 8 }]));
  ok(m.state.spotWelds.length === 1 && m.state.spotWelds[0].d === 8, 'the spot weld is stored with its plate and diameter');
  const rows = Wl.weldRows(m.state, world(m.state).b, world(m.state).m);
  ok(rows.some((r) => r.kind === 'spot'), 'the weld list shows it as a spot weld');
  const back = Md.readModel(m.toJSON()), st = back.model ? back.model.state : back.state;
  ok(st.bolts.length === 1 && st.spotWelds.length === 1, 'a saved file reads back with the bolt and the weld');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed' + (opt('--out') ? '  (files in ' + OUT + ')' : ''));
if (!opt('--out')) fs.rmSync(OUT, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
