#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-live-model.mjs — a live session and the file it is about: another file opened meanwhile, what an edit carries, a teacher looking in. Invented models only.
 *   node bin/test-detailcraft-live-model.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const source = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;   // the class room's sealing, as the page's import map has it
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true }; const m = /^@noble\\/(\\w+)\\/(.*)$/.exec(s); return m ? { url: '${VENDOR}/noble-' + m[1] + '/2.4.0/' + m[2], format: 'module', shortCircuit: true } : n(s, c); }`));

(await load('i18n.js')).init({ strings: JSON.parse(source('lang/en.json')) });
const Md = await load('model.js');
const PS = await load('plantsteel/plantsteel.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const model = (name = 'Sample') => new Md.Model(Md.starterState(name));
const wire = (L) => { const sent = []; L.bind({ c: 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }); return sent; };

await part('another file during a session', async () => {
  const { createLive } = await load('live.js'), a = model('One'), b = model('Two'); let open = a;
  const L = createLive(() => open); wire(L); open = b;
  L.apply([{ o: 'put', path: ['name'], v: 'From the session' }], 'remote');
  eq([a.state.name, b.state.name], ['From the session', 'Two'], 'what comes in late stays in the model of the session');
  const { leaveSession } = await load('live-session.js'), calls = [], c = (role) => ({ role, final: false, end: () => calls.push('end'), leave() { calls.push('leave'); this.final = true; } }), h = c('host'), g = c('editor');
  leaveSession(h); leaveSession(h); leaveSession(g);
  eq(calls, ['end', 'leave', 'leave'], 'the host ends it for everyone, anyone else leaves');
  const src = source('detailcraft.js'), set = src.slice(src.indexOf('function setModel(m) {')), ask = src.slice(src.indexOf('async function confirmDiscard()'));
  ok(set.indexOf('leaveSession(') > 0 && set.indexOf('leaveSession(') < set.indexOf('ST.model = m'), 'the session is over before the model changes');
  ok(ask.indexOf("tr('live.cr.noopen')") > 0 && ask.indexOf("tr('live.cr.noopen')") < ask.indexOf('leaveSession(session)') && ask.indexOf('leaveSession(session)') < ask.indexOf('ST.model.dirty'), 'and it is asked first');
});
await part('what a session carries', async () => {
  const { createLive } = await load('live.js'), PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const place = (m) => m.change('pic', (tx) => { (tx.s.pictures ||= []).push({ id: 'i900', name: 'plan', hash: m.pictureSrcs.put(PNG), x: 0, y: 0, z: 0, px: [1, 1], mmPerPx: 10, opacity: 0.5 }); });
  const saved = (m) => { const r = new Md.Model(); r.load(m.toJSON()); return (r.state.pictures || []).length; };
  const a = model(); place(a); const b = model(); createLive(() => b).load(createLive(() => a).snapshot());
  eq(saved(b), 1, 'who joins saves the reference picture too');
  const c = model(), C = createLive(() => c), d = model(), D = createLive(() => d); D.load(C.snapshot()); const sent = wire(C); place(c);
  for (const s of sent) { ok(!D.validate(s.ops), 'a picture placed during the session is let in'); D.apply(s.ops, 'remote'); }
  eq(saved(d), 1, 'and arrives with its image');
  // an edit is 1 MB at most: 500 000 characters of image go with a small one, not with one that has 200 000 of its own
  const big = (n) => PNG + 'A'.repeat(500000 - PNG.length - 4 * n);
  for (const [n, own, goes] of [[0, 0, true], [1, 200000, false]]) {
    const f = model(), out = wire(createLive(() => f)); f.change('pic', (tx) => { if (own) tx.s.regs = 'x'.repeat(own); (tx.s.pictures ||= []).push({ id: 'i900', name: 'plan', hash: f.pictureSrcs.put(big(n)), x: 0, y: 0, z: 0, px: [1, 1], mmPerPx: 10, opacity: 0.5 }); });
    const size = JSON.stringify(out[0].ops).length;
    ok(size > 500000 === goes && size < 700000 && out[0].ops.some((op) => op.path?.[0] === 'pictures'), `an edit with ${own} characters of its own is sent with ${size} in all`);
  }
  // ids: this person's block starts at 1 000 000; a pipe rack record there already has 1 000 005
  const e = model(), E = createLive(() => e); e.state.plant = [{ id: 'w1000005', kind: 'rack', rec: PS.clean(PS.defaults('rack')), phase: 1 }]; wire(E);
  ok(e.state.seq > 1000005, 'the next number is past every one in use: ' + e.state.seq);
});
await part('an edit that is not one', async () => {
  const { createLive } = await load('live.js'), m = model(), L = createLive(() => m), op = { o: 'put', path: ['__proto__', 'spoiled'], v: 'yes' };
  wire(L);
  let r; try { r = L.validate([op]); } catch (e) { r = 'threw ' + e.message; } delete Object.prototype.spoiled;
  eq(r, 'invalid', 'the host refuses it');
  L.apply([op], 'remote'); const got = 'spoiled' in {}; delete Object.prototype.spoiled;
  ok(!got, 'and nothing outside the model is written');
});
await part('looking in on a student', () => {
  const src = source('live-classroom.js');
  ok(src.indexOf('globalThis.ccClassLookIn = { room') < src.indexOf('inner.load(cp.snap'), 'the app knows it is looking before the student\'s file comes in');
  ok(/client\.on\('status'[^\n]*client\.final && mode === 'host'\) backToClassSilently/.test(src), 'a teacher who leaves meanwhile gets the own file back');
  const app = source('detailcraft.js');
  for (const f of ['async function saveModel() {', 'async function saveOlder() {']) ok(app.slice(app.indexOf(f)).split('\n')[1].includes('lookingIn()'), f + ' does not write the student\'s file over the teacher\'s');
  ok(app.slice(app.indexOf('function refreshAutosave() {')).split('\n')[1].includes('ccClassLookIn'), 'nor does autosave');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
