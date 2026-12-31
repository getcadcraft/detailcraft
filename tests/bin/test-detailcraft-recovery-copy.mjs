#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-recovery-copy.mjs — what a person writes in the calc sheets, the design reasons and Drawing details is in the recovery copy within the
 * usual time, and an undo of something else, or an edit that was refused, never takes it away. The real model.js, shell-mount.js and app-autosave.js with
 * the shell's three modules, on a page of stubs and a clock the test moves on. Invented models only.
 *   node bin/test-detailcraft-recovery-copy.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const shellPart = (f) => import(pathToFileURL(path.join(ROOT, 'public_html/assets/scripts', f)).href);

const settle = () => new Promise((r) => setImmediate(r));   // the store's promises
let now = 1e12, timers = [];
globalThis.setTimeout = (fn, ms = 0) => { const t = { fn, at: now + ms }; timers.push(t); return t; };
globalThis.clearTimeout = (t) => { timers = timers.filter((x) => x !== t); };
const wait = async (ms) => { const end = now + ms; for (;;) { await settle(); const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!t) break; timers = timers.filter((x) => x !== t); now = t.at; t.fn(); } now = end; await settle(); };
class El extends EventTarget {
  dataset = {}; style = { setProperty() {} }; hidden = false; textContent = '';
  setAttribute(k) { if (k === 'hidden') this.hidden = true; }
  append() {} prepend() {} insertBefore() {} replaceChildren() {} remove() {} querySelector() { return null; } querySelectorAll() { return []; } focus() {}
}
const bus = new EventTarget(), said = { 'cc-docinfo': '{"app":"detailcraft"}', 'cc-calc': '{"app":"detailcraft"}', 'cc-reasons': '{"app":"detailcraft"}', 'cc-account': '{"name":"Drafter One"}' };
Object.assign(globalThis, { window: globalThis, addEventListener: bus.addEventListener.bind(bus), dispatchEvent: bus.dispatchEvent.bind(bus) });
globalThis.document = Object.assign(new El(), { documentElement: { lang: 'en' }, body: new El(), createElement: () => new El(), createTextNode: () => new El(), getElementById: (id) => (said[id] ? { textContent: said[id] } : null) });

(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { mountDetailShell } = await load('shell-mount.js'), { Autosave, memoryStore } = await load('app-autosave.js'), { followJournal } = await load('history/index.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };

// ---- the page: one open model, the shell's modules on it, and the recovery copy as detailcraft.js keeps it ----
let model = new Md.Model(Md.starterState('Hall')), session = null;
const shell = mountDetailShell({ model: () => model, built: () => null, schedule: () => null, selected: () => [], setSelection() {}, describe: () => '', onSelection: () => () => {}, name: () => model.state.name, path: () => '',
  live: () => session, control: { tool: () => () => {} } });
for (const f of ['app-calc.js', 'app-reasons.js', 'app-docinfo.js']) await shellPart(f);
const calcs = () => globalThis.ccCalc.calcs, { reasons } = globalThis.ccReasons, { info } = globalThis.ccDocInfo;
let store, copy, saves;
function open(m) {
  model = m; store = memoryStore(); saves = [];
  const autosave = new Autosave({ app: 'detailcraft', store, session: 'here', now: () => now, alive: async () => ['here'], delay: 2000, maxWait: 30000, onSaved: (s) => saves.push(s.size), start: false });
  copy = autosave.doc({ id: 'open', name: m.state.name, journal: followJournal(() => model.autosaveJournal()) });
  m.on(() => { if (m.dirty) copy.changed(); });
  shell.modelChanged();
  return m;
}
const fresh = async () => { await wait(1000); const m = open(new Md.Model(Md.starterState('Hall'))); await wait(5000); return m; };
/** What the shell would offer after a crash now, opened as the app opens it (null: no copy). */
async function afterCrash() {
  const next = new Autosave({ app: 'detailcraft', store, session: 'next', now: () => now, alive: async () => ['next'], start: false }), [rec] = await next.orphans();
  if (!rec) return null;
  const m = new Md.Model(); m.load(Md.recoverText(await next.load(rec)));
  return m.state;
}
const column = (m, x = 0) => m.change('Place column', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 4000] }));
const rename = (m, name) => m.change('Rename', (tx) => tx.setName(name));

const kinds = {
  'a calc sheet': { write: (n = 1) => { const s = calcs().sheets()[0] || calcs().addSheet({ title: 'Roof loads' }); calcs().setRow(s.id, null, { name: 'q' + n, expr: '3 * ' + n }); },
    in: (s, n = 1) => !!s?.calcs?.sheets?.[0]?.rows.some((r) => r.name === 'q' + n), held: (n = 1) => !!calcs().sheets()[0]?.rows.some((r) => r.name === 'q' + n), key: 'calcs' },
  'a design reason': { write: (n = 1) => reasons.set({ kind: 'member', id: 'm' + n, label: 'C' + n }, { requirement: 'Carries the crane beam' }, { by: 'Drafter One' }),
    in: (s, n = 1) => !!s?.reasons?.records?.some((r) => r.element.id === 'm' + n), held: (n = 1) => !!reasons.get('member:m' + n), key: 'reasons' },
  'a title in Drawing details': { write: (n = 1) => info.set({ [n === 1 ? 'title' : 'subject']: 'Mill hall' }, { by: 'Drafter One' }),
    in: (s, n = 1) => s?.docinfo?.[n === 1 ? 'title' : 'subject'] === 'Mill hall', held: (n = 1) => info.get()[n === 1 ? 'title' : 'subject'] === 'Mill hall', key: 'docinfo' },
};

for (const [what, k] of Object.entries(kinds)) await part(what, async () => {
  { const m = await fresh(); k.write(); await wait(3000);
    ok(m.dirty && k.in(m.state), what + ' is unsaved work of the model');
    ok(k.in(await afterCrash()), what + ' alone is in the recovery copy a few seconds later'); }
  { const m = await fresh(); for (let i = 0; i < 30; i++) column(m, i * 6000); await wait(3000); const n = saves.length; k.write(); await wait(3000);
    const s = await afterCrash();
    ok(k.in(s) && s.members.length === 30, what + ' written after a first copy is in it too');
    ok(saves.length === n + 1 && saves.at(-1) < saves[0] / 10, what + ': only what changed is written, not the whole model', saves);
    column(m, 300000); await wait(3000); const t = await afterCrash();
    ok(k.in(t) && t.members.length === 31, what + ' stays in the copy when a column is placed'); }

  // an undo of one thing takes that thing away and nothing else
  for (const [edit, run, gone] of [['a rename', (m) => rename(m, 'Hall 4'), (s) => s.name === 'Hall'], ['a column', (m) => column(m), (s) => !s.members.length], ['the first elevation depth', (m) => m.change('Depth', (tx) => tx.setElevDepth(1500)), (s) => !('elevDepth' in s)]]) {
    for (const first of [true, false]) {
      const m = await fresh(), how = `${what} written ${first ? 'before' : 'after'} ${edit}`;
      if (first) { k.write(); await wait(3000); run(m); } else { run(m); await wait(3000); k.write(); }
      await wait(3000);
      const good = async (when, undone) => { const s = await afterCrash(); ok(k.in(m.state) && k.held(), `${how}: still in the model ${when}`); ok(k.in(s), `${how}: still in the recovery copy ${when}`); ok(gone(m.state) === undone && gone(s) === undone, `${how}: the edit itself is ${undone ? 'undone' : 'there'} ${when}`);
        const d = m.h.diff(m.state); ok(!d.set.size && !d.del.size, `${how}: the history has what the model has ${when}`, [...d.set.keys(), ...d.del]); };
      await good('before the undo', false);
      m.undo(); await wait(3000); await good('after the undo', true);
      m.redo(); await wait(3000); await good('after the redo', false);
      m.undo(); column(m, 9000); await wait(3000);
      { const s = await afterCrash(); ok(k.in(m.state) && k.in(s) && s.members.length === 1, `${how}: and after the next edit`); }
    }
  }
  { const m = await fresh(); rename(m, 'Hall 4'); await wait(3000); k.write(); m.undo(); await wait(3000);
    ok(k.in(m.state) && k.held() && k.in(await afterCrash()), what + ' written the moment before an undo stays'); }
  { const m = await fresh(); k.write(); await wait(3000);
    let refused = false; try { m.change('Bad', (tx) => { tx.setName('Half'); throw new Error('no'); }); } catch { refused = true; }
    await wait(3000);
    ok(refused && m.state.name === 'Hall' && k.in(m.state) && k.in(await afterCrash()), what + ' stays when another edit is refused'); }

  // what was taken out stays out
  { const m = await fresh(); k.write(); await wait(3000); shell.host.file.set(k.key, null); await wait(3000);
    ok(!(k.key in m.state) && !(k.key in await afterCrash()), what + ' that was removed is not in the copy');
    rename(m, 'Hall 5'); m.undo(); await wait(3000); ok(!(k.key in m.state), what + ' that was removed does not come back with an undo'); }
  // written inside a step, it is that step
  { const m = await fresh(), json = { format: 'cadcraft-' + k.key }; shell.host.step('In a step', () => shell.host.file.set(k.key, json)); ok(m.undoStack.length === 1 && k.key in m.state, what + ' stored inside a step is one undo step'); m.undo(); ok(!(k.key in m.state), 'and that undo takes it'); }
});

await part('all three', async () => {
  const m = await fresh(); for (const k of Object.values(kinds)) k.write();
  await wait(3000); const s = await afterCrash();
  ok(Object.values(kinds).every((k) => k.in(s)), 'all three at once are in the copy');
  open(new Md.Model(s)); ok(Object.values(kinds).every((k) => k.held()), 'and in their panels when the copy is opened');
  open(new Md.Model(Md.starterState('Other'))); ok(Object.values(kinds).every((k) => !k.held()), 'another model does not show them'); void m;
});

await part('the panels', async () => {   // an undo of the steel does not draw a panel again: what is typed in its form and not stored yet would go
  const m = await fresh(); info.set({ title: 'Mill hall' }, { by: 'Drafter One' }); column(m); await wait(3000);
  const seen = [], real = {};
  for (const n of ['ccCalc', 'ccReasons', 'ccDocInfo']) { real[n] = globalThis[n].load; globalThis[n].load = (...a) => { seen.push(n); return real[n].apply(globalThis[n], a); }; }
  m.undo(); m.redo(); column(m, 3000); calcs().addSheet({ title: 'Wind' }); await wait(3000);
  ok(!seen.length, 'they are left alone by an undo, a redo and an edit of the steel, and by what was just written in them', seen);
  shell.beforeSave(); m.markSaved(); column(m, 6000); await wait(3000);
  ok(!seen.length, 'and by a save', seen);
  for (const n in real) globalThis[n].load = real[n];
});

await part('saved', async () => {   // Save stamps the details: that is no part of the edit after it
  const m = await fresh(); info.set({ title: 'Mill hall' }, { by: 'Drafter One' }); await wait(3000);
  const v = m.version; shell.beforeSave(); m.markSaved(); copy.clean();
  ok(!m.dirty && m.version === v && m.state.docinfo.revision === 1, 'a save counts in the details and is no change');
  rename(m, 'Hall 4'); m.undo(); await wait(3000);
  ok(m.state.docinfo.revision === 1 && m.state.docinfo.title === 'Mill hall', 'the count of saves stays when the rename after it is undone', m.state.docinfo);
  ok((await afterCrash())?.docinfo?.revision === 1, 'and in the recovery copy');
});

await part('a module that is not there', async () => {   // it did not load: a save writes the file with the sheets it was opened with
  const m = open(new Md.Model({ ...Md.starterState('Hall 6'), calcs: { format: 'cadcraft-calcs', v: 1, sheets: [{ id: 's1', title: 'Roof loads', rows: [] }], drives: [] } })), gone = globalThis.ccCalc;
  globalThis.ccCalc = undefined;
  try { shell.beforeSave(); info.set({ title: 'Mill hall' }, { by: 'Drafter One' }); await wait(3000); ok(m.state.calcs?.sheets.length === 1 && JSON.parse(m.toJSON()).calcs?.sheets.length === 1, 'its sheets stay in the file'); ok((await afterCrash())?.calcs?.sheets.length === 1, 'and in the recovery copy'); }
  finally { globalThis.ccCalc = gone; }
});

await part('an older copy', async () => {   // written before this: no details in it, and a change that brings them
  const s = Md.starterState('Hall 3'), chunks = [['#keys', JSON.stringify(Object.keys(s))], ...Object.entries(s).map(([n, v]) => ['k:' + n, JSON.stringify(v)])];
  const read = (segments) => { const m = new Md.Model(); m.load(Md.recoverText({ data: { kind: 'chunks', v: 1, chunks }, segments })); return m.state; };
  ok(read([]).name === 'Hall 3' && !('docinfo' in read([])), 'still opens');
  ok(read([{ kind: 'chunks-delta', v: 1, set: [['k:docinfo', '{"format":"cadcraft-docinfo","title":"Mill hall"}'], ['#keys', JSON.stringify([...Object.keys(s), 'docinfo'])]], del: [] }]).docinfo.title === 'Mill hall', 'with its changes');
});

// ---- a live session: the others get what is written, as they get the steel ----
const { createLive } = await load('live.js');
/** Windows round one relay that lets every edit through. Nothing is sent until go(). */
function together(...models) {
  const jobs = [], people = models.map((m, i) => {
    const live = createLive(() => m), c = i + 1, listeners = new Map();
    const client = { c, undoStack: [], redoStack: [], pending: [], role: 'editor', on(n, f) { listeners.set(n, f); return () => {}; },
      localChange(step, kind = 'do') { if (client.role === 'viewer') { live.apply(step.inverse); return null; } if (kind === 'do') { client.undoStack.push(step); client.redoStack = []; } jobs.push(() => { for (const p of people) if (p.client !== client) p.live.apply(step.ops); }); return 1; },
      canUndo: () => client.undoStack.length > 0, canRedo: () => client.redoStack.length > 0,
      undo() { const e = client.undoStack.pop(); if (!e) return false; live.apply(e.inverse); client.redoStack.push(e); client.localChange({ label: e.label, ops: e.inverse, inverse: e.ops }, 'undo'); return true; }, redo: () => false };
    live.bind(client);
    return { m, live, client };
  });
  return { people, go: async () => { while (jobs.length) jobs.shift()(); await wait(1000); } };
}
const other = (m) => { const o = new Md.Model(JSON.parse(JSON.stringify(m.state))); return o; };
for (const [what, k] of Object.entries(kinds)) await part('live, ' + what, async () => {
  const m = await fresh(), { people: [a, b], go } = together(m, other(m)); session = a.client;
  try {
    k.write(); await wait(3000); await go();
    ok(k.in(b.m.state), what + ' reaches the others in a live session');
    ok(k.in(await afterCrash()), what + ' written in a live session is in the recovery copy');
    column(m); await go(); m.undo(); await go();
    ok(!b.m.state.members.length && k.in(m.state) && k.held() && k.in(b.m.state), what + ' stays, here and there, when the next column is undone');
    ok(a.client.undoStack.length === 1, what + ' is an undo step of its own there', a.client.undoStack.map((s) => s.label));
    m.undo(); await go(); ok(!k.in(m.state) && !k.held() && !k.in(b.m.state), what + ' goes with its own undo');
    const json = JSON.parse(JSON.stringify(b.m.state)); k.write(); await wait(1000); json[k.key] = JSON.parse(JSON.stringify(m.state[k.key])); m.undo(); await go();
    b.m.change('theirs', (tx) => { tx.s[k.key] = json[k.key]; }); await go();
    ok(k.in(m.state) && k.held(), what + ' somebody else wrote is in the panel here');
    shell.beforeSave(); column(m); await go(); ok(k.in(b.m.state), 'and a save here does not take it away there');
    { const { load: real } = globalThis.ccDocInfo; let drawn = 0; info.set({ company: 'Works' }, { by: 'Drafter One' }); await wait(1000); await go(); globalThis.ccDocInfo.load = (j) => { drawn++; return real.call(globalThis.ccDocInfo, j); };
      b.m.change('they saved', (tx) => { tx.s.docinfo = { ...tx.s.docinfo, revision: 7, modified: 5 }; }); await go(); ok(!drawn && info.get().revision === 7, 'a save by somebody else moves the count and does not draw the form again', [drawn, info.get().revision]);
      globalThis.ccDocInfo.load = real; }
    a.client.role = 'viewer'; k.write(2); await wait(3000);
    ok(!k.in(m.state, 2) && !k.held(2) && k.in(m.state), what + ' of a viewer is put back, and the rest stays');
  } finally { session = null; a.live.unbind(); }
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
