#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-model-file.mjs — saving, opening and recovering a model, its versions, phases and undo steps. Invented models only.
 *   node bin/test-detailcraft-model-file.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const source = (f) => fs.readFileSync(path.join(APP, f), 'utf8');

// a page small enough for the clipboard and the recovery dialog
class Node extends EventTarget {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.style = {}; this.parentElement = null; this.className = ''; this.hidden = false; this.disabled = false; this.checked = false; this.open = false; this.text = ''; this._value = null; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  hasAttribute(k) { return k in this.attrs; }
  get value() { return this._value ?? (this.tagName === 'SELECT' ? (this.children.find((c) => c.selected) || this.children[0])?.value : this.attrs.value) ?? ''; }
  set value(v) { this._value = String(v); }
  get id() { return this.attrs.id || ''; }
  set id(v) { this.attrs.id = v; }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.children = []; this.text = String(v); }
  append(...list) { for (const c of list) { const n = c instanceof Node ? c : Object.assign(new Node('#text'), { text: String(c) }); n.remove(); n.parentElement = this; this.children.push(n); } }
  appendChild(c) { this.append(c); return c; }
  prepend(c) { this.append(c); this.children.unshift(this.children.pop()); }
  replaceChildren(...list) { this.children = []; this.text = ''; this.append(...list); }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
  focus() { document.activeElement = this; }
  showModal() {}
  close() {}
  click() { this.dispatchEvent(new Event('click')); }
  matches(sel) {
    return sel.split(',').some((s) => {
      const m = /^([a-z0-9]*)((?:\[[^\]]+\])*)$/i.exec(s.trim());
      if (!m || (m[1] && m[1].toUpperCase() !== this.tagName)) return false;
      return [...m[2].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, k, v]) => { const got = this.attrs[k] ?? (k.startsWith('data-') ? this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] : undefined); return got !== undefined && (v === undefined || got === v); });
    });
  }
  closest(sel) { for (let n = this; n; n = n.parentElement) if (n.matches(sel)) return n; return null; }
  querySelectorAll(sel) { return this.children.flatMap((c) => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
globalThis.document = Object.assign(new EventTarget(), { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), body: new Node('body'), activeElement: null, visibilityState: 'visible' });
document.querySelector = (s) => document.body.querySelector(s);

(await load('i18n.js')).init({ strings: JSON.parse(source('lang/en.json')) });
const { t } = await load('i18n.js');
const Md = await load('model.js'), { build } = await load('build.js');
const PS = await load('plantsteel/plantsteel.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const model = (name = 'Sample') => new Md.Model(Md.starterState(name));
const beam = (y = 0, o = {}) => ({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [3000, y, 3000], ...o });
const refs = (m, f = () => true) => m.state.members.filter(f).map((x) => ({ kind: 'member', id: x.id }));
/** A platform 6000 x 3000, top of steel 3000, with guard rails on three edges and a ladder on the first. */
function deck(o = {}) {
  const m = model(), id = {};
  m.change('p', (tx) => {
    const add = (rec) => { const r = PS.clean({ ...PS.defaults(rec.kind), ...rec }); return tx.addPlant({ rec: r, phase: 1 }, r.kind === 'platform' ? PS.build(r).members : []).id; };
    id.p = add({ kind: 'platform', ...o });
    id.g = add({ kind: 'guard', host: { plant: id.p, edges: [0, 1, 2] }, gaps: [{ edge: 0, at: 1000, width: 900 }] });
    id.l = add({ kind: 'ladder', host: { plant: id.p, edge: 0, at: 4000 } });
  });
  return { m, id, mine: () => refs(m, (x) => x.gen), rec: (i) => m.state.plant.find((x) => x.id === i).rec };
}

await part('repeated ids', () => {
  const m = model(); let a; m.change('m', (tx) => { a = tx.addMember(beam()); tx.addMember(beam(1000)); tx.addMember(beam(2000)); });
  const j = JSON.parse(m.toJSON()); j.members[1].id = a;
  const far = [100000, 100001, 100002, 100003].map((n) => 'm' + n); for (const id of far) j.members.push({ ...j.members[2], id });
  const back = model(), r = back.load(JSON.stringify(j));
  ok(far.every((id) => back.member(id)?.start[1] === 2000) && new Set(back.state.members.map((x) => x.id)).size === 7, 'the one that repeats gets a number nobody has: no other loses its own');
  ok(r.warnings.includes(t('model.warn.twice', { n: 1 })), 'and it is said: ' + r.warnings);
});
await part('a file over the limits', () => {
  const m = model(); m.change('b', (tx) => tx.addMember(beam()));
  const j = JSON.parse(m.toJSON());
  ok(!new Md.Model().load(JSON.stringify(j)).cut, 'an ordinary file is whole');
  j.levels = Array.from({ length: 230 }, (_, i) => ({ name: 'L' + i, z: i * 100 }));   // 200 are read
  j.members[0].holes = Array.from({ length: 2005 }, (_, i) => ({ id: 'h' + (i + 100), face: 'web', x: 100 + i, y: 0, d: 10 }));   // 2000 are
  const r = new Md.Model().load(JSON.stringify(j));
  ok(r.cut === true && r.warnings[0] === t('model.warn.cut', { n: 35 }), '30 levels and 5 holes left out are told: ' + r.warnings[0]);
  ok(/file\.writable && !cut \? file : null/.test(source('detailcraft.js')), 'and Save does not go over that file');
});
await part('versions', () => {
  const a = model(), b = model(); a.change('n', (tx) => tx.setName('A')); b.change('n', (tx) => tx.setName('B'));
  ok(a.version !== b.version && a.dirty && !model().dirty, 'a result kept by version is not taken for another model\'s');
  ok(!/\bm\.version = /.test(source('ifc-import-ui.js')), 'nor is one of an imported model, whose version nobody sets by hand');
});
await part('phases', () => {
  const m = model(), id = m.change('p', (tx) => tx.addMember(beam()));
  m.change('p', (tx) => { tx.addPhase({ n: 7, name: 'Seven' }); tx.addBolt({ d: 20, grade: 'A325', kind: 'BOLT', from: [500, 0, 3000], to: [500, 0, 3060], head: [500, 0, 3000], axis: [0, 0, 1], length: 60, grip: 40, parts: [id], phase: 7 }); });
  const j = JSON.parse(m.toJSON()); j.phases = j.phases.filter((p) => p.n !== 7);
  const r = new Md.Model(); r.load(JSON.stringify(j));
  ok(r.state.bolts[0].phase === 7 && r.state.phases.some((p) => p.n === 7), 'a phase that only loose bolts are in is listed');
  let said = ''; try { m.change('d', (tx) => tx.removePhase(7)); } catch (e) { said = e.message; }
  ok(said, 'and is not deleted from under them');
  const q = deck(), ph = (i) => q.m.state.plant.find((x) => x.id === i).phase || 1;
  q.m.change('ph', (tx) => { tx.addPhase('Two'); tx.setPhaseOf(q.mine().slice(1), 2); });
  ok(ph(q.id.p) === 1, 'a platform with a member left in phase 1 stays there');
  q.m.change('ph', (tx) => tx.setPhaseOf(q.mine(), 2));
  ok(build(q.m.state).parts.every((p) => p.phase === 2), 'with all of them in phase 2 so are its deck, rails and ladder');
});
await part('an edit made while the file is written', async () => {
  const { writeModel } = await load('save-file.js'), m = model(); m.change('a', (tx) => tx.setName('One'));
  let done; const sent = [], host = { save: (o) => { sent.push(o); return new Promise((r) => { done = r; }); } };
  let job = writeModel(host, m, { target: null, name: 'x' });
  m.change('b', (tx) => tx.setName('Two')); done({ ok: true }); await job;
  ok(m.dirty && /One/.test(sent[0].data) && !/Two/.test(sent[0].data), 'is still unsaved');
  job = writeModel(host, m, {}); done({ ok: true }); await job;
  ok(!m.dirty, 'until it is saved too');
  const src = source('detailcraft.js');
  ok(!/ST\.model\.markSaved\(\)/.test(src) && /ST\.model !== m\) return told\(\)/.test(src), 'and a model opened meanwhile does not take the file for its own');
});
await part('recovered work keeps a copy', async () => {
  const { Autosave, memoryStore } = await load('app-autosave.js');
  for (const [answer, left] of [[false, 1], [undefined, 0], [true, 0]]) {
    const store = memoryStore(); let live = ['s1'];
    const mk = (session) => new Autosave({ app: 'x', store, session, alive: async () => live, delay: 1, maxWait: 1, start: false });
    const d = mk('s1').doc({ id: 'open', name: 'Work', snapshot: () => ({ data: { text: 'abc' } }) });
    d.changed(); await d.save(); live = ['s2'];
    const two = mk('s2'), over = two.offer({ list: await two.orphans(), onRecover: async () => answer });
    document.body.querySelector('[data-autosave-recover]').click(); await over;
    eq((await two.records()).length, left, `the app has its own copy: ${answer} → old copies left`);
  }
  ok(/refreshAutosave\(\);\s*return adoc\.save\(\);/.test(source('detailcraft.js')), 'recovered work gets its own copy before the old one goes');
});
await part('undo past the limit', async () => {
  const { mountUndoHook } = await load('undo-hook.js'), m = model(), told = [];
  mountUndoHook({ getModel: () => m, win: { dispatchEvent: (e) => told.push(e.detail.data) } });
  for (let i = 1; i <= 205; i++) m.change('step ' + i, (tx) => tx.setName('N' + i));
  eq([told.length, m.undoStack.length], [205, 200], 'all 205 steps are told to Studio, though 200 are kept');
});
await part('own sections', () => {
  ok(!/state\.customProfiles/.test(source('detailcraft.js')), 'the foundation tab finds a column of the model\'s own section, under the name the model has them by');
});
await part('first view', async () => {   // seen in the app: the sample opened right after the page left the 3D view empty
  const src = source('view3d.js');
  ok(/this\.root\.scale\.setScalar\(MM\);\s*this\.root\.updateMatrixWorld\(\)/.test(src), 'a model opened before the first frame is measured in meters, as it is drawn');
  ok(/this\.controls\.target\.copy\(at\)/.test(src), 'new controls keep what was looked at');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
