/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prep.js — FX.1153 weld edge preparation on a plate edge and FX.1154 a hole with a cone (countersink) for welding an inserted rod.
 * The data, its checks and its numbers. No DOM. Millimeters, degrees.
 *
 * Stored in the model (all optional; an older build drops both keys, same file version):
 *   member.preps = [{ id 'g<n>', edge, type, angle, land, gap, side }]   on a PLATE member (free plate, shaped plate, a plate of a built-up beam)
 *       edge   index into the plate's outline (outlineOf: pts[edge] to pts[edge + 1]); a rectangular plate's four edges are the corners of
 *              (0,-w/2) (L,-w/2) (L,w/2) (0,w/2) in that order: 0 = the -u long edge, 1 = the far end, 2 = the +u long edge, 3 = the start end
 *       type   'v' single V · 'double-v' · 'bevel' single bevel · 'double-bevel'. On ONE plate's edge a single V and a single bevel are cut
 *              the same way (one sloping face); the word tells the shop whether the other plate is cut too (V) or square (bevel).
 *       angle  the bevel angle of THIS plate's edge, from the plate face's normal (a 30 degree bevel on each plate makes a 60 degree V)
 *       land   the root face: the square part of the edge (mm). 0 = a knife edge. For a double type it sits in the middle.
 *       gap    the root gap to the other plate (mm); a note for the weld, it does not change the plate
 *       side   'near' | 'far': which face is cut away (single types). near = the face the shop drawing and the NC file look at (v, the front).
 *   hole.cone = { D, angle, side }   on a hole of any member: the large diameter of the countersink, its included angle, and the side it opens
 *       to (near | far, as above). Its depth is not stored: (D - d) / 2 / tan(angle / 2), shown wherever the hole is listed.
 *
 * Weights stay as they are: DetailCraft counts a part's weight gross (holes, copes and now bevels are not taken off).
 */
import { t } from './i18n.js';
import { ftin, tenthText, unitText } from './sheet-units.js';   // detailcraft#46
import { outlineOf } from './plate.js';
import { cell } from './csv.js';
import { faceThickness } from './profiles.js';

export const PREP_TYPES = ['v', 'double-v', 'bevel', 'double-bevel'];
export const SIDES = ['near', 'far'];
export const MAX_PREPS = 400;
export const ANGLE_RANGE = [5, 75], CONE_RANGE = [10, 170], GAP_MAX = 40, CONE_D_MAX = 500;
export const PREP_DEFAULT = { type: 'v', angle: 30, land: 2, gap: 2, side: 'near' };
export const CONE_DEFAULT = { angle: 90, side: 'near' };
export const isDouble = (type) => type === 'double-v' || type === 'double-bevel';
const r3 = (v) => Math.round(v * 1000) / 1000;
const rad = (d) => d * Math.PI / 180;

/** One stored edge preparation from an untrusted value (without its id); null when it is not one. */
export function cleanPrep(g) {
  if (!g || typeof g !== 'object') return null;
  const edge = Number(g.edge), angle = Number(g.angle), land = Number(g.land ?? 0), gap = Number(g.gap ?? 0);
  if (!Number.isInteger(edge) || edge < 0 || edge >= 2000 || !PREP_TYPES.includes(g.type)) return null;
  if (!(angle >= ANGLE_RANGE[0] && angle <= ANGLE_RANGE[1]) || !(land >= 0 && land <= 1000) || !(gap >= 0 && gap <= GAP_MAX)) return null;
  return { edge, type: g.type, angle: r3(angle), land: r3(land), gap: r3(gap), side: g.side === 'far' ? 'far' : 'near' };
}
/** One stored cone from an untrusted value; null when it is not one (or the value is absent). */
export function cleanCone(c) {
  if (!c || typeof c !== 'object') return null;
  const D = Number(c.D), angle = Number(c.angle ?? CONE_DEFAULT.angle);
  if (!(D > 0 && D <= CONE_D_MAX) || !(angle >= CONE_RANGE[0] && angle <= CONE_RANGE[1])) return null;
  return { D: r3(D), angle: r3(angle), side: c.side === 'far' ? 'far' : 'near' };
}

/** The depth of a cone for a hole of diameter d. */
export const coneDepth = (d, cone) => (cone.D > d ? r3((cone.D - d) / 2 / Math.tan(rad(cone.angle / 2))) : 0);
/** The thickness a cone is cut into: the wall the hole goes through (one wall of a tube). */
export const coneWall = (profile, face) => (profile.kind === 'RHS' ? profile.t : faceThickness(profile, face));
/** Why a cone cannot be made on this hole: a message key (prep.err.*) or null. */
export function coneProblem(d, cone, wall) {
  if (!(cone.D > d)) return 'prep.err.cone-wide';
  if (!(coneDepth(d, cone) < wall - 0.01)) return 'prep.err.cone-deep';
  return null;
}
/** Why an edge preparation does not fit a plate of this thickness with this many edges: a message key or null. */
export function prepProblem(g, tk, edges) {
  if (g.edge >= edges) return 'prep.err.edge-gone';
  if (!(g.land < tk - 0.01)) return 'prep.err.land';
  return null;
}

/** The numbers of a preparation on a plate of thickness tk: bevel depth of each cut face, how far it runs in, the land. */
export function prepGeo(g, tk) {
  const two = isDouble(g.type), land = Math.min(Math.max(g.land, 0), tk);
  const depth = two ? (tk - land) / 2 : tk - land;
  return { two, land: r3(land), depth: r3(depth), run: r3(depth * Math.tan(rad(g.angle))), y: r3(tk - depth) };
}

/** The edges of a plate part: [{ i, a, b, len }] along its outer contour (a, b are [x, y] from the plate's own origin, y from its middle). */
export function edgesOf(part) {
  const pts = outlineOf(part).pts;
  return pts.map((a, i) => { const b = pts[(i + 1) % pts.length]; return { i, a, b, len: r3(Math.hypot(b[0] - a[0], b[1] - a[1])) }; });
}
/** The preparations of a part that still name an edge, sorted by edge, each with its edge and mark number: [{ ...g, n, edge info }]. */
export function partPreps(part) {
  if (!part || part.profile?.kind !== 'PL' || !part.preps?.length) return [];
  const edges = edgesOf(part), tk = part.profile.t;
  return [...part.preps].filter((g) => g.edge < edges.length).sort((x, y) => x.edge - y.edge).map((g, k) => {
    const e = edges[g.edge];
    return { ...g, n: k + 1, a: e.a, b: e.b, len: e.len, tk, geo: prepGeo(g, tk) };
  });
}
export const prepMark = (partMark, n) => (partMark || '') + '-G' + n;
export const coneMark = (partMark, n) => (partMark || '') + '-C' + n;
/** Holes of a part that carry a cone: [{ ...hole, n, depth }]. */
export function partCones(part) {
  return (part?.holes || []).filter((h) => h.cone).map((h, k) => ({ ...h, n: k + 1, depth: coneDepth(h.d, h.cone) }));
}

const f = (v) => String(r3(v));
const fl = (v) => (ftin() ? tenthText(v) : f(v));   // a length: the drawings' units
export const sideText = (s) => t('prep.side.' + (s === 'far' ? 'far' : 'near'));
export const typeText = (ty) => t('prep.type.' + ty);
/** One preparation in words, as the panel, the drawing notes and the lists say it. */
export const prepText = (g) => unitText(t(isDouble(g.type) ? 'prep.text.double' : 'prep.text', { type: typeText(g.type), angle: f(g.angle), land: fl(g.land), gap: fl(g.gap), side: sideText(g.side) }));
export const coneText = (d, c) => unitText(t('cone.text', { d: fl(d), D: fl(c.D), angle: f(c.angle), depth: fl(coneDepth(d, c)), side: sideText(c.side) }));

/**
 * The same edge preparations on the same edges after a plate is mirrored across its middle line (y becomes -y). A plate with an outline has its
 * points walked the other way, the first point staying first (plate.js reverseLoop): edge i becomes n - 1 - i. A rectangle keeps its four edges in
 * place, only the two long ones trade: edge i becomes n - 2 - i. n = the number of edges.
 */
export function mirrorPreps(list, n, hasOutline) {
  const k = hasOutline ? 1 : 2;
  return (list || []).map((g) => ({ ...g, edge: (((n - k - g.edge) % n) + n) % n }));
}

// ---- the list: one line per edge preparation and one per cone hole ----
export const COLUMNS = ['mark', 'assembly', 'item', 'number', 'type', 'angle', 'land', 'gap', 'depth', 'side', 'length', 'hole', 'cone', 'x', 'y'];
const NUMERIC = new Set(['angle', 'land', 'gap', 'depth', 'length', 'hole', 'cone', 'x', 'y', 'number']);
/** The prep list of a model: edge preparations then cone holes, in part mark order. Coordinates are from the plate's lower left corner (as in its NC and DXF). */
export function prepRows(built, marks) {
  const rows = [];
  for (const row of marks.parts) {
    const part = built.byId.get(row.ids[0]);
    if (!part) continue;
    const mark = row.mark, assembly = marks.asmMark.get(marks.asmOf.get(part.id)) || '';
    const half = part.profile.kind === 'PL' ? part.profile.b / 2 : 0;
    for (const g of partPreps(part)) {
      rows.push({ mark: prepMark(mark, g.n), assembly, item: 'edge', number: g.edge + 1, type: g.type, angle: g.angle, land: g.land, gap: g.gap, depth: g.geo.depth, side: isDouble(g.type) ? 'both' : g.side, length: g.len, hole: '', cone: '',
        x: r3((g.a[0] + g.b[0]) / 2), y: r3((g.a[1] + g.b[1]) / 2 + half) });
    }
    for (const h of partCones(part)) {
      rows.push({ mark, assembly, item: 'hole', number: h.n, type: 'cone', angle: h.cone.angle, land: '', gap: '', depth: h.depth, side: h.cone.side, length: '', hole: h.d, cone: h.cone.D, x: r3(h.x), y: r3(h.y + half) });
    }
  }
  return rows;
}
const show = (r, c) => {
  if (c === 'item') return t('prep.item.' + r.item);
  if (c === 'type') return r.type === 'cone' ? t('prep.type.cone') : typeText(r.type);
  if (c === 'side') return r.side === 'both' ? t('prep.side.both') : sideText(r.side);
  return typeof r[c] === 'number' ? f(r[c]) : String(r[c] ?? '');
};
export const cellText = show;
export function prepCsv(rows) {
  const head = COLUMNS.map((c) => t('prep.col.' + c));
  return [head, ...rows.map((r) => COLUMNS.map((c) => show(r, c)))].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
/** JSON with fixed English keys; item is edge | hole, type the code, side near | far | both, numbers as numbers. */
export function prepJson(rows, model) {
  return JSON.stringify({ format: 'detailcraft-preparation-list', model, units: 'mm', degrees: 'angles', items: rows.map((r) => Object.fromEntries(COLUMNS.map((c) => [c, NUMERIC.has(c) ? (r[c] === '' ? null : r[c]) : r[c]]))) }, null, 1) + '\n';
}

// ---- DSTV NC ----
/**
 * Welding preparation values of the AK rows (standard p. 14: after the point's radius the flame cutting angle Phi to the vertical and the distance Y,
 * a second couple for the other side). From the standard's sketch: +Phi cuts the face the contour is seen from (near), -Phi the other; Y is the
 * vertical size left on the side that is not cut (the root face for one side; for both sides each side's Y is the plate thickness less its own bevel depth).
 * The values go on the first point of the edge, in contour order. → Map(point index → [phi, y, phi2?, y2?]). Written from the standard's text and sketch:
 * no machine has read them.
 */
export function ncPrepValues(part) {
  const out = new Map();
  for (const g of partPreps(part)) {
    const y = g.geo.y;
    if (g.geo.two) out.set(g.edge, [g.angle, y, -g.angle, y]);
    else out.set(g.edge, [g.side === 'far' ? -g.angle : g.angle, y]);
  }
  return out;
}
/** The free text lines (the ST block has four, 50 characters each, ASCII): what DSTV cannot hold as numbers (cones), and a plain statement of each preparation. */
export function ncNoteLines(part, mark) {
  const lines = [];
  const asc = (s) => s.replace(/°/g, 'deg').replace(/Ø/g, 'D');
  for (const g of partPreps(part)) lines.push(asc(['PREP', prepMark(mark, g.n), 'E' + (g.edge + 1), g.type, g.angle + 'deg', 'RF' + f(g.land), 'GAP' + f(g.gap), isDouble(g.type) ? 'BOTH' : g.side.toUpperCase()].join(' ')));
  const cones = partCones(part);
  if (cones.length) lines.push(asc('CSK (BO plain): ' + cones.slice(0, 3).map((h) => 'D' + f(h.d) + '/' + f(h.cone.D) + 'x' + f(h.cone.angle) + (h.cone.side === 'far' ? 'F' : 'N') + ' @' + f(h.x) + ',' + f(h.y)).join('; ') + (cones.length > 3 ? ' +' + (cones.length - 3) : '')));
  return lines.slice(0, 4).map((s) => s.slice(0, 50));
}

// ---- DXF ----
/** Text notes for a plate's cutting DXF (layer PREP): [{ x, y, text }] at the edge middles and the cone holes, y from the plate's lower edge. */
export function dxfNotes(part, mark) {
  const half = part.profile.b / 2, out = [];
  for (const g of partPreps(part)) out.push({ x: (g.a[0] + g.b[0]) / 2, y: (g.a[1] + g.b[1]) / 2 + half, text: prepMark(mark, g.n) + ' ' + prepText(g).replace(/°/g, ' deg') });
  for (const h of partCones(part)) out.push({ x: h.x, y: h.y + half, text: 'CSK ' + coneText(h.d, h.cone).replace(/[°]/g, ' deg').replace(/Ø/g, 'D') });
  return out;
}
