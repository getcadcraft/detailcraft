#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-hole-face.mjs — a hole on a face the section does not have (left when a member's profile changes) is reported and its part gets
 * no NC file; the holes an angle, a round tube or a stair's plate stringer rightly has are left alone. DOM-free, light.
 *   node bin/test-detailcraft-hole-face.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Nc = await load('nc1.js'), { sampleModel } = await load('sample.js'), { holeGeom } = await load('drawings.js');
const SS = await load('steelstair/steelstair.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const told = (b, id) => b.problems.filter((q) => q.ref === id && /on a face that .* does not have/.test(q.text));
const info = { order: 'o', mark: 'b1', count: 1, phase: '1' };

// a W16x26 with one hole, then another profile: { b, id, part, why }
const changed = (face, profile, was = 'W16x26') => {
  const m = new Md.Model(Md.starterState('T'));
  let id;
  m.change('a', (tx) => { id = tx.addMember({ type: 'beam', profile: was, start: [0, 0, 0], end: [3000, 0, 0] }); tx.addHole(id, { face, x: 500, y: 20, d: 18 }); });   // y 20: on the face of every section used below, the narrowest flange being 66 mm
  ok(told(build(m.state), id).length === 0 || was !== 'W16x26' || face === 'plate', 'before the change: nothing to say about a ' + face + ' hole');
  if (profile !== was) m.change('b', (tx) => tx.updateMember(id, { profile }));
  const b = build(m.state), part = b.byId.get(id);
  return { b, id, part, why: Nc.ncRefusal(part) };
};
for (const [face, profile] of [['top', 'L4x4x1/2'], ['web', 'PL10x200'], ['top', 'PL10x200'], ['bottom', 'PL10x200']]) {
  const r = changed(face, profile);
  ok(told(r.b, r.id).length === 1 && told(r.b, r.id)[0].text.includes(r.part.profileName), `${face} hole, W16x26 to ${profile}: one problem, on the member`);
  ok(/on a face it does not have/.test(r.why || ''), `${face} hole, W16x26 to ${profile}: no NC file, with the reason: ${r.why}`);
}
for (const [face, profile] of [['web', 'L4x4x1/2'], ['bottom', 'L4x4x1/2'], ['web', 'C10x15.3'], ['top', 'C10x15.3'], ['top', 'HSS6x4x1/4'], ['bottom', 'W12x26']]) {
  const r = changed(face, profile);
  ok(told(r.b, r.id).length === 0 && r.why === null && /\bBO\r\n/.test(Nc.writeNc1(r.part, info)), `${face} hole, W16x26 to ${profile}: written, nothing reported: ${r.why}`);
}
{ const r = changed('plate', 'PL10x200', 'PL10x200'); ok(told(r.b, r.id).length === 0 && r.why === null, 'a plate\'s own hole'); }
for (const face of ['web', 'top', 'bottom']) {
  const r = changed(face, 'HSS4.500X0.237');
  ok(told(r.b, r.id).length === 0 && /round HSS\) has holes/.test(r.why || ''), `${face} hole on a round tube: not reported, and refused for the reason it always was`);
}

// the sample frame: connections of every kind it has; nothing reported, every part written as before
const s = build(sampleModel().state);
ok(!s.problems.some((q) => /on a face that/.test(q.text)) && s.parts.every((p) => !/on a face it does not/.test(Nc.ncRefusal(p) || '')), 'the sample frame: no part is named');

// a stair of the generator with plate stringers and bolted treads: its holes are on the plate's face, through its thickness
const m = new Md.Model(Md.starterState('S'));
let st;
m.change('s', (tx) => { st = tx.addStair({ ...SS.defaults(), stringer: 'PL12x250', fix: 'bolt', endCuts: 'square' }); });
const b = build(m.state), str = b.parts.filter((p) => p.stair === st && p.type === 'stringer' && p.holes.length);
ok(str.length >= 2 && str.every((p) => p.profile.kind === 'PL' && Nc.ncRefusal(p) === null), 'plate stringers with tread holes are written: ' + str.length);
ok(str.every((p) => p.holes.every((h) => { const g = holeGeom(p, h); return Math.abs(g.axis[2]) < 1e-9 && g.t === 12; })), 'their holes run level, through the 12 mm of the plate');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
