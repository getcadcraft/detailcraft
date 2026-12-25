#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-stringer.mjs — stair stringers cut to the floor: the part, its shop drawing and the stair sheet, with the figures worked by hand.
 * DOM-free, invented models.
 *   node bin/test-detailcraft-shop-stringer.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js');
const Dr = await load('drawings.js'), { shopDrawing } = await load('shop.js'), G = await load('geom.js');

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);

const all = (m, ids) => { const s = m.state, b = build(s); return { m, s, b, ids, k: Mk.markParts(b) }; };
const make = (fn) => { const m = new Md.Model(Md.emptyState('Example')); let ids; m.change('x', (tx) => { ids = fn(tx); }); return all(m, ids); };

// ---- stairs ----
{
  const stair = (stringer) => make((tx) => [tx.addStair({ gen: 1, x: 0, y: 0, z: 0, rise: 3000, stringer, endCuts: 'floor' })]);
  const flat = stair('PL12x250'), bar = flat.b.parts.find((p) => p.type === 'stringer');
  // its cut length is a matter of the climb and the depth: the generator works the same 6162.8 for the channel, whose build was right
  near(bar.length, 6162.8, 0.1, 'a flat-bar stringer cut to the floor: its length');
  const xs = (end) => [-125, 125].flatMap((u) => [-6, 6].map((v) => G.endX(bar, end, u, v)));
  near(Math.min(...xs('start')), 0, 0.01, 'its lowest corner is where the bar starts'); near(Math.max(...xs('end')), bar.length, 0.01, 'its highest corner is where it ends');
  ok(bar.holes.length > 10 && bar.holes.every((h) => h.face === 'plate'), 'its tread bolt holes are in its face');
  const d = shopDrawing(bar, { mark: 'st1' }), text = d.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(d.items.filter((i) => i.k === 'circle').length >= bar.holes.length && !text.includes('No holes.'), 'its shop drawing has the holes');
  // the outline: 4 corners, the slope of a level cut on a bar climbing at atan(4 / 7) is 250 x 7 / 4 = 437.5 long
  const o = d.items.find((i) => i.k === 'path' && i.closed && i.pts.length === 4 && i.w === 0.5 && i.pts[0][0] > 20), k = d.scale.length;
  near(Math.abs(o.pts[0][0] - o.pts[3][0]) * k, 437.5, 0.5, 'its shop drawing has the sloped end');
  ok(text.some((s) => /60\.3° from square/.test(s)), 'and says the angle', text.filter((s) => /square/.test(s)));

  // the stair sheet: a level cut on a C12x20.7 (304.8 deep) moves the start 152.4 x 7 / 4 = 266.7 back along the bar, and the first hole from 204.6 to 471.3
  const q = stair('C12x20.7'), part = q.b.parts.find((p) => p.type === 'stringer');
  near(part.holes[0].x, 471.3, 0.05, 'the first hole of the part');
  const set = Dr.drawingSet(q.s, q.b, q.k, {}), sheet = (set.sheets || set).find((s) => /^stair:/.test(s.id || '') || s.kind === 'stair'), said = sheet.items.filter((i) => i.k === 'text').map((i) => i.s).join('\n');
  const first = said.match(/: *([\d.,]+) {2}[\d.,]+ {2}/);
  near(Number(first?.[1].replace(',', '')), 471.3, 0.5, 'the stair sheet gives the same station');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
