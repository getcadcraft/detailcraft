#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cuts.mjs — GH.10 and GH.31: copes cut at an angle, holes typed into angles and round tubes, and saddle cuts with
 * their templates. The sections come from marcel1983/detailcraft (his fork, pulls 46, 53, 62, 63). Invented examples only.
 *   node bin/test-detailcraft-cuts.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js'), Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Nc = await load('nc1.js');
const { writeIfc } = await load('ifc.js'), { shopDrawing, shopSet } = await load('shop.js'), Dw = await load('drawings.js'), { toPdf } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const section = (s) => console.log('\n' + s);

section('Copes cut at an angle: deeper at the inside corner (cope.js)');
{
  const Co = await load('cope.js'), Pl = await load('plate.js'), Sv = await load('solidview.js'), Rb = await load('rebar.js');
  const c0 = { length: 200, depth: 40, depthIn: 90 };
  ok(Co.copeIn(c0) === 90 && Co.copeDepthAt(c0, 0) === 40 && Co.copeDepthAt(c0, 100) === 65 && Co.copeDepthAt(c0, 500) === 90 && Co.copeIn({ depth: 40, length: 1 }) === 40 && Co.copeSloped(c0), 'its depth runs from the end to the inside corner');
  const m = new Md.Model(Md.starterState('Sloped copes')), id = {};
  m.change('set', (tx) => {
    const bm = (y) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [5000, y, 4000] });
    id.a = bm(0); id.b = bm(3000); id.c = bm(6000); id.d = bm(9000);
    tx.addCut(id.a, { kind: 'cope', end: 'start', side: 'top', length: 200, depth: 40, depthIn: 90 });
    tx.addCut(id.b, { kind: 'cope', end: 'start', side: 'top', length: 200, depth: 40, depthIn: 90 });
    tx.addCut(id.c, { kind: 'cope', end: 'start', side: 'top', length: 200, depth: 40, depthIn: 40 });
    tx.addCut(id.d, { kind: 'cope', end: 'end', side: 'bottom', length: 150, depth: 80, depthIn: 30, r: 60 });
  });
  const cut = (k) => m.member(id[k]).cuts[0];
  ok(cut('a').depthIn === 90 && !('depthIn' in cut('c')) && cut('d').r === 30, 'kept on the cope; dropped when it is the depth; the radius no more than the shallower depth', JSON.stringify(cut('d')));
  const b = build(m.state), mk = Mk.markParts(b), pm = (k) => mk.partMark.get(id[k]);
  ok(pm('a') === pm('b') && pm('a') !== pm('c'), 'the angle counts in the mark');
  const ak = (k) => Nc.readNc1(Nc.writeNc1(b.byId.get(id[k]), { mark: 'x' })).blocks.find((q) => q.type === 'AK' && q.rows[0].face === 'v').rows;
  const loop = ak('a').slice(0, -1).map((q) => [q.nums[0], q.nums[1]]), P0 = b.byId.get(id.a).profile;
  ok(near(Math.abs(Pl.loopArea(loop)), 5000 * P0.d - 200 * (40 + 90) / 2, 1), 'NC: the web contour loses the sloped notch (a trapezoid)', String(Math.abs(Pl.loopArea(loop))));
  const sd = shopDrawing(b.byId.get(id.a), { mark: pm('a'), count: 2 }), sw = sd.items.filter((i) => i.k === 'text').map((i) => i.s).join('|');
  ok(/Cope 200 x 40 at the end, 90 at the corner/.test(sw), 'the shop drawing gives both depths', sw.slice(0, 200));
  const set = Dw.drawingSet(m.state, b, mk, {}), asm = set.sheets.find((x) => x.id === 'assembly:' + mk.asmMark.get(id.a)), words = asm.items.filter((i) => i.k === 'text').map((i) => i.s).join('|');
  ok(/cope 200 x 40 at the end, 90 at the corner, top at the start/.test(words), 'so does the assembly sheet');
  const so = Sv.partSolid(b.byId.get(id.a)), top = so.faces.flatMap((q) => q.loops.flat()).filter((p) => p[2] > 4000 - 100 && p[0] < 250);   // the beam hangs from its work line: its top at 4000
  ok(top.some((p) => near(p[0], 0, 0.01) && near(p[2], 4000 - 40, 0.01)) && top.some((p) => near(p[0], 200, 0.01) && near(p[2], 4000 - 90, 0.01)) && !top.some((p) => p[0] > 1 && near(p[2], 4000 - 40, 0.01)), 'the assembly 3D solid is cut on the slope: 40 deep at the end, 90 at the corner');
  const ifc = writeIfc(m.state, b, Object.assign(mk, { footingMark: new Map() }), Rb.bendingSchedule([]), {});
  ok((ifc.match(/'Cope'/g) || []).length === 4 && /IFCARBITRARYCLOSEDPROFILEDEF\(\.AREA\.,\$,/.test(ifc), 'IFC: a sloped cope is an opening of its own side profile');
  const back = Md.readModel(JSON.stringify(m.state)).state;
  ok(back.members.find((x) => x.id === id.a).cuts[0].depthIn === 90, 'kept in the file');
}

section('Holes typed into angles and round tubes');
{
  const Pf = await load('profiles.js'), Sv = await load('solidview.js'), Ifc = await load('ifc.js'), Cl = await load('clash.js');
  ok(Pf.holeFaces(Pf.getProfile('L4x4x3/8')).join() === 'web,bottom' && Pf.holeFaces(Pf.getProfile('HSS6.625x0.280')).join() === 'web,top,bottom', 'the hole tool offers an angle\'s two legs and a round tube\'s faces');
  const m = new Md.Model(Md.starterState('Holes')), id = {};
  m.change('set', (tx) => {
    id.l = tx.addMember({ type: 'member', profile: 'L4x4x3/8', start: [0, 0, 0], end: [1200, 0, 0] });
    id.l2 = tx.addMember({ type: 'member', profile: 'L4x4x3/8', start: [0, 2000, 0], end: [1200, 2000, 0] });
    id.c = tx.addMember({ type: 'member', profile: 'HSS6.625x0.280', start: [0, 4000, 0], end: [2000, 4000, 0] });
    for (const k of ['l', 'l2']) { tx.addHole(id[k], { face: 'web', x: 50, y: 10, d: 22 }); tx.addHole(id[k], { face: 'bottom', x: 50, y: -10, d: 22 }); }
    tx.addHole(id.l2, { face: 'bottom', x: 300, y: -10, d: 22 });
    tx.addHole(id.c, { face: 'web', x: 100, y: 0, d: 22 }); tx.addHole(id.c, { face: 'top', x: 500, y: 0, d: 18 });
  });
  const b = build(m.state), mk = Mk.markParts(b), pm = (k) => mk.partMark.get(id[k]);
  ok(b.byId.get(id.l).holes.length === 2 && b.byId.get(id.c).holes.length === 2 && pm('l') !== pm('l2'), 'they are the part\'s holes, and they count in its mark');
  const nc = Nc.readNc1(Nc.writeNc1(b.byId.get(id.l), { mark: 'a1' })), bo = nc.blocks.filter((q) => q.type === 'BO').flatMap((q) => q.rows);
  ok(bo.length === 2 && bo.some((q) => q.face === 'u') && bo.some((q) => q.face === 'v') && bo.every((q) => near(q.nums[2], 22)), 'NC: one hole in each leg', JSON.stringify(bo.map((q) => [q.face, ...q.nums.slice(0, 3)])));
  ok(/round tube/i.test(Nc.ncRefusal(b.byId.get(id.c)) || ''), 'a round tube with holes is still refused in NC, with the reason', Nc.ncRefusal(b.byId.get(id.c)));
  const words = (d) => d.items.filter((i) => i.k === 'text').map((i) => i.s).join('|');
  const sl = shopDrawing(b.byId.get(id.l), { mark: pm('l'), count: 1 }), sc = shopDrawing(b.byId.get(id.c), { mark: pm('c'), count: 1 });
  ok(/1 x Ø22 in the leg of the elevation/.test(words(sl)) && /1 x Ø22 in the other leg/.test(words(sl)), 'the angle\'s shop drawing names each leg', words(sl).slice(-200));
  ok(sc.items.filter((i) => i.k === 'circle').length >= 1 && !/NaN/.test(JSON.stringify(sc.items)), 'the tube\'s shop drawing draws them');
  ok([id.l, id.c].every((k) => { const sol = Sv.partSolid(b.byId.get(k)); return sol && !/NaN/.test(JSON.stringify(sol)); }), 'the 3D solids are made');
  const ifc = Ifc.writeIfc(m.state, b, mk, null, { now: new Date('2026-12-20T00:00:00Z') });
  ok(typeof ifc === 'string' ? !/NaN/.test(ifc.replace(/'[0-9A-Za-z_$]{22}'/g, '')) : true, 'the IFC file is written');   // an identifier is 22 letters by chance: it can hold "NaN"
  ok(Array.isArray(Cl.clashCheck(m.state, b).clashes || Cl.clashCheck(m.state, b)), 'the clash check runs');
}

section('A round tube cut to sit on another: saddle cut, fish mouth (saddle.js)');
{
  const Sd = await load('saddle.js'), Gm = await load('geom.js'), Cl = await load('clash.js'), Tf = await load('transform.js');
  const ok0 = { kind: 'saddle', end: 'start', d: 219, angle: 90, turn: 90, offset: 0, shift: 0, gap: 0 };
  ok(Sd.cleanSaddle(ok0) && !Sd.cleanSaddle({ ...ok0, angle: 10 }) && !Sd.cleanSaddle({ ...ok0, d: 0 }) && !Sd.cleanSaddle({ ...ok0, gap: -1 }) && !Sd.cleanSaddle({ ...ok0, end: 'middle' }) && Sd.cleanSaddle({ ...ok0, turn: 270 }).turn === 90, 'a cut is kept only with numbers that make one: a diameter, an angle of 20 to 160, a gap of 0 or more');
  const S = Sd.saddleFace(ok0, 0), R = 109.5;
  ok([[0, 0], [50, 0], [0, 80], [-60, 30]].every(([u, v]) => near(Sd.saddleX(S, u, v), Math.sqrt(R * R - u * u), 1e-9)), 'square on a plumb tube: every line of the wall stops at the tube\'s surface, x = √(R² − u²)');
  const CP = Pr.getProfile('HSS8.625x0.322'), BP = Pr.getProfile('HSS4.500x0.237'), Rc = CP.depth / 2, rb = BP.depth / 2;
  const fitTo = (m, id, end, sup) => { const a = m.member(id), b = m.member(sup), f = Gm.frame(a.start, a.end, a.rotation), g = Gm.frame(b.start, b.end, b.rotation); return Sd.saddleFit({ E: a[end], x: f.x, u: f.u, v: f.v, s: end === 'start' ? 1 : -1 }, { o: b.start, x: g.x, d: Pr.getProfile(b.profile).depth }); };
  const make = (bs, be, o = {}) => { const m = new Md.Model(Md.starterState('Saddle')), id = {}; m.change('set', (tx) => { id.c = tx.addMember({ type: 'column', profile: 'HSS8.625x0.322', start: [0, 0, 0], end: [0, 0, 6000] }); id.c2 = tx.addMember({ type: 'column', profile: 'HSS8.625x0.322', start: [1500, 0, 0], end: [1500, 0, 6000] }); id.b = tx.addMember({ type: 'brace', profile: o.profile || 'HSS4.500x0.237', start: bs, end: be }); }); return { m, id }; };
  // how far every point of a cut end is from the axis of the tube it sits on (a plumb one through [cx, cy])
  const onWall = (b, pid, end, cx, cy) => { const p = b.byId.get(pid); return p.profile.loops[0].map(([u, v]) => { const w = Gm.toWorld(p.frame, Gm.endX(p, end, u, v), u, v, p.voff || 0); return Math.hypot(w[0] - cx, w[1] - cy); }); };
  const q = make([0, 0, 2000], [1500, 0, 3500]), c0 = fitTo(q.m, q.id.b, 'start', q.id.c), c1 = fitTo(q.m, q.id.b, 'end', q.id.c2);
  ok(c0.angle === 45 && c1.angle === 135 && c0.turn === 90 && c0.d === Math.round(CP.depth * 1000) / 1000 && c0.offset === 0 && c0.shift === 0, 'fitted to the tubes it is drawn to: their diameter, 45° at one end and 135° at the other, both plumb, axes crossing at the end points', JSON.stringify([c0, c1]));
  q.m.change('cut', (tx) => { tx.addCut(q.id.b, c0); tx.addCut(q.id.b, c1); });
  const b = build(q.m.state), part = b.byId.get(q.id.b), d0 = onWall(b, q.id.b, 'start', 0, 0), d1 = onWall(b, q.id.b, 'end', 1500, 0);
  ok(!b.problems.length && d0.every((d) => near(d, Rc, 1e-6)) && d1.every((d) => near(d, Rc, 1e-6)) && !Cl.clashCheck(q.m.state, b).clashes.length, 'a diagonal between two posts: every point of both cut ends is on its post\'s surface, and nothing clashes', [Math.min(...d0), Math.max(...d0)].join());
  const rows = Sd.unroll(part, 'start', 24), rowsE = Sd.unroll(part, 'end', 24);
  ok(rows.length === 25 && near(rows[24].arc, Math.PI * BP.depth, 1e-6) && near(Math.min(...rows.map((r) => r.back)), 0, 0.5) && near(rows[12].back, 0, 0.5) && rows[0].back > 100 && near(rowsE[0].back, 0, 0.5) && rowsE[12].back > 100 && near(rows[6].back, rows[18].back, 1e-6), 'the template goes once round the outside: the start is longest underneath, the end on top, and the two sides match');
  ok(near(part.length, Math.hypot(1500, 1500) - 2 * (Rc * Math.SQRT2 - rb), 0.01), 'the part is as long as from long point to long point', String(part.length));
  const words = shopDrawing(part, { mark: 'd1', count: 1 }).items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(words.filter((x) => /^Template — /.test(x)).length === 2 && words.filter((x) => /saddle cut to sit on a Ø219\.1 tube at (45|135)°/.test(x)).length === 2 && words.some((x) => /^0°: \d+ {4}15°: /.test(x)) && words.some((x) => /^Template: the cut unrolled/.test(x)) && !words.some((x) => /0\.0°/.test(x)), 'its shop drawing has a template for each end with its ordinates every 15°, and a note of what each end sits on', words.filter((x) => /saddle|Template/.test(x)).join(' | '));
  ok(Nc.ncRefusal(part) !== null, 'the NC file is refused for it, with the reason');
  // a weld gap, an offset, a level branch
  const g = make([0, 60, 3000], [1500, 60, 3000]); g.m.change('cut', (tx) => tx.addCut(g.id.b, { ...fitTo(g.m, g.id.b, 'start', g.id.c), gap: 3 }));
  const gb = build(g.m.state), gd = onWall(gb, g.id.b, 'start', 0, 0), gc = g.m.member(g.id.b).cuts[0];
  ok(Math.abs(gc.offset) === 60 && gc.angle === 90 && gd.every((d) => d > Rc + 3 - 1e-6) && gd.filter((d) => near(d, Rc + 3, 1e-6)).length > 30 && gb.problems.some((x) => /passes beside/.test(x.text)), 'off center by 60 with a 3 mm gap: the wall stops 3 mm off the post where it meets it, and the part that passes beside it is said', JSON.stringify(gc));
  // mirrored, the cut still fits the mirrored post
  const refs = [g.id.c, g.id.b].map((id) => ({ kind: 'member', id }));
  g.m.change('mirror', (tx) => Tf.transformRefs(tx, tx.s, refs, Tf.mirrorXf([0, 500], [1, 500])));
  const mb = build(g.m.state), md = onWall(mb, g.id.b, 'start', 0, 1000);
  ok(g.m.member(g.id.c).start[1] === 1000 && md.every((d) => d > Rc + 3 - 1e-6) && md.filter((d) => near(d, Rc + 3, 1e-6)).length > 30, 'mirrored with its post, the cut is mirrored too');
  const big = make([0, 0, 3000], [1500, 0, 3000], { profile: 'HSS10.750x0.250' }); big.m.change('cut', (tx) => tx.addCut(big.id.b, fitTo(big.m, big.id.b, 'start', big.id.c)));
  const I = new Md.Model(Md.starterState('I')); let ib; I.change('set', (tx) => { ib = tx.addMember({ type: 'beam', profile: 'W10x15', start: [0, 0, 3000], end: [3000, 0, 3000] }); tx.addCut(ib, ok0); });
  ok(build(big.m.state).problems.some((x) => /wider than the one it sits on/.test(x.text)) && build(I.state).problems.some((x) => /for a round tube/.test(x.text)) && !build(I.state).byId.get(ib).endCuts, 'warnings: a tube wider than the one it sits on; on anything but a round tube the end stays square');
  const n = new Md.Model(); n.load(q.m.toJSON());
  ok(n.member(q.id.b).cuts.filter((c) => c.kind === 'saddle').length === 2, 'the cuts are kept in the file');
}

section('Full-size saddle templates, and the file version');
{
  const m = new Md.Model(Md.starterState('Templates')), id = {};
  m.change('set', (tx) => { id.b = tx.addMember({ type: 'brace', profile: 'HSS4.500x0.237', start: [0, 0, 2000], end: [1500, 0, 3500] }); });
  ok(JSON.parse(m.toJSON()).version < Md.VERSION_CUT, 'a model with no such cut keeps its file version');
  m.change('cut', (tx) => tx.addCut(id.b, { kind: 'saddle', end: 'start', d: 219.1, angle: 45, turn: 90, offset: 0, shift: 0, gap: 0 }));
  ok(JSON.parse(m.toJSON()).version === Md.VERSION_CUT, 'a saddle cut raises the file version, so an older build refuses the file');
  const b = build(m.state), set = shopSet(b, Mk.markParts(b), {}), tpl = set.sheets.filter((s) => s.template);
  ok(tpl.length >= 1 && tpl.every((s) => s.scale.length === 1 && !/NaN/.test(JSON.stringify(s.items))), 'templates follow the part drawing, at 1:1', String(tpl.length));
  const check = tpl[0].items.find((i) => i.k === 'path' && i.pts.length === 2 && i.pts[0][1] === 70 && i.pts[1][1] === 70);
  ok(check && near(check.pts[1][0] - check.pts[0][0], 100, 1e-9) && near(tpl[tpl.length - 1].template.to, Math.PI * Pr.getProfile('HSS4.500x0.237').depth, 0.01), 'with a 100 mm check line, and the sheets together go once round the tube');
  const pdf = await toPdf(set.sheets, { title: 't' });
  ok(pdf.bytes.length > 1000, 'the set prints to PDF');
}

console.log(`detailcraft cuts: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
