#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-select.mjs — Edit › More: Select similar, and Select same material, phase or assembly (select-like.js).
 * What each command finds in one invented frame, counted by hand below; hidden phases; what is left out; the model, its marks,
 * NC and IFC untouched by it; the buttons, the commands and their words. DOM-free, invented model only.
 *   node bin/test-detailcraft-select.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const strings = JSON.parse(read('lang/en.json'));
(await load('i18n.js')).init({ strings });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { writeNc1, ncRefusal } = await load('nc1.js');
const { writeIfc } = await load('ifc.js'), { bendingSchedule } = await load('rebar.js'), { drawingSet } = await load('drawings.js'), { sampleModel } = await load('sample.js');
const { similarRefs, sameRefs } = await load('select-like.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const same = (got, want, m) => ok([...got].sort().join() === [...want].sort().join(), `${m}: got ${[...got].sort().join()}, want ${[...want].sort().join()}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).slice(0, 500)); } };

/**
 * The frame, named as it is counted: columns C1..C4 (W12x50; C4 in phase 2), beams B1..B3 (W16x26; B2 longer and written in lower
 * case, B3 in phase 2) and B4 (W12x26, S355), a beam B5 and a brace R1 sharing one profile, two plates P1 and P2 welded to B1 and B4.
 * Connections: end plates on B1 (both ends) and B3, a shear tab on B4, base plates under C1, C2 and C4. A footing.
 */
function frame() {
  const m = new Md.Model(Md.starterState('Select')), id = {};
  m.change('frame', (tx) => {
    const add = (k, o) => { id[k] = tx.addMember(o); };
    tx.addPhase?.('Later');
    const col = (k, x, y, o = {}) => add(k, { type: 'column', profile: 'W12x50', start: [x, y, 0], end: [x, y, 4000], ...o });
    const beam = (k, a, b, o = {}) => add(k, { type: 'beam', profile: 'W16x26', start: [...a, 4000], end: [...b, 4000], ...o });
    col('C1', 0, 0); col('C2', 6000, 0); col('C3', 0, 9000); col('C4', 6000, 9000, { phase: 2 });
    beam('B1', [0, 0], [6000, 0]); beam('B2', [0, 0], [0, 9000], { profile: 'w16x26' }); beam('B3', [0, 9000], [6000, 9000], { phase: 2 });
    beam('B4', [6000, 0], [6000, 9000], { profile: 'W12x26', material: 'S355' });
    beam('B5', [0, 3000], [6000, 3000], { profile: 'HSS4x4x1/4' });
    add('R1', { type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 0], end: [6000, 0, 4000] });
    const plate = (k, x, y) => add(k, { type: 'plate', profile: 'PL10x100', start: [x, y, 4250], end: [x + 200, y, 4250] });
    plate('P1', 3000, 0); plate('P2', 6000, 4000);
    tx.setAttach([id.P1], id.B1); tx.setAttach([id.P2], id.B4);
    const conn = (k, o) => { id[k] = tx.addConnection(o); };
    conn('E1', { type: 'endplate', beam: id.B1, end: 'start', column: id.C1 }); conn('E2', { type: 'endplate', beam: id.B1, end: 'end', column: id.C2 });
    conn('E3', { type: 'endplate', beam: id.B3, end: 'start', column: id.C3 });
    conn('T1', { type: 'sheartab', beam: id.B4, end: 'start', support: id.C2 });
    conn('F1', { type: 'baseplate', column: id.C1 }); conn('F2', { type: 'baseplate', column: id.C2 }); conn('F4', { type: 'baseplate', column: id.C4 });
    id.foot = tx.addFooting({ x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 600 });
  });
  const name = new Map(Object.entries(id).map(([k, v]) => [v, k]));
  const kind = (k) => (k === 'foot' ? 'footing' : m.member(id[k]) ? 'member' : 'conn');
  return { m, id, names: (list) => list.map((x) => name.get(x.id)), refs: (...ks) => ks.map((k) => ({ kind: kind(k), id: id[k] })) };
}
const F = frame(), S = F.m.state, marks = markParts(build(S));
const sim = (ks, hidden) => { const g = similarRefs(S, F.refs(...ks), hidden); return g && [...F.names(g.members), ...F.names(g.connections)]; };
const like = (what, ks, hidden) => { const g = sameRefs(S, F.refs(...ks), what, marks, hidden); return g && F.names(g.members); };
const COLS = ['C1', 'C2', 'C3', 'C4'], ALL = [...COLS, 'B1', 'B2', 'B3', 'B4', 'B5', 'R1', 'P1', 'P2'];

await part('similar', async () => {
  ok(S.members.length === 12 && S.connections.length === 7, `the frame is built: ${S.members.length} members, ${S.connections.length} connections`);
  same(sim(['C1']), COLS, 'a column takes the four of its profile');
  same(sim(['B1']), ['B1', 'B2', 'B3'], 'a beam: its profile, at any length and however it is written');
  same(sim(['B4']), ['B4'], 'the only one of its kind stays selected alone');
  same(sim(['R1']), ['R1'], 'a brace does not take the beam of the same tube');
  same(sim(['B5']), ['B5'], 'nor the beam the brace');
  same(sim(['P1']), ['P1', 'P2'], 'plates by their size');
  same(sim(['E1']), ['E1', 'E2', 'E3'], 'an end plate takes every end plate and no member');
  same(sim(['F2']), ['F1', 'F2', 'F4'], 'a base plate the base plates');
  same(sim(['C1', 'B4', 'T1']), [...COLS, 'B4', 'T1'], 'several selected: what is like any of them');
  same(sim(['C1', 'foot']), COLS, 'a footing in the selection adds nothing');
  ok(sim([]) === null && sim(['foot']) === null, 'nothing to go by: null');
  ok(similarRefs(S, [{ kind: 'member', id: 'gone' }]) === null, 'a member no longer there is nothing to go by');
  ok(similarRefs(S, [{ kind: 'conn', id: F.id.C1 }]) === null, 'a reference counts only for its own kind');
});

await part('material, phase, assembly', async () => {
  const mat = S.members.find((x) => x.id === F.id.C1).material;
  same(like('material', ['B4']), S.members.filter((x) => x.material === 'S355').map((x) => F.names([x])[0]), 'S355 alone');
  same(like('material', ['B4']), ['B4'], 'which is one beam');
  same(like('phase', ['C4']), ['C4', 'B3'], 'phase 2: a column and a beam');
  same(like('phase', ['C1']), ALL.filter((k) => !['C4', 'B3'].includes(k)), 'phase 1: the other ten');
  same(like('phase', ['C1', 'B3']), ALL, 'one of each: both phases');
  ok(sameRefs(S, F.refs('B4', 'C1', 'C2'), 'material', marks).by.join() === mat + ',S355', 'each value told once, in the order of the members');
  ok(sameRefs(S, F.refs('C4'), 'phase', marks).by.join() === '2', 'the phase told by its number');
  // assemblies: a base plate and nothing else on the two outer columns; B1 carries a plate and two end plates, so it is alone with its plate
  same(like('mark', ['B1']), ['B1', 'P1'], 'an assembly with what is welded to it');
  same(like('mark', ['P1']), ['B1', 'P1'], 'and the same from the welded plate');
  same(like('mark', ['P2']), ['B4', 'P2'], 'the other plate goes with its own beam');
  same(like('mark', ['C3']), ['C3'], 'the column without a base plate is an assembly of its own');
  ok(sameRefs(S, F.refs('P1'), 'mark', marks).by.join() === marks.asmMark.get(F.id.B1), 'told by the assembly mark');
  for (const w of ['material', 'phase', 'mark']) ok(like(w, []) === null && like(w, ['E1']) === null && like(w, ['foot']) === null, w + ': a connection or a footing has none');
});

await part('one mark on several assemblies', async () => {
  const m = sampleModel(), s = m.state, mk = markParts(build(s)), cols = s.members.filter((x) => x.type === 'column');
  const byHand = new Map(); for (const c of cols) { const k = mk.asmMark.get(c.id); byHand.set(k, [...(byHand.get(k) || []), c.id]); }
  ok(byHand.size < cols.length, 'the sample repeats a column mark');
  for (const [k, ids] of byHand) same(sameRefs(s, [{ kind: 'member', id: ids[0] }], 'mark', mk).members.map((x) => x.id), ids, 'every column of ' + k);
});

await part('a member that could not be built', async () => {
  const m = new Md.Model(Md.starterState('Short')), id = {};   // columns 310 deep, 300 apart: nothing is left of the beam between them
  m.change('short', (tx) => {
    for (const x of [0, 300, 6300]) id[x] = tx.addMember({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 4000] });
    const beam = (a, b) => { const i = tx.addMember({ type: 'beam', profile: 'W16x26', start: [a, 0, 4000], end: [b, 0, 4000] }); tx.addConnection({ type: 'endplate', beam: i, end: 'start', column: id[a] }); tx.addConnection({ type: 'endplate', beam: i, end: 'end', column: id[b] }); return i; };
    id.short = beam(0, 300); id.long = beam(300, 6300);
  });
  const mk = markParts(build(m.state)), ref = [{ kind: 'member', id: id.short }], ids = (g) => g.members.map((x) => x.id);
  ok(!mk.partMark.get(id.short) && mk.partMark.get(id.long), 'the short beam is not built, the long one is');
  ok(sameRefs(m.state, ref, 'mark', mk) === null, 'it has no assembly mark to go by');
  same(ids(sameRefs(m.state, [...ref, { kind: 'member', id: id.long }], 'mark', mk)), [id.long], 'and is not taken by another mark');
  same(ids(similarRefs(m.state, ref)), [id.short, id.long], 'Select similar still works on it');
});

await part('hidden phases', async () => {
  const h = new Set([2]);
  same(sim(['C1'], h), ['C1', 'C2', 'C3'], 'a column in the hidden phase is left out');
  same(sim(['E1'], h), ['E1', 'E2'], 'a connection goes by the phase of its beam');
  same(sim(['F1'], h), ['F1', 'F2'], 'or of its column');
  same(sim(['C4'], new Set([1, 2])), [], 'every phase hidden: found nothing, which is not the same as nothing to go by');
  ok(!like('material', ['C1'], h).some((k) => k === 'C4' || k === 'B3'), 'material: only what is shown');
  same(like('phase', ['C4'], h), ['C4', 'B3'], 'a phase is taken whole, shown or not');
});

await part('the model is only read', async () => {
  for (const m of [frame().m, sampleModel()]) {
    const out = () => {
      const b = build(m.state), k = markParts(b), nc = b.parts.filter((p) => !ncRefusal(p)).map((p) => writeNc1(p, { mark: k.partMark.get(p.id), count: 1 }));
      const got = { file: m.state, part: [...k.partMark], asm: [...k.asmMark], nc, ifc: writeIfc(m.state, b, k, bendingSchedule(m.state.footings), { now: new Date(0) }), sheets: drawingSet(m.state, b, k, { date: '2026-01-01' }).sheets };
      ok(nc.length > 0 && got.sheets.length > 0 && got.ifc.length > 1000, 'there is something to compare');
      return JSON.stringify(got);
    };
    const v = m.version, undo = m.undoStack.length, before = out(), mk = markParts(build(m.state));
    const refs = [...m.state.members.map((x) => ({ kind: 'member', id: x.id })), ...m.state.connections.map((x) => ({ kind: 'conn', id: x.id }))];
    similarRefs(m.state, refs, new Set([2])); for (const w of ['material', 'phase', 'mark']) sameRefs(m.state, refs, w, mk, new Set([2]));
    ok(out() === before, 'the file, marks, NC, IFC and drawings are what they were');
    ok(m.version === v && m.undoStack.length === undo, 'and there is no undo step');
  }
});

await part('the buttons and their words', async () => {
  const { COMMANDS, STYLES } = await load('input-detailcraft.js'), ui = read('ui.inc'), app = read('detailcraft.js');
  for (const w of ['similar', 'material', 'phase', 'mark']) {
    const c = COMMANDS.find((x) => x.id === 'edit.select-' + w);
    ok(c && c.group === 'edit', w + ': a command');
    ok(ui.includes(`data-act="select-${w}"`) && app.includes(`case 'select-${w}':`), w + ': a button in the More menu, with something behind it');
    for (const s of ['drafting', 'steel']) ok(JSON.stringify(STYLES[s].tabs).includes(`"edit.select-${w}"`), `${w}: in the ${s} layout`);
  }
  const keys = ['similar', 'material', 'phase', 'mark'].flatMap((w) => [`page.edit.select-${w}`, `input.cmd.edit.select-${w}`, `app.bar.select-${w}`])
    .concat('app.bar.select-similar.why', 'app.bar.select-same.why', 'app.sel.similar.none', 'app.sel.similar.done', 'app.sel.same.none', 'app.sel.same.done', 'app.sel.like.hidden', 'app.sel.like.unmarked');
  for (const l of ['en', 'es-MX', 'es-ES']) { const d = JSON.parse(read(`lang/${l}.json`)), miss = keys.filter((k) => !d[k]); ok(!miss.length, `${l}: ${miss.join(', ')}`); }
});

await part('select by properties', async () => {
  const { filterMembers, combine } = await load('select-filter.js');
  const beam = (a, b, o = {}) => ({ type: 'beam', profile: 'W16x26', start: a, end: b, ...o });
  const m = new Md.Model(Md.starterState('Filter')), id = {};
  m.change('make', (tx) => {
    const add = (k, o) => { id[k] = tx.addMember(o); };
    add('B1', beam([0, 0, 0], [3000, 0, 0])); add('B2', beam([0, 1000, 0], [6000, 1000, 0], { profile: 'W12x26' })); add('B3', beam([0, 2000, 0], [6000, 2000, 0], { material: 'S355', phase: 2 }));
    add('C1', { type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); add('P1', { type: 'plate', profile: 'PL10x100', start: [1000, 0, 200], end: [1200, 0, 200] });
    tx.addConnection({ type: 'baseplate', column: id.C1 }); tx.setAttach([id.P1], id.B1); tx.setLocked([id.B1], true);
  });
  const B = build(m.state), marks = markParts(B), name = new Map(Object.entries(id).map(([k, v]) => [v, k]));
  const f = (crit, o = {}) => filterMembers(m.state, crit, { built: B, marks, ...o })?.map((x) => name.get(x.id)).join();
  ok(f({}) === undefined && filterMembers(m.state, { profile: ' , ' }) === null, 'nothing asked: null');
  ok(f({ types: ['beam'] }) === 'B1,B2,B3', 'by type');
  ok(f({ profile: 'w12*' }) === 'B2,C1' && f({ profile: 'W16x26, PL*' }) === 'B1,B3,P1' && f({ profile: 'W1' }) === '', 'by profile: * and commas');
  ok(f({ types: ['beam'], profile: 'W12*' }) === 'B2' && f({ types: ['column'], profile: 'W16*', match: 'any' }) === 'B1,B3,C1', 'all of them, or any');
  ok(f({ material: 's355' }) === 'B3' && f({ phases: [2] }) === 'B3', 'by material and phase');
  ok(f({ min: 3000, max: 5999 }) === 'B1,C1' && f({ max: 200 }) === 'P1', 'by length, ends counted');
  ok(f({ locked: true }) === 'B1,P1' && f({ connected: true }) === 'C1' && f({ connected: false, types: ['beam'] }) === 'B1,B2,B3', 'locked with its assembly; with and without connections');
  ok(f({ mark: marks.partMark.get(id.B2) }) === 'B2' && f({ mark: marks.asmMark.get(id.B1) + ',nothing' }).includes('P1'), 'by part mark, and by assembly mark');
  ok(f({ types: ['beam'] }, { hidden: new Set([2]) }) === 'B1,B2' && f({ phases: [2] }, { hidden: new Set([2]) }) === 'B3', 'a hidden phase is left out unless it is asked for');
  ok(f({ profile: '*'.repeat(200) + 'q' }) === '' && f({ profile: '*1*x*6' }) === 'B1,B2,B3' && f({ profile: 'W16x26*26' }) === '', 'many *s are no trouble, and two words do not share a letter');
  const cur = [{ kind: 'member', id: id.B1 }, { kind: 'footing', id: 'f1' }], got = [m.member(id.B1), m.member(id.B2)], ids = (l) => l.map((r) => name.get(r.id) || r.id).join();
  ok(ids(combine(cur, got, 'replace')) === 'B1,B2' && ids(combine(cur, got, 'add')) === 'B1,f1,B2' && ids(combine(cur, got, 'remove')) === 'f1' && ids(combine(cur, got, 'keep')) === 'B1', 'replace, add, remove, keep');
  const used = new Set([...read('select-filter-ui.js').matchAll(/tr\('(filter\.[a-z.-]+[a-z])'/g)].map((x) => x[1]));
  for (const k of ['replace', 'add', 'remove', 'keep']) used.add('filter.mode.' + k);
  const miss = [...used, 'page.edit.select-filter', 'app.bar.select-filter', 'app.bar.select-filter.why', 'input.cmd.edit.select-filter'].filter((k) => !strings[k]);
  ok(used.size > 20 && !miss.length, 'its words: ' + miss.join(', '));
  ok(read('ui.inc').includes('data-act="select-filter"') && read('input-detailcraft.js').includes("M('data-edit-menu', 'select-filter')") && read('detailcraft.js').includes("case 'select-filter'"), 'the menu entry, the command and what it does');
});

console.log(`\ntest-detailcraft-select: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
