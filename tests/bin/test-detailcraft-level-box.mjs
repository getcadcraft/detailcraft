#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-level-box.mjs — an empty "Elevation (mm)" box in Model › Levels is refused, not read as 0 (model.js setLevels).
 *   node bin/test-detailcraft-level-box.mjs [--verbose]
 * Apply levels hands setLevels the text of each box, and a cleared number box gives ''.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };

const m = new Md.Model(Md.starterState());
const before = JSON.stringify(m.state.levels);
const rows = (z) => [{ name: 'Level 1', z: '0' }, { name: 'Level 2', z }];
for (const [z, what] of [['', 'an empty box'], ['  ', 'a box of spaces'], [null, 'null'], [undefined, 'no value']]) {
  let said = '';
  try { m.change('Levels', (tx) => tx.setLevels(rows(z))); } catch (e) { said = e.message; }
  ok(/Level elevations are millimeters/.test(said), what + ' is refused', said || 'taken, levels now ' + JSON.stringify(m.state.levels));
  ok(JSON.stringify(m.state.levels) === before && !m.canUndo, what + ' changes nothing');
  if (m.canUndo) m.undo();
}
m.change('Levels', (tx) => tx.setLevels(rows('3000')));
ok(m.state.levels[1].z === 3000, 'a typed elevation is taken');
m.change('Levels', (tx) => tx.setLevels([{ name: 'Basement', z: '-3500' }, { name: 'Level 1', z: '0' }, { name: 'Level 2', z: 3000 }]));
ok(JSON.stringify(m.state.levels.map((l) => l.z)) === '[-3500,0,3000]', 'a typed 0, a basement and a plain number are taken');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
