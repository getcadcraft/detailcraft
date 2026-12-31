#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-new-model.mjs — File › New model: the date and the author the shell starts its Drawing details with are not unsaved work.
 * Everything a person or a tool puts in the model still is. The real shell-mount.js, model.js and the shell's app-docinfo.js, on a page of stubs.
 *   node bin/test-detailcraft-new-model.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

// a clock the test moves on, and a page small enough for the Drawing details module
let now = 0, timers = [];
globalThis.setTimeout = (fn, ms = 0) => { const t = { fn, at: now + ms }; timers.push(t); return t; };
globalThis.clearTimeout = (t) => { timers = timers.filter((x) => x !== t); };
const pass_ = (ms) => { const end = now + ms; for (;;) { const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!t) break; timers = timers.filter((x) => x !== t); now = t.at; t.fn(); } now = end; };
class El extends EventTarget {
  dataset = {}; style = { setProperty() {} }; hidden = false; textContent = '';
  setAttribute(k) { if (k === 'hidden') this.hidden = true; }
  append() {} prepend() {} insertBefore() {} replaceChildren() {} querySelector() { return null; } querySelectorAll() { return []; } focus() {}
}
const bus = new EventTarget(), said = { 'cc-docinfo': '{"app":"detailcraft"}', 'cc-account': '{"name":"Drafter One"}' };
Object.assign(globalThis, { window: globalThis, addEventListener: bus.addEventListener.bind(bus), dispatchEvent: bus.dispatchEvent.bind(bus) });
globalThis.document = Object.assign(new El(), { documentElement: { lang: 'en' }, body: new El(), createElement: () => new El(), createTextNode: () => new El(), getElementById: (id) => (said[id] ? { textContent: said[id] } : null) });

(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { mountDetailShell } = await load('shell-mount.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

let model = new Md.Model(Md.starterState('Untitled'));
const tools = {};
const shell = mountDetailShell({ model: () => model, built: () => null, schedule: () => null, selected: () => [], setSelection() {}, describe: () => '', onSelection: () => () => {}, name: () => model.state.name, path: () => '',
  control: { tool: (d) => { tools[d.name] = d; return () => {}; } } });
await import(pathToFileURL(path.join(ROOT, 'public_html/assets/scripts/app-docinfo.js')).href);   // comes after the app, as a page may load it
const info = globalThis.ccDocInfo.info;

/** Another model in place of this one (detailcraft.js setModel), and File › New (newModel), from the menu or by a command. */
const put = (m) => { model = m; shell.modelChanged(); return m; };
const fresh = ({ command = false } = {}) => {
  if (command) window.dispatchEvent(new CustomEvent('cc-input-run', { detail: { id: 'file.new' } }));
  put(new Md.Model(Md.starterState('Untitled')));
  window.dispatchEvent(new CustomEvent('cc-doc-new'));
  return model;
};
const column = (m) => m.change('Place column', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }));

ok(!model.dirty && !model.state.docinfo, 'the model the page opens with is not changed');

for (const command of [false, true]) {
  const how = command ? 'New by a command' : 'New from the bar', m = fresh({ command });
  let refreshed = 0; m.on(() => { refreshed++; });
  pass_(5000);
  ok(m.state.docinfo?.created > 0 && m.state.docinfo.author === 'Drafter One', how + ': the details are started with the date and the author');
  ok(refreshed > 0, how + ': the page is told (the title and the recovery copy follow it)');
  ok(!m.dirty, how + ': the empty model is not changed');
  ok(!m.canUndo, how + ': there is nothing to undo');
  m.change('Apply grids', (tx) => { tx.s.name = 'Untitled'; });
  ok(!m.dirty && !m.canUndo, how + ': an edit that changes nothing leaves it so');
}

// work in it is unsaved work, whenever it was done
{ const m = fresh(); column(m); ok(m.dirty, 'a column placed at once'); pass_(5000); ok(m.dirty, 'a column placed before the details are stored stays unsaved'); }
{ const m = fresh({ command: true }); pass_(500); column(m); pass_(5000); ok(m.dirty, 'a column placed before the command starts the details again stays unsaved'); }
{ const m = fresh(); pass_(5000); column(m); ok(m.dirty, 'a column placed later');
  const copy = JSON.parse(Md.recoverText({ data: (await m.autosaveJournal().base()).data }));
  ok(copy.members.length === 1 && copy.docinfo?.created > 0, 'the recovery copy holds the column and the date');
  m.undo(); ok(m.dirty, 'after an undo it still asks, as any model does'); }
{ const m = fresh(); pass_(5000); m.change('Rename', (tx) => tx.setName('Hall 4')); m.undo(); pass_(5000);
  ok(m.state.name === 'Untitled' && m.state.docinfo?.created > 0, 'undo of the first edit keeps the date the model was started on'); }

// so is what a person or an assistant writes in the details
const writes = {
  'a title': () => info.set({ title: 'Hall 4' }, { by: 'Drafter One' }),
  'another author': () => info.set({ author: 'Drafter Two' }, { by: 'Drafter One' }),
  'a sign-off': () => info.sign('estimate', { by: 'Drafter One' }),
  'an assistant\'s author': () => tools.docinfo_set.run({ author: 'assistant' }),
};
for (const [what, write] of Object.entries(writes)) for (const at of [100, 5000]) {
  const m = fresh(); pass_(at); write(); pass_(5000);
  ok(m.dirty, `${what} written ${at} ms after New is unsaved`);
}
{ const m = fresh(); pass_(5000); shell.host.file.set('calcs', { format: 'cadcraft-calcs' }); ok(m.dirty, 'a calc sheet is unsaved'); }

// only the model New made: one opened or recovered since is judged as before
{ fresh({ command: true }); const text = new Md.Model({ ...Md.starterState('Hall 4'), docinfo: { format: 'cadcraft-docinfo', v: 1, title: 'Hall 4', created: 5 } }).toJSON();
  const m = new Md.Model(); m.load(text); put(m); ok(!m.dirty, 'a file just opened is not changed');
  pass_(5000); ok(m.state.docinfo.title === 'Hall 4' || m.dirty, 'a file whose details were started again is unsaved'); }
{ fresh(); const m = new Md.Model(); m.savedVersion = -1; put(m); pass_(5000); ok(m.dirty, 'recovered work stays unsaved'); info.begin({ by: 'Drafter One' }); pass_(5000); ok(m.dirty, 'also when its details are started'); }

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
