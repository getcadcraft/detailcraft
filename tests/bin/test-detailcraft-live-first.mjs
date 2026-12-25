#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Studio Live: two people who each add the first spot weld, or keep the first mark, both keep theirs. Two windows with the app's own Model and adapter;
 *  the session between them is the few lines of `window2` (own edits are taken back, everyone's put on in one order, as live-client.js does).
 *  Run: node bin/test-detailcraft-live-first.mjs */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(REPO, 'public_html/assets/apps/detailcraft/dev');
const mod = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Model, starterState } = await mod('model.js');
const { createLive } = await mod('live.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };

const base = new Model(starterState('t'));
base.change('column and plate', (tx) => {
  const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] });
  tx.setAttach([tx.addMember({ type: 'plate', profile: 'PL12x120', position: 'middle', start: [-140, 64, 2000], end: [140, 64, 2000], rotation: 0 })], c, 6);
});
const plate = base.state.members[1].id, START = JSON.stringify(base.state);

/** One person's window: number c in the session. `sent` = the edits not yet in the common order. */
function window2(c, start = START) {
  const m = new Model(JSON.parse(start)), live = createLive(() => m), sent = [];
  const client = { c, undoStack: [], redoStack: [], pending: [], on: () => {}, canUndo: () => false, canRedo: () => false, localChange: (e) => sent.push(JSON.parse(JSON.stringify(e))) };
  live.bind(client);
  return { m, live, sent };
}
/** What everyone did at the same moment, in one order, for all; returns the edits with their inverse as of when they went in. */
function meet(...ws) {
  const all = ws.flatMap((w) => w.sent.map((e) => ({ ...e, by: w })));
  for (const w of ws) for (const e of w.sent.splice(0).reverse()) w.live.apply(e.inverse);
  for (const e of all) for (const w of ws) { if (w === e.by) e.inverse = w.live.invert(e.ops); w.live.apply(e.ops); }
  return all;
}
const alike = (a, b) => a.live.hash() === b.live.hash();
const names = (w) => (w.m.state.spotWelds || []).map((x) => x.name).sort().join();
const kept = (w) => (w.m.state.keptMarks || []).map((x) => x.id).sort().join();
const weld = (w, name, x) => w.m.change('weld', (tx) => tx.addSpotWelds([{ p: [x, 64, 2000], on: plate, name }]));
const keep = (w, m) => w.m.change('keep', (tx) => tx.keepMarks([{ id: 'part:' + m, m, p: 'b', s: '0123456789ABCDEF', ids: ['m1'] }]));

{   // the first weld
  const a = window2(1), b = window2(2), before = a.live.hash();
  weld(a, 'S1', 0); weld(b, 'S2', 50);
  const [first] = meet(a, b);
  ok(names(a) === 'S1,S2' && names(b) === 'S1,S2', 'two people put the first weld: both are kept, in both windows', [names(a), names(b)]);
  ok(alike(a, b), 'the two windows hold the same model');
  for (const w of [a, b]) w.live.apply(first.inverse);   // the first person's own undo
  ok(names(a) === 'S2' && names(b) === 'S2' && alike(a, b), 'undoing the first one leaves the other', [names(a), names(b)]);
  a.m.change('all off', (tx) => tx.removeSpotWelds(null)); meet(a, b);
  ok(!('spotWelds' in a.m.state) && !('spotWelds' in b.m.state) && a.live.hash() === before && alike(a, b), 'with none left the model is as it was before the first', b.m.state.spotWelds);
}
{   // the last weld taken away while another is put
  const a = window2(1), b = window2(2);
  weld(a, 'S1', 0); meet(a, b);
  a.m.change('all off', (tx) => tx.removeSpotWelds(null)); weld(b, 'S2', 50); meet(b, a);
  ok(names(a) === 'S2' && names(b) === 'S2' && alike(a, b), 'the weld put while the last one was taken away stays', [names(a), names(b)]);
}
{   // kept marks
  const a = window2(1), b = window2(2);
  keep(a, 'b1'); keep(b, 'b2'); meet(a, b);
  ok(kept(a) === 'part:b1,part:b2' && kept(b) === kept(a) && alike(a, b), 'two people keep the first mark: both are kept', [kept(a), kept(b)]);
  a.m.change('free', (tx) => tx.releaseMarks()); meet(a, b);
  ok(!('keptMarks' in b.m.state) && alike(a, b), 'marks let go are let go in both', b.m.state.keptMarks);
}
{   // a window on the build before sends the whole list
  const a = window2(1);
  a.live.apply([{ o: 'put', path: ['spotWelds'], v: [{ id: 'q9', p: [0, 64, 2000], on: plate, name: 'S9' }] }]);
  ok(names(a) === 'S9', 'the whole list, as an older window sends it, is still read');
}
console.log(`live, first of a list: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
