/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes, roles and clause names; the words a person reads come from the app's language file (rc.*) */
/**
 * elements.js — reinforced concrete beams, columns, slabs and walls and the bars in them (cc-rc, 0.9 RC.1, session rc-09). No DOM, no
 * words: errors and checks are codes + numbers; the app words them. Millimetres, z up. Results are for checking by an engineer.
 *
 *   cleanSettings(s)                    → settings (design code, materials, exposure, stock length, lap rules)
 *   cleanElement(e, bars)               → { ok, element } | { ok: false, code, vars }   untrusted input, field by field
 *   elementBars(el, ctx)                → { groups, laps, anchors, body, info }          every bar of the element, placed
 *   checkElement(el, res, ctx)          → [check]                                         cover, spacing, steel, laps, anchorage
 *   ctx = { bars (Map name → bar, rebar.js BARS), settings, elements (all), footings (all) }
 *   group = { role, bar, shape, dims, length, rc, polys: [[pts]], count }   one bar type of the element, each poly one bar's vertices
 *   lap   = { role, bar, at (mm along the run), req, provided, auto, clause, terms, kind 'tension' | 'compression' }
 *   check = { id, code, status 'ok' | 'fail' | 'note', severity 'error' | 'warning' | 'note', clause, req?, found?, unit?, vars }
 *
 * Beam { a, b: top-of-beam centre line ends; w, h; cover (clear, to the stirrups); top, bot { bar, n }; skin { bar, n per face };
 *        stir { bar, hook 135 | 90, s (middle), ends { len, s }, first }; ends { top, bot: 'hook' | 'straight' };
 *        sup [start, end] support length (0 = not known; a column of this model at an end is found by itself); lap { top, bot } (0 = auto) }
 *   Bars run between the supports' far faces less cover (or the beam ends less cover), hooked or straight; longer than the stock
 *   length → lapped at equal steps (every bar lapped at the same section: ACI Class B unless set, EN α6 for 100 %).
 *   Stirrups are closed ties with two 135° hooks (or 90°), first at `first` from each support face, at ends.s over ends.len, s between.
 * Column { x, y, z0, z1, w (local x), d (local y), rot, cover, long { bar, nw, nd } (bars on a w face and a d face, corners counted
 *        on both), ties { bar, hook, s, ends { len, s }, first }; top: 'splice' (bars go on a lap length above z1 for the column
 *        above) | 'hook' (90° hooks into the floor) | 'straight'; lap (0 = auto); crossTies (absent = none, see crossties.js) }
 * Slab { x, y (middle), L (local x), B, rot, z (top), t, cover { bot, top }; bot { u, v } and top { on, u, v } mats ({ bar, s });
 *        edges { on, bar, s } U-bars round the free edges; open [{ x, y (middle, from the slab's middle), w, h }]; trim { bar }; lap }
 * Wall { a, b ([x, y], the wall's centre line), z0, z1, t, cover, faces 1 | 2, u (horizontal) and v (vertical)
 *        { bar, s }; open [{ at (from a), sill (from z0), w, h }]; ends { on, bar } U-bars at both ends; top 'splice' | 'straight';
 *        trim { bar }; lap }
 * Openings: bars crossing one (within cover) stop at cover from its edge; trimmers each side carry half the area cut, in the same
 * layer, an anchorage length past each corner — DetailCraft's starting rule, not a code clause (said in the check list as a note).
 */
import { develop, hookDevelop, lap as lapLen, roundUp, fctm, barFy, ACI, EC2 } from './anchorage.js';
import { cleanLapPlan, lapShare, planRun, lapMarks, layerKey, lapShareAt, runPieces } from './laps.js';   // 0.14 MW.501, MW.1410
import { bend, hookTail, outDims, cutLength, closedTie, CSA_HOOKS } from './bars.js';
import { cleanCrossTies, placeCrossTies, crossTieChecks } from './crossties.js';   // RC.3
import { cleanRule, setOut, HAIR } from './setout.js';   // 0.14 MW.586
import { placedBody, placedBars, dapLimits } from './placed.js';   // MW.1506: dapped ends and corbels placed on members
import { cleanMeshLayers, layMesh, assignMarks, MESH_LAYERS, FACE_OF } from './mesh.js';

export const KINDS = ['beam', 'column', 'slab', 'wall'];
export const SETTINGS_DEFAULTS = Object.freeze({ code: 'aci', fc: 28, fy: 420, lambda: 1, coating: 'none', exposure: 'interior', stock: 12000, lapClear: 5, lapArc: 20, lapClass: 'B', colLap: 'compression', gammaC: 1.5, gammaS: 1.15, alphaCt: 1.0 });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r1 = (v) => Math.round(v * 10) / 10;
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '').trim().slice(0, max);

// ---------------------------------------------------------------- settings and elements (untrusted input)

export function cleanSettings(s = {}) {
  const o = { ...SETTINGS_DEFAULTS };
  if (!s || typeof s !== 'object') return o;
  if (s.code === 'aci' || s.code === 'ec2') o.code = s.code;
  for (const [k, lo, hi] of [['fc', 10, 120], ['fy', 200, 700], ['lambda', 0.75, 1], ['stock', 3000, 24000], ['lapClear', 0, 20], ['lapArc', 3, 1000], ['gammaC', 1, 2], ['gammaS', 1, 1.5], ['alphaCt', 0.8, 1]]) { const v = num(s[k], lo, hi); if (v !== null) o[k] = v; }
  if (['none', 'epoxy', 'galvanized'].includes(s.coating)) o.coating = s.coating;
  if (['interior', 'exposed', 'earth'].includes(s.exposure)) o.exposure = s.exposure;
  if (s.lapClass === 'A' || s.lapClass === 'B') o.lapClass = s.lapClass;
  if (s.colLap === 'compression' || s.colLap === 'tension') o.colLap = s.colLap;
  return o;
}

export const DEFAULTS = Object.freeze({
  beam: { w: 300, h: 600, cover: 40, top: { bar: '#6', n: 2 }, bot: { bar: '#7', n: 3 }, skin: { bar: '#4', n: 0 }, stir: { bar: '#3', hook: 135, s: 250, ends: { len: 1200, s: 125 }, first: 50 }, ends: { top: 'hook', bot: 'straight' }, sup: [0, 0], lap: { top: 0, bot: 0 } },
  column: { w: 400, d: 400, rot: 0, cover: 40, long: { bar: '#8', nw: 3, nd: 3 }, ties: { bar: '#3', hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 }, top: 'splice', lap: 0 },
  slab: { rot: 0, t: 200, cover: { bot: 20, top: 20 }, bot: { u: { bar: '#4', s: 200 }, v: { bar: '#4', s: 200 } }, top: { on: true, u: { bar: '#4', s: 300 }, v: { bar: '#4', s: 300 } }, edges: { on: false, bar: '#4', s: 300 }, open: [], trim: { bar: '#5' }, lap: 0 },
  wall: { t: 250, cover: 25, faces: 2, u: { bar: '#4', s: 300 }, v: { bar: '#5', s: 300 }, open: [], ends: { on: true, bar: '#4' }, top: 'straight', trim: { bar: '#5' }, lap: 0 },
});

const vec = (v, n) => (Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(Number(x)) && Math.abs(Number(x)) <= 1e7) ? v.map(Number) : null);
const bad = (code, vars = {}) => ({ ok: false, code, vars });
/** A number from a box of the page, refused: the box (its language key) and the range; `code` when it is not a number at all. */
const outside = (code, box, v, lo, hi) => (Number.isFinite(Number(v)) ? bad('range', { box, lo, hi }) : bad(code));
/** The cover of a slab or a wall (mm), and its refusal. A beam's and a column's starts at 10, which is what bad('cover') says. */
const THIN_COVER = [5, 150], thinCover = (v) => num(v, ...THIN_COVER), badThin = (box) => bad('range', { box, lo: THIN_COVER[0], hi: THIN_COVER[1] });
/** An opening's four numbers, [name, lowest, highest], as the columns of its table: from the middle of a slab, from the start and base of a wall. */
const SLAB_OPENING = [['x', -1e5, 1e5], ['y', -1e5, 1e5], ['w', 50, 1e5], ['h', 50, 1e5]], WALL_OPENING = [['at', 0, 1e5], ['sill', 0, 1e5], ['w', 50, 1e5], ['h', 50, 1e5]];
/** { ok, open } or the refusal of the first number that cannot be; `box`: the start of the columns' language keys. */
function cleanOpening(o, ranges, box) {
  const open = {};
  for (const [k, lo, hi] of ranges) { const v = num(o?.[k], lo, hi); if (v === null) return outside('opening', box + k, o?.[k], lo, hi); open[k] = v; }
  return { ok: true, open };
}

/** Center spacing of a beam rule that is missing its own (mm). */
export const BEAM_SPACING = 150;

/** A bar spec { bar, s } or { bar, n }. */
function barSpec(x, bars, keys, def) {
  const o = { bar: String(x?.bar ?? def.bar) };
  if (!bars.has(o.bar)) return null;
  for (const [k, lo, hi] of keys) { const v = num(x?.[k] ?? def[k], lo, hi); if (v === null) return null; o[k] = k === 'n' || k === 'nw' || k === 'nd' ? Math.round(v) : v; }
  let rule = keys.some(([k]) => k === 's') ? cleanRule(x?.rule) : null;   // MW.586: written only when it is not today's way
  if (!rule && keys.length === 1 && keys[0][0] === 'n' && keys[0][1] === 2) {   // beam main bars: smallest clear gap (MW.631), largest spacing and number at a spacing
    const q = x?.rule?.k === 'max' ? { k: 'max' } : cleanRule(x?.rule);   // 'max' is written here: a beam with no rule means the typed number
    if (q && q.k !== 'fixed') rule = q;
    if (rule && rule.k !== 'clear') { const s = num(x?.s ?? BEAM_SPACING, 10, 2000); if (s === null) return null; o.s = s; }   // saved only with these two rules
  }
  if (rule) o.rule = rule;
  return o;
}
function zones(x, def) {
  const o = { bar: String(x?.bar ?? def.bar), hook: Number(x?.hook ?? def.hook) === 90 ? 90 : 135 };
  const s = num(x?.s ?? def.s, 40, 1000), es = num(x?.ends?.s ?? def.ends.s, 40, 1000), el = num(x?.ends?.len ?? def.ends.len, 0, 1e5), f = num(x?.first ?? def.first, 10, 500);
  if ([s, es, el, f].some((v) => v === null)) return null;
  const out = { ...o, s, ends: { len: el, s: es }, first: f };
  const r = cleanRule(x?.rule), re = cleanRule(x?.ends?.rule);   // MW.586: set-out rule of the middle and of an end zone
  if (r) out.rule = r; if (re) out.ends.rule = re;
  return out;
}

export function cleanElement(e, bars) {
  if (!e || typeof e !== 'object' || !KINDS.includes(e.kind)) return bad('kind');
  const D = DEFAULTS[e.kind];
  const out = { kind: e.kind, name: text(e.name, 40) };
  if (e.bars === 'imported') out.bars = 'imported';   // an IFC host: its bars came in as loose bars, none are generated
  if (e.kind === 'beam') {
    const a = vec(e.a, 3), b = vec(e.b, 3);
    if (!a || !b) return bad('position');
    if (len(sub(b, a)) < 300) return bad('short', { min: 300 });
    if (Math.abs(norm(sub(b, a))[2]) > 0.95) return bad('vertical-beam');
    const w = num(e.w ?? D.w, 100, 3000), h = num(e.h ?? D.h, 100, 5000), c = num(e.cover ?? D.cover, 10, 150);
    if (w === null || h === null) return bad('size'); if (c === null) return bad('cover');
    const top = barSpec(e.top, bars, [['n', 2, 30]], D.top), bot = barSpec(e.bot, bars, [['n', 2, 30]], D.bot), skin = barSpec(e.skin, bars, [['n', 0, 12]], D.skin);
    const stir = zones(e.stir, D.stir);
    if (!top || !bot || !skin) return bad('bars'); if (!stir || !bars.has(stir.bar)) return bad('stirrups');
    const ends = { top: e.ends?.top === 'straight' ? 'straight' : e.ends?.top === 'hook' ? 'hook' : D.ends.top, bot: e.ends?.bot === 'hook' ? 'hook' : e.ends?.bot === 'straight' ? 'straight' : D.ends.bot };
    const sup = [0, 1].map((i) => num(e.sup?.[i] ?? 0, 0, 5000) ?? 0);
    const lp = { top: num(e.lap?.top ?? 0, 0, 20000) ?? 0, bot: num(e.lap?.bot ?? 0, 0, 20000) ?? 0 };
    Object.assign(out, { a, b, w, h, cover: c, top, bot, skin, stir, ends, sup, lap: lp });
  } else if (e.kind === 'column') {
    const x = num(e.x, -1e7, 1e7), y = num(e.y, -1e7, 1e7), z0 = num(e.z0, -1e6, 1e6), z1 = num(e.z1, -1e6, 1e6);
    if ([x, y, z0, z1].some((v) => v === null)) return bad('position');
    if (z1 - z0 < 300) return bad('short', { min: 300 });
    const w = num(e.w ?? D.w, 150, 3000), d = num(e.d ?? D.d, 150, 3000), c = num(e.cover ?? D.cover, 10, 150), rot = num(e.rot ?? 0, -360, 360);
    if (w === null || d === null) return bad('size'); if (c === null) return bad('cover'); if (rot === null) return outside('position', 'rc.f.rot', e.rot, -360, 360);
    const long = barSpec(e.long, bars, [['nw', 2, 20], ['nd', 2, 20]], D.long), ties = zones(e.ties, D.ties);
    if (!long) return bad('bars'); if (!ties || !bars.has(ties.bar)) return bad('stirrups');
    const top = ['splice', 'hook', 'straight'].includes(e.top) ? e.top : D.top;
    Object.assign(out, { x, y, z0, z1, w, d, rot, cover: c, long, ties, top, lap: num(e.lap ?? 0, 0, 20000) ?? 0 });
    const ct = cleanCrossTies(e.crossTies, long);   // written only when turned on, so older files read and write as before
    if (ct) out.crossTies = ct;
  } else if (e.kind === 'slab') {
    const x = num(e.x, -1e7, 1e7), y = num(e.y, -1e7, 1e7), z = num(e.z, -1e6, 1e6), L = num(e.L, 300, 1e5), B = num(e.B, 300, 1e5), t = num(e.t ?? D.t, 80, 3000), rot = num(e.rot ?? 0, -360, 360);
    if ([x, y, rot].some((v) => v === null)) return bad('position'); if (z === null) return outside('position', 'rc.f.z', e.z, -1e6, 1e6); if (L === null || B === null || t === null) return bad('size');
    const cb = thinCover(e.cover?.bot ?? D.cover.bot), ct = thinCover(e.cover?.top ?? D.cover.top);
    if (cb === null) return badThin('rc.f.cover.bot'); if (ct === null) return badThin('rc.f.cover.top');
    const S = [['s', 50, 1000]];
    const bot = { u: barSpec(e.bot?.u, bars, S, D.bot.u), v: barSpec(e.bot?.v, bars, S, D.bot.v) };
    const top = { on: e.top?.on === undefined ? D.top.on : !!e.top.on, u: barSpec(e.top?.u, bars, S, D.top.u), v: barSpec(e.top?.v, bars, S, D.top.v) };
    const edges = { on: !!e.edges?.on, ...(barSpec(e.edges, bars, S, D.edges) || {}) };
    const trim = { bar: bars.has(String(e.trim?.bar)) ? String(e.trim.bar) : D.trim.bar };
    if (!bot.u || !bot.v || !top.u || !top.v || !edges.bar) return bad('bars');
    const open = [];
    for (const o of (Array.isArray(e.open) ? e.open : []).slice(0, 50)) {
      const r = cleanOpening(o, SLAB_OPENING, 'rc.open.'); if (!r.ok) return r;
      const { x: ox, y: oy, w: ow, h: oh } = r.open;
      if (Math.abs(ox) + ow / 2 > L / 2 - cb || Math.abs(oy) + oh / 2 > B / 2 - cb) return bad('opening-fit');
      open.push({ x: ox, y: oy, w: ow, h: oh });
    }
    Object.assign(out, { x, y, z, L, B, t, rot, cover: { bot: cb, top: ct }, bot, top, edges, open, trim, lap: num(e.lap ?? 0, 0, 20000) ?? 0 });
    const mm = cleanMeshLayers('slab', e.mesh); if (mm.mesh) out.mesh = mm.mesh; if (mm.dropped.length) out.meshDropped = mm.dropped;
  } else {
    const a = vec(e.a, 2), b = vec(e.b, 2), z0 = num(e.z0, -1e6, 1e6), z1 = num(e.z1, -1e6, 1e6);
    if (!a || !b || z0 === null || z1 === null) return bad('position');
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 300 || z1 - z0 < 300) return bad('short', { min: 300 });
    const t = num(e.t ?? D.t, 100, 3000), c = thinCover(e.cover ?? D.cover);
    if (t === null) return bad('size'); if (c === null) return badThin('rc.f.cover');
    const S = [['s', 50, 1000]];
    const u = barSpec(e.u, bars, S, D.u), v = barSpec(e.v, bars, S, D.v);
    if (!u || !v) return bad('bars');
    const Lw = Math.hypot(b[0] - a[0], b[1] - a[1]), H = z1 - z0;
    const open = [];
    for (const o of (Array.isArray(e.open) ? e.open : []).slice(0, 50)) {
      const r = cleanOpening(o, WALL_OPENING, 'rc.open.wall.'); if (!r.ok) return r;
      const { at, sill, w: ow, h: oh } = r.open;
      if (at < c || at + ow > Lw - c + HAIR || sill + oh > H - c + HAIR) return bad('opening-fit');
      open.push({ at, sill, w: ow, h: oh });
    }
    const ends = { on: e.ends?.on === undefined ? D.ends.on : !!e.ends.on, bar: bars.has(String(e.ends?.bar)) ? String(e.ends.bar) : D.ends.bar };
    Object.assign(out, { a, b, z0, z1, t, cover: c, faces: Number(e.faces) === 1 ? 1 : 2, u, v, open, ends, top: e.top === 'splice' ? 'splice' : 'straight', trim: { bar: bars.has(String(e.trim?.bar)) ? String(e.trim.bar) : D.trim.bar }, lap: num(e.lap ?? 0, 0, 20000) ?? 0 });
    const mm = cleanMeshLayers('wall', e.mesh); if (mm.mesh) out.mesh = mm.mesh; if (mm.dropped.length) out.meshDropped = mm.dropped;
  }
  const lp = cleanLapPlan(e.lapPlan);   // MW.501: kept only when it differs from equal steps drawn side by side, so older files read and write as before
  if (lp.by) pruneLapBars(out, lp, bars);
  if (lp.mode !== 'equal' || lp.at.length || lp.free.length || lp.draw !== 'side' || lp.by) out.lapPlan = lp;
  return { ok: true, element: out };
}

// ---------------------------------------------------------------- placing bars

/** Where the bars of a beam layer stand across the width: { ys, pitch } (pitch only when the bars do not fill the width); refused: the rule's answer. */
function beamLayerBars(el, spec, stDb, db) {
  const yMax = el.w / 2 - el.cover - stDb - db / 2;
  let ys = spread(-yMax, yMax, spec.n), pitch = null, refused = null;
  if (spec.rule) {   // MW.631: the count follows the width inside cover and stirrups (bar diameter counted); a refused rule keeps the typed count
    const r = setOut(spec.rule, { length: 2 * yMax, s: spec.s, db, min: 2 });
    if (!r.ok) refused = r;
    else if (spec.rule.k === 'nAt') { pitch = r.spacing; ys = r.pos.map((p) => p - (r.n - 1) * r.spacing / 2); }   // the group is centered in the width
    else ys = r.pos.map((p) => -yMax + p);
  }
  return { ys, pitch, refused, yMax };
}

/** MW.1410: a beam's own places for bars that the layer no longer has are dropped and remembered in `gone`; other kinds keep one list. */
function pruneLapBars(el, lp, bars) {
  if (el.kind !== 'beam') { delete lp.by; return; }
  const stDb = bars.get(el.stir.bar).db;
  for (const role of ['top', 'bot']) {
    const b = lp.by[layerKey(role)];
    if (!b) continue;
    const spec = el[role], n = beamLayerBars(el, spec, stDb, bars.get(spec.bar).db).ys.length;
    const gone = new Set((b.gone || []).filter((i) => i >= n));
    for (const k of Object.keys(b.bars || {})) if (Number(k) >= n) { gone.add(Number(k)); delete b.bars[k]; }
    if (b.bars && !Object.keys(b.bars).length) delete b.bars;
    if (gone.size) b.gone = [...gone].sort((p, q) => p - q); else delete b.gone;
    if (!b.at && !b.bars && !b.gone) delete lp.by[layerKey(role)];
  }
  if (!Object.keys(lp.by).length) delete lp.by;
}

/** Bar centres evenly over a width w, spacing no more than s (at least 2). */
export function layout(w, s) { const n = Math.max(2, Math.ceil((w - HAIR) / s) + 1); return { n, spacing: w / (n - 1) }; }
/** A mat's bars over a width w by the spec's rule (MW.586); a refused rule falls back to the typed spacing and is noted. */
function matLayout(w, spec, db, issues, role) {
  if (!spec.rule) { const l = layout(w, spec.s); return { ...l, pos: Array.from({ length: l.n }, (_, i) => i * l.spacing) }; }
  const r = setOut(spec.rule, { length: w, s: spec.s, db, min: 2 });
  if (r.ok) return r;
  issues.push({ where: role, code: r.code, vars: r.vars });
  const l = layout(w, spec.s);
  return { ...l, pos: Array.from({ length: l.n }, (_, i) => i * l.spacing) };
}
/** n positions evenly from a to b (n ≥ 2). */
const spread = (a, b, n) => (n <= 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)));

/** Steps of es that cover an end zone of length zl: the last one stands at its end or past it. */
const endSteps = (zl, es) => Math.max(1, Math.ceil(zl / es - 1e-9));
/** Station list for stirrups / ties between x0 and x1: end zones at es over zl, the middle at s or less. */
export function stations(x0, x1, zl, es, s, rules = {}, db = 0, issues = null) {
  if (x1 < x0) return [];
  const span = x1 - x0;
  if (rules.ends || rules.mid) return stationsByRule(x0, x1, zl, es, s, rules, db, issues);
  if (span <= 2 * zl + HAIR) { const n = Math.max(2, Math.ceil((span - HAIR) / es) + 1); return spread(x0, x1, n); }
  const nEnd = endSteps(zl, es);
  if ((2 * nEnd + 1) * es >= span - HAIR) { const n = Math.max(2, Math.ceil((span - HAIR) / es) + 1); return spread(x0, x1, n); }   // the two end zones meet, or leave less than one step
  const a = [], b = [];
  for (let i = 0; i <= nEnd; i++) { a.push(x0 + i * es); b.push(x1 - i * es); }
  const m0 = a[a.length - 1], m1 = b[b.length - 1];
  const gap = m1 - m0, nm = Math.ceil((gap - HAIR) / s);
  const mid = [];
  for (let i = 1; i < nm; i++) mid.push(m0 + gap * i / nm);
  return [...a, ...mid, ...b.reverse()];
}

/** The widest gap between stations in the end zones and in the middle (what the code checks read when a rule sets the bars out). */
export function trueSpacing(xs, x0, x1, zl) {
  const o = { ends: 0, mid: 0 };
  if (xs.length < 2) return o;
  const whole = x1 - x0 <= 2 * zl;
  for (let i = 1; i < xs.length; i++) {
    const g = xs[i] - xs[i - 1], m = (xs[i] + xs[i - 1]) / 2, k = whole || m < x0 + zl || m > x1 - zl ? 'ends' : 'mid';
    if (g > o[k]) o[k] = g;
  }
  return o;
}

/** stations() when a zone has a set-out rule (MW.586). A refused rule falls back to the typed spacing and is noted in issues. */
function stationsByRule(x0, x1, zl, es, s, rules, db, issues) {
  const span = x1 - x0, by = (rule, length, sp, min, where) => {
    const r = setOut(rule, { length, s: sp, db, min });
    if (r.ok) return r;
    if (issues) issues.push({ where, code: r.code, vars: r.vars });
    return setOut(null, { length, s: sp, db, min });
  };
  if (span <= 2 * zl + HAIR) { const r = by(rules.ends, span, es, 2, 'ends'); return r.pos.map((p) => x0 + p); }
  const ep = rules.ends ? by(rules.ends, zl, es, 1, 'ends').pos : Array.from({ length: endSteps(zl, es) + 1 }, (_, i) => i * es);   // no end rule: the usual steps
  const least = rules.ends ? Math.min(es, db + 25) : es;   // a gap between the zones under this has no two stirrups on one another
  if (2 * ep[ep.length - 1] + least >= span - HAIR) { const n = Math.max(2, Math.ceil((span - HAIR) / es) + 1); return spread(x0, x1, n); }
  const a = ep.map((p) => x0 + p), b = ep.map((p) => x1 - p);
  const m0 = a[a.length - 1], m1 = b[b.length - 1], gap = m1 - m0;
  const mid = [];
  if (rules.mid) { const r = by(rules.mid, gap, s, 2, 'middle'); const on = Math.max(db, 1e-6); for (const p of r.pos) if (p >= on && p <= gap - on) mid.push(m0 + p); }   // a place on the end zones' first or last stirrup is that one
  else { const nm = Math.ceil((gap - HAIR) / s); for (let i = 1; i < nm; i++) mid.push(m0 + gap * i / nm); }
  return [...a, ...mid, ...b.reverse()];
}

/** Splits a run [x0, x1] (plus hook legs h0, h1 at its ends, out to out) into pieces no longer than stock, lapped by lapL. */
export function pieces(x0, x1, stock, lapL, h0 = 0, h1 = 0) {
  const run = x1 - x0, total = run + h0 + h1;
  if (total <= stock + HAIR || lapL >= stock - 1) return [{ s: x0, e: x1, first: true, last: true }];
  let k = 2;
  while (k < 200 && (total + (k - 1) * lapL) / k > stock + HAIR) k++;
  const step = (run + (k - 1) * lapL) / k;   // each piece's straight length (the end pieces then add their hook legs)
  const out = [];
  for (let i = 0; i < k; i++) { const s = x0 + i * (step - lapL); out.push({ s, e: i === k - 1 ? x1 : s + step, first: i === 0, last: i === k - 1 }); }
  return out;
}

function collector(bars, settings) {
  const groups = new Map(), list = [];
  return {
    list,
    add(role, barName, shape, pts, rc, meta = {}) {
      const b = bars.get(barName);
      const dims = outDims(shape, pts, b, rc);
      const length = cutLength(shape, pts, b, rc);
      const key = [role, barName, shape, ...Object.values(dims).map((v) => Math.round(v)), Math.round(length)].join('|');
      let g = groups.get(key);
      if (!g) { g = { role, bar: barName, shape, dims, length, rc, polys: [], count: 0, ...meta }; groups.set(key, g); list.push(g); }
      g.polys.push(pts); g.count++;
      return g;
    },
  };
}

/** A horizontal bar with `below` mm of concrete cast under it in a member `h` mm high: ACI 318-19 25.4.2.5 (ψt, more than 300 mm) or
 *  EN 1992-1-1 Figure 8.2 (poor bond: past the lowest 250 mm; in members over 600 mm, the top 300 mm). */
function castAbove(settings, below, h) { return settings.code === 'ec2' ? (h > 600 ? h - below < 300 : h > 250 && below > 250) : below > 300; }

/** The design-code options of a bar in a situation (anchorage.js `o`). */
export function codeOpts(settings, extra = {}) {
  return { code: settings.code, fc: settings.fc, fy: settings.fy, lambda: settings.lambda, coating: settings.coating, gammaC: settings.gammaC, gammaS: settings.gammaS, alphaCt: settings.alphaCt, lapClass: settings.lapClass, ...extra };
}

/** Beam frame: ex along the beam, ey across (horizontal), ez up-ish. */
export function beamFrame(el) {
  const ex = norm(sub(el.b, el.a));
  const ey = norm(cross([0, 0, 1], ex)), ez = cross(ex, ey);
  return { o: el.a, ex, ey, ez, L: len(sub(el.b, el.a)) };
}
export function columnFrame(el) {
  const r = el.rot * Math.PI / 180;
  return { o: [el.x, el.y, el.z0], ex: [Math.cos(r), Math.sin(r), 0], ey: [-Math.sin(r), Math.cos(r), 0], ez: [0, 0, 1], H: el.z1 - el.z0 };
}
/** Panel frame of a slab or a wall: O the corner on face 0, eu / ev in the plane, en through the thickness, U × V × t. */
export function panelFrame(el) {
  if (el.kind === 'slab') {
    const r = el.rot * Math.PI / 180, eu = [Math.cos(r), Math.sin(r), 0], ev = [-Math.sin(r), Math.cos(r), 0];
    const O = add(add([el.x, el.y, el.z - el.t], mul(eu, -el.L / 2)), mul(ev, -el.B / 2));
    return { O, eu, ev, en: [0, 0, 1], U: el.L, V: el.B, t: el.t, openings: el.open.map((o) => [el.L / 2 + o.x - o.w / 2, el.B / 2 + o.y - o.h / 2, el.L / 2 + o.x + o.w / 2, el.B / 2 + o.y + o.h / 2]) };
  }
  const a = [el.a[0], el.a[1], 0], b = [el.b[0], el.b[1], 0];
  const eu = norm(sub(b, a)), ev = [0, 0, 1], en = cross(eu, ev);
  const O = add([el.a[0], el.a[1], el.z0], mul(en, -el.t / 2));
  return { O, eu, ev, en, U: len(sub(b, a)), V: el.z1 - el.z0, t: el.t, openings: el.open.map((o) => [o.at, o.sill, o.at + o.w, o.sill + o.h]) };
}

/** A column of the model whose footprint holds point p (and whose height range holds p.z): the support at a beam's end. */
function columnAt(p, elements) {
  for (const c of elements) {
    if (c.kind !== 'column') continue;
    if (p[2] < c.z0 - 1 || p[2] > c.z1 + 1) continue;
    const F = columnFrame(c), d = sub(p, F.o);
    if (Math.abs(dot(d, F.ex)) <= c.w / 2 + 1 && Math.abs(dot(d, F.ey)) <= c.d / 2 + 1) return c;
  }
  return null;
}
/** The faces of a column along a direction, measured from point p: [near, far] (t0 < t1). */
function columnSpan(c, p, ex) {
  const F = columnFrame(c);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add([c.x, c.y, p[2]], mul(F.ex, i * c.w / 2)), mul(F.ey, j * c.d / 2)));
  const ts = corners.map((q) => dot(sub(q, p), ex));
  return [Math.min(...ts), Math.max(...ts)];
}

export function elementBars(el, ctx) {
  const bars = ctx.bars, S = ctx.settings;
  const C = collector(bars, S);
  const laps = [], anchors = [], info = {};
  const placed = ctx.placed?.get(el.id) || null;
  if (el.bars === 'imported') return { groups: [], laps, anchors, body: bodyOf(el, placed), info: { imported: true }, marks: [], lapIssues: [] };
  // MW.501: the lap plan (equal steps | staggered | at positions, zones free of laps, how a lap is drawn)
  const LP = el.lapPlan || cleanLapPlan(null), marks = [], lapIssues = [], setIssues = [];   // setIssues: set-out rules that were refused (MW.586)
  const sideBySide = LP.draw === 'side';
  /** One bar's issues once (a lap that cannot keep out of a zone, a piece over the stock length, a place outside the run). */
  const noteIssues = (issues, role) => { for (const q of issues) if (!lapIssues.some((x) => x.code === q.code && x.role === role && Math.abs(x.at - q.at) < 0.5)) lapIssues.push({ ...q, role }); };
  /** One lap of one bar into the list: laps at the same place add to the count of bars lapped there. */
  const noteLap = (base, c, index) => {   // MW.1410: `bars` = which bars of the group lap here
    const f = laps.find((l) => l.role === base.role && l.bar === base.bar && !l.above && Math.abs(l.at - c) < 0.5);
    if (f) { f.n++; f.bars.push(index); } else laps.push({ ...base, at: r1(c), n: 1, bars: [index] });
  };
  const withShare = (req, share, aci) => (share < 100 && aci ? { ...req, terms: { ...req.terms, '% lapped': r1(share) } } : req);
  const hookLegOut = (b) => b.P ?? b.bendD / 2 + b.db + 12 * b.db;   // ACI 318-19 Table 25.3.1 / BS 8666:2020 P / the Canadian hook, out to out
  if (el.kind === 'beam') {
    const F = beamFrame(el), { ex, ey, ez, L } = F;
    const st = bars.get(el.stir.bar), c = el.cover;
    const P = (x, y, z) => add(add(add(el.a, mul(ex, x)), mul(ey, y)), mul(ez, z));
    // supports: a column of the model at an end, else the length typed
    const supInfo = [0, 1].map((i) => {
      const p = i ? el.b : el.a, col = columnAt(p, ctx.elements || []);
      if (col) {
        const [t0, t1] = columnSpan(col, el.a, ex);   // along the beam from its start
        return i ? { col: col.id, near: t0, far: t1, len: t1 - t0 } : { col: col.id, near: t1, far: t0, len: t1 - t0 };
      }
      return el.sup[i] > 0 ? { near: i ? L - el.sup[i] : el.sup[i], far: i ? L : 0, len: el.sup[i] } : { near: i ? L : 0, far: i ? L : 0, len: 0 };
    });
    info.supports = supInfo; info.ex = ex;
    const x0 = supInfo[0].far + c + st.db, x1 = supInfo[1].far - c - st.db;   // bar ends (outside of a hook leg), inside the stirrups' cover line
    const dl = dapLimits(el, placed, L, c, st.db);   // MW.1506: bottom bars and stirrups stop at a dap's full-depth face
    const layer = (role, spec, zc, hookDir) => {
      const b = bars.get(spec.bar);
      const [lx0, lx1] = role === 'bot' ? [dl[0] ? Math.max(x0, dl[0].x) : x0, dl[1] ? Math.min(x1, dl[1].x) : x1] : [x0, x1];
      const { ys, pitch, refused, yMax } = beamLayerBars(el, spec, st.db, b.db);
      if (refused) setIssues.push({ where: role, code: refused.code, vars: refused.vars.length === undefined ? refused.vars : { ...refused.vars, length: r1(refused.vars.length) }, beam: true });
      const nUse = ys.length;
      const spacing = nUse > 1 ? pitch ?? (2 * yMax) / (nUse - 1) : 0;
      const topBar = role === 'top' && castAbove(S, el.h - (c + st.db + b.db / 2), el.h);
      const clear = nUse > 1 ? spacing - b.db : Infinity;
      const o = codeOpts(S, { top: topBar, cover: c + st.db, clear, confined: true });
      const share = lapShare(LP, nUse);
      const lapReq = withShare(lapLen(b, { ...o, lapPct: share }), share, S.code !== 'ec2');
      const lapUse = el.lap[role] > 0 ? el.lap[role] : roundUp(lapReq.value);
      const hk = el.ends[role] === 'hook';
      const room = el.h - 2 * c - 2 * st.db - b.db;
      const legV = hk ? Math.min(hookLegOut(b), room) - b.db / 2 : 0;   // vertex to end
      const rcB = bend(b, 'main').rc;
      const hkLen = hk ? legV + b.db / 2 : 0;
      const runs = ys.map((y, bi) => planRun({ x0: lx0, x1: lx1, stock: S.stock, lapL: lapUse, h0: hkLen, h1: hkLen, plan: LP, index: bi, n: ys.length, role, pieces }));
      // MW.1410: where bars of this layer have places of their own (or all lap at typed places), each lap's length follows the share lapped there
      const counted = LP.mode === 'at' || !!LP.by?.[layerKey(role)];
      const centres = runs.map((r) => r.centres);
      const reqs = new Map();   // share → { req, use }
      const atShare = (pct) => {
        if (!reqs.has(pct)) { const req = withShare(lapLen(b, { ...o, lapPct: pct }), pct, S.code !== 'ec2'); reqs.set(pct, { req, use: el.lap[role] > 0 ? el.lap[role] : roundUp(req.value), share: pct }); }
        return reqs.get(pct);
      };
      const perBar = centres.map((list) => list.map((cx) => (counted ? atShare(r1(lapShareAt(cx, centres, lapUse))) : { req: lapReq, use: lapUse, share })));
      if (counted) runs.forEach((r, bi) => {
        if (!r.centres.length) return;
        r.pieces = runPieces(lx0, lx1, r.centres, perBar[bi].map((q) => q.use));
        r.issues = r.issues.filter((q) => q.code !== 'lap-long');
        for (const p of r.pieces) { const len = p.e - p.s + (p.first ? hkLen : 0) + (p.last ? hkLen : 0); if (len > S.stock + HAIR) r.issues.push({ code: 'lap-long', at: r1(p.e), len: r1(len), stock: S.stock }); }
      });
      runs.forEach((r) => noteIssues(r.issues, role));
      const kMax = Math.max(...runs.map((r) => r.pieces.length));
      for (let k = 0; k < kMax; k++) {
        ys.forEach((y, bi) => {
          const pc = runs[bi].pieces[k];
          if (!pc) return;
          const shape = hk && (pc.first || pc.last) ? (pc.first && pc.last ? 'U' : 'L') : 'S';
          const zz = zc + (sideBySide && k % 2 ? hookDir * b.db : 0), leg = Math.min(legV + Math.abs(zz - zc), room - b.db / 2);   // a lapped piece lies against the one it laps, toward the beam's middle: beside it there may be another bar, or the stirrup
          const pts = [];
          if (hk && pc.first) pts.push(P(pc.s + b.db / 2, y, zc + hookDir * leg), P(pc.s + b.db / 2, y, zz));
          else pts.push(P(pc.s, y, zz));
          if (hk && pc.last) pts.push(P(pc.e - b.db / 2, y, zz), P(pc.e - b.db / 2, y, zc + hookDir * leg));
          else pts.push(P(pc.e, y, zz));
          if (shape === 'L' && pc.first) pts.reverse();   // the main leg first, the hook at its far end (as rebar.js draws L)
          C.add(role, spec.bar, shape, pts, rcB, { piece: k });
        });
      }
      ys.forEach((y, bi) => runs[bi].centres.forEach((cx, j) => {
        const q = perBar[bi][j];
        noteLap({ role, bar: spec.bar, req: q.req.value, provided: q.use, auto: !(el.lap[role] > 0), clause: q.req.clause, terms: q.req.terms, kind: 'tension', noLap: q.req.noLap, share: q.share }, cx, bi);
        if (!sideBySide) marks.push(...lapMarks(LP.draw, P(cx - q.use / 2, y, zc), P(cx + q.use / 2, y, zc), ey, 1.5 * b.db));
      }));
      // anchorage into each support
      for (const i of [0, 1]) {
        const s = supInfo[i];
        const req = hk ? hookDevelop(b, { ...o, spacing: nUse > 1 ? spacing : 0, sideCover: c + st.db }) : develop(b, o);
        const avail = s.len > 0 ? s.len - c - st.db : null;
        anchors.push({ role, end: i, bar: spec.bar, req: req.value, provided: avail, hooked: hk, clause: req.clause, terms: req.terms, col: s.col || null, legShort: hk && hookLegOut(b) > room + 1e-6 });
      }
      info[role] = { ys, z: zc, clear, bar: spec.bar, n: nUse, spacing, x0: lx0, x1: lx1, lapL: lapUse, o: P(0, 0, zc), across: ey, centres };   // x0, x1, lapL, o: where a lap may go and the bar's axis (MW.631 lap grip)
    };
    const bb = bars.get(el.bot.bar), tb = bars.get(el.top.bar);
    layer('bot', el.bot, -el.h + c + st.db + bb.db / 2, 1);
    layer('top', el.top, -c - st.db - tb.db / 2, -1);
    if (el.skin.n > 0) {
      const sb = bars.get(el.skin.bar), y = el.w / 2 - c - st.db - sb.db / 2;
      const zs = spread(-el.h + c + st.db + bb.db, -c - st.db - tb.db, el.skin.n + 2).slice(1, -1);
      const req = lapLen(sb, { ...codeOpts(S, { cover: c + st.db, clear: zs.length > 1 ? zs[1] - zs[0] - sb.db : Infinity, confined: true, top: castAbove(S, el.h + zs[zs.length - 1], el.h) }), lapPct: 100 }), lapUse = roundUp(req.value);
      let skinNo = 0;
      for (const z of zs) for (const yy of [-y, y]) {
        const s0 = dl[0] && z < -dl[0].dn + c ? Math.max(x0, dl[0].x) : x0, s1 = dl[1] && z < -dl[1].dn + c ? Math.min(x1, dl[1].x) : x1;   // MW.1506: clear of a nib
        const run = planRun({ x0: s0, x1: s1, stock: S.stock, lapL: lapUse, plan: LP, role: 'skin', pieces });   // longer than the stock bar: in pieces, lapped, as the main bars
        noteIssues(run.issues, 'skin');
        run.pieces.forEach((pc, k) => { const q = yy - (sideBySide && k % 2 ? Math.sign(yy) * sb.db : 0); C.add('skin', el.skin.bar, 'S', [P(pc.s, q, z), P(pc.e, q, z)], bend(sb, 'main').rc, { piece: k }); });
        run.centres.forEach((cx) => noteLap({ role: 'skin', bar: el.skin.bar, req: req.value, provided: lapUse, auto: true, clause: req.clause, terms: req.terms, kind: 'tension', noLap: req.noLap, share: 100 }, cx, skinNo));
        skinNo++;
      }
      info.skin = { zs };
    }
    // stirrups
    const rcS = bend(st, 'tie').rc, tail = hookTail(st, el.stir.hook, S.code, 'tie');
    const wc = el.w - 2 * c - st.db, hc = el.h - 2 * c - st.db;
    const xs = stations(supInfo[0].near + el.stir.first, supInfo[1].near - el.stir.first, el.stir.ends.len, el.stir.ends.s, el.stir.s, { ends: el.stir.ends.rule, mid: el.stir.rule }, st.db, setIssues);
    for (const x of xs) {
      if ((dl[0] && x < dl[0].face + c + st.db / 2 - 0.5) || (dl[1] && x > dl[1].face - c - st.db / 2 + 0.5)) continue;   // MW.1506: none in a nib
      const pts = closedTie(P(x, 0, -el.h / 2), ex, ey, ez, wc, hc, tail.value + rcS * Math.tan((el.stir.hook === 90 ? 45 : 67.5) * Math.PI / 180), st.db, el.stir.hook, rcS);
      C.add('stir', el.stir.bar, el.stir.hook === 90 ? 'T90' : 'T', pts, rcS);
    }
    info.stations = xs; info.setIssues = setIssues; info.trueS = trueSpacing(xs, supInfo[0].near + el.stir.first, supInfo[1].near - el.stir.first, el.stir.ends.len); info.tail = tail; info.d = el.h - c - st.db - bb.db / 2;
  } else if (el.kind === 'column') {
    const F = columnFrame(el), { ex, ey, ez, H } = F;
    const tb = bars.get(el.ties.bar), lb = bars.get(el.long.bar), c = el.cover;
    const P = (x, y, z) => add(add(add(F.o, mul(ex, x)), mul(ey, y)), mul(ez, z));
    const xm = el.w / 2 - c - tb.db - lb.db / 2, ym = el.d / 2 - c - tb.db - lb.db / 2;
    const pos = [];
    for (const x of spread(-xm, xm, el.long.nw)) { pos.push([x, -ym]); pos.push([x, ym]); }
    for (const y of spread(-ym, ym, el.long.nd).slice(1, -1)) { pos.push([-xm, y]); pos.push([xm, y]); }
    const clearW = el.long.nw > 1 ? 2 * xm / (el.long.nw - 1) - lb.db : Infinity, clearD = el.long.nd > 1 ? 2 * ym / (el.long.nd - 1) - lb.db : Infinity;
    const o = codeOpts(S, { cover: c + tb.db, clear: Math.min(clearW, clearD), confined: true, compression: S.colLap === 'compression' });
    const share = lapShare(LP, pos.length);
    const lapReq = withShare(lapLen(lb, { ...o, lapPct: share }), share, S.code !== 'ec2');
    const lapUse = el.lap > 0 ? el.lap : roundUp(lapReq.value);
    const rcB = bend(lb, 'main').rc;
    const zTop = el.top === 'splice' ? H + lapUse : H - c - (el.top === 'hook' ? 0 : 0);
    const legV = el.top === 'hook' ? hookLegOut(lb) - lb.db / 2 : 0;
    const runs = pos.map((q, bi) => planRun({ x0: 0, x1: zTop, stock: S.stock, lapL: lapUse, h0: 0, h1: legV, plan: LP, index: bi, n: pos.length, role: 'all', pieces }));
    runs.forEach((r) => noteIssues(r.issues, 'long'));
    const kMax = Math.max(...runs.map((r) => r.pieces.length));
    const kind = o.compression ? 'compression' : 'tension';
    for (let k = 0; k < kMax; k++) {
      pos.forEach(([x, y], bi) => {
        const pc = runs[bi].pieces[k];
        if (!pc) return;
        const inward = norm([-(x || 1e-9), -(y || 1e-9), 0]);
        const dx = sideBySide && k % 2 ? inward[0] * lb.db : 0, dy = sideBySide && k % 2 ? inward[1] * lb.db : 0;
        const pts = [P(x + dx, y + dy, pc.s)];
        const hk = el.top === 'hook' && pc.last;
        if (hk) {
          const ztop = pc.e - lb.db / 2;
          const dir = Math.abs(x) >= Math.abs(y) ? [-Math.sign(x), 0] : [0, -Math.sign(y)];
          pts.push(P(x + dx, y + dy, ztop), P(x + dx + dir[0] * legV, y + dy + dir[1] * legV, ztop));
        } else pts.push(P(x + dx, y + dy, pc.e));
        C.add('long', el.long.bar, hk ? 'L' : 'S', pts, rcB, { piece: k });
      });
    }
    pos.forEach(([x, y], bi) => runs[bi].centres.forEach((cz) => {
      noteLap({ role: 'long', bar: el.long.bar, req: lapReq.value, provided: lapUse, auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind, noLap: lapReq.noLap, share }, cz, bi);
      if (!sideBySide) { const side = Math.abs(x) >= Math.abs(y) ? ey : ex; marks.push(...lapMarks(LP.draw, P(x, y, cz - lapUse / 2), P(x, y, cz + lapUse / 2), side, 1.5 * lb.db)); }
    }));
    if (el.top === 'splice') laps.push({ role: 'long', bar: el.long.bar, at: r1(H + lapUse / 2), above: true, req: lapReq.value, provided: lapUse, auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind: o.compression ? 'compression' : 'tension', noLap: lapReq.noLap });
    const rcS = bend(tb, 'tie').rc, tail = hookTail(tb, el.ties.hook, S.code, 'tie');
    const zs = stations(el.ties.first, H - el.ties.first, el.ties.ends.len, el.ties.ends.s, el.ties.s, { ends: el.ties.ends.rule, mid: el.ties.rule }, tb.db, setIssues);
    for (const z of zs) C.add('tie', el.ties.bar, el.ties.hook === 90 ? 'T90' : 'T', closedTie(P(0, 0, z), ez, ex, ey, el.w - 2 * c - tb.db, el.d - 2 * c - tb.db, tail.value + rcS * Math.tan((el.ties.hook === 90 ? 45 : 67.5) * Math.PI / 180), tb.db, el.ties.hook, rcS), rcS);
    info.stations = zs; info.setIssues = setIssues; info.trueS = trueSpacing(zs, el.ties.first, H - el.ties.first, el.ties.ends.len); info.positions = pos; info.clear = Math.min(clearW, clearD); info.lap = { req: lapReq, use: lapUse }; info.tail = tail;
    info.crossTies = placeCrossTies(C, el, { P, tb, lb, code: S.code, xm, ym, levels: zs, rc: rcS });
  } else {
    panelBars(el, ctx, C, laps, info, { LP, marks, noteIssues, noteLap, withShare, sideBySide, setIssues });
    info.setIssues = setIssues;
  }
  if (placed) placedBars(el, placed, C, ctx, el.kind === 'beam' ? beamFrame(el) : columnFrame(el));
  return { groups: C.list, laps, anchors, body: bodyOf(el, placed), info, marks, lapIssues };
}

/** The concrete body: a box (o = a corner, ex, ey, ez, size) and, for slabs and walls, the openings in panel coordinates. A member with a placed
 *  detail (MW.1506) also has `solids` (prisms) and, for a dapped beam, `profile`; the box stays for callers that want the box. */
export function bodyOf(el, placed = null) {
  const box = boxOf(el);
  const more = placed && (el.kind === 'beam' || el.kind === 'column') ? placedBody(el, placed, el.kind === 'beam' ? beamFrame(el) : columnFrame(el)) : null;
  return more ? { ...box, ...more } : box;
}
function boxOf(el) {
  if (el.kind === 'beam') { const F = beamFrame(el); return { o: add(add(el.a, mul(F.ey, -el.w / 2)), mul(F.ez, -el.h)), ex: F.ex, ey: F.ey, ez: F.ez, size: [F.L, el.w, el.h] }; }
  if (el.kind === 'column') { const F = columnFrame(el); return { o: add(add(F.o, mul(F.ex, -el.w / 2)), mul(F.ey, -el.d / 2)), ex: F.ex, ey: F.ey, ez: F.ez, size: [el.w, el.d, F.H] }; }
  const F = panelFrame(el);
  return { o: F.O, ex: F.eu, ey: F.ev, ez: F.en, size: [F.U, F.V, F.t], openings: F.openings };
}

function panelBars(el, ctx, C, laps, info, W) {
  const { LP, marks, noteIssues, noteLap, withShare, sideBySide, setIssues } = W;
  const bars = ctx.bars, S = ctx.settings;
  const F = panelFrame(el), { O, eu, ev, en, U, V, t } = F;
  const P = (u, v, n) => add(add(add(O, mul(eu, u)), mul(ev, v)), mul(en, n));
  const wall = el.kind === 'wall';
  const ce = wall ? el.cover : Math.max(el.cover.bot, el.cover.top);   // cover at the panel's edges
  const layers = [];
  if (wall) {
    if (el.faces === 2) { layers.push({ face: 0, cover: el.cover, u: el.u, v: el.v }); layers.push({ face: 1, cover: el.cover, u: el.u, v: el.v }); }
    else layers.push({ face: 0.5, cover: el.cover, u: el.u, v: el.v });
  } else {
    layers.push({ face: 0, cover: el.cover.bot, u: el.bot.u, v: el.bot.v });
    if (el.top.on) layers.push({ face: 1, cover: el.cover.top, u: el.top.u, v: el.top.v });
  }
  const opens = F.openings;
  info.layers = [];
  // a layer with mesh has no bar mat: the mesh replaces it (the bars are kept in the data, so choosing Bars again brings them back)
  const meshKey = (ly) => (wall ? (ly.face === 1 ? 'far' : 'near') : ly.face === 1 ? 'top' : 'bottom');
  if (el.mesh) {
    info.meshReplaces = layers.filter((ly) => el.mesh[meshKey(ly)]).map(meshKey);
    info.mesh = [];
    for (const key of MESH_LAYERS[el.kind]) { const L = layMesh(F, el, key); if (L) info.mesh.push(L); }
    assignMarks(info.mesh);   // marks of this element alone; the app marks the whole structure together
  }
  for (const ly of layers) {
    if (el.mesh && el.mesh[meshKey(ly)]) continue;
    const bu = bars.get(ly.u.bar), bv = bars.get(ly.v.bar);
    const nOf = (outer, db) => {
      if (ly.face === 0.5) return t / 2 + (outer ? -bv.db / 2 : bu.db / 2);
      const d = outer ? ly.cover + db / 2 : ly.cover + bu.db + db / 2;
      return ly.face === 0 ? d : t - d;
    };
    const L = { face: ly.face, dirs: {} };
    for (const dir of ['u', 'v']) {
      const spec = ly[dir], b = bars.get(spec.bar), outer = dir === 'u';
      const along = dir === 'u' ? U : V, across = dir === 'u' ? V : U;
      const n = nOf(outer, b.db);
      const lay = matLayout(across - 2 * ce - b.db, spec, b.db, setIssues, roleOf(ly, dir, wall));
      const clear = lay.spacing - b.db;
      const top = wall ? dir === 'u' && castAbove(S, V - ce, V) : ly.face === 1 && castAbove(S, t - (ly.cover + bu.db), t);   // a wall's horizontal bars: one lap for all, the one the high bars need
      const o = codeOpts(S, { top, cover: ly.cover, clear, confined: false, compression: false });
      const share = lapShare(LP, lay.n);
      const lapReq = withShare(lapLen(b, { ...o, lapPct: share }), share, S.code !== 'ec2');
      const lapUse = el.lap > 0 ? el.lap : roundUp(lapReq.value);
      const ld = develop(b, o);
      const zoneRole = wall ? 'all' : ly.face === 1 ? 'top' : 'bot';
      const rcB = bend(b, 'main').rc;
      const extTop = wall && dir === 'v' && el.top === 'splice' ? lapUse : 0;
      let cutN = new Map();   // opening index → bars cut
      const segsFor = (q) => {   // the bar at cross position q: its runs along the bar, cut by openings
        let runs = [[ce, along - ce + extTop]];
        opens.forEach((op, i) => {
          const [a0, b0, a1, b1] = dir === 'u' ? op : [op[1], op[0], op[3], op[2]];   // along-start, across-start, along-end, across-end
          const m = ly.cover + b.db / 2;
          if (q <= b0 - m + HAIR || q >= b1 + m - HAIR) return;
          cutN.set(i, (cutN.get(i) || 0) + 1);
          const next = [];
          for (const [s, e] of runs) {
            if (e <= a0 - ly.cover || s >= a1 + ly.cover) { next.push([s, e]); continue; }
            if (a0 - ly.cover - s > 100 + HAIR) next.push([s, a0 - ly.cover]);
            if (e - (a1 + ly.cover) > 100 + HAIR) next.push([a1 + ly.cover, e]);
          }
          runs = next;
        });
        return runs;
      };
      for (let i = 0; i < lay.n; i++) {
        const q = ce + b.db / 2 + lay.pos[i];
        for (const [s, e] of segsFor(q)) {
          const run = planRun({ x0: s, x1: e, stock: S.stock, lapL: lapUse, plan: LP, index: i, n: lay.n, role: zoneRole, pieces });
          noteIssues(run.issues, roleOf(ly, dir, wall));
          run.pieces.forEach((pc, k) => {
            const qq = q + (sideBySide && k % 2 ? (i === lay.n - 1 ? -b.db : b.db) : 0);   // the last bar's toward the middle, not into the cover
            const pts = dir === 'u' ? [P(pc.s, qq, n), P(pc.e, qq, n)] : [P(qq, pc.s, n), P(qq, pc.e, n)];
            C.add(roleOf(ly, dir, wall), spec.bar, 'S', pts, rcB, { piece: k });
          });
          run.centres.forEach((cx) => {
            noteLap({ role: roleOf(ly, dir, wall), bar: spec.bar, req: lapReq.value, provided: lapUse, auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind: 'tension', noLap: lapReq.noLap, share }, cx, i);
            if (!sideBySide) {
              const a0 = dir === 'u' ? P(cx - lapUse / 2, q, n) : P(q, cx - lapUse / 2, n), a1 = dir === 'u' ? P(cx + lapUse / 2, q, n) : P(q, cx + lapUse / 2, n);
              marks.push(...lapMarks(LP.draw, a0, a1, dir === 'u' ? ev : eu, 1.5 * b.db));
            }
          });
        }
      }
      if (extTop) laps.push({ role: roleOf(ly, dir, wall), bar: spec.bar, at: r1(V + lapUse / 2), above: true, req: lapReq.value, provided: lapUse, auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind: 'tension', noLap: lapReq.noLap });
      // trimmers: half the cut area each side of the opening, an anchorage length past it
      const tb = bars.get(el.trim.bar);
      const ldT = develop(tb, codeOpts(S, { top, cover: ly.cover, clear: Math.max(25, tb.db), confined: false }));
      const trims = [];
      cutN.forEach((k, i) => {
        const op = opens[i];
        const [a0, b0, a1, b1] = dir === 'u' ? op : [op[1], op[0], op[3], op[2]];
        const nt = Math.max(1, Math.ceil(k * b.area / 2 / tb.area - 1e-9));
        const step = tb.db + Math.max(25.4, tb.db);
        const s = Math.max(ce, a0 - roundUp(ldT.value)), e = Math.min(along - ce, a1 + roundUp(ldT.value));
        const placed = [0, 0];   // where the opening goes down to a wall's foot (a door) there is no concrete, and nothing is asked for
        for (const side of [-1, 1]) for (let j = 0; j < nt; j++) {
          const q = side < 0 ? b0 - ly.cover - tb.db / 2 - j * step : b1 + ly.cover + tb.db / 2 + j * step;
          if (q - tb.db / 2 < ce - HAIR || q + tb.db / 2 > across - ce + HAIR) continue;   // no room before the edge's cover: counted below
          placed[side < 0 ? 0 : 1]++;
          const pts = dir === 'u' ? [P(s, q, n), P(e, q, n)] : [P(q, s, n), P(q, e, n)];   // in the same layer as the bars it replaces
          C.add('trim-' + dir, el.trim.bar, 'S', pts, bend(tb, 'main').rc);
        }
        trims.push({ opening: i, cut: k, each: nt, placed, sides: [b0 > 1e-6, b1 < across - 1e-6], reach: Math.min(a0 > 1e-6 ? a0 - s : Infinity, e - a1), bar: el.trim.bar, ld: ldT.value, clause: ldT.clause, areaCut: k * b.area, areaEach: nt * tb.area });
      });
      L.dirs[dir] = { bar: spec.bar, s: spec.s, rule: spec.rule || null, n: lay.n, spacing: lay.spacing, clear, nPos: n, ld: ld.value, lap: { req: lapReq, use: lapUse }, trims };
    }
    info.layers.push(L);
  }
  // U-bars round a slab's free edges, at a wall's two ends
  const edgeOn = wall ? el.ends.on : el.edges.on;
  if (edgeOn) {
    const eb = bars.get(wall ? el.ends.bar : el.edges.bar), spec = wall ? el.u : { s: el.edges.s };   // a wall's end U-bars close the horizontal bars, so they stand at their spacing
    const cover = wall ? el.cover : Math.min(el.cover.bot, el.cover.top);
    const top = wall ? castAbove(S, V - ce - eb.db, V) : castAbove(S, t - cover - eb.db, t);   // the higher leg (a slab) or the higher U-bars (a wall)
    const es = wall ? matLayout(V - 2 * ce - eb.db, spec, eb.db, [], 'edge').spacing : spec.s;
    const lapE = lapLen(eb, { ...codeOpts(S, { top, cover, clear: es - eb.db, confined: false }), lapPct: 100 });
    const leg = roundUp(lapE.value);
    const mid = t - 2 * cover;   // out to out through the thickness
    const rcE = bend(eb, 'main').rc;
    const edges = wall ? [['u0'], ['u1']] : [['u0'], ['u1'], ['v0'], ['v1']];
    for (const [k] of edges) {
      const alongU = k[0] === 'v';   // the edge runs along u (edges v0, v1)
      const span = alongU ? U : V;
      const lay = matLayout(span - 2 * ce - eb.db, spec, eb.db, [], 'edge');
      for (let i = 0; i < lay.n; i++) {
        const q = ce + eb.db / 2 + lay.pos[i];
        const e0 = k[1] === '0' ? ce + eb.db / 2 : (alongU ? V : U) - ce - eb.db / 2, inward = k[1] === '0' ? 1 : -1;
        const n0 = cover + eb.db / 2, n1 = t - cover - eb.db / 2;
        const at = (r, n) => (alongU ? P(q, r, n) : P(r, q, n));
        const pts = [at(e0 + inward * (leg - eb.db / 2), n0), at(e0, n0), at(e0, n1), at(e0 + inward * (leg - eb.db / 2), n1)];
        C.add('edge', wall ? el.ends.bar : el.edges.bar, 'U', pts, rcE);
      }
    }
    info.edge = { bar: wall ? el.ends.bar : el.edges.bar, leg, mid, lap: lapE };
  }
  info.frame = F;
}
const roleOf = (ly, dir, wall) => (wall ? (ly.face === 1 ? 'f2-' : 'f1-') + (dir === 'u' ? 'h' : 'v') : (ly.face === 1 ? 'top-' : 'bot-') + dir);

// ---------------------------------------------------------------- checks

const mk = (id, code, clause, demand, capacity, op, unit, vars = {}, sev = 'warning') => {
  const okv = op === '<=' ? demand <= capacity + 1e-6 : demand >= capacity - 1e-6;
  const rnd = unit === 'pct' ? (v) => Math.round(v * 100) / 100 : r1;
  return { id, code, clause, status: okv ? 'ok' : 'fail', severity: sev, req: { op, value: rnd(capacity), unit }, found: { value: rnd(demand), unit }, vars };
};
const F0 = (el) => panelFrame(el);
const note = (id, code, clause, vars = {}) => ({ id, code, clause, status: 'note', severity: 'note', vars });

/** ACI 318-19 Table 20.5.1.3.1 specified cover (cast-in-place, nonprestressed), mm. */
export function aciCover(kind, exposure, db) {
  if (exposure === 'earth') return 75;
  if (exposure === 'exposed') return db >= 19 ? 50 : 40;
  if (kind === 'slab' || kind === 'wall') return db > 36 ? 40 : 20;
  return 40;
}

export function checkElement(el, res, ctx) {
  const S = ctx.settings, bars = ctx.bars, aci = S.code !== 'ec2', out = [];
  const B = (n) => bars.get(n);
  if (el.bars === 'imported') return [note('imported', 'imported', '')];
  const cl = (a, e) => (aci ? ACI + ' ' + a : EC2 + ' ' + e);
  // Canadian bars (CSA G30.18): the code's checks with the bar's own size and the strength of its grade; CSA A23.3 itself is not checked
  const isCsa = (n) => B(n)?.set === 'csa', csa = res.groups.find((g) => isCsa(g.bar)), fyOf = (n) => barFy(B(n), S.fy);
  if (csa) {
    const fy = fyOf(csa.bar);
    out.push(note('csa', 'csa', '', { code: aci ? ACI : EC2, fy }));
    if (fy !== S.fy) out.push({ id: 'csa-fy', code: 'csa-fy', clause: 'CSA G30.18', status: 'fail', severity: 'warning', vars: { fy: S.fy, use: fy } });
  }
  (res.body.issues || []).forEach((q, i) => out.push({ id: 'placed:' + q.code + ':' + i, code: q.code, clause: '', status: 'fail', severity: 'warning', vars: q.vars }));   // MW.1506
  // laps and anchorage, every code
  res.laps.forEach((l, i) => {
    const id = 'lap:' + l.role + ':' + i;
    if (l.noLap && aci) out.push({ id: id + ':size', code: 'lap-size', clause: ACI + ' 25.5.1.1', status: 'fail', severity: 'error', vars: { bar: l.bar, role: l.role } });
    out.push(mk(id, 'lap', l.clause, l.provided, l.req, '>=', 'mm', { role: l.role, bar: l.bar, at: l.at, kind: l.kind, auto: l.auto ? 1 : 0 }));
  });
  // MW.501: a lap that cannot keep out of its zone (reported with its place), a piece over the stock length, a typed place outside the bars
  ((res.info && res.info.setIssues) || []).forEach((q, i) => out.push({ id: 'setout:' + q.where + ':' + i, code: (q.beam ? 'setout-beam-' : 'setout-') + q.code, clause: '', status: 'fail', severity: 'warning', vars: { role: '', zone: '', ...(q.where === 'ends' || q.where === 'middle' ? { zone: q.where } : { role: q.where }), ...q.vars } }));   // MW.586: a refused rule
  if (el.kind === 'beam') for (const role of ['top', 'bot']) {   // MW.1410: own places of bars the layer no longer has
    const gone = el.lapPlan?.by?.[layerKey(role)]?.gone;
    if (gone) out.push({ id: 'lapgone:' + role, code: 'lap-bar-gone', clause: '', status: 'fail', severity: 'warning', vars: { role, bars: gone.map((i) => i + 1).join(', ') } });
  }
  (res.lapIssues || []).forEach((q, i) => out.push({ id: 'lapplan:' + q.code + ':' + q.role + ':' + i, code: q.code, clause: '', status: 'fail', severity: 'warning', vars: { role: q.role, at: q.at, zfrom: q.from, zto: q.to, len: q.len, stock: q.stock } }));
  res.anchors.forEach((a) => {
    const id = 'anchor:' + a.role + ':' + a.end;
    if (a.provided === null) out.push(note(id, 'anchor-unknown', a.clause, { role: a.role, end: a.end, need: r1(a.req) }));
    else if (a.hooked && isCsa(a.bar) && a.provided >= a.req - 1e-6) out.push(note(id, 'anchor-csa', a.clause, { role: a.role, end: a.end, need: r1(a.req), have: r1(a.provided) }));   // the code's length is for its own hook
    else out.push(mk(id, a.hooked ? 'anchor-hook' : 'anchor', a.clause, a.provided, a.req, '>=', 'mm', { role: a.role, end: a.end, bar: a.bar }));
    if (a.legShort) out.push({ id: id + ':leg', code: 'hook-room', clause: isCsa(a.bar) ? CSA_HOOKS : ACI + ' Table 25.3.1', status: 'fail', severity: 'warning', vars: { role: a.role, bar: a.bar } });
  });
  if (el.kind === 'beam') {
    const st = B(el.stir.bar), info = res.info, d = info.d;
    const dbMain = Math.max(B(el.bot.bar).db, B(el.top.bar).db);
    if (aci) out.push(mk('cover', 'cover', ACI + ' Table 20.5.1.3.1', el.cover, aciCover('beam', S.exposure, dbMain), '>=', 'mm', { exposure: S.exposure }));
    else { out.push(mk('cover', 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', el.cover, st.db, '>=', 'mm', {})); out.push(mk('cover-main', 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', el.cover + st.db, dbMain, '>=', 'mm', {})); }
    for (const role of ['bot', 'top']) {
      const b = B(el[role].bar), min = aci ? Math.max(25, b.db) : Math.max(20, b.db);
      out.push(mk('clear:' + role, 'clear', cl('25.2.1', '8.2 (2)'), info[role].clear, min, '>=', 'mm', { role, bar: el[role].bar }));
    }
    const smax = aci ? Math.min(d / 2, 600) : 0.75 * d;
    out.push(mk('stir-s', 'stir-s', cl('9.7.6.2.2', '9.2.2 (6) (9.6N)'), el.stir.rule ? info.trueS.mid || el.stir.s : el.stir.s, smax, '<=', 'mm', { zone: 'middle' }));
    out.push(mk('stir-s-end', 'stir-s', cl('9.7.6.2.2', '9.2.2 (6) (9.6N)'), el.stir.ends.rule ? info.trueS.ends || el.stir.ends.s : el.stir.ends.s, smax, '<=', 'mm', { zone: 'ends' }));
    const As = (info.bot?.n || el.bot.n) * B(el.bot.bar).area;
    const fyBot = fyOf(el.bot.bar), asMin = aci ? Math.max(0.25 * Math.sqrt(S.fc) / fyBot, 1.4 / fyBot) * el.w * d : Math.max(0.26 * fctm(S.fc) / fyBot, 0.0013) * el.w * d;
    out.push(mk('as-min', 'as-min', cl('9.6.1.2', '9.2.1.1 (1) (9.1N)'), As, asMin, '>=', 'mm²', { role: 'bot' }));
    if (!aci) { const tot = As + (info.top?.n || el.top.n) * B(el.top.bar).area; out.push(mk('as-max', 'as-max', EC2 + ' 9.2.1.1 (3)', tot, 0.04 * el.w * el.h, '<=', 'mm²', {})); }
    if (aci && el.h > 900 && el.skin.n === 0) out.push({ id: 'skin', code: 'skin', clause: ACI + ' 9.7.2.3', status: 'fail', severity: 'warning', vars: { h: el.h } });
    out.push(note('ties-hooks', aci ? 'tail' : 'tail', info.tail.clause, { tail: r1(info.tail.value), hook: el.stir.hook }));
  } else if (el.kind === 'column') {
    const lb = B(el.long.bar), tb = B(el.ties.bar), info = res.info, n = info.positions.length, Ag = el.w * el.d, Ast = n * lb.area;
    if (aci) out.push(mk('cover', 'cover', ACI + ' Table 20.5.1.3.1', el.cover, aciCover('column', S.exposure, lb.db), '>=', 'mm', { exposure: S.exposure }));
    else out.push(mk('cover-main', 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', el.cover + tb.db, lb.db, '>=', 'mm', {}));
    if (aci) {
      out.push(mk('rho-min', 'rho-min', ACI + ' 10.6.1.1', Ast / Ag * 100, 1, '>=', 'pct', {}));
      out.push(mk('rho-max', 'rho-max', ACI + ' 10.6.1.1', Ast / Ag * 100, 8, '<=', 'pct', {}));
      out.push(mk('nbars', 'nbars', ACI + ' 10.7.3.1', n, 4, '>=', 'bars', {}));
      out.push(mk('clear', 'clear', ACI + ' 25.2.3', info.clear, Math.max(40, 1.5 * lb.db), '>=', 'mm', { role: 'long', bar: el.long.bar }));
      const smax = Math.min(16 * lb.db, 48 * tb.db, Math.min(el.w, el.d));
      out.push(mk('tie-s', 'tie-s', ACI + ' 25.7.2.1', el.ties.rule ? info.trueS.mid || el.ties.s : el.ties.s, smax, '<=', 'mm', { zone: 'middle' }));
      out.push(mk('tie-s-end', 'tie-s', ACI + ' 25.7.2.1', el.ties.ends.rule ? info.trueS.ends || el.ties.ends.s : el.ties.ends.s, smax, '<=', 'mm', { zone: 'ends' }));
      out.push(mk('tie-size', 'tie-size', ACI + ' 25.7.2.2', tb.db, lb.db <= 32.3 + 1e-6 ? 9.5 : 12.7, '>=', 'mm', { bar: el.ties.bar }));
    } else {
      out.push(mk('rho-min', 'as-min', EC2 + ' 9.5.2 (2)', Ast, 0.002 * Ag, '>=', 'mm²', { ned: 1 }));
      out.push(mk('rho-max', 'as-max', EC2 + ' 9.5.2 (3)', Ast, 0.04 * Ag, '<=', 'mm²', {}));
      out.push(mk('bar-min', 'bar-min', EC2 + ' 9.5.2 (1)', lb.db, 8, '>=', 'mm', {}));
      out.push(mk('nbars', 'nbars', EC2 + ' 9.5.2 (4)', n, 4, '>=', 'bars', {}));
      out.push(mk('clear', 'clear', EC2 + ' 8.2 (2)', info.clear, Math.max(20, lb.db), '>=', 'mm', { role: 'long', bar: el.long.bar }));
      const smax = Math.min(20 * lb.db, Math.min(el.w, el.d), 400);
      out.push(mk('tie-s', 'tie-s', EC2 + ' 9.5.3 (3)', el.ties.rule ? info.trueS.mid || el.ties.s : el.ties.s, smax, '<=', 'mm', { zone: 'middle' }));
      out.push(mk('tie-s-end', 'tie-s', EC2 + ' 9.5.3 (4)', el.ties.ends.rule ? info.trueS.ends || el.ties.ends.s : el.ties.ends.s, 0.6 * smax, '<=', 'mm', { zone: 'ends' }));
      out.push(mk('tie-zone', 'tie-zone', EC2 + ' 9.5.3 (4)', el.ties.ends.len, Math.max(el.w, el.d), '>=', 'mm', {}));
      out.push(mk('tie-size', 'tie-size', EC2 + ' 9.5.3 (1)', tb.db, Math.max(6, lb.db / 4), '>=', 'mm', { bar: el.ties.bar }));
    }
    out.push(...crossTieChecks(el, info.crossTies, lb.db, aci));
    // the bars from below: a footing's starters or the column under this one
    const below = startersBelow(el, ctx);
    if (below) {
      const sb = B(below.bar);
      const o = { ...codeOpts(S, { cover: el.cover + tb.db, clear: info.clear, confined: true, compression: S.colLap === 'compression' }), lapPct: 100 };
      let req = lapLen(sb, o);
      if (sb.db !== lb.db) {   // bars of two sizes: the smaller one's lap, but no less than the larger one develops in (ACI 318-19 25.5.2.2, and 25.5.5 in compression); EN: the longer of the two laps
        const [small, big] = sb.db < lb.db ? [sb, lb] : [lb, sb], a = lapLen(small, o), b = aci ? develop(big, o) : lapLen(big, o);
        req = b.value > a.value ? b : a;
      }
      out.push(mk('lap-base', 'lap-base', req.clause, below.provided, req.value, '>=', 'mm', { from: below.from, id: below.id, bar: below.bar }));
    } else out.push(note('lap-base', 'lap-base-none', '', {}));
  } else {
    const wall = el.kind === 'wall', info = res.info, t = el.t;
    for (const L of info.layers) {
      for (const dir of ['u', 'v']) {
        const D = L.dirs[dir], b = B(D.bar), tag = (wall ? (L.face === 1 ? 'f2' : 'f1') : L.face === 1 ? 'top' : 'bot') + '-' + dir;
        const cover = wall ? el.cover : L.face === 1 ? el.cover.top : el.cover.bot;
        if (dir === 'u') {
          if (aci) out.push(mk('cover:' + tag, 'cover', ACI + ' Table 20.5.1.3.1', cover, aciCover(el.kind, S.exposure, b.db), '>=', 'mm', { exposure: S.exposure, layer: tag }));
          else out.push(mk('cover:' + tag, 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', cover, b.db, '>=', 'mm', { layer: tag }));
        }
        out.push(mk('clear:' + tag, 'clear', cl('25.2.1', '8.2 (2)'), D.clear, aci ? Math.max(25, b.db) : Math.max(20, b.db), '>=', 'mm', { role: tag, bar: D.bar }));
        let smax, clause;
        if (!wall) { if (aci) { smax = Math.min(3 * t, 450); clause = ACI + ' 7.7.2.3'; } else { smax = dir === 'u' ? Math.min(3 * t, 400) : Math.min(3.5 * t, 450); clause = EC2 + ' 9.3.1.1 (3)'; } }
        else if (aci) { smax = Math.min(3 * t, 450); clause = ACI + (dir === 'v' ? ' 11.7.2.1' : ' 11.7.3.1'); }
        else { smax = dir === 'v' ? Math.min(3 * t, 400) : 400; clause = EC2 + (dir === 'v' ? ' 9.6.2 (3)' : ' 9.6.3 (2)'); }
        out.push(mk('s:' + tag, 'spacing', clause, D.spacing, smax, '<=', 'mm', { role: tag }));
        for (const tr of D.trims) if (tr.placed.some((n, i) => tr.sides[i] && n < tr.each) || tr.reach < tr.ld - 1e-6) out.push({ id: 'trim:' + tag + ':' + tr.opening, code: 'trim-short', clause: tr.clause, status: 'fail', severity: 'warning', vars: { role: tag, cut: tr.cut, each: tr.each, bar: tr.bar, ld: r1(tr.ld), n: tr.opening + 1, one: tr.placed[0], two: tr.placed[1], reach: r1(Math.max(0, tr.reach)) } });
        else out.push(note('trim:' + tag + ':' + tr.opening, 'trim', tr.clause, { role: tag, cut: tr.cut, each: tr.each, bar: tr.bar, ld: r1(tr.ld), n: tr.opening + 1 }));
      }
    }
    // mesh layers: cover at the face and at the edges; the code's spacing and lap checks are not applied to mesh (the lap is as typed)
    const meshL = info.mesh || [];
    for (const L of meshL) {
      const T = L.type, dO = T.outer === 'L' ? T.dL : T.dC, tag = L.key + '-mesh';
      const reqC = aci ? aciCover(el.kind, S.exposure, dO) : dO;
      out.push(mk('cover:' + tag, 'mesh-cover', aci ? ACI + ' Table 20.5.1.3.1' : EC2 + ' 4.4.1.2 Table 4.2', L.cover, reqC, '>=', 'mm', { layer: L.key, exposure: S.exposure }));
      if (L.pieces.length) {
        const edge = Math.min(...L.pieces.map((p) => Math.min(p.rect[0], p.rect[1], F0(el).U - p.rect[2], F0(el).V - p.rect[3])));
        out.push(mk('edge:' + tag, 'mesh-edge', aci ? ACI + ' Table 20.5.1.3.1' : EC2 + ' 4.4.1.2 Table 4.2', edge, reqC, '>=', 'mm', { layer: L.key, exposure: S.exposure }));
      }
      out.push(note('lap:' + tag, 'mesh-lap', '', { layer: L.key, side: L.lapSide, end: L.lapEnd }));
      if (L.dropped) out.push({ id: 'dropped:' + tag, code: 'mesh-dropped', clause: '', status: 'fail', severity: 'warning', vars: { layer: L.key, n: L.dropped } });
      if (L.tooMany) out.push({ id: 'many:' + tag, code: 'mesh-many', clause: '', status: 'fail', severity: 'warning', vars: { layer: L.key } });
    }
    for (const k of info.meshReplaces || []) out.push(note('replaces:' + k, 'mesh-replaces', '', { layer: k }));
    for (const d of el.meshDropped || []) out.push({ id: 'invalid:' + d.layer, code: 'mesh-invalid', clause: '', status: 'fail', severity: 'warning', vars: { layer: d.layer } });
    // minimum steel per direction (all layers together), per metre; a mesh counts by its wires (L along u, C along v)
    const meshAs = (dir, face) => meshL.filter((L) => face === undefined || L.face === face).reduce((s, L) => s + (dir === 'u' ? Math.PI * L.type.dL ** 2 / 4 * 1000 / L.type.pL : Math.PI * L.type.dC ** 2 / 4 * 1000 / L.type.pC), 0);
    for (const dir of ['u', 'v']) {
      const As = info.layers.reduce((s, L) => s + B(L.dirs[dir].bar).area * 1000 / L.dirs[dir].spacing, 0) + meshAs(dir);
      if (!wall) {
        if (aci) { out.push(mk('rho:' + dir, 'rho-min', ACI + ' 24.4.3.2', As / (1000 * t) * 100, 0.18, '>=', 'pct', { dir })); }
        else {
          const L0 = info.layers.find((x) => x.face === 0)?.dirs[dir], M0 = meshL.find((x) => x.face === 0);
          const db0 = L0 ? B(L0.bar).db : M0 ? (M0.type.outer === 'L' ? M0.type.dL : M0.type.dC) : 10, dd = t - el.cover.bot - db0 / 2;
          out.push(mk('rho:' + dir, 'as-min', EC2 + ' 9.3.1.1 (1), 9.2.1.1 (9.1N)', L0 ? B(L0.bar).area * 1000 / L0.spacing : meshAs(dir, 0), Math.max(0.26 * fctm(S.fc) / (L0 ? fyOf(L0.bar) : S.fy), 0.0013) * 1000 * dd, '>=', 'mm²', { dir }));
        }
      } else if (aci) {
        const small = (info.layers[0] ? B(info.layers[0].dirs[dir].bar).db : Math.max(...meshL.map((x) => Math.max(x.type.dL, x.type.dC)))) <= 16 + 1e-6 && (info.layers[0] ? fyOf(info.layers[0].dirs[dir].bar) : S.fy) >= 420;
        const rho = dir === 'v' ? (small ? 0.0012 : 0.0015) : (small ? 0.0020 : 0.0025);
        out.push(mk('rho:' + dir, 'rho-min', ACI + ' 11.6.1', As / (1000 * t) * 100, rho * 100, '>=', 'pct', { dir }));
      } else if (dir === 'v') out.push(mk('rho:v', 'rho-min', EC2 + ' 9.6.2 (1)', As / (1000 * t) * 100, 0.2, '>=', 'pct', { dir }));
      else { const Av = info.layers.reduce((s, L) => s + B(L.dirs.v.bar).area * 1000 / L.dirs.v.spacing, 0) + meshAs('v'); out.push(mk('rho:u', 'rho-min', EC2 + ' 9.6.3 (1)', As, Math.max(0.25 * Av, 0.001 * 1000 * t), '>=', 'mm²', { dir })); }
    }
    if (wall && aci && t > 250 && el.faces === 1) out.push({ id: 'layers', code: 'layers', clause: ACI + ' 11.7.2.3', status: 'fail', severity: 'warning', vars: { t } });
    if (info.edge) out.push(note('edge', 'edge', info.edge.lap.clause, { bar: info.edge.bar, leg: r1(info.edge.leg) }));
  }
  return out;
}

/** What laps a column's bars at its base: the starters of a footing of the model under it, or the column below spliced up. */
export function startersBelow(el, ctx) {
  for (const f of ctx.footings || []) {
    if (!f.starters?.on || Math.abs(f.top - el.z0) > 1) continue;
    const r = (f.rotation || 0) * Math.PI / 180, dx = el.x - f.x, dy = el.y - f.y;
    const lx = Math.cos(r) * dx + Math.sin(r) * dy, ly = -Math.sin(r) * dx + Math.cos(r) * dy;
    if (Math.abs(lx) <= f.L / 2 && Math.abs(ly) <= f.B / 2) return { from: 'footing', id: f.id, bar: f.starters.bar, provided: f.starters.projection };
  }
  for (const c of ctx.elements || []) {
    if (c.kind !== 'column' || c === el || c.top !== 'splice' || Math.abs(c.z1 - el.z0) > 1 || Math.hypot(c.x - el.x, c.y - el.y) > Math.min(el.w, el.d) / 2) continue;
    const lapUse = c.lap > 0 ? c.lap : roundUp(lapLen(ctx.bars.get(c.long.bar), { ...codeOpts(ctx.settings, { cover: c.cover, clear: 50, confined: true, compression: ctx.settings.colLap === 'compression' }), lapPct: 100 }).value);
    return { from: 'column', id: c.id, bar: c.long.bar, provided: lapUse };
  }
  return null;
}
