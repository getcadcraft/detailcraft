#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-holes-off.mjs — a hole that is not wholly on the steel, and a cope that leaves none, are listed in the Problems tab. Typed ones get no
 * shop drawing, NC file or DXF cutting file; assembly drawings leave them out and say so; the Add hole and Add cope boxes say so or add nothing. Those a
 * connection or a stair makes are listed, and the part is drawn and written as it is.
 * No browser: stand-ins for the two forms, the export button and the shop drawing window. Figures worked by hand: a W16x26 is 398.8 deep with a 139.7 flange; a W8x31 is 203.2 deep.
 *   node bin/test-detailcraft-holes-off.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Nc = await load('nc1.js'), { shopRefusal, shopSet, offSteelMarks } = await load('shop.js');
const { cutFiles } = await load('cutfile.js'), { markParts } = await load('marks.js'), { assemblyGeometry, drawingSet } = await load('drawings.js');
const { copeFault, unfitCopes, steelRefusal } = await load('on-steel.js').catch(() => ({ copeFault: () => null, unfitCopes: () => [], steelRefusal: () => null }));   // an app without the rule fails its checks, one by one
const { sampleModel } = await load('sample.js'), { readNum } = await load('numtext.js'), SS = await load('steelstair/steelstair.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const info = { order: 'o', mark: 'b1', count: 1, phase: '1' };
const OFF = /off the end of the part|not wholly on the steel/, COPE = /a cope does not fit/;

/** A model with one W16x26 4825 long, after fn(tx, id); { m, id, b, part, said: the member's problems }. */
function beam(fn = () => {}, profile = 'W16x26', length = 4825) {
  const m = new Md.Model(Md.starterState('T'));
  let id;
  m.change('a', (tx) => { id = tx.addMember({ type: 'beam', profile, start: [0, 0, 0], end: [length, 0, 0] }); fn(tx, id); });
  const b = build(m.state);
  return { m, id, b, part: b.byId.get(id), said: b.problems.filter((q) => q.ref === id).map((q) => q.text) };
}
const rows = (nc) => nc.split('\r\n').filter((l, i, all) => all.lastIndexOf('BO', i) > all.lastIndexOf('AK', i) && /^ {2}[vouh] /.test(l)).length;
function refused(r, what, pattern) {
  ok(r.said.some((s) => pattern.test(s)), `${what}: listed on the member (${JSON.stringify(r.said)})`);
  ok(!!Nc.ncRefusal(r.part), `${what}: no NC file`);
  ok(!!shopRefusal(r.part), `${what}: no shop drawing`);
}
function taken(r, what, holes) {
  ok(r.said.length === 0, `${what}: nothing listed (${JSON.stringify(r.said)})`);
  const no = Nc.ncRefusal(r.part);
  ok(no === null && shopRefusal(r.part) === null, `${what}: written and drawn (${no})`);
  if (no === null && holes !== undefined) ok(rows(Nc.writeNc1(r.part, info)) === holes, `${what}: ${holes} hole rows in the NC file`);
}
const hole = (face, x, y, d = 22, slot) => (tx, id) => tx.addHole(id, { face, x, y, d, ...(slot ? { slot } : {}) });
const cope = (end, side, length, depth) => (tx, id) => tx.addCut(id, { kind: 'cope', end, side, length, depth });
const all = (...fns) => (tx, id) => { for (const f of fns) f(tx, id); };

// ---- holes: all of the hole inside the face
for (const [what, fn] of [
  ['web hole 5 m above the beam', hole('web', 1000, 5000)], ['flange hole 430 mm off the side', hole('top', 1000, 500)],
  ['web hole half over the top edge', hole('web', 1000, 195)], ['bottom flange hole over its edge', hole('bottom', 1000, -65)],
  ['hole over the start', hole('web', 5, 0)], ['hole over the end', hole('top', 4820, 40)],
  ['slot running past the end', hole('web', 4800, 0, 22, { run: 40, a: 0 })], ['slot running off the flange', hole('top', 1000, 45, 22, { run: 40, a: 90 })],
  ['web hole where a cope takes the web away', all(cope('start', 'top', 100, 60), hole('web', 50, 170))],
  ['flange hole on the coped flange', all(cope('end', 'bottom', 100, 40), hole('bottom', 4780, 40))],
  ['web hole over the edge of a cope', all(cope('start', 'top', 100, 60), hole('web', 105, 150))],
]) refused(beam(fn), what, OFF);
for (const [what, fn, n] of [
  ['web hole just under the top edge', hole('web', 1000, 188), 1], ['flange hole just inside the edge', hole('top', 1000, 58), 1],
  ['hole just inside the start', hole('web', 11, 0), 1], ['hole just inside the end', hole('web', 4814, 0), 1],
  ['flange hole over the web', hole('top', 1000, 0), 1], ['slot along the part', hole('web', 1000, 0, 22, { run: 40, a: 0 }), 1],
  ['web hole under a cope', all(cope('start', 'top', 100, 60), hole('web', 50, 100)), 1],
  ['web hole beyond a cope', all(cope('start', 'top', 100, 60), hole('web', 112, 170)), 1],
  ['hole on the flange that is not coped', all(cope('start', 'top', 100, 60), hole('bottom', 50, 40)), 1],
]) taken(beam(fn), what, n);
taken(beam(hole('web', 500, 180)), 'web hole at y 180 on a W16x26', 1);
refused(beam(hole('web', 500, 180), 'W8x31'), 'the same hole on a W8x31', OFF);
{ // the section changes under a hole that was on it
  const r = beam(hole('web', 500, 180));
  r.m.change('b', (tx) => tx.updateMember(r.id, { profile: 'W8x31' }));
  const b = build(r.m.state);
  ok(!!Nc.ncRefusal(b.byId.get(r.id)) && b.problems.some((q) => q.ref === r.id && OFF.test(q.text)), 'a smaller section leaves the hole off: listed, no NC file');
}

// ---- copes: they leave steel behind
for (const [what, fn] of [
  ['cope deeper than the beam', cope('end', 'top', 100, 1000)], ['cope longer than the beam', cope('end', 'top', 99999, 40)],
  ['cope as deep as the beam', cope('start', 'bottom', 100, 399)], ['two copes that cut an end off', all(cope('start', 'top', 100, 250), cope('start', 'bottom', 100, 250))],
  ['two copes that run into each other', all(cope('start', 'top', 3000, 40), cope('end', 'top', 3000, 40))],
]) refused(beam(fn), what, COPE);
for (const [what, fn] of [
  ['an ordinary cope', cope('end', 'top', 100, 40)], ['two copes at one end that leave web', all(cope('start', 'top', 100, 150), cope('start', 'bottom', 100, 150))],
  ['copes from both ends that do not meet', all(cope('start', 'top', 2000, 40), cope('end', 'top', 2000, 40))],
]) taken(beam(fn), what);
{ // a cope that does not fit even alone is the only one named: the ordinary one across from it, or at the other end, still is one
  for (const [what, bad, good, side] of [
    ['too deep, with a cope across from it', cope('end', 'top', 100, 1000), cope('end', 'bottom', 100, 40), 'bottom'],
    ['too long, with a cope at the other end', cope('start', 'top', 99999, 40), cope('end', 'top', 100, 40), 'top'],
  ]) {
    const r = beam(all(bad, good));
    ok(unfitCopes(r.part).length === 1 && unfitCopes(r.part)[0] === r.part.cuts[0], `${what}: only the bad one does not fit (${unfitCopes(r.part).length})`);
    ok(copeFault(r.part, { kind: 'cope', end: 'end', side, length: 100, depth: 40 }) === null, `${what}: an ordinary cope can still be added`);
  }
}

// ---- a rectangular tube cut at an angle: a web hole goes through both walls, and one of them is shorter
{
  const skew = (tx, id) => tx.addCut(id, { kind: 'skew', end: 'end', web: 0, flange: 30 });
  const near = beam(all(skew, hole('web', 1955, 0)), 'HSS8x4x1/4', 2000), far = beam(all(skew, hole('web', 1900, 0)), 'HSS8x4x1/4', 2000);
  ok(near.said.some((s) => OFF.test(s)) && !!shopRefusal(near.part), 'a tube web hole past the cut on one wall: listed, no shop drawing ' + JSON.stringify(near.said));
  ok(far.said.length === 0 && shopRefusal(far.part) === null, 'a tube web hole short of the cut on both walls: drawn ' + JSON.stringify(far.said));
}

// ---- plates, the DXF cutting file, the shop set
function plate(holes, extra = {}) {
  const m = new Md.Model(Md.starterState('P'));
  let id;
  m.change('a', (tx) => { id = tx.addMember({ type: 'plate', profile: 'PL10x300', start: [0, 0, 0], end: [500, 0, 0], ...extra }); for (const [x, y] of holes) tx.addHole(id, { face: 'plate', x, y, d: 22 }); });
  const b = build(m.state), k = markParts(b);
  return { part: b.byId.get(id), dxf: cutFiles(b, k).length, b, k, said: b.problems.filter((q) => q.ref === id).map((q) => q.text) };
}
{
  const good = plate([[100, 0], [400, 139]]);
  ok(good.said.length === 0 && good.dxf === 1 && Nc.ncRefusal(good.part) === null, 'plate holes on the plate: cut and written');
  const off = plate([[100, 0], [400, 145]]);
  ok(off.said.some((s) => OFF.test(s)) && off.dxf === 0 && !!Nc.ncRefusal(off.part) && !!shopRefusal(off.part), 'a hole over the plate edge: listed; no DXF, NC file or drawing');
  const set = shopSet(off.b, off.k, {});
  ok(set.sheets.length === 0 && set.refused.length === 1 && offSteelMarks(off.b, off.k).join() === set.refused.join(), 'the shop set names the mark it has no sheet for');
  // an L-shaped plate with a square cutout
  const outline = { pts: [[0, -150], [500, -150], [500, 0], [250, 0], [250, 150], [0, 150]], inner: [[[40, -110], [160, -110], [160, -40], [40, -40]]] };
  const inL = plate([[100, 100], [400, -100], [200, 20]], { outline });
  ok(inL.part.outline && inL.said.length === 0 && inL.dxf === 1, `holes on a shaped plate: cut (${JSON.stringify(inL.said)})`);
  for (const [what, at] of [['in the notch of a shaped plate', [400, 80]], ['in its cutout', [100, -75]], ['over the edge of its cutout', [170, -75]]]) {
    const r = plate([at], { outline });
    ok(r.said.some((s) => OFF.test(s)) && r.dxf === 0 && !!Nc.ncRefusal(r.part), `a hole ${what}: listed, no DXF or NC file`);
  }
}

// ---- the Cutting files button and the Shop drawing window say which marks they leave out (export-ui.js, drawings-ui.js)
{
  const { mountExports } = await load('export-ui.js'), { mountDrawings } = await load('drawings-ui.js');
  const node = () => ({ value: '0', textContent: '', lastChild: {}, selectedOptions: [], classList: { toggle() {} }, addEventListener() {}, replaceChildren() {}, append() {}, setAttribute() {}, querySelector: () => node(), querySelectorAll: () => [], showModal() {}, close() {}, focus() {} });
  const saved = [globalThis.document, globalThis.window];
  globalThis.document = { createElement: node, activeElement: null };
  globalThis.window = {};
  const bad = plate([[400, 145]]), said = [], files = [];
  const exports = mountExports({ built: bad.b, marks: bad.k, settings: { nest: {} }, print: (s) => said.push(s), safeName: () => 'x', download: (name) => files.push(name), nestResult: () => null });
  exports.exportCutDxf();
  ok(files.length === 0 && said.at(-1).includes('not wholly on the steel') && said.at(-1).includes(bad.k.parts[0].mark), 'no cutting file, and it says which mark and why: ' + said.at(-1));
  const windows = mountDrawings({ ui: new Proxy({}, { get: (o, key) => (o[key] ||= node()) }), print: (s) => said.push(s), selectedPart: () => null, safeName: () => 'x', model: { state: { name: 'P', issues: [], dimEdits: [] } }, built: bad.b, marks: bad.k, settings: { paper: 'A3' } });
  said.length = 0;
  try { windows.openShop(); } catch (e) { said.push('drew a sheet instead: ' + e.message); }   // with a sheet to show, these stand-ins are too few
  ok(/No shop drawing for .*not on the steel/.test(said.join(' ')), 'the Shop drawing window says why there is none: ' + said.join(' '));
  [globalThis.document, globalThis.window] = saved;
}

// ---- assembly drawings leave out what is not on the steel, and say so
{
  const r = beam(all(hole('web', 1000, 0), hole('web', 2000, 5000), cope('end', 'top', 100, 1000), cope('start', 'top', 100, 40)));
  const k = markParts(r.b), G = assemblyGeometry(r.b, k, r.id);
  ok(G.holes.length === 1 && G.main.cuts.length === 1, `one hole and one cope drawn (${G.holes.length}, ${G.main.cuts.length})`);
  const sheet = drawingSet(r.m.state, r.b, k).sheets.find((s) => s.kind === 'assembly');
  ok(sheet.items.some((i) => i.k === 'text' && /left out of this drawing/.test(i.s)), 'the sheet says something is left out');
  ok(r.part.holes.length === 2 && r.part.cuts.length === 2, 'the model keeps both holes and both copes');
}

// ---- a stair whose stringer is too shallow for the tread holes: listed, and drawn as it is
{
  const sheetOf = (stringer) => {
    const m = new Md.Model(Md.starterState('S'));
    m.change('s', (tx) => tx.addStair({ ...SS.defaults(), stringer, fix: 'bolt' }));
    const b = build(m.state), k = markParts(b), sheet = drawingSet(m.state, b, k).sheets.find((s) => s.kind === 'stair');
    return { b, noted: sheet.items.some((i) => i.k === 'text' && /left out of this drawing/.test(i.s)), circles: sheet.items.filter((i) => i.k === 'circle').length };
  };
  const deep = sheetOf('C10x15.3'), shallow = sheetOf('PL10x150');
  ok(!deep.noted && deep.b.parts.every((p) => shopRefusal(p) === null), 'a stair on a deep stringer: nothing left out');
  ok(!shallow.noted && shallow.circles === deep.circles && shallow.b.parts.every((p) => shopRefusal(p) === null), `a shallow stringer: every hole drawn (${shallow.circles} of ${deep.circles})`);
  ok(shallow.b.problems.some((q) => /made by its connection or stair is not wholly on the steel/.test(q.text)), 'and the holes off the bar are listed');
}

// ---- connections: the sample is clean; the square cut of a sloped beam runs over its tab's bolt holes: listed, and still drawn and written
{
  const s = sampleModel(), b = build(s.state);
  ok(!b.problems.some((q) => OFF.test(q.text) || COPE.test(q.text)) && b.parts.every((p) => shopRefusal(p) === null), 'the sample frame: nothing refused');
  const m = new Md.Model(Md.starterState('S'));
  let id;
  m.change('a', (tx) => {
    const c = [0, 6000].map((y, i) => tx.addMember({ type: 'column', profile: 'W12x65', start: [0, y, 0], end: [0, y, 8000], rotation: i ? 30 : 0 }));
    id = tx.addMember({ type: 'beam', profile: 'C12x20.7', start: [0, 0, 4000], end: [0, 6000, 4300] });
    tx.addConnection({ type: 'sheartab', beam: id, end: 'start', column: c[0] }); tx.addConnection({ type: 'sheartab', beam: id, end: 'end', column: c[1] });
  });
  const part = build(m.state).byId.get(id);
  ok(part.holes.some((h) => h.x + h.d / 2 > part.length + 0.5) && Nc.ncRefusal(part) === null && shopRefusal(part) === null, 'a sloped channel with bolt holes over its cut end: drawn and written');
  // a W24x55 between two columns at a slope, shear tabs at both ends (their usual sizes unless given)
  const sloped = (deg, more = {}, fn = () => {}) => {
    const m = new Md.Model(Md.starterState('S')), run = 6000;
    let id;
    m.change('a', (tx) => {
      const c = [0, run].map((x) => tx.addMember({ type: 'column', profile: 'W12x65', start: [x, 0, 0], end: [x, 0, 9000], rotation: 0 }));
      id = tx.addMember({ type: 'beam', profile: 'W24x55', start: [0, 0, 4000], end: [run, 0, 4000 + run * Math.tan(deg * Math.PI / 180)] });
      for (const [i, end] of ['start', 'end'].entries()) { const j = tx.addConnection({ type: 'sheartab', beam: id, end, column: c[i] }); if (Object.keys(more).length) tx.updateConnection(j, more); }
      fn(tx, id);
    });
    const b = build(m.state), k = markParts(b), p = b.byId.get(id);
    return { m, b, k, id, p, said: b.problems.filter((q) => q.ref === id).map((q) => q.text), over: p.holes.filter((h) => h.x - h.d / 2 < -0.5 || h.x + h.d / 2 > p.length + 0.5).length };
  };
  const level = sloped(0);
  ok(level.over === 0 && level.said.length === 0 && level.p.holes.length === 6, 'a level beam: six holes on the steel, nothing listed ' + JSON.stringify(level.said));
  for (const deg of [5, 10]) {
    const r = sloped(deg), set = shopSet(r.b, r.k, {}), mark = r.k.partMark.get(r.id);
    ok(r.over > 0 && r.said.some((s) => OFF.test(s)) && !r.said.some((s) => /gets no shop drawing/.test(s)), `${deg} degrees: ${r.over} holes over the cut end, listed: ${r.said[0]}`);
    ok(shopRefusal(r.p) === null && set.sheets.some((s) => s.mark === mark) && !set.refused.includes(mark) && !offSteelMarks(r.b, r.k).includes(mark), `${deg} degrees: the beam keeps its shop drawing`);
    ok(Nc.ncRefusal(r.p) === null && rows(Nc.writeNc1(r.p, info)) === 6, `${deg} degrees: and its NC file, with all six holes`);
    const G = assemblyGeometry(r.b, r.k, r.id);
    ok(G.left.length === 0 && G.holes.filter((h) => !h.sub).length >= 6, `${deg} degrees: the assembly drawing leaves nothing out (${G.holes.length})`);
    const typed = sloped(deg, {}, (tx, id) => tx.addHole(id, { face: 'web', x: 3000, y: 5000, d: 22 }));
    ok(!!shopRefusal(typed.p) && !!Nc.ncRefusal(typed.p) && typed.said.some((s) => /gets no shop drawing/.test(s)), `${deg} degrees: a hole typed off the same beam still stops both`);
    const D = Math.ceil(300 * Math.tan(deg * Math.PI / 180)) * 2 + 30, far = sloped(deg, { eh: 65 + D, width: 115 + D });   // the help's way out: the bolt line and the plate reach out by the same amount
    ok(far.over === 0 && !far.said.some((s) => OFF.test(s)), `${deg} degrees, bolt line and plate ${D} mm further out: the holes are on the steel (${JSON.stringify(far.said)})`);
  }
  // a cope a connection cut, too deep for the section: listed, not refused; the same cope typed is refused
  const w = beam().part, deepCope = { kind: 'cope', end: 'end', side: 'top', length: 100, depth: 1000 };
  ok(unfitCopes({ ...w, cuts: [{ ...deepCope, conn: true }] }).length === 1 && steelRefusal({ ...w, cuts: [{ ...deepCope, conn: true }] }) === null && !!steelRefusal({ ...w, cuts: [deepCope] }), 'a cope: refused when typed, not when a connection cuts it');
}

// ---- the Add hole and Add cope boxes (member-props-ui.js), on a page made of stand-ins; numIn marks a box it refused, as detailcraft.js does
{
  class Node extends EventTarget {
    constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.style = {}; this.className = ''; this.disabled = false; this.text = ''; this._value = null; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    removeAttribute(k) { delete this.attrs[k]; }
    get value() { return this._value ?? this.attrs.value ?? ''; }
    set value(v) { this._value = String(v); }
    get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
    append(...list) { for (const c of list) this.children.push(c instanceof Node ? c : Object.assign(new Node('#text'), { text: String(c) })); }
    unshift() {}
    matches(sel) { const a = /^\[([\w-]+)\]$/.exec(sel); return a ? a[1] in this.attrs : sel.split(',').some((s) => s.trim().toUpperCase() === this.tagName); }
    querySelectorAll(sel) { return this.children.flatMap((c) => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }
  globalThis.document = { createElement: (t) => new Node(t) };
  const { mountMemberProps } = await load('member-props-ui.js'), { el } = await load('ui-util.js');
  ok(fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8').includes("i.setAttribute('aria-invalid', 'true')"), 'the app\'s number box marks what it refused');
  const r = beam(), said = [];
  const print = (s) => said.push(s), ST = { model: r.m, built: r.b, marks: markParts(r.b) };
  const numIn = (value, onSet) => {
    const i = el('input', { type: 'text', value: String(value) });
    i.addEventListener('change', () => { const n = readNum(i.value); if (i.value.trim() === '' || !n.ok) { i.setAttribute('aria-invalid', 'true'); print('bad number'); return; } i.removeAttribute('aria-invalid'); onSet(n.value); });
    return i;
  };
  const selectIn = (options, value, onSet) => { const s = el('select', {}); s.value = value; s.pick = (v) => { s.value = v; onSet(v); }; return s; };
  const ui = mountMemberProps({
    ST, print, edit: (label, fn) => { try { const x = r.m.change(label, fn); ST.built = build(r.m.state); return x === undefined ? true : x; } catch (e) { print(e.message); return null; } },
    field: (label, input) => [el('label', {}, label), input], numIn, selectIn, textIn: () => el('input', {}), phaseField: () => [], profileOptions: () => [], materialOptions: () => [], positionOptions: [], ROW_START: 'row', xfBlock: () => [],
    plateUi: { assemblyProps: () => [], outlineProps: () => [] }, r1: (v) => Math.round(v * 10) / 10, kg: (v) => String(v), renderProps() {},
  });
  const member = () => r.m.state.members[0];
  /** Fill the form whose button reads `button`, by its labels, and submit it: returns the last thing said. */
  const submit = (button, values) => {
    const forms = [], walk = (n) => { if (n.tagName === 'FORM') forms.push(n); n.children.forEach(walk); };
    ui.memberProps(member()).forEach(walk);
    const form = forms.find((f) => f.textContent.includes(button)), kids = form.children;
    for (const [label, v] of Object.entries(values)) {
      const box = kids[kids.findIndex((c) => c.tagName === 'LABEL' && c.textContent === label) + 1];
      if (box.pick) box.pick(v); else box.value = v;
    }
    said.length = 0;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    return said.at(-1) || '';
  };
  const holeAdd = (v) => submit('Add hole', v), copeAdd = (v) => submit('Add cope', v), X = 'x along (mm)', Y = 'y across (mm)', D = 'Diameter (mm)', LEN = 'Length (mm)', DEEP = 'Depth (mm)';
  let s = holeAdd({ [X]: '1000', [Y]: '0' });
  ok(/^Hole added\. x is from/.test(s) && member().holes.length === 1, 'a hole on the web is added: ' + s);
  s = holeAdd({ [X]: '1500', [Y]: '5000' });
  ok(/not wholly on the steel/.test(s) && member().holes.length === 2, 'a hole off the web says so: ' + s);
  s = holeAdd({ [X]: '2000', [D]: 'abc' });
  ok(said.join() === 'bad number' && member().holes.length === 2, 'a diameter that is no number adds no hole: ' + said.join(' / '));
  s = holeAdd({ [X]: '2000', [D]: '250' });
  ok(/at most 200 mm/.test(s) && member().holes.length === 2, 'a diameter of 250 says the limit: ' + s);
  s = copeAdd({ [LEN]: '100', [DEEP]: '1000' });
  ok(/shallower than 398\.8 mm/.test(s) && member().cuts.length === 0, 'a cope deeper than the beam is not added: ' + s);
  s = copeAdd({ [LEN]: '99999', [DEEP]: '40' });
  ok(/shorter than 4825 mm/.test(s) && member().cuts.length === 0, 'a cope longer than the beam is not added: ' + s);
  s = copeAdd({ [LEN]: '100', [DEEP]: '' });
  ok(member().cuts.length === 0, 'an empty depth adds no cope: ' + s);
  s = copeAdd({ [LEN]: '100', [DEEP]: '40' });
  ok(s === 'Cope added.' && member().cuts.length === 1, 'an ordinary cope is added, and says so: ' + s);
  s = copeAdd({ 'Side': 'bottom', [LEN]: '100', [DEEP]: '370' });
  ok(/shallower than 358\.8 mm/.test(s) && member().cuts.length === 1, 'a second cope counts what the one across from it takes: ' + s);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
