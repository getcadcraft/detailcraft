#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-floors-found.mjs — "Find floors" proposes a level only where the members lying in it close a bay. No browser, invented models only.
 *   node bin/test-detailcraft-floors-found.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const AN = await load('analysis.js'), { suggestFloors } = await load('frame/frame-concrete.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

const mem = (id, type, start, end) => ({ id, name: id, type, profile: type === 'column' ? 'W12x50' : 'W16x26', start, end, rotation: 0, material: 'A992' });
const beam = (id, a, b) => mem(id, 'beam', a, b), col = (x, y, z) => mem(`c${x}-${y}`, 'column', [x, y, 0], [x, y, z]);
const st = (members) => ({ name: 't', members, connections: [], profiles: [], plates: [] });
const an = (o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), beamEnds: 'rigid', ...o });
const found = (members) => suggestFloors(AN.frameOf(st(members), an()).model).map((f) => f.z);
const is = (members, want, m) => { const got = found(members); ok(got.join() === want.join(), `${m}: ${got.join(', ') || 'none'} for ${want.join(', ') || 'none'}`); };

const X = [0, 6000], Y = [0, 3000, 6000];
/** Three frames along X, four purlins along Y: the roof goes up from z0 at x = 0 to z1 at x = 6000. */
const roof = (z0, z1) => {
  const z = (x) => z0 + (z1 - z0) * x / 6000;
  return [...X.flatMap((x) => Y.map((y) => col(x, y, z(x)))), ...Y.map((y) => beam('r' + y, [0, y, z0], [6000, y, z1])), ...[0, 2000, 4000, 6000].map((x) => beam('p' + x, [x, 0, z(x)], [x, 6000, z(x)]))];
};
is(roof(4000, 5000), [], 'a sloped roof: each purlin is at a level of its own');
is(roof(4000, 4000), [4000], 'the same roof, level');

const portal = (y, z = 4000) => [col(0, y, z), col(6000, y, z), beam('b' + y, [0, y, z], [6000, y, z])];
const two = [...portal(0), ...portal(5000)], ties = X.map((x) => beam('t' + x, [x, 0, 4000], [x, 5000, 4000]));
is(two, [], 'two frames that nothing joins');
is([...two, ties[0]], [], 'joined along one side only');
is([...two, ...ties], [4000], 'joined along both sides');
is([...portal(0), beam('again', [0, 0, 4000], [3000, 0, 4000])], [], 'two beams on one line are one side, not a bay');
is([...two, ...ties, beam('m1', [0, 0, 2000], [6000, 0, 2000]), ...X.map((x) => beam('g' + x, [x, 0, 500], [x, 5000, 500]))], [4000], 'only the level with a closed bay, not the girts');
is([...two, ...ties, ...[0, 5000].map((y) => beam('g' + y + 'y', [0, y, 2000], [6000, y, 2000])), ...X.map((x) => beam('g' + x, [x, 0, 2000], [x, 5000, 2000]))], [2000, 4000], 'girts round all four walls do close one: a person has to take them out');
is([...two, ...ties, ...X.map((x) => beam('g' + x, [x, 0, 0], [x, 5000, 0])), ...[0, 5000].map((y) => beam('g' + y + 'y', [0, y, 0], [6000, y, 0]))], [4000], 'beams at the feet are no floor');

{ // what the floor did to two frames that nothing joins: the one with the load was held by the other
  const cases = [{ id: 'D', name: 'Push', kind: 'dead', selfWeight: 0, loads: [{ type: 'node', at: [0, 0, 4000], F: [20000, 0, 0, 0, 0, 0] }] }], combos = [{ id: 'D', name: 'D', limit: 'service', factors: [{ case: 'D', f: 1 }] }];
  const sway = (floors) => {
    const { frame, sol } = AN.analyse(st(two), an({ cases, combos, ...(floors.length ? { concrete: { floors } } : {}) })), n = frame.model.nodes.findIndex((q) => q.x === 6000 && q.y === 0 && q.z === 4000), R = Object.values(sol.results)[0];
    return R.u[6 * n];
  };
  const free = sway([]), tied = sway([{ id: 'F1', name: 'F1', z: 4000, w: 0 }]), got = sway(suggestFloors(AN.frameOf(st(two), an()).model));
  console.log(`sway of the loaded frame: ${free.toFixed(3)} mm alone, ${tied.toFixed(3)} mm with a floor at 4000, ${got.toFixed(3)} mm with what is found`);
  ok(tied < 0.99 * free && got === free, `the loaded frame sways as it does alone: ${got} for ${free}`);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
