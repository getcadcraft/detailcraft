#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-boltlimits.mjs — connection spacing and edge warnings by AISC 360-22 where AISC applies, EN 1993-1-8 where it does not (GitHub issue 15).
 * Every figure is worked by hand in the comment beside it. DOM-free, invented models only.
 *   node bin/test-detailcraft-boltlimits.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), L = await load('bolt-limits.js'), S = await load('sample.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };

/** A shear tab on a column flange; `design` = the project's design code, '' for none. */
const tab = (params, design = '') => {
  const m = new Md.Model(Md.starterState());
  let id;
  m.change('m', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000] }); const b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000], position: 'top' }); id = tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: c, params }); });
  const state = design ? { ...m.state, analysis: { ...(m.state.analysis || {}), design: { code: design } } } : m.state;
  return build(state).problems.filter((p) => p.ref === id).map((p) => p.text);
};
const has = (list, re) => list.some((x) => re.test(x));

// M20 in 22 mm holes: AISC 2⅔ · 20 = 53.3 mm; EN 2.2 · 22 = 48.4 mm
const his = { boltD: 20, hole: 22, grade: 'A325', pitch: 50 };
for (const design of ['', 'asce-aisc']) {
  const p = tab(his, design);
  ok(has(p, /bolt spacing 50 mm is under 2⅔·d = 53\.3 mm \(AISC 360-22 J3\.4\)/), 'M20 A325 at 50 mm warns, code ' + (design || 'none'), p);
  ok(!has(p, /2\.2·d0|1\.2·d0/), 'and no EN line beside it', p);
}
ok(tab(his, 'en').every((x) => !/AISC|under 2\.2/.test(x)), 'an EN project: 50 mm is over 48.4, nothing', tab(his, 'en'));
ok(has(tab({ ...his, pitch: 47 }, 'en'), /Row pitch 47 mm is under 2\.2·d0 = 48\.4 mm/), 'an EN project keeps the EN warning', tab({ ...his, pitch: 47 }, 'en'));
ok(has(tab({ ...his, grade: '8.8', pitch: 47 }), /2\.2·d0 = 48\.4/) && !has(tab({ ...his, grade: '8.8' }), /AISC/), '8.8 bolts with no code chosen: EN');
ok(has(tab({ ...his, grade: 'A490' }), /AISC 360-22 J3\.4/), 'A490: AISC');
ok(!has(tab({ ...his, pitch: 54 }), /J3\.4/), '54 mm: no spacing line');
ok(!has(tab({ boltD: 20, hole: 22, grade: 'A325' }), /AISC 360-22/), 'the default shear tab meets both', tab({}));
// Table J3.4M, M20: 26 mm (EN 1.2 · 22 = 26.4)
ok(has(tab({ edge: 25 }), /a bolt is 25 mm from an edge, under the minimum 26 mm \(AISC 360-22 J3\.5, Table J3\.4M\)/), 'edge 25 under 26', tab({ edge: 25 }));
ok(!has(tab({ edge: 26.2 }), /J3\.5/), '26.2 passes AISC');
ok(has(tab({ edge: 26.2 }, 'en'), /1\.2·d0 = 26\.4/), 'and fails EN');
// J3.6, a 6 mm tab: 12 · 6 = 72 mm to the nearest edge; 24 · 6 = 144 mm along a line (the W16x26 web, 6.35 mm, is thicker)
const far = tab({ tp: 6, edge: 80, pitch: 160, rows: 2, width: 200, eh: 100 });
ok(has(far, /over 72 mm: 12·t, not over 150 mm, t = 6 mm \(AISC 360-22 J3\.6\)/), 'maximum edge distance', far);
ok(has(far, /160 mm apart along a line, over 144 mm: 24·t, not over 300 mm/), 'maximum spacing', far);
ok(!has(tab({ tp: 6, edge: 80, pitch: 160, rows: 2, width: 200, eh: 100 }, 'en'), /AISC/), 'none of it in an EN project');
ok(JSON.stringify(Object.values([16, 20, 22, 24, 27, 30].map((d) => L.minEdgeAISC(d)))) === '[22,26,28,30,34,38]' && L.minEdgeAISC(12) === null, 'Table J3.4M, only the rows given');

// the sample model, before and after: what AISC says of it
const sample = build(S.sampleModel().state).problems.filter((p) => /AISC 360-22/.test(p.text));
console.log('sample model AISC lines: ' + JSON.stringify(sample.map((p) => p.text)));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
