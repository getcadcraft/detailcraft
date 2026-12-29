#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-ifc-import-names.mjs — IFC import: many sizes under one section name, long or short, and a fastener with several bolts in it.
 * DOM-free, invented models only: our own export, changed.
 *   node bin/test-detailcraft-ifc-import-names.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { markParts } = await load('marks.js'), { writeIfc } = await load('ifc.js'), { build } = await load('build.js');
const { importIfc, reportLines } = await load('ifc-import.js'), W = await load('ifc/api.js'), api = new W.IfcAPI();
await api.Init();
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (got === undefined ? '' : ': ' + JSON.stringify(got))); } };
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name} threw: ${e.message}`); } };

const out = (fn) => {
  const m = new Md.Model(Md.starterState('A'));
  m.change('M', fn);
  const b = build(m.state);
  return writeIfc(m.state, b, Object.assign(markParts(b), { footingMark: new Map() }), null, { now: new Date('2026-01-01T00:00:00Z') });
};
const back = (text) => importIfc(W, api, new TextEncoder().encode(text));

// 60 beams, each 1 mm wider than the one before, all under one section name
const N = 60, beams = out((tx) => { for (let i = 0; i < N; i++) tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, i * 500, 0], end: [3000, i * 500, 0] }); });
const named = (name) => { let k = 0; return back(beams.replace(/'W12x26',(#\d+),[\d.]+,/g, (s, p) => `'${name}',${p},${300 + ++k}.,`)); };
for (const len of [3, 30, 33, 34, 40, 60]) await part('a name of ' + len, async () => {
  const name = 'Welded girder of the north side, second floor, all of its sizes'.slice(0, len).trim(), r = await named(name), names = r.state.profiles.map((p) => p.name);
  ok(r.state.members.length === N && new Set(names.map((x) => x.toUpperCase())).size === N && names.every((x) => x.length <= 40 && x.startsWith(name.slice(0, 28))), `${len} letters: ${N} sizes, ${N} names`, names.slice(0, 4));
  ok(r.state.members.every((m) => { const y = m.start[1]; return r.state.profiles.find((p) => p.name === m.profile)?.bf === 301 + y / 500; }), `${len} letters: each beam has its own width`);
  ok(Md.readModel(new Md.Model(r.state).toJSON()).state.profiles.length === N, `${len} letters: saved and opened`);
});
await part('short names', async () => {
  const names = (await named('Own')).state.profiles.map((p) => p.name);
  ok(names.slice(0, 4).join() === 'Own,Own (file),Own (2),Own (3)', 'a short name gives the names it gave', names.slice(0, 4));
});

const bolt = out((tx) => tx.addBolt({ d: 20, length: 50, grade: '8.8', head: [0, 0, 0], axis: [0, 0, 1] }));
/** The fastener with more round bodies: [x, y, z of the start, length, radius?] from the first one's own. */
const more = (places, text = bolt) => {
  let n = Math.max(...[...text.matchAll(/^#(\d+)=/gm)].map((m) => Number(m[1])));
  const lines = [], add = (s) => { lines.push('#' + ++n + '=' + s + ';'); return '#' + n; };
  const prof = text.match(/(#\d+)=IFCCIRCLEPROFILEDEF/)[1], solid = text.match(new RegExp('(#\\d+)=IFCEXTRUDEDAREASOLID\\(' + prof + ',#\\d+,(#\\d+),50\\.\\)'));
  const extra = places.map(([x, y, z, h, r]) => add('IFCEXTRUDEDAREASOLID(' + (r ? add(`IFCCIRCLEPROFILEDEF(.AREA.,$,$,${r}.)`) : prof) + ',' + add('IFCAXIS2PLACEMENT3D(' + add(`IFCCARTESIANPOINT((${x}.,${y}.,${z}.))`) + ',$,$)') + ',' + solid[2] + ',' + h + '.)'));
  return text.replace(",'SweptSolid',(" + solid[1] + '))', ",'SweptSolid',(" + [...extra, solid[1]].join(',') + '))').replace(/ENDSEC;\nEND-ISO/, lines.join('\n') + '\nENDSEC;\nEND-ISO');
};
const heads = (r) => r.state.bolts.map((b) => b.head.map(Math.abs).join()).sort().join('|');
const said = (r, n) => reportLines(r.report).some((l) => l.includes(`fasteners: ${n}.`));
await part('bolts', async () => {
  const four = await back(more([[75, 0, 0, 50], [0, 75, 0, 50], [75, 75, 0, 60]]));
  ok(heads(four) === '0,0,0|0,75,0|75,0,0|75,75,0' && said(four, 4) && four.state.bolts.every((b) => b.d === 20 && b.grade === '8.8') && !four.report.warnings.length, 'four rods in one fastener: four bolts', [heads(four), four.report.warnings]);
  const one = await back(more([[0, 0, -12, 12, 15], [0, 0, 40, 16, 15]]));
  ok(one.state.bolts.length === 1 && one.state.bolts[0].length === 50 && said(one, 1), 'a bolt drawn as head, shank and nut is one', one.state.bolts);
  const loose = await back(more([[0, 0, -12, 9, 15], [0, 0, 60, 16, 15]]));
  ok(loose.state.bolts.length === 1 && !loose.report.warnings.length, 'also with a head and a nut that do not touch the shank', loose.state.bolts.length);
  const foot = await back(more([[0, 0, 50, 60]]).replace(/(IFCAXIS2PLACEMENT3D\(#\d+),\$,\$\)(?![^]*IFCAXIS2PLACEMENT3D)/, (s, a) => `${a},#99998,#99999)`).replace(/ENDSEC;\nEND-ISO/, '#99998=IFCDIRECTION((1.,0.,0.));\n#99999=IFCDIRECTION((0.,1.,0.));\nENDSEC;\nEND-ISO'));
  ok(foot.state.bolts.length === 1 && foot.report.warnings.some((w) => /several bodies/.test(w)), 'an anchor rod with a foot is one, and it is said', [foot.state.bolts.length, foot.report.warnings]);
  const heads4 = await back(more([[75, 0, 0, 50], [75, 0, -12, 12, 15], [0, 0, -12, 12, 15]]));
  ok(heads(heads4) === '0,0,0|0,75,0', 'two bolts with their heads are two', heads(heads4));
  const line = await back(more([[0, 0, 300, 50]]));
  ok(heads(line) === '0,0,0|0,0,300', 'two bolts on one line, one through each flange, are two', heads(line));
  const single = await back(bolt);
  ok(heads(single) === '0,0,0' && said(single, 1) && !single.report.warnings.length, 'one rod is one bolt, as before');
  // several bodies none of which is a round extrusion: still one bolt, but it is said
  const box = await back(more([[75, 0, 0, 50]]).replace(/IFCCIRCLEPROFILEDEF\(([^)]*),[\d.]+\)/g, 'IFCRECTANGLEPROFILEDEF($1,20.,20.)'));
  ok(box.state.bolts.length === 1 && box.report.warnings.some((w) => /several bodies/.test(w)), 'bodies that could not be read are told', [box.state.bolts.length, box.report.warnings]);
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
