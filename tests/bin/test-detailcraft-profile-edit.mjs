#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-profile-edit.mjs — changing and removing a profile of the model's own: everything that has it follows in one undo step, what is
 * locked stays, drawings that were issued show the change, and two people in a live session cannot leave a member without its profile.
 * Invented examples only. No browser, light.
 *   node bin/test-detailcraft-profile-edit.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;   // what a live session loads, as the page's import map has it
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: '${VENDOR}/three/current/' + s.slice(6), format: 'module', shortCircuit: true }; const m = /^@noble\\/(\\w+)\\/(.*)$/.exec(s); return m ? { url: '${VENDOR}/noble-' + m[1] + '/current/' + m[2], format: 'module', shortCircuit: true } : n(s, c); }`));
(await load('i18n.js')).init({ strings: JSON.parse(read('lang/en.json')) });
const { Model, starterState, readModel } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { keptFrom } = await load('kept-marks.js');
const { partPrints, drawingSet } = await load('drawings.js'), Is = await load('issues.js'), { getProfile, cleanCustom, cleanLibrary } = await load('profiles.js');
const Ps = await load('plantsteel/plantsteel.js'), { genDefaults } = await load('stair-ui.js'), { STAIR_DEFAULTS } = await load('stair.js');
const Pe = await load('profile-edit.js').catch(() => ({}));
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' instead of ' + JSON.stringify(b));
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), m, a + ' instead of ' + b);
const why = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, String(e.stack).split('\n').slice(0, 2).join(' | ')); } };

const WRONG = { name: 'WB 400', kind: 'I', d: 400, bf: 180, tw: 8, tf: 12, r: 0 }, RIGHT = { ...WRONG, tw: 10, tf: 16 };
/** Two beams of the model's own section on a column, one end plate, and a catalog beam. */
function hall() {
  const m = new Model(starterState('Hall')), id = {};
  m.change('set', (tx) => {
    tx.addProfile(WRONG); tx.addProfile({ name: 'SPARE', kind: 'CHS', D: 60, t: 4 });
    id.col = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000], rotation: 90 });
    id.a = tx.addMember({ type: 'beam', profile: 'WB 400', start: [0, 0, 4000], end: [6000, 0, 4000] });
    id.b = tx.addMember({ type: 'beam', profile: 'WB 400', start: [0, 3000, 4000], end: [5000, 3000, 4000] });
    id.c = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 6000, 4000], end: [6000, 6000, 4000] });
    id.j = tx.addConnection({ type: 'endplate', beam: id.a, end: 'start', column: id.col });
  });
  return { m, id };
}
const change = (m, name, p) => m.change('change', (tx) => tx.updateProfile(name, p)), remove = (m, name) => m.change('remove', (tx) => tx.removeProfile(name));
const partOf = (m, id, opts) => build(m.state, opts).byId.get(id), steps = (m) => m.undoStack.length;
/** The built model without what JSON leaves out. */
const text = (b) => JSON.stringify({ parts: b.parts, bolts: b.bolts, welds: b.welds, problems: b.problems });

await part('sizes', () => {
  const { m, id } = hall(), cache = {}, before = JSON.stringify(m.state), n = steps(m), was = partOf(m, id.a, { cache });
  let ver = m.version;
  const r = change(m, 'wb 400', { ...RIGHT });
  same([r.profile.tf, r.users], [16, { members: [id.a, id.b], stairs: [], plant: [] }], 'what changed and who has it');
  const now = partOf(m, id.a, { cache, dirty: m.dirtySince(ver) }), other = partOf(m, id.b);
  near(now.profile.mass, (2 * 180 * 16 + (400 - 32) * 10) * 7850e-6, 'the mass per meter is that of the new sizes');
  ok(now.weight > was.weight * 1.25 && other.profile.tf === 16, 'every beam that has it weighs its new weight', was.weight + ' → ' + now.weight);
  ok(text(build(m.state, { cache })) === text(build(m.state)), 'nothing of the old sizes is kept from the last build');
  same([steps(m) - n, m.undo(), JSON.stringify(m.state) === before, steps(m)], [1, 'change', true, n], 'one undo step, and it takes all of it back');
  ok(m.redo() && getProfile('WB 400', m.state.profiles).tf === 16, 'redo');
  // the joint follows: its plate is welded and bolted to what is there now, and says when it no longer fits
  ver = m.version; change(m, 'WB 400', { ...RIGHT, d: 150, bf: 90 });
  const b = build(m.state, { cache, dirty: m.dirtySince(ver) });
  ok(b.problems.some((p) => p.ref === id.j), 'a joint that no longer fits is among the problems', JSON.stringify(b.problems));
  const k = steps(m); same([change(m, 'WB 400', { ...RIGHT, d: 150, bf: 90 }), steps(m)], [null, k], 'the same sizes again is no step');
});

await part('name', () => {
  const { m, id } = hall(), D = genDefaults(), ids = {};
  m.change('set', (tx) => {
    tx.addProfile({ name: 'U 200', kind: 'C', d: 200, bf: 75, tw: 8.5, tf: 11.5 }); tx.addProfile({ name: 'Post 50', kind: 'RHS', h: 50, b: 50, t: 4 });
    ids.s = tx.addStair({ ...STAIR_DEFAULTS, stringer: 'U 200' }); ids.g = tx.addStair({ ...D, gen: 1, x: 5000, stringer: 'U 200', postSection2: 'Post 50', railSection: 'Post 50' });
    ids.w = tx.addPlant({ rec: { ...Ps.defaults('guard'), postSection: 'Post 50', railSection: 'Post 50', path: [[0, 0, 0], [3000, 0, 0]] } }).id;
    const rack = { ...Ps.defaults('rack'), columnSection: 'WB 400' }; rack.tiers = rack.tiers.map((x) => ({ ...x, beamSection: 'WB 400' }));
    ids.r = tx.addPlant({ rec: rack }, Ps.build(rack, { profileOf: (n) => getProfile(n, m.state.profiles) }).members).id;
  });
  const before = JSON.stringify(m.state), shape = JSON.stringify(build(m.state).parts.map((p) => [p.id, p.length, p.weight]));
  change(m, 'U 200', { name: 'U 200 rolled', kind: 'C', d: 200, bf: 75, tw: 8.5, tf: 11.5 });
  same([m.stair(ids.s).stringer, m.stair(ids.g).stringer, m.stair(ids.g).railSection], ['U 200 rolled', 'U 200 rolled', 'Post 50'], 'both stairs follow the new name');
  change(m, 'Post 50', { name: 'SHS 50', kind: 'RHS', h: 50, b: 50, t: 4 });
  const g = m.stair(ids.g); same([g.postSection2, g.railSection, m.plant(ids.w).rec.postSection, m.plant(ids.w).rec.railSection], Array(4).fill('SHS 50'), 'the rails and the posts of a stair and of plant steel');
  change(m, 'WB 400', { ...WRONG, name: 'WB 400 x 60' });
  const rec = m.plant(ids.r).rec; same([m.member(id.a).profile, rec.columnSection, ...rec.tiers.map((x) => x.beamSection)], Array(2 + rec.tiers.length).fill('WB 400 x 60'), 'members and the rack');
  ok(m.state.members.filter((x) => x.gen).some((x) => x.profile === 'WB 400 x 60') && !JSON.stringify(m.state).includes('"WB 400"'), 'and the members the rack made');
  ok(JSON.stringify(build(m.state).parts.map((p) => [p.id, p.length, p.weight])) === shape, 'a new name alone changes no steel');
  for (let i = 0; i < 3; i++) m.undo(); ok(JSON.stringify(m.state) === before, 'undone');
  ok(!why(() => change(m, 'WB 400', { ...WRONG, name: 'wb 400' })) && m.member(id.b).profile === 'wb 400', 'capitals alone are a new name too');
  const all = [STAIR_DEFAULTS, D, ...Ps.KINDS.map((k) => Ps.defaults(k))], missed = [];   // a section a stair or plant steel gets later must be found too
  for (const d of all) { const seen = new Set(); Pe.eachSection(d, (r, k) => seen.add(r[k])); const walk = (x) => { for (const v of Object.values(x)) { if (typeof v === 'string' && getProfile(v) && !seen.has(v)) missed.push(v); else if (v && typeof v === 'object') walk(v); } }; walk(d); }
  same(missed, [], 'no section name of a stair or of plant steel is overlooked');
});

await part('what is refused', () => {
  const { m, id } = hall(), before = JSON.stringify(m.state), n = steps(m), no = (name, p, re, what) => { const s = why(() => change(m, name, p)); ok(re.test(s), what, s || 'it was let in'); };
  no('WB 400', { ...RIGHT, tf: 300 }, /do not fit inside/, 'sizes that make no section');
  no('WB 400', { ...RIGHT, tw: NaN }, /positive number/, 'an empty box');
  no('WB 400', { ...RIGHT, name: 'spare' }, /already a profile/, 'the name of another one');
  no('WB 400', { ...RIGHT, name: 'IPE300' }, /catalog name/, 'a catalog name');
  no('WB 400', { name: 'WB 400', kind: 'RHS', h: 400, b: 200, t: 10 }, /keeps its shape: it is used by 2 members\./, 'another shape while members have it');
  no('GONE', RIGHT, /no longer in the model/, 'one that is gone');
  same([JSON.stringify(m.state) === before, steps(m)], [true, n], 'and nothing changed');
  ok(!why(() => change(m, 'SPARE', { name: 'SPARE', kind: 'RHS', h: 60, b: 60, t: 4 })), 'one that nothing has can get another shape');
  // plates: a bend that the new thickness does not allow would be lost when the file is opened
  let pl; m.change('p', (tx) => { tx.addProfile({ name: 'FB 150x12', kind: 'FLAT', b: 150, t: 12 }); pl = tx.addMember({ type: 'plate', profile: 'FB 150x12', start: [0, 9000, 0], end: [600, 9000, 0], bends: [{ at: 100, angle: 90 }] }); });
  ok(m.member(pl).bends && /bend/i.test(why(() => change(m, 'FB 150x12', { name: 'FB 150x12', kind: 'FLAT', b: 150, t: 120 }))) && m.member(pl).bends.length === 1, 'a bent flat bar keeps its bends: a thickness they do not fit is refused');
  m.change('t', (tx) => tx.addBolt({ d: 20, length: 60, head: [300, 9000, 6], axis: [0, 0, -1], on: pl })); change(m, 'FB 150x12', { name: 'FB 150x12', kind: 'FLAT', b: 150, t: 20 });
  near(m.state.bolts[0].head[2], 10, 'a bolt on the face of a flat bar stays on its face');
});

await part('remove', () => {
  const { m, id } = hall(), n = steps(m), s = why(() => remove(m, 'WB 400'));
  ok(/^Profile "WB 400" stays: it is used by 2 members\./.test(s) && steps(m) === n, 'one that members have stays, and it says how many', s);
  let st, w; m.change('s', (tx) => { st = tx.addStair({ ...genDefaults(), gen: 1, railSection: 'spare', postSection2: 'SPARE' }); w = tx.addPlant({ rec: { ...Ps.defaults('guard'), railSection: 'SPARE', path: [[0, 0, 0], [3000, 0, 0]] } }).id; });
  ok(why(() => remove(m, 'SPARE')).includes(`1 stair, 1 plant steel record (${w})`), 'stairs and plant steel too', why(() => remove(m, 'SPARE')));
  m.change('d', (tx) => { tx.removeStairs([st]); tx.removePlant(w); });
  remove(m, 'spare'); same(m.state.profiles.map((p) => p.name), ['WB 400'], 'one that nothing has goes');
  m.undo(); same(m.state.profiles.map((p) => p.name), ['WB 400', 'SPARE'], 'and comes back with undo');
  m.change('m', (tx) => { for (const x of [id.a, id.b]) tx.updateMember(x, { profile: 'W16x26' }); }); ok(!why(() => remove(m, 'WB 400')), 'once the members have another one, it can go');
});

await part('locked members', () => {
  const { m, id } = hall(), before = () => JSON.stringify(m.state);
  m.change('l', (tx) => tx.setLocked([id.a], true)); const was = before();
  for (const p of [RIGHT, { ...WRONG, name: 'OTHER' }]) { const s = why(() => change(m, 'WB 400', p)); ok(/^Not changed: it would change a locked part/.test(s) && before() === was, 'the profile of a locked member does not change, and it says so', s); }
  ok(!why(() => change(m, 'SPARE', { name: 'SPARE', kind: 'CHS', D: 60, t: 5 })), 'another one does');
  m.change('l', (tx) => tx.setLocked([id.a], false)); ok(!why(() => change(m, 'WB 400', RIGHT)), 'nor does it once it is unlocked');
});

await part('issued drawings and kept marks', () => {
  const { m, id } = hall(), all = () => { const b = build(m.state), k = markParts(b, { kept: m.state.keptMarks }); return { b, k, p: partPrints(b, k) }; };
  const first = all(), mark = first.k.partMark.get(id.a), mine = new Set([id.a, id.b]);
  m.change('i', (tx) => tx.keepMarks(keptFrom(first.k, [])));
  const moved = () => { const now = all(); return { now, by: ['detail', 'ga'].map((k) => [...now.p[k]].filter(([key, v]) => v !== first.p[k].get(key) && mine.has(key.slice(5))).length), rest: [...now.p.ga].filter(([key, v]) => v !== first.p.ga.get(key) && /^part:m\d+$/.test(key) && !mine.has(key.slice(5))).length }; };
  change(m, 'WB 400', RIGHT); let q = moved();
  same([q.by, q.rest], [[2, 2], 0], 'the parts that have it are clouded on every drawing that shows them, and no other member');
  same(q.now.k.partMark.get(id.a), mark, 'the mark that was issued stays with the part'); m.undo();
  same(moved().by, [0, 0], 'undone: as it was issued');
  // on the sheets themselves: the beam's own drawing and a plan
  const sheets = () => { const { b, k } = all(); return drawingSet(m.state, b, k).sheets; }, ids = ['assembly:' + first.k.asmMark.get(id.a), 'assembly:' + first.k.asmMark.get(id.c), sheets().find((s) => s.kind === 'plan' && s.prints['part:' + id.a]).id];
  m.change('i', (tx) => tx.addIssues(Is.planIssue(sheets(), [], ids, { date: '2026-12-30' })));
  const seen = () => { const set = sheets(), status = Is.sheetStatus(set, m.state.issues); return ids.map((x) => { const s = set.find((y) => y.id === x), on = new Set(s.clouds.map((c) => c.key.slice(5))); return [status.get(x).changed, on.has(id.a), on.has(id.c)]; }); };
  same(seen(), Array(3).fill([false, false, false]), 'issued: nothing is clouded'); change(m, 'WB 400', { ...RIGHT, bf: 220 });
  same(seen(), [[true, true, false], [false, false, false], [true, true, false]], 'its drawing and the plan show as changed, with a cloud round the beam; the drawing of another beam does not'); m.undo(); m.undo();
  // the old name for another section: the marks that were issued belong to the parts that had them
  change(m, 'WB 400', { ...WRONG, name: 'WB 400 light' }); let d; m.change('n', (tx) => { tx.addProfile(RIGHT); d = tx.addMember({ type: 'beam', profile: 'WB 400', start: [0, 3000, 8000], end: [5000, 3000, 8000] }); });
  q = all(); same([q.k.partMark.get(id.a), q.k.partMark.get(id.b), [...q.k.partMark].filter(([, v]) => v === first.k.partMark.get(id.b)).map(([x]) => x)], [mark, first.k.partMark.get(id.b), [id.b]], 'a new profile under an old name does not take the mark of a drawing that was issued');
  m.change('x', (tx) => { tx.removeMembers([d]); tx.updateMember(id.a, { profile: 'WB 400' }); }); ok(moved().now.p.ga.get('part:' + id.a) !== first.p.ga.get('part:' + id.a), 'and a part given it shows as changed');
});

await part('files, the clipboard and My profiles', () => {
  const { m, id } = hall(), old = JSON.parse(m.toJSON()); ok(!m.toJSON().includes('"rev"'), 'a model whose profiles are as they came is saved as before');
  same(JSON.parse(new Model(readModel(JSON.stringify(old)).state).toJSON()).profiles, old.profiles, 'and opens as before');
  change(m, 'WB 400', RIGHT);
  const back = new Model(readModel(m.toJSON()).state), prints = (x) => { const b = build(x.state); return [...partPrints(b, markParts(b)).detail]; };
  same(back.state.profiles, m.state.profiles, 'a changed one is saved and opened'); same(prints(back), prints(m), 'its drawings are the same after that');
  same([cleanCustom(m.state.profiles[0]).profile, cleanLibrary(m.state.profiles)[0]], [cleanCustom(RIGHT).profile, cleanCustom(RIGHT).profile], 'in My profiles and in another model it is a profile like any other');
  const timber = { name: 'TIM 38x140', kind: 'FLAT', b: 38, t: 140, density: 500 };
  m.change('f', (tx) => { tx.shareProfile(timber); tx.shareProfile(timber); }); same(m.state.profiles.filter((p) => p.name === 'TIM 38x140').length, 1, 'a framing panel brings its sizes once');
  change(m, 'TIM 38x140', { name: 'TIM 38x140', kind: 'FLAT', b: 38, t: 184 }); same(m.state.profiles.at(-1).density, 500, 'timber stays timber when its size is corrected');
  ok(/has other sizes/.test(why(() => m.change('f', (tx) => tx.shareProfile(timber)))), 'a panel placed again is never made of another size without a word');
});

await part('a live session', async () => {
  const { createLive } = await load('live.js'), base = hall(), START = JSON.stringify(base.m.state), { id } = base;
  /** Somebody's window on the model as it was; their edits are kept in `sent`. */
  const window_ = (c) => { const m = new Model(JSON.parse(START)), L = createLive(() => m), sent = []; L.bind({ c, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }); return { m, L, sent }; };
  /** Two edits made at the same moment reach the host in this order: what it lets in, and the host's model after them. */
  const race = (one, two) => { const host = window_(1), out = []; [one, two].forEach((fn, i) => { const w = window_(i + 2); fn(w.m); const ops = w.sent[0].ops, no = host.L.validate(ops); out.push(no); if (!no) host.L.apply(ops, 'remote'); }); return { out, state: host.m.state, lost: build(host.m.state).problems.filter((p) => /^Unknown profile/.test(p.text)).length }; };
  const place = (m) => m.change('p', (tx) => tx.addMember({ type: 'beam', profile: 'SPARE', start: [0, 0, 8000], end: [3000, 0, 8000] })), drop = (m) => remove(m, 'SPARE'), rename = (m) => change(m, 'SPARE', { name: 'TUBE', kind: 'CHS', D: 60, t: 4 });
  for (const [what, a, b] of [['removed, then a member placed with it', drop, place], ['a member placed with it, then removed', place, drop], ['renamed, then placed', rename, place], ['placed, then renamed', place, rename]]) { const r = race(a, b); same([r.out, r.lost], [[null, 'invalid'], 0], what + ': the second one is taken back'); }
  let r = race((m) => change(m, 'WB 400', { ...WRONG, name: 'NEW' }), (m) => m.change('q', (tx) => tx.updateMember(id.c, { profile: 'W12x50' }))); same(r.out, [null, null], 'an edit that has nothing to do with it goes in');
  same([r.state.members.filter((x) => x.profile === 'NEW').length, r.state.profiles.map((p) => p.name)], [2, ['NEW', 'SPARE']], 'the others get the new name with its members');
  r = race((m) => change(m, 'WB 400', { ...WRONG, tf: 150 }), (m) => change(m, 'WB 400', { ...WRONG, d: 260 })); same(r.out, [null, 'invalid'], 'two changes that together make no section: the second is taken back');
  // two people who change one profile at the same moment: with two windows and the session's own rules, in test-detailcraft-live-undo.mjs
});

await part('the 3D view', async () => {
  const { View3D } = await load('view3d.js'), { m, id } = hall(), view = { partEntry: View3D.prototype.partEntry }, size = { name: 'WB 400', kind: 'I', d: 400, bf: 200, r: 0 }, flange = () => { const a = view.partEntry(partOf(m, id.b)).geo.attributes.position; return Math.min(...Array.from({ length: a.count }, (_, i) => 200 - Math.abs(a.getY(i))).filter((v) => v > 0.01)); };
  change(m, 'WB 400', { ...size, tw: 12, tf: 8 }); near(Math.round(flange() * 100) / 100, 8, 'the flange drawn');
  change(m, 'WB 400', { ...size, tw: 8, tf: 12 }); near(Math.round(flange() * 100) / 100, 12, 'web and flange typed the wrong way round and put right: the same area, and the new shape is drawn');
});

await part('the form', async () => {
  const doc = { activeElement: null };   // a page made of stand-ins
  const node = (tag) => ({ tag, on: {}, attrs: {}, dataset: {}, kids: [], value: '', textContent: '', title: '', hidden: false, disabled: false, checked: false, className: '', ownerDocument: doc,
    append(...x) { for (const k of x) { this.kids.push(k); if (typeof k === 'string') this.textContent += k; } }, prepend(x) { this.kids.unshift(x); }, after(x) { this.next = x; }, focus() { doc.activeElement = this; }, setAttribute(n, v) { this.attrs[n] = v; }, addEventListener(type, fn) { this.on[type] = fn; },
    querySelector(q) { return this.querySelectorAll(q)[0]; }, querySelectorAll(q) { return q.includes('submit') ? [this.go] : this.kids.filter((k) => k.dataset?.pdim); } });
  globalThis.document = { createElement: node, createTextNode: String };
  const { mountProfileEdit } = await load('profile-edit-ui.js'), { CUSTOM_KINDS } = await load('profiles.js');
  let { m, id } = hall(), mine = [cleanCustom(WRONG).profile]; const said = [], chosen = [], tool = { profile: 'WB 400' }, same_ = (a, b) => JSON.stringify(a) === JSON.stringify(cleanCustom(b).profile);
  const ui = Object.fromEntries(['profileForm', 'pname', 'pkind', 'pdims', 'pkeep'].map((k) => [k, node(k)])); ui.profileForm.go = node('button'); ui.profileForm.go.textContent = 'Add profile'; ui.pkind.value = 'I';
  const renderDims = () => { ui.pdims.kids = CUSTOM_KINDS[ui.pkind.value].map((k) => { const n = node('input'); n.dataset.pdim = k; return n; }); };
  const form = mountProfileEdit({ ui, model: () => m, renderDims, redraw() {}, print: (s) => said.push(s), select: (r) => chosen.push(...r), tools: () => [[tool, { profile: 'W16x26' }]],
    edit: (name, fn) => { try { const r = m.change(name, fn); form.render(); return r === undefined ? true : r; } catch (e) { said.push(e.message); return null; } },
    kept: (p) => mine.some((x) => same_(x, p)), keep: (p, was) => { mine = [...mine.filter((x) => !same_(x, was)), cleanCustom(p).profile]; return true; } });
  const row = (n) => { form.render(); return Object.fromEntries(form.row(m.state.profiles.find((p) => p.name === n)).kids.filter((k) => k.tag).map((k) => [k.textContent, k.on.click])); };
  const box = (k) => ui.pdims.kids.find((i) => i.dataset.pdim === k), values = () => Object.fromEntries([['name', ui.pname.value], ['kind', ui.pkind.value], ...ui.pdims.kids.map((i) => [i.dataset.pdim, i.value === '' ? NaN : Number(i.value)])]), note = ui.profileForm.kids[0], cancel = ui.profileForm.go.next;
  renderDims(); form.render();
  same([Object.keys(row('WB 400')), Object.keys(row('SPARE'))], [['Select', 'Edit', 'Remove'], ['Edit', 'Remove']], 'the buttons of a profile; Select only when something has it');
  same(form.save(values()), false, 'nothing opened: the form adds a new profile');
  row('WB 400').Select(); same([chosen.map((r) => r.kind + r.id), said.pop()], [['member' + id.a, 'member' + id.b], 'Selected what uses "WB 400": 2 members.'], 'Select');
  row('WB 400').Remove(); ok(said.pop().startsWith('Profile "WB 400" stays') && m.state.profiles.length === 2, 'Remove of one in use says who has it');
  row('WB 400').Edit();
  same([values(), ui.pkind.disabled, ui.pkeep.checked, ui.profileForm.go.textContent, note.hidden, cancel.hidden], [WRONG, true, true, 'Save changes', false, false], 'Edit puts the profile in the form');
  same(note.textContent, 'Changing "WB 400", used by 2 members: all of it follows when you save. The shape stays.', 'and says who follows');
  box('tf').value = '300'; form.save(values()); ok(/do not fit/.test(said.pop()) && !cancel.hidden && box('tf').value === '300', 'refused: the form keeps what was typed');
  box('tf').value = '16'; ui.pname.value = 'WB 400 B'; form.save(values());
  same([m.state.profiles[0].name, m.state.profiles[0].tf, m.member(id.a).profile, tool.profile, mine.map((p) => p.name + ' ' + p.tf)], ['WB 400 B', 16, 'WB 400 B', 'WB 400 B', ['WB 400 B 16']], 'saved: the members, the tool that places beams and My profiles follow');
  same([said.pop(), cancel.hidden, note.hidden, ui.profileForm.go.textContent, ui.pname.value, ui.pkind.disabled, said.length], ['Profile "WB 400 B" changed, and with it 2 members. Problems lists what no longer fits. Kept in My profiles.', true, true, 'Add profile', '', false, 0], 'and the form is that of a new profile again');
  row('SPARE').Edit(); same([ui.pkind.disabled, ui.pkeep.checked, note.textContent], [false, false, 'Changing "SPARE".'], 'one that nothing has, and that My profiles does not have'); cancel.on.click(); same([cancel.hidden, m.state.profiles[1].D], [true, 60], 'Cancel');
  row('SPARE').Edit(); m.change('theirs', (tx) => tx.updateProfile('SPARE', { name: 'SPARE', kind: 'CHS', D: 76, t: 4 })); form.render();
  same([cancel.hidden, said.pop(), form.save(values())], [true, 'Profile "SPARE" was changed meanwhile. Choose Edit again.', false], 'changed by somebody else while it is open: nothing of theirs is written over');
  tool.profile = 'SPARE'; row('SPARE').Remove(); same([said.pop(), m.state.profiles.length, tool.profile], ['Profile "SPARE" removed from this model.', 1, 'W16x26'], 'Remove; a tool that had it goes back to its usual section');
  row('WB 400 B').Edit(); m = hall().m; form.render(); same([cancel.hidden, said.length], [true, 0], 'another model opened: the form is empty');
});

console.log(`test-detailcraft-profile-edit: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
