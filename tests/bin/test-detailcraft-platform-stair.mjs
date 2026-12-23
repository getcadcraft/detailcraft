#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-platform-stair.mjs — platforms, guard rails, ladders, racks and steel stairs. Expected figures are worked by hand, invented models only.
 *   node bin/test-detailcraft-platform-stair.mjs [--build dev]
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
const Md = await load('model.js'), { build } = await load('build.js');
const PS = await load('plantsteel/plantsteel.js'), { getProfile } = await load('profiles.js'), { STAIR_DEFAULTS } = await load('stair.js'), SS = await load('steelstair/steelstair.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const model = (name = 'Sample') => new Md.Model(Md.starterState(name));
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
/** A platform 6000 x 3000, top of steel 3000, with guard rails on three edges and a ladder on the first. */
function deck(o = {}) {
  const m = model(), id = {};
  m.change('p', (tx) => {
    const add = (rec) => { const r = PS.clean({ ...PS.defaults(rec.kind), ...rec }); return tx.addPlant({ rec: r, phase: 1 }, r.kind === 'platform' ? PS.build(r).members : []).id; };
    id.p = add({ kind: 'platform', ...o });
    id.g = add({ kind: 'guard', host: { plant: id.p, edges: [0, 1, 2] }, gaps: [{ edge: 0, at: 1000, width: 900 }] });
    id.l = add({ kind: 'ladder', host: { plant: id.p, edge: 0, at: 4000 } });
  });
  return { m, id };
}
const profileOf = (n) => getProfile(n, []);
const stair = (o) => { const m = model(); m.change('s', (tx) => tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 0, y: 0, z: 0, ...o })); return { m, id: m.state.stairs[0].id, b: build(m.state) }; };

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
  const { id, b } = stair({ rise: 4000, run: 900, landings: 1 });
  ok(!b.parts.length && !b.welds.length && b.problems.some((p) => p.ref === id), 'a run of 900 with a landing of 900 in it makes nothing for the lists, and says why: ' + b.parts.length + ' parts');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
