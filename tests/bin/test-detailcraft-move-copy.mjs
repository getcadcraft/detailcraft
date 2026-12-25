#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-move-copy.mjs — moving, turning, mirroring and copying: members, stairs, racks and platforms. Expected figures are worked by hand, invented models only.
 *   node bin/test-detailcraft-move-copy.mjs [--build dev]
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
const Md = await load('model.js'), { build } = await load('build.js'), X = await load('transform.js'), Cb = await load('clipboard.js');
const PS = await load('plantsteel/plantsteel.js'), { getProfile } = await load('profiles.js'), { STAIR_DEFAULTS } = await load('stair.js');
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
await part('a rack raised past its first tier', () => {
  // its tiers are measured from its base, so the base can be above the level the first one was at
  const m = model(), rec = PS.clean(PS.defaults('rack')), up = rec.tiers[0].z + 1000; let r;
  m.change('r', (tx) => tx.addPlant({ rec, phase: 1 }, PS.build(rec).members));
  m.change('mv', (tx) => { r = X.transformRefs(tx, tx.s, refs(m), X.moveXf(0, 0, up)); });
  ok(!r.notes.length && m.state.plant[0].rec.baseZ === rec.baseZ + up && drift(m, m.state.plant[0].id) === 0, 'goes whole');
});
await part('a stair that does not fit', () => {
  const m = model(); m.change('s', (tx) => tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 0, y: 0, z: 0, rise: 4000, run: 900, landings: 1 }));
  ok(X.selectionCenter(m.state, [{ kind: 'stair', id: m.state.stairs[0].id }]), 'can still be moved');
});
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

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
