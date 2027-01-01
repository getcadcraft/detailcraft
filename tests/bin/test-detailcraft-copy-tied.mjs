#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-copy-tied.mjs — the bolts and welds on a plate come along with every command that makes a copy of it:
 * copy and paste (also into another model), cut, duplicate, array, and a move, rotation or mirror that keeps the original.
 *   node bin/test-detailcraft-copy-tied.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), X = await load('transform.js'), Cb = await load('clipboard.js'), { arrayXfs, arrayInto } = await load('array.js');
const { edgeWeldPath } = await load('edge-weld.js'), { weldRows } = await load('weld-list.js'), { markParts } = await load('marks.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const model = (name = 'Sample') => new Md.Model(Md.starterState(name));
const ref = (...ids) => ids.map((id) => ({ kind: 'member', id }));
const on = (m, k, id) => (m.state[k] || []).filter((x) => x.on === id);
const counts = (m) => ['bolts', 'spotWelds', 'edgeWelds'].map((k) => (m.state[k] || []).length);
const clipOf = (m, refs, o) => Cb.readClip(JSON.stringify(Cb.copyClip(m.state, refs, o).clip));

/** A sloped, turned plate 1000 x 300 x 12 and a shaped one, each with a bolt, two spot welds and two edge welds; a loose bolt that is on neither. */
function sample() {
  const m = model(), id = {};
  m.change('plates', (tx) => {
    id.a = tx.addMember({ type: 'plate', profile: 'PL12x300', position: 'middle', start: [0, 0, 1000], end: [800, 0, 1600], rotation: 30, phase: 1 });
    id.b = tx.addMember({ type: 'plate', profile: 'PL10x400', position: 'middle', start: [2000, 500, 0], end: [2600, 500, 0], rotation: 0, phase: 1, outline: { pts: [[0, -200], [600, -200], [600, 50], [250, 200], [0, 200]] } });
  });
  const built = build(m.state);
  m.change('bolts and welds', (tx) => {
    for (const k of ['a', 'b']) {
      const p = built.byId.get(id[k]), t = p.profile.t / 2, w = (x, u, v) => [0, 1, 2].map((i) => p.frame.o[i] + p.frame.x[i] * x + p.frame.u[i] * u + p.frame.v[i] * v);
      tx.addBolt({ kind: 'BOLT', d: 20, length: 60, grade: '8.8', head: w(150, 40, t), axis: p.frame.v.map((n) => -n), phase: 3, on: id[k] });
      tx.addSpotWelds([{ p: w(300, -50, t), on: id[k], d: 6, name: 'S1' }, { p: w(330, 20, -t), on: id[k] }]);
      tx.addEdgeWeld({ on: id[k], edge: 1, from: 20, length: 100, size: 5, side: 'near' });
      tx.addEdgeWeld({ on: id[k], edge: 2, from: 30, length: 0, size: 8, side: 'far' });
    }
    tx.addBolt({ kind: 'BOLT', d: 16, length: 50, grade: '8.8', head: [9000, 0, 0], axis: [0, 0, 1], phase: 1 });
  });
  return { m, id };
}
/** Where everything tied to a plate is, in the world: bolts [head, axis, what], spot welds, edge welds as their two ends (either way round). */
function places(m, id, xf = null) {
  const r = (p) => p.map((v) => Math.round(v * 10) / 10 + 0), at = (p) => r(xf ? X.applyPt(xf, p) : p), dir = (d) => (xf ? X.applyDir(xf, d) : d).map((v) => Math.round(v * 1e4) / 1e4 + 0);
  const p = build(m.state).byId.get(id);
  return {
    bolts: on(m, 'bolts', id).map((b) => [at(b.head), dir(b.axis), b.d, b.length, b.grade, b.kind, b.phase]),
    spots: on(m, 'spotWelds', id).map((w) => [at(w.p), w.d ?? 0, w.name ?? '']),
    edges: on(m, 'edgeWelds', id).map((w) => { const q = edgeWeldPath(p, w); return [[at(q.pts[0]), at(q.pts.at(-1))].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]), w.size, q.length]; }),
  };
}
const same = (m, id, src, from, xf, what) => { const got = places(m, id), want = places(src, from, xf); for (const k of ['bolts', 'spots', 'edges']) eq(got[k], want[k], what + ', ' + k); };

await part('copy and paste', () => {
  const { m, id } = sample(), before = JSON.stringify(m.state), steps = m.undoStack.length;
  const c = Cb.copyClip(m.state, ref(id.a));
  eq([c.counts.bolts, c.counts.welds, c.counts.spotsLeft], [1, 4, 0], 'the copy counts one bolt and four welds; the other plate\'s and the loose bolt are not in it');
  const made = m.change('Paste', (tx) => Cb.pasteInto(tx, clipOf(m, ref(id.a)), [100, 5000, -300])).refs[0].id;
  same(m, made, m, id.a, X.moveXf(100, 5000, -300), 'pasted 100, 5000, -300 away');
  eq(counts(m), [4, 6, 6], 'one plate\'s worth more in each list');
  const all = ['bolts', 'spotWelds', 'edgeWelds'].flatMap((k) => m.state[k].map((x) => x.id));
  ok(new Set(all).size === all.length, 'every bolt and weld has an id of its own');
  const built = build(m.state), rows = weldRows(m.state, built, markParts(built));
  eq([rows.filter((r) => r.kind === 'fillet').length, rows.filter((r) => r.kind === 'spot' && r.mark).length], [6, 6], 'the weld list has the welds of the copy, with its mark');
  ok(Md.readModel(JSON.parse(m.toJSON())).state.edgeWelds.length === 6, 'and the saved file');
  m.undo();
  ok(m.undoStack.length === steps && JSON.stringify(m.state) === before, 'one undo takes all of it back');
  m.redo(); eq(counts(m), [4, 6, 6], 'redo brings it again');
});

await part('into another model', () => {
  const { m, id } = sample(), other = model('Other'), clip = clipOf(m, ref(id.a, id.b));
  const r = other.change('Paste', (tx) => Cb.pasteInto(tx, clip, [0, 0, 0])).refs.map((x) => x.id);
  same(other, r[0], m, id.a, null, 'the turned plate in another model'); same(other, r[1], m, id.b, null, 'the shaped plate in another model');
  eq(counts(other), [2, 4, 4], 'nothing else came');
  ok(other.state.phases.some((p) => p.n === 3), 'the bolts\' phase is in the other model\'s list');
});

await part('array, and move, rotate and mirror with a copy', () => {
  for (const k of ['a', 'b']) {
    const run = (what, n, fn) => { const { m, id } = sample(), src = sample().m, out = m.change(what, (tx) => fn(tx, clipOf(m, ref(id[k])), m)); same(m, id[k], src, id[k], null, what + ': the original stays'); eq(counts(m), [3 + n, 4 + 2 * n, 4 + 2 * n], what + ': so many more'); return (i, xf) => same(m, out.refs[i].id, src, id[k], xf, what + ', plate ' + k + ', copy ' + (i + 1)); };
    for (const [what, step] of [['array in a line', { d: [0, 1500, 200] }], ['array turning', { center: [500, 300], deg: 40 }]]) {
      const xfs = arrayXfs(3, step), check = run(what, 3, (tx, clip) => arrayInto(tx, clip, xfs));
      xfs.forEach((xf, i) => check(i, xf));
    }
    for (const [what, xf] of [['move', X.moveXf(50, -60, 70)], ['rotate', X.rotateXf([100, 200], 35)], ['rotate about a line', X.rotateAxisXf([0, 0, 0], [1, 2, 3], 50)], ['mirror', X.mirrorXf([0, 0], [3, 1])]])
      run(what + ' with a copy', 1, (tx, clip) => { const p = Cb.pasteInto(tx, clip, [0, 0, 0]); X.transformRefs(tx, tx.s, p.refs, xf); return p; })(0, xf);
  }
});

await part('cut, duplicate and the status line', async () => {
  const { mountClipboard } = await load('clipboard-ui.js'), { m, id } = sample(), said = [], src = sample().m;
  globalThis.document = Object.assign(new EventTarget(), { querySelector: () => null });
  let sel = ref(id.a);
  const ui = mountClipboard({ ui: {}, mm: String, model: m, get built() { return build(m.state); }, settings: { conns: true, offset: [6000, 0, 0] }, tool: 'select', print: (s) => said.push(s), renderBar() {}, setTool() {}, edit: (l, f) => m.change(l, f), selected: () => sel, setSelection: (r) => { sel = r; },
    deleteRefs: (list, label, before) => { sel = []; m.change(label, (tx) => { before?.(tx); tx.removeMembers(list.map((r) => r.id)); }); return true; } });
  ui.cutSelection();
  ok(/^Cut 1 member, 1 bolt, 4 welds\./.test(said.at(-1)), 'Cut says what it took: ' + said.at(-1));
  ok(/edit\(label, \(tx\) => \{ before\?\.\(tx\); tx\.removeConnections/.test(fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8')), 'the app\'s own delete takes them in the same step, before the members');
  eq(counts(m), [2, 2, 2], 'what is on the plate goes with it; the loose bolt and the other plate\'s stay');
  ui.startPaste(true);
  ok(/1 bolt, 4 welds/.test(said.at(-1)), 'so does Paste: ' + said.at(-1));
  same(m, sel[0].id, src, id.a, null, 'cut and pasted in place');
  eq(counts(m), [3, 4, 4], 'each of them once');
  m.undo(); m.undo();
  eq([counts(m), on(m, 'bolts', id.a).length], [[3, 4, 4], 1], 'undoing the cut ties them to the plate again');
  sel = ref(id.b); ui.duplicate();
  same(m, sel[0].id, src, id.b, X.moveXf(6000, 0, 0), 'duplicated');
  ok(Cb.spotsLeftText({ spotsLeft: 0 }) === '', 'nothing left out, nothing said');
});

await part('a spot weld on a connection\'s own plate', () => {
  const m = model(); let refs;
  m.change('joint', (tx) => {
    const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }), b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 3000], end: [4000, 0, 3000] });
    tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c }); refs = ref(c, b);
  });
  const plate = build(m.state).parts.find((p) => p.type === 'plate' && p.conn);
  m.change('spot', (tx) => tx.addSpotWelds([{ p: plate.frame.o, on: plate.id }]));
  const c = Cb.copyClip(m.state, refs);
  eq([c.counts.connections, c.counts.welds, c.counts.spotsLeft], [1, 0, 1], 'it is not in the copy, and counted');
  eq(Cb.spotsLeftText(c.counts), '1 spot weld was left out: it is on a plate that a connection or a stair makes.', 'and said');
  // the same for a tread of a stair
  let st; m.change('stair', (tx) => { st = tx.addStair({ x: 9000, y: 0, z: 0 }); });
  const tread = build(m.state).parts.find((p) => p.stair === st && p.type === 'plate');
  m.change('spot', (tx) => tx.addSpotWelds([{ p: tread.frame.o, on: tread.id }]));
  eq(Cb.copyClip(m.state, [{ kind: 'stair', id: st }]).counts.spotsLeft, 1, 'a spot weld on a stair\'s tread is counted too');
  ok(Cb.copyClip({ ...m.state, spotWelds: [{ id: 'q1', p: [0, 0, 0] }] }, refs).counts.spotsLeft === 0, 'a spot weld on nothing at all does no harm');
});

await part('the clipboard is not trusted', () => {
  const { m, id } = sample(), raw = () => JSON.parse(JSON.stringify(Cb.copyClip(m.state, ref(id.a)).clip));
  const paste = (c) => { const t = model(); t.change('p', (tx) => Cb.pasteInto(tx, Cb.readClip(JSON.stringify(c)), [0, 0, 0])); return [t.state.members.length, ...counts(t)]; };
  const old = raw(); for (const k of ['bolts', 'spotWelds', 'edgeWelds']) delete old[k];
  eq(paste(old), [1, 0, 0, 0], 'a clipboard of an older version, without them, still pastes');
  const bad = raw();
  bad.bolts.push({ ...bad.bolts[0], on: 'm999' }, { ...bad.bolts[0], on: undefined }, { ...bad.bolts[0], d: 1e9 }, null, '<b>');
  bad.spotWelds.push({ ...bad.spotWelds[0], on: 'j5.ep' }, { ...bad.spotWelds[0], p: [0, null, 'x'] }, 7);
  bad.edgeWelds.push({ ...bad.edgeWelds[0], edge: -1 }, { ...bad.edgeWelds[0], size: 'x' }, { ...bad.edgeWelds[0], on: 'm999' });
  eq(paste(bad), [1, 1, 2, 2], 'what is no bolt or weld, or is on nothing that was copied, is dropped');
  const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
  ok(throws(() => Cb.readClip({ ...raw(), bolts: { length: 1 } }), /damaged/), 'bolts that are no list: refused');
  ok(throws(() => Cb.readClip({ ...raw(), edgeWelds: new Array(5001).fill(0) }), /too many/), 'more welds than a model holds: refused');
  // a model that is nearly full: nothing is pasted rather than a plate short of its welds
  m.change('fill', (tx) => { const w = tx.s.edgeWelds[0]; tx.s.edgeWelds = [...tx.s.edgeWelds, ...Array.from({ length: 4995 }, (_, i) => ({ ...w, id: 'e' + (900000 + i) }))]; });
  const was = JSON.stringify(m.state), one = clipOf(m, ref(id.b));
  ok(throws(() => m.change('p', (tx) => Cb.pasteInto(tx, one, [0, 9000, 0])), /5000 welds along plate edges/) && JSON.stringify(m.state) === was, 'over the limit: refused, and nothing changed');
});

await part('a live session', async () => {
  const { createLive } = await load('live.js'), { m: base, id } = sample(), start = JSON.stringify(base.state);
  const window2 = (c) => { const m = new Md.Model(JSON.parse(start)), live = createLive(() => m), sent = []; live.bind({ c, undoStack: [], redoStack: [], pending: [], on() {}, canUndo: () => false, canRedo: () => false, localChange: (e) => sent.push(JSON.parse(JSON.stringify(e))) }); return { m, live, sent }; };
  const a = window2(1), b = window2(2);
  const made = a.m.change('Paste', (tx) => Cb.pasteInto(tx, clipOf(a.m, ref(id.a)), [0, 5000, 0])).refs[0].id;
  for (const e of a.sent) b.live.apply(e.ops);
  same(b.m, made, base, id.a, X.moveXf(0, 5000, 0), 'pasted in one window, in the other');
  ok(a.live.hash() === b.live.hash(), 'the two windows hold the same model');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
