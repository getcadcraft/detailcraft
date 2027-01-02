#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-view-hidden.mjs — isolate, hide, show all and invert (view-hidden.js): what goes with a piece, the hidden set, every
 * reader of the view with it and without it, and that each command has its button, its words and its place in both ribbons.
 *   node bin/test-detailcraft-view-hidden.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import module from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
(await load('i18n.js')).init({ strings: words('en') });
const { Hidden, keyOf, pieceKey, boltKey, boltOff, allKeys, family } = await load('view-hidden.js');
const { build } = await load('build.js'), { markParts } = await load('marks.js'), { rcBuild } = await load('rc-detail.js'), { sampleModel } = await load('sample.js'), { mainOf } = await load('connections.js');
const { selectionItems } = await load('winsel.js'), { similarRefs, sameRefs } = await load('select-like.js'), { filterMembers } = await load('select-filter.js'), { COMMANDS, STYLES } = await load('input-detailcraft.js');
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor/three/current')).href + '/';
module.registerHooks?.({ resolve: (s, c, next) => next(s === 'three' ? VENDOR + 'three.module.js' : s.startsWith('three/addons/') ? VENDOR + 'addons/' + s.slice(13) : s, c) });   // the page's import map; Node before 22.15 has no such hook and leaves the view out
const View3D = module.registerHooks ? (await load('view3d.js')).View3D : null;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a)?.slice(0, 300) + ' for ' + JSON.stringify(b)?.slice(0, 300));
const R = (kind, id) => ({ kind, id });

// the sample frame, with two plates welded one on the other to a beam, a concrete column and a concrete beam
const M = sampleModel();
let rc1, plate, plate2;
M.change('more', (tx) => {
  rc1 = tx.addRc({ kind: 'column', x: 20000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 });
  tx.addRc({ kind: 'beam', a: [20000, 0, 4000], b: [24000, 0, 4000], w: 300, h: 500 });
  const b = tx.s.members.find((m) => m.type === 'beam'), [x, y, z] = b.start;
  plate = tx.addMember({ type: 'plate', profile: 'PL10x60', start: [x, y, z], end: [x, y, z + 200], attach: b.id });
  plate2 = tx.addMember({ type: 'plate', profile: 'PL10x60', start: [x, y, z], end: [x, y + 90, z], attach: plate });
});
const S = M.state, B = build(S), marks = markParts(B, {}), before = JSON.stringify(S), undos = M.undoStack.length;
B.rc = rcBuild(S);
const beam = S.members.find((m) => m.type === 'beam'), col = S.members.find((m) => m.type === 'column'), foot = S.footings[0];

// what goes together
{
  const f = family(S, [R('member', beam.id)]), mine = S.connections.filter((c) => mainOf(c) === beam.id);
  ok(mine.length > 0 && mine.every((c) => f.has('conn:' + c.id)), 'a beam takes its end plates');
  ok(f.has('member:' + plate) && f.has('member:' + plate2), 'and what is welded to it, and to that');
  eq(f.size, 3 + mine.length, 'and nothing else');
  const c = family(S, [R('member', col.id)]);
  ok(c.size > 1 && S.connections.filter((q) => mainOf(q) === col.id).every((q) => c.has('conn:' + q.id)), 'a column takes its base plate');
  eq([...family(S, [R('conn', mine[0].id)])], ['conn:' + mine[0].id], 'a connection alone is alone');
  eq(family(S, [R('picture', 'p'), R('member', 'nobody')]).size, 0, 'a picture and what is gone are nothing to hide');
  const s = { ...S, bolts: [{ id: 'k1', on: beam.id }, { id: 'k2' }], rc: { ...S.rc, placed: [{ id: 'h1', host: rc1 }, { id: 'h2', host: 'other' }] } };
  eq([...family(s, [R('member', beam.id)])].filter((k) => k.startsWith('bolt:')), ['bolt:k1'], 'a loose bolt goes with the member it is on');
  eq([...family(s, [R('rc', rc1)])], ['rc:' + rc1, 'rchand:h1'], 'a concrete element takes its own bars');
  const p = { ...S, plant: [{ id: 'w1', rec: {} }, { id: 'w2', rec: { host: { plant: 'w1' } } }], members: [...S.members, { id: 'q1', gen: 'w1:a' }, { id: 'q2', gen: 'w1:b' }] };
  ok(['plant:w1', 'plant:w2'].every((k) => family(p, [R('member', 'q1'), R('member', 'q2')]).has(k)), 'all the steel of a platform takes its deck and its guard rail');
  ok(!family(p, [R('member', 'q1')]).has('plant:w1'), 'one beam of it does not');
}
ok(B.parts.every((p) => allKeys(S).has(pieceKey(p))) && B.bolts.every((b) => allKeys(S).has(boltKey(b))), 'every part and bolt drawn has a key');
eq([pieceKey({ plant: 'w1' }), pieceKey({ stair: 's' }), boltKey({ conn: null, loose: 'k' })], ['plant:w1', 'stair:s', 'bolt:k'], 'also those that are not of a member or a connection');
const only = (...k) => (q) => k.includes(q), shared = { conn: 'c1', also: 'c2' };
eq([boltOff(null, shared), boltOff(only('conn:c1'), shared), boltOff(only('conn:c2'), shared), boltOff(only('conn:c1', 'conn:c2'), shared), boltOff(only('conn:c1'), { conn: 'c1' })], [false, false, false, true, true], 'a bolt two joints share stays while one of them is seen');

// the set
const H = new Hidden();
eq([H.off, H.size], [null, 0], 'nothing hidden: nobody is asked');
H.isolate(S, [R('member', beam.id)]);
eq(H.size + family(S, [R('member', beam.id)]).size, allKeys(S).size, 'isolated: all the rest is hidden');
ok(H.has('footing:' + foot.id) && H.has('rc:' + rc1) && !H.has('member:' + plate), 'footings and concrete too, what is welded on it not');
const iso = [...H.keys].sort();
H.invert(S);
ok(H.has('member:' + beam.id) && !H.has('member:' + col.id), 'inverted');
H.invert(S);
eq([...H.keys].sort(), iso, 'twice is as before');
{
  const late = M.change('late', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [40000, 0, 0], end: [40000, 0, 3000] }));
  H.prune(M.state);
  eq([H.has('member:' + late), H.size], [false, iso.length], 'a piece made later is seen, and nothing was forgotten');
  H.hide(M.state, [R('member', late)]);
  M.undo();
  H.prune(M.state);
  ok(!H.has('member:' + late), 'what is gone is forgotten');
}
H.clear();
eq([H.off, H.size], [null, 0], 'show all');
H.hide(S, [R('member', beam.id)]);
const one = H.size;
{
  const h = new Hidden();
  h.hide(S, [R('conn', S.connections[0].id)]);
  eq(h.count, 1, 'a connection hidden alone is told');
}
H.hide(S, [R('footing', foot.id)]);
eq([H.size, H.count], [one + 1, 4], 'hiding adds; told: the beam, two plates and the footing, not their connections');
eq([H.hide(S, [R('picture', 'x')]), H.isolate(S, []), H.size], [null, null, one + 1], 'nothing to hide, nothing to isolate: all stays');
eq(new Hidden().isolate(S, [...allKeys(S)].map((k) => R(...k.split(':')))), 0, 'all of it isolated hides nothing');

// every reader, with it and without
const none = new Set(), off = H.off, has = (l, k) => l.some((r) => keyOf(r.ref || r) === k), bk = 'member:' + beam.id, fk = 'footing:' + foot.id;
{
  const a = selectionItems(S, B, none), b = selectionItems(S, B, none, off);
  ok(has(a, bk) && has(a, fk) && !has(b, bk) && !has(b, fk) && has(b, 'member:' + col.id), 'a selection window');
  const other = S.members.find((m) => m.type === 'beam' && m.id !== beam.id), refs = [R('member', other.id)], in_ = (r) => r.members.some((m) => m.id === beam.id);
  eq([in_(similarRefs(S, refs)), in_(similarRefs(S, refs, none, off))], [true, false], 'select similar');
  const conn = S.connections.find((c) => mainOf(c) === beam.id), twins = (o) => similarRefs(S, [R('conn', conn.id)], none, o).connections.some((c) => c.id === conn.id);
  eq([twins(null), twins(off)], [true, false], 'and of connections');
  const hand = { ...B, rc: { ...B.rc, hand: [{ recId: 'h1', phase: 1, polys: [[[0, 0, 0], [0, 0, 9]]] }] } };
  eq([has(selectionItems(S, hand, none), 'rchand:h1'), has(selectionItems(S, hand, none, only('rchand:h1')), 'rchand:h1')], [true, false], 'a window and a bar placed by hand');
  for (const w of ['material', 'phase']) eq([in_(sameRefs(S, refs, w, marks)), in_(sameRefs(S, refs, w, marks, none, off))], [true, false], 'select same ' + w);
  const f = { types: ['beam'] };
  eq(filterMembers(S, f).length - filterMembers(S, f, { off }).length, 1, 'select by properties');
  ok(!filterMembers(S, { ...f, phases: [1] }, { off }).some((m) => m.id === beam.id), 'also when its phase is asked for');
}
if (View3D) {   // hidden steel is a small update of the picture, hidden concrete a new one
  const key = (refs) => { const h = new Hidden(); if (refs) h.hide(S, refs); return View3D.prototype.staticKey.call({ hiddenPhases: none, mode: '3d', showBolts: true, barsMode: 'show', off: h.off }, S); };
  ok(key([R('member', beam.id)]) === key(null), 'steel leaves the rest of the picture');
  ok(key([R('footing', foot.id)]) !== key(null) && key([R('rc', rc1)]) !== key(null), 'concrete does not');
  const THREE = await import(VENDOR + 'three.module.js'), mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 1), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.userData.bolts = [shared];
  camera.position.set(0, 0, 10);
  camera.updateMatrixWorld();
  const pick = (o) => View3D.prototype.pickRef.call({ camera, clipPlanes: [], pickables: [mesh], off: o }, { x: 50, y: 50, w: 100, h: 100 }).ref.id;
  eq([pick(null), pick(only('conn:c1')), pick(only('conn:c2'))], ['c1', 'c2', 'c1'], 'a click on a shared bolt takes the joint that is seen');
}
if (View3D) {   // what is drawn: the whole view made anew, and the small update of it, leave out the same
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
  globalThis.document = { documentElement: null };
  const THREE = await import(VENDOR + 'three.module.js'), bar = (id, x) => ({ bar: 'H12', rc: 20, polys: [[[x, 0, 0], [x, 0, 1000]]], recId: id, ids: [id], phase: 1 });
  const state = { ...S, grids: { x: [], y: [] }, levels: [], rc: { ...S.rc, placed: [{ id: 'h1' }], loose: [{ id: 'q1' }, { id: 'q2' }] } };
  const two = { ...bar('q1', 500), polys: [[[500, 0, 0], [500, 0, 1000]], [[900, 0, 0], [900, 0, 1000]]], ids: ['q1', 'q2'] };
  const built = { ...B, bolts: [...B.bolts, { ...B.bolts[0], conn: null, loose: 'k1' }], rc: { ...B.rc, hand: [bar('h1', 0)], loose: [two] } };
  const view = () => {
    const v = Object.assign(Object.create(View3D.prototype), { scene: new THREE.Scene(), root: new THREE.Group(), box: new THREE.Box3(), hiddenPhases: none, off: null, selection: [], mode: '3d', modeOpts: {}, look: {}, showBolts: true, barsMode: 'show',
      picMats: [], picTex: new Map(), pickables: [], fitted: true, render() {}, applyClipping() {}, label: () => new THREE.Group() });
    v.applyTheme();
    return v;
  };
  const drawn = (v, o) => {
    v.off = o;
    v.setModel(state, built, marks);
    return [...new Set(v.pickables.flatMap((m) => (m.userData.bolts ? m.userData.bolts.map((b) => 'bolt of ' + boltKey(b)) : (m.userData.refs || [m.userData.ref]).filter(Boolean).map(keyOf))))].sort();
  };
  const all = drawn(view(), null), one = view();
  ok(['member:' + beam.id, 'footing:' + foot.id, 'rc:' + rc1, 'rchand:h1', 'rcbar:q1', 'rcbar:q2', 'bolt of bolt:k1'].every((k) => all.includes(k)), 'all of it is drawn');
  for (const r of [R('member', beam.id), R('footing', foot.id), R('rc', rc1), R('rchand', 'h1'), R('rcbar', 'q1')]) {
    const h = new Hidden();
    h.hide(state, [r]);
    const want = all.filter((k) => !h.has(k.replace('bolt of ', '')));
    drawn(one, null);
    const made = one.inc;
    eq([drawn(view(), h.off), drawn(one, h.off)], [want, want], keyOf(r) + ' hidden');
    eq(one.inc === made, r.kind === 'member', keyOf(r) + ': only steel is a small update');
    eq(drawn(one, null), all, keyOf(r) + ' is back');
  }
}
{   // the tools: no weld on a plate that is not seen, no weld mark of one, no snapping to hidden concrete and bars
  const { mountFreeUi } = await load('free-ui.js'), { mountWelds } = await load('weld-ui.js'), { mountBarUi } = await load('bar-ui.js'), { edgeWeldPath } = await load('edge-weld.js');
  const hid = (...keys) => ({ off: keys.length ? only(...keys) : null }), part = B.byId.get(plate), spot = { p: part.frame.o, on: plate }, edge = { on: plate, edge: 0, from: 0, length: 0, size: 6, side: 'near' };
  ok(edgeWeldPath(part, edge), 'the plate has an edge to weld');
  const welds = mountWelds({ ST: { built: B, model: { state: { spotWelds: [spot], edgeWelds: [edge] } } } }), count = (o) => [welds.marksFor(none, o).length, welds.linesFor(none, o).length];
  eq([count(null), count(only('member:' + plate)), count(only('member:' + col.id))], [[1, 1], [0, 0], [1, 1]], 'the weld marks of a hidden plate');
  const weldOn = (...keys) => {
    let on = null;
    const ST = { tool: 'weld', hidden: hid(...keys), built: B, marks, model: { state: {} } }, ui = mountFreeUi({ ST, opts: {}, print() {}, edit: (l, f) => f({ addSpotWelds: ([w]) => { on = w.on; return ['s1']; } }), plateUi: {} });
    ui.placeWeld({ p: part.frame.o });
    return on;
  };
  const near = weldOn();
  ok(near && weldOn('member:' + near) !== near, 'a weld goes on no hidden plate');
  const rcb = { ...rcBuild(S), hand: [{ recId: 'h1', polys: [[[90000, 0, 0], [90000, 0, 500]]] }], loose: [{ ids: ['q1', 'q2'], polys: [[[91000, 0, 0], [91000, 0, 500]], [[92000, 0, 0], [92000, 0, 500]]] }] };
  const snap = (at, ...keys) => {   // a view from above, 1 px to the mm
    const ST = { tool: 'bar', rcb, hidden: hid(...keys), view: { canvas: { getBoundingClientRect: () => ({ width: 100, height: 100 }) }, screenFn: () => (p) => ({ x: p[0], y: p[1] }), activeNodes: () => [], pickRef: () => ({}), rayPlane: () => null } };
    mountBarUi({ ST, opts: { shape: { plane: 'z:0', step: 10 } }, print() {}, plateUi: { planes: () => [], plane: () => null } }).toolStarted('bar');
    return !!ST.view.pointPick(at[0], at[1]);
  };
  const corner = rcb.items.find((i) => i.el.id === rc1).res.body.o, item = rcb.items.find((i) => i.res.groups.some((g) => g.polys.length)), end = item?.res.groups.find((g) => g.polys.length).polys[0][0];
  for (const [at, key] of [[corner, 'rc:' + rc1], [end, 'rc:' + item?.el.id], [[90000, 0], 'rchand:h1'], [[91000, 0], 'rcbar:q1'], [[92000, 0], 'rcbar:q2']]) eq([snap(at), snap(at, key), snap(at, 'rcbar:other')], [true, false, true], 'a bar snaps to ' + key + ' while it is seen');
}
eq([JSON.stringify(M.state), M.undoStack.length], [before, undos], 'the model is as it was, and so is what can be undone');

// each command: its button, its words, its place in both ribbons
{
  const page = fs.readFileSync(path.join(APP, 'ui.inc'), 'utf8'), langs = ['en', 'es-ES', 'es-MX'].map(words);
  for (const id of ['view.isolate', 'view.hide', 'view.showall', 'view.invert']) {
    const c = COMMANDS.find((q) => q.id === id), act = /data-act="([^"]+)"/.exec(c?.sel)?.[1];
    ok(act && page.includes(`data-act="${act}"`) && page.includes(`Lang::e('${c.label}')`), id + ': a button with its words');
    ok(langs.every((l) => l[c.label]), id + ': words in three languages');
    for (const s of ['drafting', 'steel']) ok(STYLES[s].tabs.some((t) => t.panels.some((p) => p.items.some((i) => (i.id || i) === id))), id + ' in ' + s);
  }
  const keys = Object.keys(langs[0]).filter((k) => /^(app\.hide\.|page\.view\.show-menu|input\.m\.visible)/.test(k));
  ok(keys.length > 10 && langs.every((l) => keys.every((k) => l[k])), 'the messages in three languages');
}
console.log(`view-hidden: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
