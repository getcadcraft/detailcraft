/* SPDX-License-Identifier: Apache-2.0 */
/**
 * connections.js — the two connections DetailCraft builds, as generators. No DOM. Millimeters.
 * A connection stores only its type, the parts it joins and its parameters; its plate, holes, bolts,
 * welds and the cut-back of the parts it joins are made again from those whenever the model is built
 * (build.js), so moving or resizing a member carries its connections along.
 *
 *   endplate  — beam to column flange or web (0.4 D6), bolted end plate (flush, or extended with extTop/extBottom)
 *   sheartab  — beam to column flange or web, square, skewed in plan or sloped (0.4 D5, D7): a plate shop-welded to the
 *               column, the beam web bolted to it with one vertical row; the beam is cut back clear of the column by
 *               `gap` at its nearest corner, so a skewed or sloped beam is cut further back (the shop cuts its end to suit)
 *   clipangle — beam to column flange or web, square and level: one or two angles on the beam web, bolted or welded to it in the
 *               shop, bolted on site to the column through their other legs, or welded to it there (colWeld 1). They ship with the beam
 * A shear tab or clip angles can also hold a beam at another beam's web (a girder): `column` then names the girder. Where the beam's
 * flanges would run into the girder's, the beam is coped, or (shear tab) it stops clear of the flange and the plate reaches out to it.
 *   purlin    — a tube or channel running over a beam, bolted to a plate that stands on the beam's top (purlin.js)
 *   moment    — beam to column flange or web, square in plan, level or sloped: the beam's two flanges bolted to flange plates that are
 *               shop-welded to the column (fillets, or a complete or partial joint penetration groove), its web to a shear tab
 *   baseplate — column base plate with anchor rods
 *   gusset    — a brace end at a column or beam (0.4 D22): a gusset plate shop-welded to that support, in the plane of
 *               the brace and the support's axis; an angle (through the leg lying in that plane) or a flat bar is bolted to
 *               it with one line of bolts, a tube is slotted over it and welded (knife plate). The brace is cut back clear
 *               of every member at the joint and of a base plate there. Stored as { brace, end, support }.
 *               With `tube` 1 the tube has a plate slotted into its end in the shop, and that plate is bolted to the gusset on
 *               site; the gusset can then be a plate that is already in the model (`support` names it), which is only drilled.
 *   splice    — two I-shapes of one profile end to end (beam or column, 0.4 D21): bolted flange cover plates outside both
 *               flanges and web cover plates on both sides of the web; each piece is cut back so the ends are jointGap apart. Stored as
 *               { a, aEnd (a's end at the joint), b }; the plates ship bolted to a (its assembly), not welded.
 *   mitre     — two I-shapes meeting at an angle (0.7.1 71.20, DC-AUTO-CONNECTIONS): both ends cut on the plane that halves the
 *               angle (a plane cut, `planes` below, not a setback), and optionally an end plate welded to each end, the two plates
 *               bolted together, and a pair of web stiffeners in each member. Stored as { a, aEnd, b, bEnd }; each plate and its
 *               stiffeners belong to their own member's assembly; the bolts are site bolts of the connection.
 *
 * The defaults are starting values to edit, not design values: DetailCraft does not design
 * connections (no strength checks). Spacing and edge checks are warnings: EN 1993-1-8:2005 Table 3.3 minimums
 * (e1, e2 ≥ 1.2·d0; p1 ≥ 2.2·d0; p2 ≥ 2.4·d0, d0 = hole diameter), or, where AISC applies, ANSI/AISC 360-22 (bolt-limits.js).
 */
import { frame, add, sub, mul, dot, norm, len, cross } from './geom.js';
import { getProfile, plateName, PL_MAX_T, PL_MAX_W } from './profiles.js';
import { inPolygon, outlineOf, reverseLoop, tessellate } from './plate.js';
import { ANGLE_RANGE, GAP_MAX } from './prep.js';
import { t } from './i18n.js';
import { enMin, enEdge } from './bolt-limits.js';   // under AISC the finished parts are checked there instead (build.js)
import { slotCheck } from './slot.js';

export const ENDPLATE_DEFAULTS = Object.freeze({
  tp: 20, width: 180, extTop: 0, extBottom: 0,
  boltD: 20, hole: 22, grade: 'A325', rows: 4, pitch: 75, gauge: 100, allowance: 30,
  weld: 8, plateGrade: 'A36', mid: 0, boltL: 0,   // mid: the space between the upper and the lower half of the rows (a joint bolted round both flanges), 0 = all rows evenly; boltL: the bolts' length, 0 = from the grip
  // 0.14 MW.502: column stiffeners in line with the beam flanges (off by default; a joint to a column flange only)
  cstSides: 0, cstT: 12, cstWidth: 0, cstClip: 20, cstWeld: 6,   // sides 0 none, 1 one side of the web, 2 both; width 0 = out to the flange tip
  // a haunch under the beam at the plate (0 = none): haunchD deep at the plate, haunchL long along the beam's bottom flange, a
  // triangular web haunchTw thick and a sloped flange haunchTf × haunchBf (0 = the beam's flange width); the plate reaches down to it
  haunchD: 0, haunchL: 600, haunchTw: 10, haunchTf: 12, haunchBf: 0,
});
export const SHEARTAB_DEFAULTS = Object.freeze({
  tp: 10, width: 115, boltD: 20, hole: 22, grade: 'A325', rows: 3, pitch: 75, edge: 38, ev: 0, gap: 13, eh: 65, allowance: 30,
  weld: 6, plateGrade: 'A36', girder: 0, full: 0, lift: 0, flip: 0, boltL: 0, slot: 0, slotUp: 0,   // slotUp 1: the slots run up and down; lift: the plate's bolted part set higher (or lower, under 0) than the middle of its bolts; flip 1: on the other side of the beam's web; boltL: the bolts' length, 0 = from the grip
  // at a girder's web: girder 0 the plate reaches past the flange, 1 the beam is coped; full 1 the plate fills the girder between its flanges
});
export const CLIPANGLE_DEFAULTS = Object.freeze({
  angle: 'L4x4x3/8', sides: 2, legs: 0, boltD: 20, hole: 22, grade: 'A325', rows: 3, pitch: 75, edge: 32, ev: 0, gap: 13,   // legs: the long leg of an unequal angle on 0 the beam, 1 the column
  gWeb: 60, gCol: 65, webWeld: 0, colWeld: 0, weld: 6, allowance: 30, plateGrade: 'A36',   // colWeld: the legs on the column welded on site instead of bolted
  // seat 1: a seated connection instead (AISC unstiffened seat): a seat angle under the beam, its long leg on the column with seatRows
  // rows of two bolts seatGauge apart (the second row a pitch lower), its short leg under the bottom flange with two bolts; and a top
  // angle on the top flange for its stability, two bolts in each leg. seatG: every bolt's distance from its angle's heel
  seat: 0, seatAngle: 'L6x4x3/8', seatLen: 200, seatRows: 1, seatGauge: 140, seatG: 64, topAngle: 'L4x4x1/4', topLen: 150,
  // seatStiff 1: a stiffened seat: a plate seatStT thick fitted inside the seat angle, under the beam's web, welded to both legs (seatStWeld)
  seatStiff: 0, seatStT: 10, seatStWeld: 6,
});
export const MOMENT_DEFAULTS = Object.freeze({
  // the two flange plates: fpW their width at the bolts; fpFirst from the beam's end to the first bolts, fpEdge from the last to the plate's end;
  // fpClip their corners at a column's web, 0 = past the fillet; fpL the bolts' length, 0 = worked out.
  // fpJoint their weld: 0 fillets (fpWeld), 1 complete joint penetration, 2 partial (S(E)): fpBevel the bevel on the plate's edges (0 = left to the
  // shop), fpRoot the root opening, fpBack 1 on a steel backing bar, 0 back gouged and welded from the other side, fpDouble 1 both faces beveled,
  // fpDepth (S) how deep a partial one is cut, fpThroat (E) the effective throat the engineer gives. The welds start at 0, not decided
  fpT: 20, fpW: 150, fpD: 20, fpHole: 22, fpGrade: 'A325', fpRows: 3, fpPitch: 75, fpGauge: 90, fpFirst: 50, fpEdge: 40, fpClip: 0,
  fpJoint: 0, fpWeld: 0, fpBevel: 0, fpRoot: 0, fpBack: 0, fpDepth: 0, fpThroat: 0, fpDouble: 0, fpL: 0,
  // the plate on the web: a shear tab's settings, and
  //   lift: the plate's bolted part set higher (or lower, under 0) than the middle of its bolts; flip 1: on the other side of the beam's web
  //   out, at a column's web: 1 the beam stops clear of the column's flanges and the plate reaches out to it, 2 the same for the far corner of a sloped
  //   beam's end only; baseH how tall the plate is in between the flanges (0 = as at the bolts), baseW how far (0 = to the flange tips), neckR its inside corners
  //   plumb 1: at a sloped beam its edges and its bolts stay plumb and its top and bottom follow the slope (0: square to the beam)
  tp: 10, width: 100, boltD: 20, hole: 22, grade: 'A325', rows: 3, pitch: 75, edge: 38, ev: 0, lift: 0, gap: 13, eh: 55, flip: 0, out: 1, baseH: 0, baseW: 0, plumb: 1, neckR: 10,
  weld: 0, allowance: 30, boltL: 0, plateGrade: 'A36',
  // slotted holes, overall length, 0 = round: slotCol in the angles' legs on the column, level (across it); slotSeat in the seat's and the top
  // angle's legs on the beam, along the beam. The column's and the beam's own holes stay round
  slotCol: 0, slotUp: 0, slotSeat: 0,
});
export const PURLIN_DEFAULTS = Object.freeze({
  tp: 6, width: 100, height: 125, boltD: 12, hole: 14, grade: 'A325', rows: 2, pitch: 50, cols: 2, gauge: 50, edge: 38,   // edge: the first bolts over the beam's top
  slotPu: 0,   // the cleat's holes slotted along the purlin, overall length; 0 = round
  walls: 1, side: 0, weld: 5, allowance: 20, plateGrade: 'A36',   // walls: 1 bolts through the whole tube, 0 through the near wall only; side: 0 downhill, 1 uphill
});
export const BASEPLATE_DEFAULTS = Object.freeze({
  tp: 25, length: 450, width: 400, rodD: 20, hole: 33, grade: 'F1554 Gr 36', sx: 350, sy: 300,
  projection: 100, embed: 450, weld: 8, plateGrade: 'A36',
  // 0.4 D20 base details, all off by default (models made before keep their parts):
  grout: 0,                                   // grout gap under the plate; the rods get longer by it
  stiffeners: 0, stiffT: 12, stiffH: 150,     // 0, 2 (in line with the web) or 4 (and square to it)
  lugD: 0, lugT: 25, lugW: 150,               // shear lug below the plate; depth 0 = none
  washers: 0, washerSize: 0, washerT: 0,      // plate washers on the rods (1 = on); 0 size / thickness = DG1 Table 2.3
});
/** A splice of two sizes: their depths may differ by this much at most (mm); fillers thinner than FILLER_MIN are left out (the bolts take
 * up the difference), and a filler thicker than FILLER_THICK (6 mm, AISC 360 J5.2's 1/4 in.) is warned of. */
export const SPLICE_DEPTH_MAX = 50, FILLER_MIN = 1, FILLER_THICK = 6.35;
export const SPLICE_DEFAULTS = Object.freeze({
  jointGap: 10, boltD: 20, hole: 22, grade: 'A325', allowance: 30, plateGrade: 'A36',
  flangeT: 12, flangeRows: 3, flangePitch: 75, flangeGauge: 0, flangeEdge: 40,   // gauge 0 = bf − 2·40 (two lines)
  webT: 8, webRows: 3, webCols: 2, webPitch: 75, webPitchX: 75, webEdge: 40, webH: 0, // webH 0 = the clear web depth less 2 × 10
});
/**
 * Mitre (0.7.1 71.20). The numbers are the dialog's numbered fields: (1) mGap, (2) tp with the plates tick box, (3) the bolt rows,
 * (4) extOuter, (5) extInner, (6) stiffDist with the stiffeners tick box, (7) stiffT.
 */
export const MITRE_DEFAULTS = Object.freeze({
  mGap: 0, plates: 1, tp: 20, mWidth: 0, extOuter: 0, extInner: 0,     // mWidth 0 = as wide as the cut section (the flange)
  boltD: 20, hole: 22, grade: 'A325', rows: 4, mPitch: 0, mGauge: 0, outRow: 0, allowance: 30,   // mPitch 0 = spread between the flanges; mGauge 0 = half the plate width
  weld: 8, stiffs: 0, stiffT: 10, stiffDist: 50, plateGrade: 'A36',
});
export const GUSSET_DEFAULTS = Object.freeze({
  tp: 12, braceGap: 25, boltD: 20, hole: 22, grade: 'A325', bolts: 3, bracePitch: 75, braceEdge: 40, braceGauge: 0, allowance: 30,
  lap: 200, weld: 6, plateGrade: 'A36',     // braceGauge 0 = the middle of the leg (angles) or the center (flats); lap = tube over the gusset
});
/**
 * A tube bolted to its gusset. tube 1: not the tube but a plate in its end goes on the gusset: tubeT thick, tubeW wide (0 = worked out), slotted lap
 * deep into the tube and welded in the shop (tubeWeld); `bolts` rows along the brace at bracePitch, tubeCols across at tubeGauge, braceEdge to the
 * plate's edges, tubeEnd from the last row to the tube; tubeSide 1: on the other side of the gusset. Not in the defaults above, so a gusset that does
 * not use them is saved as before.
 */
export const GUSSET_TUBE = Object.freeze({ tube: 0, tubeT: 12, tubeW: 0, tubeCols: 2, tubeGauge: 80, tubeEnd: 50, tubeWeld: 6, tubeSide: 0 });
/**
 * AISC Design Guide 1, 2nd ed., Table 2.3 "Recommended sizes for anchor rod holes in base plates":
 * [rod diameter, hole diameter, min. washer dimension, min. washer thickness], inches.
 */
export const DG1_TABLE_2_3 = Object.freeze([
  [0.75, 1 + 5 / 16, 2, 0.25], [0.875, 1 + 9 / 16, 2.5, 5 / 16], [1, 1 + 13 / 16, 3, 0.375], [1.25, 2 + 1 / 16, 3, 0.5],
  [1.5, 2 + 5 / 16, 3.5, 0.5], [1.75, 2.75, 4, 0.625], [2, 3.25, 5, 0.75], [2.5, 3.75, 5.5, 0.875],
]);
/** The DG1 row for a rod (mm): the smallest tabulated rod at least as big (a metric rod takes the next inch size up). */
export function dg1Row(rodD) {
  const r = DG1_TABLE_2_3.find(([d]) => d * 25.4 >= rodD - 0.5);
  return r ? { rod: r[0] * 25.4, hole: r[1] * 25.4, washer: r[2] * 25.4, washerT: r[3] * 25.4, inch: r } : null;
}
/**
 * The weld of a member's flanges to its end plate or base plate: fJoint 0 the fillet all round (weld), 1 complete or 2 partial joint penetration at the
 * two flanges and the fillet on the web; the rest as a moment connection's fp settings. Written to the file only once one is set, as those below.
 */
export const FLANGE_JOINT = Object.freeze({ fJoint: 0, fBevel: 0, fRoot: 0, fBack: 0, fDepth: 0, fThroat: 0, fDouble: 0 });
/**
 * 0.13 FX.745: parameters of the EN 1993-1-8 check. They are NOT in the defaults, so a connection's saved shape is unchanged until one is set
 * (boltClass '' = the project's, 8.8 under an EN design code; force* = the person's typed forces in kN, kN, kNm, forceNc 1 = compression; no geometry).
 */
export const EN_EXTRA = Object.freeze({
  endplate: { boltClass: '', forceV: 0, forceN: 0, forceNc: 0, forceM: 0, ...FLANGE_JOINT },
  sheartab: { boltClass: '', forceV: 0, forceN: 0, forceNc: 0, forceM: 0 },
  gusset: { boltClass: '', forceV: 0, forceN: 0, forceNc: 0, forceM: 0, ...GUSSET_TUBE },   // and the settings of a bolted tube, kept the same way
  baseplate: { boltClass: '', anchorFuk: 0, concrete: '', concMargin: 0, concDepth: 0, forceV: 0, forceN: 0, forceNc: 0, forceM: 0, ...FLANGE_JOINT },
});
/** The typed forces of the EN check: kept in the connection's params (undoable, saved) but shown by the check block, not in the parameter list. */
export const CHECK_KEYS = new Set(['forceV', 'forceN', 'forceNc', 'forceM']);
export const PARAM_CHOICES = { seat: [0, 1], seatRows: [1, 2], seatStiff: [0, 1], slotUp: [0, 1], cstSides: [0, 1, 2], stiffeners: [0, 2, 4], washers: [0, 1], plates: [0, 1], outRow: [0, 1], stiffs: [0, 1], sides: [1, 2], legs: [0, 1], webWeld: [0, 1], colWeld: [0, 1], girder: [0, 1], full: [0, 1], tube: [0, 1], tubeSide: [0, 1], walls: [0, 1], side: [0, 1],
  fJoint: [0, 1, 2], fBack: [0, 1], fDouble: [0, 1], flip: [0, 1], out: [0, 1, 2], plumb: [0, 1],
  fpJoint: [0, 1, 2], fpBack: [0, 1], fpDouble: [0, 1] };
/** A gusset's settings for a bolted tube that say nothing for this brace: kind its section's, onPlate true when the gusset is a plate of the model. */
export const gussetHides = (p, k, kind, onPlate) => {
  const tube = kind === 'RHS' || kind === 'CHS', bolted = tube && p.tube === 1;
  if (k === 'tube') return !tube || (bolted && onPlate);
  if (k.startsWith('tube')) return !bolted || (onPlate && k === 'tubeSide');
  return bolted && (k === 'braceGauge' || (onPlate && ['tp', 'weld', 'braceGap'].includes(k)));
};
/** The settings that size a connection's plates (PL<thickness>x<width>), and those of them where 0 says none or worked out. */
const PLATE_T_KEYS = new Set(['tp', 'cstT', 'haunchTw', 'haunchTf', 'seatStT', 'fpT', 'stiffT', 'lugT', 'washerT', 'flangeT', 'webT', 'tubeT']);
const PLATE_W_KEYS = new Set(['width', 'length', 'lugW', 'cstWidth', 'haunchD', 'haunchBf', 'fpW', 'stiffH', 'lugD', 'washerSize', 'webH', 'mWidth', 'tubeW']);
const PLATE_ZERO_KEYS = new Set(['cstWidth', 'haunchD', 'haunchBf', 'washerT', 'lugD', 'washerSize', 'webH', 'mWidth', 'tubeW']);
/** Why `n` cannot be setting `k` of a plate, said with the field's name; null when it can, or when `k` sizes no plate. */
export function plateSizeError(k, n) {
  const max = PLATE_T_KEYS.has(k) ? PL_MAX_T : PLATE_W_KEYS.has(k) ? PL_MAX_W : 0, zero = PLATE_ZERO_KEYS.has(k);
  if (!max || (n >= 1 && n <= max) || (zero && n === 0)) return null;
  const name = (PARAM_LABELS[k] || k).replace(/ *\(mm\)$/, '');   // the message gives the unit after the range
  return t(zero ? 'model.err.plate-size-or-0' : 'model.err.plate-size', { name, lo: 1, hi: max });
}
/** Settings that count bolts. */
const COUNTED = new Set(['rows', 'fpRows', 'flangeRows', 'webRows', 'webCols', 'cols', 'bolts', 'tubeCols']);
/** The typed forces' boxes, which the EN check names (joint-check-ui.js). */
const FORCE_LABELS = { forceV: 'frame.joint.f-v', forceN: 'frame.joint.f-n', forceM: 'frame.joint.f-m' };
/**
 * Why `n` cannot be the number setting `k` of a connection of this type, said with the name of its box and the range, as the Mitre dialog says it
 * of the same settings; null when it can. A plate's size has its own range (above), and a count that is too low is left to model.js.
 */
export function settingError(type, k, n) {
  const size = plateSizeError(k, n), signed = SIGNED_KEYS.has(k) && (type === 'moment' || type === 'sheartab');
  if (size || (COUNTED.has(k) ? !(n > 10000) : n >= (signed ? -10000 : 0) && n <= 10000)) return size;
  return t(signed ? 'model.err.setting-signed' : 'mitre.dlg.bad', { name: PARAM_LABELS[k] || (FORCE_LABELS[k] ? t(FORCE_LABELS[k]) : k) });
}
/** Numbers that may be under 0. */
/** Settings that mean something only where the support is a girder. */
export const GIRDER_KEYS = new Set(['girder', 'full']);
/** Settings that count things: each a whole number, 1 or more. */
export const COUNT_KEYS = new Set(['rows', 'fpRows', 'flangeRows', 'webRows', 'webCols', 'cols', 'bolts', 'tubeCols']);
export const SIGNED_KEYS = new Set(['ev', 'lift']);
/** Settings that mean something only at a column's web. */
export const COLWEB_KEYS = new Set(['out', 'baseH', 'baseW', 'neckR', 'fpClip']);
/**
 * Settings that say nothing for the weld chosen (a fillet has no bevel, a complete joint penetration weld no size). pre: 'fp' a moment connection's
 * flange plates (fpWeld their fillets), 'f' an end plate's or a base plate's flanges (their fillets are the joint's own weld, which the web keeps).
 */
export const weldHides = (p, k, pre = 'fp') => {
  const K = (n) => pre + n, W = pre === 'fp' ? 'fpWeld' : null;
  if (![W, K('Bevel'), K('Root'), K('Back'), K('Depth'), K('Throat'), K('Double')].includes(k)) return false;
  const j = p[K('Joint')], beveled = p[K('Bevel')] > 0, dbl = beveled && p[K('Double')] === 1;
  if (j === 1) return k === W || k === K('Depth') || k === K('Throat') || (!beveled && (k === K('Root') || k === K('Back') || k === K('Double'))) || (dbl && k === K('Back'));
  if (j === 2) return k === W || k === K('Back') || (!beveled && k === K('Double'));
  return k !== W;
};
/** Which of a weld's texts on the page says it (app.conn.weld…, app.shop.weld…), and the numbers in it. */
export const weldKey = (w) => (w.kind === 'cjp' ? '.cjp' : w.kind === 'pjp' ? '.pjp' : '') + (w.pending ? (w.kind === 'pjp' ? '-pending' : '.pending') : '');
export const weldSays = (w) => ({ size: w.size, s: num(w.groove?.depth || 0), e: num(w.groove?.throat || 0), where: w.where.toLowerCase() });
// labels and help read the language file when asked (the table is looked up by key on the page)
const byKey = (keys) => Object.defineProperties({}, Object.fromEntries(Object.entries(keys).map(([k, key]) => [k, { get: () => t(key), enumerable: true }])));
const PARAM_LABEL_KEYS = {
  bolts: 'conn.param.bolts', lap: 'conn.param.lap', braceGap: 'conn.param.brace-gap', braceEdge: 'conn.param.brace-edge', bracePitch: 'conn.param.brace-pitch', braceGauge: 'conn.param.brace-gauge',
  jointGap: 'conn.param.joint-gap',
  tube: 'conn.param.tube', tubeT: 'conn.param.tube-t', tubeW: 'conn.param.tube-w', tubeCols: 'conn.param.tube-cols', tubeGauge: 'conn.param.tube-gauge', tubeEnd: 'conn.param.tube-end', tubeWeld: 'conn.param.tube-weld', tubeSide: 'conn.param.tube-side',
  mGap: 'conn.param.m-gap', mWidth: 'conn.param.width', plates: 'conn.param.plates', extOuter: 'conn.param.ext-outer', extInner: 'conn.param.ext-inner', mPitch: 'conn.param.m-pitch',
  mGauge: 'conn.param.m-gauge', outRow: 'conn.param.out-row', stiffs: 'conn.param.stiffs', stiffDist: 'conn.param.stiff-dist',
  flangeT: 'conn.param.flange-t', flangeRows: 'conn.param.flange-rows', flangePitch: 'conn.param.flange-pitch', flangeGauge: 'conn.param.flange-gauge', flangeEdge: 'conn.param.flange-edge',
  fJoint: 'conn.param.f-joint', fBevel: 'conn.param.fp-bevel', fRoot: 'conn.param.fp-root', fBack: 'conn.param.fp-back', fDepth: 'conn.param.fp-depth', fThroat: 'conn.param.fp-throat', fDouble: 'conn.param.fp-double',
  fpT: 'conn.param.fp-t', fpW: 'conn.param.fp-w', fpD: 'conn.param.fp-d', fpHole: 'conn.param.fp-hole', fpGrade: 'conn.param.fp-grade', fpRows: 'conn.param.fp-rows', fpPitch: 'conn.param.fp-pitch',
  fpGauge: 'conn.param.fp-gauge', fpFirst: 'conn.param.fp-first', fpEdge: 'conn.param.fp-edge', fpClip: 'conn.param.fp-clip', fpWeld: 'conn.param.fp-weld', fpJoint: 'conn.param.fp-joint', fpBevel: 'conn.param.fp-bevel',
  fpRoot: 'conn.param.fp-root', fpBack: 'conn.param.fp-back', fpDepth: 'conn.param.fp-depth', fpThroat: 'conn.param.fp-throat', fpDouble: 'conn.param.fp-double', fpL: 'conn.param.fp-l',
  lift: 'conn.param.lift', flip: 'conn.param.flip', out: 'conn.param.out', baseH: 'conn.param.base-h', baseW: 'conn.param.base-w', plumb: 'conn.param.plumb', neckR: 'conn.param.neck-r', boltL: 'conn.param.bolt-l',
  webT: 'conn.param.web-t', webRows: 'conn.param.web-rows', webCols: 'conn.param.web-cols', webPitch: 'conn.param.web-pitch', webPitchX: 'conn.param.web-pitch-x', webEdge: 'conn.param.web-edge', webH: 'conn.param.web-h',
};
/** An end plate's haunch settings say nothing while it has none. */
export const haunchHides = (p, k) => k.startsWith('haunch') && k !== 'haunchD' && !(p.haunchD > 0);
export const PARAM_LABELS = byKey({
  seat: 'conn.param.seat', seatAngle: 'conn.param.seat-angle', seatLen: 'conn.param.seat-len', seatRows: 'conn.param.seat-rows', seatGauge: 'conn.param.seat-gauge', seatG: 'conn.param.seat-g', topAngle: 'conn.param.top-angle', topLen: 'conn.param.top-len', seatStiff: 'conn.param.seat-stiff', seatStT: 'conn.param.seat-st-t', seatStWeld: 'conn.param.seat-st-weld',
  mid: 'conn.param.mid',
  haunchD: 'conn.param.haunch-d', haunchL: 'conn.param.haunch-l', haunchTw: 'conn.param.haunch-tw', haunchTf: 'conn.param.haunch-tf', haunchBf: 'conn.param.haunch-bf',
  ...PARAM_LABEL_KEYS,
  height: 'conn.param.height', cols: 'conn.param.cols', walls: 'conn.param.walls', side: 'conn.param.side',
  girder: 'conn.param.girder', full: 'conn.param.full',
  angle: 'conn.param.angle', sides: 'conn.param.sides', legs: 'conn.param.legs', gWeb: 'conn.param.g-web', gCol: 'conn.param.g-col', webWeld: 'conn.param.web-weld', colWeld: 'conn.param.col-weld',
  tp: 'conn.param.tp', width: 'conn.param.width', length: 'conn.param.length', extTop: 'conn.param.ext-top', extBottom: 'conn.param.ext-bottom',
  boltD: 'conn.param.bolt-d', hole: 'conn.param.hole', grade: 'conn.param.grade', rows: 'conn.param.rows', pitch: 'conn.param.pitch', gauge: 'conn.param.gauge',
  allowance: 'conn.param.allowance', weld: 'conn.param.weld', rodD: 'conn.param.rod-d', sx: 'conn.param.sx', sy: 'conn.param.sy',
  projection: 'conn.param.projection', embed: 'conn.param.embed', plateGrade: 'conn.param.plate-grade',
  cstSides: 'conn.param.cst-sides', cstT: 'conn.param.cst-t', cstWidth: 'conn.param.cst-width', cstClip: 'conn.param.cst-clip', cstWeld: 'conn.param.cst-weld',
  grout: 'conn.param.grout', stiffeners: 'conn.param.stiffeners', stiffT: 'conn.param.stiff-t', stiffH: 'conn.param.stiff-h',
  lugD: 'conn.param.lug-d', lugT: 'conn.param.lug-t', lugW: 'conn.param.lug-w', washers: 'conn.param.washers', washerSize: 'conn.param.washer-size', washerT: 'conn.param.washer-t',
  edge: 'conn.param.edge', slot: 'conn.param.slot', slotUp: 'conn.param.slot-up', slotCol: 'conn.param.slot-col', slotSeat: 'conn.param.slot-seat', slotPu: 'conn.param.slot-pu', girder: 'conn.param.girder', full: 'conn.param.full', ev: 'conn.param.ev', gap: 'conn.param.gap', eh: 'conn.param.eh',
  boltClass: 'conn.param.bolt-class', anchorFuk: 'conn.param.anchor-fuk', concrete: 'conn.param.concrete', concMargin: 'conn.param.conc-margin', concDepth: 'conn.param.conc-depth',
});
export const PARAM_HELP = byKey({
  seat: 'conn.help.seat', seatAngle: 'conn.help.seat-angle', seatGauge: 'conn.help.seat-gauge', seatG: 'conn.help.seat-g', topAngle: 'conn.help.top-angle', seatStiff: 'conn.help.seat-stiff',
  walls: 'conn.help.walls', side: 'conn.help.side',
  mid: 'conn.help.mid',
  haunchD: 'conn.help.haunch-d', haunchL: 'conn.help.haunch-l', haunchBf: 'conn.help.haunch-bf',
  girder: 'conn.help.girder', full: 'conn.help.full',
  angle: 'conn.help.angle', gWeb: 'conn.help.g-web', gCol: 'conn.help.g-col',
  allowance: 'conn.help.allowance',
  hole: 'conn.help.hole',
  fJoint: 'conn.help.f-joint', fBevel: 'conn.help.f-bevel', fRoot: 'conn.help.f-root', fBack: 'conn.help.fp-back', fDepth: 'conn.help.f-depth', fThroat: 'conn.help.fp-throat', fDouble: 'conn.help.fp-double',
  fpWeld: 'conn.help.weld', fpJoint: 'conn.help.fp-joint', fpBevel: 'conn.help.fp-bevel', fpRoot: 'conn.help.fp-root', fpBack: 'conn.help.fp-back', fpDepth: 'conn.help.fp-depth', fpThroat: 'conn.help.fp-throat', fpDouble: 'conn.help.fp-double',
  fpFirst: 'conn.help.fp-first', fpEdge: 'conn.help.fp-edge', fpClip: 'conn.help.fp-clip', fpL: 'conn.help.bolt-l', boltL: 'conn.help.bolt-l',
  lift: 'conn.help.lift', out: 'conn.help.out', baseH: 'conn.help.base-h', baseW: 'conn.help.base-w', plumb: 'conn.help.plumb', neckR: 'conn.help.neck-r',
  cstSides: 'conn.help.cst-sides', cstWidth: 'conn.help.cst-width', cstClip: 'conn.help.cst-clip',
  grout: 'conn.help.grout', stiffeners: 'conn.help.stiffeners', lugD: 'conn.help.lug-d', washers: 'conn.help.washers', washerSize: 'conn.help.washer-size', washerT: 'conn.help.washer-size',
  slot: 'conn.help.slot', slotUp: 'conn.help.slot-up', slotCol: 'conn.help.slot-col', slotSeat: 'conn.help.slot-seat', slotPu: 'conn.help.slot-pu', girder: 'conn.help.girder', full: 'conn.help.full', ev: 'conn.help.ev', gap: 'conn.help.gap', eh: 'conn.help.eh',
  boltClass: 'conn.help.bolt-class', anchorFuk: 'conn.help.anchor-fuk', concrete: 'conn.help.concrete', concMargin: 'conn.help.conc-margin', concDepth: 'conn.help.conc-depth',
  lap: 'conn.help.lap', bolts: 'conn.help.gu-bolts', braceGap: 'conn.help.brace-gap', braceGauge: 'conn.help.brace-gauge',
  mGap: 'conn.help.m-gap', mWidth: 'conn.help.m-width', mPitch: 'conn.help.m-pitch', mGauge: 'conn.help.m-gauge', outRow: 'conn.help.out-row', stiffDist: 'conn.help.stiff-dist',
  extOuter: 'conn.help.ext-outer', extInner: 'conn.help.ext-inner',
  tube: 'conn.help.tube', tubeW: 'conn.help.tube-w', tubeEnd: 'conn.help.tube-end',
  jointGap: 'conn.help.joint-gap', flangeGauge: 'conn.help.flange-gauge', webH: 'conn.help.web-h', flangeEdge: 'conn.help.sp-edge', webEdge: 'conn.help.sp-edge',
});

/** A seated connection's settings and the web angles' settings: the properties show only the ones that apply. */
const SEAT_KEYS = new Set(['seatAngle', 'seatLen', 'seatRows', 'seatGauge', 'seatG', 'topAngle', 'topLen', 'seatStiff', 'seatStT', 'seatStWeld', 'slotSeat']), WEB_ANGLE_KEYS = new Set(['slotUp', 'angle', 'sides', 'legs', 'rows', 'pitch', 'edge', 'ev', 'gWeb', 'gCol', 'webWeld', 'colWeld', 'weld', 'slotCol']);
export const seatHides = (p, k) => (p.seat === 1 ? (WEB_ANGLE_KEYS.has(k) && !(k === 'pitch' && p.seatRows === 2)) || ((k === 'seatStT' || k === 'seatStWeld') && p.seatStiff !== 1) : SEAT_KEYS.has(k));

const TOL = 1;   // mm
/** What a connection is called in lists and titles: its type, or 'seat' for clip angles made as a seated connection. */
export const connKind = (c) => (c?.type === 'clipangle' && c.params?.seat === 1 ? 'seat' : c?.type);
/** Connections at a beam's end (they join a beam and a column; the beam is the main member). */
export const isBeamEnd = (c) => c && (c.type === 'endplate' || c.type === 'sheartab' || c.type === 'clipangle' || c.type === 'moment');
export const DEFAULTS_OF = { endplate: ENDPLATE_DEFAULTS, sheartab: SHEARTAB_DEFAULTS, clipangle: CLIPANGLE_DEFAULTS, purlin: PURLIN_DEFAULTS, moment: MOMENT_DEFAULTS, baseplate: BASEPLATE_DEFAULTS, splice: SPLICE_DEFAULTS, gusset: GUSSET_DEFAULTS, mitre: MITRE_DEFAULTS };
/** Settings added after 0.16: not stored in a connection while they are at their default (absent = the same thing), so a model made
 *  before them gives the same sheets and the same file, and its issued drawings do not look revised. */
export const UNWRITTEN = Object.freeze({ endplate: ['mid', 'boltL', 'haunchD', 'haunchL', 'haunchTw', 'haunchTf', 'haunchBf'], sheartab: ['girder', 'full', 'lift', 'flip', 'boltL', 'slot', 'slotUp'] });
/** `params` with the UNWRITTEN ones that are at their default taken out (in place). A haunch's sizes stay with a haunch that is there. */
export function slimParams(type, params) {
  for (const k of UNWRITTEN[type] || []) {
    if (k.startsWith('haunch') && k !== 'haunchD' && params.haunchD > 0) continue;
    if (params[k] === DEFAULTS_OF[type][k]) delete params[k];
  }
  return params;
}
/** The members a connection joins, main first (the one whose assembly its plates join). */
export const membersOf = (c) => (c.type === 'splice' || c.type === 'mitre' ? [c.a, c.b] : c.type === 'gusset' ? [c.support, c.brace] : c.type === 'purlin' ? [c.support, c.purlin] : isBeamEnd(c) ? [c.beam, c.column] : [c.column]);

/** Distance from point P to the segment a–b. */
function segDist(P, a, b) {
  const ab = sub(b, a), L2 = dot(ab, ab);
  const k = L2 > 0 ? Math.max(0, Math.min(1, dot(sub(P, a), ab) / L2)) : 0;
  return len(sub(P, add(a, mul(ab, k))));
}
/** The members (other than `skip`) whose reference line passes within 1 mm of P. */
const membersAt = (members, P, skip) => members.filter((m) => m.id !== skip && segDist(P, m.start, m.end) <= TOL);
/**
 * Brace ends that land on another member: [{ brace, end, support, others }] — the support is a column there if there is
 * one, else the first member; others are the rest meeting at that point (a beam at a beam-column joint).
 */
export function findBraceEnds(state, ids = null) {
  const out = [];
  for (const b of state.members) {
    if (b.type !== 'brace' || (ids && !ids.includes(b.id))) continue;
    for (const end of ['start', 'end']) {
      const at = membersAt(state.members, b[end], b.id).filter((m) => m.type !== 'brace');
      if (!at.length) continue;
      const sup = at.find((m) => m.type === 'column') || at[0];
      out.push({ brace: b.id, end, support: sup.id, others: at.filter((m) => m !== sup).map((m) => m.id) });
    }
  }
  return out;
}
/** Brace ends with a support and no gusset yet, among `ids` (all braces if null). */
export function freeBraceEnds(state, ids = null) {
  const taken = new Set(state.connections.filter((c) => c.type === 'gusset').map((c) => c.brace + ':' + c.end));
  return findBraceEnds(state, ids).filter((j) => !taken.has(j.brace + ':' + j.end));
}
/**
 * The gussets to add for the given members: one plate and only tube braces with it = each brace's nearer end bolted to that plate (a gusset that is
 * already there, or one that two braces share); else one at every free brace end.
 */
export function gussetsFor(state, ids) {
  const list = state.members.filter((m) => ids.includes(m.id)), plates = list.filter((m) => m.type === 'plate'), braces = list.filter((m) => m !== plates[0]);
  const tube = (m) => m.type === 'brace' && ['RHS', 'CHS'].includes(getProfile(m.profile, state.profiles)?.kind);
  if (plates.length !== 1 || !braces.length || !braces.every(tube)) return freeBraceEnds(state, ids).map((j) => ({ type: 'gusset', brace: j.brace, end: j.end, support: j.support }));
  const pl = plates[0], taken = new Set(state.connections.filter((c) => c.type === 'gusset').map((c) => c.brace + ':' + c.end));
  return braces.map((b) => ({ type: 'gusset', brace: b.id, end: segDist(b.start, pl.start, pl.end) <= segDist(b.end, pl.start, pl.end) ? 'start' : 'end', support: pl.id, params: { tube: 1 } }))
    .filter((c) => !taken.has(c.brace + ':' + c.end));
}
/** Free brace ends like the given gusset's (same brace profile, same support profile). */
export function similarBraceEnds(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const key = (j) => byId.get(j.brace)?.profile.toUpperCase() + '|' + byId.get(j.support)?.profile.toUpperCase();
  const k = key(conn);
  return freeBraceEnds(state).filter((j) => key(j) === k);
}
export const mainOf = (c) => membersOf(c)[0];

/**
 * Where two members meet end to end in line: [{ a, aEnd, b, bEnd, gap }] — a's end within 50 mm of b's end, the two
 * parallel and on one line (within 1 mm), both I-shapes of one profile is not required here (buildSplice checks).
 */
/** A hash of points in cubes of side `cell`: `add(i, p)`, then `near(p)` gives the indices added from the cube of p and its 26 neighbours (every point within `cell` of p, and a few more). */
export function pointGrid(cell) {
  const g = new Map(), k = (x, y, z) => x + ',' + y + ',' + z, c = (v) => Math.floor(v / cell);
  return {
    add(i, p) { const key = k(c(p[0]), c(p[1]), c(p[2])), l = g.get(key); if (l) l.push(i); else g.set(key, [i]); },
    near(p) {
      const out = [], x = c(p[0]), y = c(p[1]), z = c(p[2]);
      for (let a = x - 1; a <= x + 1; a++) for (let b = y - 1; b <= y + 1; b++) for (let d = z - 1; d <= z + 1; d++) { const l = g.get(k(a, b, d)); if (l) for (const i of l) out.push(i); }
      return out;
    },
  };
}
export function findSplices(state, ids = null) {
  const ms = state.members.filter((m) => !ids || ids.includes(m.id));
  const out = [];
  // 0.10 PERF.36: only a pair with two ends within 50 mm can splice, so the pairs come from a grid of the ends, in the order the double loop gave them
  const ends = pointGrid(50), pairs = [];
  ms.forEach((m, i) => { ends.add(i, m.start); ends.add(i, m.end); });
  ms.forEach((m, i) => { const js = new Set(); for (const e of [m.start, m.end]) for (const j of ends.near(e)) if (j > i) js.add(j); for (const j of js) pairs.push([i, j]); });
  pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  for (const [i, j] of pairs) {
    const A = ms[i], B = ms[j];
    const da = norm(sub(A.end, A.start)), db = norm(sub(B.end, B.start));
    if (Math.abs(dot(da, db)) < 0.9999) continue;
    for (const aEnd of ['start', 'end']) for (const bEnd of ['start', 'end']) {
      const P = A[aEnd], Q = B[bEnd], d = sub(Q, P), along = dot(d, da), off = len(sub(d, mul(da, along)));
      if (off > TOL || len(d) > 50) continue;
      // b must lie beyond a's end, not overlap it
      const out_ = aEnd === 'end' ? 1 : -1;
      const bOther = B[bEnd === 'start' ? 'end' : 'start'];
      if (dot(sub(bOther, P), da) * out_ <= 0) continue;
      out.push({ a: A.id, aEnd, b: B.id, bEnd, gap: Math.abs(along) });
    }
  }
  return out;
}

const isVertical = (m) => Math.abs(m.start[0] - m.end[0]) < TOL && Math.abs(m.start[1] - m.end[1]) < TOL && Math.abs(m.start[2] - m.end[2]) >= TOL;

/** Where a beam end meets a column: [{ beam, end, column, face: 'flange'|'web'|'skew', away }]. */
export function findJoints(state) {
  const cols = state.members.filter((m) => m.type === 'column' && isVertical(m));
  const out = [];
  const atXY = pointGrid(TOL * 2);   // columns by where they stand: a beam end meets only those within TOL across (0.10 PERF.36)
  cols.forEach((c, i) => atXY.add(i, [c.start[0], c.start[1], 0]));
  for (const b of state.members) {
    if (b.type !== 'beam') continue;
    for (const end of ['start', 'end']) {
      const N = b[end], O = end === 'start' ? b.end : b.start;
      for (const c of [...new Set(atXY.near([N[0], N[1], 0]))].sort((p, q) => p - q).map((i) => cols[i])) {
        const z0 = Math.min(c.start[2], c.end[2]), z1 = Math.max(c.start[2], c.end[2]);
        if (Math.abs(N[0] - c.start[0]) > TOL || Math.abs(N[1] - c.start[1]) > TOL || N[2] < z0 - TOL || N[2] > z1 + TOL) continue;
        const away = norm([O[0] - N[0], O[1] - N[1], 0]);
        if (len(away) < 0.5) continue;
        const fc = frame(c.start, c.end, c.rotation);
        const dv = dot(away, fc.v), du = dot(away, fc.u);
        const face = Math.abs(dv) > 0.9999 ? 'flange' : Math.abs(du) > 0.9999 ? 'web' : 'skew';
        out.push({ beam: b.id, end, column: c.id, face, away });
        break;
      }
    }
  }
  return out;
}

/**
 * Where a beam end lands on another beam's line, between its ends, close enough in height to frame into its web:
 * [{ beam, end, column: the girder's id, face: 'web'|'skew', girder: true, away }]. Only I-shape girders that lie level; a beam end at a column is the column's.
 */
export function findGirderJoints(state, ids = null) {
  const CELL = 2000, at = new Map(), out = [], key = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
  for (const g of state.members) {
    const d = sub(g.end, g.start), L = len(d);
    if (g.type !== 'beam' || L < 300 || Math.abs(d[2]) > 0.02 * L || getProfile(g.profile, state.profiles)?.kind !== 'I') continue;
    const n = Math.ceil(L / (CELL / 2)), seen = new Set();
    for (let i = 0; i <= n; i++) { const k = key(g.start[0] + d[0] * i / n, g.start[1] + d[1] * i / n); if (!seen.has(k)) { seen.add(k); (at.get(k) || at.set(k, []).get(k)).push(g); } }
  }
  const cols = new Set(findJoints(state).map((j) => j.beam + ':' + j.end));
  for (const b of state.members) {
    if (b.type !== 'beam' || (ids && !ids.includes(b.id))) continue;
    for (const end of ['start', 'end']) {
      if (cols.has(b.id + ':' + end)) continue;
      const N = b[end], O = end === 'start' ? b.end : b.start, away = norm([O[0] - N[0], O[1] - N[1], 0]), near = new Set();
      if (len(away) < 0.5) continue;
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const g of at.get(key(N[0] + i * CELL, N[1] + j * CELL)) || []) near.add(g);
      for (const g of near) {
        if (g === b) continue;
        const d = sub(g.end, g.start), L = len(d), x = mul(d, 1 / L), k = dot(sub(N, g.start), x), off = sub(N, add(g.start, mul(x, k)));
        if (Math.hypot(off[0], off[1]) > TOL || k < 100 || k > L - 100 || Math.abs(off[2]) > getProfile(g.profile, state.profiles).d) continue;
        const square = Math.abs(dot(away, x));
        if (square > 0.866) continue;   // nearly along it: not a beam framing in
        out.push({ beam: b.id, end, column: g.id, face: square < 0.015 ? 'web' : 'skew', girder: true, away });
        break;
      }
    }
  }
  return out;
}
/** Every beam end that meets a column or a girder. */
export const findBeamEnds = (state, ids = null) => [...findJoints(state).filter((j) => !ids || ids.includes(j.beam)), ...findGirderJoints(state, ids)];

/** Joints like the given beam-end connection's (same beam profile, column profile and face) that have no connection yet. */
export function similarJoints(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const joints = conn.type === 'endplate' ? findJoints(state) : findBeamEnds(state);
  const src = joints.find((j) => j.beam === conn.beam && j.end === conn.end);
  if (!src) return [];
  const key = (j) => byId.get(j.beam).profile.toUpperCase() + '|' + byId.get(j.column).profile.toUpperCase() + '|' + j.face + (j.girder ? '|' + rise(byId.get(j.beam), j.end, byId.get(j.column)) : '');
  const k = key(src);
  const taken = new Set(state.connections.filter(isBeamEnd).map((c) => c.beam + ':' + c.end));
  return joints.filter((j) => key(j) === k && !taken.has(j.beam + ':' + j.end));
}
/** How a beam sits against its girder, for telling like joints: both positions and the height between their lines. */
const rise = (b, end, g) => [b.position, g.position, Math.round(b[end][2] - g.start[2])].join();
/** Free splice joints (no splice yet) between two I-shapes of one profile, among `ids` (all members if null). */
export function freeSplices(state, ids = null) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const taken = new Set(state.connections.filter((c) => c.type === 'splice').flatMap((c) => [c.a + '|' + c.b, c.b + '|' + c.a]));
  const seen = new Set();
  return findSplices(state).filter((j) => {
    if (ids && !ids.includes(j.a) && !ids.includes(j.b)) return false;
    const a = byId.get(j.a), b = byId.get(j.b);
    if (a.profile.toUpperCase() !== b.profile.toUpperCase() || taken.has(j.a + '|' + j.b)) return false;
    const k = [j.a, j.b].sort().join('|');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
/** Free splice joints like the given splice's (same profile). */
export function similarSplices(state, conn) {
  const a = state.members.find((m) => m.id === conn.a);
  if (!a) return [];
  return freeSplices(state).filter((j) => state.members.find((m) => m.id === j.a).profile.toUpperCase() === a.profile.toUpperCase());
}
/** Columns like the given base plate's column (same profile, standing on nothing) without a base plate. */
export function similarColumns(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const src = byId.get(conn.column);
  if (!src) return [];
  const taken = new Set(state.connections.filter((c) => c.type === 'baseplate').map((c) => c.column));
  const cols = state.members.filter((m) => m.type === 'column' && isVertical(m));
  const bottomOf = (m) => (m.start[2] <= m.end[2] ? m.start : m.end);
  const topOf = (m) => (m.start[2] <= m.end[2] ? m.end : m.start);
  const standsOnColumn = (m) => cols.some((o) => o !== m && Math.abs(topOf(o)[0] - bottomOf(m)[0]) < TOL && Math.abs(topOf(o)[1] - bottomOf(m)[1]) < TOL && Math.abs(topOf(o)[2] - bottomOf(m)[2]) < TOL);
  return cols.filter((m) => m.id !== src.id && !taken.has(m.id) && m.profile.toUpperCase() === src.profile.toUpperCase() && !standsOnColumn(m)).map((m) => m.id);
}

const ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;

/**
 * The groove the settings give (prefix pre as in weldHides) on an edge T thick: { cjp, pjp, bevel, dbl, root, depth, throat, land, lim, weld }. A partial
 * one is cut `depth` (S) deep and the rest of the edge is left square, its land; a double bevel cuts S on each face, so S stays under T / 2.
 * weld: what a weld record says of it. The welds are { conn, kind, size, between, length, where } as every other, and
 *   kind 'cjp' (size 0) or 'pjp' (size the throat E), groove { angle, root, bar | double, depth, throat } (none: a CJP whose preparation is left to the shop)
 *   open  the way the groove opens; zone 1, -1 the member's flange it is at, 0 its web; both: a fillet on both sides; pending: not decided yet; moment: a moment connection's
 */
function grooveOf(p, pre, T) {
  const K = (n) => p[pre + n] || 0, cjp = K('Joint') === 1, pjp = K('Joint') === 2;
  const bevel = (cjp || pjp) && K('Bevel') > 0 ? Math.min(Math.max(K('Bevel'), ANGLE_RANGE[0]), ANGLE_RANGE[1]) : 0, dbl = !!bevel && K('Double') === 1;
  const root = bevel ? Math.min(K('Root'), GAP_MAX) : 0, lim = dbl ? T / 2 : T;
  const depth = pjp && K('Depth') < lim ? K('Depth') : 0, throat = pjp ? K('Throat') : 0;
  const land = pjp ? Math.round((T - (dbl ? 2 : 1) * depth) * 100) / 100 : 0;
  const groove = pjp ? { angle: bevel, root, depth, throat, ...(dbl ? { double: true } : {}) } : bevel ? { angle: bevel, root, ...(dbl ? { double: true } : { bar: K('Back') === 1 }) } : null;
  const weld = { kind: pjp ? 'pjp' : 'cjp', size: throat, ...(groove ? { groove } : {}), ...(pjp && !(bevel && depth && throat) ? { pending: true } : {}) };
  return { cjp, pjp, bevel, dbl, root, depth, throat, land, lim, weld };
}
/** Warnings for a groove's settings (g: grooveOf's). */
function grooveProblems(p, pre, g, T, problems) {
  const K = (n) => p[pre + n] || 0;
  if (g.pjp && K('Depth') >= g.lim) problems.push(g.dbl ? t('conn.warn.pjp-deep-double', { s: num(K('Depth')), t: num(g.lim) }) : t(pre === 'fp' ? 'conn.warn.mo-pjp-deep' : 'conn.warn.f-pjp-deep', { s: num(K('Depth')), t: num(T) }));
  if (g.pjp && g.depth && g.throat > g.depth) problems.push(t('conn.warn.mo-pjp-throat', { e: num(g.throat), s: num(g.depth) }));
  if ((g.cjp || g.pjp) && K('Bevel') > 0 && K('Bevel') !== g.bevel) problems.push(t('conn.warn.mo-bevel', { a: ANGLE_RANGE[0], b: ANGLE_RANGE[1] }));
  if (g.bevel && !g.dbl && g.cjp && K('Back') === 1 && !(g.root > 0)) problems.push(t('conn.warn.mo-root'));
}
/**
 * An I member's end welded to a plate with a groove at each flange and fillets on the web, in place of the fillet all round: { welds, bevel (what its
 * end is cut to, build.js) }. out(sg): the way a flange's bevel opens, away from the member's middle.
 */
function flangeGrooves(conn, p, member, plateKey, prof, out, where, problems) {
  const g = grooveOf(p, 'f', prof.tf), base = { conn: conn.id, between: [member, plateKey] };
  grooveProblems(p, 'f', g, prof.tf, problems);
  return {
    bevel: { kind: g.weld.kind, angle: g.bevel, depth: g.depth, ...(g.dbl ? { double: true } : {}) },
    welds: [...[1, -1].map((sg) => ({ ...base, ...g.weld, length: prof.bf, where: t(where), open: out(sg), zone: sg })),
      { ...base, kind: 'fillet', size: p.weld, length: 2 * (prof.d - 2 * prof.tf), where: t('conn.weld.f-web'), both: true, zone: 0, ...(p.weld ? {} : { pending: true }) }],
  };
}

/**
 * The column's flange or web that `awayH` (level) points at: { n (its outward normal), off (from the column's line), onWeb }. voff: a column whose
 * position is not 'middle' stands beside its line.
 */
function columnFace(C, awayH, voff = 0) {
  const fc = C.frame, cp = C.profile, dv = dot(awayH, fc.v), du = dot(awayH, fc.u), onWeb = Math.abs(du) > Math.abs(dv), sg = Math.sign(onWeb ? du : dv);
  return { n: mul(onWeb ? fc.u : fc.v, sg), off: onWeb ? cp.tw / 2 : cp.d / 2 + sg * voff, onWeb };
}

/**
 * End plate. ctx: { parts (Map member id → resolved part draft: { m, profile, frame, voff, setback }) }.
 * Returns { setbacks: [{ member, end, by }], plates: [plate part drafts], holes: [{ member|plateKey, world, face, d }],
 *           bolts: [...], welds: [...], problems: [string] } or { problems } when it cannot be built.
 */
export function buildEndPlate(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column);
  const p = { ...ENDPLATE_DEFAULTS, ...conn.params };
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I') return { problems: [t('conn.err.ep-beam-i')] };
  if (C.profile.kind !== 'I') return { problems: [t('conn.err.ep-column-i')] };
  if (!isVertical(C.m)) return { problems: [t('conn.err.column-not-vertical')] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
  if (Math.abs(N[0] - C.m.start[0]) > TOL || Math.abs(N[1] - C.m.start[1]) > TOL || N[2] < z0 - TOL || N[2] > z1 + TOL) return { problems: [t('conn.err.beam-off-column')] };
  if (Math.abs(N[2] - O[2]) > TOL) return { problems: [t('conn.err.ep-level-only')] };
  if (Math.abs(B.frame.v[2] - 1) > 1e-6) return { problems: [t('conn.err.ep-upright')] };
  const beamAway = norm([O[0] - N[0], O[1] - N[1], 0]);
  const fc = C.frame;
  // FX.1100: the plate lies on the column face the beam points at (flange outside, or web), square to the COLUMN; a beam that meets it at an angle
  // (a ring beam of a polygon plan) is cut on the plate's plane, so `away` below is the face's outward normal, and the beam's own direction is beamAway
  const dvB = dot(beamAway, fc.v), duB = dot(beamAway, fc.u);
  const onWeb = Math.abs(duB) > Math.abs(dvB);
  const away = onWeb ? mul(fc.u, Math.sign(duB)) : mul(fc.v, Math.sign(dvB));
  const dv = dot(away, fc.v);
  const cosA = dot(beamAway, away);
  if (cosA < 0.5) return { problems: [t('conn.err.st-too-skewed')] };
  const square = cosA > 0.9999;
  const problems = [];
  const bp = B.profile, cp = C.profile;
  const faceOff = onWeb ? cp.tw / 2 : cp.d / 2;            // column axis → the face the plate bears on (flange outside, or web)
  const D = bp.d, beamTop = N[2] + B.voff + D / 2;
  const hD = p.haunchD > 0 && square ? p.haunchD : 0, extB = hD ? Math.max(p.extBottom, hD) : p.extBottom;   // a haunch: on a square joint (end plates are on level, upright beams only)
  if (p.haunchD > 0 && !hD) problems.push(t('conn.warn.haunch-level'));
  const hp = D + p.extTop + extB;
  const zBot = beamTop - D - extB, zTop = beamTop + p.extTop;
  const ctr = add(N, mul(away, faceOff + p.tp / 2));
  const rot = Math.atan2(away[1], away[0]) * 180 / Math.PI;
  const plate = { key: conn.id + '.plate', role: t('conn.role.endplate'), profileName: plateName(p.tp, p.width), material: p.plateGrade || 'A36',
    start: [ctr[0], ctr[1], zBot], end: [ctr[0], ctr[1], zTop], rotation: rot, position: 'middle', attachTo: conn.beam };
  const w = norm([away[1], -away[0], 0]);                 // across the joint, horizontal (= the plate's u)
  const zc = (zBot + zTop) / 2;
  const rows = Math.max(1, Math.round(p.rows));
  const split = p.mid > 0 && rows % 2 === 0, half = rows / 2, span = split ? p.mid + (rows - 2) * p.pitch : (rows - 1) * p.pitch;   // in two halves: round the two flanges
  const high = (i) => (split ? (i < half ? p.mid / 2 + (half - 1 - i) * p.pitch : -p.mid / 2 - (i - half) * p.pitch) : ((rows - 1) / 2 - i) * p.pitch);
  const holes = [], bolts = [];
  const faceName = onWeb ? 'web' : dv > 0 ? 'top' : 'bottom';   // which column face (section +v = 'top' flange)
  const flangeFace = add(N, mul(away, faceOff));
  const grip = p.tp + (onWeb ? cp.tw : cp.tf);
  const boltLen = p.boltL || ceil5(grip + p.allowance);
  for (let i = 0; i < rows; i++) {
    const z = zc + high(i);
    for (const sgn of [1, -1]) {
      const onFace = [flangeFace[0] + w[0] * sgn * p.gauge / 2, flangeFace[1] + w[1] * sgn * p.gauge / 2, z];
      holes.push({ target: plate.key, world: add(onFace, mul(away, p.tp / 2)), face: 'plate', d: p.hole });
      holes.push({ target: conn.column, world: onFace, face: faceName, d: p.hole });
      bolts.push({ conn: conn.id, d: p.boltD, length: boltLen, grip, grade: p.grade, head: add(onFace, mul(away, p.tp)), axis: mul(away, -1), kind: 'BOLT' });
    }
  }
  // checks (warnings)
  const d0 = p.hole;
  const e1 = (hp - span) / 2, e2 = (p.width - p.gauge) / 2;
  if (e1 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.e1', { e: num(e1), min: num(1.2 * d0) }));
  if (e2 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.e2', { e: num(e2), min: num(1.2 * d0) }));
  if (p.mid > 0 && !split) problems.push(t('conn.warn.ep-odd'));
  if (split && p.mid < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.mid), min: num(2.2 * d0) }));
  if (rows > (split ? 2 : 1) && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (p.gauge < enMin(2.4, d0)) problems.push(t('conn.warn.gauge', { gauge: num(p.gauge), min: num(2.4 * d0) }));
  if (onWeb) {
    // between the column flanges: the plate, and the beam flanges, must clear the flanges and their fillets
    const clear = cp.d - 2 * cp.tf - 2 * cp.r;
    if (p.width > clear + 1e-6) problems.push(t('conn.warn.web-plate-wide', { w: num(p.width), clear: num(clear) }));
    if (bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
  } else {
    if (p.gauge / 2 - d0 / 2 < cp.tw / 2 + cp.r) problems.push(t('conn.warn.holes-web'));
    if (p.gauge / 2 + d0 / 2 > cp.bf / 2) problems.push(t('conn.warn.holes-off-flange'));
    if (p.width > cp.bf + 1e-6) problems.push(t('conn.warn.plate-wide'));
  }
  for (let i = 0; i < rows; i++) {
    const z = zc + high(i);
    const inBeam = z > beamTop - bp.d && z < beamTop;
    if (inBeam && (Math.abs(z - (beamTop - bp.d / 2)) + d0 / 2 > bp.d / 2 - bp.tf - p.weld)) problems.push(t('conn.warn.row-near-flange', { row: i + 1 }));
    if (inBeam && p.gauge / 2 - d0 / 2 < bp.tw / 2 + p.weld) problems.push(t('conn.warn.gauge-tight'));
  }
  const G = p.fJoint === 1 || p.fJoint === 2 ? flangeGrooves(conn, p, conn.beam, plate.key, bp, (sg) => [0, 0, sg], 'conn.weld.ep-flange', problems) : null;
  const plates = [plate], welds = G ? G.welds : [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.beam, plate.key], length: bp.perimeter, where: t('conn.weld.beam-end'), allRound: true }];
  if (p.cstSides) {
    if (onWeb) problems.push(t('conn.warn.cst-web'));
    else { const cs = columnStiffeners(conn, p, B, C, beamTop, problems); plates.push(...cs.plates); welds.push(...cs.welds); }
  }
  if (hD) { const h = haunch(conn, p, bp, hD, plate.key, (s, u, v) => [N[0] + away[0] * s + w[0] * u, N[1] + away[1] * s + w[1] * u, beamTop - D / 2 + v], faceOff + p.tp, w, problems); plates.push(...h.plates); welds.push(...h.welds); }
  if (!square) {
    // the beam's end section, seen on the plate, is wider by 1 / cos of the angle; its web and bolts keep their centerline on the column axis
    const spread = bp.bf / cosA;
    if (spread > p.width + 1e-6) problems.push(t('conn.warn.ep-skew-wide', { w: num(p.width), need: num(spread) }));
    if (p.gauge / 2 - d0 / 2 < bp.tw / (2 * cosA) + p.weld) problems.push(t('conn.warn.gauge-tight'));
  }
  const skewDeg = Math.acos(Math.min(1, cosA)) * 180 / Math.PI;
  // square: the beam stops square at the plate; at an angle: its end is cut on the plate's outer face (a plane cut, as a mitre is)
  return {
    ...(G ? { bevels: [{ member: conn.beam, end: conn.end, groove: G.bevel }] } : {}),
    setbacks: square ? [{ member: conn.beam, end: conn.end, by: faceOff + p.tp }] : [],
    ...(square ? {} : { planes: [{ member: conn.beam, end: conn.end, n: mul(away, -1), p: add(N, mul(away, faceOff + p.tp)) }] }),
    plates, holes, bolts, welds,
    problems: [...new Set(problems)],
    info: { face: onWeb ? 'web' : 'flange', skew: skewDeg },
  };
}

/** The full width of a column stiffener: from the web face to the flange tip, to 0.1 mm down (the plate's section name carries one decimal). */
export const stiffFull = (cp) => Math.floor((cp.bf - cp.tw) * 5 + 1e-9) / 10;
/** Largest clip of a column stiffener's corners at the web: half its width and a quarter of its length (leaves a land to weld). */
export const maxStiffClip = (w, L) => Math.min(w / 2, L / 4);
/**
 * 0.14 MW.502: stiffeners inside a column, between its flanges, at the levels of a beam's two flanges (each centered on its flange).
 * A pair (both sides of the web) or one plate (the +u side) at each level; each is `cstT` thick, `cstWidth` wide from the web face
 * (0 = out to the flange tip), as long as the clear distance between the flanges, with `cstClip` cut off its two corners at the web
 * (the fillet). A number that does not fit is changed to the nearest that does, and listed. Plates belong to the column.
 * ctx: B, C the beam's and column's drafts; beamTop the level of the beam's top. Pushes the notes into `problems`.
 */
/**
 * A haunch under a beam's end at its end plate: a sloped flange, its outer face from the plate's foot (haunchD under the bottom flange) to
 * the bottom flange haunchL out, and a triangular web in the beam's web plane, under the flange and the plate. at(s, u, v): s along
 * the beam from the column's axis, u across, v up from the beam's middle; s0 where the plate's face is.
 */
function haunch(conn, p, bp, hD, plateKey, at, s0, across, problems) {
  const hL = p.haunchL > 0 ? p.haunchL : 2 * hD, tf = p.haunchTf, bf = p.haunchBf > 0 ? p.haunchBf : bp.bf, d2 = bp.d / 2, L = Math.hypot(hL, hD);
  const n = [-hD / L, hL / L], e = [hL / L, hD / L];   // (s, v): into the haunch, square to the slope; along the slope
  const outer = (q) => [s0 + q * e[0], -d2 - hD + q * e[1]];
  // the flange is cut square to its slope, as short as it must be not to run into the plate or the beam's flange (the welds fill the rest)
  const q0 = tf * hD / hL, q1 = L - tf * hL / hD, mid = (q) => { const o = outer(q); return [o[0] + n[0] * tf / 2, o[1] + n[1] * tf / 2]; };
  const fa = mid(q0), fb = mid(q1), fs = at(fa[0], 0, fa[1]), fe = at(fb[0], 0, fb[1]), ff = frame(fs, fe, 0);
  const flange = { key: conn.id + '.hfl', role: t('conn.role.haunch-flange'), profileName: plateName(tf, bf), material: p.plateGrade || 'A36', start: fs, end: fe, rotation: Math.atan2(dot(across, ff.v), dot(across, ff.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.beam };
  // the web: under the beam's flange, against the plate, down to the flange's inner face
  const foot = -hD + tf * L / hL, tip = hL - tf * L / hD, vm = -d2 - hD / 2, ws = at(s0, 0, vm), we = at(s0 + hL, 0, vm), wf = frame(ws, we, 0), up = [0, 0, 1];
  const web = { key: conn.id + '.hweb', role: t('conn.role.haunch-web'), profileName: plateName(p.haunchTw, hD), material: p.plateGrade || 'A36', start: ws, end: we, rotation: Math.atan2(dot(up, wf.v), dot(up, wf.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.beam,
    outline: { pts: [[0, hD / 2, 0], [tip, hD / 2, 0], [0, foot + hD / 2, 0]] } };
  const f = { conn: conn.id, kind: 'fillet', size: p.weld };
  const welds = [
    { ...f, between: [conn.beam, web.key], length: 2 * tip, where: t('conn.weld.haunch-web'), both: true, told: true },
    { ...f, between: [web.key, flange.key], length: 2 * Math.hypot(tip, hD - tf * L / hL), where: t('conn.weld.haunch-web'), both: true, told: true },
    { ...f, between: [web.key, plateKey], length: 2 * (hD - tf * L / hL), where: t('conn.weld.haunch-web'), both: true, told: true },
    { ...f, between: [flange.key, plateKey], length: 2 * bf, where: t('conn.weld.haunch-flange'), both: true, told: true },
    { ...f, between: [conn.beam, flange.key], length: 2 * bf, where: t('conn.weld.haunch-flange'), both: true, told: true },
  ];
  if (hD > hL) problems.push(t('conn.warn.haunch-steep', { d: num(hD), l: num(hL) }));
  if (bf > bp.bf + 1e-6) problems.push(t('conn.warn.haunch-wide', { b: num(bf), bf: num(bp.bf) }));
  return { plates: [flange, web], welds };
}

function columnStiffeners(conn, p, B, C, beamTop, problems) {
  const out = { plates: [], welds: [] };
  const cp = C.profile, bp = B.profile, fc = C.frame;
  const L = cp.d - 2 * cp.tf, full = stiffFull(cp);
  if (!(L > 1) || !(full > 1)) { problems.push(t('conn.warn.cst-small')); return out; }
  let w = p.cstWidth > 0 ? Math.floor(p.cstWidth * 10 + 1e-9) / 10 : full;
  if (w > full + 1e-6) { problems.push(t('conn.warn.cst-width', { from: num(w), to: num(full) })); w = full; }
  let c = p.cstClip;
  const cMax = maxStiffClip(w, L);
  if (c > cMax + 1e-6) { problems.push(t('conn.warn.cst-clip-max', { from: num(c), to: num(cMax) })); c = cMax; }
  else if (c > 0 && c < cp.r - 1e-6) { problems.push(t('conn.warn.cst-clip-min', { from: num(c), to: num(Math.min(cp.r, cMax)), r: num(cp.r) })); c = Math.min(cp.r, cMax); }
  if (p.cstWeld > p.cstT + 1e-6) problems.push(t('conn.warn.cst-weld', { weld: num(p.cstWeld), t: num(p.cstT) }));
  const cv = norm([fc.v[0], fc.v[1], 0]), cu = norm([fc.u[0], fc.u[1], 0]);
  const z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
  const levels = [[beamTop - bp.tf / 2, 't'], [beamTop - bp.d + bp.tf / 2, 'b']];
  const ax = [C.m.start[0], C.m.start[1]];
  const sides = p.cstSides >= 2 ? [1, -1] : [1];
  const tag = { t: t('conn.cst.top'), b: t('conn.cst.bottom') };
  levels.forEach(([zLv, lv], li) => {
    // FX.1117: a flange level inside the column but so near its end that the plate would stick out: the plate slides in to lie within the column
    // (the beam's flange mid-plane is within a plate thickness of the end); a level outside the column still has no stiffener, and says so
    let z = zLv;
    if (z >= z0 - 1e-6 && z <= z1 + 1e-6) z = Math.min(Math.max(z, z0 + p.cstT / 2), z1 - p.cstT / 2);
    if (z - p.cstT / 2 < z0 - 1e-6 || z + p.cstT / 2 > z1 + 1e-6) { problems.push(t('conn.warn.cst-off', { at: tag[lv] })); return; }
    sides.forEach((sg, si) => {
      const mid = [ax[0] + cu[0] * sg * (cp.tw / 2 + w / 2), ax[1] + cu[1] * sg * (cp.tw / 2 + w / 2), z];
      const st = [mid[0] - cv[0] * L / 2, mid[1] - cv[1] * L / 2, z], en = [mid[0] + cv[0] * L / 2, mid[1] + cv[1] * L / 2, z];
      const f0 = frame(st, en, 0);
      const webAtMinus = dot(f0.u, cu) * sg > 0;       // the plate's own y runs away from the web unless this is false
      const hw = w / 2;
      const outline = c > 1e-6 ? { pts: webAtMinus
        ? [[0, -hw + c], [c, -hw], [L - c, -hw], [L, -hw + c], [L, hw], [0, hw]]
        : [[0, -hw], [L, -hw], [L, hw - c], [L - c, hw], [c, hw], [0, hw - c]] } : null;
      const key = conn.id + '.cs' + (li * 2 + si + 1);
      out.plates.push({ key, role: t('conn.role.col-stiffener'), profileName: 'PL' + num(p.cstT) + 'x' + num(w), material: p.plateGrade || 'A36',
        start: st, end: en, rotation: 0, position: 'middle', attachTo: conn.column, ...(outline ? { outline } : {}) });
      // fillets both sides of the plate: along the web (its length less the clips) and along each flange (its width less the clip)
      out.welds.push({ conn: conn.id, kind: 'fillet', size: p.cstWeld, between: [conn.column, key], length: 2 * (L - 2 * c) + 4 * (w - c), where: t('conn.weld.col-stiffener'), both: true });
    });
  });
  return out;
}

/**
 * The face a beam end bears on: { n (its outward normal), off (from the reference line), onWeb, girder } or { error }. A column's flange or
 * web; a girder's web, with how far its flanges reach (`half`) and its clear height there, [lo, hi] from the beam's center line.
 */
function supportFace(conn, B, C, dir) {
  const N = B.m[conn.end], fc = C.frame, cp = C.profile, awayH = norm([dir[0], dir[1], 0]);
  if (len(awayH) < 0.5) return { error: 'conn.err.st-vertical-beam' };
  if (C.m.type === 'beam') {
    if (Math.abs(fc.x[2]) > 0.02 || Math.abs(fc.v[2]) < 0.9998) return { error: 'conn.err.gd-level' };
    const k = dot(sub(N, fc.o), fc.x), off = sub(N, add(fc.o, mul(fc.x, k)));
    if (Math.hypot(off[0], off[1]) > TOL || k < 0 || k > fc.len) return { error: 'conn.err.gd-off' };
    const n = mul(fc.u, Math.sign(dot(awayH, fc.u)) || 1), mid = fc.o[2] + fc.x[2] * k + C.voff * fc.v[2] - (N[2] + B.voff * B.frame.v[2]), r = cp.r || 10;
    const top = mid + cp.d / 2, bottom = mid - cp.d / 2, h = B.profile.depth / 2;
    if (-h > top - cp.tf || h < bottom + cp.tf) return { error: 'conn.err.gd-height' };
    return { n, off: cp.tw / 2, onWeb: true, girder: { half: cp.bf / 2, lo: bottom + cp.tf + r, hi: top - cp.tf - r, r, hitTop: h > top - cp.tf - 5, hitBottom: -h < bottom + cp.tf + 5 } };
  }
  if (!isVertical(C.m)) return { error: 'conn.err.column-not-vertical' };
  const z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
  if (Math.abs(N[0] - C.m.start[0]) > TOL || Math.abs(N[1] - C.m.start[1]) > TOL || N[2] < z0 - TOL || N[2] > z1 + TOL) return { error: 'conn.err.beam-off-column' };
  const dv = dot(awayH, fc.v), du = dot(awayH, fc.u), onWeb = Math.abs(du) > Math.abs(dv);
  return { n: onWeb ? mul(fc.u, Math.sign(du)) : mul(fc.v, Math.sign(dv)), off: onWeb ? cp.tw / 2 : cp.d / 2, onWeb, girder: null };
}
/** The copes that let a beam past its girder's flanges: { cuts, lo, hi } with what is left of its web, from its center line. `stop`: where the beam ends, along it. */
function copesAt(conn, B, S, dir, stop, gap) {
  const bp = B.profile, g = S.girder, h = bp.depth / 2, cosA = dot(dir, S.n), edge = Math.max(...[-1, 1].map((sg) => (g.half + gap - dot(mul(B.frame.u, sg * bp.width / 2), S.n)) / cosA));
  let lo = -h + bp.tf + (bp.r || 0), hi = h - bp.tf - (bp.r || 0);
  const cuts = [], length = ceil5(edge - stop);
  if (g.hitTop) { const depth = ceil5(h - g.hi); cuts.push({ kind: 'cope', end: conn.end, side: 'top', length, depth }); hi = h - depth; }
  if (g.hitBottom) { const depth = ceil5(g.lo + h); cuts.push({ kind: 'cope', end: conn.end, side: 'bottom', length, depth }); lo = -h + depth; }
  return { cuts, lo, hi };
}

/**
 * Shear tab (single plate): beam web to column flange or web, square or skewed in plan, level or sloped.
 * The support face is the column face the beam's axis points at (flange outside, or web); the tab lies against the beam
 * web on its +u side, in the web's plane, from the support face out by `width`; the bolt row runs along the beam's own
 * vertical (v) at `eh` from the face, `rows` bolts `pitch` apart, centered on the beam depth plus `ev`.
 * A moment connection's web plate is one too, with the settings only that has (MOMENT_DEFAULTS: lift, flip, out, baseH, baseW, plumb, neckR, boltL).
 */
export function buildShearTab(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column);
  const p = conn.params;
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I' && B.profile.kind !== 'C') return { problems: [t('conn.err.st-beam')] };
  if (C.profile.kind !== 'I') return { problems: [t('conn.err.st-column-i')] };
  const toGirder = C.m.type === 'beam' && conn.type !== 'moment';   // a shear tab at a girder's web
  if (!toGirder && !isVertical(C.m)) return { problems: [t('conn.err.column-not-vertical')] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
  if (!toGirder && (Math.abs(N[0] - C.m.start[0]) > TOL || Math.abs(N[1] - C.m.start[1]) > TOL || N[2] < z0 - TOL || N[2] > z1 + TOL)) return { problems: [t('conn.err.beam-off-column')] };
  const dir = norm(sub(O, N));                             // along the beam, away from the column (3D: may slope)
  const awayH = norm([dir[0], dir[1], 0]);
  if (len(awayH) < 0.5) return { problems: [t('conn.err.st-vertical-beam')] };
  const bp = B.profile, cp = C.profile;
  const moment = conn.type === 'moment', S = toGirder ? supportFace(conn, B, C, dir) : null;
  if (S?.error) return { problems: [t(S.error)] };
  const gd = S?.girder || null, { n, onWeb, off: faceOff } = S || columnFace(C, awayH, moment ? C.voff : 0);   // n: the support face's outward normal
  const cosA = dot(dir, n);                                                    // how square the beam meets the face
  if (cosA < 0.5) return { problems: [t('conn.err.st-too-skewed')] };
  const problems = [], level = Math.abs(dir[2]) < 1e-3 && B.frame.v[2] > 0.9998, plan = dot(awayH, n) > 0.9999;
  // a girder whose flange is in the way: the beam stops clear of it and the plate reaches out, or the beam is coped
  const inWay = gd && (gd.hitTop || gd.hitBottom), coped = inWay && p.girder === 1;
  if (coped && !level) return { problems: [t('conn.err.gd-cope-level')] };
  // at a column's web the beam can stop clear of the flanges, the plate reaching out to it
  const out = gd ? 0 : p.out, reach = gd ? inWay && !coped : onWeb && out > 0, stopOff = reach ? cp.bf / 2 : faceOff;
  // a sloped beam that is square in plan and upright can have its tab plumb
  const plumb = p.plumb === 1 && !level && plan && Math.abs(B.frame.u[2]) < 1e-3, rise = dir[2] / cosA;
  // the beam's own axes at this end (its frame), pointing away from the column
  const bf = B.frame;
  const U = bf.u, V = bf.v;                                  // the beam's own section axes (a channel's web stays on −u)
  // cut-back: every corner of the beam's end section clear of the face by gap
  const w2 = bp.width / 2, d2 = bp.depth / 2;
  let setback = 0, far = Infinity;
  for (const [u, v] of [[-w2, -d2], [w2, -d2], [w2, d2], [-w2, d2]]) {
    const off = dot(add(mul(U, u), mul(V, v + B.voff)), n);
    setback = Math.max(setback, ((out === 2 ? faceOff : stopOff) + p.gap - off) / cosA);
    far = Math.min(far, (stopOff + p.gap - off) / cosA);
  }
  if (reach && out === 2) setback = Math.max(setback, far);   // only the corner that is farthest out is clear of the flanges
  const at = (s, u, v) => add(N, add(mul(dir, s), add(mul(U, u), mul(V, v + B.voff))));
  // plumb: h out from the column's line, z up from the beam's center line there
  const up = (h, u, z) => { const q = add(N, add(mul(n, h), mul(U, u))); return [q[0], q[1], N[2] + B.voff * V[2] + (h - B.voff * dot(V, n)) * rise + z]; };
  // the tab: against the web on +u (−u with flip), from the face (its nearest corner) out by width, centered on the bolt group
  const sd = p.flip === 1 && bp.kind !== 'C' ? -1 : 1, uWeb = bp.kind === 'C' ? -bp.bf / 2 + bp.tw : sd * bp.tw / 2;   // the web face the tab bears on (a channel's inside)
  const uMid = uWeb + sd * p.tp / 2;
  let sFace = 0;
  for (const u of [uWeb, uWeb + sd * p.tp]) sFace = Math.max(sFace, (faceOff - dot(mul(U, u), n)) / cosA);
  const rows = Math.max(1, Math.round(p.rows));
  const cope = coped ? copesAt(conn, B, S, dir, setback, p.gap) : null;
  const vc = p.ev + (cope ? (cope.lo + cope.hi) / 2 : 0), len_ = (rows - 1) * p.pitch + 2 * p.edge, vt = vc + (p.lift || 0);   // vc the middle of the bolts, vt of the plate there
  const ext = reach ? (cp.bf / 2 - faceOff) / (plumb ? 1 : cosA) : 0, W = ext ? Math.round((p.width + ext) * 10) / 10 : p.width;   // ext: how much longer the plate is to reach past the flange
  const sMid = sFace + W / 2, sBolt = sFace + ext + p.eh;
  // between the column's flanges it can be taller than at the bolts
  const tall = !gd && reach && p.baseH > 2 * Math.abs(vt) + len_ && (level || plumb) && plan;
  if (!gd && reach && p.baseH > 0 && !tall) problems.push(t('conn.warn.st-base'));
  // full: the plate fills the girder between its flanges, clipped at the web's fillets, with a neck out to the bolts
  const full = !!gd && p.full === 1 && level && cosA > 0.9999, gLo = gd ? gd.lo - gd.r : 0, gHi = gd ? gd.hi + gd.r : 0;
  if (gd && p.full === 1 && !full) problems.push(t('conn.warn.gd-full-square'));
  const base = full ? Math.min(W, gd.half - faceOff) : 0, clip = full ? Math.min(Math.ceil(gd.r + 5), base / 2) : 0;
  const pLo = full ? gLo : tall ? -p.baseH / 2 : vt - len_ / 2, pHi = full ? gHi : tall ? p.baseH / 2 : vt + len_ / 2;
  let c0 = plumb ? up(faceOff + W / 2, uMid, pLo) : at(sMid, uMid, pLo), c1 = plumb ? up(faceOff + W / 2, uMid, pHi) : at(sMid, uMid, pHi);
  // plate frame: length along the beam's v; its thickness (the plate section's v) along the beam's u
  const f0 = frame(c0, c1, 0);
  const rot = Math.atan2(-dot(U, f0.u), dot(U, f0.v)) * 180 / Math.PI;
  const plate = { key: conn.id + '.plate', role: t('conn.role.sheartab'), profileName: plateName(p.tp, W), material: p.plateGrade || 'A36',
    start: c0, end: c1, rotation: rot, position: 'middle', attachTo: conn.column };
  if (full) {
    const sg = Math.sign(dot(frame(c0, c1, rot).u, dir)) || 1, R = 10, H = pHi - pLo, a = vt - len_ / 2 - pLo, z = a + len_, B1 = Math.round(base * 10) / 10;
    const pts = [[clip, 0], [H - clip, 0], [H, clip], [H, B1]];   // from the web (0) out to the bolts (W), bottom to top
    if (W > B1 + 1) {
      const q = Math.tan(Math.PI / 8);   // a quarter turn, inside corner
      if (z < H - R - 1) pts.push([z + R, B1, -q], [z, B1 + R]); else pts.push([z, B1]);
      pts.push([z, W], [a, W]);
      if (a > R + 1) pts.push([a, B1 + R, -q], [a - R, B1]); else pts.push([a, B1]);
    }
    pts.push([0, B1], [0, clip]);
    const own = pts.filter((c, i) => { const d = pts[(i + 1) % pts.length]; return Math.hypot(c[0] - d[0], c[1] - d[1]) > 0.05; }).map(([x, y, g]) => [x, sg * (y - W / 2), sg * (g || 0)]);
    plate.outline = { pts: sg > 0 ? own : reverseLoop(own) };
  } else if (tall || plumb) {
    const sg = Math.sign(dot(frame(c0, c1, rot).u, dir)) || 1, R = p.neckR || 0, H = pHi - pLo, a = vt - len_ / 2 - pLo, z = a + len_, wide = tall ? Math.min(W, p.baseW || cp.bf / 2 - faceOff) : W;
    const pts = [[0, 0], [H, 0], [H, wide]];   // [up it, out from the column]: from the column out to the bolts, bottom to top
    if (W > wide + 1) {
      const q = Math.tan(Math.PI / 8);   // a quarter turn, inside corner
      if (R && z < H - R - 1) pts.push([z + R, wide, -q], [z, wide + R]); else pts.push([z, wide]);
      pts.push([z, W], [a, W]);
      if (R && a > R + 1) pts.push([a, wide + R, -q], [a - R, wide]); else pts.push([a, wide]);
    }
    pts.push([0, wide]);
    if (plumb) {   // every plumb line of it slides up or down with the slope, and the plate is as long as that makes it
      for (const q of pts) q[0] += rise * (q[1] - W / 2);
      const lo = Math.min(...pts.map((q) => q[0])), hi = Math.max(...pts.map((q) => q[0]));
      for (const q of pts) q[0] -= lo;
      plate.end = c1 = add(c0, [0, 0, hi]); plate.start = c0 = add(c0, [0, 0, lo]);
    }
    const own = pts.filter((c, i) => { const d = pts[(i + 1) % pts.length]; return Math.hypot(c[0] - d[0], c[1] - d[1]) > 0.05; }).map(([x, y, g]) => [x, sg * (y - W / 2), sg * (g || 0)]);
    plate.outline = { pts: sg > 0 ? own : reverseLoop(own) };
  }
  const holes = [], bolts = [], run = Math.max(0, (p.slot || 0) - p.hole);
  const grip = p.tp + bp.tw, boltLen = p.boltL || ceil5(grip + p.allowance);
  let nearest = Infinity;   // a plumb row's nearest bolt to the end of the beam, along it
  for (let i = 0; i < rows; i++) {
    const v = vc + ((rows - 1) / 2 - i) * p.pitch;
    const on = (u) => (plumb ? up(faceOff + ext + p.eh, u, v) : at(sBolt, u, v));
    if (plumb) nearest = Math.min(nearest, dot(sub(on(0), N), dir));
    holes.push({ target: conn.beam, world: on(uWeb - sd * bp.tw / 2), face: 'web', d: p.hole });
    holes.push({ target: plate.key, world: on(uMid), face: 'plate', d: p.hole, ...(run ? { slot: { run, dir: p.slotUp ? (plumb ? [0, 0, 1] : B.frame.v) : dir } } : {}) });
    bolts.push({ conn: conn.id, d: p.boltD, length: boltLen, grip, grade: p.grade, head: on(uWeb + sd * p.tp), axis: mul(U, -sd), kind: 'BOLT' });
  }
  // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for end plates)
  const d0 = p.hole;
  const e1 = p.edge - Math.abs(p.lift || 0);
  if (e1 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.e1', { e: num(e1), min: num(1.2 * d0) }));
  if (p.width - p.eh < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.st-e2', { e: num(p.width - p.eh), min: num(1.2 * d0) }));
  if (run) {   // slotted: 1.5 d0 from the slot's axis and from the middle of its round ends (EN 1993-1-8 Table 3.3, e3, e4)
    const e4 = p.width - p.eh - (p.slotUp ? 0 : run / 2), e3 = e1 - (p.slotUp ? run / 2 : 0);
    if (p.slotUp && rows > 1 && p.pitch <= p.slot) problems.push(t('conn.warn.slot-meet', { l: num(p.slot), pitch: num(p.pitch) }));
    if (Math.min(e4, e3) < enMin(1.5, d0)) problems.push(t('conn.warn.slot-edge', { e: num(Math.min(e4, e3)), min: num(1.5 * d0) }));
    if (p.slot > 2.5 * p.boltD + 1e-6) problems.push(t('conn.warn.slot-long', { l: num(p.slot), max: num(2.5 * p.boltD) }));
  } else if (p.slot) problems.push(t('conn.warn.slot-short', { l: num(p.slot), d: num(p.hole) }));
  if (rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  const wLo = cope ? cope.lo : -bp.depth / 2 + bp.tf + (bp.r || 0), wHi = cope ? cope.hi : -wLo, clearDepth = wHi - wLo;
  if (gd && !full && (vt + len_ / 2 > gd.hi + 1e-6 || vt - len_ / 2 < gd.lo - 1e-6)) problems.push(t('conn.warn.gd-tab-fit', { l: num(len_), clear: num(gd.hi - gd.lo) }));
  if (full && (vt + len_ / 2 > gHi + 1e-6 || vt - len_ / 2 < gLo - 1e-6)) problems.push(t('conn.warn.gd-tab-fit', { l: num(len_), clear: num(gHi - gLo) }));
  if (vt + len_ / 2 > wHi + 1e-6 || vt - len_ / 2 < wLo - 1e-6) problems.push(t('conn.warn.st-tab-deep', { l: num(len_), clear: num(clearDepth) }));
  // the near corner of a sloped beam's end is in among the column's flanges, where the plate is tall: it must miss the beam's fillets
  if (out === 2 && tall && plumb && p.baseH / 2 * cosA > clearDepth / 2) problems.push(t('conn.warn.st-base-fillet', { h: num(p.baseH), max: num(Math.floor(clearDepth / cosA)) }));
  const eBeam = plumb ? nearest - setback : p.eh - setback + sFace + ext;
  if (eBeam < 1.5 * d0) problems.push(t('conn.warn.st-beam-edge', { e: num(eBeam) }));
  if (onWeb && !gd && !reach && bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
  if (!onWeb && p.tp > cp.bf) problems.push(t('conn.warn.plate-wide'));
  const skew = Math.acos(Math.min(1, dot(awayH, n))) * 180 / Math.PI, slope = Math.asin(Math.min(1, Math.abs(dir[2]))) * 180 / Math.PI;
  return {
    setbacks: [{ member: conn.beam, end: conn.end, by: setback }],
    ...(cope ? { cuts: cope.cuts.map((c) => ({ ...c, member: conn.beam })) } : {}),
    plates: [plate], holes, bolts,
    welds: [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, plate.key], length: full ? 2 * (pHi - pLo - 2 * clip) + 4 * (base - clip) : 2 * (pHi - pLo), where: t('conn.weld.tab'), both: true, ...(moment ? { moment: true, ...(p.weld ? {} : { pending: true }) } : {}) }],
    problems: [...new Set(problems)],
    info: { face: onWeb ? 'web' : 'flange', skew, slope, ...(gd ? { girder: coped ? 'coped' : reach ? 'reach' : 'clear' } : {}) },
  };
}

/**
 * Clip angles: one or two angles along the beam web, one leg on the web and the other on the column face. Both angles of a pair are
 * the same piece: the second is the first turned half round about the beam's axis.
 */
export function buildClipAngles(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column), p = conn.params;
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I') return { problems: [t('conn.err.ca-beam-i')] };
  if (C.profile.kind !== 'I') return { problems: [t('conn.err.ca-column-i')] };
  if (p.seat === 1) return buildSeat(conn, p, B, C);
  let a = null;
  try { a = getProfile(p.angle); } catch { a = null; }
  if (!a || a.kind !== 'L') return { problems: [t('conn.err.ca-angle', { name: String(p.angle) })] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const dir = norm(sub(O, N)), S = supportFace(conn, B, C, dir);
  if (S.error) return { problems: [t(S.error)] };
  const bp = B.profile, cp = C.profile, V = B.frame.v, { onWeb, girder: gd } = S;
  // a level beam, or one that slopes: square to the support in plan and upright either way. The angles stand plumb on the support, so on a
  // slope the bolt rows are plumb too, the same heights at the support and in the web
  const n = S.n, cosA = dot(dir, n), level = Math.abs(N[2] - O[2]) <= TOL, rise = level ? 0 : dir[2] / cosA;
  if (dot(norm([dir[0], dir[1], 0]), n) < 0.9999 || Math.abs(B.frame.u[2]) > 1e-6 || V[2] < 0.5) return { problems: [t('conn.err.ca-square')] };
  if (!level && gd && (gd.hitTop || gd.hitBottom)) return { problems: [t('conn.err.gd-cope-level')] };
  const face = S.off, faceName = onWeb ? 'web' : dot(dir, C.frame.v) > 0 ? 'top' : 'bottom', tCol = onWeb ? cp.tw : cp.tf;
  const cope = gd && (gd.hitTop || gd.hitBottom) ? copesAt(conn, B, S, dir, face + p.gap, p.gap) : null, wLo = cope ? cope.lo : -bp.d / 2 + bp.tf + (bp.r || 0), wHi = cope ? cope.hi : -wLo, ev = p.ev + (cope ? (wLo + wHi) / 2 : 0);   // coped: centered on the web that is left
  // h out from the support's middle along its normal, u across, z above the beam's center line where the web's bolts are (level: as it was)
  const zc = N[2] + B.voff * V[2] + (face + p.gWeb - B.voff * dot(V, n)) * rise;
  const at = (h, u, z) => { const q = add(N, add(mul(n, h), mul(B.frame.u, u))); return [q[0], q[1], zc + z]; };
  // the leg along the section's v is the long one: on the beam web, or on the column when legs is 1
  const long = a.h ?? a.b, onBeam = p.legs ? a.b : long, onCol = p.legs ? long : a.b, w2 = bp.tw / 2, sides = p.sides === 1 ? [1] : [1, -1];
  const rows = Math.max(1, Math.round(p.rows)), L = (rows - 1) * p.pitch + 2 * p.edge, vs = Array.from({ length: rows }, (_, i) => ev + ((rows - 1) / 2 - i) * p.pitch);
  const plates = [], holes = [], bolts = [], welds = [], problems = [];
  const sl = slotCheck(p.colWeld ? 0 : p.slotCol, p.hole, p.boltD, p.slotUp ? p.edge : onCol - p.gCol, p.slotUp ? onCol - p.gCol : p.edge, num);
  if (sl.run && p.slotUp && rows > 1 && p.pitch <= p.slotCol) problems.push(t('conn.warn.slot-meet', { l: num(p.slotCol), pitch: num(p.pitch) }));
  for (const w of sl.warn) problems.push(t(...w));
  sides.forEach((sg, i) => {
    const key = conn.id + '.angle' + (i + 1), out = mul(B.frame.u, sg), [u, v] = p.legs ? [n, out] : [out, n], x = cross(u, v);   // the section's own axes, heel at their lower ends
    const c = at(face + onBeam / 2, sg * (w2 + onCol / 2), ev), start = sub(c, mul(x, L / 2)), end = add(c, mul(x, L / 2)), f0 = frame(start, end, 0);
    plates.push({ key, type: 'angle', ifc: 'IfcMember', role: t('conn.role.clipangle'), profileName: a.name, material: p.plateGrade || 'A36', start, end, rotation: Math.atan2(dot(u, f0.v), dot(u, f0.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.beam });
    for (const z of vs) {
      if (!p.webWeld) holes.push({ target: key, world: at(face + p.gWeb, sg * (w2 + a.t / 2), z), face: p.legs ? 'bottom' : 'web', d: p.hole });
      if (p.colWeld) continue;
      const s0 = sg * (w2 + p.gCol);
      holes.push({ target: key, world: at(face + a.t / 2, s0, z), face: p.legs ? 'web' : 'bottom', d: p.hole, ...(sl.run ? { slot: { run: sl.run, dir: p.slotUp ? [0, 0, 1] : B.frame.u } } : {}) }, { target: conn.column, world: at(face, s0, z), face: faceName, d: p.hole });
      const grip = a.t + tCol;
      bolts.push({ conn: conn.id, d: p.boltD, length: ceil5(grip + p.allowance), grip, grade: p.grade, head: at(face + a.t, s0, z), axis: mul(n, -1), kind: 'BOLT' });
    }
    if (p.webWeld) welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.beam, key], length: L + 2 * (onBeam - p.gap), where: t('conn.weld.clipangle') });
    // on site: one fillet down the outer edge of the leg on the column, as long as the angle (returns at its ends are not counted); toe: its middle,
    // edge and face: the thickness of that leg and of the column's flange or web under it, for the size limits (constructability.js)
    if (p.colWeld) welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, key], length: L, where: t('conn.weld.clipangle-site'), site: true, toe: at(face, sg * (w2 + onCol), ev), edge: a.t, face: tCol });
  });
  if (!p.webWeld) for (const z of vs) {
    const grip = bp.tw + a.t * sides.length;
    holes.push({ target: conn.beam, world: at(face + p.gWeb, 0, z), face: 'web', d: p.hole });
    bolts.push({ conn: conn.id, d: p.boltD, length: ceil5(grip + p.allowance), grip, grade: p.grade, head: at(face + p.gWeb, w2 + a.t, z), axis: mul(B.frame.u, -1), kind: 'BOLT', shop: true });   // shop: put in before the beam leaves
  }
  // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for the other connections). Sizes of the fillets: constructability.js (AISC 360-16)
  const d0 = p.hole, low = (e, code) => { if (e < enEdge(1.2, p.boltD, d0)) problems.push(t(code, { e: num(e), min: num(1.2 * d0) })); };
  if (!p.webWeld || !p.colWeld) low(p.edge, 'conn.warn.e1');
  if (!p.colWeld) low(onCol - p.gCol, 'conn.warn.ca-col-edge');
  if (!p.webWeld) { low(onBeam - p.gWeb, 'conn.warn.ca-web-edge'); low(p.gWeb - p.gap, 'conn.warn.st-beam-edge'); }
  if ((!p.webWeld || !p.colWeld) && rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  // on a slope the web's flat part is taller measured plumb, and the angle's far corners ride up and down it
  const cosS = V[2], ride = Math.abs(rise) * Math.max(onBeam - p.gWeb, p.gWeb);
  const clear = (wHi - wLo) / cosS, half = w2 + p.gCol;
  if (gd && (ev + L / 2 > gd.hi + 1e-6 || ev - L / 2 < gd.lo - 1e-6)) problems.push(t('conn.warn.gd-tab-fit', { l: num(L), clear: num(gd.hi - gd.lo) }));
  if (ev + L / 2 + ride > wHi / cosS + 1e-6 || ev - L / 2 - ride < wLo / cosS - 1e-6) problems.push(t('conn.warn.ca-deep', { l: num(L), clear: num(clear) }));
  // a nut or head 1.7 d across flats, and the angle's fillet about as big as its thickness
  for (const [g, on] of [[p.gCol - sl.run / 2, !p.colWeld], [p.gWeb, !p.webWeld]]) if (on && g - 0.85 * p.boltD < 2 * a.t) problems.push(t('conn.warn.ca-heel', { g: num(g), min: num(2 * a.t + 0.85 * p.boltD) }));
  if (gd) { /* the girder's web is as wide as it is long: room to the sides is its own business */ } else if (onWeb) {
    const room = cp.d - 2 * cp.tf - 2 * (cp.r || 0), need = 2 * (w2 + onCol);
    if (need > room + 1e-6) problems.push(t('conn.warn.ca-wide', { w: num(need), clear: num(room) }));
    else if (p.colWeld && 2 * (w2 + onCol + p.weld) > room + 1e-6) problems.push(t('conn.warn.ca-weld-wide', { w: num(2 * (w2 + onCol + p.weld)), clear: num(room) }));
    if (bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
  } else if (p.colWeld) {
    if (2 * (w2 + onCol + p.weld) > cp.bf + 1e-6) problems.push(t('conn.warn.ca-weld-flange', { w: num(2 * (w2 + onCol + p.weld)), bf: num(cp.bf) }));
  } else {
    if (half - d0 / 2 < cp.tw / 2 + (cp.r || 0)) problems.push(t('conn.warn.holes-web'));
    if (cp.bf / 2 - half < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.ca-flange-edge', { e: num(cp.bf / 2 - half), min: num(1.2 * d0) }));
  }
  // cut-back: every corner of the beam's end clear of the face by the gap (a plumb cut end: all of it as far out as the farthest corner)
  let setback = face + p.gap;
  if (!level) {
    let far = Infinity; setback = 0;
    for (const [cu, cv] of [[-bp.width / 2, -bp.depth / 2], [bp.width / 2, -bp.depth / 2], [bp.width / 2, bp.depth / 2], [-bp.width / 2, bp.depth / 2]]) {
      const by = (face + p.gap - dot(add(mul(B.frame.u, cu), mul(V, cv + B.voff)), n)) / cosA;
      setback = Math.max(setback, by); far = Math.min(far, by);
    }
    if (B.m.cuts?.some((c) => c.kind === 'plumb' && c.end === conn.end)) setback = far;
    // cut square to its slope, the end leans away from the plumb bolt row: the nearest hole says how much is left
    else if (!p.webWeld && Math.min(...vs.map((z) => dot(sub(at(face + p.gWeb, 0, z), N), dir))) - setback < 1.2 * d0) problems.push(t('conn.warn.ca-slope-edge'));
  }
  if (p.colWeld && !gd) {   // the angles' middle is at zc + ev, plumb; a girder's web holds them between its flanges (gd-tab-fit above)
    const mid = zc + ev, z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
    if (mid + L / 2 > z1 + TOL || mid - L / 2 < z0 - TOL) problems.push(t('conn.warn.ca-weld-off'));
  }
  if (p.colWeld && L < 4 * p.weld - 1e-6) problems.push(t('conn.warn.ca-weld-short', { l: num(L), w: num(p.weld), min: num(4 * p.weld) }));   // the shortest fillet, AISC 360-16 J2.2b(c), as in frame/frame-weld.js
  return { setbacks: [{ member: conn.beam, end: conn.end, by: setback }], ...(cope ? { cuts: cope.cuts.map((c) => ({ ...c, member: conn.beam })) } : {}), plates, holes, bolts, welds, problems: [...new Set(problems)], info: { face: onWeb ? 'web' : 'flange', skew: 0, ...(level ? {} : { slope: Math.atan2(dir[2], Math.hypot(dir[0], dir[1])) * 180 / Math.PI }), ...(gd ? { girder: cope ? 'coped' : 'clear' } : {}) } };
}

/**
 * Flange plates: the beam's two flanges bolted to plates that are shop-welded to the column, its web to a shear tab (buildShearTab).
 * The beam can slope; in plan it is square to the column. The plates lie on the outside of the flanges. At a column's flange they are straight, as wide
 * as at the bolts; at its web they are as wide as the column is clear between its flanges, with the corners at the web clipped for the fillets, and
 * narrow from the flange tips out to the beam.
 */
export function buildMoment(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column), p = conn.params;
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I' || C.profile.kind !== 'I') return { problems: [t('conn.err.mo-kind')] };
  const tab = buildShearTab(conn, ctx);
  if (!tab.plates) return tab;
  const N = B.m[conn.end], dir = norm(sub(conn.end === 'start' ? B.m.end : B.m.start, N)), plan = norm([dir[0], dir[1], 0]), S = columnFace(C, plan, C.voff), bp = B.profile, cp = C.profile;
  const cos = dot(dir, S.n), U = B.frame.u, V = B.frame.v;
  if (S.onWeb && C.voff) return { problems: [t('conn.err.mo-beside')] };   // its web is not where the beam's line ends
  if (cos < 0.866 || dot(plan, S.n) < 0.9999 || Math.abs(U[2]) > 1e-3 || V[2] < 0) return { problems: [t('conn.err.mo-square')] };
  const at = (s, u, v) => add(N, add(mul(dir, s), add(mul(U, u), mul(V, v + B.voff))));
  const G = grooveOf(p, 'fp', p.fpT), { root } = G, grooved = G.cjp || G.pjp;   // a beveled edge stands off the column by its root opening
  const tips = cp.bf / 2 - S.off, clear = cp.d - 2 * cp.tf, W = S.onWeb ? Math.floor((clear - 2 * root) * 10 + 1e-6) / 10 : p.fpW, clip = S.onWeb ? Math.min(p.fpClip || Math.ceil((cp.r || 0) + 5), tips - 1) : 0;
  // At a sloped beam the plates turn with it: each is cut square and its nearest corner touches the column. The two stay one piece, so the
  // bolts are as far from the start of one as of the other; fpFirst is kept at the flange whose bolts come nearer to its end.
  const lean = dot(V, S.n), starts = (sg) => (S.off + root + p.fpT / 2 * Math.abs(lean) - (sg * (bp.d + p.fpT) / 2 + B.voff) * lean) / cos;
  const rows = Math.max(1, Math.round(p.fpRows)), first = tab.setbacks[0].by - Math.min(starts(1), starts(-1)) + p.fpFirst, L = root + first + (rows - 1) * p.fpPitch + p.fpEdge;   // first from the plate's start, L from the column's face
  if (S.onWeb && L < tips + 1) return { problems: [t('conn.err.mo-short')] };
  const problems = [...tab.problems], plates = [...tab.plates], holes = [...tab.holes], bolts = [...tab.bolts], welds = [...tab.welds];
  const w = Math.min(p.fpW, W) / 2, h = W / 2, grip = p.fpT + bp.tf, length = p.fpL || ceil5(grip + p.allowance), d2 = bp.d / 2;
  for (const sg of [1, -1]) {
    const key = conn.id + (sg > 0 ? '.top' : '.bottom'), v = sg * (d2 + p.fpT / 2), s0 = starts(sg), c0 = at(s0, 0, v), c1 = at(s0 + L - root, 0, v), f0 = frame(c0, c1, 0);
    const plate = { key, role: t(sg > 0 ? 'conn.role.mo-top' : 'conn.role.mo-bottom'), profileName: plateName(p.fpT, W), material: p.plateGrade || 'A36',
      start: c0, end: c1, rotation: Math.atan2(-dot(V, f0.u), dot(V, f0.v)) * 180 / Math.PI, position: 'middle', attachTo: conn.column };
    if (S.onWeb) plate.outline = { pts: [[0, clip - h], [clip, -h], [tips - root, -h], [L - root, -w], [L - root, w], [tips - root, h], [clip, h], [0, h - clip]] };
    // the outer faces are cut, so the two plates are one piece
    if (G.bevel && (G.cjp || G.depth)) plate.preps = (S.onWeb ? [1, 5, 7] : [3]).map((edge, i) => ({ id: 'g' + (i + 1), edge, type: G.dbl ? 'double-bevel' : 'bevel', angle: G.bevel, land: G.land, gap: root, side: sg > 0 ? 'near' : 'far' }));
    plates.push(plate);
    for (let i = 0; i < rows; i++) for (const e of [1, -1]) {
      const s = s0 + first + i * p.fpPitch, u = e * p.fpGauge / 2;
      holes.push({ target: key, world: at(s, u, v), face: 'plate', d: p.fpHole }, { target: conn.beam, world: at(s, u, sg * (d2 - bp.tf / 2)), face: sg > 0 ? 'top' : 'bottom', d: p.fpHole });
      bolts.push({ conn: conn.id, d: p.fpD, length, grip, grade: p.fpGrade, head: at(s, u, sg * (d2 + p.fpT)), axis: mul(V, -sg), kind: 'BOLT' });
    }
    const along = S.onWeb ? W - 2 * clip + 2 * (tips - root - clip) : W, base = { conn: conn.id, between: [conn.column, key], moment: true };   // one side of the plate, along the column
    welds.push(grooved ? { ...base, ...G.weld, length: along, where: t(S.onWeb ? 'conn.weld.mo-web-cjp' : 'conn.weld.mo-cjp'), open: mul(V, sg) }
      : { ...base, kind: 'fillet', size: p.fpWeld, length: 2 * along, where: t(S.onWeb ? 'conn.weld.mo-web' : 'conn.weld.mo'), both: true, ...(p.fpWeld ? {} : { pending: true }) });
  }
  const d0 = p.fpHole, low = (e, code) => { if (e < enEdge(1.2, p.fpD, d0)) problems.push(t(code, { e: num(e), min: num(1.2 * d0) })); };
  low(p.fpEdge, 'conn.warn.mo-end'); low(p.fpFirst, 'conn.warn.mo-beam-end'); low((p.fpW - p.fpGauge) / 2, 'conn.warn.mo-side'); low((bp.bf - p.fpGauge) / 2, 'conn.warn.mo-flange');
  if (rows > 1 && p.fpPitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.fpPitch), min: num(2.2 * d0) }));
  if (p.fpGauge / 2 - 0.85 * p.fpD < bp.tw / 2 + (bp.r || 0)) problems.push(t('conn.warn.mo-gauge', { g: num(p.fpGauge) }));
  if (!S.onWeb && p.fpW > cp.bf + 1e-6) problems.push(t('conn.warn.plate-wide'));
  if (S.onWeb && p.fpW > W) problems.push(t('conn.warn.web-plate-wide', { w: num(p.fpW), clear: num(W) }));
  grooveProblems(p, 'fp', G, p.fpT, problems);
  // the plate on the web stands between the two flange plates
  const tabHigh = Math.max((Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge + Math.abs(p.ev + p.lift), p.out > 0 && S.onWeb ? p.baseH / 2 : 0);
  const wedge = p.fpT * Math.abs(lean) / cos;
  if (wedge > 5) problems.push(t('conn.warn.mo-wedge', { gap: num(wedge) }));
  if (tabHigh > (d2 - 1) / cos) problems.push(t('conn.warn.mo-tab'));
  return { ...tab, plates, holes, bolts, welds, problems: [...new Set(problems)] };
}

/** A seated beam: a seat angle under the bottom flange and a top angle on the top flange, each bolted to the column and the beam. */
function buildSeat(conn, p, B, C) {
  const ang = (name) => { try { const a = getProfile(name); return a.kind === 'L' ? a : null; } catch { return null; } };
  const sa = ang(p.seatAngle), ta = ang(p.topAngle);
  if (!sa || !ta) return { problems: [t('conn.err.ca-angle', { name: String(!sa ? p.seatAngle : p.topAngle) })] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const dir = norm(sub(O, N)), S = supportFace(conn, B, C, dir);
  if (S.error) return { problems: [t(S.error)] };
  if (S.girder) return { problems: [t('conn.err.seat-girder')] };
  const bp = B.profile, cp = C.profile, V = B.frame.v, U = B.frame.u, { onWeb } = S;
  if (Math.abs(N[2] - O[2]) > TOL || dot(dir, S.n) < 0.9999 || Math.abs(V[2] - 1) > 1e-6) return { problems: [t('conn.err.ca-square')] };
  const face = S.off, faceName = onWeb ? 'web' : dot(dir, C.frame.v) > 0 ? 'top' : 'bottom', tCol = onWeb ? cp.tw : cp.tf;
  const at = (s, u, v) => add(N, add(mul(dir, s), add(mul(U, u), mul(V, v + B.voff))));
  const d2 = bp.d / 2, d0 = p.hole, g = p.seatG, rows = p.seatRows === 2 ? 2 : 1;
  const gB = Math.floor(Math.min(p.seatGauge, bp.bf - 3 * d0) / 5) * 5;   // across the beam's flange: as at the column, or less on a narrow flange
  const plates = [], holes = [], bolts = [], welds = [], problems = [];
  const bolt = (head, axis, grip, extra = {}) => bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head, axis, kind: 'BOLT', ...extra });
  // sg -1 the seat, under the bottom flange, its long leg down the column; sg 1 the top angle, on the top flange, its leg up the column
  for (const [sg, a, len, name] of [[-1, sa, p.seatLen, 'seat'], [1, ta, p.topLen, 'top']]) {
    const key = conn.id + '.' + name, long = a.h ?? a.b, short = a.b, v = mul(V, sg), u = dir, x = cross(u, v);   // section axes: its u leg along the beam, v leg on the column
    const c = at(face + short / 2, 0, sg * (d2 + long / 2)), start = sub(c, mul(x, len / 2)), end = add(c, mul(x, len / 2)), f0 = frame(start, end, 0);
    plates.push({ key, type: 'angle', ifc: 'IfcMember', role: t(sg < 0 ? 'conn.role.seat' : 'conn.role.top-angle'), profileName: a.name, material: p.plateGrade || 'A36', start, end, rotation: Math.atan2(dot(u, f0.v), dot(u, f0.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.column });
    const across = sg < 0 ? p.seatGauge : gB, n = sg < 0 ? rows : 1;
    for (let r = 0; r < n; r++) for (const e of [-1, 1]) {   // in the column: its leg, the column's flange or web
      const z = sg * (d2 + g + r * p.pitch), w = e * across / 2;
      holes.push({ target: key, world: at(face + a.t / 2, w, z), face: 'web', d: d0 }, { target: conn.column, world: at(face, w, z), face: faceName, d: d0 });
      bolt(at(face + a.t, w, z), mul(dir, -1), a.t + tCol);
    }
    const sl = slotCheck(p.slotSeat, d0, p.boltD, short - g, (len - gB) / 2, num);
    for (const w of sl.warn) problems.push(t(...w));
    for (const e of [-1, 1]) {   // in the beam's flange
      const s0 = face + g, w = e * gB / 2;
      holes.push({ target: key, world: at(s0, w, sg * (d2 + a.t / 2)), face: 'bottom', d: d0, ...(sl.run ? { slot: { run: sl.run, dir } } : {}) }, { target: conn.beam, world: at(s0, w, sg * (d2 - bp.tf / 2)), face: sg < 0 ? 'bottom' : 'top', d: d0 });
      bolt(at(s0, w, sg * (d2 + a.t)), mul(V, -sg), a.t + bp.tf, { shop: false });
    }
    const low = (e, what) => { if (e < 1.2 * d0) problems.push(t('conn.warn.seat-edge', { what, e: num(e), min: num(1.2 * d0) })); };
    const word = t(sg < 0 ? 'conn.role.seat' : 'conn.role.top-angle').toLowerCase();
    low(long - g - (n - 1) * p.pitch, word); low(short - g, word); low((len - Math.max(across, gB)) / 2, word);
    if (g - sl.run / 2 - 0.85 * p.boltD < 2 * a.t) problems.push(t('conn.warn.ca-heel', { g: num(g - sl.run / 2), min: num(2 * a.t + 0.85 * p.boltD) }));
    if (sg < 0 && p.seatStiff === 1) {
      // a stiffened seat: a plate in the beam web's plane, fitted between the seat's legs, its corner at the heel clipped, a short flat at the
      // toe and at the foot; welded to both legs on both sides, in the shop. It ships with the column, as the seat does
      const tS = p.seatStT, W = Math.floor(short - a.t + 1e-6), H = Math.floor(long - a.t + 1e-6),   // whole mm, a hair short of the legs' ends
        c = Math.max(10, ceil5(a.t)), f = 10, vm = -(d2 + a.t + H / 2);
      if (!(tS > 0) || W < c + f + 5 || H < c + f + 5) problems.push(t('conn.warn.seat-stiff-small'));
      else {
        const ws = at(face + a.t, 0, vm), we = at(face + a.t + W, 0, vm), wf = frame(ws, we, 0), sk = conn.id + '.sst';
        plates.push({ key: sk, role: t('conn.role.seat-stiff'), profileName: plateName(tS, H), material: p.plateGrade || 'A36', start: ws, end: we,
          rotation: Math.atan2(dot(V, wf.v), dot(V, wf.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.column,
          outline: { pts: [[0, H / 2 - c, 0], [c, H / 2, 0], [W, H / 2, 0], [W, H / 2 - f, 0], [f, -H / 2, 0], [0, -H / 2, 0]] } });
        welds.push({ conn: conn.id, kind: 'fillet', size: p.seatStWeld, between: [key, sk], length: 2 * (W - c) + 2 * (H - c), where: t('conn.weld.seat-stiff'), both: true, told: true });
        if (p.seatStWeld > tS + 1e-6) problems.push(t('conn.warn.cst-weld', { weld: num(p.seatStWeld), t: num(tS) }));
        // the nuts on the seat's legs, either side of the plate, need room past it and its welds
        if (Math.min(across, gB) / 2 - 1.1 * p.boltD < tS / 2 + p.seatStWeld - 1e-6) problems.push(t('conn.warn.seat-stiff-bolts', { g: num(Math.min(across, gB)), t: num(tS) }));
      }
    }
  }
  if (p.seatG - p.gap < 1.2 * d0) problems.push(t('conn.warn.st-beam-edge'));
  if (gB < 2.4 * d0 || (bp.bf - gB) / 2 < 1.2 * d0) problems.push(t('conn.warn.seat-flange', { g: num(gB), bf: num(bp.bf) }));
  if (onWeb) { const room = cp.d - 2 * cp.tf - 2 * (cp.r || 0); if (Math.max(p.seatLen, p.topLen) > room + 1e-6) problems.push(t('conn.warn.ca-wide', { w: num(Math.max(p.seatLen, p.topLen)), clear: num(room) })); }
  else if ((cp.bf - p.seatGauge) / 2 < 1.2 * d0 || p.seatGauge / 2 - d0 / 2 < cp.tw / 2 + (cp.r || 0)) problems.push(t('conn.warn.seat-col', { g: num(p.seatGauge), bf: num(cp.bf) }));
  return { setbacks: [{ member: conn.beam, end: conn.end, by: face + p.gap }], plates, holes, bolts, welds, problems: [...new Set(problems)], info: { face: onWeb ? 'web' : 'flange', skew: 0, seat: true, stiffened: p.seatStiff === 1 } };
}

/** Column base plate with four anchor rods, and (0.4 D20) a grout gap, stiffeners, a shear lug and plate washers. */
export function buildBasePlate(conn, ctx) {
  const C = ctx.parts.get(conn.column);
  const p = conn.params;
  if (!C) return { problems: [t('conn.err.column-missing')] };
  if (!isVertical(C.m)) return { problems: [t('conn.err.bp-vertical')] };
  const bottomEnd = C.m.start[2] <= C.m.end[2] ? 'start' : 'end';
  const Bn = C.m[bottomEnd];
  const fc = C.frame;
  const cv = norm([fc.v[0], fc.v[1], 0]), cu = norm([fc.u[0], fc.u[1], 0]);
  const zc = Bn[2] + p.tp / 2;
  const s = add(add(Bn, mul(cv, -p.length / 2)), [0, 0, p.tp / 2]), e = add(add(Bn, mul(cv, p.length / 2)), [0, 0, p.tp / 2]);
  // plate x runs along the column depth; its u must be the column's u (or −u): rotation 0 gives u = Z × x
  const plate = { key: conn.id + '.plate', role: t('conn.role.baseplate'), profileName: 'PL' + num(p.tp) + 'x' + num(p.width), material: p.plateGrade || 'A36',
    start: [s[0], s[1], zc], end: [e[0], e[1], zc], rotation: 0, position: 'middle', attachTo: conn.column };
  const holes = [], bolts = [];
  const grout = p.grout || 0;
  const rodLen = p.embed + grout + p.tp + p.projection;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const pt = add(add(Bn, mul(cv, a * p.sx / 2)), mul(cu, b * p.sy / 2));
    holes.push({ target: plate.key, world: [pt[0], pt[1], zc], face: 'plate', d: p.hole });
    bolts.push({ conn: conn.id, d: p.rodD, length: rodLen, grip: p.tp, grade: p.grade, head: [pt[0], pt[1], Bn[2] + p.tp + p.projection], axis: [0, 0, -1], kind: 'ANCHORBOLT', proj: p.projection });   // proj: the rod's top above the plate (view3d.js: its washer and nut)
  }
  const problems = [];
  const cp = C.profile, d0 = p.hole;
  if (p.fJoint && cp.kind !== 'I') problems.push(t('conn.warn.f-joint-i'));
  const G = (p.fJoint === 1 || p.fJoint === 2) && cp.kind === 'I' ? flangeGrooves(conn, p, conn.column, plate.key, cp, (sg) => mul(cv, sg), 'conn.weld.bp-flange', problems) : null;
  const plates = [plate], welds = G ? G.welds : [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, plate.key], length: cp.perimeter, where: t('conn.weld.column-base'), allRound: true }];
  const top = Bn[2] + p.tp;
  // stiffeners: vertical plates on the base plate, from the column face out to the plate edge
  if (p.stiffeners === 2 || p.stiffeners === 4) {
    const hd = cp.depth / 2, hw = cp.kind === 'I' || cp.kind === 'C' ? cp.tw / 2 : cp.width / 2;
    const runs = [[cv, hd, p.length / 2], [mul(cv, -1), hd, p.length / 2]];
    if (p.stiffeners === 4) runs.push([cu, hw, p.width / 2], [mul(cu, -1), hw, p.width / 2]);
    runs.forEach(([dir, from, to], i) => {
      if (to - from < 20) { problems.push(t('conn.warn.stiff-room')); return; }
      const a = add(Bn, mul(dir, from)), b = add(Bn, mul(dir, to)), z = top + p.stiffH / 2;
      const st = { key: conn.id + '.st' + (i + 1), role: t('conn.role.stiffener'), profileName: 'PL' + num(p.stiffT) + 'x' + num(p.stiffH), material: p.plateGrade || 'A36',
        start: [a[0], a[1], z], end: [b[0], b[1], z], rotation: 90, position: 'middle', attachTo: conn.column };
      plates.push(st);
      welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, st.key], length: 2 * (p.stiffH + (to - from)), where: t('conn.weld.stiffener'), both: true });
    });
  } else if (p.stiffeners) problems.push(t('conn.warn.stiff-count'));
  // shear lug: a vertical plate under the base plate, in line with the column depth
  if (p.lugD > 0) {
    const a = add(Bn, mul(cv, -p.lugW / 2)), b = add(Bn, mul(cv, p.lugW / 2)), z = Bn[2] - p.lugD / 2;
    const lug = { key: conn.id + '.lug', role: t('conn.role.lug'), profileName: 'PL' + num(p.lugT) + 'x' + num(p.lugD), material: p.plateGrade || 'A36',
      start: [a[0], a[1], z], end: [b[0], b[1], z], rotation: 90, position: 'middle', attachTo: conn.column };
    plates.push(lug);
    welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, lug.key], length: 2 * (p.lugW + p.lugT), where: t('conn.weld.lug'), allRound: true });
    if (p.lugD <= grout + 1e-6) problems.push(t('conn.warn.lug-grout', { d: num(p.lugD), g: num(grout) }));
    if (p.lugW > p.length || p.lugT > p.width) problems.push(t('conn.warn.lug-big'));
  }
  // plate washers (loose: shipped with the column, not welded — DG1 2.6)
  if (p.washers) {
    const row = dg1Row(p.rodD);
    const ws = p.washerSize || row?.washer, wt = p.washerT || row?.washerT;
    if (!ws || !wt) problems.push(t('conn.warn.washer-size'));
    else {
      bolts.forEach((bt, i) => {
        const c0 = [bt.head[0], bt.head[1]], z = top + wt / 2;
        const w = { key: conn.id + '.w' + (i + 1), role: t('conn.role.washer'), profileName: 'PL' + num(wt) + 'x' + num(ws), material: p.plateGrade || 'A36',
          start: [c0[0] - cv[0] * ws / 2, c0[1] - cv[1] * ws / 2, z], end: [c0[0] + cv[0] * ws / 2, c0[1] + cv[1] * ws / 2, z], rotation: 0, position: 'middle', attachTo: conn.column, loose: true };
        plates.push(w);
        holes.push({ target: w.key, world: [c0[0], c0[1], z], face: 'plate', d: p.rodD + 25.4 / 16 });
      });
      if (row && !p.washerSize && ws < p.hole + 1e-6) problems.push(t('conn.warn.washer-hole'));
      if (p.projection < wt + p.rodD) problems.push(t('conn.warn.washer-projection', { min: num(wt + p.rodD) }));
    }
  }
  if ((p.length - p.sx) / 2 < 1.2 * d0 || (p.width - p.sy) / 2 < 1.2 * d0) problems.push(t('conn.warn.rod-edge', { min: num(1.2 * d0) }));
  if (p.sx / 2 - d0 / 2 < cp.depth / 2 && p.sy / 2 - d0 / 2 < cp.width / 2) problems.push(t('conn.warn.rods-inside'));
  if (p.length < cp.depth || p.width < cp.width) problems.push(t('conn.warn.plate-small'));
  return { ...(G ? { bevels: [{ member: conn.column, end: bottomEnd, groove: G.bevel }] } : {}), setbacks: [{ member: conn.column, end: bottomEnd, by: p.tp }], plates, holes, bolts, welds, problems: [...new Set(problems)] };
}

/** Bolted splice with flange and web cover plates (0.4 D21). */
export function buildSplice(conn, ctx) {
  const A = ctx.parts.get(conn.a), B = ctx.parts.get(conn.b);
  const p = conn.params;
  if (!A || !B) return { problems: [t('conn.err.part-missing')] };
  if (A.profile.kind !== 'I' || B.profile.kind !== 'I') return { problems: [t('conn.err.sp-i')] };
  const ap = A.profile, bpf = B.profile;
  // two sizes of one depth series (a lighter column over a heavier one): on each side the flange plate bears on the flange that stands out
  // further and the other piece is packed up to it; the web plates bear on the bigger web, with fillers on both sides of the other
  if (Math.abs(ap.d - bpf.d) > SPLICE_DEPTH_MAX) return { problems: [t('conn.err.sp-depths', { max: num(SPLICE_DEPTH_MAX) })] };
  const bfMin = Math.min(ap.bf, bpf.bf), twMax = Math.max(ap.tw, bpf.tw);
  const tenth = (v) => Math.round(v * 10) / 10, fillW = (q) => tenth((twMax - q.tw) / 2);   // a filler to 0.1 mm, as its plate's name gives it
  const J = A.m[conn.aEnd];
  const ax = A.frame.x, out_ = conn.aEnd === 'end' ? ax : mul(ax, -1);          // from a, across the joint, into b
  const bAx = B.frame.x;
  if (Math.abs(dot(ax, bAx)) < 0.9999) return { problems: [t('conn.err.sp-line')] };
  const bNear = dot(sub(B.m.start, J), out_) < dot(sub(B.m.end, J), out_) ? 'start' : 'end';
  const dJ = sub(B.m[bNear], J);
  if (len(sub(dJ, mul(ax, dot(dJ, ax)))) > TOL || len(dJ) > 50) return { problems: [t('conn.err.sp-line')] };
  const problems = [];
  // b turned against a? (a channel's web side, a beam's top) — the section axes and the reference line must agree
  const alike = dot(A.frame.v, B.frame.v) >= 0.9999 && Math.sign(A.voff) === Math.sign(B.voff);
  if (!alike) problems.push(t('conn.warn.sp-turned'));
  const U = A.frame.u, V = A.frame.v;
  // b's middle above a's: two depths set out by top (or bottom) of steel are flush there, not on one middle. Not alike: all about a.
  const rise = alike ? B.voff - A.voff : 0;
  const mid = add(J, mul(out_, dot(dJ, out_) / 2));                                 // the middle of the joint
  const W = (s, u, v) => add(mid, add(mul(out_, s), add(mul(U, u), mul(V, v + A.voff))));
  const gap = p.jointGap;
  const setbacks = [{ member: conn.a, end: conn.aEnd, by: Math.max(0, gap / 2 - dot(dJ, out_) / 2) }, { member: conn.b, end: bNear, by: Math.max(0, gap / 2 - dot(dJ, out_) / 2) }];
  const plates = [], holes = [], bolts = [];
  const plateAlong = (key, role, t_, width, length, u, v, Wdir, s0 = -length / 2, on = conn.a) => {
    const c0 = W(s0, u, v), c1 = W(s0 + length, u, v);
    const f0 = frame(c0, c1, 0);
    const rot = Math.atan2(dot(Wdir, f0.v), dot(Wdir, f0.u)) * 180 / Math.PI;
    const pl = { key: conn.id + '.' + key, role, profileName: 'PL' + num(t_) + 'x' + num(width), material: p.plateGrade || 'A36', start: c0, end: c1, rotation: rot, position: 'middle', attachTo: on };
    plates.push(pl);
    return pl;
  };
  const faceOf = (part, normal) => (dot(normal, part.frame.v) > 0 ? 'top' : 'bottom');
  // flange plates: outside each flange, as wide as the flange, two gauge lines of bolts
  const nF = Math.max(1, Math.round(p.flangeRows));
  const LF = gap + 2 * (2 * p.flangeEdge + (nF - 1) * p.flangePitch);
  const gF = p.flangeGauge || bfMin - 80;
  const sideOf = (side) => (side < 0 ? { id: conn.a, part: A, q: ap, up: 0 } : { id: conn.b, part: B, q: bpf, up: rise });
  let thick = Math.max(fillW(ap), fillW(bpf));   // the thickest filler
  for (const sg of [1, -1]) {
    const reach = (side) => sideOf(side).q.d / 2 + sg * sideOf(side).up;   // from a's middle out to that piece's flange face
    const seat = Math.max(reach(-1), reach(1));   // the plate bears on the flange that stands out further
    const pl = plateAlong(sg > 0 ? 'ft' : 'fb', t(sg > 0 ? 'conn.role.sp-flange-top' : 'conn.role.sp-flange-bottom'), p.flangeT, bfMin, LF, 0, sg * (seat + p.flangeT / 2), U);
    for (const side of [-1, 1]) {
      const { id, part, q } = sideOf(side), own = reach(side), f = tenth(seat - own);
      // a filler under the plate on the piece whose flange stands back, from the joint's edge to the plate's end
      const fl = f >= FILLER_MIN ? plateAlong((sg > 0 ? 'ft' : 'fb') + (side < 0 ? 'a' : 'b'), t('conn.role.sp-filler'), f, bfMin, LF / 2 - gap / 2, 0, sg * (own + f / 2), U, side < 0 ? -LF / 2 : gap / 2, id) : null;
      if (fl) thick = Math.max(thick, f);
      const grip = q.tf + p.flangeT + (fl ? f : 0), bl = ceil5(grip + p.allowance);
      for (let i = 0; i < nF; i++) for (const gu of [-gF / 2, gF / 2]) {
        const sx = side * (gap / 2 + p.flangeEdge + i * p.flangePitch);
        holes.push({ target: id, world: W(sx, gu, sg * (own - q.tf / 2)), face: faceOf(part, mul(V, sg)), d: p.hole });
        holes.push({ target: pl.key, world: W(sx, gu, sg * (seat + p.flangeT / 2)), face: 'plate', d: p.hole });
        if (fl) holes.push({ target: fl.key, world: W(sx, gu, sg * (own + f / 2)), face: 'plate', d: p.hole });
        bolts.push({ conn: conn.id, d: p.boltD, length: bl, grip, grade: p.grade, head: W(sx, gu, sg * (seat + p.flangeT)), axis: mul(V, -sg), kind: 'BOLT' });
      }
    }
  }
  // web plates: both sides of the web, between the fillets of both pieces (vw: the middle of that clear height, from a's middle)
  const half = (q) => q.d / 2 - q.tf - (q.r || 0);
  const lo = Math.max(-half(ap), rise - half(bpf)), hi = Math.min(half(ap), rise + half(bpf)), clear = hi - lo, vw = (lo + hi) / 2;
  const nW = Math.max(1, Math.round(p.webRows)), cW = Math.max(1, Math.round(p.webCols));
  const HW = p.webH || Math.floor((clear - 20) / 5) * 5;
  const LW = gap + 2 * (2 * p.webEdge + (cW - 1) * p.webPitchX);
  const wps = [];
  for (const sg of [1, -1]) wps.push(plateAlong(sg > 0 ? 'w1' : 'w2', t('conn.role.sp-web'), p.webT, HW, LW, sg * (twMax / 2 + p.webT / 2), vw, V));
  for (const side of [-1, 1]) {
    const { id, q } = sideOf(side), f = fillW(q);
    const fls = f >= FILLER_MIN ? [1, -1].map((sg) => plateAlong('w' + (sg > 0 ? '1' : '2') + (side < 0 ? 'a' : 'b'), t('conn.role.sp-filler'), f, HW, LW / 2 - gap / 2, sg * (q.tw / 2 + f / 2), vw, V, side < 0 ? -LW / 2 : gap / 2, id)) : [];
    const gripW = q.tw + 2 * p.webT + (fls.length ? 2 * f : 0), blW = ceil5(gripW + p.allowance);
    for (let j = 0; j < cW; j++) for (let i = 0; i < nW; i++) {
      const sx = side * (gap / 2 + p.webEdge + j * p.webPitchX), v = vw + ((nW - 1) / 2 - i) * p.webPitch;
      holes.push({ target: id, world: W(sx, 0, v), face: 'web', d: p.hole });
      for (const [k, pl] of wps.entries()) holes.push({ target: pl.key, world: W(sx, (k === 0 ? 1 : -1) * (twMax / 2 + p.webT / 2), v), face: 'plate', d: p.hole });
      for (const [k, fl] of fls.entries()) holes.push({ target: fl.key, world: W(sx, (k === 0 ? 1 : -1) * (q.tw / 2 + f / 2), v), face: 'plate', d: p.hole });
      bolts.push({ conn: conn.id, d: p.boltD, length: blW, grip: gripW, grade: p.grade, head: W(sx, twMax / 2 + p.webT, v), axis: mul(U, -1), kind: 'BOLT' });
    }
  }
  // checks (warnings): EN 1993-1-8 Table 3.3 minimums, plates within the member
  const d0 = p.hole;
  for (const [e, name] of [[p.flangeEdge, 'flangeEdge'], [p.webEdge, 'webEdge']]) if (e < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.sp-edge', { name: t(PARAM_LABEL_KEYS[name]), e: num(e), min: num(1.2 * d0) }));
  if (nF > 1 && p.flangePitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.flangePitch), min: num(2.2 * d0) }));
  if (nW > 1 && p.webPitch < enMin(2.4, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.webPitch), min: num(2.4 * d0) }));
  if (cW > 1 && p.webPitchX < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.webPitchX), min: num(2.2 * d0) }));
  if (gF < enMin(2.4, d0)) problems.push(t('conn.warn.sp-gauge', { g: num(gF), min: num(2.4 * d0) }));
  if ((bfMin - gF) / 2 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.sp-gauge-edge', { e: num((bfMin - gF) / 2), min: num(1.2 * d0) }));
  if (gF / 2 - d0 / 2 < Math.max(ap.tw / 2 + (ap.r || 0), bpf.tw / 2 + (bpf.r || 0))) problems.push(t('conn.warn.sp-gauge-web'));
  // AISC 360 J5.2: a filler over 6 mm (1/4 in.) under bolts lowers their shear strength unless it is developed; the engineer decides
  if (thick > FILLER_THICK) problems.push(t('conn.warn.sp-filler', { t: num(thick) }));
  if (HW > clear + 1e-6) problems.push(t('conn.warn.sp-web-deep', { h: num(HW), clear: num(clear) }));
  if ((nW - 1) * p.webPitch + 2 * 1.2 * d0 > HW + 1e-6) problems.push(t('conn.warn.sp-web-rows'));
  return { setbacks, plates, holes, bolts, welds: [], problems: [...new Set(problems)] };
}

/** A convex ring cut to where side(point) is not negative. */
function clipHalf(ring, side) {
  const out = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], p = side(a), q = side(b);
    if (p >= 0) out.push(a);
    if (p * q < 0) out.push([a[0] + (b[0] - a[0]) * p / (p - q), a[1] + (b[1] - a[1]) * p / (p - q)]);
  });
  return out;
}
/** Is a tube's wall square to a gusset with normal n? A round one always is. */
const squareTo = (B, n) => B.profile.kind === 'CHS' || Math.abs(dot(B.frame.u, n)) > 0.999 || Math.abs(dot(B.frame.v, n)) > 0.999;
/** The plate in a tube's end: its rows and columns, how far it stands out of the tube, its width, and the least that goes through both walls with a weld outside them. */
function tubePlate(p, B, across) {
  const rows = Math.max(1, Math.round(p.bolts)), cols = Math.max(1, Math.round(p.tubeCols));
  const tubeB = Math.abs(dot(B.frame.u, across)) > 0.7 ? B.profile.width : B.profile.depth, least = tubeB + 2 * p.tubeWeld;
  return { rows, cols, least, w: p.tubeW || Math.max((cols - 1) * p.tubeGauge + 2 * p.braceEdge, ceil5(least)), ahead: p.braceEdge + (rows - 1) * p.bracePitch + p.tubeEnd };
}
/**
 * That plate, its weld and its bolts. at(x): the brace's axis, x from the tube's end into it; across: in the gusset's plane, square to
 * the brace; n: from the plate to the gusset; tg: the gusset's thickness, target its id.
 */
function boltTubePlate(conn, p, tb, { at, across, n, tg, target }) {
  const key = conn.id + '.plate', c0 = at(-tb.ahead), c1 = at(p.lap), f0 = frame(c0, c1, 0), holes = [], bolts = [], problems = [], grip = tg + p.tubeT;
  const plate = { key, role: t('conn.role.tube-plate'), profileName: plateName(p.tubeT, Math.round(tb.w * 100) / 100), material: p.plateGrade || 'A36', start: c0, end: c1,
    rotation: Math.atan2(-dot(n, f0.u), dot(n, f0.v)) * 180 / Math.PI, position: 'middle', attachTo: conn.brace };
  for (let i = 0; i < tb.rows; i++) for (let k = 0; k < tb.cols; k++) {
    const q = add(at(-p.tubeEnd - i * p.bracePitch), mul(across, (k - (tb.cols - 1) / 2) * p.tubeGauge));
    holes.push({ target: key, world: q, face: 'plate', d: p.hole }, { target, world: add(q, mul(n, grip / 2)), face: 'plate', d: p.hole });
    bolts.push({ conn: conn.id, d: p.boltD, length: ceil5(grip + p.allowance), grip, grade: p.grade, head: add(q, mul(n, p.tubeT / 2 + tg)), axis: mul(n, -1), kind: 'BOLT' });
  }
  const e = Math.min(p.braceEdge, (tb.w - (tb.cols - 1) * p.tubeGauge) / 2);
  if (e < enEdge(1.2, p.boltD, p.hole)) problems.push(t('conn.warn.gu-edge', { e: num(Math.max(0, e)), min: num(1.2 * p.hole) }));
  if (tb.rows > 1 && p.bracePitch < enMin(2.2, p.hole)) problems.push(t('conn.warn.pitch', { pitch: num(p.bracePitch), min: num(2.2 * p.hole) }));
  if (tb.cols > 1 && p.tubeGauge < enMin(2.4, p.hole)) problems.push(t('conn.warn.pitch', { pitch: num(p.tubeGauge), min: num(2.4 * p.hole) }));
  if (tb.w < tb.least - 1e-6) problems.push(t('conn.warn.gu-tube-narrow', { w: num(tb.w), min: num(tb.least) }));
  return { plate, holes, bolts, problems, weld: { conn: conn.id, kind: 'fillet', size: p.tubeWeld, between: [conn.brace, key], length: 4 * p.lap, where: t('conn.weld.tube-plate'), slot: { t: p.tubeT, lap: p.lap } } };
}
/** A tube's plate bolted to a plate that is already in the model (one that came with it, or one that two braces share). The brace stays as long as it is. */
function buildOnPlate(conn, p, B, S) {
  const nS = S.frame.v, d = norm(sub(conn.end === 'start' ? B.m.end : B.m.start, B.m[conn.end])), axis = add(B.m[conn.end], mul(B.frame.v, B.voff));
  const mid = add(S.frame.o, mul(nS, S.voff)), off = dot(sub(axis, mid), nS), n = mul(nS, off > 0 ? -1 : 1), beside = (p.tubeT + S.profile.t) / 2;
  if (Math.abs(dot(d, nS)) > 1e-3 || !squareTo(B, nS) || Math.abs(Math.abs(off) - beside) > TOL) return { problems: [t('conn.err.gu-plate-face', { off: num(beside) })] };
  const across = cross(nS, d), tb = tubePlate(p, B, across), problems = [];
  const made = boltTubePlate(conn, p, tb, { at: (x) => add(axis, mul(d, x)), across, n, tg: S.profile.t, target: conn.support });
  // the plate's own form, holes left out: how far each bolt is from its edge (under 0: beside it)
  const ring = tessellate(outlineOf({ outline: S.m.outline, length: S.frame.len, profile: S.profile }).pts), min = 1.2 * p.hole, floor = enEdge(1.2, p.boltD, p.hole);
  const edge = Math.min(...made.holes.filter((h) => h.target === conn.support).map((h) => {
    const g = sub(h.world, S.frame.o), q = [dot(g, S.frame.x), dot(g, S.frame.u), 0];
    const near = Math.min(...ring.map((a, i) => segDist(q, [a[0], a[1], 0], [ring[(i + 1) % ring.length][0], ring[(i + 1) % ring.length][1], 0])));
    return inPolygon(q, ring) ? near : -near;
  }));
  if (edge < floor) problems.push(t('conn.warn.gu-edge', { e: num(Math.max(0, edge)), min: num(min) }));
  // the gusset has to stop where the tube starts: what of it goes on, as wide as the tube, runs into the tube's end
  const half = (tb.least - 2 * p.tubeWeld) / 2, to = ([x, y]) => { const g = sub(add(mid, add(mul(S.frame.x, x), mul(S.frame.u, y))), axis); return [dot(g, d), dot(g, across)]; };
  const past = Math.max(0, ...clipHalf(clipHalf(ring.map(to), (c) => half - c[1]), (c) => half + c[1]).map((c) => c[0]));
  if (past > TOL) problems.push(t('conn.warn.gu-plate-tube', { e: num(past) }));
  return { setbacks: [], plates: [made.plate], holes: made.holes, bolts: made.bolts, welds: [made.weld], problems: [...new Set([...made.problems, ...problems])], info: { mode: 'plate', setback: 0 } };
}

/**
 * Brace gusset (0.4 D22). ctx: { parts (Map member id → draft), conns (the model's connections, for a base plate under
 * the support) }.
 */
export function buildGusset(conn, ctx) {
  const B = ctx.parts.get(conn.brace), S = ctx.parts.get(conn.support);
  const p = { ...GUSSET_TUBE, ...conn.params };
  if (!B || !S) return { problems: [t('conn.err.part-missing')] };
  const bp = B.profile, kind = bp.kind;
  if (!['L', 'PL', 'RHS', 'CHS'].includes(kind)) return { problems: [t('conn.err.gu-brace')] };
  const bolted = p.tube === 1 && (kind === 'RHS' || kind === 'CHS');       // a plate in the tube's end, bolted
  if (bolted && (p.tubeT < 1 || p.lap < 1 || (p.tubeW && p.tubeW < 1))) return { problems: [t('conn.err.gu-tube-size')] };
  if (bolted && S.m.type === 'plate') return buildOnPlate(conn, p, B, S);
  const N = B.m[conn.end];
  if (segDist(N, S.m.start, S.m.end) > TOL) return { problems: [t('conn.err.gu-off')] };
  const d = norm(sub(conn.end === 'start' ? B.m.end : B.m.start, N));      // from the joint into the brace
  const sx = S.frame.x;
  const cr = [d[1] * sx[2] - d[2] * sx[1], d[2] * sx[0] - d[0] * sx[2], d[0] * sx[1] - d[1] * sx[0]];
  if (len(cr) < 0.2) return { problems: [t('conn.err.gu-along')] };
  const nP = norm(cr);                                                     // the gusset's normal
  let wv = norm([nP[1] * sx[2] - nP[2] * sx[1], nP[2] * sx[0] - nP[0] * sx[2], nP[0] * sx[1] - nP[1] * sx[0]]);
  if (dot(wv, d) < 0) wv = mul(wv, -1);                                    // across the gusset, away from the support
  const U = B.frame.u, V = B.frame.v, bv = B.voff;
  const problems = [];
  const tg = p.tp;
  // how the brace sits on the gusset: o = the gusset's mid-plane, as an offset along nP from the joint
  let mode, o = 0, hole = null, legT = 0;
  const at = (s_, u, v) => add(N, add(mul(d, s_), add(mul(U, u), mul(V, v + bv))));
  const across = cross(nP, d), tb = bolted ? tubePlate(p, B, across) : null, sideN = p.tubeSide ? -1 : 1;
  if (tb) {
    if (!squareTo(B, nP)) return { problems: [t('conn.err.gu-tube-turn')] };
    mode = 'plate'; o = dot(V, nP) * bv + sideN * (tg + p.tubeT) / 2;     // the gusset beside the plate in the tube
  } else if (kind === 'RHS' || kind === 'CHS') mode = 'knife';
  else if (kind === 'PL') {
    if (Math.abs(dot(V, nP)) < 0.99) return { problems: [t('conn.err.gu-turn')] };
    mode = 'bolt'; legT = bp.t;
    o = dot(V, nP) * (-bp.t / 2 + bv - tg / 2);                           // the gusset against the flat's −v face
    hole = { face: 'plate', u: p.braceGauge || 0, v: 0 };
  } else {
    const leg1 = Math.abs(dot(V, nP)) > 0.99, leg2 = Math.abs(dot(U, nP)) > 0.99;
    if (!leg1 && !leg2) return { problems: [t('conn.err.gu-turn')] };
    mode = 'bolt'; legT = bp.t;
    const g = p.braceGauge || bp.b / 2, h = bp.b / 2;
    // the gusset against the back of the leg lying in its plane: the leg along u (back face v = −b/2) or along v (u = −b/2)
    if (leg1) { o = dot(V, nP) * (-h + bv - tg / 2); hole = { face: 'bottom', u: -h + g, v: -h + bp.t / 2 }; }
    else { o = dot(U, nP) * (-h - tg / 2) + dot(V, nP) * bv; hole = { face: 'web', u: -h + bp.t / 2, v: -h + g }; }
    if (bp.b - g < enEdge(1.2, p.boltD, p.hole)) problems.push(t('conn.warn.gu-toe', { e: num(bp.b - g), min: num(1.2 * p.hole) }));
    if (g - p.hole / 2 < bp.t) problems.push(t('conn.warn.gu-heel'));
  }
  // cut back: the brace's end corners clear of every member at the joint (beside it, or past its end) and of a base plate
  const w2 = bp.width / 2, h2 = bp.depth / 2;
  const corners = [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]].map(([u, v]) => add(mul(U, u), mul(V, v + bv)));
  if (tb) for (const s of [-1, 1]) corners.push(add(mul(V, bv), add(mul(across, s * tb.w / 2), mul(d, -tb.ahead))));   // the plate in it goes nearer the joint than the tube does
  const others = [...ctx.parts.values()].filter((x) => x.m.id !== B.m.id && segDist(N, x.m.start, x.m.end) <= TOL);
  let setback = 0;
  const need = (n, off) => { const dn = dot(d, n); if (dn < 0.05) return Infinity; return Math.max(0, ...corners.map((c) => (off + p.braceGap - dot(c, n)) / dn)); };
  for (const X of others) {
    const xa = X.frame.x, nl = sub(d, mul(xa, dot(d, xa)));
    const xc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(mul(X.frame.u, a * X.profile.width / 2), mul(X.frame.v, b * X.profile.depth / 2 + X.voff)));
    let sX = Infinity;
    if (len(nl) > 1e-6) { const n = norm(nl); sX = need(n, Math.max(...xc.map((c) => dot(c, n)))); }
    for (const e of ['start', 'end']) {                                      // or past the member's end, if it ends here
      if (len(sub(X.m[e], N)) > TOL) continue;
      const ax = e === 'end' ? xa : mul(xa, -1);
      sX = Math.min(sX, need(ax, 0));
    }
    if (Number.isFinite(sX)) setback = Math.max(setback, sX);
  }
  const base = (ctx.conns || []).find((c) => c.type === 'baseplate' && c.column === S.m.id);
  const sBottom = S.m.start[2] <= S.m.end[2] ? 'start' : 'end';
  const onBase = base && len(sub(S.m[sBottom], N)) <= TOL;
  if (onBase) setback = Math.max(setback, need([0, 0, 1], base.params.tp));
  const setbacks = [{ member: conn.brace, end: conn.end, by: setback }];
  // in the gusset's own coordinates: a along the support, w across (from the support's axis)
  const G = (P) => [dot(sub(P, N), sx), dot(sub(P, N), wv)];
  const onPlane = (P) => add(P, mul(nP, o - dot(sub(P, N), nP)));
  const plates = [], holes = [], bolts = [], welds = [];
  const pts = [];
  const gkey = conn.id + '.gusset';
  if (tb) {
    const made = boltTubePlate(conn, p, tb, { at: (x) => at(setback + x, 0, 0), across, n: mul(nP, sideN), tg, target: gkey });
    plates.push(made.plate); holes.push(...made.holes); bolts.push(...made.bolts); welds.push(made.weld); problems.push(...made.problems);
    for (const h of made.holes) if (h.target === gkey) pts.push(G(h.world));
    if (p.tubeEnd < enEdge(1.2, p.boltD, p.hole)) problems.push(t('conn.warn.gu-edge', { e: num(p.tubeEnd), min: num(1.2 * p.hole) }));   // the gusset ends between the last bolts and the tube
  } else if (mode === 'bolt') {
    const n = Math.max(1, Math.round(p.bolts));
    const away = Math.sign(o - dot(sub(at(0, hole.u, hole.v), N), nP)) || 1;     // from the brace toward the gusset
    const grip = legT + tg, bl = ceil5(grip + p.allowance);
    for (let k = 0; k < n; k++) {
      const sK = setback + p.braceEdge + k * p.bracePitch;
      const P = at(sK, hole.u, hole.v), Q = onPlane(P);
      holes.push({ target: conn.brace, world: P, face: hole.face, d: p.hole });
      holes.push({ target: gkey, world: Q, face: 'plate', d: p.hole });
      bolts.push({ conn: conn.id, d: p.boltD, length: bl, grip, grade: p.grade, head: add(Q, mul(nP, -away * (tg / 2 + legT))), axis: mul(nP, away), kind: 'BOLT' });
      pts.push(G(Q));
    }
    if (p.braceEdge < enEdge(1.2, p.boltD, p.hole)) problems.push(t('conn.warn.e1', { e: num(p.braceEdge), min: num(1.2 * p.hole) }));
    if (n > 1 && p.bracePitch < enMin(2.2, p.hole)) problems.push(t('conn.warn.pitch', { pitch: num(p.bracePitch), min: num(2.2 * p.hole) }));
  } else {
    for (const s_ of [setback, setback + p.lap]) for (const c of corners) pts.push(G(onPlane(add(add(N, mul(d, s_)), c))));
    welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.brace, gkey], length: 4 * p.lap, where: t('conn.weld.knife') });
  }
  // the plate: from the support's face out past the bolts (or the lap), along the support as far as they need
  const sc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(mul(S.frame.u, a * S.profile.width / 2), mul(S.frame.v, b * S.profile.depth / 2 + S.voff)));
  const w0 = Math.max(...sc.map((c) => dot(c, wv)));
  // margin round what the gusset carries: the bolts' end distance; for a tube, room for the welds where it leaves the slot
  const mg = mode !== 'knife' ? p.braceEdge : 2 * p.weld + 10;
  let a0 = Math.min(...pts.map((q) => q[0])) - mg, a1 = Math.max(...pts.map((q) => q[0])) + mg;
  const w1 = Math.max(...pts.map((q) => q[1])) + mg;
  const need0 = Math.min(...pts.map((q) => q[0])), need1 = Math.max(...pts.map((q) => q[0]));
  // stay on the support (above a base plate), and clear of a member crossing the joint (a beam over the gusset)
  const sA = [dot(sub(S.m.start, N), sx), dot(sub(S.m.end, N), sx)];
  let lo = Math.min(...sA), hi = Math.max(...sA);
  if (onBase) { if (sBottom === 'start') lo = Math.max(lo, dot(sub(S.m.start, N), sx) + base.params.tp); else hi = Math.min(hi, dot(sub(S.m.end, N), sx) - base.params.tp); }
  for (const X of others) {
    if (X === S || Math.abs(dot(X.frame.x, wv)) < 0.5) continue;
    const xs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => dot(add(add(sub(X.m.start, N), mul(X.frame.u, a * X.profile.width / 2)), mul(X.frame.v, b * X.profile.depth / 2 + X.voff)), sx));
    const xlo = Math.min(...xs), xhi = Math.max(...xs);
    if (need1 <= xlo) hi = Math.min(hi, xlo); else if (need0 >= xhi) lo = Math.max(lo, xhi);
  }
  // on a base plate the gusset sits down on it (welded to it as well as to the column)
  if (onBase && sBottom === 'start' && dot(d, sx) > 0) a0 = lo;
  if (onBase && sBottom === 'end' && dot(d, sx) < 0) a1 = hi;
  a0 = Math.max(a0, lo); a1 = Math.min(a1, hi);
  const room = mode !== 'knife' ? Math.min(p.braceEdge, 1.2 * p.hole) : p.weld;
  if (a0 > need0 - room + 1e-6 || a1 < need1 + room - 1e-6 || a1 - a0 < 20) problems.push(t('conn.warn.gu-fit'));
  if (a1 - a0 < 20) return { problems: [...problems, t('conn.err.gu-room')] };
  // a gusset beside a tube's plate stops short of the tube: its corner is cut square to the brace
  let ring = null, top = w1, foot = a1 - a0;
  if (tb) {
    const da = dot(d, sx), dw = dot(d, wv), lim = setback - p.tubeEnd + Math.min(p.braceEdge, p.tubeEnd);
    ring = clipHalf([[a0, w0], [a1, w0], [a1, w1], [a0, w1]], (q) => lim - q[0] * da - q[1] * dw);
    const on = ring.filter((q) => Math.abs(q[1] - w0) < 0.01).map((q) => q[0]);
    foot = on.length > 1 ? Math.max(...on) - Math.min(...on) : 0;         // what is left of it along the support
    if (foot < 20) return { problems: [...problems, t('conn.err.gu-room')] };
    a0 = Math.min(...ring.map((q) => q[0])); a1 = Math.max(...ring.map((q) => q[0])); top = Math.max(...ring.map((q) => q[1]));
  }
  const wm = (w0 + top) / 2, Qa = (a) => add(N, add(mul(nP, o), add(mul(sx, a), mul(wv, wm))));
  const c0 = Qa(a0), c1 = Qa(a1), f0 = frame(c0, c1, 0);
  const rot = Math.atan2(dot(wv, f0.v), dot(wv, f0.u)) * 180 / Math.PI;
  let outline = null;
  if (ring) { const turn = Math.sign(dot(frame(c0, c1, rot).u, wv)) || 1, l = ring.map(([a, w]) => [a - a0, turn * (w - wm)]); outline = { pts: turn > 0 ? l : reverseLoop(l) }; }
  plates.push({ ...(outline ? { outline } : {}), key: gkey, role: t('conn.role.gusset'), profileName: outline ? plateName(tg, Math.round((top - w0) * 100) / 100) : 'PL' + num(tg) + 'x' + num(Math.round(w1 - w0)), material: p.plateGrade || 'A36', start: c0, end: c1, rotation: rot, position: 'middle', attachTo: conn.support });
  welds.unshift({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.support, gkey], length: 2 * foot, where: t('conn.weld.gusset'), both: true });
  return { setbacks, plates, holes, bolts, welds, problems: [...new Set(problems)], info: { mode, setback } };
}

// ---- mitre (0.7.1 71.20) ----
const otherEnd = (e) => (e === 'start' ? 'end' : 'start');
const MITRE_MIN_ANGLE = 15;   // degrees between the two members; sharper is refused (the cut would run along the member)
/**
 * Where two I-shaped members meet end to end at an angle: [{ a, aEnd, b, bEnd, angle }] — a's end within 1 mm of b's end (their
 * reference lines share the node), not in line, among `ids` (all members if null). The angle is between the two members (90 = square).
 */
export function findMitres(state, ids = null) {
  const ms = state.members.filter((m) => m.type !== 'plate' && (!ids || ids.includes(m.id)) && getProfile(m.profile, state.profiles)?.kind === 'I');
  const out = [];
  for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const A = ms[i], B = ms[j];
    for (const aEnd of ['start', 'end']) for (const bEnd of ['start', 'end']) {
      if (len(sub(A[aEnd], B[bEnd])) > TOL) continue;
      const eA = norm(sub(A[otherEnd(aEnd)], A[aEnd])), eB = norm(sub(B[otherEnd(bEnd)], B[bEnd]));
      const c = dot(eA, eB);
      if (c < -0.9998) continue;                                             // in line: a splice, not a mitre
      out.push({ a: A.id, aEnd, b: B.id, bEnd, angle: Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI });
    }
  }
  return out;
}
/** Free mitre joints (neither end has a mitre yet) among `ids`. */
export function freeMitres(state, ids = null) {
  const taken = new Set(state.connections.filter((c) => c.type === 'mitre').flatMap((c) => [c.a + ':' + c.aEnd, c.b + ':' + c.bEnd]));
  return findMitres(state, ids).filter((j) => !taken.has(j.a + ':' + j.aEnd) && !taken.has(j.b + ':' + j.bEnd));
}
/** Free mitre joints like the given mitre (same two profiles, the same angle within half a degree). */
export function similarMitres(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const src = findMitres(state, [conn.a, conn.b]).find((j) => j.a === conn.a && j.aEnd === conn.aEnd && j.b === conn.b && j.bEnd === conn.bEnd)
    || findMitres(state, [conn.a, conn.b]).find((j) => j.b === conn.a && j.a === conn.b);
  if (!src) return [];
  const key = (j) => [byId.get(j.a).profile.toUpperCase(), byId.get(j.b).profile.toUpperCase()].sort().join('|');
  const k = key(src);
  return freeMitres(state).filter((j) => key(j) === k && Math.abs(j.angle - src.angle) <= 0.5);
}

/**
 * Mitre (0.7.1 71.20). ctx: { parts }. The section center lines of the two members must meet (within 1 mm; members on one
 * node meet there, or wherever their offsets take the center lines in the plane they share). n, the mitre plane's normal, points
 * from a's side to b's; `out` runs in the plane toward the outside corner; `w` across (the joint plane's normal).
 * Returns the usual connection result with `planes` [{ member, end, n (outward), p }] in place of setbacks.
 */
export function buildMitre(conn, ctx) {
  const A = ctx.parts.get(conn.a), B = ctx.parts.get(conn.b);
  const p = conn.params;
  if (!A || !B) return { problems: [t('conn.err.part-missing')] };
  if (A.profile.kind !== 'I' || B.profile.kind !== 'I') return { problems: [t('conn.err.mi-i')] };
  // the section center lines, and where they come closest
  const oA = add(A.frame.o, mul(A.frame.v, A.voff)), oB = add(B.frame.o, mul(B.frame.v, B.voff));
  const xA = A.frame.x, xB = B.frame.x;
  const bxd = dot(xA, xB), den = 1 - bxd * bxd;
  if (den < 1e-8) return { problems: [t('conn.err.mi-line')] };
  const r = sub(oA, oB), da = dot(xA, r), db = dot(xB, r);
  const sA = (bxd * db - da) / den, sB = (db - bxd * da) / den;
  const PA = add(oA, mul(xA, sA)), PB = add(oB, mul(xB, sB));
  if (len(sub(PA, PB)) > TOL) return { problems: [t('conn.err.mi-meet', { d: num(len(sub(PA, PB))) })] };
  const J = mul(add(PA, PB), 0.5);
  // each member must reach the joint with the end named (its far end on the other side)
  const reach = 2 * Math.max(A.profile.depth, B.profile.depth) + 50;
  const eA = conn.aEnd === 'end' ? mul(xA, -1) : xA, eB = conn.bEnd === 'end' ? mul(xB, -1) : xB;   // from the joint into each member
  for (const [P, e, end, o] of [[A, eA, conn.aEnd, oA], [B, eB, conn.bEnd, oB]]) {
    const near_ = add(o, mul(P.frame.x, end === 'start' ? 0 : P.frame.len));
    const far_ = add(o, mul(P.frame.x, end === 'start' ? P.frame.len : 0));
    if (len(sub(near_, J)) > reach || dot(sub(far_, J), e) <= 0) return { problems: [t('conn.err.mi-meet', { d: num(len(sub(near_, J))) })] };
  }
  const cosT = dot(eA, eB), angle = Math.acos(Math.max(-1, Math.min(1, cosT))) * 180 / Math.PI;
  if (cosT < -0.9998) return { problems: [t('conn.err.mi-line')] };
  if (angle < MITRE_MIN_ANGLE) return { problems: [t('conn.err.mi-sharp', { a: num(angle), min: MITRE_MIN_ANGLE })] };
  const n = norm(sub(eB, eA)), out = norm(mul(add(eA, eB), -1)), w = norm(cross(eA, eB));
  const problems = [];
  const inWebPlane = (P) => Math.abs(dot(w, P.frame.u)) > 0.9999;
  const square = (P) => inWebPlane(P) || Math.abs(dot(w, P.frame.v)) > 0.9999;
  if (!square(A) || !square(B)) problems.push(t('conn.warn.mi-twisted'));
  const ap = A.profile, bp = B.profile;
  if (Math.abs(ap.d - bp.d) > 1 || Math.abs(ap.bf - bp.bf) > 1) problems.push(t('conn.warn.mi-size', { a: ap.name, b: bp.name }));
  const plates = p.plates ? 1 : 0;
  if (plates && !(inWebPlane(A) && inWebPlane(B))) return { problems: [...problems, t('conn.err.mi-plates-web')] };
  const off = p.mGap / 2 + (plates ? p.tp : 0);
  const faceA = sub(J, mul(n, off)), faceB = add(J, mul(n, off));
  const planes = [{ member: conn.a, end: conn.aEnd, n, p: faceA }, { member: conn.b, end: conn.bEnd, n: mul(n, -1), p: faceB }];
  // a member's section edge lines (u, v from its center) cut by its face: [along out, across w] from the face's point
  const cutAt = (P, face, nn, u, v) => {
    const Q = add(add(P.frame.o, mul(P.frame.u, u)), mul(P.frame.v, v + P.voff));
    const k = dot(nn, sub(face, Q)) / dot(nn, P.frame.x);
    const X = sub(add(Q, mul(P.frame.x, k)), face);
    return [dot(X, out), dot(X, w)];
  };
  const corners = (P) => { const u2 = P.profile.width / 2, v2 = P.profile.depth / 2; return [[-u2, -v2], [u2, -v2], [u2, v2], [-u2, v2]]; };
  const cutA = corners(A).map(([u, v]) => cutAt(A, faceA, n, u, v)), cutB = corners(B).map(([u, v]) => cutAt(B, faceB, n, u, v));
  const all = [...cutA, ...cutB];
  const o0 = Math.min(...all.map((q) => q[0])), o1 = Math.max(...all.map((q) => q[0]));
  const w0 = Math.min(...all.map((q) => q[1])), w1 = Math.max(...all.map((q) => q[1]));
  const wm = (w0 + w1) / 2;
  const out_ = { setbacks: [], planes, plates: [], holes: [], bolts: [], welds: [], problems, info: { angle, cut: (180 - angle) / 2, J, n, out, w } };
  const d0 = p.hole;
  if (plates) {
    const width = p.mWidth || Math.round(w1 - w0);
    const s0 = o0 - p.extInner, s1 = o1 + p.extOuter;
    const plate = (key, member, face, toward) => {
      const c = add(add(face, mul(n, toward * p.tp / 2)), mul(w, wm));
      const st = add(c, mul(out, s0)), en = add(c, mul(out, s1));
      const f0 = frame(st, en, 0);
      const rot = Math.atan2(-dot(n, f0.u), dot(n, f0.v)) * 180 / Math.PI;
      return { key: conn.id + '.' + key, role: t('conn.role.mitre-plate'), profileName: 'PL' + num(p.tp) + 'x' + num(width), material: p.plateGrade || 'A36',
        start: st, end: en, rotation: rot, position: 'middle', attachTo: member };
    };
    const pa = plate('pa', conn.a, faceA, 1), pb = plate('pb', conn.b, faceB, -1);
    out_.plates.push(pa, pb);
    // bolt rows along `out`: between the flanges (spread, or at a pitch about the middle), and one in the outside extension
    const inner = (P, face, nn) => [-1, 1].map((sg) => cutAt(P, face, nn, 0, sg * (P.profile.depth / 2 - P.profile.tf))[0]);
    const ia = inner(A, faceA, n), ib = inner(B, faceB, mul(n, -1));
    const c0 = Math.max(Math.min(...ia), Math.min(...ib)), c1 = Math.min(Math.max(...ia), Math.max(...ib));   // clear of both members' flanges
    const rows = Math.max(1, Math.round(p.rows));
    const ts = [];
    if (p.mPitch > 0) for (let i = 0; i < rows; i++) ts.push((c0 + c1) / 2 + ((rows - 1) / 2 - i) * p.mPitch);
    else {
      const a = c0 + p.weld + d0, b = c1 - p.weld - d0;
      for (let i = 0; i < rows; i++) ts.push(rows === 1 ? (a + b) / 2 : a + i * (b - a) / (rows - 1));
    }
    if (p.outRow) ts.push(o1 + p.extOuter / 2);
    const g = p.mGauge || Math.max(Math.ceil(2.4 * d0 / 5) * 5, Math.round(width / 2 / 5) * 5);
    const grip = 2 * p.tp + p.mGap, boltLen = ceil5(grip + p.allowance);
    for (const tt of ts) for (const sg of [1, -1]) {
      const M = add(J, add(mul(out, tt), mul(w, wm + sg * g / 2)));
      out_.holes.push({ target: pa.key, world: sub(M, mul(n, p.mGap / 2 + p.tp / 2)), face: 'plate', d: d0 });
      out_.holes.push({ target: pb.key, world: add(M, mul(n, p.mGap / 2 + p.tp / 2)), face: 'plate', d: d0 });
      out_.bolts.push({ conn: conn.id, d: p.boltD, length: boltLen, grip, grade: p.grade, head: sub(M, mul(n, p.mGap / 2 + p.tp)), axis: n, kind: 'BOLT' });
    }
    for (const [P, key] of [[A, pa.key], [B, pb.key]]) {
      const cosX = Math.abs(dot(n, P.frame.x));
      out_.welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [P.m.id, key], length: P.profile.perimeter / cosX, where: t('conn.weld.mitre'), allRound: true });
    }
    // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for end plates)
    const e2 = (width - g) / 2;
    if (e2 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.e2', { e: num(e2), min: num(1.2 * d0) }));
    if (g < enMin(2.4, d0)) problems.push(t('conn.warn.gauge', { gauge: num(g), min: num(2.4 * d0) }));
    const sorted = [...ts].sort((x, y) => x - y);
    for (let i = 1; i < sorted.length; i++) if (sorted[i] - sorted[i - 1] < enMin(2.2, d0) - 1e-6) { problems.push(t('conn.warn.pitch', { pitch: num(sorted[i] - sorted[i - 1]), min: num(2.2 * d0) })); break; }
    const e1 = Math.min(sorted[0] - s0, s1 - sorted[sorted.length - 1]);
    if (e1 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.e1', { e: num(e1), min: num(1.2 * d0) }));
    const between = ts.slice(0, rows);
    if (between.some((tt) => tt - d0 / 2 < c0 + p.weld - 1e-6 || tt + d0 / 2 > c1 - p.weld + 1e-6)) problems.push(t('conn.warn.mi-row-flange'));
    if (g / 2 - d0 / 2 < Math.max(ap.tw, bp.tw) / 2 + p.weld) problems.push(t('conn.warn.gauge-tight'));
    if (p.outRow && p.extOuter < 2 * enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.mi-out-row', { min: num(2 * 1.2 * d0) }));
    if (width < Math.max(ap.bf, bp.bf) - 1e-6) problems.push(t('conn.warn.mi-plate-narrow'));
  }
  // web stiffeners: a pair in each member, square to it, stiffDist past the far end of its cut
  if (p.stiffs) {
    for (const [P, e, face, nn, tag, end, o] of [[A, eA, faceA, n, 'a', conn.aEnd, oA], [B, eB, faceB, mul(n, -1), 'b', conn.bEnd, oB]]) {
      const pr = P.profile;
      const far = Math.max(...corners(P).map(([u, v]) => {
        const Q = add(add(P.frame.o, mul(P.frame.u, u)), mul(P.frame.v, v + P.voff));
        const k = dot(nn, sub(face, Q)) / dot(nn, P.frame.x);
        return dot(sub(add(Q, mul(P.frame.x, k)), J), e);
      }));
      const at = far + p.stiffDist + p.stiffT / 2;
      const reachFar = dot(sub(add(o, mul(P.frame.x, end === 'start' ? P.frame.len : 0)), J), e);   // the member's other end, from the joint
      if (at + p.stiffT / 2 > reachFar - 1e-6) { problems.push(t('conn.warn.mi-stiff-room')); continue; }
      const hS = pr.d - 2 * pr.tf, wS = (pr.bf - pr.tw) / 2;
      const C = add(J, mul(e, at));
      for (const sg of [1, -1]) {
        const c = add(C, mul(P.frame.u, sg * (pr.tw / 2 + wS / 2)));
        const st = sub(c, mul(P.frame.v, hS / 2)), en = add(c, mul(P.frame.v, hS / 2));
        const f0 = frame(st, en, 0);
        const rot = Math.atan2(-dot(e, f0.u), dot(e, f0.v)) * 180 / Math.PI;
        const key = conn.id + '.s' + tag + (sg > 0 ? '1' : '2');
        out_.plates.push({ key, role: t('conn.role.mitre-stiffener'), profileName: 'PL' + num(p.stiffT) + 'x' + num(wS), material: p.plateGrade || 'A36',
          start: st, end: en, rotation: rot, position: 'middle', attachTo: P.m.id });
        out_.welds.push({ conn: conn.id, kind: 'fillet', size: Math.min(p.weld, p.stiffT), between: [P.m.id, key], length: 2 * hS + 4 * wS, where: t('conn.weld.mitre-stiffener'), both: true });
      }
    }
  }
  out_.problems = [...new Set(problems)];
  return out_;
}

const num = (v) => String(Number(Number(v).toFixed(1)));
export { isVertical };
