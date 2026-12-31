#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-counts.mjs — a box that counts things (bolt rows, bars, legs, plates) takes a whole number. A fraction is refused where it is
 * typed or sent, with words, and nothing changes: it is never turned into another number. DOM-free (a small stand-in page where a box is typed
 * into), invented models only.
 *   node bin/test-detailcraft-counts.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

/** Just enough of a page for el(), for typing into a box and for a press on a button. */
class Node extends EventTarget {
  constructor(tag) { super(); this.tagName = String(tag).toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.style = {}; this.text = ''; this.value = ''; this.classList = { add() {}, remove() {}, toggle() {} }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (['value', 'type', 'id'].includes(k)) this[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...list) { for (const c of list) if (c instanceof Node) this.children.push(c); else this.text += String(c); }
  appendChild(c) { this.append(c); return c; }
  replaceChildren(...list) { this.children = []; this.text = ''; this.append(...list); }
  click() { this.dispatchEvent(new Event('click')); }
  focus() {} showModal() {} close() {} remove() {}
  all(test, out = []) { for (const c of this.children) { if (test(c)) out.push(c); c.all(test, out); } return out; }
  querySelectorAll(sel) {
    let m;
    if ((m = /^\[data-mitre-param="(\w+)"\]$/.exec(sel))) return this.all((n) => n.dataset.mitreParam === m[1]);
    if ((m = /^#([\w-]+)$/.exec(sel))) return this.all((n) => n.id === m[1]);
    if (sel === 'input[type="text"]') return this.all((n) => n.tagName === 'INPUT' && n.type === 'text');
    return [];
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
const page = new Node('body');
globalThis.document = Object.assign(new EventTarget(), { createElement: (tag) => new Node(tag), createElementNS: (ns, tag) => new Node(tag), createTextNode: (s) => { const n = new Node('#text'); n.text = s; return n; }, body: page, activeElement: null, getElementById: (id) => page.all((n) => n.id === id)[0] || null });

const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { el } = await load('ui-util.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 3).join(' ')); } };
/** A model change that must be refused: the reason said, nothing changed, no undo step. */
const refused = (m, fn, what) => {
  const before = JSON.stringify(m.state), steps = m.undoStack.length;
  let why = null;
  try { m.change('try', fn); } catch (e) { why = e.message; }
  ok(why !== null && /whole number/.test(why), what + ' is refused', why);
  ok(JSON.stringify(m.state) === before && m.undoStack.length === steps, what + ': nothing changed');
};
/** An app for a panel: its edits go into the model, its words are kept. */
const host = (m) => { const said = []; return { said, getModel: () => m, edit: (label, fn) => { try { let out; m.change(label, (tx) => { out = fn(tx); }); return out ?? true; } catch (e) { said.push(e.message); return null; } }, print: (s) => said.push(s), rerender() {}, setProblems() {}, safeName: () => 'x', download() {} }; };
const type = (input, text) => { input.value = text; input.dispatchEvent(new Event('change')); };
const under = (nodes) => { const root = new Node('div'); root.append(...nodes.filter(Boolean)); return root; };
const byData = (root, key, value) => root.all((n) => n.dataset[key] === value)[0];

await part('connections: the counts of every kind of joint', async () => {
  const C = await load('connections.js');
  const m = new Md.Model(Md.starterState('Example')), id = {};
  m.change('make', (tx) => {
    id.c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 5000] });
    id.b = tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 0, 3000], end: [4000, 0, 3000] });
    id.d = tx.addMember({ type: 'beam', profile: 'W16x31', start: [4000, 0, 3000], end: [8000, 0, 3000] });
    id.r = tx.addMember({ type: 'brace', profile: 'HSS6x6x1/4', start: [0, 0, 500], end: [4000, 0, 3000] });
  });
  const make = {
    endplate: { beam: id.b, end: 'start', column: id.c }, sheartab: { beam: id.b, end: 'end', column: id.c }, clipangle: { beam: id.d, end: 'start', column: id.c },
    moment: { beam: id.d, end: 'end', column: id.c }, splice: { a: id.b, aEnd: 'end', b: id.d }, gusset: { brace: id.r, end: 'start', support: id.c },
    purlin: { purlin: id.d, support: id.b }, mitre: { a: id.b, aEnd: 'end', b: id.d, bEnd: 'start' },
  };
  const counts = ['rows', 'fpRows', 'flangeRows', 'webRows', 'webCols', 'cols', 'bolts', 'tubeCols'];
  let tried = 0;
  for (const [kind, spec] of Object.entries(make)) {
    let jid = null;
    m.change('join', (tx) => { jid = tx.addConnection({ type: kind, ...spec }); });
    for (const k of counts.filter((q) => q in (C.DEFAULTS_OF[kind] || {}))) {
      tried++;
      refused(m, (tx) => tx.updateConnection(jid, { [k]: 2.5 }), `${kind} ${k} 2.5`);
      refused(m, (tx) => tx.updateConnection(jid, { [k]: 0 }), `${kind} ${k} 0`);
      refused(m, (tx) => tx.updateConnection(jid, { [k]: -1 }), `${kind} ${k} -1`);
      m.change('whole', (tx) => tx.updateConnection(jid, { [k]: 3 }));
      ok(m.state.connections.find((c) => c.id === jid).params[k] === 3 || C.DEFAULTS_OF[kind][k] === 3, `${kind} ${k} 3 is taken`);
    }
  }
  ok(tried >= 10, 'the counts were found', tried);

  // an end plate with four rows, 2.5 typed: it stays at eight bolts (it was built with six)
  const s = new Md.Model(Md.starterState('Example'));
  let jid = null;
  s.change('make', (tx) => {
    const c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 5000] }), b = tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 0, 3000], end: [4000, 0, 3000] });
    jid = tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c });
  });
  const bolts = () => build(s.state).bolts.filter((q) => q.conn === jid || q.ref === jid).reduce((n, q) => n + (q.count || 1), 0) || build(s.state).bolts.length;
  const had = bolts();
  refused(s, (tx) => tx.updateConnection(jid, { rows: 2.5 }), 'Bolt rows 2.5 on the end plate');
  ok(had === 8 && bolts() === had, 'the end plate keeps its eight bolts', [had, bolts()]);

  // a file saved with a fraction still opens and builds as before, other settings can still be changed, and it can be set right
  const old = JSON.parse(JSON.stringify(s.state));
  old.connections[0].params.rows = 2.5;
  const r = new Md.Model(old);
  ok(r.state.connections[0].params.rows === 2.5 && build(r.state).bolts.length > 0, 'an old value is read as it was saved');
  r.change('pitch', (tx) => tx.updateConnection(jid, { pitch: 90 }));
  r.change('same', (tx) => tx.updateConnection(jid, { rows: 2.5, pitch: 80 }));   // a template or an assistant sending the value it already holds
  ok(r.state.connections[0].params.pitch === 80, 'the rest of the joint can be changed');
  r.change('right', (tx) => tx.updateConnection(jid, { rows: 3 }));
  ok(r.state.connections[0].params.rows === 3, 'and the count set right');
});

await part('footings: starter bars', async () => {
  const m = new Md.Model(Md.starterState('Example'));
  let id = null;
  m.change('make', (tx) => { id = tx.addFooting({ x: 0, y: 0, top: 0, starters: { on: true, nx: 2, ny: 2 } }); });
  refused(m, (tx) => tx.updateFooting(id, { starters: { nx: 2.5 } }), 'Bars along L 2.5');
  refused(m, (tx) => tx.updateFooting(id, { starters: { ny: 1.4 } }), 'Bars along B 1.4');
  refused(m, (tx) => tx.addFooting({ x: 5000, y: 0, top: 0, starters: { on: true, nx: 2.5 } }), 'a new footing with 2.5 starter bars');
  m.change('whole', (tx) => tx.updateFooting(id, { starters: { nx: 3 } }));
  ok(m.state.footings[0].starters.nx === 3, 'a whole number is taken');

  // the footing's panel: the property grid's row, and the form a build without the grid keeps
  const { mountFootingStair } = await load('footing-stair-ui.js');
  const said = [], asked = {};
  const ctx = { opts: {}, print: (s) => said.push(s), edit() {}, deleteSelection() {}, phaseField: () => [], renderProps() {}, field: (label, i) => [i], textIn: () => el('input'), selectIn: () => el('select'), materialOptions: () => [],
    addByGridForm: () => el('div'), xfBlock: () => [], check: () => el('input'), deepAssign() {}, download() {}, mm: String, r1: String, settings: { barNames: 'us' },
    numIn: (v, onSet, o = {}) => { asked[v + ':' + (o.step || '')] = o; return el('input'); } };
  const { footingForm } = mountFootingStair(ctx);
  const f = { ...m.state.footings[0], starters: { ...m.state.footings[0].starters, nx: 7, ny: 9 } };
  let grid = null;
  globalThis.window = globalThis;
  globalThis.ccPropGrid = { create: (h, o) => { grid = o; } };
  footingForm(f, () => {}, true);
  for (const key of ['starters.nx', 'starters.ny']) {
    const row = grid.rows.find((q) => q.id === key), r = row.parse('2.5');
    ok(!r.ok, key + ': the grid does not take 2.5', r);
    said.length = 0; if (!r.ok) grid.onInvalid(key, r, '2.5');
    ok(said.length === 1 && said[0].includes('2.5') && /whole number/.test(said[0]), key + ': and says why', said);
    ok(row.parse('3').ok && row.parse('3').value === 3 && row.parse('2*3').value === 6, key + ': whole numbers and sums are taken');
  }
  ok(grid.rows.find((q) => q.id === 'starters.sx').parse('150.5').ok, 'a length still takes a fraction of a millimeter');
  delete globalThis.ccPropGrid;
  footingForm(f, () => {}, false);
  ok(asked['7:1']?.count === true && asked['9:1']?.count === true, 'without the grid the two boxes are counts too', asked);
});

await part('a pile group made from a grid: piles along x and y', async () => {
  const { mountFoundation } = await load('foundation-ui.js');
  const m = new Md.Model(Md.starterState('Example'));
  m.change('make', (tx) => { tx.addFooting({ x: 0, y: 0, top: 0, starters: { on: false } }); });
  const app = { ...host(m), label: (id) => id, analysisResult: () => null };
  const panel = under(mountFoundation(app).panel());
  const labelled = (word) => { const l = panel.all((n) => n.tagName === 'LABEL' && n.text === word)[0]; return panel.all((n) => n.id === l.attrs.for)[0]; };
  const nx = labelled(t('fnd.pile.nx')), add = panel.all((n) => 'fndPileAdd' in n.dataset)[0];
  const groups = () => m.state.foundation?.piles || [];
  type(nx, '2.5');
  ok(app.said.some((s) => /whole number/.test(s)) && nx.attrs['aria-invalid'] === 'true', 'Piles along x 2.5 is refused', app.said);
  add.click();
  ok(groups().length === 0, 'and no group is made from it (it was made with three)', groups().map((g) => g.piles.length));
  type(nx, '3'); add.click();
  ok(groups().length === 1 && groups()[0].piles.length === 6, 'three by two makes six piles', groups().map((g) => g.piles.length));
});

await part('concrete elements: bars in a beam and a column', async () => {
  const m = new Md.Model(Md.starterState('Example'));
  let beam = null, col = null;
  m.change('make', (tx) => { beam = tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000], w: 300, h: 600 }); col = tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: 400, d: 400 }); });
  for (const [what, id, patch] of [['Top bars 2.5', beam, { top: { n: 2.5 } }], ['Bottom bars 3.4', beam, { bot: { n: 3.4 } }], ['Side bars 1.5', beam, { skin: { n: 1.5 } }],
    ['bars at a spacing 3.5', beam, { top: { rule: { k: 'nAt', n: 3.5 }, s: 100 } }], ['stirrup rule, number 6.5', beam, { stir: { rule: { k: 'fixed', n: 6.5 } } }],
    ['end zone rule, number 4.5', beam, { stir: { ends: { rule: { k: 'fixed', n: 4.5 } } } }], ['column bars along b 3.5', col, { long: { nw: 3.5 } }], ['column bars along d 2.5', col, { long: { nd: 2.5 } }]]) refused(m, (tx) => tx.updateRc(id, patch), what);
  m.change('whole', (tx) => tx.updateRc(beam, { top: { n: 4 }, skin: { n: 0 } }));
  ok(m.state.rc.elements[0].top.n === 4, 'a whole number is taken');
});

await part('dapped ends, corbels and framing panels', async () => {
  const D = await load('dapped.js'), { mountDapped } = await load('dapped-ui.js'), K = await load('corbel.js'), { mountCorbel } = await load('corbel-ui.js');
  const Fr = await load('framing.js'), { mountFraming } = await load('framing-ui.js');
  const m = new Md.Model(Md.starterState('Example'));
  m.change('make', (tx) => {
    tx.s.dappedEnds = [D.cleanDapped({ ...D.dappedDefaults('si'), id: 'de1', name: 'Dap' })];
    tx.s.corbels = [K.cleanCorbel({ ...K.CORBEL_DEFAULTS, id: 'cb1', name: 'Corbel' })];
    tx.s.framing = { panels: [Fr.cleanPanelSpec({ ...Fr.WALL_DEFAULTS, id: 'p1', openings: [] })] };
  });
  const tryBox = (app, box, text, read, what) => {
    const before = read(), steps = m.undoStack.length;
    app.said.length = 0; type(box(), text);
    ok(read() === before && m.undoStack.length === steps, what + ' ' + text + ': nothing changed', [before, read()]);
    ok(app.said.some((s) => /whole number/.test(s)) && box().attrs['aria-invalid'] === 'true', what + ' ' + text + ': the box says why', app.said);
  };
  const dap = host(m), dp = under(mountDapped(dap).panel());
  for (const k of ['nibN', 'hanN', 'hanLegs', 'thN', 'tvN']) tryBox(dap, () => byData(dp, 'dappedIn', k), '2.5', () => m.state.dappedEnds[0][k], 'dapped end ' + k);
  const cor = host(m), cp = under(mountCorbel(cor).panel());
  for (const k of ['mainN', 'tieN']) tryBox(cor, () => byData(cp, 'corbelIn', k), '2.5', () => m.state.corbels[0][k], 'corbel ' + k);
  const fra = host(m), fp = under(mountFraming(fra).panel());
  const labelled = (word) => { const l = fp.all((n) => n.tagName === 'LABEL' && n.text === word)[0]; return fp.all((n) => n.id === l.attrs.for)[0]; };
  for (const [key, word] of [['topPlates', t('frm.f.top-plates')], ['headerPlies', t('frm.f.header-plies')]]) tryBox(fra, () => labelled(word), '2.5', () => m.state.framing.panels[0][key], word);
  type(labelled(t('frm.f.top-plates')), '3');
  ok(m.state.framing.panels[0].topPlates === 3, 'a whole number of top plates is taken');
});

await part('the miter dialog', async () => {
  const { mountMitre } = await load('mitre-ui.js'), { readNum } = await load('numtext.js');
  const m = new Md.Model(Md.starterState('Example'));
  let a = null, b = null;
  m.change('make', (tx) => { a = tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 0, 3000], end: [3000, 0, 3000] }); b = tx.addMember({ type: 'beam', profile: 'W16x31', start: [3000, 0, 3000], end: [6000, 0, 4500] }); });
  const app = host(m), root = new Node('div');
  const numIn = (v, onSet, o = {}) => { const i = el('input', { type: 'text', value: String(v), id: o.id }); i.addEventListener('change', () => { const r = readNum(i.value); if (r.ok) onSet(r.value); }); return i; };
  const ctx = { print: app.print, refresh() {}, edit: app.edit, numIn, textIn: (v) => el('input', { type: 'text', value: String(v) }), restoreFocus() {}, root, r1: String, model: m, marks: { partMark: new Map() } };
  mountMitre(ctx).openMitre({ joints: [{ a, aEnd: 'end', b, bEnd: 'start' }] });
  const rows = root.querySelector('[data-mitre-param="rows"]'), add = root.all((n) => 'mitreApply' in n.dataset)[0];
  app.said.length = 0; type(rows, '2.5');
  ok(add.disabled === true && app.said.some((s) => /whole number/.test(s)), 'Bolt rows 2.5 is refused and Add waits', [add.disabled, app.said]);
  add.click();
  ok(!m.state.connections.length, 'nothing is added');
  app.said.length = 0; type(rows, '-1');
  ok(add.disabled === true && app.said.some((s) => /whole number/.test(s)), 'and so is -1', [add.disabled, app.said]);
  type(rows, '3');
  ok(add.disabled === false, 'a whole number is taken', app.said);
});

await part('bars placed by hand: the number of a set and where it splits', async () => {
  const { mountBarUi } = await load('bar-ui.js'), Rd = await load('rc-detail.js');
  const m = new Md.Model(Md.starterState('Example'));
  let id = null;
  m.change('make', (tx) => { id = tx.addPlaced({ bar: 'H12', shape: 'S', dims: { A: 1000 }, frame: { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0] }, set: { path: [[0, 0, 0], [0, 0, 2000]], rule: { kind: 'fixed', n: 6 }, startOff: 0, endOff: 0, side: 1 } }); });
  const app = host(m), asked = {};
  const ST = { model: m, rcb: Rd.rcBuild(m.state), settings: { barNames: 'metric' } };
  const ui = mountBarUi({ ST, opts: { shape: {} }, print: app.print, edit: app.edit, renderProps() {}, setSelection() {}, deleteSelection() {}, setTool() {}, xfBlock: () => [], field: (label, i) => [i],
    numIn: (v, onSet, o = {}) => { asked[o.id] = o; return el('input', { type: 'text', value: String(v), id: o.id }); }, selectIn: () => el('select'), textIn: () => el('input'), plateUi: { planes: () => [], plane: () => ({ key: 'z:0' }) } });
  const card = under(ui.props(m.state.rc.placed[0]));
  ok(asked['dc-hand-n']?.count === true, 'Number of bars of a set is a count box', asked['dc-hand-n']);
  const bar = card.all((n) => n.id === 'dc-hp-splitbar')[0], go = card.all((n) => 'handSplit' in n.dataset)[0];
  bar.value = '2.5'; app.said.length = 0; go.click();
  ok(m.state.rc.placed.length === 1 && app.said.length === 1, 'a set is not split at bar 2.5', [m.state.rc.placed.length, app.said]);
  bar.value = '3'; go.click();
  ok(m.state.rc.placed.length === 2, 'it is split at bar 3', app.said);
});

await part('the analysis tab: concrete sections and the two dynamics boxes', async () => {
  const { concretePanel } = await load('frame/frame-concrete-panel.js'), { dynamicsPanel } = await load('frame/frame-dynamics-panel.js');
  const said = [];
  const a = { cases: [], combos: [], concrete: { forms: { R: { b: 300, h: 500, cover: 50, top: { n: 2, d: 20 }, bottom: { n: 3, d: 20 }, side: { n: 0, d: 12 }, cage: null, tie: { legs: 2, d: 10, s: 150 }, role: 'auto' }, C: { b: 400, h: 400, cover: 50, cage: { ny: 3, nz: 3, d: 25 }, tie: { legs: 2, d: 10, s: 150 }, role: 'auto' } } },
    dyn: { th: { damping: { kind: 'rayleigh', xi: 0.05, modes: [1, 3] } }, push: { steps: 60 } } };
  const box = () => el('div');
  const ui = { el, t, C: {}, host: { concrete: true, sections: () => ['R', 'C'].map((name) => ({ name, A: 150000, Iy: 3.125e9, Iz: 1.125e9 })), print: (s) => said.push(s), problems() {}, fem: { dyn: new Proxy({}, { get: () => () => ({ ok: false, rows: [], error: {} }) }) } },
    sel: () => el('select'), btn: box, link: box, head: box, field: (label, i) => el('div', {}, i), note: box, table: box, td: box, current: () => a, change: (label, fn) => fn(a), rerender() {}, result: () => null, stale: () => true, run() {}, version: () => 1 };
  const concrete = under(concretePanel(ui).blocks());
  const of = (root, attr) => root.all((n) => n.attrs[attr.split('=')[0]] === (attr.split('=')[1] ?? ''))[0];
  for (const [attr, read] of [['data-fa-rc=R:top-n', () => a.concrete.forms.R.top.n], ['data-fa-rc=R:side-n', () => a.concrete.forms.R.side.n], ['data-fa-rc=C:ny', () => a.concrete.forms.C.cage.ny], ['data-fa-rc=C:nz', () => a.concrete.forms.C.cage.nz], ['data-fa-rc=R:legs', () => a.concrete.forms.R.tie.legs]]) {
    const before = read(), input = of(concrete, attr);
    said.length = 0; type(input, '2.5');
    ok(read() === before && said.some((s) => /whole number/.test(s)), attr + ' 2.5 is refused', [before, read(), said]);
    type(input, '4');
    ok(read() === 4, attr + ' 4 is taken', read());
  }
  const dyn = under(dynamicsPanel(ui).blocks());
  for (const [attr, read] of [['data-fa-th-r1', () => a.dyn?.th?.damping?.modes?.[0]], ['data-fa-th-r2', () => a.dyn?.th?.damping?.modes?.[1]], ['data-fa-ps-steps', () => a.dyn?.push?.steps]]) {
    const before = read(), input = of(dyn, attr);
    said.length = 0; type(input, '12.5');
    ok(read() === before && said.some((s) => /whole number/.test(s)), attr + ' 12.5 is refused', [before, read(), said]);
  }
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
