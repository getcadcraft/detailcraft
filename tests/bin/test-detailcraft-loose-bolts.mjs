#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-loose-bolts.mjs — an assembly sheet lists the loose bolts of every piece with its mark: one list when they are alike, else which
 * piece has which. Invented examples only.
 *   node bin/test-detailcraft-loose-bolts.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const T = await load('i18n.js'), tongue = (l) => T.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')) });
tongue('en');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

/** Beams W16x31 along x between two columns, 6 m apart in y, an end plate at each end: [grade, level, name, allowance of the right end's bolts] each. */
const frames = (list, paper = 'A3') => {
  const m = new Md.Model(Md.starterState('Bolts'));
  m.change('set', (tx) => {
    tx.setGrids(Md.gridsFromSpacings('1 2', '6000', 'A B C D', '6000 6000 6000'));
    list.forEach(([grade, z = 4000, name = '', allowance = 30], i) => {
      const y = i * 6000, col = (x) => tx.addMember({ type: 'column', profile: 'W12x65', start: [x, y, 0], end: [x, y, 8000] }), a = col(0), c = col(6000);
      const b = tx.addMember({ type: 'beam', profile: 'W16x31', name, start: [0, y, z], end: [6000, y, z] });
      tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: a, params: { grade } }); tx.addConnection({ type: 'endplate', beam: b, end: 'end', column: c, params: { grade, allowance } });
    });
  });
  const b = build(m.state), k = markParts(b), sheets = Dw.drawingSet(m.state, b, k, { date: '2026-12-26', paper }).sheets, s = sheets.find((x) => x.id === 'assembly:B1');
  const items = s.items.filter((i) => i.k === 'text'), at = items.findIndex((i) => /^Loose bolts|^Pernos|^Tornillos/.test(i.s)), end = items.findIndex((i, j) => j > at && i.x > 27.5);
  return { k, s, b, lines: items.slice(at + 1, end), said: items.slice(at + 1, end).map((i) => i.s) };
};

{
  const q = frames([['A325'], ['A490']]);
  ok(q.k.assemblies.filter((a) => a.mark[0] === 'B').length === 1, 'two beams alike but for their bolts are one mark');
  ok(q.said.join(' | ') === 'The pieces with this mark do not have the same bolts or rods: | 1 piece: A/1–A/2 at elevation 4000 | 16 x bolt Ø20 x 70 A325 | 1 piece: B/1–B/2 at elevation 4000 | 16 x bolt Ø20 x 70 A490', 'the sheet says which has which', q.said.join(' | '));
}
{
  const q = frames([['A325'], ['A325']]); ok(q.said.join() === '16 x bolt Ø20 x 70 A325', 'alike: one list, as before', q.said.join(' | '));
}
{   // plate 20 + flange 15.367 + 30 = 65.4, up to the next 5 = 70; + 40 = 75.4 gives 80
  const q = frames([['A325', 4000, 'North'], ['A325', 4000, '', 40], ['A325', 5000]]), beams = q.k.assemblies.filter((a) => a.mark[0] === 'B');
  ok(beams.length === 1 && beams[0].count === 3, 'three beams, one mark', beams.map((a) => a.mark + ' x' + a.count).join());
  ok(q.said.join(' | ') === 'The pieces with this mark do not have the same bolts or rods: | 2 pieces: North A/1–A/2 at elevation 4000; C/1–C/2 at elevation 5000 | 16 x bolt Ø20 x 70 A325 | 1 piece: B/1–B/2 at elevation 4000 | 8 x bolt Ø20 x 70 A325 | 8 x bolt Ø20 x 80 A325', 'one of them has longer bolts at one end', q.said.join(' | '));
}
{   // more kinds than the sheet has room for: it says how many pieces are left
  const all = Array.from({ length: 16 }, (_, i) => ['G' + i]);
  for (const paper of ['A3', 'A4']) {
    const q = frames(all, paper), n = q.said.filter((s) => /^1 piece:/.test(s)).length, more = q.said.find((s) => /more pieces? with other bolts or rods/.test(s));
    ok(n > 0 && n < 16 && more === (16 - n) + ' more pieces with other bolts or rods: see the model' && q.lines.every((i) => i.y > 11), paper + ': what does not fit is said, inside the frame', n + ' ' + more + ' ' + Math.min(...q.lines.map((i) => i.y)));
  }
}
{   // the rods of columns too
  const m = new Md.Model(Md.starterState('Rods'));
  m.change('set', (tx) => { for (const [x, params] of [[0, {}], [5000, { embed: 600 }]]) tx.addConnection({ type: 'baseplate', column: tx.addMember({ type: 'column', profile: 'W12x65', start: [x, 0, 0], end: [x, 0, 6000] }), params }); });
  const b = build(m.state), k = markParts(b), said = Dw.drawingSet(m.state, b, k, { date: '2026-12-26', paper: 'A3' }).sheets.find((x) => x.id === 'assembly:C1').items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(k.assemblies.length === 1 && said.filter((s) => /^4 x anchor rod/.test(s)).length === 2 && said.some((s) => /same bolts or rods/.test(s)), 'columns with longer rods', said.filter((s) => /rod/.test(s)).join(' | '));
}
for (const l of ['es-MX', 'es-ES']) { tongue(l); const q = frames([['A325'], ['A490']]); ok(q.said.length === 5 && !q.said.some((s) => /sheet\.|piece/.test(s)), l + ': in the language', q.said.join(' | ')); }

console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
