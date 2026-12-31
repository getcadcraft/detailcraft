#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-place-ranges.mjs — a footing's place or rotation, a concrete column's rotation, a slab's top and an opening's place or size typed
 * outside the range: the refusal names the box as the page does and gives the range. It does not say that what was typed is not a number, and
 * it changes nothing. DOM-free, invented models only.
 *   node bin/test-detailcraft-place-ranges.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (loc) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', loc + '.json'), 'utf8'));
const T = await load('i18n.js'), en = strings('en');
T.init({ strings: en });
const Md = await load('model.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

/** A model with a footing, or with one concrete element, and how its boxes change it. */
const footing = () => { const m = new Md.Model(Md.starterState('Ranges')); let id; m.change('set', (tx) => { id = tx.addFooting({ x: 1000, y: 2000, top: -300 }); }); return { m, set: (p) => m.change('set', (tx) => tx.updateFooting(id, p)), get: () => m.state.footings[0] }; };
const concrete = (e) => { const m = new Md.Model(Md.starterState('Ranges')); let id; m.change('set', (tx) => { id = tx.addRc(e); }); return { m, set: (p) => m.change('set', (tx) => tx.updateRc(id, p)), get: () => m.state.rc.elements[0] }; };
const COLUMN = { kind: 'column', x: 0, y: 0, z0: 0, z1: 3000 };
const SLAB = { kind: 'slab', x: 0, y: 0, z: 3000, L: 6000, B: 5000, open: [{ x: 0, y: 0, w: 600, h: 700 }] };
const WALL = { kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, open: [{ at: 1000, sill: 900, w: 900, h: 1200 }] };
/** What a change said when it was refused, or null when it went through; a refusal must change nothing. */
const said = (s, patch) => {
  const was = JSON.stringify(s.m.state), steps = s.m.undoStack.length;
  try { s.set(patch); return null; } catch (e) {
    ok(JSON.stringify(s.m.state) === was && s.m.undoStack.length === steps, JSON.stringify(patch) + ': nothing changed, no undo step');
    return e.message;
  }
};

// ---- the boxes: what the page calls them (footing-stair-ui.js, rc-ui.js), the range ----
const open = (e, k) => (v) => ({ open: [{ ...e.open[0], [k]: v }] });
const BOXES = [
  ['a footing', footing, 'app.foot.cx', -1e7, 1e7, (v) => ({ x: v })], ['a footing', footing, 'app.foot.cy', -1e7, 1e7, (v) => ({ y: v })],
  ['a footing', footing, 'app.foot.top', -1e6, 1e6, (v) => ({ top: v })], ['a footing', footing, 'app.f.rotation', -360, 360, (v) => ({ rotation: v })],
  ['a column', () => concrete(COLUMN), 'rc.f.rot', -360, 360, (v) => ({ rot: v })], ['a slab', () => concrete(SLAB), 'rc.f.z', -1e6, 1e6, (v) => ({ z: v })],
  ...[['x', -1e5, 1e5], ['y', -1e5, 1e5], ['w', 50, 1e5], ['h', 50, 1e5]].map(([k, lo, hi]) => ['a slab opening', () => concrete(SLAB), 'rc.open.' + k, lo, hi, open(SLAB, k)]),
  ...[['at', 0, 1e5], ['sill', 0, 1e5], ['w', 50, 1e5], ['h', 50, 1e5]].map(([k, lo, hi]) => ['a wall opening', () => concrete(WALL), 'rc.open.wall.' + k, lo, hi, open(WALL, k)]),
];
for (const [what, make, key, lo, hi, patch] of BOXES) {
  const s = make();
  for (const v of [lo - 1, hi + 1]) {
    const got = said(s, patch(v));
    ok(got === `${en[key]}: enter a number from ${lo} to ${hi}.`, `${what}, ${en[key]} = ${v}`, String(got));
  }
  // both ends of the range are taken as before (an opening that long does not fit its element: that has its own words)
  for (const v of [lo, hi]) { const got = said(s, patch(v)); ok(got === null || (key.startsWith('rc.open.') && got === en['rc.err.opening-fit']), `${what}, ${en[key]} = ${v} is in the range`, String(got)); }
}

// ---- the words, as a person reads them ----
ok(said(footing(), { rotation: 400 }) === 'Rotation (°): enter a number from -360 to 360.', 'a footing turned by 400');
ok(said(footing(), { top: 2000000 }) === 'Top z: enter a number from -1000000 to 1000000.', 'a footing 2 km up');
ok(said(concrete(SLAB), { open: [{ x: 0, y: 0, w: 40, h: 700 }] }) === 'Width (mm): enter a number from 50 to 100000.', 'an opening 40 mm wide');
ok(said(concrete(SLAB), { open: [SLAB.open[0], { x: 1500, y: 0, w: 600, h: 0 }] }) === 'Height (mm): enter a number from 50 to 100000.', 'the second opening of two');

// ---- in the language of the page ----
for (const [loc, turned] of [['es-ES', 'Giro (°): escriba un número de -360 a 360.'], ['es-MX', 'Rotación (°): escriba un número de -360 a 360.']]) {
  const L = strings(loc);
  T.init({ locale: loc, strings: { ...en, ...L } });
  ok(said(footing(), { rotation: 400 }) === turned, loc + ': a footing', String(said(footing(), { rotation: 400 })));
  ok(said(concrete(COLUMN), { rot: 400 }) === L['rc.f.rot'] + ': escriba un número de -360 a 360.', loc + ': a column');
  ok(said(concrete(WALL), { open: [{ ...WALL.open[0], w: 40 }] }) === L['rc.open.wall.w'] + ': escriba un número de 50 a 100000.', loc + ': an opening of a wall');
}
{   // a language without the new sentence yet: the box in its own words and the range, in the English sentence
  const de = strings('de');
  T.init({ locale: 'de', strings: { ...en, ...de } });
  const got = said(footing(), { rotation: 400 });
  ok(got.startsWith(de['app.f.rotation'] + ':') && got.includes('-360') && !got.includes('rotation'), 'de: a footing', got);
}
T.init({ strings: en });

// ---- a value that is no number at all (a damaged file) is still called that, by the name of the box ----
{
  const s = footing(), file = JSON.parse(s.m.toJSON());
  for (const [k, box] of [['x', 'Center x'], ['y', 'Center y'], ['top', 'Top z'], ['rotation', 'Rotation (°)']]) {
    const bad = structuredClone(file); bad.footings[0][k] = 'abc';
    const { state, warnings } = Md.readModel(JSON.stringify(bad));
    ok(state.footings.length === 0 && warnings.includes(`A footing was not valid and was left out (Position "${box}" is not a number.).`), `a file whose footing has ${k} "abc"`, JSON.stringify(warnings));
  }
  ok(said(concrete(COLUMN), { rot: 'abc' }) === en['rc.err.position'] && said(concrete(SLAB), { z: 'abc' }) === en['rc.err.position'], 'a column or slab with no number');
  ok(said(concrete(WALL), { open: [{ ...WALL.open[0], at: 'abc' }] }) === en['rc.err.opening'], 'an opening with no number');
}

// ---- the messages beside them are as they were ----
for (const [patch, want] of [[{ L: 200 }, 'Length must be 300–50000 mm.'], [{ B: 60000 }, 'Width must be 300–50000 mm.'], [{ H: 100 }, 'Depth must be 150–10000 mm.'],
  [{ mat: { sX: 20 } }, 'Bar spacing must be 50–1000 mm.'], [{ mat: { cover: 5 } }, 'Cover must be 20–300 mm.'],
  [{ starters: { on: true, nx: 40 } }, 'Starter bars: 1–20 each way, spacing 50–5000 mm, projection 0–5000 mm.']]) { const got = said(footing(), patch); ok(got === want, JSON.stringify(patch), String(got)); }
ok(said(concrete(COLUMN), { cover: 5 }) === 'Cover must be 10–150 mm.' && said(concrete(SLAB), { open: [{ x: 3000, y: 0, w: 600, h: 600 }] }) === en['rc.err.opening-fit'], 'a column\'s cover, an opening over the edge');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
