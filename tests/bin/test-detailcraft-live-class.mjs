#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The class room of a live session (live-classroom.js): a student's work reaches the teacher and nobody else, and undo works in one's own file. A teacher
 *  and two students with the app's own Model, adapter, client and class room; between them a relay in memory that hands every edit to everyone, as the
 *  session's server does. It is not that server: it refuses only what the host's window refuses.
 *  Run: node bin/test-detailcraft-live-class.mjs */
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(REPO, 'public_html/assets/apps/detailcraft/dev');
// the sealing's libraries, as the page's import map has them: "@noble/<pkg>/<file>" → assets/vendor/noble-<pkg>/current/<file>
const VENDOR = pathToFileURL(path.join(REPO, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) { const m = /^@noble\\/(curves|hashes|ciphers)\\/(.+)$/.exec(s); return m ? { url: '${VENDOR}/noble-' + m[1] + '/current/' + m[2], shortCircuit: true } : next(s, c); }`));
const mod = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Model, starterState } = await mod('model.js'), { createLive } = await mod('live.js'), { LiveClient, pack, unpack } = await mod('live-client.js');
const { attachClassroom } = await mod('live-classroom.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };

/** A session, the first name its host. Everyone starts with a file of their own: one beam, of the profile given. `look`: who may only look. */
function session(files, look = []) {
  const jobs = [], at = new Map(), log = [], late = new Set();   // late: whose presence is still on its way
  let q = 0, saved = { q: 0, hash: '' };
  const s = { refuse: null };                                    // refuse: whose edits the server refuses now
  const send = (c, m) => { const b = pack(m); jobs.push(() => at.get(c).h.message(b)); };
  const inside = (but) => [...at.keys()].filter((c) => at.get(c).in && c !== but);
  const people = Object.entries(files).map(([name, profile], i) => {
    const c = i + 1, m = new Model(starterState(name)), got = [];
    m.change('b', (tx) => { tx.addMember({ type: 'beam', profile, start: [0, 0, 4000], end: [6000, 0, 4000] }); });
    const live = createLive(() => m);
    const transport = (h) => { at.set(c, { h, name, role: !i ? 'host' : look.includes(name) ? 'viewer' : 'editor', got, told: [] }); jobs.push(() => h.open()); return { close() {}, send: (b) => { const x = unpack(b); x.no = x.t === 'edit' && s.refuse?.(c); jobs.push(() => take(c, x)); } }; };
    const client = new LiveClient({ adapter: live, transport, name, secure: false, now: () => 0, setTimeout: () => 0, clearTimeout() {}, schedule: (f) => jobs.push(f) });
    live.bind(client);
    const room = attachClassroom(client, {}, { ui: false, timers: { set: () => 0, clear() {} }, thumb: async () => null }).api;
    client.connect();
    return { c, m, live, client, room, got };
  });
  const commit = (k, x) => { if (k !== x.b.c) at.get(k).got.push(x.b); send(k, x); };
  /** Let in: the host at once, anyone else when the host says so. Who comes with the file the host saved last (`hash`) gets the edits since, and no snapshot. */
  function letIn(c, hash = '') {
    const w = at.get(c), same = !!hash && hash === saved.hash; w.in = true;
    send(c, { t: 'welcome', q, b: { c, role: w.role, prefix: 'p' + c, token: 't', session: 's', catchup: c === 1 ? 'none' : same ? 'log' : 'snapshot', saved, peers: inside().map((k) => ({ c: k, name: at.get(k).name, role: at.get(k).role })) } });
    for (const k of inside(c)) send(k, { t: 'peer', b: { c, name: w.name, role: w.role, state: 'in' } });
    if (same) log.filter((x) => x.q > saved.q).forEach((x) => commit(c, x)); else if (c !== 1) send(1, { t: 'snapreq', b: { for: c } });
  }
  function take(c, x) {
    if (x.t === 'hello') return c === 1 ? letIn(c) : send(c, { t: 'waiting' });
    if (x.t === 'snap') return send(x.b.for, { t: 'snap', q: x.b.q, b: { ...x.b, i: 0, of: 1 } });
    if (x.t === 'save') { saved = x.b; return undefined; }
    if (x.t === 'presence') { at.get(c).told.push(x.b); return late.has(c) ? undefined : comes(c); }
    if (x.t !== 'edit') return undefined;
    const no = x.no ? 'changed' : at.get(c).role === 'viewer' ? 'role' : people[0].client.adapter.validate(x.b.ops);
    if (no) return send(c, { t: 'refuse', n: x.n, b: { n: x.n, reason: no } });
    log.push({ t: 'commit', q: ++q, b: { c, n: x.n, label: x.b.label, ops: x.b.ops, touched: x.b.touched } });
    return inside().forEach((k) => commit(k, log.at(-1)));
  }
  /** What someone last said of himself reaches the others. */
  function comes(c) { late.delete(c); const b = at.get(c).told.at(-1); if (b) for (const k of inside(c)) send(k, { t: 'presence', b: { peers: { [c]: b } } }); }
  /** The host says what someone may do from now on. */
  const role = (c, r) => { at.get(c).role = r; for (const k of inside()) send(k, { t: 'peer', b: { c, role: r, state: 'role' } }); };
  /** Until nothing moves any more. */
  const go = async () => { for (let still = 0; still < 4; still++) { while (jobs.length) { still = 0; jobs.shift()(); } await new Promise((r) => setTimeout(r, 5)); } };
  return Object.assign(s, { people, go, letIn, late, comes, role, told: (c) => at.get(c).told, send });
}
/** A class with everybody in it. */
async function classOf(files, look) {
  const s = session(files, look), [T, ...students] = s.people;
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
  await go(); a.m.undo(); set(b, 'W16X40'); await go();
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
await part('with the file the host saved', async () => {
  for (const cls of [true, false]) {
    const s = session(FILES), { people: [T, a, b], go, letIn } = s; await go(); T.client.savedFile('first'); await go(); set(T, 'W24X55'); await go();
    if (cls) await T.room.start(); await go(); letIn(2, 'first'); await go();
    ok(says(a, 'W24X55') === !cls && profs(a) === (cls ? 'W14X90' : 'W24X55'), cls ? 'what the teacher changed before the class goes to nobody' : 'in an ordinary session the edits since come', [readable(a), profs(a)]);
    if (cls) await Promise.all([a.room.accept(), go()]); else T.client.setPresence({ at: 1 }); await go(); a.room.tick(); await go();
    T.client.savedFile('later'); await go(); set(b, 'W18X35'); s.late.add(1); letIn(3, 'later'); await go(); add(b, 'W21X44'); await go();   // saved again, and given out
    const before = readable(a); b.room.tick(); await go(); s.comes(1); await go(); b.room.tick(); await go();
    if (!cls) { ok(!b.client.pending.length && profs(T).includes('W21X44') && profs(a) === profs(T), 'edits go out once it is known that this is no class', [b.client.pending.length, profs(T)]); continue; }
    ok(b.room.mode === 'pending' && !before && !readable(a) && !readable(T), 'nothing goes out before it is known that this is a class', [b.room.mode, before, readable(a)]);
    await Promise.all([b.room.accept(), go()]); await go(); ok(copyOf(T, b) === 'W18X35,W21X44', 'and the teacher has it after joining', copyOf(T, b));
  }
  const s = session({ Teacher: 'W12X40', Ana: 'W14X90' }), [T, a] = s.people; await s.go(); T.client.savedFile('first'); await s.go(); set(a, 'W18X35'); s.letIn(2, 'first'); await s.go();
  for (let k = 0; k < 3; k++) a.room.tick(); await s.go(); ok(!a.client.pending.length && profs(T) === 'W18X35', 'nor are they held for ever when the host says nothing', [a.client.pending.length, profs(T)]);
});
await part('what an edit touches, while helping', async () => {
  const { people: [T, a, b], go } = await classOf(FILES), turn = () => a.m.change('turn', (tx) => { tx.updateMember(a.m.state.members[0].id, { rotation: 90 }); });
  await T.room.lookIn('s2'); T.room.helpOn('s2'); await go(); set(T, 'W24X55'); set(a, 'W18X35'); turn(); await go();
  ok(!says(b, 'members') && !says(b, 'profile') && !says(b, 'rotation'), 'the others are not told the piece nor the property', b.got.at(-1).touched);
  set(T, 'W14X74'); await go(); const skipped = []; a.client.on('undo-skipped', (x) => skipped.push(x.reason)); a.m.undo(); await go(); a.m.undo(); await go();
  ok(profs(a) === 'W14X74' && profs(T) === 'W14X74' && a.m.state.members[0].rotation === 0 && skipped.join() === 'changed', 'and undo still knows that the teacher changed the same thing since', [profs(a), a.m.state.members[0].rotation, skipped]);
});
await part('keys', async () => {
  const s = session(FILES), { people: [T, a, b], go, letIn } = s; await go(); await T.room.start(); await go();
  let done = null; a.room.on('notice', () => { done = Promise.all([a.room.accept(), a.room.accept()]); }); letIn(2); await go(); await done; await go();
  ok(new Set(s.told(2).map((p) => p.cls?.pk).filter(Boolean)).size === 1 && copyOf(T, a) === 'W14X90', 'who joins at once, and clicks twice, has one key', copyOf(T, a));
  s.late.add(3); letIn(3); await go(); await Promise.all([b.room.accept(), go()]); await go(); set(b, 'W10X33'); await go(); s.comes(3); await go(); add(b, 'W8X31'); await go(); T.room.tick(); await go();
  ok(copyOf(T, b) === 'W10X33,W8X31', 'what waited for the key goes in before what came after it', copyOf(T, b));
  const said = s.told(2).length; T.client.presence.delete(2); s.send(2, { t: 'peer', b: { c: 1, state: 'in', role: 'host' } }); await go(); set(a, 'W18X35'); await go();   // the teacher was away and knows nobody's key
  ok(s.told(2).length > said && copyOf(T, a) === 'W18X35', 'who is in says the key again when the teacher comes back', [said, s.told(2).length, copyOf(T, a)]);
  const x = T.room.store.rooms.get('s2'); x.wantSnap = true; x.asked = Date.now() - 6000; T.room.tick(); await go(); ok(!x.wantSnap, 'a missing copy is asked for without waiting for an edit');
});
await part("the teacher's key comes late", async () => {
  const s = session({ Teacher: 'W12X40', Ana: 'W14X90' }), [T, a] = s.people; await s.go(); await T.room.start(); await s.go(); s.late.add(1); s.letIn(2); await s.go();
  await a.room.accept(); await s.go(); ok(copyOf(T, a) === 'none', 'no copy yet'); s.comes(1); await s.go(); a.room.tick(); await s.go(); ok(copyOf(T, a) === 'W14X90', 'the first copy goes when it is there', copyOf(T, a));
});
await part('edits that cross with the start and the end of help', async () => {
  const { people: [T, a, b], go } = await classOf(FILES);
  await T.room.lookIn('s2'); T.room.helpOn('s2'); set(T, 'W24X55'); set(a, 'W18X35'); await go();
  ok(profs(a) === 'W18X35' && profs(T) === 'W18X35', 'the later one stays in both', [profs(a), profs(T)]);
  set(a, 'W8X31'); set(T, 'W14X74'); T.room.helpOff(); await go();
  ok(profs(a) === 'W14X74' && profs(T) === 'W14X74' && copyOf(T, a) === 'W14X74', 'and what the teacher goes on looking at is the file', [profs(a), profs(T), copyOf(T, a)]);
  await T.room.lookIn('s3'); T.room.helpOn('s3'); await go(); set(T, 'W21X44'); await go(); b.room.sendSnapshot(); set(T, 'W10X33'); set(T, 'W12X40'); await go();
  ok(copyOf(T, b) === 'W12X40' && profs(b) === 'W12X40', "the teacher's edits are counted for each student", [copyOf(T, b), profs(b)]);
});
await part('a large copy that is ready later than the next one', async () => {
  const { people: [T, a], go } = await classOf({ Teacher: 'W12X40', Ana: 'W14X90' });
  a.m.change('many', (tx) => { for (let i = 0; i < 3000; i++) tx.addMember({ type: 'beam', profile: 'W10X33', start: [0, i, 0], end: [6000, i, 0] }); }); await go(); const first = a.room.sendSnapshot(); a.m.undo();
  await Promise.all([first, a.room.sendSnapshot()]); await go(); ok(copyOf(T, a) === 'W14X90', 'does not replace it', copyOf(T, a).length);
});
await part('from one student to the next', async () => {
  const { people: [T, a, b], go } = await classOf(FILES);
  await T.room.lookIn('s2'); T.room.helpOn('s2'); await go(); set(T, 'W24X55'); await T.room.lookIn('s3'); T.room.helpOn('s3'); await go(); T.m.undo(); await go();
  ok(profs(a) === 'W24X55' && profs(b) === 'W16X31' && profs(T) === 'W16X31', 'undo does not reach the file helped before', [profs(a), profs(b), profs(T)]);
});
await part('a lost line', async () => {
  const s = await classOf({ Teacher: 'W12X40', Ana: 'W14X90' }), { people: [T, a], go } = s, gone = (w, state) => s.send(w.c === 1 ? 2 : 1, { t: 'peer', b: { c: w.c, role: w.c === 1 ? 'host' : 'editor', state } });
  await T.room.lookIn('s2'); T.room.helpOn('s2'); await go(); gone(a, 'gone'); await go(); set(T, 'W24X55'); await go();
  ok(profs(a) === 'W24X55', "what the teacher does while the student's line is down is not lost", [profs(a), profs(T)]);
  gone(a, 'in'); gone(T, 'gone'); await go(); set(a, 'W18X35'); await go(); ok(profs(T) === 'W18X35', "nor what the student does while the teacher's is", [profs(a), profs(T)]);
  const o = session({ Teacher: 'W12X40', Ana: 'W14X90' }), [H] = o.people; await o.go(); o.letIn(2); await o.go(); o.send(1, { t: 'peer', b: { c: 2, role: 'editor', state: 'gone' } }); await o.go();
  const r = await H.room.start(); ok(!r.ok && r.reason === 'busy' && !H.room.canStart(), 'no class starts while somebody may come back who was in before it', r);
});
await part("an edit of the teacher's that is refused", async () => {
  const s = await classOf({ Teacher: 'W12X40', Ana: 'W14X90' }), { people: [T, a], go } = s; await T.room.lookIn('s2'); T.room.helpOn('s2'); await go();
  s.refuse = (c) => c === 1; set(T, 'W24X55'); s.refuse = null; await go(); T.room.helpOff(); await go();
  ok(profs(a) === 'W14X90' && copyOf(T, a) === 'W14X90' && profs(T) === 'W14X90', 'is not in the copy after helping', [profs(a), copyOf(T, a), profs(T)]);
});
await part('who may only look', async () => {
  const { people: [T, a], go, role } = await classOf({ Teacher: 'W12X40', Ana: 'W14X90' }, ['Ana']), no = []; a.client.on('refused', (x) => no.push(x.reason));
  set(a, 'W18X35'); await go(); a.room.sendSnapshot(); await go(); ok(profs(a) === 'W18X35' && !no.length, 'works in the own file, and is not told that it was refused', [profs(a), no]);
  role(2, 'editor'); await go(); ok(copyOf(T, a) === 'W18X35', 'the teacher gets the file once she may edit', copyOf(T, a));
});
console.log(`live, class room: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
