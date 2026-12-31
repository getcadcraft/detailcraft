#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-sheet-clear.mjs — the reinforcement drawings (rc/sheets.js, rc/sheet-clear.js) on every standard sheet: nothing of the
 * drawing on the title block, on the frame or on other words, no word lost, and a sheet with nothing in the way as it was. DOM-free.
 *   node bin/test-detailcraft-rc-sheet-clear.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), en = strings('en');
const I18n = await load('i18n.js'); I18n.init({ strings: en });
const RD = await load('rc-detail.js'), R = await load('rebar.js'), Me = await load('rc/mesh.js'), Pa = await load('paper.js'), S = await load('rc/sheets.js');
const { mountRc } = await load('rc-ui.js'), { textWidth } = await load('pdf.js'), { cleanCorbels } = await load('corbel.js'), { cleanDappedList } = await load('dapped.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };

// ---------------------------------------------------------------- a structure with what is hard to draw on a small sheet
const mesh = { type: { ...Me.SHEET_EXAMPLE }, ...Me.MESH_EXAMPLE }, closer = structuredClone(mesh); closer.type.dL = 10; closer.type.pL = 150;
const beam = (id, L, h, y) => ({ id, kind: 'beam', a: [0, y, 4000], b: [L, y, 4000], w: 300, h });
const column = (id, H, w, x) => ({ id, kind: 'column', x, y: 50000, z0: 0, z1: H, w, d: w });
const elements = [
  beam('beam', 9000, 600, 0), beam('dapped', 9000, 600, 9000), beam('dapped long', 20000, 900, 18000), beam('long', 60000, 900, 27000),
  column('low', 1200, 300, 0), column('high', 12000, 500, 9000), column('corbels', 9000, 500, 18000),
  { id: 'slab', kind: 'slab', x: 0, y: 90000, z: 4000, L: 14840, B: 7440, t: 200 },
  { id: 'two meshes', kind: 'slab', x: 60000, y: 90000, z: 4000, L: 14840, B: 7440, t: 200, mesh: { bottom: mesh, top: closer } },
  { id: 'mesh wall', kind: 'wall', a: [0, 200000], b: [12000, 200000], z0: 0, z1: 6000, t: 250, mesh: { near: mesh, far: mesh } },
  { id: 'wall', kind: 'wall', a: [0, 210000], b: [3000, 210000], z0: 0, z1: 3000, t: 250 },
  { id: 'narrow wall', kind: 'wall', a: [0, 220000], b: [650, 220000], z0: 0, z1: 14750, t: 600, mesh: { near: mesh } },
];
const state = { name: 'Example hall', grids: { x: [], y: [] }, levels: [], members: [], footings: [],
  dappedEnds: cleanDappedList([['dapped', 'start'], ['dapped', 'end'], ['dapped long', 'start'], ['dapped long', 'end']].map(([el, end]) => ({ name: 'Dapped ' + end, host: { el, end } }))),
  corbels: cleanCorbels([0, 2].flatMap((face) => [4000, 7000].map((z) => ({ name: 'Corbel ' + face + ' at ' + z, host: { el: 'corbels', face, z } })))),
  rc: RD.cleanRc({ settings: {}, elements, placed: [{ id: 'p', frame: { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0] }, bar: '#8', shape: 'L', dims: { A: 20000, B: 9000 }, lapPlan: { mode: 'equal' }, mark: 'H2' }] }) };
const rb = RD.rcBuild(state), sch = RD.mergeSchedule(R.bendingSchedule([]), rb), names = [...rb.items.map((i) => i.el.id), 'placed bar'];
const sheets = (paper) => mountRc({ getModel: () => ({ version: 1, state }), rb: () => rb, schedule: () => sch, paper: () => paper, barLabel: (x) => x, shapeCode: (x) => x, scheduleDims: (q, d) => R.scheduleDims(q, d, 'dc') }).sheets();

// ---------------------------------------------------------------- what is in the way on a sheet, measured here
const EDGE = 0.35, DOWN = /[gjpqyçQ,;()[\]/|@]/;
const boxes = new WeakMap(), box = (i) => { if (!boxes.has(i)) boxes.set(i, measure(i)); return boxes.get(i); };
function measure(i) {
  if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r];
  const w = i.k === 'text' && textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, low = i.k === 'text' && DOWN.test(i.s) ? -0.2 * i.h : 0;
  const pts = i.k === 'path' ? i.pts : i.rot ? [[i.x - 0.72 * i.h, i.y + dx], [i.x - low, i.y + dx + w]] : [[i.x + dx, i.y + low], [i.x + dx + w, i.y + 0.72 * i.h]];
  return [0, 1].map((k) => Math.min(...pts.map((p) => p[k]))).concat([0, 1].map((k) => Math.max(...pts.map((p) => p[k]))));
}
const over = (a, b) => a[0] < b[2] - EDGE && a[2] > b[0] + EDGE && a[1] < b[3] - EDGE && a[3] > b[1] + EDGE;
/** Does a line of the path run through the box? Looked at every 0.2 mm. */
const crosses = (i, b) => over(box(i), b) && (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).some((q, n) => {
  const p = i.pts[n], steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2);
  for (let k = 0; k <= steps; k++) { const x = p[0] + (q[0] - p[0]) * k / steps, y = p[1] + (q[1] - p[1]) * k / steps; if (x > b[0] + EDGE && x < b[2] - EDGE && y > b[1] + EDGE && y < b[3] - EDGE) return true; }
  return false;
});
function inTheWay(s) {
  const at = s.items.findIndex((i) => i.k === 'path' && i.closed && String(i.pts[0]) === '10,10' && i.pts[2][0] === s.w - 10), said = [];
  const title = s.items.slice(at).filter((i) => i.k === 'text' && i.x === 30 && i.y > s.h - 30), own = [...title, ...s.items.slice(0, at)], block = [s.w - 190, 10, s.w - 10, 46];
  const texts = own.filter((i) => i.k === 'text' && i.s.trim()), paths = own.filter((i) => i.k === 'path');
  for (const i of own) {
    const b = box(i), name = i.s || 'a line';
    if (b[0] < 10 || b[1] < 10 || b[2] > s.w - 10 || b[3] > s.h - 10) said.push(name + ' over the frame');
    if (i.k === 'path' ? crosses(i, block) : over(b, block)) said.push(name + ' on the title block');
  }
  texts.forEach((a, n) => { for (const c of texts.slice(n + 1)) if (over(box(a), box(c)) && !(a.s === c.s && Math.hypot(a.x - c.x, a.y - c.y) < 0.1)) said.push(a.s + ' on ' + c.s); });
  // notes, headings and lap dimensions stand clear of every line; a bar's mark stands on its bars
  for (const i of texts) if (i.x === 30 || i.x === 40 || (i.bold && i.h === 3) || i.h === 2.2 && /mesh lap|solape de malla/i.test(i.s)) if (paths.some((p) => crosses(p, box(i)))) said.push('a line through ' + i.s);
  return said;
}

// ---------------------------------------------------------------- every standard sheet, both ways up, three languages
for (const l of ['en', 'es-ES', 'de']) {
  I18n.init({ strings: { ...en, ...strings(l) } });
  const large = sheets('A0');
  for (const p of Pa.PAPER_KEYS) {
    const list = sheets(p), said = list.flatMap((s, i) => inTheWay(s).map((x) => (names[i] || 'bending sheet') + ': ' + x));
    ok(!said.length, l + ', ' + p + ': nothing in the way', [said.length, ...said.slice(0, 4)]);
    ok(list.slice(0, names.length).every((s) => s.items.some((i) => i.s?.includes('1:' + s.scale))), l + ', ' + p + ': each heading gives the scale the view is drawn at');
    // the notes of each drawing, on however many lines, are the notes of the largest sheet
    list.slice(0, names.length).forEach((s, i) => {
      const notes = (q) => q.items.filter((t) => t.k === 'text' && t.y < 70 * 2.9 && (names[i] === 'placed bar' ? t.x === 40 && t.h === 2.6 : t.x === 30 && t.h === 2.3)).map((t) => t.s.replace(/\s+/g, '')).join('');
      ok(notes(s) === notes(large[i]) && notes(s), l + ', ' + p + ', ' + names[i] + ': every word of the notes');
      ok(s.labels.join() === large[i].labels.join() && s.labels.every((m) => s.items.some((t) => t.s?.split(/\s+/).includes(m))), l + ', ' + p + ', ' + names[i] + ': every mark');
      ok(JSON.stringify(s.dims) === JSON.stringify(large[i].dims), l + ', ' + p + ', ' + names[i] + ': every dimension');
    });
  }
}
I18n.init({ strings: en });
for (const p of ['C-297x210', 'C-297x2000', 'C-2000x210', 'C-600x400']) { const said = sheets(p).flatMap(inTheWay); ok(!said.length, p + ': a sheet of a size of its own', [said.length, ...said.slice(0, 4)]); }

// ---------------------------------------------------------------- a view drawn smaller keeps the marks of its mesh sheets, and a note its numbers
{
  const n = names.indexOf('narrow wall'), pieces = rb.items[n].res.info.mesh[0].pieces, scales = [];
  for (const l of ['en', 'de', 'fi', 'ru']) {
    I18n.init({ strings: { ...en, ...strings(l) } });
    const s = sheets('A4')[n], has = s.items.filter((i) => i.k === 'text' && i.bold && i.h === 2.4).map((i) => i.s);
    scales.push(s.scale);
    ok(String(has.sort()) === String(pieces.map((p) => p.mark).sort()), l + ': a narrow wall on A4, every sheet of mesh with its mark', [s.scale, has, pieces.map((p) => p.mark)]);
  }
  ok(Math.max(...scales) > 125, 'though it is drawn smaller than would fit', scales);
  for (const l of ['ja', 'zh-Hans', 'th', 'de']) {
    I18n.init({ strings: { ...en, ...strings(l) } });
    const numbers = (p) => sheets(p)[names.indexOf('two meshes')].items.filter((i) => i.k === 'text' && i.x === 30 && i.h === 2.3).flatMap((i) => i.s.match(/\p{Nd}+/gu) || []).join();
    ok(numbers('A4') === numbers('A0') && /4800/.test(numbers('A0')), l + ': no number of a long note is broken over two lines', [numbers('A4'), numbers('A0')]);
  }
  I18n.init({ strings: en });
}

// ---------------------------------------------------------------- a sheet with nothing in the way is drawn as before
{
  const s = sheets('A1')[names.indexOf('slab')], text = (re) => s.items.find((i) => i.k === 'text' && re.test(i.s)), k = 2, V = 7440 / 50, cy = (y) => Math.round(y * 100) / 100;
  ok(s.scale === 50, 'the slab on A1 at 1:50', s.scale);
  ok(text(/^Plan 1:50/).x === 30 && Math.abs(text(/^Plan 1:50/).y - (70 * k + (594 - 110 * k - V) / 2 + V + 8)) < 0.01, 'its heading where it was', [text(/^Plan/).x, cy(text(/^Plan/).y)]);
  ok(text(/^Clear cover/).x === 30 && text(/^Clear cover/).y === 58 * k && text(/^ACI/).y === 58 * k - 3.6, 'its notes where they were', [text(/^Clear cover/).y, text(/^ACI/).y]);
}

// ---------------------------------------------------------------- the bending sheets: a long "Used for" goes on under itself
{
  const o = (paper) => ({ paper: Pa.paperOf(paper), textWidth, w: I18n.t, bar: RD.barOf, barLabel: (x) => x, shapeCode: (x) => x, scheduleDims: (q, d) => R.scheduleDims(q, d, 'dc') });
  const row = (mark, roles) => ({ mark, bar: '#4', shape: 'S', dims: { A: 1000 }, count: 2, length: 1000, totalLength: 2000, totalWeight: 2, roles });
  const long = Array.from({ length: 9 }, (_, i) => 'Bottom bars of the beam in bay ' + (i + 1)), rows = [row('1', ['Ties']), row('2', ['Bottom bars (concrete beam), both ways']), row('3', long), row('4', ['Ties'])];
  const [s] = S.bendingSheets(rows, o('A4')), used = s.items.filter((i) => i.k === 'text' && i.x === 249 && i.h === 2.3), mark = (m) => s.items.find((i) => i.k === 'text' && i.bold && i.s === m && i.h === 2.3).y;
  ok(used.map((i) => i.s).join(' ') === rows.map((r) => r.roles.join('; ')).join(' '), 'every word of the column', used.map((i) => i.s));
  ok(used.every((i) => i.x + textWidth(i.s, i.h) < 297 - 10), 'inside the frame');
  ok(used[0].y === mark('1') && used.at(-1).y === mark('4'), 'one line stands level with its row');
  ok(Math.abs(mark('1') - mark('2') - 9) < 1e-9 && Math.abs(mark('2') - mark('3') - 9) < 1e-9 && mark('3') - mark('4') >= 18, 'three lines stand in a row of 9 mm, more make the row higher', [mark('1'), mark('2'), mark('3'), mark('4')]);
  ok(!inTheWay(s).length, 'and nothing stands on anything', inTheWay(s).slice(0, 4));
  const many = Array.from({ length: 12 }, (_, i) => row(String(i), long)), pages = S.bendingSheets(many, o('A4'));
  ok(pages.length > 1 && pages.length === S.bendingPages(many, Pa.paperOf('A4')).length && pages.flatMap((p) => p.rows).length === 12, 'higher rows take more sheets, as many as are counted', pages.length);
  ok(pages.every((p) => !inTheWay(p).length), 'each of them clear', pages.flatMap(inTheWay).slice(0, 4));
}

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
