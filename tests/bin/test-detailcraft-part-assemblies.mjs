#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-part-assemblies.mjs — the shop drawing of a part used in several assemblies names each one, with how many pieces go to it.
 *
 *   node bin/test-detailcraft-part-assemblies.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Sh = await load('shop.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

/** Beams alike: `withPlates[i]` = how many equal plates beam i has welded on. */
function frame(withPlates) {
  const m = new Md.Model(Md.starterState('Frame'));
  m.change('set', (tx) => withPlates.forEach((n, i) => {
    const y = i * 1000, b = tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: [0, y, 0], end: [6000, y, 0] });
    for (let k = 0; k < n; k++) { const x = 300 + k * 200; tx.setAttach([tx.addMember({ type: 'plate', profile: 'PL10x100', position: 'middle', start: [x, y + 60, -100], end: [x, y + 60, 100], rotation: 0 })], b, 6); }
  }));
  const b = build(m.state), marks = markParts(b);
  return { b, marks, sheets: Sh.shopSet(b, marks, { model: 'Frame', date: '2026-01-01' }).sheets };
}
/** What stands under the word Assembly in the title block. */
const cell = (sheet) => { const T = sheet.items.filter((x) => x.k === 'text'); return T[T.findIndex((x) => x.s === 'Assembly') + 1].s; };
const role = (q, profile) => q.sheets.find((x) => x.profileName === profile);

{
  const q = frame([0, 0, 0, 2]), beam = role(q, 'W16x26'), plate = role(q, 'PL10x100');
  ok(q.marks.assemblies.length === 2 && beam.count === 4, 'three plain beams and one with plates: one part, two assemblies', JSON.stringify(q.marks.assemblies));
  const by = new Map(q.marks.assemblies.map((a) => [a.mark, a.ids.length]));
  ok(cell(beam) === [...by].map(([mk, n]) => mk + ' ×' + n).join(', ') && /×3/.test(cell(beam)) && /×1/.test(cell(beam)), 'the beam names both, with how many go to each', cell(beam));
  ok(cell(plate) === q.marks.asmMark.get(q.marks.asmOf.get(plate.partId)), 'the plate goes to one assembly: its mark alone, as before', cell(plate));
}
{   // more than fit
  const q = frame([...Array(24).keys()]), beam = role(q, 'W16x26'), says = cell(beam), named = says.split(', ').length, more = Number(/and (\d+) more$/.exec(says)?.[1]);
  ok(q.marks.assemblies.length === 24 && named + more === 24, 'those that do not fit are counted', says);
  ok(textWidth(says, 3, true) <= 86, 'the words stay inside the cell', String(textWidth(says, 3, true)));
}
ok(Sh.shopDrawing(frame([0]).b.parts[0], { mark: 'b1', asmMark: 'B7', count: 1 }).items.some((x) => x.s === 'B7'), 'a mark given as text is written as it is');
console.log(`part assemblies: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
