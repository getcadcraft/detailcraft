#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-move-concrete.mjs — concrete beams, columns, slabs and walls moved, copied, repeated and turned in plan, alone and with steel: each against the same one drawn
 * there by hand, what goes with it, one undo step, the file, what stays, what the status bar says, and two windows at once. Expected figures are worked by hand, invented models only.
 *   node bin/test-detailcraft-move-concrete.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), X = await load('transform.js'), Cb = await load('clipboard.js'), Ar = await load('array.js'), Rd = await load('rc-detail.js'), { mountXf } = await load('xf-ui.js'), { createLive } = await load('live.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };

const modelOf = (...els) => { const m = new Md.Model(Md.starterState('Sample')); m.change('made', (tx) => { for (const e of els) tx.addRc(e); }); return m; };
const rcRefs = (m) => m.state.rc.elements.map((e) => ({ kind: 'rc', id: e.id }));
const go = (m, refs, xf) => m.change('go', (tx) => X.transformRefs(tx, tx.s, refs, xf));
const dist = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
/** Every bar of the model's concrete, as [size, points]. */
const bars = (m) => { const b = Rd.rcBuild(m.state); return copy([...b.items.flatMap((i) => i.res.groups), ...b.hand].flatMap((g) => g.polys.map((p) => [g.bar, p]))); };
/** How far the bars of B are from where xf puts those of A, bar by bar (mm); Infinity when there are not as many. */
const off = (A, B, xf) => (A.length !== B.length ? Infinity : Math.max(...A.map(([bar, p], i) => (bar !== B[i][0] || p.length !== B[i][1].length ? Infinity : Math.max(...p.map((q, j) => dist(X.applyPt(xf, q), B[i][1][j])))))));

const SET = (o = {}) => ({ bar: '#5', shape: 'S', dims: { A: 900 }, frame: { o: [0, 0, 0], x: [0, 0, 1], y: [0, 1, 0] }, set: { path: [[200, 0, 3000], [5800, 0, 3000]], rule: { kind: 'max', s: 400 }, startOff: 0, endOff: 0, side: 1 }, ...o });
const KINDS = {
  beam: { kind: 'beam', a: [0, 0, 3000], b: [6000, 1000, 3200], w: 300, h: 600 },
  column: { kind: 'column', x: 1000, y: 500, z0: 0, z1: 4000, w: 600, d: 400, rot: 20 },
  slab: { kind: 'slab', x: 3000, y: 2000, z: 3000, L: 6000, B: 4000, rot: 0, open: [{ x: 1000, y: 800, w: 600, h: 500 }] },
  wall: { kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, open: [{ at: 800, sill: 900, w: 1000, h: 1000 }] },
};
const MOVE = X.moveXf(2000, -500, 300), TURN = X.rotateXf([0, 0], 90);

await part('drawn there by hand', () => {
  const K = KINDS, hand = {
    beam: [{ ...K.beam, a: [2000, -500, 3300], b: [8000, 500, 3500] }, { ...K.beam, a: [0, 0, 3000], b: [-1000, 6000, 3200] }],
    column: [{ ...K.column, x: 3000, y: 0, z0: 300, z1: 4300 }, { ...K.column, x: -500, y: 1000, rot: 110 }],
    slab: [{ ...K.slab, x: 5000, y: 1500, z: 3300 }, { ...K.slab, x: -2000, y: 3000, rot: 90 }],
    wall: [{ ...K.wall, a: [2000, -500], b: [8000, -500], z0: 300, z1: 3300 }, { ...K.wall, a: [0, 0], b: [0, 6000] }],
  };
  for (const [name, places] of Object.entries(hand)) [MOVE, TURN].forEach((xf, i) => {
    const m = modelOf(K[name]), was = bars(m), r = go(m, rcRefs(m), xf), why = name + [' moved', ' turned'][i];
    eq(r.rc, 1, why + ': counted');
    eq(m.state.rc.elements, modelOf(places[i]).state.rc.elements, why + ': the record of the one drawn by hand');
    ok(off(was, bars(m), xf) < 0.01, why + ': every bar goes with it');
    m.undo(); eq(m.state.rc.elements, modelOf(K[name]).state.rc.elements, why + ': undone');
  });
});

await part('at every angle', () => {
  // an opening that reaches right to the cover, and a set of 15 bars that just fills its path (5600 = 14 × 400)
  const c = modelOf(KINDS.wall).state.rc.elements[0].cover, wall = { ...KINDS.wall, open: [{ at: c, sill: 900, w: 6000 - 2 * c, h: 1000 }] }, no = [];
  for (let a = 1; a < 360; a += 2) {
    for (const rule of [{ kind: 'max', s: 400 }, { kind: 'nAt', n: 15, s: 400 }]) {
      const m = modelOf(wall), host = m.state.rc.elements[0].id; m.change('set', (tx) => tx.addPlaced(SET({ host, set: { ...SET().set, rule } }))); const was = bars(m);
      const why = thrown(() => go(m, rcRefs(m), X.rotateXf([1234.5, 777.7], a))), d = why ? null : off(was, bars(m), X.rotateXf([1234.5, 777.7], a));
      if (why || !(d < 0.02)) no.push([a, rule.kind, why || d]);
      else { const back = new Md.Model(); back.load(m.toJSON()); if (back.state.rc.elements.length !== 1 || bars(back).length !== was.length) no.push([a, 'the file']); }
    }
  }
  eq(no.slice(0, 4), [], 'never refused, no bar more or less');
});

await part('lengths that are a whole number of spacings', () => {
  // ends are kept to 0.000001 mm and a set's path to 0.001, so a turned length may come out a hair longer: no bar, lap or sheet more for it
  const turned = (why, make, xfs) => {
    const no = [];
    for (const [name, xf] of xfs) {
      const m = make(), was = bars(m), plain = meshes(m), err = thrown(() => go(m, [...rcRefs(m), ...(m.state.rc.placed || []).map((b) => ({ kind: 'rchand', id: b.id }))], xf)), d = err ? 0 : off(was, bars(m), xf);
      if (err || !(d < 0.03) || meshes(m) !== plain) no.push([name, err || d, was.length, bars(m).length]);
    }
    eq(no.slice(0, 3), [], why + ' (' + no.length + ' of ' + xfs.length + ')');
  };
  const meshes = (m) => JSON.stringify(Rd.rcBuild(m.state).items.flatMap((i) => i.res.info.mesh || []).map((l) => [l.pieces.length, l.dropped]));
  const every = Array.from({ length: 119 }, (_, i) => [3 * i + 1, X.rotateXf([1234.5, 777.7], 3 * i + 1)]), line = (kind, l, o = {}) => ({ kind, ...(kind === 'beam' ? { a: [0, 0, 3000], b: [l, 0, 3000] } : { a: [0, 0], b: [l, 0], z0: 0, z1: 3000 }), ...o });
  const n = (l) => Rd.rcBuild(modelOf(line('beam', l)).state).items[0].res.groups.find((g) => g.role === 'stir').count;
  eq([n(6100), n(6101)], [35, 36], 'by hand: 50 off each end, 10 steps of 125 in each end zone and 3500 = 14 of 250 between them, 2 x 11 + 13; and one more for 1 mm more');
  for (const l of [6100, 6350]) turned('beam ' + l, () => modelOf(line('beam', l)), every);
  for (const l of [3000, 6000]) turned('beam ' + l + ' between two columns', () => modelOf(line('beam', l), ...[0, l].map((x) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, w: 400, d: 400 }))), every);
  const stock = 12000 + 2 * 40 + 2 * 9.525; turned('bars of just the stock length are not lapped', () => modelOf(line('beam', stock, { ends: { top: 'straight', bot: 'straight' } })), every);
  turned('a wall with 100 left beside its opening', () => modelOf(line('wall', 6000, { open: [{ at: 800, sill: 900, w: 5050, h: 1000 }] })), every);
  for (const s of [200, 250, 300]) for (const path of [[[0, 0, 0], [4000, 0, 0], [4000, 2400, 0]], [[0, 0, 0], [3000, 0, 0], [3000, 2100, 0]], [[0, 0, 0], [0, 1600, 0], [3200, 1600, 0], [3200, 0, 0]]]) {
    turned('a set on a path with corners, at ' + s + ', ' + path.length + ' points', () => { const m = modelOf(); m.change('set', (tx) => tx.addPlaced(SET({ set: { ...SET().set, path, rule: { kind: 'max', s } } }))); return m; }, every);
  }
  turned('two sheets of mesh that just fill a wall', () => modelOf(line('wall', 2 * 4800 - 250 + 2 * 25, { cover: 25, mesh: { near: { type: { length: 4800 }, lapEnd: 250 } } })), every);
  const top = modelOf(KINDS.wall).state.rc.elements[0].cover; turned('an opening up to the cover, moved up', () => modelOf({ ...KINDS.wall, open: [{ at: 800, sill: 900, w: 1000, h: 3000 - top - 900 }] }), [0.1, 0.7, 304.8, 1234.567].map((z) => [z, X.moveXf(0, 0, z)]));
});

/** A steel beam, a footing, a concrete beam with a dapped end and a bar on it, a column with two corbels, and a bar on no concrete. */
function site() {
  const m = new Md.Model(Md.starterState('Site')), id = {};
  m.change('made', (tx) => {
    id.s = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, -3000, 3000], end: [6000, -3000, 3000] }); id.f = tx.addFooting({ x: 0, y: 9000, top: 0, L: 1500, B: 1200, H: 400 });
    id.b = tx.addRc({ kind: 'beam', name: 'V-1', a: [0, 0, 3000], b: [6000, 0, 3000], w: 400, h: 700 }); id.c = tx.addRc({ kind: 'column', name: 'C-1', x: 0, y: 9000, z0: 0, z1: 4000, w: 500, d: 400, rot: 10 });
    tx.s.dappedEnds = [{ units: 'si', h: 700, dn: 400, id: 'de1', name: 'D1' }]; tx.placeDetail('dap', 'de1', { el: id.b, end: 'start' });
    tx.s.corbels = [0, 1].map((i) => ({ id: 'cb' + (i + 1), name: 'M' + i })); for (const i of [0, 1]) tx.placeDetail('corbel', 'cb' + (i + 1), { el: id.c, face: i, z: 2000 + 300 * i });
    id.h = tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [500, 0, 2900], x: [1, 0, 0], y: [0, 1, 0] }, host: id.b }); id.h2 = tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [0, 20000, 0], x: [1, 0, 0], y: [0, 1, 0] } });
    [id.x] = tx.addLoose([{ bar: '#5', db: 15.875, rc: 0, mark: 'P1', pts: [[0, 100, 3000], [2000, 100, 3000]] }]);
  });
  const back = new Md.Model(); back.load(m.toJSON()); return { m: back, id, all: [{ kind: 'member', id: id.s }, { kind: 'footing', id: id.f }, { kind: 'rc', id: id.b }, { kind: 'rc', id: id.c }] };
}
const at = (m, id) => m.state.rc.placed.find((b) => b.id === id).frame.o;

await part('with steel, in one step', () => {
  for (const [xf, o] of [[X.moveXf(1000, 200, 500), [1500, 200, 3400]], [TURN, [0, 500, 2900]]]) {
    const { m, id, all } = site(), before = JSON.stringify(m.state), n = m.undoStack.length, up = xf.t[2], r = go(m, [...all, { kind: 'rchand', id: id.h }], xf);
    eq([r.members, r.footings, r.rc, r.hand], [1, 1, 2, 1], 'steel, footing, concrete and its bar, once though it was selected too'); eq(m.undoStack.length, n + 1, 'one undo step');
    eq(at(m, id.h), o, 'the bar on the beam is where the beam took it'); eq(at(m, id.h2), [0, 20000, 0], 'the one on no concrete stays');
    eq(m.state.corbels.map((c) => c.host), [0, 1].map((i) => ({ el: id.c, face: i, z: 2000 + 300 * i + up })), 'the corbels keep their faces and go up with the column'); eq(m.state.dappedEnds[0].host, { el: id.b, end: 'start' }, 'the dapped end keeps its end');
    const back = new Md.Model(); back.load(m.toJSON()); eq(back.toJSON(), m.toJSON(), 'saved and read: the same'); eq(JSON.parse(m.toJSON()).version, JSON.parse(site().m.toJSON()).version, 'and the same file version');
    m.undo(); eq(JSON.stringify(m.state), before, 'undone in one step');
  }
  const { m, id } = site(); eq(go(m, [{ kind: 'rc', id: id.c }], MOVE).hand, 0, 'the column alone: no bar'); eq(at(m, id.h), [500, 0, 2900], 'and the beam\'s bar stays');
});

await part('what stays', () => {
  for (const xf of [X.mirrorXf([0, 500], [1000, 500]), X.rotateAxisXf([0, 0, 0], [1000, 0, 0], 30)]) {
    const { m, id, all } = site(), rc = JSON.stringify([m.state.rc, m.state.corbels]), r = go(m, [...all, { kind: 'rchand', id: id.h }], xf);
    eq([r.members, r.rc, r.hand, r.notes.find((n) => n.key === 'xf.note.concrete')], [1, 0, 0, { key: 'xf.note.concrete', n: 2 }], xf.kind + ': the steel goes, the concrete stays with its bar, and it is told'); eq(JSON.stringify([m.state.rc, m.state.corbels]), rc, 'nothing of it touched');
  }
  const { m, id } = site(), r = go(m, [{ kind: 'rc', id: id.c }], X.rotateAxisXf([0, 9000, 0], [0, 9000, 500], 35)); eq([r.rc, m.state.rc.elements[1].rot], [1, 45], 'about a plumb line given by two points it turns');
});

await part('copies', () => {
  const { m, id, all } = site(), c = Cb.copyClip(m.state, all), clip = Cb.readClip(JSON.stringify(c.clip)), n = m.undoStack.length; eq([c.counts.rc, c.counts.hand], [2, 1], 'the bar on the beam is copied with it, not asked');
  const r = m.change('array', (tx) => Ar.arrayInto(tx, clip, Ar.arrayXfs(3, { d: [0, 20000, 100] }))); eq([r.members, r.rc, r.hand, m.undoStack.length - n], [3, 6, 3, 1], 'three copies of all of it, one undo step');
  const beams = m.state.rc.elements.filter((e) => e.kind === 'beam'), cols = m.state.rc.elements.filter((e) => e.kind === 'column'); eq(beams.map((b) => [b.name, b.a]), [0, 1, 2, 3].map((k) => ['V-1', [0, 20000 * k, 3000 + 100 * k]]), 'each at its step, none on its original');
  beams.forEach((b, k) => { const h = m.state.rc.placed.filter((q) => q.host === b.id); eq(h.map((q) => q.frame.o), [[500, 20000 * k, 2900 + 100 * k]], 'one bar on each, in its place'); });
  eq(cols.map((q) => m.state.corbels.filter((x) => x.host.el === q.id).map((x) => x.host.z)), [0, 1, 2, 3].map((k) => [2000 + 100 * k, 2300 + 100 * k]), 'their corbels at their height'); eq(m.state.dappedEnds.length, 4, 'and dapped ends');
  const was = JSON.stringify(m.state), why = thrown(() => m.change('array', (tx) => Ar.arrayInto(tx, clip, Ar.arrayXfs(22, { d: [0, 40000, 0] })))); ok(/50 corbels/.test(why) && JSON.stringify(m.state) === was, 'over 50 corbels: refused in words, nothing copied: ' + why);
  const rot = site(), k = Cb.readClip(Cb.copyClip(rot.m.state, [{ kind: 'rc', id: rot.id.b }]).clip), ring = rot.m.change('ring', (tx) => Ar.arrayInto(tx, k, Ar.arrayXfs(1, { center: [0, 0], deg: 90 }))); eq(rot.m.state.rc.elements.find((e) => e.id === ring.refs[0].id).b, [0, 6000, 3000], 'an array that turns');
});

await part('what the status bar says', () => {
  const run = (pick, xf, keep, how) => {
    const q = site(), said = []; let sel = null;
    const { runXf } = mountXf({ model: q.m, settings: { conns: true }, print: (s) => said.push(s), edit: (l, fn) => q.m.change(l, fn), setSelection: (r) => { sel = r; }, mm: String }), n = q.m.undoStack.length;
    runXf(pick(q), xf, keep, how); return { ...q, said: said.join(' '), steps: q.m.undoStack.length - n, sel, n: q.m.state.rc.elements.length };
  };
  const both = (q) => [{ kind: 'rc', id: q.id.b }, { kind: 'member', id: q.id.s }], beam = (q) => [{ kind: 'rc', id: q.id.b }], d = [1000, 0, 0], mir = X.mirrorXf([0, 500], [1, 500]);
  let r = run(both, X.moveXf(...d), false, { kind: 'move', d }); eq([r.said, r.steps], ['Moved 1 concrete member and 1 placed bar or set and 1 member by x 1000, y 0, z 0 mm. Ctrl+Z undoes it.', 1], 'moved');
  r = run(beam, X.moveXf(...d), true, { kind: 'move', d }); eq([r.said, r.steps, r.m.state.rc.elements.filter((e) => e.kind === 'beam').map((e) => e.a[0])], ['Copied 1 concrete member and 1 placed bar or set x 1000, y 0, z 0 mm away. Ctrl+Z undoes it.', 1, [0, 1000]], 'a copy beside it');
  const stays = '1 concrete member stayed where it was: concrete is moved and turned in plan, not mirrored or tipped up.';
  for (const keep of [false, true]) { r = run(beam, mir, keep, { kind: 'mirror', line: 'A' }); eq([r.said, r.steps, r.n], [stays, 0, 2], 'concrete alone in a mirror' + (keep ? ', keeping the original' : '') + ': told, nothing done, no undo step'); }
  r = run(both, mir, true, { kind: 'mirror', line: 'A' }); eq([r.said, r.n, r.m.state.members.length, r.sel.length], ['Copied 1 member mirrored in grid line A. ' + stays + ' Ctrl+Z undoes it.', 2, 2, 1], 'with steel: the steel is copied, and no concrete onto itself');
});

await part('what is drawn while it is dragged', () => {
  for (const [name, n] of [['beam', 1], ['column', 9], ['slab', 4], ['wall', 4]]) { const m = modelOf(KINDS[name]); eq(X.ghostLines(m.state, rcRefs(m), [0, 0, 0]).length, n, name + ': lines'); }
  const mid = (k) => { const m = modelOf(KINDS[k]); return X.selectionCenter(m.state, rcRefs(m)); }; eq([mid('beam'), mid('column'), mid('slab'), mid('wall')], [[3000, 500, 3000], [1000, 500, 0], [3000, 2000, 3000], [3000, 0, 0]], 'the middle it turns about');
  const m = modelOf({ ...KINDS.slab, rot: 90 }); eq(X.ghostLines(m.state, rcRefs(m), [3000, 2000, 3000]).map(([p]) => p.map(Math.round)), [[2000, -3000, 0], [2000, 3000, 0], [-2000, 3000, 0], [-2000, -3000, 0]], 'a turned slab by its corners');
});

await part('two windows at once', () => {
  const S = site(), open = () => { const m = new Md.Model(); m.load(S.m.toJSON()); return m; }, A = open(), B = open(), sent = [[], []];
  const L = [A, B].map((m) => createLive(() => m)); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const pass1 = (why) => { const [a] = sent[0].splice(0); eq(L[1].validate(a.ops), null, why + ': let in'); L[1].apply(copy(a.ops)); eq(L[1].hash(), L[0].hash(), why + ': both have the same'); return a; };
  const start = L[1].hash(); go(A, S.all, X.moveXf(1000, 200, 500)); eq(sent[0].length, 1, 'one edit is sent'); const step = pass1('moved'); eq(at(B, S.id.h), [1500, 200, 3400], 'with its bar');
  L[1].apply(copy(step.inverse)); eq(L[1].hash(), start, 'and undone it is as before'); L[1].apply(copy(step.ops));
  const clip = Cb.readClip(Cb.copyClip(A.state, S.all).clip); A.change('a', (tx) => Ar.arrayInto(tx, clip, Ar.arrayXfs(2, { d: [50000, 0, 0] }))); pass1('an array'); eq(new Set(B.state.rc.elements.map((e) => e.id)).size, 6, 'every copy with an id of its own');
  L.forEach((l) => l.unbind());
});

await part('the words', () => {
  for (const lang of ['en', 'es-MX', 'es-ES']) { const j = JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + lang + '.json'), 'utf8')); ok(['one', 'other'].every((k) => j['xf.note.concrete']?.[k]?.includes('{n}')) && j['clip.err.placed']?.includes('{n}'), lang); }
});

console.log(`test-detailcraft-move-concrete: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
