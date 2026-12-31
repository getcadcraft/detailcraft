#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-plate-size.mjs — a connection's plate is a profile PL<thickness>x<width>, up to 500 by 5000 mm (profiles.js). A size
 * that is no plate is refused where it is typed, and a model that holds one (a file saved before) still builds: only that connection is left out.
 *   node bin/test-detailcraft-plate-size.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const T = await load('i18n.js');
T.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { mitrePreview } = await load('mitre-preview.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
/** What the call said when it refused, or null when it went through. */
const refusal = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
/** build(), or what it threw (a build must not throw, whatever the model holds). */
const built = (state, opts) => { try { return build(state, opts); } catch (e) { return { threw: e.message, parts: [], bolts: [], welds: [], problems: [], byId: new Map() }; } };

const col = (tx, x, y, h = 8000, rotation = 0) => tx.addMember({ type: 'column', profile: 'W14x90', start: [x, y, 0], end: [x, y, h], rotation });
const beam = (tx, start, end, profile = 'W16x31') => tx.addMember({ type: 'beam', profile, start, end });
const onColumn = (type) => (tx) => { const c = col(tx, 0, 0), b = beam(tx, [0, 0, 4000], [6000, 0, 4000]); return { type, beam: b, end: 'start', column: c }; };
const brace = (profile) => (tx) => { const c = col(tx, 0, 0, 4000), r = tx.addMember({ type: 'brace', profile, start: [0, 0, 0], end: [3000, 0, 3000] }); return { type: 'gusset', brace: r, end: 'start', support: c }; };
/** One connection of each kind that makes plates, with the settings that make its optional plates too. */
const SCENES = {
  endplate: [onColumn('endplate'), { cstSides: 2, haunchD: 200 }],
  sheartab: [onColumn('sheartab'), {}],
  clipangle: [onColumn('clipangle'), { seat: 1, seatStiff: 1 }],
  moment: [onColumn('moment'), {}],
  baseplate: [(tx) => ({ type: 'baseplate', column: col(tx, 0, 0) }), { stiffeners: 4, lugD: 100, washers: 1 }],
  splice: [(tx) => ({ type: 'splice', a: beam(tx, [0, 0, 3000], [3000, 0, 3000]), aEnd: 'end', b: beam(tx, [3000, 0, 3000], [6000, 0, 3000]) }), {}],
  mitre: [(tx) => ({ type: 'mitre', a: col(tx, 0, 0, 3000), aEnd: 'end', b: beam(tx, [0, 0, 3000], [3000, 0, 3000]), bEnd: 'start' }), { plates: 1, stiffs: 1 }],
  gusset: [brace('L4x4x3/8'), {}],
  tube: [brace('HSS4x4x1/4'), { tube: 1 }],
  purlin: [(tx) => ({ type: 'purlin', support: beam(tx, [0, 0, 3000], [0, 6000, 3000]), purlin: tx.addMember({ type: 'beam', profile: 'HSS4x4x1/4', start: [-1000, 3000, 3050.8], end: [1000, 3000, 3050.8], position: 'middle' }) }), {}],
};
const scene = (name) => {
  const [make, params] = SCENES[name], m = new Md.Model(Md.starterState('Plate'));
  let id;
  m.change('set', (tx) => { const c = make(tx); id = tx.addConnection({ ...c, params }); });
  return { m, id };
};

// ---- the steps of the report: a plate width of 0, then another column ----
{
  const m = new Md.Model(Md.starterState('Plate'));
  let c1, b, j;
  m.change('set', (tx) => { c1 = col(tx, 0, 0, 3000); b = beam(tx, [0, 0, 3000], [0, 5000, 3000]); j = tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c1 }); });
  const steps = m.undoStack.length;
  const said = refusal(() => m.change('Change plate width', (tx) => tx.updateConnection(j, { width: 0 })));
  ok(said === 'Plate width must be 1–5000 mm.', 'a plate width of 0 is refused', String(said));
  ok(m.state.connections[0].params.width === 180 && m.undoStack.length === steps, 'nothing changed, no undo step');
  let c2;
  m.change('column', (tx) => { c2 = col(tx, 0, 5000, 3000); });
  const after = built(m.state);
  ok(!after.threw && after.byId.has(c2) && after.byId.has(j + '.plate'), 'the column added later is built', after.threw || '');
}

// ---- every size that names a plate: its limits are taken, anything outside them is refused ----
/** key: [the largest, whether 0 says none or worked out] */
const SIZES = {
  endplate: { tp: [500], width: [5000], cstT: [500], cstWidth: [5000, true], haunchD: [5000, true], haunchTw: [500], haunchTf: [500], haunchBf: [5000, true] },
  sheartab: { tp: [500], width: [5000] },
  clipangle: { seatStT: [500] },
  moment: { tp: [500], width: [5000], fpT: [500], fpW: [5000] },
  baseplate: { tp: [500], width: [5000], stiffT: [500], stiffH: [5000], length: [5000], lugT: [500], lugW: [5000], lugD: [5000, true], washerT: [500, true], washerSize: [5000, true] },
  splice: { flangeT: [500], webT: [500], webH: [5000, true] },
  mitre: { tp: [500], mWidth: [5000, true], stiffT: [500] },
  gusset: { tp: [500] },
  tube: { tubeT: [500], tubeW: [5000, true] },
  purlin: { tp: [500], width: [5000] },
};
for (const [name, keys] of Object.entries(SIZES)) {
  const { m, id } = scene(name);
  const base = built(m.state);
  ok(!base.threw && base.parts.some((p) => p.conn === id), name + ': the scene makes its plates', base.threw || base.problems.map((p) => p.text).join(' | '));
  for (const [k, [max, zero]] of Object.entries(keys)) {
    const range = (zero ? '0 or 1' : '1') + '–' + max + ' mm.';
    for (const v of [...(zero ? [] : [0]), 0.001, -5, max + 1, 20000]) {
      const was = JSON.stringify(m.state.connections);
      const said = refusal(() => m.change('set', (tx) => tx.updateConnection(id, { [k]: v })));
      ok(said !== null && said.endsWith(' must be ' + range) && !said.includes('"') && !said.includes('(mm)'), `${name} ${k} = ${v} is refused with its range`, String(said));
      ok(JSON.stringify(m.state.connections) === was, `${name} ${k} = ${v} changes nothing`);
    }
    for (const v of [...(zero ? [0] : []), 1, max]) {
      const t = scene(name);
      const said = refusal(() => t.m.change('set', (tx) => tx.updateConnection(t.id, { [k]: v })));
      const b = built(t.m.state);
      ok(said === null && !b.threw, `${name} ${k} = ${v} is taken and builds`, said || b.threw);
    }
  }
}

// ---- a file that already holds a bad size builds without that connection, says so, and can be put right ----
for (const [name, k] of [['endplate', 'width'], ['endplate', 'tp'], ['baseplate', 'width'], ['baseplate', 'tp'], ['sheartab', 'width'], ['splice', 'flangeT'], ['purlin', 'tp']]) {
  const { m, id } = scene(name);
  const file = JSON.parse(m.toJSON());
  file.connections[0] = { ...file.connections[0], params: { ...file.connections[0].params, [k]: 0 } };
  const old = new Md.Model();
  old.load(JSON.stringify(file));
  ok(old.state.connections[0].params[k] === 0, `${name} ${k}: the file is opened as it was saved`);
  const cache = {}, b = built(old.state, { cache }), again = built(old.state, { cache });
  const mine = b.problems.filter((p) => p.ref === id);
  ok(!b.threw && !again.threw, `${name} ${k} = 0 in a file does not stop the build`, b.threw || again.threw);
  ok(mine.length === 1 && mine[0].hard && /^Not built: PL[\d.]+x[\d.]+ is not a plate size/.test(mine[0].text), `${name} ${k}: the connection says why`, mine.map((p) => p.text).join(' | '));
  ok(old.state.members.every((x) => b.byId.has(x.id)) && !b.parts.some((p) => p.conn === id) && !b.bolts.some((x) => x.conn === id) && !b.welds.some((w) => w.conn === id) && b.parts.every((p) => !p.holes.length),
    `${name} ${k}: the members are built, without that connection's plates, bolts, welds or holes`);
  old.change('set', (tx) => tx.updateConnection(id, { [k]: 20 }));
  const fixed = built(old.state, { cache });
  ok(fixed.parts.some((p) => p.conn === id) && !fixed.problems.some((p) => p.ref === id && /^Not built/.test(p.text)), `${name} ${k}: a size put right builds it again`);
}

// ---- other settings can make a plate too large: said on the connection, not a crash ----
{
  const { m, id } = scene('gusset');
  m.change('set', (tx) => tx.updateConnection(id, { braceEdge: 10000 }));
  const b = built(m.state), mine = b.problems.filter((p) => p.ref === id);
  ok(!b.threw && mine.length === 1 && mine[0].hard && mine[0].text.startsWith('Not built: '), 'a gusset too large for a plate is said', b.threw || mine.map((p) => p.text).join(' | '));
}

// ---- the Mitre dialog's boxes: the preview refuses a size that is no plate ----
{
  const { m, id } = scene('mitre');
  const c = m.state.connections[0], joint = { a: c.a, aEnd: c.aEnd, b: c.b, bEnd: c.bEnd };
  for (const params of [{ tp: 0 }, { tp: 501 }, { mWidth: 5001 }, { stiffs: 1, stiffT: 0 }]) {
    let pv = null;
    const threw = refusal(() => { pv = mitrePreview(m.state, joint, { ...c.params, ...params }, id); });
    ok(threw === null && pv?.ok === false && pv.problems.some((p) => p.hard && p.text.startsWith('Not built: ')), 'mitre preview ' + JSON.stringify(params), threw || '');
  }
}

// ---- the boxes for several selected plates: a size of 0 or less is refused with the field's name and the range ----
{
  const Tf = await load('transform.js');
  const m = new Md.Model(Md.starterState('Plate'));
  let ids;
  m.change('plates', (tx) => { ids = [0, 1000].map((y) => tx.addMember({ type: 'plate', profile: 'PL20x200', start: [0, y, 0], end: [500, y, 0] })); });
  const was = JSON.stringify(m.state);
  for (const [field, v, want] of [['plateW', 0, 'Plate width must be 1–5000 mm.'], ['plateT', 0, 'Plate thickness must be 1–500 mm.'], ['plateW', -3, 'Plate width must be 1–5000 mm.']]) {
    const said = refusal(() => m.change('many', (tx) => Tf.applyToMany(tx, m.state, ids, field, v)));
    ok(said === want && JSON.stringify(m.state) === was, `several plates, ${field} = ${v}`, String(said));
  }
}

// ---- a template that holds a size that is no plate: the panel says why, and does not report it as used ----
{
  class Node {
    constructor() { this.children = []; this.dataset = {}; this.on = {}; this.value = ''; }
    append(...c) { this.children.push(...c); }
    prepend(...c) { this.children.unshift(...c); }
    setAttribute() {}
    addEventListener(type, fn) { this.on[type] = fn; }
  }
  globalThis.document = { createElement: () => new Node() };
  const { mountConnTemplates } = await load('conn-templates-ui.js');
  const find = (n, key) => (n.dataset?.[key] !== undefined ? n : (n.children || []).map((c) => find(c, key)).find(Boolean));
  for (const [width, refused] of [[0, true], [150, false]]) {
    const { m, id } = scene('sheartab');
    m.change('template', (tx) => tx.addTemplate({ name: 'T', type: 'sheartab', params: { width } }));
    let status = '';
    const print = (s) => { status = s; };
    const input = (value) => Object.assign(new Node(), { value });
    const ui = mountConnTemplates({ ST: { model: m, marks: { partMark: new Map() } }, print, renderProps: () => {}, field: (label, node) => [node], label: (k) => k, r1: (v) => v,
      edit: (label, fn) => { try { const r = m.change(label, fn); return r === undefined ? true : r; } catch (e) { print(e.message); return null; } },
      textIn: (value) => input(value), selectIn: (options, value) => input(value) });
    find(ui.templateBlock([m.state.connections[0]]), 'tplApply').on.click();
    const now = m.state.connections.find((c) => c.id === id).params.width;
    if (refused) ok(status === 'Plate width must be 1–5000 mm.' && now === 115, 'a template with a plate width of 0: the reason stays on the status line', status + ' / ' + now);
    else ok(now === 150 && /T/.test(status) && !/must be/.test(status), 'a good template is still applied and reported', status + ' / ' + now);
  }
  delete globalThis.document;
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
