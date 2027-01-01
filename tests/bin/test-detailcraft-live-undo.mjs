#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Studio Live: undoing two changes of the same setting takes both back, and never what somebody else wrote in between. Two windows with the app's own
 *  Model, adapter and client (live-client.js); between them a relay in memory with the server's rules on who wrote what last, held to the server's
 *  own cases (tools/live-test/vectors.json). And a save is no change of the model: that two people have both saved never stands in the way of an undo.
 *  Run: node bin/test-detailcraft-live-undo.mjs */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(REPO, 'public_html/assets/apps/detailcraft/dev');
const mod = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Model, starterState } = await mod('model.js'), { createLive } = await mod('live.js'), { LiveClient, pack, unpack } = await mod('live-client.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };

/** What the session's server keeps: the last write of each key and of each of its properties. decide → why not, or null. `ownOk`: a base that only the
 *  person's own later write moved is let through (the cases do not say which of the two the server does). */
class Order {
  constructor(ownOk = false) { this.q = 0; this.keys = new Map(); this.props = new Map(); this.ownOk = ownOk; }
  decide(c, touched) {
    const stale = (w, r) => (r !== undefined && (w?.q || 0) !== r && !(this.ownOk && w.c === c) ? { reason: 'changed', by: w.c } : null);
    for (const t of touched) {
      const w = this.keys.get(t.k);
      if (t.m === 'c') { if (w && !w.gone) return { reason: 'exists', by: w.c }; continue; }
      if (w?.gone) return { reason: 'deleted', by: w.c };
      const no = t.m === 'p' ? stale(this.props.get(t.k + '\0' + t.f), t.r) : t.m === 's' ? stale(w, t.r) : null;
      if (no) return no;
    }
    this.q++;
    for (const t of touched) {
      if (t.m === 'r') continue;
      this.keys.set(t.k, { q: this.q, c, gone: t.m === 'd' });
      if (t.m === 'p') this.props.set(t.k + '\0' + t.f, { q: this.q, c });
      if (t.m === 'c') for (const k of [...this.props.keys()]) if (k.startsWith(t.k + '\0')) this.props.delete(k);
    }
    return null;
  }
}
for (const s of JSON.parse(fs.readFileSync(path.join(REPO, 'tools/live-test/vectors.json'), 'utf8')).scenarios) {
  if (s.steps.some((x) => !x.touched || ['held', 'locked', 'role'].includes(x.expect.refuse))) continue;      // holds, locks and roles are not in the relay
  for (const own of [false, true]) {
    const o = new Order(own);
    s.steps.forEach((x, i) => { const no = o.decide(x.by, x.touched); ok(x.expect.commit ? !no && o.q === x.expect.commit : no?.reason === x.expect.refuse && no.by === x.expect.by, `the relay: ${s.name}, step ${i + 1}`, no); });
  }
}

const base = new Model(starterState('t'));
base.change('b', (tx) => { tx.addMember({ type: 'beam', profile: 'W16X31', start: [0, 0, 4000], end: [6000, 0, 4000] }); tx.addMember({ type: 'beam', profile: 'W16X31', start: [0, 3000, 4000], end: [6000, 3000, 4000] }); });
const START = JSON.stringify(base.state), FIRST = base.state.members[0].profile;

let blank = 0;   // edits that named nothing they touch: the server's cases have none, so none may go out
/** A session: people's windows round one relay. Nothing moves until go(): what is done before it is done at the same moment. */
function session(names, ownOk = false, start = START) {
  const order = new Order(ownOk), jobs = [], wire = [], at = new Map(), send = (c, m) => { const b = pack(m); jobs.push(() => at.get(c).h.message(b)); };
  const people = names.map((name, i) => {
    const c = i + 1, m = new Model(JSON.parse(start)), live = createLive(() => m), skipped = [];
    const transport = (h) => {
      at.set(c, { h });
      jobs.push(() => h.open());
      return { close() {}, send: (b) => { const x = unpack(b); jobs.push(() => take(c, x)); } };
    };
    const client = new LiveClient({ adapter: live, transport, name, secure: false, now: () => 0, setTimeout: () => 0, clearTimeout() {}, schedule: (f) => jobs.push(f) });
    client.on('undo-skipped', (r) => skipped.push(r));
    live.bind(client); client.connect();
    return { m, live, client, skipped };
  });
  function take(c, x) {
    if (x.t === 'hello') return send(c, { t: 'welcome', q: 0, b: { c, role: 'editor', prefix: 'p' + c, token: 't', session: 's', catchup: 'none', peers: names.map((name, i) => ({ c: i + 1, name, role: 'editor' })) } });
    if (x.t !== 'edit') return undefined;
    wire.push(x.b); if (!x.b.touched.length) blank++;
    const no = order.decide(c, x.b.touched);
    if (no) return send(c, { t: 'refuse', n: x.n, b: { n: x.n, reason: no.reason, by: no.by, by_name: names[no.by - 1] } });
    for (const k of at.keys()) send(k, { t: 'commit', q: order.q, b: { c, n: x.n, label: x.b.label, ops: x.b.ops, touched: x.b.touched } });
    return undefined;
  }
  const go = () => { while (jobs.length) jobs.shift()(); };
  go();
  return { people, go, wire };
}
const set = (w, profile, i = 0) => w.m.change('to ' + profile, (tx) => { tx.updateMember(w.m.state.members[i].id, { profile }); });
const prof = (w, i = 0) => w.m.state.members[i].profile, alike = (...ws) => ws.every((w) => w.live.hash() === ws[0].live.hash() && !w.client.pending.length);

{   // the same setting three times, back three times and forward three times
  const { people: [a, b], go } = session(['Ana', 'Ben']), seen = [], step = (what) => { a.m[what](); go(); seen.push(prof(b)); };
  for (const p of ['W18X35', 'W21X44', 'W16X40']) { set(a, p); go(); }
  for (let i = 0; i < 3; i++) step('undo');
  ok(seen.join() === ['W21X44', 'W18X35', FIRST].join() && !a.skipped.length, 'three undos take three changes back', [seen, a.skipped]);
  for (let i = 0; i < 3; i++) step('redo');
  ok(seen.slice(3).join() === 'W18X35,W21X44,W16X40' && !a.skipped.length, 'three redos bring them again', [seen, a.skipped]);
  for (let i = 0; i < 3; i++) step('undo');
  ok(seen.slice(6).join() === ['W21X44', 'W18X35', FIRST].join() && alike(a, b), 'and back once more, the same in both windows', seen);
}
{   // somebody else in between
  const { people: [a, b], go } = session(['Ana', 'Ben']);
  set(a, 'W18X35'); go(); set(b, 'W21X44'); go();
  a.m.undo(); go();
  ok(prof(a) === 'W21X44' && a.skipped.length === 1 && a.skipped[0].byName === 'Ben', 'what another wrote over is not undone, and who did it is said', [prof(a), a.skipped]);
  set(a, 'W18X35'); go(); set(b, 'W12X40'); go(); set(a, 'W16X40'); go();
  a.m.undo(); go(); ok(prof(b) === 'W12X40', 'back to what the other had');
  a.m.undo(); go(); ok(prof(b) === 'W12X40' && a.skipped.length === 2 && alike(a, b), 'and not under it', [prof(b), a.skipped]);
  // between my two undos
  set(a, 'W18X35'); go(); set(a, 'W21X44'); go(); a.m.undo(); go(); set(b, 'W14X90'); go(); a.m.undo(); go();
  ok(prof(b) === 'W14X90' && a.skipped.length === 3 && a.skipped[2].byName === 'Ben' && alike(a, b), 'nor between two undos', [prof(b), a.skipped]);
  // at the same moment: the other's gets there first
  set(a, 'W18X35'); go(); set(a, 'W16X40'); go(); set(b, 'W12X40'); a.m.undo(); go();
  ok(prof(a) === 'W12X40' && alike(a, b), 'nor at the same moment', prof(a));
  // another setting of the same piece does not stand in the way
  set(a, 'W18X35'); go(); set(a, 'W21X44'); go(); b.m.change('turn', (tx) => { tx.updateMember(b.m.state.members[0].id, { rotation: 90 }); }); go();
  a.m.undo(); go(); a.m.undo(); go();
  ok(prof(b) === 'W12X40' && b.m.state.members[0].rotation === 90 && alike(a, b), "another's change of another setting stays, and mine go back", [prof(b), b.m.state.members[0].rotation]);
}
{   // a piece added, changed, and undone twice; then done again
  const { people: [a, b], go } = session(['Ana', 'Ben']), n = b.m.state.members.length;
  a.m.change('add', (tx) => { tx.addMember({ type: 'beam', profile: 'W16X31', start: [0, 0, 0], end: [9000, 0, 0] }); }); go();
  set(a, 'W18X35', n); go();
  a.m.undo(); go(); ok(prof(b, n) === FIRST, 'its change is taken back');
  a.m.undo(); go(); ok(b.m.state.members.length === n && alike(a, b), 'and then the piece', b.m.state.members.length);
  a.m.redo(); go(); a.m.redo(); go();
  ok(b.m.state.members.length === n + 1 && prof(b, n) === 'W18X35' && !a.skipped.length && alike(a, b), 'and both come again', [b.m.state.members.length, a.skipped]);
}
for (const ownOk of [false, true]) {   // one of the model's own profiles is one thing: the first to change, rename or remove it is not written over, and the other is told
  const own = (sizes = {}) => ({ name: 'WB 400', kind: 'I', d: 400, bf: 180, tw: 8, tf: 12, r: 0, ...sizes }), to = (sizes) => (w) => w.m.change('profile', (tx) => tx.updateProfile('WB 400', own(sizes)));
  const gone = (w) => w.m.change('remove', (tx) => tx.removeProfile('WB 400')), has = (w) => w.m.state.profiles.map((p) => [p.name, p.bf, p.tf].join(' ')).join();
  for (const [what, used, one, two, end] of [
    ['two sizes', 1, to({ tf: 16 }), to({ bf: 200 }), 'WB 400 180 16'], ['the same size', 1, to({ tf: 16 }), to({ tf: 20 }), 'WB 400 180 16'],
    ['a size, then a name', 1, to({ tf: 16 }), to({ name: 'B' }), 'WB 400 180 16'], ['a name, then a size', 1, to({ name: 'B' }), to({ tf: 16 }), 'B 180 12'], ['two names', 0, to({ name: 'A' }), to({ name: 'B' }), 'A 180 12'],
    ['a size, then removed', 0, to({ tf: 16 }), gone, 'WB 400 180 16'], ['removed, then a size', 0, gone, to({ tf: 16 }), ''],
  ]) {
    const { people: [a, b, c], go } = session(['Ana', 'Ben', 'Cy'], ownOk), told = []; b.client.on('refused', (r) => told.push(r.reason + ' ' + r.byName));
    a.m.change('add', (tx) => { tx.addProfile(own()); if (used) tx.updateMember(a.m.state.members[0].id, { profile: 'WB 400' }); }); go();
    one(a); two(b); go();
    ok(has(c) === end && told.length === 1 && / Ana$/.test(told[0]) && alike(a, b, c) && (!used || prof(c) === end.slice(0, -7)), 'a profile changed by two people at once: ' + what, [has(c), told, prof(c)]);
  }
  const { people: [a, b], go } = session(['Ana', 'Ben'], ownOk), seen = [];   // one after the other nothing stands in the way, and undo goes through it all
  for (const [w, fn] of [[a, (x) => x.m.change('add', (tx) => tx.addProfile(own()))], [b, to({ tf: 16 })], [a, to({ bf: 200, tf: 16 })], [a, to({ bf: 220, tf: 16 })]]) { fn(w); go(); }
  for (const x of ['undo', 'undo', 'redo', 'redo']) { a.m[x](); go(); seen.push(has(b)); }
  ok(seen.join('|') === 'WB 400 200 16|WB 400 180 16|WB 400 200 16|WB 400 220 16' && !a.skipped.length && alike(a, b), 'changed in turn: all of it goes in, and my own can be undone and done again', seen);
}
{   // changed twice, deleted, and everything undone and done again
  const { people: [a, b], go } = session(['Ana', 'Ben']), id = a.m.state.members[1].id, end = () => b.m.state.members.find((m) => m.id === id)?.end[0] ?? 0, seen = [];
  for (const x of [7000, 8000, 9000]) { a.m.change('move', (tx) => { tx.updateMember(id, { end: [x, 3000, 4000] }); }); go(); }
  a.m.change('delete', (tx) => { tx.removeMembers([id]); }); go();
  for (const what of ['undo', 'redo']) for (let i = 0; i < 4; i++) { a.m[what](); go(); seen.push(end()); }
  ok(seen.join() === '9000,8000,7000,6000,7000,8000,9000,0' && !a.skipped.length && alike(a, b), 'through a delete too', [seen, a.skipped]);
}
for (const again of [false, true]) {   // what Ben wrote before Ana deleted the piece came back with it: her older undos do not write over it, whoever deletes it once more
  const { people: [a, b], go } = session(['Ana', 'Ben']), id = a.m.state.members[1].id, move = (p, x) => { p.m.change('move', (tx) => { tx.updateMember(id, { end: [x, 3000, 4000] }); }); go(); }, end = () => b.m.state.members.find((m) => m.id === id)?.end[0];
  move(a, 7000); move(a, 8000); move(b, 5000); a.m.change('delete', (tx) => { tx.removeMembers([id]); }); go(); a.m.undo(); go();
  if (again) { b.m.change('delete', (tx) => { tx.removeMembers([id]); }); go(); b.m.undo(); go(); }
  a.m.undo(); go(); ok(end() === 5000 && a.skipped.length === 1 && a.skipped[0].reason === 'changed' && a.skipped[0].byName === 'Ben' && alike(a, b), 'and what another person wrote stays' + (again ? ', deleted twice' : ''), [end(), a.skipped]);
}
for (const ownOk of [false, true]) {   // pressed three times before the server has answered
  const { people: [a, b], go } = session(['Ana', 'Ben'], ownOk);
  for (const p of ['W18X35', 'W21X44', 'W16X40']) { set(a, p); go(); }
  for (let i = 0; i < 3; i++) a.m.undo();
  go();
  ok(prof(b) === (ownOk ? FIRST : 'W21X44') && alike(a, b), 'three at once: all, or the first when the server does not take a base of before', [ownOk, prof(b), a.skipped]);
}
{   // at random: the windows end alike, and an undo never takes away what somebody else wrote last
  let x = 7; const rnd = (n) => (x = (x * 48271) % 2147483647) % n;
  const P = ['W12X40', 'W14X90', 'W16X40', 'W18X35', 'W21X44'];
  let bad = 0, undone = 0;
  for (let r = 0; r < 20; r++) {
    const { people, go } = session(['Ana', 'Ben', 'Cy'], r % 2 === 1), last = [null, null];
    for (let i = 0; i < 60; i++) {
      const w = people[rnd(3)], k = rnd(2), was = [prof(w), prof(w, 1)];
      if (rnd(3) === 0) { set(w, P[rnd(5)], k); if (prof(w, k) !== was[k]) last[k] = w; }
      else { w.m[rnd(3) ? 'undo' : 'redo'](); go(); for (const j of [0, 1]) if (prof(w, j) !== was[j]) { undone++; if (last[j] !== w) bad++; } }
      go();
    }
    if (!alike(...people)) bad++;
  }
  ok(!bad && undone > 100, 'twenty sessions at random', [bad, undone]);
}
// ---- saves ----
// Save writes when, by whom and how many times into the drawing details, outside any edit (shell-mount.js beforeSave, the app's own; the store is the shell's docinfo.js)
const { createDocInfo } = await import(pathToFileURL(path.join(REPO, 'public_html/assets/scripts/docinfo.js')).href);
let clock = 1e12, saver = null, desks = [];
const read = (j) => desks.find((d) => j && d.m.state.docinfo === j)?.info.load(j);
Object.assign(globalThis, { window: globalThis, addEventListener() {}, document: { addEventListener() {} }, ccDocInfo: { attach() {}, registerTools() {}, load: read, info: { load: read, on() {} }, save: () => (saver.info.empty() ? null : (saver.info.stamp(saver.name), saver.info.save())) } });
const { mountDetailShell } = await mod('shell-mount.js');
const WRITTEN = (() => { const i = createDocInfo({ now: () => ++clock }); i.set({ title: 'Hall', author: 'Ana' }, { by: 'Ana' }); return i.save(); })();
const NAMED = JSON.stringify({ ...JSON.parse(START), docinfo: WRITTEN });
/** The session with a Save button in every window. */
function desk(names, start = NAMED, ownOk = false) {
  const s = session(names, ownOk, start);
  desks = s.people;
  s.people.forEach((w, i) => {
    w.name = names[i]; w.info = createDocInfo({ now: () => ++clock });
    const shell = mountDetailShell({ model: () => w.m, built: () => null, schedule: () => null, selected: () => [], setSelection() {}, describe: () => '', onSelection: () => () => {}, name: () => w.name, path: () => '', live: () => true, control: { tool: () => () => {} } });
    w.save = () => { saver = w; w.info.load(w.m.state.docinfo); shell.beforeSave(); w.m.markSaved(); };   // the details as the model has them now
    w.details = () => JSON.stringify(JSON.parse(w.m.toJSON()).docinfo ?? null);
  });
  return s;
}
const title = (w, text) => w.m.change('Drawing details', (tx) => { tx.s.docinfo.title = text; });
for (const [when, together] of [['one after the other', false], ['at the same moment', true]]) {   // each saves, then each edits a beam of their own
  const { people: [a, b], go } = desk(['Ana', 'Ben']);
  a.save(); set(a, 'W18X35', 0); if (!together) go();
  b.save(); set(b, 'W21X44', 1); go();
  const kept = [a.details(), b.details()];
  ok(kept.every((d) => JSON.parse(d).revision === (together ? 1 : 2)) && kept[0] === kept[1], 'saves, ' + when + ': the count goes to the others with the next edit, as before', kept);
  ok(a.m.undo() !== null && !a.skipped.length, 'saves, ' + when + ': the undo is not refused', a.skipped); go();
  ok(prof(a) === FIRST && prof(b) === FIRST && prof(a, 1) === 'W21X44' && prof(b, 1) === 'W21X44', 'saves, ' + when + ": it takes back one's own beam, and the other's stays", [prof(b), prof(b, 1)]);
  a.m.redo(); go(); b.m.undo(); go();
  ok(prof(b) === 'W18X35' && prof(a, 1) === FIRST && !a.skipped.length && !b.skipped.length, 'saves, ' + when + ': redo, and the undo of the other', [prof(b), prof(a, 1), a.skipped, b.skipped]);
  ok(a.details() === kept[0] && b.details() === kept[1] && alike(a, b), 'saves, ' + when + ': who saved, when and how many times stays in the file', [a.details(), b.details()]);
}
{   // a real clash is one still
  const { people: [a, b], go } = desk(['Ana', 'Ben']);
  a.save(); set(a, 'W18X35'); go(); b.save(); set(b, 'W21X44'); go();
  a.m.undo(); go();
  ok(prof(a) === 'W21X44' && prof(b) === 'W21X44' && a.skipped.length === 1 && a.skipped[0].reason === 'changed' && a.skipped[0].byName === 'Ben', 'after both have saved too, what another wrote over is not undone', [prof(b), a.skipped]);
  a.save(); title(a, 'Hall 1'); go(); b.save(); title(b, 'Hall 2'); go();
  a.m.undo(); go();
  ok(a.m.state.docinfo.title === 'Hall 2' && b.m.state.docinfo.title === 'Hall 2' && a.skipped.length === 2 && a.skipped[1].byName === 'Ben' && alike(a, b), 'nor what another wrote in the same line of the details', [a.m.state.docinfo.title, a.skipped]);
  title(a, 'Hall 3'); go(); b.save(); set(b, 'W12X40', 1); go(); const kept = b.details();
  a.m.undo(); go();
  ok(b.m.state.docinfo.title === 'Hall 2' && a.skipped.length === 2 && b.details() === kept.replace('Hall 3', 'Hall 2') && alike(a, b), "one's own line goes back, whoever saved since, and the save stays", [b.details(), a.skipped]);
}
{   // a new model: its details were begun outside an edit, before the session
  const { people: [a, b], go } = desk(['Ana', 'Ben'], START); a.live.unbind(); a.live.restore = null;
  a.info.begin({ by: 'Ana', author: 'Ana' }); a.m.state.docinfo = a.info.save(); a.live.bind(a.client);
  b.live.load(a.live.snapshot());
  a.save(); set(a, 'W18X35'); go(); title(b, 'Hall 4'); go(); a.m.undo(); go();
  ok(prof(b) === FIRST && [a, b].every((w) => w.m.state.docinfo?.title === 'Hall 4' && w.m.state.docinfo.revision === 1) && alike(a, b), 'details from before the session do not leave with the undo of the first beam', [a.details(), b.details()]);
}
{   // an edit that changes nothing, right after a save
  const { people: [a, b], go } = desk(['Ana', 'Ben']), rename = (w) => w.m.change('Rename', (tx) => tx.setName(w.m.state.name));
  a.save(); rename(a); go(); b.save(); rename(b); go(); const kept = b.details();
  a.m.undo(); go();
  ok(!a.skipped.length && a.details() === kept && b.details() === kept && alike(a, b), 'an edit that took only a save along: its undo is not refused and leaves the save', [a.skipped, b.details()]);
}
{   // what goes out, also when the class room (live-classroom.js) asks op by op: an edit names the details only when it takes a save along
  const { people: [a], go, wire } = desk(['Ana', 'Ben']), named = (x) => x.ops.flatMap((op) => a.live.touched([op])).concat(x.touched).some((t) => t.k.startsWith('meta:docinfo'));
  const three = (edit) => { for (const f of [edit, () => a.m.undo(), () => a.m.redo()]) { f(); go(); } };
  three(() => set(a, 'W18X35')); a.save(); three(() => a.m.change('Rename', (tx) => tx.setName(a.m.state.name))); const says = wire.map(named).map(Number).join('');
  ok(says === '000111', 'an edit without a save, its undo and its redo do not name the drawing details', [says, wire.map((x) => x.touched)]);
}
{   // at random, the same session twice: with saves in it, every window goes through what it does without
  const P = ['W12X40', 'W14X90', 'W16X40', 'W18X35', 'W21X44'], script = (seed, saves) => {
    let x = seed, y = seed; const rnd = (n) => (x = (x * 48271) % 2147483647) % n, dice = (n) => (y = (y * 48271) % 2147483647) % n;
    const { people, go } = desk(['Ana', 'Ben', 'Cy'], NAMED, seed % 2 === 1), seen = []; let moved = 0;
    for (let i = 0; i < 60; i++) {
      for (const w of people) if (saves && dice(3) === 0) w.save();
      const w = people[rnd(3)], k = rnd(2), what = rnd(3);
      if (what === 0) set(w, P[rnd(5)], k); else { const was = w.details(); w.m[rnd(3) ? 'undo' : 'redo'](); if (w.details() !== was) moved++; }
      if (rnd(4)) go();
      seen.push(people.map((p) => [prof(p), prof(p, 1), p.skipped.length].join()).join(' '));
    }
    go(); if (!alike(...people) && !saves) moved++;
    return { seen: seen.join('|'), moved, skipped: people.reduce((n, p) => n + p.skipped.length, 0) };
  };
  let other = 0, moved = 0, skipped = 0;
  for (let r = 1; r <= 20; r++) { const plain = script(r, false), saved = script(r, true); if (plain.seen !== saved.seen) other++; moved += plain.moved + saved.moved; skipped += plain.skipped; }
  ok(!other && !moved && skipped > 20, 'twenty sessions at random, without saves and with them: the same undos go through and the same are refused, and none moves a save', [other, moved, skipped]);
}
ok(!blank, 'every edit that went out named something it touches', blank);
console.log(`live, undo: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
