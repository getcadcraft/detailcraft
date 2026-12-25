#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-sheet-sizes.mjs — the sheet sizes: A0, ANSI E, upright and custom, and sheets on the old sizes as they were. Invented examples only. DOM-free, light.
 *   node bin/test-detailcraft-sheet-sizes.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js');
I18n.init({ strings: strings('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), Pa = await load('paper.js'), { textWidth } = await load('pdf.js'), Is = await load('issues.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);

const look = (state) => { const b = build(state), k = markParts(b, {}); k.footingMark = markFootings(state.footings, {}); return { state, b, k }; };
const setOf = ({ state, b, k }, o = {}) => Dw.drawingSet(state, b, k, { date: '2026-12-21', ...o });
const shopOf = ({ b, k }, o = {}) => Sh.shopSet(b, k, { model: 'Example', date: '2026-12-21', ...o }).sheets;
const texts = (s) => s.items.filter((i) => i.k === 'text');
const sample = look(sampleModel().state);
// two beams 12 m long, 6 m apart, on the starting grids (1, 2, 3 at 0, 6000, 12000; A, B at 0, 6000)
const m = new Md.Model(Md.starterState('Two beams'));
m.change('a', (tx) => { for (const y of [0, 6000]) tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [12000, y, 4000] }); });
const two = look(m.state);

// ---- sheet sizes
{
  const P = (k) => { const p = Pa.paperOf(k); return [p.w, p.h]; };
  ok(P('A0').join() === '1189,841' && P('A3-P').join() === '297,420' && P('A0-P').join() === '841,1189', 'ISO 216: A0, and A3 and A0 upright');
  near(P('ANSI-E')[0], 1117.6, 'ANSI E: 44 in wide'); near(P('ANSI-E')[1], 863.6, 'and 34 in high');
  near(P('ANSI-C-P')[0], 431.8, 'ANSI C upright: 17 in wide'); near(P('ANSI-C-P')[1], 558.8, 'and 22 in high');
  ok(Pa.PAPER_KEYS.join() === 'A4,A3,A2,A1,A0,ANSI-B,ANSI-C,ANSI-D,ANSI-E,A3-P,A2-P,A1-P,A0-P,ANSI-C-P,ANSI-D-P,ANSI-E-P', 'the list: landscape, then upright from A3 and ANSI C up', Pa.PAPER_KEYS.join());
  // k: height over 297, at least 0.6; upright and custom also width over 420, the smaller
  for (const [key, k] of [['A4', 210 / 297], ['A3', 1], ['A1', 2], ['ANSI-C', 431.8 / 297], ['A3-P', 297 / 420], ['A1-P', 594 / 420], ['C-600x400', 400 / 297], ['C-420x2000', 1], ['C-2000x210', 210 / 297]]) near(Pa.paperOf(key).k, k, 'k of ' + key);
  ok(Pa.customKey(600, 400) === 'C-600x400' && Pa.customKey('600.4', '399.6') === 'C-600x400', 'a custom size, in whole millimeters');
  ok(Pa.customKey(100, 100) === 'C-297x210' && Pa.customKey(9000, 9000) === 'C-2000x2000', 'brought inside 297 to 2000 wide and 210 to 2000 high');
  ok([['', 400], ['x', 400], [600, NaN], [-5, 400], [600, 0]].every(([w, h]) => Pa.customKey(w, h) === null), 'no size from what is not one');
  ok(Pa.isPaperKey('C-600x400') && ['C-100x100', 'C-2001x400', 'C-600x', 'A4-P', 'ANSI-B-P', 'A9', '', null, undefined].every((k) => !Pa.isPaperKey(k)), 'keys a setting may hold');
  ok(['C-100x100', 'A4-P', 'A9', undefined].every((k) => Pa.paperOf(k).key === 'A3'), 'any other key is A3');
  ok(Pa.paperLabel('A3-P') === 'A3 (297 × 420 mm, upright)' && Pa.paperLabel('ANSI-E') === 'ANSI E (34 × 44 in)' && Pa.paperLabel('C-600x400') === '600 × 400 mm' && Pa.paperLabel('A3') === 'A3 (420 × 297 mm)', 'names in the lists');
  ok(Pa.paperName('ANSI-D-P') === 'ANSI D upright' && Pa.paperName('A1') === 'A1' && Pa.paperName('C-600x400') === '600 × 400 mm', 'names in the title block');
}

// ---- every sheet on every size: inside the frame, and no words on others
{
  const box = (i) => {
    if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r];
    const w = i.k === 'text' && textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0);
    const q = i.k === 'path' ? i.pts : [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]);
    return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
  };
  const bad = []; let n = 0;
  for (const paper of [...Pa.PAPER_KEYS, 'C-297x210', 'C-400x210', 'C-600x400', 'C-297x2000', 'C-2000x210', 'C-2000x2000']) {
    const p = Pa.paperOf(paper);
    for (const s of [...setOf(sample, { paper }).sheets, ...shopOf(sample, { paper })]) {
      n++;
      const at = paper + ' ' + (s.id || s.mark), all = s.items.map(box);
      if (Math.abs(s.w - p.w) > 1e-9 || Math.abs(s.h - p.h) > 1e-9) bad.push(at + ' size');
      if (all.some((b) => b[0] < 9.9 || b[1] < 9.9 || b[2] > p.w - 9.9 || b[3] > p.h - 9.9)) bad.push(at + ' out of the frame');
      const w = texts(s).map((i) => [box(i), i.s]);
      w.forEach(([a, sa], i) => w.slice(i + 1).forEach(([b, sb]) => { if (a[0] < b[2] - 0.3 && a[2] > b[0] + 0.3 && a[1] < b[3] - 0.3 && a[3] > b[1] + 0.3) bad.push(at + ': ' + sa + ' on ' + sb); }));
    }
  }
  ok(n > 350 && !bad.length, 'the sample model on every size', n + ' sheets; ' + bad.slice(0, 4).join(' | '));
}

// ---- nothing asked for: the sheets are as they were
{
  // each sheet's content hash as the code before this change gives it (recorded from that code)
  const was = { A3: 'AF6C0211 DD13B2E1 B6E9A0B8 641C9C58 EC6369A8 7B7E00D5 FFA8EF72 8490BDED CDFB0CD8 7106C310 297F9918 E31760BF 8DDEAC1A', 'ANSI-C': '17866DBD 1463B47A 7E5B524A F5924D87 4056A08E D003EB1E DA3C7966 D2F2B969 9E81C410 1AB43D02 4E708961 264622CE 39F69B6A' };
  for (const [paper, h] of Object.entries(was)) ok(setOf(sample, { paper }).sheets.map((s) => s.hash).join(' ') === h, paper + ': an issued sheet does not show as changed');
  const same = (a, b) => JSON.stringify(a.sheets || a) === JSON.stringify(b.sheets || b);
  ok(same(setOf(sample), setOf(sample, { paper: 'A3' })) && same(shopOf(sample), shopOf(sample, { paper: 'A3' })), 'A3 is what you get without asking');
  setOf(sample, { paper: 'A1-P' });
  ok(setOf(sample).sheets.map((s) => s.hash).join(' ') === was.A3, 'a set on another size leaves nothing behind for the next');
}

// ---- the size's name on the sheets
{
  const say = (s) => texts(s).map((i) => i.s);
  const first = (o) => say(setOf(sample, o).sheets[0]);
  ok(first({ paper: 'A3-P' }).some((s) => s.endsWith('  A3 upright')) && first({ paper: 'C-600x400' }).some((s) => s.endsWith('  600 × 400 mm')), 'the title block names an upright or custom sheet');
  ok(say(shopOf(sample, { paper: 'ANSI-E' })[0]).some((s) => s.endsWith('   ANSI E')), 'and so does a part drawing');
  for (const l of ['es-MX', 'es-ES']) {
    I18n.init({ strings: { ...strings('en'), ...strings(l) } });
    ok(Pa.paperName('A3-P') === 'A3 vertical', l + ': the sheet names');
  }
  I18n.init({ strings: strings('en') });
}

// ---- the model file keeps nothing of it
{
  const before = JSON.stringify(m.state);
  setOf(two, { paper: 'C-600x400' });
  ok(JSON.stringify(m.state) === before, 'making drawings writes nothing in the model');
  const st = structuredClone(m.state), other = setOf(two, { paper: 'A1-P' }).sheets;
  st.issues = other.map((x) => ({ sheet: x.id, number: x.number, rev: 'A', date: '2026-12-01', note: '', hash: x.hash, parts: x.prints }));
  const again = new Md.Model(JSON.parse(JSON.stringify(st)));
  ok(JSON.stringify(again.state.issues) === JSON.stringify(st.issues) && setOf(look(again.state), { paper: 'A1-P' }).sheets.every((s, i) => s.hash === other[i].hash), 'sheets issued on another size open again and are not changed');
  const status = Is.sheetStatus(setOf(look(again.state)).sheets, again.state.issues);
  ok([...status.values()].every((x) => x.issued && x.changed), 'on A3, as an older version makes them, they show as changed', JSON.stringify([...status.values()]));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
