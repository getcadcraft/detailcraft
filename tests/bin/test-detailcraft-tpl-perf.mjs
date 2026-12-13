#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tpl-perf.mjs: FX.1102. Applying a connection template to about 1,900 joints took about 60 seconds: planUse (conn-templates.js)
 * looked the joint of every connection up with a scan of the whole model (findJoints, once per connection). It must read the joints once.
 * DOM-free. A 32 x 32 grid of columns with a beam to the next column in x (1,900 end plate joints), planUse for all of them under 5 s,
 * and the same answers as the one-at-a-time way for a sample.
 *   node bin/test-detailcraft-tpl-perf.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), Tp = await load('conn-templates.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

const m = new Md.Model(Md.starterState('S'));
const N = 32;
m.change('frame', (tx) => {
  const cols = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) cols.push(tx.addMember({ type: 'column', profile: 'W12x50', start: [i * 6000, j * 6000, 0], end: [i * 6000, j * 6000, 4000] }));
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N; j++) tx.addMember({ type: 'beam', profile: 'W16x26', start: [i * 6000, j * 6000, 4000], end: [(i + 1) * 6000, j * 6000, 4000] });
});
const ids = m.change('ep', (tx) => {
  const out = [];
  for (const b of m.state.members.filter((x) => x.type === 'beam')) {
    for (const end of ['start', 'end']) {
      const col = m.state.members.find((x) => x.type === 'column' && Math.abs(x.start[0] - b[end][0]) < 1 && Math.abs(x.start[1] - b[end][1]) < 1);
      if (col) try { out.push(tx.addConnection({ type: 'endplate', beam: b.id, end, column: col.id })); } catch { /* none */ }
    }
  }
  return out;
});
ok(ids.length >= 1900, 'about 1,900 end plate joints made: ' + ids.length);
const tpl = Tp.cleanTemplate({ name: 't', type: 'endplate', params: { tp: 20, cstSides: 2 } });
const t0 = performance.now();
const plan = Tp.planUse(m.state, tpl, ids);
const sec = (performance.now() - t0) / 1000;
ok(sec < 5, 'planUse for ' + ids.length + ' joints in ' + sec.toFixed(1) + ' s (under 5 s)');
ok(plan.set.length + plan.skipped.length === ids.length, 'every joint answered');
// the same answer as one at a time
const one = Tp.planUse(m.state, tpl, [ids[7]]);
const inBig = plan.set.find((s) => s.id === ids[7]);
ok(!!inBig && JSON.stringify(inBig) === JSON.stringify(one.set[0]), 'a joint planned alone and among all has the same plan');
console.log(`detailcraft tpl perf: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
