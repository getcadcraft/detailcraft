#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-place.mjs — concrete walls and slabs drawn by clicking: rc-place.js, and the two tools (rc-place-ui.js) on a real model with a
 * stand-in for the view. What is drawn is the record that "Add by grid" makes, each in one undo step. Invented examples only.
 *   node bin/test-detailcraft-rc-place.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;   // three, as the page's import map has it
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { const f = s === 'three' ? 'three.module.js' : s.startsWith('three/addons/') ? s.slice(6) : ''; return f ? { url: '${VENDOR}/three/current/' + f, format: 'module', shortCircuit: true } : n(s, c); }`));
const EN = words('en'), T = await load('i18n.js');
T.init({ strings: EN });
const Pl = await load('rc-place.js'), Md = await load('model.js'), { cleanOne } = await load('rc-detail.js'), { mountRc } = await load('rc-ui.js'), { mountRcPlace } = await load('rc-place-ui.js'), { View3D } = await load('view3d.js');
const { mountPlace } = await load('place-ui.js'), { COMMANDS, STYLES } = await load('input-detailcraft.js');
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)))); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' vs ' + JSON.stringify(b));

// ---- the geometry ----
{
  const lv = [{ name: 'L2', z: 7000 }, { name: 'Base', z: 0 }, { name: 'L1', z: 3500 }, { name: 'Mezz', z: 3600 }], [L2, B, L1] = lv;
  same(Pl.spanOf(lv, B), { z0: 0, z1: 3500 }, 'to the next level up, in whatever order they come');
  same(Pl.spanOf([{ name: 'A', z: 0 }, { name: 'B', z: 0.3 }, { name: 'C', z: 3000 }], { name: 'A', z: 0 }), { z0: 0, z1: 3000 }, 'a level at the same height is not above');
  same(Pl.spanOf(lv, B, { to: 'L2' }), { z0: 0, z1: 7000 }, 'to a named level');
  same(Pl.spanOf(lv, L2, { to: Pl.TO_HEIGHT, height: 2800 }), { z0: 7000, z1: 9800 }, 'a height needs no level above');
  ok(Pl.spanOf(lv, L2).why === 'no-level' && Pl.spanOf(lv, L2, { to: 'L1' }).why === 'no-level', 'nothing above the last level');
  ok(Pl.spanOf(lv, L1).why === 'height' && Pl.spanOf(lv, B, { to: Pl.TO_HEIGHT, height: 299 }).why === 'height' && Pl.spanOf(lv, B, { to: Pl.TO_HEIGHT, height: -3000 }).why === 'height', 'no room for a wall');
  const S = { z0: 0, z1: 3000 };
  same(Pl.wallFrom([7000, 2000, 50], [1000, 2000, 50], 250, S).e, { kind: 'wall', a: [7000, 2000], b: [1000, 2000], z0: 0, z1: 3000, t: 250 }, 'a wall from two points');
  ok(Pl.wallFrom([0, 0], [299, 0], 250, S).why === 'short' && cleanOne(Pl.wallFrom([0, 0], [300, 0], 250, S).e), '300 is the shortest, and the model takes it');
  for (const [a, b] of [[[6000, 0], [0, 4000]], [[0, 0], [6000, 4000]], [[0, 4000], [6000, 0]]]) same(Pl.slabFrom(a, b, 180, 3000).e, { kind: 'slab', x: 3000, y: 2000, L: 6000, B: 4000, z: 3000, t: 180 }, 'a slab from any two opposite corners');
  ok(Pl.slabFrom([0, 0], [5000, 200], 200, 0).why === 'small' && cleanOne(Pl.slabFrom([0, 0], [300, 300], 200, 0).e), 'a slab too narrow, and the smallest one');
  const box = (e) => { const p = Pl.outlineOf(e).flat(); return [0, 1, 2].map((i) => [Math.min(...p.map((q) => q[i])), Math.max(...p.map((q) => q[i]))].map((v) => Math.round(v * 1e6) / 1e6)); };
  same(box(Pl.wallFrom([0, 0], [0, 4000], 200, S).e), [[-100, 100], [0, 4000], [0, 3000]], 'the outline of a wall, on its center line');
  same(box(Pl.slabFrom([1000, 0], [6000, 4000], 200, 3000).e), [[1000, 6000], [0, 4000], [2800, 3000]], 'the outline of a slab, under its level');
  ok(Pl.outlineOf(Pl.slabFrom([0, 0], [6000, 4000], 200, 0).e).length === 6, 'two faces and four edges between them');
}

// ---- the tools ----
globalThis.document = { createElement: (tag) => ({ tag, dataset: {}, kids: [], style: {}, setAttribute(k, v) { this[k] = v; }, addEventListener() {}, append(...x) { this.kids.push(...x); } }), createTextNode: (x) => x };
const all = (x) => (x && typeof x === 'object' ? [x, ...(x.kids || []).flatMap(all)] : [x]), walk = (list) => list.flatMap(all);
/** The page's wiring on a new model; the view is a plan at 1 pixel for 50 mm. levels: [Base 0, next…] of the starter model. */
function page({ mode = 'plan', at = 0, view = true } = {}) {
  const model = new Md.Model(Md.starterState('Walls')), ST = { model, tool: 'select', pending: null, curPhase: 1, viewMode: mode, view: null };
  const pg = { ST, model, said: '', drawn: 0, get rc() { return ST.model.state.rc?.elements || []; } };
  if (view) ST.view = { free: null, sketch: null, preview: null, hoverNode: null, lastPointer: null, modeOpts: { level: model.state.levels[at] }, updateHover() {}, drawOverlay() { pg.drawn++; }, toScreen: (p) => ({ x: p[0] / 50, y: p[1] / 50, behind: false }) };
  const opts = { shape: { step: 10 } }, print = (s) => { pg.said = s; }, edit = (l, fn) => { try { const r = ST.model.change(l, fn); return r === undefined ? true : r; } catch (e) { print(e.message); return null; } };
  const rcUi = mountRc({ getModel: () => ST.model, phase: () => ST.curPhase });
  const ui = mountRcPlace({ ST, opts, print, edit, rcMake: rcUi.make, showPlan: (n) => pg.plan(n), renderProps() {}, field: (l, i) => [l, i], numIn: (v, set, o) => ({ v, set, ...o }), selectIn: (list, v, set, o) => ({ list, v, set, ...o }) });
  const { placeAt } = mountPlace({ ST, opts, print, edit, rcPlace: ui });
  model.on(() => ui.refreshed());
  pg.plan = (n) => { ST.viewMode = 'plan'; ST.view.modeOpts = { level: ST.model.state.levels.find((l) => l.name === n) }; ui.viewChanged(); };
  pg.tool = (t) => { ST.tool = t; ST.pending = null; if (ST.view) ST.view.free = ST.view.preview = null; ui.toolStarted(); };
  pg.click = (x, y, more = { free: true }) => { if (ST.view) ST.view.lastPointer = { x: x / 50, y: y / 50 }; placeAt({ p: [x, y, 0], ...more }); return pg.said; };
  pg.hover = (x, y) => { const n = { p: [x, y, 0], free: true }; ST.view.lastPointer = { x: x / 50, y: y / 50 }; ST.view.hoverNode = n; ui.hover(n); return ST.view.preview; };
  pg.key = (k, target = null) => ui.key({ key: k, target });
  return Object.assign(pg, { opts, ui, rcUi });
}
/** The level chosen on the right. */
const choose = (pg, name) => walk(pg.ui.options()).find((x) => x?.id === 'dc-rcp-level').set(name);
const bare = ({ id, ...e }) => e;
{
  const pg = page(), [L0, L1] = pg.model.state.levels, v0 = pg.model.version;
  pg.tool('wall'); same(pg.ST.view.free, { n: [0, 0, 1], p: [0, 0, L0.z], step: 10 }, 'the view picks on the level of the plan');
  ok(pg.hover(0, 0) === null, 'nothing to show before the first click');
  ok(pg.click(0, 0) === EN['rc.draw.first'] && pg.model.version === v0 && pg.ST.pending, 'the first click changes nothing');
  same(pg.ST.view.sketch, [[0, 0, L0.z]], 'and is shown'); ok(pg.hover(6000, 0)?.length === 6, 'an outline of the wall to come'); ok(pg.hover(100, 0) === null, 'none while it is too short');
  ok(pg.click(100, 0) === 'A wall must be at least 300 mm long.' && !pg.rc.length && pg.ST.pending.p[0] === 0, 'too short: told, the point stays');
  ok(pg.click(6000, 0) === EN['rc.draw.next'] && pg.rc.length === 1, 'a wall'); pg.click(6000, 4000); pg.click(0, 4000);
  same(pg.rc.map((e) => [e.a, e.b]), [[[0, 0], [6000, 0]], [[6000, 0], [6000, 4000]], [[6000, 4000], [0, 4000]]], 'each starts where the last one ended');
  ok(pg.rc.every((e) => e.z0 === L0.z && e.z1 === L1.z && e.t === 250), 'from the level to the next one');
  ok(pg.hover(210, 190)?.flat().every((p) => p[0] < 200 && p[0] > -200), 'by the first point the outline goes right to it', pg.ST.view.preview);
  ok(pg.click(210, 190).includes(EN['rc.draw.chain-end']) && pg.rc.length === 4, 'a click by the first point closes the ring'); same(pg.rc[3].b, [0, 0], 'right at it'); ok(!pg.ST.pending && !pg.ST.view.sketch.length && !pg.ST.view.preview, 'and the chain ends');
  for (let n = 3; n >= 0; n--) { pg.model.undo(); ok(pg.rc.length === n, 'one undo step each: ' + n); }
}
{
  const pg = page(); pg.tool('wall'); pg.click(0, 0); pg.click(6000, 0);
  ok(pg.click(0, 100) === EN['rc.draw.chain-end'] && pg.rc.length === 1, 'back over the only wall there is: no second one on it');
  pg.click(0, 0); pg.click(6000, 0); pg.click(6000, 4000); pg.click(500, 0, {}); ok(pg.rc.length === 4 && pg.rc[3].b[0] === 500 && pg.ST.pending, 'a grid intersection that is nearer than the first point is taken');
  ok(pg.key('Enter', { closest: () => true }) === false && pg.ST.pending, 'Enter on a button is the button\'s'); ok(pg.key('Enter') && !pg.ST.pending && pg.rc.length === 4 && pg.said === EN['rc.draw.chain-end'], 'Enter ends the chain');
  ok(pg.key('Enter') === false && pg.key('Escape') === false, 'with nothing in hand the keys are not ours');
  pg.click(0, 9000); ok(pg.key('Escape') && pg.said === EN['app.place.cancelled'] && !pg.ST.pending, 'Esc lets go of the first point'); ok(pg.key('b') === false, 'other keys pass');
  pg.click(0, 9000); pg.click(4000, 9000); pg.model.undo(); ok(!pg.ST.pending && pg.said === EN['rc.draw.chain-end'], 'the last wall undone: its chain ends');
  pg.click(0, 9000); pg.click(4000, 9000); pg.ST.pending = null; pg.ST.model = new Md.Model(Md.starterState('Other')); pg.ui.refreshed(); pg.ui.hover(null);
  pg.click(0, 0); ok(pg.said === EN['rc.draw.first'], 'another file starts anew');
}
{
  // the other file has a wall with the id of the chain's last one: only the dropped chain keeps the first click from "closing" the old ring
  const pg = page(); pg.tool('wall'); pg.click(0, 0); pg.click(6000, 0); pg.click(6000, 4000);
  const ids = pg.rc.map((e) => e.id), m = new Md.Model(Md.starterState('Other')); for (let i = 0; i < 2; i++) m.change('x', (tx) => tx.addRc(pg.rcUi.make({ kind: 'wall', a: [0, 8000 + i * 1000], b: [6000, 8000 + i * 1000], z0: 0, z1: 4000, t: 250 })));
  m.on(() => pg.ui.refreshed());
  same(m.state.rc.elements.map((e) => e.id), ids, 'the same ids in both files'); pg.ST.pending = null; pg.ST.model = m; pg.ui.refreshed();
  pg.click(3000, 0); pg.click(0, 0); ok(pg.rc.length === 3 && pg.ST.pending && pg.said === EN['rc.draw.next'], 'another file: the first point of the old chain means nothing', pg.said); ok(pg.click(3000, 0) === EN['rc.draw.chain-end'] && pg.rc.length === 3, 'and its walls are not counted');
  pg.tool('wall'); pg.click(0, 3000); pg.tool('slab'); ok(!pg.ST.pending && !pg.ST.view.sketch.length, 'a tool starts with nothing in hand');
  const n = pg.rc.length; pg.tool('wall'); for (const [x, y] of [[0, 0], [6000, 0], [6000, 4000]]) pg.click(x, y); pg.tool('wall'); pg.click(0, 6000); pg.click(6000, 6000); ok(pg.click(0, 6000) === EN['rc.draw.chain-end'] && pg.rc.length === n + 3, 'the tool chosen again in mid-chain: a new chain');
  // on a touch screen there is no pointer to measure from, and a finger is less exact
  pg.tool('wall'); pg.click(0, 0); pg.click(6000, 0); pg.click(6000, 4000); pg.ST.view.lastPointer = null; pg.ui.click({ p: [1000, 0, 0], free: true }); ok(!pg.ST.pending, 'a finger 20 pixels off closes the ring'); same(pg.rc[pg.rc.length - 1].b, [0, 0], 'right at its first point');
  pg.click(0, 0); pg.click(6000, 0); pg.click(6000, 4000); const flat = pg.ST.view.toScreen; pg.ST.view.toScreen = (p) => ({ ...flat(p), behind: p[0] === 0 }); pg.click(100, 0); ok(pg.ST.pending && pg.rc[pg.rc.length - 1].b[0] === 100, 'a first point behind the camera closes nothing');
}
{
  const pg = page(), lv = pg.model.state.levels, top = lv[lv.length - 1];
  pg.tool('wall'); pg.plan(top.name); ok(pg.ST.view.free.p[2] === top.z, 'the plan of another level'); ok(pg.click(0, 0).startsWith('There is no level above') && !pg.ST.pending, 'no level above the last one: told at the first click');
  Object.assign(pg.opts.wall, { to: Pl.TO_HEIGHT, height: 1200, t: 150 }); pg.click(0, 0); pg.click(3000, 0); same([pg.rc[0].z0, pg.rc[0].z1, pg.rc[0].t], [top.z, top.z + 1200, 150], 'a parapet of a height');
  pg.plan(lv[0].name); ok(!pg.ST.pending && pg.said === EN['app.tool.how.wall'], 'another level: the chain ends, and what to do is said anew'); pg.opts.wall.t = 20; pg.click(0, 0); const n = pg.rc.length; pg.click(3000, 0); ok(pg.rc.length === n && /size/i.test(pg.said) && pg.ST.pending, 'a thickness the model refuses: told, nothing added', pg.said);
  pg.key('Escape'); pg.said = ''; pg.ST.viewMode = 'elevation'; pg.ui.viewChanged(); ok(pg.ST.view.free === null && pg.said === EN['rc.draw.err.elev'] && pg.click(0, 0) === EN['rc.draw.err.elev'] && !pg.ST.pending, 'not in an elevation: told when the view turns, and at a click');
  pg.ST.viewMode = '3d'; pg.ui.viewChanged(); ok(pg.said === EN['app.tool.how.wall'], 'out of it: what to do again'); pg.opts.wall.t = 250; pg.click(0, 0); pg.ST.viewMode = 'elevation'; pg.ui.viewChanged(); pg.ST.viewMode = '3d'; pg.ui.viewChanged(); ok(pg.said === EN['rc.draw.first'] && pg.ST.pending, 'with a point in hand: to click the other end');
  pg.ST.viewMode = 'elevation'; for (const k of ['wall', 'slab']) { pg.tool(k); ok(pg.ui.how() === EN['rc.draw.err.elev'], k + ' chosen in an elevation: told at once'); } pg.ST.viewMode = '3d'; pg.ui.viewChanged(); ok(pg.said === EN['app.tool.how.slab'], 'and what to do once out of it');
}
{
  const pg = page({ at: 1 }), lv = pg.model.state.levels; pg.tool('slab'); ok(pg.ST.view.free.p[2] === lv[1].z, 'a tool starts on the level of the plan'); const n = pg.drawn; pg.click(0, 0); ok(pg.drawn > n, 'the point in hand is drawn at once');
}
// ---- the levels change while a tool is on ----
const tick = () => new Promise((r) => setTimeout(r, 5)), FOUR = [['L1', 0], ['L2', 4000], ['L3', 8000], ['L4', 12000]];
const four = (o) => { const pg = page(o), set = (rows) => { pg.model.change('levels', (tx) => tx.setLevels(rows.map(([name, z]) => ({ name, z })))); pg.said = 'Levels updated'; }; set(FOUR); if (o.at) pg.plan(FOUR[o.at][0]); return Object.assign(pg, { set }); };
const ZS = (pg) => pg.rc.map((e) => (e.kind === 'wall' ? [e.z0, e.z1] : e.z));
for (const panel of [false, true]) {   // the panel is drawn again before the tool hears of the change, and must not lose it
  const go = (pg, rows) => { if (panel) { const r = pg.ui.refreshed; pg.ui.refreshed = () => { pg.ui.options(); r(); }; } pg.set(rows); }, P = panel ? ', panel first' : '';
  let pg = four({ mode: '3d' }); pg.tool('wall'); pg.ui.viewChanged(); pg.opts.wall.to = ''; choose(pg, 'L3'); pg.click(0, 0); pg.click(6000, 0); go(pg, [...FOUR.slice(0, 2), ['Roof', 8000], FOUR[3]]); await tick();
  ok(pg.ST.pending && pg.said === 'Levels updated', 'the level renamed in mid-chain: nothing to say' + P, pg.said); pg.click(6000, 5000); same(ZS(pg), [[8000, 12000], [8000, 12000]], 'the chain goes on at its height' + P);
  pg.model.undo(); pg.model.undo(); await tick(); ok(pg.model.state.levels[2].name === 'L3' && pg.ST.view.free.p[2] === 8000, 'the rename undone: followed back' + P);
  pg = four({ mode: '3d' }); pg.tool('wall'); choose(pg, 'L1'); pg.opts.wall.to = 'L4'; pg.click(0, 0); pg.click(6000, 0); go(pg, [...FOUR.slice(0, 3), ['Top', 12000]]); pg.click(6000, 5000); same([ZS(pg), pg.opts.wall.to], [[[0, 12000], [0, 12000]], 'Top'], 'the level it goes up to renamed: the same height' + P);
  go(pg, FOUR.slice(0, 3)); await tick(); ok(!pg.ST.pending && !pg.ST.view.sketch.length && pg.said === EN['rc.draw.levels'] && pg.opts.wall.to === '', 'that level taken away: the chain ends, and it is said after the edit' + P, pg.said);
  pg = four({ mode: '3d' }); pg.tool('wall'); choose(pg, 'L1'); pg.click(0, 0); pg.click(6000, 0); go(pg, [FOUR[0], ['Mezz', 2000], ...FOUR.slice(1)]); await tick(); ok(!pg.ST.pending && pg.said === EN['rc.draw.levels'], 'a new level between: the next one up is another' + P);
  pg.click(0, 0); pg.click(6000, 0); same(ZS(pg)[1], [0, 2000], 'and the next chain goes to it' + P);
  pg = four({ mode: '3d' }); pg.tool('slab'); choose(pg, 'L3'); pg.click(0, 0); go(pg, [...FOUR.slice(0, 2), FOUR[3]]); await tick(); ok(!pg.ST.pending && pg.said === EN['rc.draw.levels'] && pg.click(6000, 4000) === EN['rc.draw.corner'] && !pg.rc.length, 'the level of a slab corner taken away: no slab somewhere else' + P);
  pg = four({ mode: '3d' }); pg.tool('slab'); choose(pg, 'L2'); pg.click(0, 0); go(pg, [FOUR[0], ['L2', 4000], ['L3', 8500]]); pg.click(6000, 4000); same(ZS(pg), [4000], 'other levels do not matter to a slab' + P);
  pg = four({ at: 2 }); pg.tool('slab'); pg.click(0, 0); go(pg, [...FOUR.slice(0, 2), ['L3', 8500], FOUR[3]]); await tick(); ok(!pg.ST.pending && pg.said === EN['rc.draw.levels'] && pg.ST.view.modeOpts.level.z === 8500 && pg.ST.view.free.p[2] === 8500, 'the level of the plan moved: told, and the plan goes with it' + P);
  go(pg, [...FOUR.slice(0, 2), ['Roof', 8500], FOUR[3]]); pg.tool('wall'); ok(pg.ST.view.free.p[2] === 8500, 'a tool chosen on a plan whose level has another name now' + P);
}
{
  const pg = page({ mode: '3d' }), lv = pg.model.state.levels; pg.tool('slab'); ok(pg.ST.view.free.p[2] === lv[0].z, 'in 3D, on the first level');
  const box = (id) => walk(pg.ui.options()).find((x) => x?.id === id);
  box('dc-rcp-level').set(lv[1].name); ok(pg.ST.view.free.p[2] === lv[1].z && box('dc-rcp-level').v === lv[1].name, 'or the one chosen on the right'); ok(!box('dc-rcp-to'), 'a slab goes up to nothing');
  pg.click(6000, 0); ok(pg.said === EN['rc.draw.corner'] && pg.hover(6100, 4000) === null && pg.hover(0, 4000)?.length === 6, 'its outline'); ok(pg.click(5900, 4000) === 'A slab must be at least 300 mm each way.', 'too narrow'); ok(pg.key('Enter') === false, 'Enter is not its key');
  pg.click(0, 4000); same([pg.rc[0].x, pg.rc[0].y, pg.rc[0].L, pg.rc[0].B, pg.rc[0].z], [3000, 2000, 6000, 4000, lv[1].z], 'a slab, its top at the level'); ok(!pg.ST.pending && pg.said === 'Slab added.', 'and the next one starts anew');
  pg.tool('wall'); ok(box('dc-rcp-to').list.length === lv.length, 'a wall goes up to: the next level, those above it, a height'); ok(!box('dc-rcp-height'), 'no height asked'); box('dc-rcp-to').set(Pl.TO_HEIGHT); ok(box('dc-rcp-height').v === 3000, 'asked once it is chosen');
  const end = () => walk(pg.ui.options()).find((x) => x?.dataset && 'rcEndChain' in x.dataset); ok(!end(), 'no chain to end'); pg.click(0, 0); ok(!!end(), 'a button to end it'); end().onclick?.();
  box('dc-rcp-step').set(0); ok(pg.opts.shape.step === 1 && pg.ST.view.free.step === 1, 'the pick step');
  pg.plan(lv[1].name); box('dc-rcp-level').set(lv[0].name); ok(pg.ST.view.modeOpts.level.name === lv[0].name && pg.ST.view.free.p[2] === lv[0].z, 'in the plan, the level chosen on the right is the one shown');
  box('dc-rcp-to').set(lv[1].name); box('dc-rcp-level').set(lv[1].name); ok(box('dc-rcp-to').v === '' && pg.opts.wall.to === '', 'a level to go up to that is not above any more is let go');
  pg.tool('bolt'); pg.ST.view.free = 'theirs'; pg.ui.refreshed(); pg.ui.viewChanged(); pg.ui.hover(null); ok(pg.ST.view.free === 'theirs', 'other tools keep their picking');
}
{
  const pg = page({ view: false }); pg.tool('wall'); pg.click(0, 0); pg.click(5000, 0); pg.key('Escape'); ok(pg.rc.length === 1, 'without WebGL nothing breaks');
}
// the click and the form make one record
for (const code of ['aci', 'ec2']) {
  const pg = page(), [L0, L1] = pg.model.state.levels; pg.model.change('code', (tx) => tx.setRcSettings({ code })); pg.ST.curPhase = 2;
  pg.tool('wall'); pg.click(0, 0); pg.click(6000, 0); pg.key('Enter'); pg.tool('slab'); pg.click(0, 0); pg.click(6000, 4000);
  const by = (e) => { let id; pg.model.change('x', (tx) => { id = tx.addRc(pg.rcUi.make(e)); }); return bare(pg.rc.find((x) => x.id === id)); };
  same(bare(pg.rc[0]), by({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: L0.z, z1: L1.z, t: 250 }), code + ': the wall of Add by grid'); same(bare(pg.rc[1]), by({ kind: 'slab', x: 3000, y: 2000, L: 6000, B: 4000, z: L0.z, t: 200 }), code + ': its slab');
  ok(pg.rc[0].u.bar === (code === 'ec2' ? 'H10' : '#4') && pg.rc[0].phase === 2, code + ': its own bars, in the current phase');
}

// ---- the view and the page ----
for (const [by, n] of [[{ free: { n: [0, 0, 1], p: [0, 0, 0], step: 10 } }, 2], [{ pointPick: () => null }, 2], [{}, 0]]) {
  const drawn = [], v = { overlay: { add: (o) => drawn.push(o) }, clearGroup() {}, drawCranes() {}, drawSpotWelds() {}, drawEdgeWelds() {}, render() {}, mats: {}, preview: [[[0, 0, 0], [6000, 0, 0]], [[0, 0, 3000], [6000, 0, 3000]], [[0, 0, 0]]], ...by };
  View3D.prototype.drawOverlay.call(v); ok(drawn.length === n, 'the view draws the outline while a tool picks on a plane: ' + Object.keys(by), drawn.length);
}
{
  const app = fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8');
  for (const [s, m] of [['onHoverNode: (n) => {', 'rcPlace.hover(n)'], ['function refresh() {', 'rcPlace.refreshed();'], ['function setTool(t) {', 'rcPlace.toolStarted();'], ['function setTool(t) {', 'print(rcPlace.how());'], ['function setView(mode) {', 'rcPlace.viewChanged();'], ['if (barUi.key(e))', 'if (rcPlace.key(e)) { e.preventDefault(); return; }']]) { const i = app.indexOf(s), j = app.indexOf(m, i); ok(i > 0 && j > i && j - i < 4000, 'the page calls ' + m); }
}

// ---- where they are offered, and the words ----
for (const id of ['place.wall', 'place.slab']) ok(COMMANDS.some((c) => c.id === id) && ['drafting', 'steel'].every((s) => JSON.stringify(STYLES[s].tabs).includes(`"${id}"`)), id + ' is in both ribbons');
ok(STYLES.drafting.typed['place.wall'][0] === 'WALL' && Object.values(STYLES.drafting.typed).flat().filter((w) => w === 'WALL' || w === 'SLAB').length === 2, 'typed words of their own');
for (const l of ['es-MX', 'es-ES']) { const W = words(l), keys = Object.keys(EN).filter((k) => /^rc\.draw\.|\.(wall|slab)(\.title)?$/.test(k)); ok(keys.length > 20 && keys.every((k) => W[k] && (W[k].match(/\{\w+\}/g) || []).join() === (EN[k].match(/\{\w+\}/g) || []).join()), l + ' has every word', keys.filter((k) => !W[k])); }

console.log(`rc-place: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
