#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-same-spot.mjs — a member or footing put where the same one already stands counts twice in every weight and list
 * (samespot.js): the status bar says so as it is placed or pasted, and Problems lists it until one of the two is moved or deleted.
 *   node bin/test-detailcraft-same-spot.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const EN = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const T = await load('i18n.js');
T.init({ strings: EN });
const Md = await load('model.js'), { build } = await load('build.js'), { mountPlace } = await load('place-ui.js');
const Cb = await load('clipboard.js'), Pd = await load('problems-detailcraft.js');
globalThis.document = { addEventListener() {} };   // all clipboard-ui.js asks of a page when it is mounted
const { mountClipboard } = await load('clipboard-ui.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const MEMBER = /^This member sits exactly on another one/, FOOTING = /^This footing stands in the same place as another one/;
const twins = (state, opts) => build(state, opts).problems.filter((p) => MEMBER.test(p.text) || FOOTING.test(p.text));
const steel = (state) => Math.round(build(state).parts.reduce((s, p) => s + p.weight, 0) * 10) / 10;

/** The placing and pasting code of the page on a new model with the page's own starting options; said: the status bar. */
function page() {
  const model = new Md.Model(Md.starterState('Same spot')), cache = {};
  const ST = { model, tool: 'select', pending: null, curPhase: 1, view: null, built: build(model.state, { cache }) };
  model.on(() => { ST.built = build(model.state, { cache }); });
  const pg = { ST, model, said: '', selected: [] };
  const print = (s) => { pg.said = s; }, mm = (v) => String(v), edit = (label, fn) => { const r = model.change(label, fn); return r === undefined ? true : r; };
  const opts = { column: { profile: 'W12x50', material: 'A992', position: 'middle', rotation: 0, to: '' }, beam: { profile: 'W16x26', material: 'A992', position: 'top', rotation: 0 }, brace: { profile: 'HSS6x6x1/4', material: 'A500 Gr C', position: 'middle', rotation: 0 },
    footing: { L: 2000, B: 2000, H: 600, concrete: '4000 psi', mat: {}, starters: { on: true } } };
  pg.opts = opts;
  const setTool = (t) => { ST.tool = t; ST.pending = null; };
  Object.assign(pg, mountPlace({ ST, opts, print, edit, setTool, mm, r1: mm }), mountClipboard({ ui: {}, selected: () => [], print, edit, renderBar() {}, setTool, setSelection: (r) => { pg.selected = r; }, deleteRefs() {}, mm, model, get built() { return ST.built; }, tool: 'select', settings: {} }));
  const s = model.state, z = s.levels[0].z, up = s.levels[1].z;
  const node = (gy, gx, lev = 0) => ({ p: Md.pointAt(s, gy, gx, s.levels[lev].name), gy, gx, level: s.levels[lev].name });
  pg.click = (tool, ...nodes) => { if (ST.tool !== tool) setTool(tool); for (const n of nodes) pg.placeAt(node(...n)); return pg.said; };
  pg.z = z; pg.up = up;
  return pg;
}
const WARN = 'move it (Properties, Ends) or undo.', ONE = '1 member now sits exactly on members already there: ' + WARN;
const FOOT = '1 footing now stands in the same place as footings already there: move it (Properties) or undo.';

// ---- the steps of the report ----
{
  const pg = page();
  pg.click('column', ['A', '1']);
  const once = steel(pg.model.state);
  ok(!pg.said.includes('already there') && !twins(pg.model.state).length, 'one column: nothing to say', pg.said);
  pg.click('column', ['A', '1']);
  ok(pg.said.startsWith('Column W12x50 at A/1') && pg.said.endsWith(' ' + ONE), 'a column on a column: placed, and the status bar warns as Paste in place does', pg.said);
  ok(pg.model.state.members.length === 2 && Math.abs(steel(pg.model.state) - 2 * once) < 0.2, 'the second column is there and counted: it is not refused');
  const p = twins(pg.model.state);
  ok(p.length === 1 && p[0].ref === pg.model.state.members[1].id && !p[0].hard && MEMBER.test(p[0].text), 'Problems lists the column placed last, once', JSON.stringify(p));
  pg.model.undo();
  ok(!twins(pg.model.state).length, 'one undo takes the column and its problem away');
}
{
  const pg = page();
  pg.click('beam', ['A', '1', 1], ['A', '2', 1]);
  ok(!pg.said.includes('already there'), 'one beam: nothing to say', pg.said);
  pg.click('beam', ['A', '1', 1], ['A', '2', 1]);
  ok(pg.said.endsWith(' ' + ONE) && twins(pg.model.state).length === 1, 'a beam on a beam', pg.said);
  pg.click('beam', ['A', '2', 1], ['A', '1', 1]);
  ok(pg.said.endsWith(' ' + ONE) && twins(pg.model.state).length === 2, 'the same beam clicked from its other end: the same steel, a third time', pg.said);
  pg.click('beam', ['A', '1', 1], ['B', '1', 1]);
  ok(!pg.said.includes('already there') && twins(pg.model.state).length === 2, 'a beam that only shares an end: nothing to say', pg.said);
  pg.opts.beam.position = 'middle';
  pg.click('beam', ['A', '1', 1], ['A', '2', 1]);
  ok(!pg.said.includes('already there'), 'the same line, centered on it instead of hanging below it: not the same place', pg.said);
}
{
  const pg = page();
  pg.click('footing', ['A', '1']);
  const bars = build(pg.model.state).footings.flatMap((f) => f.bars).reduce((n, g) => n + g.count, 0);
  ok(!pg.said.includes('already there') && !twins(pg.model.state).length, 'one footing: nothing to say', pg.said);
  pg.click('footing', ['A', '1']);
  const b = build(pg.model.state), p = twins(pg.model.state);
  ok(pg.said.startsWith('Footing 2000 x 2000 x 600 under A/1.') && pg.said.endsWith(' ' + FOOT), 'a footing on a footing: placed, with the warning', pg.said);
  ok(b.footings.flatMap((f) => f.bars).reduce((n, g) => n + g.count, 0) === 2 * bars, 'its bars count twice');
  ok(p.length === 1 && p[0].ref === pg.model.state.footings[1].id && FOOTING.test(p[0].text), 'Problems lists the footing placed last', JSON.stringify(p));
  ok(b.footings[1].problems.some((q) => FOOTING.test(q.text)) && !b.footings[0].problems.some((q) => FOOTING.test(q.text)), 'and so do the Properties of that footing');
  pg.click('footing', ['A', '2']);
  ok(!pg.said.includes('already there'), 'a footing at the next grid line: nothing to say', pg.said);
}

// ---- paste: members and footings ----
{
  const pg = page();
  pg.click('column', ['A', '1']); pg.click('footing', ['A', '1']); pg.click('footing', ['A', '2']);
  const s = pg.model.state, refs = [{ kind: 'member', id: s.members[0].id }, ...s.footings.map((f) => ({ kind: 'footing', id: f.id }))];
  const clip = Cb.readClip(Cb.copyClip(s, refs).clip);
  pg.pasteClipAt(clip, [0, 0, 0], 'in-place');
  ok(pg.said.includes(' ' + ONE + ' 2 footings now stand in the same place as footings already there: move them (Properties) or undo.'), 'paste in place says it of members and of footings', pg.said);
  ok(twins(s).length === 3, 'all three in Problems');
  pg.model.undo();
  pg.pasteClipAt(clip, [0, 20000, 0], 'offset', { x: '0', y: '20000', z: '0' });
  ok(!pg.said.includes('already there') && !twins(s).length, 'pasted 20 m away: nothing to say', pg.said);
}

// ---- what is and is not the same place ----
const L = [6000, 0, 3000], A = { type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: L };
const pair = (a, b) => { const m = new Md.Model(Md.starterState('Pair')); m.change('two', (tx) => { tx.addMember(a); tx.addMember(b); }); return twins(m.state).length; };
const angle = { ...A, profile: 'L4x4x1/2', position: 'middle' }, chan = { ...A, profile: 'C10x15.3', position: 'middle' }, tube = { ...A, profile: 'HSS4.500x0.237', position: 'middle' };
const plate = { type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [500, 0, 0], position: 'middle' };
const tri = (flip) => ({ ...plate, outline: { pts: flip ? [[0, -100], [500, -100], [500, 100]] : [[0, -100], [500, 100], [0, 100]] } });
for (const [a, b, n, m] of [
  [A, { ...A, end: [6000, 0.3, 3000] }, 1, 'ends 0.3 mm apart'],
  [{ ...A, start: [0, 0, 190.5], end: [6000, 0, 190.5] }, { ...A, start: [0, 0, 190.49999999999997], end: [6000, 0, 190.49999999999997] }, 1, 'half a millimeter up, reached two ways'],
  [A, { ...A, end: [6010, 0, 3000] }, 0, '10 mm longer'],
  [A, { ...A, profile: 'W16x31' }, 0, 'another section on the same line (the clash check finds it)'],
  [A, { ...A, rotation: 90 }, 0, 'turned by 90°'],
  [{ ...A, position: 'middle' }, { ...A, position: 'middle', rotation: 180 }, 1, 'an I-shape turned by 180° about its own center'],
  [A, { ...A, rotation: 180 }, 0, 'an I-shape turned by 180° about its top'],
  [A, { ...A, material: 'A36', name: 'Spare', phase: 2 }, 1, 'another grade, name and phase'],
  [angle, { ...angle, rotation: 180 }, 0, 'two angles corner to corner'],
  [angle, { ...angle }, 1, 'two angles in one place'],
  [chan, { ...chan, start: chan.end, end: chan.start }, 0, 'a channel drawn from its other end opens the other way'],
  [tube, { ...tube, rotation: 33 }, 1, 'a round tube turned about its own axis'],
  [plate, { ...plate }, 1, 'two plates in one place'],
  [tri(false), tri(true), 0, 'two shaped plates that make up one rectangle'],
  [tri(false), tri(false), 1, 'two shaped plates in one place'],
  [A, { ...A, curve: { rise: 300 } }, 0, 'a straight beam and one rolled to an arc between the same ends'],
]) ok(pair(a, b) === n, m + ': ' + (n ? 'listed' : 'not listed'), String(pair(a, b)));
const feet = (a, b) => { const m = new Md.Model(Md.starterState('Feet')); m.change('two', (tx) => { tx.addFooting({ x: 0, y: 0, top: 0, ...a }); tx.addFooting({ x: 0, y: 0, top: 0, ...b }); }); return twins(m.state).length; };
ok(feet({}, { L: 2400, B: 2400, H: 700 }) === 1, 'a larger footing over a smaller one: the concrete of both is counted');
ok(feet({ H: 400 }, { top: -400, L: 3000, B: 3000 }) === 0, 'a footing that stands on top of another: not in the same place');
ok(feet({}, { x: 1000 }) === 0, 'footings 1 m apart: not in the same place (nothing looks for footings that overlap)');

// ---- the page keeps results between edits, and files keep what they hold ----
{
  const m = new Md.Model(Md.starterState('Kept')), cache = {}, now = () => twins(m.state, { cache, dirty: m.dirtySince(at) }).map((p) => p.ref).join();
  let at = m.version, a, b;
  m.change('a', (tx) => { a = tx.addMember(A); }); ok(now() === '', 'kept results: one beam'); at = m.version;
  m.change('b', (tx) => { b = tx.addMember(A); }); ok(now() === b, 'kept results: the second beam is listed'); at = m.version;
  m.change('move', (tx) => tx.updateMember(b, { start: [0, 1000, 3000], end: [6000, 1000, 3000] })); ok(now() === '', 'moved clear: gone'); at = m.version;
  m.change('back', (tx) => tx.updateMember(b, { start: A.start, end: A.end })); ok(now() === b, 'moved back: listed again'); at = m.version;
  m.change('first', (tx) => tx.removeMembers([a])); ok(now() === '', 'the other one deleted: gone');
}
{
  const m = new Md.Model(Md.starterState('File'));
  m.change('two', (tx) => { tx.addMember(A); tx.addMember(A); tx.addFooting({ x: 0, y: 0, top: 0 }); tx.addFooting({ x: 0, y: 0, top: 0 }); });
  const r = Md.readModel(m.toJSON()), st = r.state || r;
  ok(st.members.length === 2 && st.footings.length === 2 && twins(st).length === 2, 'a file saved with doubled pieces opens as it is, with both listed');
  const list = Pd.dcProblems(build(st), st, { strings: EN }).filter((p) => /same-spot/.test(p.code));
  ok(list.length === 2 && list.every((p) => p.severity === 'warning' && p.about.length === 1) && list[0].about[0].id === st.members[1].id && list[1].about[0].id === st.footings[1].id, 'the Problems panel: two warnings, each on the piece placed last, that can be accepted', JSON.stringify(list));
}
for (const l of ['es-ES', 'es-MX']) {
  const s = JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
  ok(s['app.paste.over-footings']?.one && s['app.paste.over-footings']?.other && s['build.err.same-spot'] && s['build.err.same-spot-footing'], l + ' has the messages');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
