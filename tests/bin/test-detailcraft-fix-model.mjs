#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-fix-model.mjs — the model and its file, saving, recovering, live sessions, moving, mirroring and copying, stairs, platforms, guard
 * rails, ladders, framing panels and lifts: one group of checks for each defect put right. Expected figures are worked by hand. DOM-free, invented models only.
 *   node bin/test-detailcraft-fix-model.mjs [--build dev]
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
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), X = await load('transform.js'), Cb = await load('clipboard.js');
const PS = await load('plantsteel/plantsteel.js'), { getProfile } = await load('profiles.js'), { STAIR_DEFAULTS } = await load('stair.js'), SS = await load('steelstair/steelstair.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const model = (name = 'Sample') => new Md.Model(Md.starterState(name));
const beam = (y = 0, o = {}) => ({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [3000, y, 3000], ...o });
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const refs = (m, f = () => true) => m.state.members.filter(f).map((x) => ({ kind: 'member', id: x.id }));

// ---------- moving, turning and mirroring ----------
await part('mirrored angles', () => {
  for (const profile of ['L100x100x10', 'L6x4x3/8']) {
    const m = model(); let id;
    m.change('a', (tx) => { id = tx.addMember(beam(0, { profile, position: 'middle' })); tx.addHole(id, { face: 'web', x: 400, y: 10, d: 18 }); tx.addHole(id, { face: 'bottom', x: 700, y: 5, d: 14 }); });
    const was = m.member(id).holes.map((h) => [h.face, h.d]);
    // across the vertical plane along the beam: an equal angle keeps its line and its legs trade places
    m.change('mi', (tx) => X.transformRefs(tx, tx.s, refs(m), X.mirrorXf([0, 0], [1000, 0])));
    const now = Object.fromEntries(m.member(id).holes.map((h) => [h.d, h.face]));
    if (profile === 'L100x100x10') eq(now, { 14: 'web', 18: 'bottom' }, 'equal angle: the 18 mm hole of the upright leg is in the flat leg of the image, which stood up');
    else eq(now, Object.fromEntries(was.map(([f, d]) => [d, f])), 'unequal angle: the legs are not of one size, so each hole stays in its leg');
  }
});
await part('a mirrored unequal angle set back at one end', () => {
  // a brace is cut back where it lands on its gusset: its holes are measured from that cut, so in the image they are the steel's length less x
  const m = model(); let id, c;
  m.change('a', (tx) => { c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); id = tx.addMember({ type: 'brace', profile: 'L6x4x3/8', start: [0, 0, 1000], end: [3000, 0, 4000] }); tx.addHole(id, { face: 'web', x: 1400, y: 10, d: 18 }); tx.addConnection({ type: 'gusset', brace: id, end: 'start', support: c, params: {} }); });
  const L = build(m.state).byId.get(id).length;
  ok(L < 4242.64 - 50, 'the brace is shorter than its line of 4242.6: ' + L);
  m.change('mi', (tx) => X.transformRefs(tx, tx.s, refs(m), X.mirrorXf([0, 0], [1000, 0])));
  near(m.member(id).holes[0].x, L - 1400, 0.01, 'the hole 1400 from one cut end is the length less 1400 from the other');
});
await part('mirrored countersinks', () => {
  const cone = { D: 22, angle: 90, side: 'near' };
  // web hole of an I: the near side is one side of the web; mirrored across the beam's own plane it is the other
  const sideOf = (profile, face, line) => { const m = model(); let id; m.change('a', (tx) => { id = tx.addMember(beam(0, { profile })); const h = tx.addHole(id, { face, x: 500, y: face === 'web' ? 0 : 30, d: 18 }); tx.setHoleCone(id, h, cone); }); const at = (p) => (p.holes[0].cone.side === 'near' ? 1 : -1) * p.frame.u[1], a = at(build(m.state).byId.get(id)); m.change('mi', (tx) => X.transformRefs(tx, tx.s, refs(m), X.mirrorXf(...line))); return [a, at(build(m.state).byId.get(id)), m.member(id).holes[0].cone.side]; };
  const [a, b, s] = sideOf('W12x26', 'web', [[0, 0], [1000, 0]]);
  ok(Math.sign(a) === -Math.sign(b) && s === 'far', `a web countersunk toward ${a} in y is countersunk toward ${-a} in the image: ${b}`);
  const f = sideOf('W12x26', 'top', [[0, 0], [1000, 0]]);
  ok(f[2] === 'near', 'a flange hole of an I is still seen from the same side');
});
await part('mirrored and turned stairs', () => {
  const m = model(); m.change('s', (tx) => tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 0, y: 0, z: 0, rise: 3000, rails: 'left' }));
  const id = m.state.stairs[0].id, r = [{ kind: 'stair', id }], railY = () => build(m.state).parts.filter((p) => p.stair && /rail/i.test(p.role)).map((p) => p.start[1]);
  const y0 = railY(); m.change('mi', (tx) => X.transformRefs(tx, tx.s, r, X.mirrorXf([0, 0], [1000, 0]))); const y1 = railY();
  ok(m.stair(id).rails === 'right' && y0.length && y0.length === y1.length && y0.every((y) => y * y0[0] > 0) && y1.every((y) => y * y0[0] < 0), 'a rail on the left is on the right of the image');
  const c = X.selectionCenter(m.state, r);
  ok(c && c.every(Number.isFinite) && c[0] > 1000, 'the stair has a middle to be turned about: ' + c);
});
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
/** How many members of a platform are not where its record makes them. */
const drift = (m, id) => PS.build(m.state.plant.find((x) => x.id === id).rec).members.filter((g) => { const x = m.state.members.find((q) => q.gen === id + ':' + g.key); return !x || dist(x.start, g.start) > 0.01 || dist(x.end, g.end) > 0.01; }).length;
await part('a platform moved and turned whole', () => {
  const q = deck(), by = [500, -700, 1200], before = build(q.m.state);
  q.m.change('mv', (tx) => X.transformRefs(tx, tx.s, q.mine(), X.moveXf(...by)));
  const after = build(q.m.state);
  eq([q.rec(q.id.p).origin.slice(0, 2), q.rec(q.id.p).z, q.rec(q.id.l).bottomZ], [[500, -700], 4200, 1200], 'moved 500, -700, 1200: the record goes too');
  ok(before.parts.length === after.parts.length && before.parts.every((p) => { const n = after.byId.get(p.id); return n && dist(p.start.map((v, i) => v + by[i]), n.start) < 0.01 && dist(p.end.map((v, i) => v + by[i]), n.end) < 0.01; }), 'the deck, the rails and the ladder went with the beams');
  ok(drift(q.m, q.id.p) === 0, 'and the next change of the platform finds its members where they are');
  const q2 = deck(), b2 = build(q2.m.state);
  q2.m.change('t', (tx) => X.transformRefs(tx, tx.s, q2.mine(), X.rotateXf([0, 0], 90)));
  const a2 = build(q2.m.state);   // a quarter turn: x, y → -y, x
  ok(b2.parts.every((p) => { const n = a2.byId.get(p.id); return n && dist([-p.start[1], p.start[0], p.start[2]], n.start) < 0.01; }) && drift(q2.m, q2.id.p) === 0, 'turned 90 degrees: all of it');
});
await part('members that leave their platform', () => {
  const q = deck(), some = q.mine().slice(0, 2); let r;
  q.m.change('mv', (tx) => { r = X.transformRefs(tx, tx.s, some, X.moveXf(0, 0, 100)); });
  ok(r.notes.find((n) => n.key === 'xf.note.detached')?.n === 2 && some.every((s) => !q.m.member(s.id).gen), 'two moved alone are detached, and it is said');
  const at = JSON.stringify(q.m.member(some[0].id).start);
  q.m.change('again', (tx) => tx.updatePlant(q.id.p, { ...q.rec(q.id.p) }, PS.build(q.rec(q.id.p)).members));
  eq(JSON.stringify(q.m.member(some[0].id)?.start), at, 'so making the platform again leaves the moved one alone');
  const q2 = deck(); q2.m.change('mi', (tx) => { r = X.transformRefs(tx, tx.s, q2.mine(), X.mirrorXf([0, 0], [0, 1000])); });
  ok(r.notes.some((n) => n.key === 'xf.note.detached') && q2.mine().length === 0, 'mirrored members are plain members');
  const q3 = deck(), two = q3.mine().slice(0, 2).map((x) => q3.m.member(x.id));
  q3.m.change('many', (tx) => X.applyToMany(tx, tx.s, two.map((x) => x.id), 'material', 'S275'));
  ok(two.every((x) => q3.m.member(x.id).material === 'S275' && !q3.m.member(x.id).gen), 'changed together with others: detached, as when changed alone');
});

// ---------- the clipboard ----------
await part('copies', () => {
  const m = model(), dst = model(), keys = ['stringer', 'postSection', 'crossSection', 'railSection', 'postSection2', 'balusterBar'], own = Object.fromEntries(keys.map((k, i) => [k, 'SHOP' + i]));
  m.change('s', (tx) => { keys.forEach((k, i) => tx.addProfile({ name: 'SHOP' + i, kind: 'RHS', d: 40 + i, b: 40, t: 4, h: 40 + i })); tx.addStair({ ...STAIR_DEFAULTS, gen: 1, rise: 4000, landings: 1, ...own }); });
  const c = Cb.copyClip(m.state, [{ kind: 'stair', id: m.state.stairs[0].id }], {});
  dst.change('p', (tx) => Cb.pasteInto(tx, Cb.readClip(c.clip), [0, 0, 0]));
  eq(keys.filter((k) => !getProfile(own[k], dst.state.profiles)), [], 'a copied stair brings every section it names');
  const w = model(); let id; w.change('a', (tx) => { id = tx.addMember(beam(0, { panel: 'p1w' })); });
  w.change('p', (tx) => Cb.pasteInto(tx, Cb.readClip(Cb.copyClip(w.state, [{ kind: 'member', id }], {}).clip), [0, 5000, 0]));
  ok(w.state.members.length === 2 && w.member(id).panel === 'p1w' && !w.state.members[1].panel, 'the copy of a panel\'s stud is not the panel\'s: placing that panel again leaves it');
});
await part('cut', async () => {
  const { mountClipboard } = await load('clipboard-ui.js'), m = model(), said = []; let id;
  m.change('b', (tx) => { id = tx.addMember(beam()); });
  const pic = m.change('pic', (tx) => tx.addPicture({ name: 'p', hash: m.pictureSrcs.put('data:image/png;base64,iVBORw0KGgo='), px: [10, 10], mmPerPx: 1, x: 0, y: 0, z: 0, opacity: 1 }));
  let sel = [{ kind: 'member', id }, { kind: 'picture', id: pic }];
  const ST = { model: m, settings: { conns: true } };
  const clip = mountClipboard({ ST, ui: {}, mm: String, model: m, settings: ST.settings, print: (s) => said.push(s), renderBar() {}, setTool() {}, renderProps() {}, edit: (l, f) => m.change(l, f), selected: () => sel, setSelection: (r) => { sel = r; },
    deleteRefs: (list, label) => { const ids = (k) => list.filter((r) => r.kind === k).map((r) => r.id); sel = []; m.change(label, (tx) => { tx.removeMembers(ids('member')); tx.removePictures(ids('picture')); }); return true; } });
  clip.cutSelection();
  ok(!m.member(id) && m.picture(pic), 'Cut takes the beam and leaves the picture, which no copy holds');
  eq(sel, [{ kind: 'picture', id: pic }], 'and it stays selected');
});

// ---------- the file ----------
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

// ---------- saving, recovering, undo ----------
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

// ---------- live sessions ----------
const wire = (L) => { const sent = []; L.bind({ c: 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }); return sent; };
await part('another file during a session', async () => {
  const { createLive } = await load('live.js'), a = model('One'), b = model('Two'); let open = a;
  const L = createLive(() => open); wire(L); open = b;
  L.apply([{ o: 'put', path: ['name'], v: 'From the session' }], 'remote');
  eq([a.state.name, b.state.name], ['From the session', 'Two'], 'what comes in late stays in the model of the session');
  const { leaveSession } = await load('save-file.js'), calls = [], c = (role) => ({ role, final: false, end: () => calls.push('end'), leave() { calls.push('leave'); this.final = true; } }), h = c('host'), g = c('editor');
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

// ---------- platforms, guard rails, ladders ----------
const profileOf = (n) => getProfile(n, []);
await part('a rack on a floor', () => {
  const r = PS.clean({ ...PS.defaults('rack'), baseZ: 4000 });
  ok(r && Math.min(...PS.build(r, { profileOf }).members.map((m) => Math.min(m.start[2], m.end[2]))) === 4000, 'its tiers are measured from its base, so one at 4000 can be made');
});
await part('heights over a grating', () => {
  for (const [dk, up] of [[{ kind: 'grating', barDepth: 30 }, 30], [{ kind: 'grating', barDepth: 40 }, 40], [{ kind: 'chequer', t: 6 }, 6]]) {
    const { m, id } = deck({ deck: dk }), b = build(m.state), who = dk.kind + ' ' + up, of = (i, role) => b.parts.filter((p) => p.plant === i && p.role === role);
    const top = of(id.g, 'Top rail')[0], panel = b.parts.find((p) => p.plant === id.p && /^PL/.test(p.profile.name));
    near(panel.start[2] + panel.profile.t / 2, 3000 + up, 0.01, who + ': the top of the deck');
    near(top.start[2] + top.profile.depth / 2, 3000 + up + 1066.8, 0.1, who + ': the rail is 42 in. over the walking surface');
    const posts = of(id.g, 'Rail post');
    ok(posts.length > 4 && posts.every((p) => Math.abs(p.start[2] - 3000) < 0.01), who + ': the posts stand on the steel at 3000');
    const inY = Math.min(...b.parts.filter((p) => p.plant === id.p && /^PL/.test(p.profile.name)).flatMap((p) => { const w = +/x([\d.]+)$/.exec(p.profile.name)[1] / 2; return Math.abs(p.start[0] - p.end[0]) > 1 ? [p.start[1] - w] : [p.start[1], p.end[1]]; }));
    ok(inY >= posts[0].profile.depth / 2 - 0.01, who + ': no deck panel is cut through by a post: ' + inY);
  }
});
await part('beams between corner columns', () => {
  // three spans of 2000 and two of 1500 on four columns: nothing may end where neither a column nor another beam is
  const rec = PS.clean({ ...PS.defaults('platform'), columns: 'corners', spansX: [2000, 2000, 2000], spansY: [1500, 1500] }), all = PS.build(rec, { profileOf }).members;
  const beams = all.filter((m) => m.type === 'beam'), cols = all.filter((m) => m.type === 'column'), on = (p, m) => { const L = dist(m.start, m.end), d = m.end.map((v, i) => (v - m.start[i]) / L), s = p.reduce((q, v, i) => q + (v - m.start[i]) * d[i], 0); return s > 1 && s < L - 1 && dist(p, m.start.map((v, i) => v + d[i] * s)) < 1; };
  const air = beams.flatMap((b) => [b.start, b.end].filter((p) => !cols.some((c) => dist(p.slice(0, 2), c.start.slice(0, 2)) < 1) && !beams.some((o) => o !== b && on(p, o))));
  ok(cols.length === 4 && air.length === 0, 'every beam ends on a column or on a beam that runs past: ' + air.length + ' ends in the air');
  const inner = beams.filter((b) => Math.abs(b.start[1] - 1500) < 1 && Math.abs(b.end[1] - 1500) < 1), side = beams.filter((b) => b.start[0] === b.end[0] && Math.abs(b.start[0]) < 1);
  ok(inner.length === 1 && side.length === 1 && side[0].profile === rec.mainSection, 'and the side beam that carries the middle one is a main beam: ' + side.map((x) => x.profile));
});
await part('pipe loads in the combinations', async () => {
  const { mountPlant } = await load('plant-ui.js'), { cleanAnalysis } = await load('analysis.js'), m = model(), rec = PS.clean(PS.defaults('rack')); for (const x of rec.tiers) x.load = 5;
  const gens = PS.build(rec, { profileOf }).members, add = (y) => m.change('r', (tx) => tx.addPlant({ rec: { ...rec, origin: [0, y, 0] }, phase: 1 }, gens));
  add(0); add(30000);
  m.change('c', (tx) => { tx.s.analysis = cleanAnalysis({ cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 1, loads: [] }], combos: [1.4, 0.9].map((f, i) => ({ id: 'k' + i, name: 'k' + i, limit: 'strength', factors: [{ case: 'D', f }] })) }); });
  const root = new Node('div'), drop = () => root.querySelector('[data-plant-delete]').click(), f = () => m.state.analysis.combos.map((c) => c.factors.find((x) => x.case === 'Piping')?.f);
  mountPlant({ ST: { model: m }, print() {}, edit: (l, fn) => m.change(l, fn), root, restoreFocus() {} }).openPlant();
  drop(); eq(f(), [1.4, 0.9], 'the pipes are dead load: they take the factor Dead has in each combination');
  add(30000); m.change('old', (tx) => { for (const c of tx.s.analysis.combos) c.factors.find((x) => x.case === 'Piping').f = 1; });
  drop(); eq(f(), [1.4, 0.9], 'and the 1 an older file has is put right at the next change');
});
await part('uprights of a turned platform', () => {
  for (const [angle, edge] of [[0, 0], [0, 1], [30, 0], [30, 1]]) {
    const m = model(); let g, l;
    m.change('p', (tx) => { const p = PS.clean({ ...PS.defaults('platform'), angle }), id = tx.addPlant({ rec: p, phase: 1 }, PS.build(p).members).id, add = (r) => tx.addPlant({ rec: PS.clean({ ...PS.defaults(r.kind), ...r }), phase: 1 }, []).id; g = add({ kind: 'guard', host: { plant: id, edges: [edge] } }); l = add({ kind: 'ladder', host: { plant: id, edge, at: 1500 } }); });
    const b = build(m.state), who = `turned ${angle}, edge ${edge + 1}`, dot = (p, q) => p.reduce((s, v, i) => s + v * q[i], 0);
    const post = b.parts.find((p) => p.plant === g && p.role === 'Rail post'), rail = b.parts.find((p) => p.plant === g && p.role === 'Top rail'), k = Math.abs(dot(post.frame.u, rail.frame.x));
    ok(Math.min(k, 1 - k) < 1e-4, who + ': a guard post is square to its rail: ' + k);
    const S = b.parts.filter((p) => p.plant === l && /stile/i.test(p.role)), rung = b.parts.find((p) => p.plant === l && /rung/i.test(p.role));
    near(S.length === 2 ? dist(S[0].start.slice(0, 2), S[1].start.slice(0, 2)) - Math.abs(dot(S[0].frame.u, rung.frame.x)) * S[0].profile.width - Math.abs(dot(S[0].frame.v, rung.frame.x)) * S[0].profile.depth : NaN, PS.defaults('ladder').clearWidth, 0.05, who + ': the ladder\'s clear width');
  }
});

// ---------- stairs ----------
const stair = (o) => { const m = model(); m.change('s', (tx) => tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 0, y: 0, z: 0, ...o })); return { m, id: m.state.stairs[0].id, b: build(m.state) }; };
await part('a landing of grating', () => {
  const { b } = stair({ rise: 4500, landings: 1, endCuts: 'floor', treadType: 'grating', rails: 'both' }), beams = b.parts.filter((x) => /beam[LR]$/.test(x.id)), top = beams[0].start[2] + beams[0].profile.depth / 2;
  const rec = SS.clean({ ...STAIR_DEFAULTS, rise: 4500, landings: 1, endCuts: 'floor', treadType: 'grating' });
  // the landing is a whole number of risers up; its bars stand on the beams, so these are one bar depth under it
  const riser = SS.solve(rec).riser, bar = rec.tread.barDepth, level = Math.round((top + bar) / riser) * riser;
  near(top, level - bar, 0.05, `the landing beams are the ${bar} mm of the bars under the walking surface at ${level.toFixed(1)}`);
  const rail = b.parts.filter((x) => x.id.includes('.rl1') && /Rail post|Baluster/.test(x.role));
  ok(rail.length > 4 && rail.every((x) => Math.abs(x.start[2] - top) < 0.05), 'the landing\'s rail stands on the beams, not in the air over them: ' + rail[0]?.start[2]);
  const f2 = b.parts.find((x) => x.id.endsWith('.f2stringerL')), dz = f2.end[2] - f2.start[2], sin = dz / dist(f2.start, f2.end), tan = dz / (f2.end[0] - f2.start[0]);
  const low = Math.min(...[-1, 1].map((s) => { const v = s * f2.profile.depth / 2, f = f2.frame, e = f2.endCuts.start, a = (e.x0 || 0) + (e.kv || 0) * v; return f.o[2] + f.x[2] * a + f.v[2] * v; }));
  near(low, top, 0.5, 'the second flight stands on them');
  const foot = f2.start[0] + (top - f2.start[2]) / tan + f2.profile.depth / 2 / sin;
  ok(Math.max(beams[0].start[0], beams[0].end[0]) > foot - 0.5, `and they reach under its whole foot: ${beams[0].end[0].toFixed(1)}, ${foot.toFixed(1)}`);
});
await part('posts of a turned stair', () => {
  const { b } = stair({ rise: 4000, landings: 1, rails: 'both', dir: 30 }), run = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6), 0], dot = (p, q) => Math.abs(p.reduce((s, v, i) => s + v * q[i], 0));
  const up = b.parts.filter((p) => p.stair && Math.abs(p.start[0] - p.end[0]) < 0.01 && Math.abs(p.start[1] - p.end[1]) < 0.01 && p.end[2] !== p.start[2] && !/^(D|RD|CHS)/.test(p.profile.kind));
  ok(up.length > 4 && up.every((p) => { const k = dot(p.frame.u, run); return Math.min(k, 1 - k) < 1e-4; }), up.length + ' posts and balusters are square to the flight');
});
await part('a stair that does not fit', () => {
  const { m, id, b } = stair({ rise: 4000, run: 900, landings: 1 });
  ok(!b.parts.length && !b.welds.length && b.problems.some((p) => p.ref === id), 'a run of 900 with a landing of 900 in it makes nothing for the lists, and says why: ' + b.parts.length + ' parts');
  ok(X.selectionCenter(m.state, [{ kind: 'stair', id }]), 'and can still be moved');
});

// ---------- framing panels and lifts ----------
await part('framing panels', async () => {
  const F = await load('framing.js');
  const wall = (n) => F.wallPanel({ length: 900 + n * 1800, openings: Array.from({ length: n }, (_, i) => ({ x: 600 + i * 1800, width: 700 + i * 20, height: 1100 - i * 25, sill: 700 + i * 13 })) });
  for (const n of [1, 5, 15]) {
    const p = wall(n), rows = F.cutList(p), pages = (F.panelPages || ((q, o) => [F.panelPage(q, o)]))(p, { title: 'Wall' }), T = pages.flatMap((g) => g.items.filter((i) => i.k === 'text' && i.h === 3.2));
    const lost = rows.filter((r) => !T.some((a) => a.s === r.mark && T.some((b) => b.y === a.y && b.x > a.x && b.x < a.x + 125 && b.s === String(Math.round(r.length * 10) / 10))));
    eq(lost.map((r) => r.mark), [], `${n} openings, ${rows.length} rows: all of them are on a sheet`);
  }
  const p = wall(1), o = p.spec.openings[0], svg = F.panelSvg(p), box = svg.match(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)" fill="none"/).slice(1).map(Number), M = Math.max(p.width, p.height) * 0.12;
  near(M + p.height - box[0] - box[1], o.sill, 0.2, 'the opening is drawn where its sill is cut, 700 up');
  // two panels, the first deleted: the next must not take the second's id, nor that of pieces that were placed
  const src = source('framing-ui.js');
  ok(!/'p' \+ \(x\.length \+ 1\)/.test(src), 'a new panel is not numbered by how many there are');
  const id = F.newPanelId({ framing: { panels: [{ id: 'p2w' }] }, members: [{ id: 'm1', panel: 'p3w' }] }, 'wall');
  eq(id, 'p4w', 'after p2w and placed pieces of p3w');
});
await part('lifts', async () => {
  const E = await load('erection.js'), W = getProfile('W12x26', []);
  const need = (position, rotation = 0) => { const m = model(); m.change('b', (tx) => tx.addMember(beam(0, { position, rotation }))); const b = build(m.state); return E.plan(m.state, b, markParts(b, {}), { cranes: [{ id: 'c1', at: [0, -5000], chart: [{ radius: 30, kg: 9000 }] }], headroom: 1000, clearance: 500 }).picks[0].hookNeed; };
  // line at 3000, headroom 1000, clearance 500: 4500 over the line, and what of the section is above it
  near(need('top'), 4500, 0.01, 'top of steel on the line'); near(need('middle'), 4500 + W.d / 2, 0.01, 'the middle on the line'); near(need('bottom'), 4500 + W.d, 0.01, 'the bottom on the line'); near(need('middle', 90), 4500 + W.bf / 2, 0.01, 'lying on its side');
  const ids = E.cleanSetup({ cranes: [{ id: 'c1' }, { id: 'c2' }, { id: 'c2' }] }).cranes.map((c) => c.id);
  ok(new Set(ids).size === 3 && ids[1] === 'c2', 'two cranes with one id are two: ' + ids);
  ok(E.freeCraneId([{ id: 'c2' }]) !== 'c2', 'as one added after another was deleted');
});
await part('first view', async () => {   // seen in the app: the sample opened right after the page left the 3D view empty
  const src = source('view3d.js');
  ok(/this\.root\.scale\.setScalar\(MM\);\s*this\.root\.updateMatrixWorld\(\)/.test(src), 'a model opened before the first frame is measured in meters, as it is drawn');
  ok(/this\.controls\.target\.copy\(at\)/.test(src), 'new controls keep what was looked at');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
