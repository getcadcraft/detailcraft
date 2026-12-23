#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-clash.mjs — the clash check: bars through thin webs, parts in a cope, a ladder on its own. DOM-free, invented models.
 *   node bin/test-detailcraft-shop-clash.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { clashCheck } = await load('clash.js'), PS = await load('plantsteel/plantsteel.js');

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);

const make = (fn) => { const m = new Md.Model(Md.emptyState('Example')); m.change('x', fn); return { s: m.state, b: build(m.state) }; };
const beam = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [0, 0, 3000], end: [6000, 0, 3000], ...o });

// ---- the clash check ----
{
  const clashes = (fn) => { const q = make(fn); return clashCheck(q.s, q.b).clashes.length; };
  const through = (web, bar, a, b) => clashes((tx) => { beam(tx, { profile: web }); tx.addMember({ type: 'brace', profile: bar, position: 'middle', start: a, end: b }); });
  const missed = [], touch = [], top = 3000 + 310.4 / 2;
  let n = 0;
  for (const web of ['W12x26', 'W8x31', 'IPE300']) for (const bar of ['HSS4x4x1/4', 'PL8x60', 'L3x3x1/4']) for (let i = 0; i < 8; i++) {
    const x = 2000 + i * 37.3, z = 2980 + i * 5.1, y = 1000 + i * 1.3;
    for (const [a, b] of [[[x, -y, z], [x, 1000, z]], [[x - 600, -1000, z], [x + 500 + i * 31, 1000, z]], [[x, -900, z - 500], [x, 900, z + 500 + i * 20]]]) { n++; if (through(web, bar, a, b) !== 1) missed.push(web + ' ' + bar + ' ' + i); }
  }
  ok(!missed.length, 'a bar through a beam\'s web, square, skewed and sloped, ' + n + ' places: found in every one', [missed.length, missed.slice(0, 4)]);
  for (let i = 0; i < 8; i++) if (through('W12x26', 'PL8x60', [2000 + i * 37.3, -500 - i, top + 4], [2000 + i * 77.3, 700, top + 4]) || through('W12x26', 'PL8x60', [2000, 2.93, 3000], [2000, 900, 3000 + i])) touch.push(i);
  ok(!touch.length, 'lying on the flange or butted to the web: none', touch);
  // a cope 60 deep and 150 long: a plate in it, 20 thick, with its middle 44 under the top of steel, or where the flange was
  const coped = (length, z = 3111) => clashes((tx) => { const b = beam(tx); tx.addCut(b, { kind: 'cope', end: 'start', side: 'top', length, depth: 60 }); tx.addMember({ type: 'plate', profile: 'PL20x100', position: 'middle', start: [60, -200, z], end: [60, 200, z] }); });
  eq([coped(150), coped(150, 3150), coped(60)], [0, 0, 1], 'a plate in a cope is clear of the steel that is gone, and is not where the cope is too short');
  eq(clashes((tx) => { tx.addPlant({ rec: PS.defaults('ladder', { code: 'AISC' }) }); }), 0, 'a ladder does not clash with itself');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
