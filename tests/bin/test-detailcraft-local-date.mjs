#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-local-date.mjs — today's date on drawings, issues, reports and exported files is the date where the person is, not the UTC date.
 * The zone and the clock are set here, so the result does not depend on where or when it runs. Each writer is run through the panel that calls it,
 * on a page made of stand-ins. No browser, light.
 *   node bin/test-detailcraft-local-date.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

// ---- the clock: new Date() and Date.now() say `at`; a date made from something is what it is
const RealDate = Date;
let at = 0;
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(at); } static now() { return at; } };
const setClock = (zone, iso) => { process.env.TZ = zone; at = RealDate.parse(iso); };

// ---- the page: a node keeps its listeners, what is put in it, and one node for each selector asked of it
const written = [];
const canvas = new Proxy({ fillText: (s) => written.push(s) }, { get: (o, k) => o[k] || (() => {}), set: () => true });
const node = () => {
  const n = { on: {}, kids: [], inner: {}, dataset: {}, style: {}, value: '0', textContent: '', lastChild: {}, selectedOptions: [], isConnected: true, classList: { toggle() {}, add() {}, remove() {} },
    addEventListener: (type, f) => { n.on[type] = f; }, append: (...k) => n.kids.push(...k), prepend: (...k) => n.kids.unshift(...k), replaceChildren: (...k) => { n.kids = k; }, setAttribute() {}, removeAttribute() {},
    querySelector: (s) => (n.inner[s] ||= node()), querySelectorAll: () => [], showModal() {}, close() {}, focus() {}, getBoundingClientRect: () => ({ width: 840, height: 594 }), getContext: () => canvas };
  return n;
};
const find = (n, f) => (!n || typeof n !== 'object' ? null : f(n) ? n : (n.kids || []).reduce((got, k) => got || find(k, f), null));
globalThis.document = { createElement: node, createTextNode: String, activeElement: null, getElementById: () => node() };
globalThis.window = { devicePixelRatio: 1 };
globalThis.requestAnimationFrame = (f) => f();

const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { t } = I18n;
const { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js'), { bendingSchedule } = await load('rebar.js'), { kissFile } = await load('kiss.js');
const { mountDrawings } = await load('drawings-ui.js'), { mountExports } = await load('export-ui.js'), { framePanel } = await load('frame/frame-panel.js'), An = await load('analysis.js');
const { mountFraming } = await load('framing-ui.js'), { cleanPanelSpec, WALL_DEFAULTS } = await load('framing.js'), { mountRc } = await load('rc-ui.js'), Rc = await load('rc-detail.js');
const { mountDetailIssues } = await load('issues-detail.js'), { changelogTable } = await load('issuelog/history.js'), { mountSupply } = await load('supply-ui.js'), { emptyState, Model } = await load('model.js');
const { readDwg } = await import(pathToFileURL(path.join(ROOT, 'lib/dwg/read.js')).href);

const nothing = () => {};
/** The texts of a PDF of this app, its pages unpacked. */
async function pdfText(data) {
  const b = Buffer.from(data instanceof Blob ? await data.arrayBuffer() : data), out = [];
  for (let i = b.indexOf('stream\n'); i >= 0; i = b.indexOf('stream\n', i + 7)) {
    const part = b.subarray(i + 7, b.indexOf('endstream', i + 7));
    let s; try { s = zlib.inflateSync(part, { finishFlush: zlib.constants.Z_SYNC_FLUSH }); } catch { s = part; }
    out.push(s.toString('latin1'));
  }
  return out.join('\n');
}
/** The days in a text. */
const days = (s) => [...new Set(String(s).match(/\d{4}-\d{2}-\d{2}/g) || [])].join();
const sheetDays = (s) => days(s.items.filter((i) => i.k === 'text').map((i) => i.s).join('\n'));

/** Everything that writes today's date, run once at the present clock: { what: the days it wrote }. */
async function writeAll() {
  const got = {}, saved = {};
  const m = new Model(sampleModel().state);
  const read = () => { const b = build(m.state), k = markParts(b, {}); k.footingMark = markFootings(m.state.footings, {}); return { b, k }; };
  const { b, k } = read(), schedule = bendingSchedule(m.state.footings);
  const download = (name, data) => { saved[name] = data; };
  const ctx = { ui: new Proxy({}, { get: (o, key) => (o[key] ||= node()) }), print: nothing, fillPaper: nothing, setSetting: nothing, edit: (label, fn) => { m.change(label, fn); return true; }, selectedPart: () => null, safeName: () => 'x', download, restoreFocus: nothing, mm: String,
    model: m, built: b, marks: k, schedule, rcb: { items: [], loose: [], hand: [] }, settings: { paper: 'A3', block: 'corner', cadLayers: 'dc', nest: {}, kiss: 'metric' } };

  // the Drawings window, and an issue of one of its sheets
  const ui = mountDrawings(ctx);
  ui.openDrawings();
  got['title block'] = [...new Set(ctx.dwgSet.sheets.map(sheetDays))].join(' / ');
  const id = ctx.dwgSet.sheets[0].id;
  await ctx.ui.issueOne.on.click();
  got['issue of a sheet'] = days(JSON.stringify(m.state.issues.filter((x) => x.sheet === id)));
  got['revision table'] = sheetDays(ctx.dwgSet.sheets[0]);
  ctx.ui.dwgFormat.value = 'dwg-AC1015';
  await ctx.ui.dwgOne.on.click();
  const head = readDwg(new Uint8Array(await Object.entries(saved).find(([n]) => n.endsWith('.dwg'))[1].arrayBuffer())).header;
  const dwgDay = (v) => new RealDate(Math.round((v - 2440588) * 86400) * 1000).toISOString().slice(0, 19);   // a day number and the part of the day
  got['DWG created'] = days(dwgDay(head.TDCREATE)); got['DWG saved'] = days(dwgDay(head.TDUPDATE)); got.dwgTime = dwgDay(head.TDCREATE);

  // the Shop drawing window, and an issue of one of its sheets
  written.length = 0;
  ui.openShop();
  got['part drawing'] = days(written.join('\n'));
  const before = m.state.issues.length;
  await ctx.ui.shop.querySelector('[data-shop-issue-one]').on.click();
  got['issue of a part drawing'] = days(JSON.stringify(m.state.issues.slice(before)));

  // the report by phase, KISS and IFC
  const out = mountExports(ctx);
  await out.exportReportPdf();
  got['report by phase'] = days(await pdfText(saved['x ' + t('rep.file') + '.pdf']));
  got.KISS = kissFile(m.state, b, k, {}).text.match(/^H,.*?(\d\d)\/(\d\d)\/(\d\d),/m).slice(1).map((x, i, a) => (i ? a[i - 1] : '20' + a[2])).join('-');
  for (const v of ['IFC4', 'IFC4X3_ADD2']) {
    await out.exportIfc({ ifcSchema: v });
    const h = saved['x.ifc'].slice(0, 1500), name = /FILE_NAME\('((?:[^']|'')*)','([^']*)'/.exec(h);
    got[v + ' header'] = days(name[2]); got['time ' + v] = name[2]; got['name ' + v] = name[1];
    ok(h.includes(v === 'IFC4' ? "('IFC4')" : 'IFC4X3'), 'the file is ' + v);
  }

  // the analysis report
  const bar = (o) => ({ rotation: 0, material: 'A992', name: o.id, ...o });
  const st = { name: 'frame', connections: [], profiles: [], plates: [], members: [bar({ id: 'c1', type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }), bar({ id: 'c2', type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000] }), bar({ id: 'b1', type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] })] };
  const an = An.cleanAnalysis({ ...An.ANALYSIS_DEFAULTS(), bases: 'fixed' });
  const el = (tag, attrs, ...kids) => ({ tag, attrs: attrs || {}, kids: kids.flat().filter((x) => x), append(...more) { this.kids.push(...more); } });
  const p = framePanel({ el, t, cls: {}, version: () => 1, analysis: () => an, setAnalysis: nothing, analyse: () => An.analyse(st, an), selection: () => [], member: (q) => st.members.find((x) => x.id === q) || null, memberLength: () => 0,
    select: nothing, print: nothing, download, fileName: () => 'x', show: nothing, hide: nothing, sections: () => [], rerender: nothing });
  p.run();
  find(el('div', {}, ...p.panel()), (n) => n.attrs?.['data-fa-pdf'] !== undefined).attrs.onclick();
  got['analysis report'] = days(await pdfText(saved['x-analysis.pdf']));

  // framing panels
  const fm = { state: { ...emptyState('wall'), framing: { panels: [{ ...cleanPanelSpec({ ...WALL_DEFAULTS, kind: 'wall' }), id: 'p1' }] } } };
  const fr = el('div', {}, ...mountFraming({ getModel: () => fm, edit: nothing, print: nothing, download, safeName: () => 'x', rerender: nothing, setProblems: nothing }).panel());
  const pdf = find(fr, (n) => n.dataset?.frmPdf !== undefined);
  await pdf.on.click();
  for (let i = 0; i < 100 && !saved['x ' + t('frm.file') + '.pdf']; i++) await new Promise((r) => setTimeout(r, 10));
  got['framing panels'] = days(await pdfText(saved['x ' + t('frm.file') + '.pdf']));

  // drawings of concrete elements
  const rs = { ...emptyState('rc'), rc: Rc.cleanRc({ elements: [{ id: 'e1', kind: 'column', x: 0, y: 0, z0: 0, z1: 3600 }] }) }, rb = Rc.rcBuild(rs);
  const rcui = mountRc({ getModel: () => ({ version: 1, state: rs }), rb: () => rb, schedule: () => rb.schedule, paper: () => 'A3', barLabel: (x) => x, shapeCode: (x) => x, scheduleDims: (s, d) => d });
  got['concrete drawing'] = days(rcui.sheets().map(sheetDays).join());

  // the date a new issue record starts with, and the day a supplier's file was read
  const box = node();
  got['issue record'] = mountDetailIssues({ root: { querySelector: (s) => (s === '[data-issues]' ? box : null) }, t, model: () => m, download: nothing }).host.today();
  const sm = { version: 1, state: {} };
  const sup = mountSupply({ getModel: () => sm, edit: (label, fn) => { fn({ s: sm.state }); sm.version++; }, print: nothing, rerender: nothing, nest: () => null, built: () => null });
  const pick = find(el('div', {}, ...sup.panel()), (n) => n.dataset?.supplyFile !== undefined);
  pick.files = [{ size: 60, name: 'stock.csv', text: async () => 'Section,In stock\nW16x26,4\n' }];
  pick.on.change();
  for (let i = 0; i < 100 && !sm.state.supply; i++) await new Promise((r) => setTimeout(r, 10));
  got['supplier file read'] = days(sm.state.supply?.sources[0].at);
  return got;
}

const WHERE = [
  ['America/Los_Angeles', '2026-12-31T00:23:07Z', '2026-12-30', '2026-12-30T16:23:07', 'an afternoon in Los Angeles, when it is the next day in UTC'],
  ['Asia/Tokyo', '2026-12-30T22:10:00Z', '2026-12-31', '2026-12-31T07:10:00', 'a morning in Tokyo, when it is the day before in UTC'],
  ['America/New_York', '2027-01-01T01:05:09Z', '2026-12-31', '2026-12-31T20:05:09', 'New Year\'s Eve in New York, when it is the next year in UTC'],
  ['UTC', '2026-03-05T12:00:00Z', '2026-03-05', '2026-03-05T12:00:00', 'noon in UTC'],
];
for (const [zone, iso, day, time, what] of WHERE) {
  setClock(zone, iso);
  const { dwgTime, 'time IFC4': ifc4, 'time IFC4X3_ADD2': ifc43, 'name IFC4': n4, 'name IFC4X3_ADD2': n43, ...got } = await writeAll();
  for (const [k, v] of Object.entries(got)) ok(v === day, `${what}: ${k}`, `${v || 'no date'}, not ${day}`);
  ok(Object.keys(got).length === 16, 'every writer was run', Object.keys(got).join(', '));
  ok([dwgTime, ifc4, ifc43].every((x) => x === time), `${what}: the time in the DWG and IFC files`, [dwgTime, ifc4, ifc43].join(' | ') + `, not ${time}`);
  ok(n4 && n4 === n43, 'the file name in the IFC header stays', n4 + ' | ' + n43);
}

// ---- a sheet that was issued keeps the date it was issued with, also one from before
{
  setClock('America/Los_Angeles', '2026-12-31T00:23:07Z');
  const m = new Model(sampleModel().state), b = build(m.state), k = markParts(b, {});
  k.footingMark = markFootings(m.state.footings, {});
  const ctx = { ui: new Proxy({}, { get: (o, key) => (o[key] ||= node()) }), print: nothing, fillPaper: nothing, setSetting: nothing, edit: (label, fn) => { m.change(label, fn); return true; }, selectedPart: () => null, safeName: () => 'x', download: nothing, restoreFocus: nothing, mm: String,
    model: m, built: b, marks: k, settings: { paper: 'A3', block: 'corner', cadLayers: 'dc' } };
  const ui = mountDrawings(ctx), first = ui.makeDrawings().sheets[0];
  m.change('issue', (tx) => tx.addIssues([{ sheet: first.id, number: first.number, rev: 'A', date: '2026-12-31', note: 'Issued for approval', hash: '0A0B0C0D' }]));
  ui.openDrawings();
  await ctx.ui.issueOne.on.click();
  ok(m.state.issues.map((x) => x.rev + ' ' + x.date).join() === 'A 2026-12-31,B 2026-12-30', 'a stored issue keeps its date, the new one has today\'s', JSON.stringify(m.state.issues.map((x) => [x.rev, x.date])));
  const table = ctx.dwgSet.sheets[0].items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(table.includes('2026-12-31') && table.includes('2026-12-30'), 'both are in the revision table');
  // the Issues tab lists them as they were issued: someone further west can issue B on an earlier day than A
  const host = mountDetailIssues({ root: { querySelector: (s) => (s === '[data-issues]' ? node() : null) }, t, model: () => m, download: nothing }).host;
  const T = changelogTable(host.get());
  ok(T.log.issues.map((i) => i.code + ' ' + i.date).join() === 'A 2026-12-31,B 2026-12-30', 'the Issues tab: the first issue comes first', JSON.stringify(T.log.issues.map((i) => [i.code, i.date])));
  ok(T.rows.length === 1 && T.rows[0].at(-1) === 'B' && T.log.issues.map((i) => [i.first, i.revised].join('+')).join() === '1+0,0+1', 'the Issues tab: B is the current revision, and a revision of A', JSON.stringify(T.rows));
}

// ---- no file of the app takes today from the UTC clock
{
  const files = ['.', 'frame', 'rc'].flatMap((d) => fs.readdirSync(path.join(APP, d)).filter((f) => f.endsWith('.js')).map((f) => path.join(d, f)));
  const bad = files.filter((f) => /new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/.test(fs.readFileSync(path.join(APP, f), 'utf8')));
  ok(files.length > 100 && !bad.length, 'no app file takes the day from new Date().toISOString()', bad.join(', '));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
