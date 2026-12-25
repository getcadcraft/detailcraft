#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-lists.mjs — what is listed of the bars and mesh of concrete elements: sheets round an opening, the bending sheet of one element, bars read from
 * a file. Every expected figure is worked by hand in the comment beside it, or comes
 * from another part of the app that already had it right. DOM-free, invented models only.
 *   node bin/test-detailcraft-rc-lists.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const RD = await load('rc-detail.js'), M = await load('rc/mesh.js'), UI = await load('rc-ui.js');
const Md = await load('model.js'), Mk = await load('marks.js'), Ifc = await load('ifc.js'), { build } = await load('build.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
const run = (els, settings = {}, footings = [], loose = []) => RD.rcBuild({ rc: RD.cleanRc({ settings, elements: els.map((e, i) => ({ id: 'r' + i, ...e })), loose }), footings });

await part('mesh round an opening', () => {
  const at = (open, Bs = 2440) => run([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4840, B: Bs, t: 200, top: { on: false }, open, mesh: { bottom: { type: { ...M.SHEET_EXAMPLE }, ...M.MESH_EXAMPLE } } }]).mesh;
  const whole = at([]), r = at([{ x: 0, y: 0, w: 600, h: 600 }]);
  ok(r.totals.count === 1 && Math.abs(r.totals.areaBought / 1e6 - 4.8 * 2.4) < 1e-6, 'an opening inside a sheet takes one sheet, not four', r.totals); ok(r.totals.weight < whole.totals.weight, 'with the hole cut out of it');
  // one that takes a bite out of the sheet's end: the cross wire at the sheet's very end (no overhang) stops at the opening too
  const sheet = at([{ x: 1950, y: 700, w: 900, h: 900 }]).laids[0], piece = sheet.pieces[0];
  const wires = M.meshWires({ O: [0, 0, 0], eu: [1, 0, 0], ev: [0, 1, 0], en: [0, 0, 1] }, sheet, piece).filter((w) => w[3] === 'C'), endWire = Math.max(...wires.map((w) => w[0][0]));
  const end = wires.filter((w) => w[0][0] > endWire - 1).map((w) => [w[0][1], w[1][1]].map(Math.round));
  ok(piece.cuts?.length === 1 && endWire > 4800 && end.join(' | ') === '20,1450 | 2390,2420', 'a cut-out at the end of a sheet takes the end wire', end);   // 1220 + 700 ± (450 + 20)
  // 7 m wide: the opening runs right across the second row's sheet and into its neighbors
  const wide = at([{ x: 0, y: -100, w: 600, h: 2600 }], 7000).laids[0].pieces;
  ok(wide.length === 5 && wide.filter((x) => x.cuts).length === 2, 'one right across a sheet leaves two pieces of it', wide.map((x) => [x.length, x.width]));
});

await part('the bending sheet of one element', () => {
  const r = run([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 3600 }, { kind: 'column', x: 6000, y: 0, z0: 0, z1: 3600 }]), rows = r.schedule.rows;
  const ui = UI.mountRc({ getModel: () => ({ version: 1, state: { name: 'test', rc: null, grids: { x: [], y: [] }, levels: [] } }), rb: () => r, schedule: () => ({ rows, rcRows: rows, byElement: r.schedule.byElement }), paper: () => 'A3', barLabel: (x) => x, shapeCode: (x) => x, scheduleDims: (s, d) => d });
  const texts = (x, o = []) => { if (typeof x === 'string') o.push(x); else if (x && typeof x === 'object') Object.values(x).forEach((y) => texts(y, o)); return o; }, last = (list) => texts(list[list.length - 1]);
  const all = last(ui.sheets()), mine = last(ui.sheets(r.items[0].el.id));
  ok(all.includes('16') && mine.includes('8') && !mine.includes('16'), 'counts 8 bars, not the 16 of both columns');
});

await part('bars from a file', async () => {
  const { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), api = new W.IfcAPI(); await api.Init();
  const make = (list) => { const m = new Md.Model(Md.starterState('A')); m.change('M', (tx) => tx.addLoose(list.map((pts) => ({ bar: 'H16', db: 16, rc: 0, mark: '', pts })))); return m; };
  const m = make([0, 100, 200].map((y) => [[0, y, 0], [3000, y, 0]])), b = Object.assign(build(m.state), { rc: RD.rcBuild(m.state) });
  const text = Ifc.writeIfc(m.state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), b.rc.schedule, { now: new Date('2026-01-01T00:00:00Z') });
  const disks = [...text.matchAll(/(#\d+)=IFCSWEPTDISKSOLID/g)].map((x) => x[1]);
  // the first element holds all three bars, the other two one each
  const r = await importIfc(W, api, new TextEncoder().encode(text.replace("'AdvancedSweptSolid',(" + disks[0] + ')', "'AdvancedSweptSolid',(" + disks.join(',') + ')')));
  ok(disks.length === 3 && r.state.rc.loose.length === 5, 'three bars in one element are three', r.state.rc.loose.length);
  // the same legs (300, 300, 300) bent as a Z, as a U and out of plane; a Z turned round in space is still that Z
  const s = Math.SQRT1_2 * 300, Z = [[0, 0, 0], [300, 0, 0], [300 + s, s, 0], [600 + s, s, 0]];
  const rows = RD.rcBuild(make([Z, [...Z.slice(0, 3), [300 + s, s + 300, 0]], [...Z.slice(0, 3), [300 + s, s, 300]], Z.map((p) => [p[1] + 50, -p[0], p[2] + 700])]).state).schedule.rows;
  ok(rows.map((x) => x.count).join() === '2,1,1' && new Set(rows.map((x) => x.mark)).size === 3, 'one mark for each way of bending', rows.map((x) => [x.mark, x.count]));
  ok(/45° \/ −45°$/.test(rows[0].roles[0]) && /45° \/ 45°$/.test(rows[1].roles[0]), 'and the schedule gives the angles', rows.map((x) => x.roles));
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
