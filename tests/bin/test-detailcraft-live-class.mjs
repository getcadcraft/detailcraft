#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The class room of a live session (live-classroom.js): a student's work reaches the teacher and nobody else, and undo works in one's own file. A teacher
 *  and two students with the app's own Model, adapter, client and class room; between them a relay in memory that hands every edit to everyone, as the
 *  session's server does. It is not that server: it refuses only what the host's window refuses.
 *  Run: node bin/test-detailcraft-live-class.mjs */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(REPO, 'public_html/assets/apps/detailcraft/dev');
await import('../tools/live-crypto/node-hook.mjs');   // the sealing's libraries, as the page's import map has them
const mod = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Model, starterState } = await mod('model.js'), { createLive } = await mod('live.js'), { LiveClient, pack, unpack } = await mod('live-client.js');
const { attachClassroom } = await mod('live-classroom.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };

/** A session, the first name its host. Everyone starts with a file of their own: one beam, of the profile given. */
function session(files) {
  const jobs = [], at = new Map();
  let q = 0;
  const send = (c, m) => { const b = pack(m); jobs.push(() => at.get(c).h.message(b)); };
  const inside = (but) => [...at.keys()].filter((c) => at.get(c).in && c !== but);
  const people = Object.entries(files).map(([name, profile], i) => {
    const c = i + 1, m = new Model(starterState(name)), got = [];
    m.change('b', (tx) => { tx.addMember({ type: 'beam', profile, start: [0, 0, 4000], end: [6000, 0, 4000] }); });
    const live = createLive(() => m);
    const transport = (h) => { at.set(c, { h, name, role: i ? 'editor' : 'host', got }); jobs.push(() => h.open()); return { close() {}, send: (b) => { const x = unpack(b); jobs.push(() => take(c, x)); } }; };
    const client = new LiveClient({ adapter: live, transport, name, secure: false, now: () => 0, setTimeout: () => 0, clearTimeout() {}, schedule: (f) => jobs.push(f) });
    live.bind(client);
    const room = attachClassroom(client, {}, { ui: false, timers: { set: () => 0, clear() {} }, thumb: async () => null }).api;
    client.connect();
    return { c, m, live, client, room, got };
  });
  /** Let in: the host at once, anyone else when the host says so. */
  function letIn(c) {
    const w = at.get(c); w.in = true;
    send(c, { t: 'welcome', q, b: { c, role: w.role, prefix: 'p' + c, token: 't', session: 's', catchup: c === 1 ? 'none' : 'snapshot', peers: inside().map((k) => ({ c: k, name: at.get(k).name, role: at.get(k).role })) } });
    for (const k of inside(c)) send(k, { t: 'peer', b: { c, name: w.name, role: w.role, state: 'in' } });
    if (c !== 1) send(1, { t: 'snapreq', b: { for: c } });
  }
  function take(c, x) {
    if (x.t === 'hello') return c === 1 ? letIn(c) : send(c, { t: 'waiting' });
    if (x.t === 'snap') return send(x.b.for, { t: 'snap', q: x.b.q, b: { ...x.b, i: 0, of: 1 } });
    if (x.t === 'presence') return inside(c).forEach((k) => send(k, { t: 'presence', b: { peers: { [c]: x.b } } }));
    if (x.t !== 'edit') return undefined;
    const no = people[0].client.adapter.validate(x.b.ops);
    if (no) return send(c, { t: 'refuse', n: x.n, b: { n: x.n, reason: no } });
    q++;
    for (const k of inside()) { if (k !== c) at.get(k).got.push(x.b); send(k, { t: 'commit', q, b: { c, n: x.n, label: x.b.label, ops: x.b.ops, touched: x.b.touched } }); }
    return undefined;
  }
  /** Until nothing moves any more. */
  const go = async () => { for (let still = 0; still < 4; still++) { while (jobs.length) { still = 0; jobs.shift()(); } await new Promise((r) => setTimeout(r, 5)); } };
  return { people, go, letIn };
}
/** A class with everybody in it. */
async function classOf(files) {
  const s = session(files), [T, ...students] = s.people;
  await s.go(); await T.room.start(); await s.go();
  for (const x of students) { s.letIn(x.c); await s.go(); await Promise.all([x.room.accept(), s.go()]); await s.go(); }
  return s;
}
const set = (w, profile, i = 0) => w.m.change('to ' + profile, (tx) => { tx.updateMember(w.m.state.members[i].id, { profile }); });
const add = (w, profile) => w.m.change('add ' + profile, (tx) => { tx.addMember({ type: 'beam', profile, start: [0, 3000, 0], end: [6000, 3000, 0] }); });
const profs = (w) => w.m.state.members.map((x) => x.profile).join();
const readable = (w) => w.got.filter((b) => b.ops.some((o) => o.op !== 'cls')).length;   // edits of others this window got and can read
const says = (w, word) => w.got.some((b) => Buffer.from(pack(b)).toString('latin1').includes(word));
/** What the teacher holds of a student's file: the copy and the edits after it, put in a model. */
function copyOf(T, w) {
  const x = T.room.store.copy('s' + w.c), m = new Model(starterState('copy')), live = createLive(() => m);
  if (!x) return 'none';
  live.load(x.snap); for (const ops of x.ops) live.apply(ops, 'remote');
  return profs({ m });
}
const FILES = { Teacher: 'W12X40', Ana: 'W14X90', Ben: 'W16X31' };

await part('one at a time', async () => {
  const { people: [T, a, b], go } = await classOf(FILES);
  ok(T.room.mode === 'host' && a.room.mode === 'in' && b.room.mode === 'in', 'the class is on', [T.room.mode, a.room.mode, b.room.mode]);
  ok(profs(a) === 'W14X90' && profs(b) === 'W16X31' && copyOf(T, a) === 'W14X90', 'each has the own file, and the teacher a copy', [profs(a), profs(b), copyOf(T, a)]);
  set(a, 'W18X35'); await go(); add(a, 'W21X44'); await go(); set(T, 'W24X55'); await go();
  ok(b.got.length > 0 && !readable(b) && !says(b, 'W18X35') && !says(b, 'W21X44') && !says(b, 'W24X55'), "the other student gets nothing readable of Ana's work or the teacher's", [b.got.length, readable(b)]);
  ok(!readable(a) && !readable(T), 'nor does anyone else', [readable(a), readable(T)]);
  ok(copyOf(T, a) === 'W18X35,W21X44', "the teacher has Ana's work", copyOf(T, a));
  // undo and redo in the own file
  ok(a.m.canUndo && a.m.undo() === 'add W21X44' && a.m.undo() === 'to W18X35' && !a.m.canUndo && a.m.undo() === null, 'a student undoes both steps and no more');
  await go(); ok(profs(a) === 'W14X90' && copyOf(T, a) === 'W14X90', 'in the own file and in the copy', [profs(a), copyOf(T, a)]);
  ok(a.m.redo() === 'to W18X35' && a.m.redo() === 'add W21X44' && !a.m.canRedo, 'and brings them again');
  await go(); ok(profs(a) === 'W18X35,W21X44' && copyOf(T, a) === profs(a), 'in both', [profs(a), copyOf(T, a)]);
  ok(T.m.undo() === 'to W24X55' && profs(T) === 'W12X40', 'the teacher undoes in the own file', profs(T));
  await go(); ok(!readable(a) && !readable(b) && !readable(T), 'undo and redo are not readable either', [readable(a), readable(b), readable(T)]);
});
await part('before joining', async () => {
  const s = session(FILES), { people: [T, a, b], go, letIn } = s;
  await go(); set(T, 'W24X55'); await go(); await T.room.start(); await go();
  letIn(3); await go(); await Promise.all([b.room.accept(), go()]);
  set(a, 'W18X35');                                                              // while the teacher has not let her in
  letIn(2); await go(); add(a, 'W21X44'); await go();                            // while she reads the notice
  ok(a.room.mode === 'pending' && !readable(b) && !readable(T) && copyOf(T, a) === 'none', 'nothing of a student goes out before joining', [a.room.mode, readable(b), readable(T)]);
  await Promise.all([a.room.accept(), go()]); await go();
  ok(profs(a) === 'W18X35,W21X44' && copyOf(T, a) === profs(a), 'and all of it reaches the teacher then', [profs(a), copyOf(T, a)]);
  // the teacher's own steps from before the class: undo while looking in sends nothing of them
  await T.room.lookIn('s2'); T.m.undo(); await go();
  ok(!readable(a) && !readable(b) && profs(T) === profs(a), "undo while looking in does not send the teacher's own work", [readable(a), readable(b), profs(T)]);
  T.room.backToClass(); ok(profs(T) === 'W24X55', "and the teacher's file comes back", profs(T));
});
await part('an ordinary session', async () => {
  const { people: [T, a], go, letIn } = session({ Teacher: 'W12X40', Ana: 'W14X90' });
  await go(); a.m.change('column', (tx) => { tx.addMember({ type: 'column', profile: 'W10X49', start: [0, 0, 0], end: [0, 0, 4000] }); });
  letIn(2); await go();
  ok(T.live.hash() === a.live.hash() && profs(T).includes('W10X49') && !a.client.pending.length, 'what was drawn while waiting to be let in goes out once', [profs(T), profs(a)]);
  set(T, 'W18X35'); await go(); ok(profs(a) === profs(T), 'edits are shared', [profs(a), profs(T)]);
  T.m.undo(); await go(); ok(profs(a) === profs(T) && profs(T).startsWith('W12X40'), 'and undone', [profs(a), profs(T)]);
});
await part('both at once while helping', async () => {
  const { people: [T, a, b], go } = await classOf(FILES);
  add(a, 'W21X44'); await go(); await T.room.lookIn('s2'); T.room.helpOn('s2'); await go();
  set(b, 'W10X33'); set(a, 'W18X35', 1); set(T, 'W24X55'); await go();
  ok(profs(a) === 'W24X55,W18X35' && profs(T) === profs(a), 'edits that cross are in both windows', [profs(a), profs(T)]);
  a.m.undo(); T.m.undo(); await go(); ok(profs(a) === 'W14X90,W21X44' && profs(T) === profs(a), 'and undone in both', [profs(a), profs(T)]);
  set(a, 'W8X31'); set(T, 'W14X74'); await go(); ok(profs(a) === profs(T) && profs(a) === 'W14X74,W21X44', 'on one piece the later one stays, in both', [profs(a), profs(T)]);
  set(T, 'W12X40', 1); T.room.helpOff(); add(a, 'W10X49'); await go();            // helping stops with an edit of each unanswered
  ok(copyOf(T, a) === profs(a) && profs(a) === 'W14X74,W12X40,W10X49', 'the copy is the file again when helping stops', [copyOf(T, a), profs(a)]);
  T.m.undo(); await go(); ok(profs(a) === 'W14X74,W12X40,W10X49', "and undo does not reach the student's file any more", profs(a));
});
await part('helping', async () => {
  const { people: [T, a, b], go } = await classOf(FILES);
  for (const p of ['W18X35', 'W14X74', 'W21X44', 'W10X33']) set(a, p);
  a.m.undo(); set(b, 'W16X40'); await go();
  await T.room.lookIn('s2'); set(T, 'W8X31'); await go();
  ok(profs(T) === 'W21X44' && profs(a) === 'W21X44', 'looking in is read-only', [profs(T), profs(a)]);
  T.room.helpOn('s2'); await go();
  a.m.undo(); await go(); ok(profs(a) === 'W21X44', 'undo with the teacher there does not bring back what was undone before', profs(a));
  set(T, 'W24X55'); await go(); ok(profs(a) === 'W24X55' && a.room.helper, "the teacher's edit is in the student's file", profs(a));
  T.m.undo(); await go(); ok(profs(a) === 'W21X44' && profs(T) === 'W21X44', 'and undone there', [profs(a), profs(T)]);
  set(b, 'W10X49'); await go();   // Ben's second edit has the number of Ana's second
  ok(profs(a) === 'W21X44' && profs(T) === 'W21X44', "another student's edit leaves it alone", [profs(a), profs(T)]);
  T.m.change('turn', (tx) => { tx.updateMember(T.m.state.members[0].id, { rotation: 90 }); }); await go();
  T.room.helpOff(); await go();
  T.m.undo(); await go(); ok(a.m.state.members[0].rotation === 90, 'after helping, undo in the teacher\'s window changes nothing there', a.m.state.members[0].rotation);
  a.m.undo(); await go(); ok(a.m.state.members[0].rotation === 90, "nor does the student's take the teacher's edit away", a.m.state.members[0].rotation);
  set(a, 'W18X35'); await go(); a.m.undo(); await go();
  ok(profs(a) === 'W21X44' && a.m.state.members[0].rotation === 90 && copyOf(T, a) === 'W21X44', 'what the student does next is undone', [profs(a), copyOf(T, a)]);
  T.room.backToClass(); ok(profs(T) === 'W12X40', "the teacher's file comes back", profs(T));
  ok(!says(b, 'W18X35') && !says(b, 'W24X55') && !readable(b) && !readable(a), 'nothing of it is readable to the others', [readable(b), readable(a)]);
});
console.log(`live, class room: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
