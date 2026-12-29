/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-list.js — what a quality check needs to know about the welds, the weld list, and spot welds read from a CSV file. No DOM. Millimeters.
 *
 * Welds are worked out from the model (build.js) and never stored, so what a person says about them is kept by stable ids:
 *   state.weldQc = { cls: 'EXC2',                      the project's execution class (absent or '' = not said)
 *                    conn: { <connection id>: { cls?, treatment? } },
 *                    asm:  { <main part id>: { cls?, treatment? } },   an assembly, by its main part (its mark moves with edits)
 *                    treatments: [text] }               the project's own list (absent = the usual ones)
 * Each value is looked up on its own: the connection's, else the assembly's, else the project's (class) or nothing (treatment).
 *
 * Spot welds cannot be derived, so they are stored: state.spotWelds = [{ id 'q<n>', p: [x, y, z] on a plate's face, on: <plate part id>, d?, name? }].
 * Like loose bolts they stay where they are when the model around them moves.
 *
 * EXC1 to EXC4 are only the labels the person picks between; nothing here reads or applies an execution standard.
 */
import { toWorld, toLocal, sub, len } from './geom.js';
import { rolledPoint } from './curve.js';
import { centroid, tessellate, inPolygon } from './plate.js';
import { formed } from './bend.js';   // a plate bent on a press brake
import { cell } from './csv.js';
import { edgeWeldPath } from './edge-weld.js';   // FX.1358
import { t } from './i18n.js';

export const CLASSES = ['EXC1', 'EXC2', 'EXC3', 'EXC4'];
export const MAX_SPOTS = 20000;
export const MAX_TREATMENTS = 40;
export const SPOT_TOL = 5;
export const COLUMNS = ['mark', 'parts', 'kind', 'size', 'length', 'class', 'treatment', 'x', 'y', 'z', 'name'];

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const ID_RE = /^[a-z]\d+(\.[A-Za-z0-9_-]+)*$/;

export const defaultTreatments = () => [t('weld.treat.as-welded'), t('weld.treat.flush'), t('weld.treat.dressed'), t('weld.treat.peened')];
export const treatmentsOf = (state) => state.weldQc?.treatments || defaultTreatments();
export function cleanTreatments(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) { const v = text(x, 40); if (v && !out.includes(v) && out.length < MAX_TREATMENTS) out.push(v); }
  return out;
}

function cleanOverrides(o) {
  const out = {};
  for (const [id, v] of Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).slice(0, 40000)) {
    if (!ID_RE.test(id) || !v || typeof v !== 'object') continue;
    const x = {};
    if (CLASSES.includes(v.cls)) x.cls = v.cls;
    const tr = text(v.treatment, 40);
    if (tr) x.treatment = tr;
    if (x.cls || x.treatment) out[id] = x;
  }
  return out;
}
/** The stored record from an untrusted value; null when it says nothing. */
export function cleanWeldQc(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  if (CLASSES.includes(raw.cls)) out.cls = raw.cls;
  for (const k of ['conn', 'asm']) { const o = cleanOverrides(raw[k]); if (Object.keys(o).length) out[k] = o; }
  if (Array.isArray(raw.treatments)) out.treatments = cleanTreatments(raw.treatments);
  return Object.keys(out).length ? out : null;
}
/** One stored spot weld from an untrusted value (without its id); null when it is not one. */
export function cleanSpot(w) {
  if (!w || typeof w !== 'object' || !Array.isArray(w.p) || w.p.length !== 3) return null;
  const p = w.p.map(Number);
  if (p.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e7)) return null;
  const out = { p, on: ID_RE.test(String(w.on)) ? String(w.on) : '' };
  const d = Number(w.d);
  if (d > 0 && d <= 100) out.d = d;
  const name = text(w.name, 40);
  if (name) out.name = name;
  return out;
}

/** The class and treatment of a weld: ref = { conn: connection id or null, asm: main part id }. */
export function effective(state, ref) {
  const q = state.weldQc || {};
  const c = (ref.conn && q.conn?.[ref.conn]) || {}, a = (ref.asm && q.asm?.[ref.asm]) || {};
  return { cls: c.cls || a.cls || q.cls || '', treatment: c.treatment || a.treatment || '' };
}

/** The middle of a part: of a shaped plate its centroid, else halfway along it at the middle of its section. */
export function partMiddle(p) {
  if (p.outline) { const c = centroid(p.outline); return toWorld(p.frame, c[0], c[1], 0, p.voff); }
  if (p.curve) return rolledPoint(p, p.length / 2, 0, 0);
  if (p.bends) { const [v, x] = formed(p.bends, 0, p.length / 2); return toWorld(p.frame, x, 0, v, p.voff); }
  return toWorld(p.frame, p.length / 2, 0, 0, p.voff);
}

/**
 * MW.705: what class and treatment apply to when several things are picked. refs = [{ kind, id }]. A connection with welds is its own
 * target; a member or stair stands for the welded assemblies of its parts. Everything else (no welds) is skipped. A target named twice
 * is taken once. own = what is chosen there now ('' = nothing), above = what applies then.
 */
export function manyTargets(state, built, marks, refs) {
  const conns = new Set(), mains = new Set();
  for (const w of built.welds) { if (w.conn) conns.add(w.conn); mains.add(marks.asmOf.get(w.between[1])); }
  const targets = new Map(), skipped = [];
  const add = (scope, id, above) => {
    const own = state.weldQc?.[scope]?.[id] || {};
    targets.set(scope + ':' + id, { scope, id, own: { cls: own.cls || '', treatment: own.treatment || '' }, above });
  };
  const stairParts = new Map();
  for (const p of built.parts) if (p.stair) { if (!stairParts.has(p.stair)) stairParts.set(p.stair, []); stairParts.get(p.stair).push(p.id); }
  for (const r of refs) {
    if (r.kind === 'conn' && conns.has(r.id)) {
      const main = built.welds.find((w) => w.conn === r.id).between[1];
      add('conn', r.id, effective(state, { conn: null, asm: marks.asmOf.get(main) }));
      continue;
    }
    const parts = r.kind === 'member' ? [r.id] : r.kind === 'stair' ? stairParts.get(r.id) || [] : [];
    const found = parts.map((id) => marks.asmOf.get(id)).filter((id) => id && mains.has(id));
    if (!found.length) skipped.push(r);
    for (const id of found) add('asm', id, effective(state, {}));
  }
  return { targets: [...targets.values()], skipped };
}

/**
 * The weld list: one row per weld the model holds, then one per spot weld, each group in assembly mark order.
 * A derived weld's x, y, z is the middle of the welded part (the second of the two it joins).
 */
export function weldRows(state, built, marks) {
  const asmOf = (id) => marks.asmOf.get(id) || '';
  const markOf = (id) => marks.asmMark.get(asmOf(id)) || '';
  const byMark = (a, b) => a.mark.localeCompare(b.mark, 'en', { numeric: true }) || a.parts.localeCompare(b.parts, 'en', { numeric: true });
  const welds = [];
  for (const w of built.welds) {
    const on = built.byId.get(w.between[1]);
    if (!on) continue;
    const q = effective(state, { conn: w.conn || null, asm: asmOf(on.id) });
    const [x, y, z] = partMiddle(on);
    welds.push({ mark: markOf(on.id), parts: w.between.map((id) => marks.partMark.get(id) || '').filter(Boolean).join(' + '), kind: w.kind, size: w.size || !(w.open || w.pending) ? w.size : '', length: w.length, class: q.cls, treatment: q.treatment, x, y, z, name: '' });
  }
  for (const w of state.edgeWelds || []) {   // FX.1358: fillet welds along plate edges
    const on = built.byId.get(w.on), path = edgeWeldPath(on, w);
    if (!path) continue;
    const q = effective(state, { conn: on.conn || null, asm: asmOf(on.id) });
    const [x, y, z] = path.mid;
    welds.push({ mark: markOf(on.id), parts: marks.partMark.get(on.id) || '', kind: 'fillet', size: w.size, length: path.length, class: q.cls, treatment: q.treatment, x, y, z, name: '' });
  }
  const spots = [];
  for (const s of state.spotWelds || []) {
    const on = built.byId.get(s.on);   // gone when the plate was deleted: the point stays, without a mark
    const q = effective(state, { conn: on?.conn || null, asm: on ? asmOf(on.id) : '' });
    spots.push({ mark: on ? markOf(on.id) : '', parts: on ? marks.partMark.get(on.id) || '' : '', kind: 'spot', size: s.d ?? '', length: '', class: q.cls, treatment: q.treatment, x: s.p[0], y: s.p[1], z: s.p[2], name: s.name || '' });
  }
  return [...welds.sort(byMark), ...spots.sort(byMark)];
}

/** Numbers to a thousandth of a millimeter, as written in the files and the table. */
export const fmt = (v) => (typeof v === 'number' ? String(Number(v.toFixed(3))) : String(v ?? ''));
export const kindText = (k) => (k === 'spot' ? t('weld.kind.spot') : k === 'fillet' ? t('weld.kind.fillet') : k === 'cjp' || k === 'pjp' ? t('weld.kind.' + k) : k);
/** The weld list as CSV: a header line, then one line per weld. */
export function weldCsv(rows) {
  const head = COLUMNS.map((c) => t('weld.col.' + c));
  const body = rows.map((r) => COLUMNS.map((c) => (c === 'kind' ? kindText(r.kind) : fmt(r[c]))));
  return [head, ...body].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
/** The weld list as JSON: fixed English keys, numbers as numbers, kind as its code. */
export function weldJson(rows, model) {
  const n = (v) => (typeof v === 'number' ? Number(v.toFixed(3)) : v === '' ? null : v);
  return JSON.stringify({ format: 'detailcraft-weld-list', model, units: 'mm', welds: rows.map((r) => Object.fromEntries(COLUMNS.map((c) => [c, ['size', 'length', 'x', 'y', 'z'].includes(c) ? n(r[c]) : r[c]]))) }, null, 1) + '\n';
}

// ---- spot welds from CSV ----
function splitLine(line, delim) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"' && !cur.trim()) { q = true; cur = ''; }
    else if (ch === delim) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}
const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
const HEAD = { x: ['x'], y: ['y'], z: ['z'], d: ['diameter', 'd', 'dia'], name: ['name', 'label', 'id'] };

/**
 * x, y, z [, diameter] [, name] per line, in millimeters. Commas, semicolons or tabs between the cells (with semicolons or
 * tabs a decimal comma is read too). A header line naming x, y and z is optional and sets the order of the columns.
 * → { points: [{ line, p, d?, name? }], refused: [{ line, text, why: 'number'|'diameter'|'max' }] }
 */
export function parseSpotCsv(src) {
  const lines = String(src ?? '').replace(/^﻿/, '').split(/\r\n|\r|\n/);
  const first = lines.find((l) => l.trim()) || '';
  const delim = first.includes(';') ? ';' : first.includes('\t') ? '\t' : ',';
  const num = (s) => { const v = delim === ',' ? s : s.replace(',', '.'); return NUM_RE.test(v) ? Number(v) : NaN; };
  const points = [], refused = [];
  let cols = null, started = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    const c = splitLine(raw, delim);
    if (!started) {
      started = true;
      const names = c.map((s) => s.toLowerCase().replace(/\s*[([].*$/, ''));
      const at = Object.fromEntries(Object.entries(HEAD).map(([k, v]) => [k, names.findIndex((n) => v.includes(n))]));
      if (at.x >= 0 && at.y >= 0 && at.z >= 0) { cols = at; continue; }
    }
    const no = (why) => refused.push({ line: i + 1, text: raw.trim().slice(0, 80), why });
    if (points.length >= MAX_SPOTS) { no('max'); break; }
    let dia, name;
    if (cols) { dia = cols.d >= 0 ? c[cols.d] : ''; name = cols.name >= 0 ? c[cols.name] : ''; }
    else if (c.length === 4 && c[3] && Number.isNaN(num(c[3]))) { dia = ''; name = c[3]; }
    else { dia = c[3]; name = c[4]; }
    const p = (cols ? [c[cols.x], c[cols.y], c[cols.z]] : [c[0], c[1], c[2]]).map((s) => num(s ?? ''));
    if (p.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e7)) { no('number'); continue; }
    const out = { line: i + 1, p };
    if (dia) { const d = num(dia); if (!(d > 0 && d <= 100)) { no('diameter'); continue; } out.d = d; }
    const nm = text(name, 40);
    if (nm) out.name = nm;
    points.push(out);
  }
  return { points, refused };
}

/** What snapping needs of one plate, worked out once. A plate is x along, u across, v through its thickness. */
function plateShape(part) {
  const th = part.profile.depth, w = part.profile.width;
  let polys = null, x0 = 0, x1 = part.length, u0 = -w / 2, u1 = w / 2;
  if (part.outline) {
    polys = [part.outline.pts, ...(part.outline.inner || [])].map((l) => tessellate(l, 2));
    const xs = polys[0].map((q) => q[0]), ys = polys[0].map((q) => q[1]);
    x0 = Math.min(...xs); x1 = Math.max(...xs); u0 = Math.min(...ys); u1 = Math.max(...ys);
  }
  return { part, th, polys, box: [x0, x1, u0, u1], mid: toWorld(part.frame, (x0 + x1) / 2, (u0 + u1) / 2, 0, part.voff), r: Math.hypot(x1 - x0, u1 - u0, th) / 2 };
}
/** The nearest point of the polygon edges to (x, u). */
function onEdges(polys, x, u) {
  let best = null, bd = Infinity;
  for (const poly of polys) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const k = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (u - a[1]) * dy) / l2)) : 0;
    const q = [a[0] + k * dx, a[1] + k * dy], d = Math.hypot(x - q[0], u - q[1]);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}
/** How far p is from the plate (0 inside it) and the point of its nearer face it snaps to. */
function onPlate(s, p) {
  const l = toLocal(s.part.frame, p, s.part.voff);
  let x = l.x, u = l.u;
  if (s.polys) {
    const inside = inPolygon([x, u], s.polys[0]) && !s.polys.slice(1).some((h) => inPolygon([x, u], h));
    if (!inside) [x, u] = onEdges(s.polys, x, u);
  } else { x = Math.max(s.box[0], Math.min(s.box[1], x)); u = Math.max(s.box[2], Math.min(s.box[3], u)); }
  const at = toWorld(s.part.frame, x, u, l.v >= 0 ? s.th / 2 : -s.th / 2, s.part.voff);
  return { dist: Math.hypot(l.x - x, l.u - u, Math.max(0, Math.abs(l.v) - s.th / 2)), move: len(sub(at, p)), p: at, on: s.part.id };
}
export const plateShapes = (parts) => parts.filter((p) => p.type === 'plate').map(plateShape);
/** The nearest plate within tol of p: { p (on its face), on (part id), dist, move }, or null. */
export function snapPoint(shapes, p, tol = SPOT_TOL) {
  let best = null;
  for (const s of shapes) {
    if (len(sub(s.mid, p)) > s.r + tol) continue;
    const hit = onPlate(s, p);
    if (hit.dist <= tol + 1e-9 && (!best || hit.dist < best.dist - 1e-9 || (hit.dist < best.dist + 1e-9 && hit.move < best.move))) best = hit;
  }
  return best;
}
/**
 * A CSV file against the model: → { add: [{ p, on, d?, name? }], refused: [{ line, text, why }] }. A point further than tol
 * from every plate is refused ('off'), and so is one that lands where a spot weld already is ('dup', within 0.5 mm).
 */
export function planSpots(parts, existing, src, tol = SPOT_TOL) {
  const { points, refused } = parseSpotCsv(src);
  const shapes = plateShapes(parts);
  const taken = new Map();   // 1 mm cells, so a long file does not compare every point with every other
  const key = (p, d = [0, 0, 0]) => p.map((v, i) => Math.floor(v) + d[i]).join(',');
  const has = (p) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if ((taken.get(key(p, [a, b, c])) || []).some((q) => len(sub(p, q)) <= 0.5)) return true; return false; };
  const take = (p) => { const k = key(p); if (!taken.has(k)) taken.set(k, []); taken.get(k).push(p); };
  for (const w of existing || []) take(w.p);
  const add = [];
  let total = (existing || []).length;
  for (const q of points) {
    const no = (why) => refused.push({ line: q.line, text: (q.name ? q.name + ': ' : '') + q.p.map(fmt).join(', '), why });
    const hit = snapPoint(shapes, q.p, tol);
    if (!hit) { no('off'); continue; }
    if (has(hit.p)) { no('dup'); continue; }
    if (total >= MAX_SPOTS) { no('max'); continue; }
    take(hit.p); total++;
    add.push({ p: hit.p, on: hit.on, ...(q.d ? { d: q.d } : {}), ...(q.name ? { name: q.name } : {}) });
  }
  refused.sort((a, b) => a.line - b.line);
  return { add, refused };
}
