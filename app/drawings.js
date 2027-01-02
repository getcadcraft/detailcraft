/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawings.js — general-arrangement (GA) and assembly drawings made from the built model, as display
 * lists for pdf.js (one sheet each, mm, y up) and the in-page preview. No DOM.
 *
 *   drawingSet(state, built, marks, { date, paper }) → { sheets: [sheet], ref, paper }
 *   paper: a sheet key of paper.js (A4–A0, ANSI B–E, upright, custom; default A3, 0.4 D3). Every position on a sheet comes from its
 *   size: GA views fit the drawing area left by the frame and the title block band; assembly drawings grow their view
 *   rooms with the sheet (paper.k) and keep the dimension gaps and text sizes as they are, so a bigger sheet
 *   draws at a larger standard scale. The part list's columns are as wide as their contents.
 *   block (beside paper): 'corner' (the default) or 'side', the title block down the right side (sideblock.js); SHEET.w is then what is left of it.
 *   office (beside paper): the office's name, address lines and drawn by for the title blocks, as office.js keeps them, and after them
 *   the model's own fields (title-fields.js blockFields).
 *   sheet = { id, kind: 'plan'|'elevation'|'anchor'|'field'|'assembly', number, title, w, h, items, dims, labels, scale }
 *   The anchor bolt plan (0.4 D18) comes after the GA plans and elevations when the model has base plates.
 *
 * Nothing here is stored: the set is made again from the model every time it is asked for, and each
 * title block carries the model ref (CRC-32 of the saved model text), so a print can be matched to
 * the model it came from.
 *
 * GA plans: one per level that has something on it, looking down; the view takes in everything from
 * halfway to the level below (at most 1 m) to halfway to the level above (at most 1 m). Members whose
 * axis runs into the view (columns in plan, beams crossing an elevation) are drawn as their real
 * section outline (the profile symbol); the others as their outline at scale (the box of their section
 * swept along their length) with a chain center line; sloped members in plan as a dashed line over
 * their full length on the level they reach. Footings dashed. Grid lines with bubbles, overall and
 * chained grid dimensions, assembly marks with the profile (GA drawings label the erection mark).
 * GA elevations: one per grid line that has something within 1 m of it, looking at the line (lettered
 * grids from the −y side, numbered grids from the +x side); level lines with their elevations, chained
 * level heights, crossing grid bubbles and dimensions.
 * Assembly drawings: one per assembly mark: the main part (front view at the web, top view, end views
 * where plates are fixed), its attached plates and their holes, chained dimensions to holes and plate
 * edges from the assembly's start, hole heights and plate hole positions, part list, loose bolts, welds.
 * Scales come from SCALES (ISO 5455 recommended reduction scales 1:2, 1:5, 1:10 × 10ⁿ, plus 1:25 and
 * 1:250, which building drawings also use): the largest that fits. A long thin assembly may get a
 * larger scale across its depth than along its length; the view title then says both.
 * Weld symbols (0.4 D8): AWS A2.4 fillet symbols in each assembly's front view — an arrow to the joint, a reference line,
 * the fillet triangle on the arrow side (below the line, its upright leg on the left), the size to its left and an
 * all-around circle where the weld runs all round; sheet.welds lists them ({ x, y, size, allAround }) for the tests.
 * A connection's groove welds (connections.js) get a bevel groove, CJP in the tail or S(E) beside it; a weld nobody has decided says PENDING.
 * Not drawn: hidden-line removal (outlines overlap), bolts (listed, their holes drawn).
 */
import { textWidth } from './pdf.js';
import { frame, toWorld, toLocal, dot, add, sub, mul, len, endX, norm, cross } from './geom.js';
import { faceThickness, getProfile, sizesSaid } from './profiles.js';
import { stairGeometry } from './stair.js';   // 0.10 SU.1814c: the stair sheet reads the generator's layout
import { crc32 } from './zip.js';
import { cloudBase, contentHash } from './issues.js';
import { paperOf, paperName, DEFAULT_PAPER } from './paper.js';
import { rowH, rowV, spacings } from './dimrows.js';
import { dimStyle, withDims, offNotes, spread as far } from './dim-style.js';
import { tracker, applyEdits, sigOf } from './dim-adjust.js';
import { sheetNotes, orphanNotes, drawNotes } from './sheet-notes.js';
import { asmLike } from './marks.js';
import { t } from './i18n.js';
import { sideBlock, withStrip, fitText } from './sideblock.js';
import { fieldTypes } from './field-details.js';
import { viewOf, partSolid } from './solidview.js';
import { freeRoom } from './freeroom.js';
import { dimRec } from './dwgout.js';
import { worldCorners, worldLoops, tessellate } from './plate.js';   // FX.852
import { filletLoop, pushNotch, copeIn, copeSloped } from './cope.js';
import { onSteelOnly } from './on-steel.js';
import { rolledPoint, stations, straight, alongPart, cutLength } from './curve.js';   // a member rolled to an arc
import { formed, sideLoop } from './bend.js';   // a plate bent on a press brake
import { paintArea } from './report.js';
import { endCutNotes } from './end-cut.js';
import { edgeWeldPath } from './edge-weld.js';   // FX.1358
import { weldForm, countedBefore } from './marks.js';
import { boltsFor, looseLines, looseKinds, placeOf } from './loose-bolts.js';
import { assemblyNotes } from './prep-draw.js';   // FX.1153 / FX.1154
import { lenText, sizeText, tenthText, plateText, unitText, weightText, headText, ftin } from './sheet-units.js';   // detailcraft#46
import { cellKey } from './cells.js';
import { elevDepthOf } from './elevdepth.js';   // DC.132: the depth of an elevation, each side of its grid line
import { holeSize, slotDir, slotForm, slotRing, wallOf } from './slot.js';
import { officeWords, officeBox, hasOffice, OFFICE_BOX, jobWords, jobLines } from './office.js';   // the office's name, address lines and drawn by; the model's own fields
import { logoItem } from './logo.js';   // and its logo
import { ownBlock } from './block-layout.js';   // and its own title block

/** The sheet being drawn on (drawingSet sets it for one set, then puts A3 back). */
export const SHEET = { w: 420, h: 297, key: 'A3', k: 1, strip: 0 };   // strip: the width a title block down the side takes, outside w
export const SCALES = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
/** The largest standard scale (smallest denominator) at which `size` model mm fits in `room` paper mm. */
export const pickScale = (size, room) => SCALES.find((n) => size / n <= room) || SCALES[SCALES.length - 1];
const ratio = (n) => '1:' + n;
const fmt = (v) => String(Math.round(v));
const fmt1 = (v) => String(Math.round(v * 10) / 10);   // angles
const wsz = (v) => (ftin() ? sizeText(v) : String(v));   // a weld's size as given in mm, or in inches
const PLAN_BAND = 1000;   // an elevation's depth is a setting now (elevdepth.js, DC.132)
let AREA = { x0: 15, x1: 405, y0: 58, y1: 270 };        // drawing area above the title block band
function usePaper(key, block) {
  const p = withStrip(paperOf(key), block);
  Object.assign(SHEET, { w: p.w, h: p.h, key: p.key, k: p.k, strip: p.strip });
  AREA = { x0: 15, x1: p.w - 15, y0: p.strip ? 16 : 58, y1: p.h - 27 };
}

const STYLE = {
  outline: { w: 0.35 }, thick: { w: 0.5 }, thin: { w: 0.18 },
  hidden: { w: 0.18, dash: [1.5, 1] }, center: { w: 0.13, dash: [4, 1, 0.6, 1] },
  grid: { w: 0.18, dash: [8, 1.5, 1, 1.5] }, footing: { w: 0.18, dash: [2, 1.2] }, level: { w: 0.18, dash: [5, 1.5] },
};

/** A display-list builder with dimensions. */
export function sheetBuilder() {
  const items = [], dims = [], labels = [], regions = [];
  let nDim = 0;   // the dimensions drawn: each one's pieces carry its number (o.dim), its line what it measures (o.dimRec), for dwgout.js
  const track = tracker(items, dims);   // which items make each dimension (dim-adjust.js): it can be moved or hidden
  const S = {
    items, dims, labels, regions, track,
    /** Where a part or footing is drawn (paper points), for revision clouds (0.4 D19). key 'part:<id>' / 'footing:<id>'. */
    region(key, pts) {
      if (!pts.length) return;
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      regions.push({ key, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
    },
    P(pts, o = {}) { if (pts.length >= 2) items.push({ k: 'path', pts, w: o.w ?? 0.35, dash: o.dash || null, closed: !!o.closed, fill: !!o.fill, ...(o.dim ? { dim: o.dim } : {}), ...(o.dimRec ? { dimRec: o.dimRec } : {}) }); },
    T(s, x, y, h = 2.5, o = {}) { items.push({ k: 'text', s: unitText(s), x, y, h, align: o.align || 'left', rot: o.rot || 0, bold: !!o.bold, ...(o.dim ? { dim: o.dim } : {}), ...(o.dimRow ? { dimRow: o.dimRow } : {}) }); },
    C(c, r, o = {}) { items.push({ k: 'circle', c, r, w: o.w ?? 0.3, dash: o.dash || null, fill: !!o.fill }); },
    I(picture, x, y, w, h) { items.push(logoItem(picture, x, y, w, h)); },   // the office's logo, from its lower left corner
    rect(x0, y0, x1, y1, o = {}) { S.P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { ...o, closed: true }); },
    /** Horizontal dimension from paper x1 to x2, dimension line at paper y, extension lines from `from`. */
    dimH(x1, x2, y, from, value, view, out = 0, avoid = null) {
      track.begin(view, 'h', from, 'd' + sigOf([value]));
      const sg = y < from ? -1 : 1, dim = ++nDim, thin = { ...STYLE.thin, dim };
      S.P([[x1, from], [x1, y + sg * 1.5]], thin); S.P([[x2, from], [x2, y + sg * 1.5]], thin);
      S.P([[x1, y], [x2, y]], { ...thin, dimRec: dimRec('h', from, value, x2 - x1) });
      for (const x of [x1, x2]) S.P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
      const H = dimStyle().h, label = lenText(value), tw = textWidth(label, H), fits = Math.abs(x2 - x1) >= tw + 1;
      // too short for its figure: the figure goes outside the end nearer the chain's end
      const tx = fits || !out ? (x1 + x2) / 2 : out < 0 ? Math.min(x1, x2) - tw / 2 - 1.2 : Math.max(x1, x2) + tw / 2 + 1.2;
      let ty = y + (fits || out ? far(0.8) : -far(3.2));
      // in a chain, a figure that would sit on the one before steps away from the drawing (small sheets, close holes)
      if (avoid) { for (let i = 0; i < 3 && avoid.some((b) => overlap(b, textBox(label, tx, ty, H, { align: 'center' }))); i++) ty += sg * far(2.8); avoid.push(textBox(label, tx, ty, H, { align: 'center' })); }
      S.T(label, tx, ty, H, { align: 'center', dim });
      dims.push({ dir: 'h', value: Math.round(value), view });
      track.end();
    },
    dimV(y1, y2, x, from, value, view, out = 0, avoid = null) {
      track.begin(view, 'v', from, 'd' + sigOf([value]));
      const sg = x < from ? -1 : 1, dim = ++nDim, thin = { ...STYLE.thin, dim };
      S.P([[from, y1], [x + sg * 1.5, y1]], thin); S.P([[from, y2], [x + sg * 1.5, y2]], thin);
      S.P([[x, y1], [x, y2]], { ...thin, dimRec: dimRec('v', from, value, y2 - y1) });
      for (const y of [y1, y2]) S.P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
      const H = dimStyle().h, label = lenText(value), tw = textWidth(label, H), fits = Math.abs(y2 - y1) >= tw + 1;
      const ty = fits || !out ? (y1 + y2) / 2 : out < 0 ? Math.min(y1, y2) - tw / 2 - 1.2 : Math.max(y1, y2) + tw / 2 + 1.2;
      let tx = x - far(0.8);
      const o = { align: 'center', rot: Math.PI / 2, dim };
      if (avoid) { for (let i = 0; i < 3 && avoid.some((b) => overlap(b, textBox(label, tx, ty, H, o))); i++) tx += sg * far(2.8); avoid.push(textBox(label, tx, ty, H, o)); }
      S.T(label, tx, ty, H, o);
      dims.push({ dir: 'v', value: Math.round(value), view });
      track.end();
    },
    /** A chain of horizontal dimensions through model positions `vals` (sorted), mapped by `X`, plus the overall. */
    chainH(vals, X, y, from, step, view) {
      if (vals.length < 2) return;
      track.begin(view, 'h', from, 'c' + sigOf(vals));
      const mid = (vals[0] + vals[vals.length - 1]) / 2;
      const avoid = [];
      if (vals.length > 2) for (let i = 1; i < vals.length; i++) S.dimH(X(vals[i - 1]), X(vals[i]), y, from, vals[i] - vals[i - 1], view, (vals[i - 1] + vals[i]) / 2 < mid ? -1 : 1, avoid);
      S.dimH(X(vals[0]), X(vals[vals.length - 1]), vals.length > 2 ? y + step : y, from, vals[vals.length - 1] - vals[0], view);
      track.end();
    },
    chainV(vals, Y, x, from, step, view) {
      if (vals.length < 2) return;
      track.begin(view, 'v', from, 'c' + sigOf(vals));
      const mid = (vals[0] + vals[vals.length - 1]) / 2;
      const avoid = [];
      if (vals.length > 2) for (let i = 1; i < vals.length; i++) S.dimV(Y(vals[i - 1]), Y(vals[i]), x, from, vals[i] - vals[i - 1], view, (vals[i - 1] + vals[i]) / 2 < mid ? -1 : 1, avoid);
      S.dimV(Y(vals[0]), Y(vals[vals.length - 1]), vals.length > 2 ? x + step : x, from, vals[vals.length - 1] - vals[0], view);
      track.end();
    },
    /** What a row of dimrows.js draws with, its figures counted in `view`. */
    row: (dir, view) => ({ P: S.P, T: S.T, rec: (value, extra) => dims.push({ dir, value, view, ...extra }), dim: (d, from, line, a, b, value) => ({ dim: ++nDim, dimRow: { ...dimRec(d, from, value, b - a), line, a, b } }), begin: (d, from, sig) => track.begin(view, d, from, sig), end: track.end }),
    label(s, x, y, h = 2.2, o = {}) { S.T(s, x, y, h, o); labels.push(s); S.taken.push(textBox(s, x, y, h, o)); },
    /**
     * Places a label at the first candidate [x, y, o] clear of the labels placed before and of the lines drawn. With none,
     * and `at` (points of what it names), it goes to the nearest clear place with a leader line to one of them: within LEADER_NEAR,
     * or within LEADER_MAX when every candidate is on another label. Else the first candidate clear of labels, or the first.
     */
    labelFree(s, cands, h = 2.2, at = null) {
      const clear = (b) => !S.taken.some((t) => overlap(t, b));
      const open = cands.filter(([x, y, o]) => clear(textBox(s, x, y, h, o)));
      const free = open.find(([x, y, o]) => !linesAt(S, s, x, y, h, o));
      const led = !free && at ? leaderSpot(S, s, h, at, true, open.length ? LEADER_NEAR : LEADER_MAX) || (open.length ? null : leaderSpot(S, s, h, at, false, LEADER_MAX)) : null;
      if (led) {
        const { at: p0, end } = led;
        S.C(p0, 0.4, { w: 0.18, fill: true });
        S.P([p0, end], { w: 0.18 });
        S.label(s, led.x, led.y, h, led.o);
        // later labels keep off the leader too
        const n = Math.ceil(led.r / 3), k = (i) => [p0[0] + (end[0] - p0[0]) * i / n, p0[1] + (end[1] - p0[1]) * i / n];
        for (let i = 0; i < n; i++) { const [p, q] = [k(i), k(i + 1)]; S.taken.push({ x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), y0: Math.min(p[1], q[1]), y1: Math.max(p[1], q[1]) }); }
        return;
      }
      const [x, y, o] = free || open[0] || cands[0];
      S.label(s, x, y, h, o);
    },
    /**
     * The marks of what stands at one place (paper x, top), written above y (its own top, or the member's when it stands inside it):
     * over the place, or beside it when side is −1 or 1 (a weld's arrow comes from the other side); further off where that spot is
     * taken. Away from its place a mark gets a leader line.
     */
    marksAt(marks, { x, top, y = top, side = 0 }, h = 2.2, o = {}) {
      const s = marks.join(', '), opt = { align: 'center', ...o }, w = textWidth(s, h, opt.bold), x0 = x + side * (w / 2 + 1);
      const ats = [0, 1, 2, 3, 4].flatMap((i) => [0, 4, -4, 8, -8, 12, -12].map((dx) => [x0 + dx, y + 2 + i * (h + 1.4)]));
      const [lx, ly] = ats.find((p) => S.open(textBox(s, p[0], p[1], h, opt))) || ats[0];
      if (lx !== x0 || ly > top + 2.1) {
        const u = ly - 0.6, at = Math.min(Math.max(x, lx - w / 2), lx + w / 2);
        S.P([[x, top], [at, u]], { w: 0.18 });
        S.P([[lx - w / 2, u], [lx + w / 2, u]], { w: 0.18 });
      }
      S.T(s, lx, ly, h, opt);
      labels.push(...marks);
      S.taken.push(textBox(s, lx, ly, h, opt));
    },
    /** Is this box on the sheet, under its heading, and off everything placed before? */
    open: (b) => onSheet(b) && !S.taken.some((t) => overlap(t, b)),
    taken: [],
    welds: [],
    /**
     * An AWS weld symbol with its arrow at tip (paper mm); dir 1 = the reference line runs right, −1 left, the other way or higher where that spot is taken.
     * A fillet, unless cjp = { angle, root, bar | double } (or {} when the preparation is left to the shop) or pjp = { angle, root, depth, throat, double }
     * says a groove. both: a fillet on the other side too; pending: PENDING in the tail; tail: more to say there; reach, lift: how far the reference line
     * stands from the arrow, more than usual.
     */
    weldSymbol(tip, size, { allAround = false, both = false, pending = false, tail = '', cjp = null, pjp = null, reach = 5, lift = 0, dir: want = 1 } = {}) {
      const g = [cjp, pjp].find((q) => q?.angle) || null, root = g && (cjp || g.root > 0) ? tenthText(g.root) : '', gw = g ? Math.max(4, (textWidth(root, 1.8) + 0.5) * 2.2) : 0;   // gw: how wide the bevel is drawn, its root opening inside it
      const se = pjp?.depth ? tenthText(pjp.depth) + '(' + (pjp.throat ? tenthText(pjp.throat) : '?') + ')' : '', sw = se ? textWidth(se, 2) + 1 : 0;
      const fillet = !cjp && !pjp && !(pending && !size), note = [cjp ? 'CJP' : '', pending ? t('sheet.weld.tbd') : '', tail].filter(Boolean).join(' ');
      const run = g ? 10 + gw + sw : fillet ? 14 : 6, far = reach + run + (note ? 3.2 + textWidth(note, 2) : 0), over = g?.double ? 7 : g || (both && fillet) ? 3.2 : note ? 2 : 0.5;
      const box = (d, up) => ({ x0: tip[0] + Math.min(d * reach, d * far) - 0.5, x1: tip[0] + Math.max(d * reach, d * far) + 0.5, y0: tip[1] + up - (g ? 7 : 3.2), y1: tip[1] + up + over });
      const ups = [...(g ? [] : [6]), 9.5, 13, 16.5, 20].map((up) => up + lift), ways = ups.flatMap((up) => [[want, up], [-want, up]]);
      const spot = (f, d, u) => ({ x0: tip[0] + d * reach * f, x1: tip[0] + d * reach * f, y0: tip[1] + u * f, y1: tip[1] + u * f });   // a point of the leader
      const through = (d, u) => [0.2, 0.4, 0.6, 0.8].some((f) => S.taken.some((t) => overlap(t, spot(f, d, u))));
      let open = ways.filter(([d, u]) => S.open(box(d, u)));
      if (!open.length) open = [23.5, 27, 30.5, 34].flatMap((up) => [[want, up + lift], [-want, up + lift]]).filter(([d, u]) => S.open(box(d, u)));   // a crowded joint: higher still, not over another symbol
      const [dir, up] = open.find(([d, u]) => !through(d, u)) || open[0] || ways[0];
      const kx = tip[0] + dir * reach, ky = tip[1] + up;                 // the leader's knee = the reference line's start
      const ll = Math.hypot(kx - tip[0], ky - tip[1]), jog = (f, o) => [tip[0] + (kx - tip[0]) * f - (ky - tip[1]) / ll * o, tip[1] + (ky - tip[1]) * f + (kx - tip[0]) / ll * o];
      S.P(g ? [tip, jog(0.84, 0.8), jog(0.7, -0.8), [kx, ky]] : [tip, [kx, ky]], { w: 0.18 });   // a broken leader: only the part the arrow comes from is beveled
      const a = Math.atan2(ky - tip[1], kx - tip[0]), ah = 1.6, aw = 0.55;   // a filled arrowhead at the joint
      S.P([tip, [tip[0] + ah * Math.cos(a) - aw * Math.sin(a), tip[1] + ah * Math.sin(a) + aw * Math.cos(a)], [tip[0] + ah * Math.cos(a) + aw * Math.sin(a), tip[1] + ah * Math.sin(a) - aw * Math.cos(a)]], { w: 0.18, closed: true, fill: true });
      const rx = kx + dir * run;
      S.P([[kx, ky], [rx, ky]], { w: 0.18 });
      const t0 = Math.min(kx, rx) + 6 + sw;                             // fillet or bevel: upright leg on the left, below the line (arrow side), and over it on the other side
      if (g) {
        for (const sg of g.double ? [-1, 1] : [-1]) {
          S.P([[t0, ky + sg * 4], [t0, ky], [t0 + gw, ky + sg * 4]], { w: 0.18 });
          S.T(fmt(g.angle) + '°', t0 + gw / 2, sg < 0 ? ky - 6.6 : ky + 5, 2, { align: 'center' });
          if (se) S.T(se, t0 - 0.8, sg < 0 ? ky - 2.6 : ky + 0.8, 2, { align: 'right' });
        }
        if (root) S.T(root, t0 + 0.4, ky - 3.8, 1.8);
        // across the line the backing bar, or the weld of the gouged back; a partial penetration is welded from the arrow side only
        if (cjp && !g.double && g.bar) S.P([[t0, ky], [t0, ky + 1.5], [t0 + gw, ky + 1.5], [t0 + gw, ky]], { w: 0.18 });
        else if (cjp && !g.double) S.P([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [t0 + gw / 2 - Math.cos(i * Math.PI / 8) * 1.8, ky + Math.sin(i * Math.PI / 8) * 1.8]), { w: 0.18 });
      } else if (fillet) for (const sg of both ? [-1, 1] : [-1]) {
        S.P([[t0, ky], [t0, ky + sg * 2.6], [t0 + 2.6, ky]], { w: 0.18, closed: true });
        S.T(wsz(size), t0 - 0.8, sg < 0 ? ky - 2.4 : ky + 0.8, 2, { align: 'right' });
      }
      if (note) weldTail(S, [rx, ky], dir, note);
      S.taken.push(box(dir, up), ...(g ? [0.4, 0.6, 0.8].map((f) => spot(f, dir, up)) : []));   // and a groove's broken leader
      if (allAround) S.C([kx, ky], 1.2, { w: 0.18 });
      S.welds.push({ x: tip[0], y: tip[1], size, allAround, ...(both ? { both } : {}), ...(cjp ? { cjp } : {}), ...(pjp ? { pjp } : {}), ...(note ? { note } : {}) });
    },
  };
  return S;
}

/** The tail of a weld symbol, at the end of its reference line, with what it says. */
function weldTail(S, [x, y], dir, text) {
  S.P([[x + dir * 2, y + 2], [x, y], [x + dir * 2, y - 2]], { w: 0.18 });
  S.T(text, x + dir * 2.7, y - 0.7, 2, dir < 0 ? { align: 'right' } : {});
}
/** What the symbol of a weld needs to know about it. */
const weldLook = (w) => ({ allAround: !!w.allRound, both: !!w.both, pending: !!w.pending, ...(w.kind === 'cjp' ? { cjp: w.groove || {} } : w.kind === 'pjp' ? { pjp: w.groove } : {}) });
/** A weld in words for the notes. */
function weldWords(w, marks) {
  const g = w.groove, say = { size: wsz(w.size), where: w.where.toLowerCase(), between: w.between.map((id) => marks.partMark.get(id)).join(' ' + t('sheet.weld.to') + ' ') };
  if (w.kind === 'cjp') return t('sheet.weld.cjp', { ...say, how: t('sheet.weld.cjp.' + (!g ? 'wps' : g.double ? 'double' : g.bar ? 'bar' : 'gouge'), g ? { angle: fmt(g.angle), root: tenthText(g.root) } : {}) });
  if (w.kind === 'pjp') return t(w.pending ? 'sheet.weld.pjp.pending' : g.double ? 'sheet.weld.pjp.double' : 'sheet.weld.pjp', { ...say, s: tenthText(g.depth), e: tenthText(g.throat), angle: fmt(g.angle), root: g.root > 0 ? t('sheet.weld.pjp.root', { root: tenthText(g.root) }) : '' });
  return t(w.pending ? 'sheet.weld.pending' : 'sheet.weld', say);
}
/** A text in lines no wider than w mm at height h, broken between words; the lines after the first are set in. */
function wrapped(text, w, h) {
  const out = [];
  for (const word of text.split(' ')) { const last = out[out.length - 1]; if (last !== undefined && textWidth(last + ' ' + word, h) <= w) out[out.length - 1] = last + ' ' + word; else out.push(out.length ? '   ' + word : word); }
  return out;
}

/** Paper box of a text item (axis-aligned around its turned outline), padded 0.4 mm. */
function textBox(s, x, y, h, o = {}) {
  const w = textWidth(s, h, o.bold), a = o.rot || 0, c = Math.cos(a), sn = Math.sin(a);
  const dx = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0;
  const pts = [[dx, -0.25 * h], [dx + w, -0.25 * h], [dx + w, h], [dx, h]].map(([u, v]) => [x + u * c - v * sn, y + u * sn + v * c]);
  return { x0: Math.min(...pts.map((p) => p[0])) - 0.4, x1: Math.max(...pts.map((p) => p[0])) + 0.4, y0: Math.min(...pts.map((p) => p[1])) - 0.4, y1: Math.max(...pts.map((p) => p[1])) + 0.4 };
}
/** Inside the frame and under the sheet's heading. */
const onSheet = (b) => b.x0 > 11 && b.x1 < SHEET.w - 11 && b.y1 < SHEET.h - 26;
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

const LEADER_NEAR = 20, LEADER_MAX = 40;   // mm on the paper
/** True when the segment p–q meets the box. */
function crossesBox(p, q, b) {
  let t0 = 0, t1 = 1;
  for (const [v, d, lo, hi] of [[p[0], q[0] - p[0], b.x0, b.x1], [p[1], q[1] - p[1], b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (v <= lo || v >= hi) return false; continue; }
    const m = (lo - v) / d, n = (hi - v) / d;
    t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n));
  }
  return t1 > t0;
}
/** True when a line or circle of the sheet runs through the letters of a label put at x, y, or within pad mm of them. */
function linesAt(S, s, x, y, h, o = {}, pad = 0) {
  // in the label's own axes, the letters alone: no descender or padding, so a label may stand close to its part
  const w = textWidth(s, h, o.bold), a = o.rot || 0, c = Math.cos(a), sn = Math.sin(a), dx = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0;
  const L = ([px, py]) => [(px - x) * c + (py - y) * sn, (y - py) * -c - (px - x) * sn], box = { x0: dx - pad, x1: dx + w + pad, y0: -pad, y1: 0.72 * h + pad };
  // that box on the sheet: what stays off it cannot run through it
  const xs = [box.x0, box.x1].flatMap((u) => [box.y0, box.y1].map((v) => x + u * c - v * sn)), ys = [box.x0, box.x1].flatMap((u) => [box.y0, box.y1].map((v) => y + u * sn + v * c));
  return itemsIn(S, Math.min(...xs) - 0.01, Math.min(...ys) - 0.01, Math.max(...xs) + 0.01, Math.max(...ys) + 0.01, (it) => {
    if (it.k === 'circle') { const q = L(it.c), near = Math.hypot(Math.max(box.x0 - q[0], 0, q[0] - box.x1), Math.max(box.y0 - q[1], 0, q[1] - box.y1)), far = Math.hypot(Math.max(q[0] - box.x0, box.x1 - q[0]), Math.max(q[1] - box.y0, box.y1 - q[1])); return near < it.r && far > it.r; }
    return crossesBox(L(it.p), L(it.q), box);
  });
}
const CELL = 8;   // mm
/** Is `f` true of one of the line segments { p, q } and circles drawn so far whose box meets x0 … y1? They are kept by paper cells, filled as the sheet grows; one in several cells may be asked again. */
function itemsIn(S, x0, y0, x1, y1, f) {
  const at = (v) => Math.floor(v / CELL), ix = S.index || (S.index = { done: 0, cells: new Map() });
  const put = (o, x0, y0, x1, y1) => {
    o.box = [x0, y0, x1, y1];
    for (let i = at(x0); i <= at(x1); i++) {
      let a = y0, b = y1;
      if (o.p && x1 - x0 > CELL && y1 - y0 > CELL) {      // a long slanting line: only the cells it goes through
        const y = (x) => o.p[1] + (o.q[1] - o.p[1]) * Math.max(0, Math.min(1, (x - o.p[0]) / (o.q[0] - o.p[0]))), u = y(i * CELL), v = y((i + 1) * CELL);
        a = Math.min(u, v) - 0.01; b = Math.max(u, v) + 0.01;
      }
      for (let j = at(a); j <= at(b); j++) { const k = cellKey(i, j), l = ix.cells.get(k); if (l) l.push(o); else ix.cells.set(k, [o]); }
    }
  };
  for (; ix.done < S.items.length; ix.done++) {
    const it = S.items[ix.done];
    if (it.k === 'circle') put({ k: 'circle', c: it.c, r: it.r }, it.c[0] - it.r, it.c[1] - it.r, it.c[0] + it.r, it.c[1] + it.r);
    else if (it.k === 'path') it.pts.forEach((p, i) => { const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null); if (q) put({ k: 'line', p, q }, Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])); });
  }
  for (let i = at(x0); i <= at(x1); i++) for (let j = at(y0); j <= at(y1); j++) for (const o of ix.cells.get(cellKey(i, j)) || []) if (o.box[0] <= x1 && o.box[2] >= x0 && o.box[1] <= y1 && o.box[3] >= y0 && f(o)) return true;
  return false;
}
/**
 * The shortest leader from one of the points `ats` to a place for a level label: the label and the leader clear of the
 * taken boxes, and with clearLines the label clear of the lines drawn. Null when there is none within reach.
 */
function leaderSpot(S, s, h, ats, clearLines, reach) {
  const far = reach + textWidth(s, h) + 2, taken = S.taken.filter((t) => ats.some((q) => t.x0 < q[0] + far && t.x1 > q[0] - far && t.y0 < q[1] + far && t.y1 > q[1] - far));
  // those boxes by cells of the paper: each try looks only at the ones by its label and its leader. A leader may start inside a box, and that one does not stop it
  const xs = ats.map((q) => q[0]), ys = ats.map((q) => q[1]), X0 = Math.min(...xs) - far, X1 = Math.max(...xs) + far, Y0 = Math.min(...ys) - far, Y1 = Math.max(...ys) + far, cells = new Map(), w = textWidth(s, h);
  const at8 = (v, lo, hi) => Math.floor(Math.max(lo, Math.min(hi, v)) / 8);
  for (const t of taken) for (let i = at8(t.x0, X0, X1); i <= at8(t.x1, X0, X1); i++) for (let j = at8(t.y0, Y0, Y1); j <= at8(t.y1, Y0, Y1); j++) { const k = cellKey(i, j), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
  const any = (x0, y0, x1, y1, f) => {
    for (let i = at8(x0 - 0.01, X0, X1), I = at8(x1 + 0.01, X0, X1); i <= I; i++) for (let j = at8(y0 - 0.01, Y0, Y1), J = at8(y1 + 0.01, Y0, Y1); j <= J; j++) if (cells.get(cellKey(i, j))?.some(f)) return true;
    return false;
  };
  const under = ats.map((q) => new Set(taken.filter((t) => overlap(t, { x0: q[0] - 0.01, x1: q[0] + 0.01, y0: q[1] - 0.01, y1: q[1] + 0.01 }))));
  for (let r = 5; r <= reach; r += 1.5) for (const [n, at] of ats.entries()) for (let i = 0; i < 24; i++) {
    const a = (i + 0.5) * Math.PI / 12, end = [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a)], right = end[0] >= at[0];
    const x = end[0] + (right ? 0.6 : -0.6), y = end[1] - 0.36 * h, o = right ? {} : { align: 'right' }, u = right ? 0 : -w, b = { x0: x + u - 0.4, x1: x + (u + w) + 0.4, y0: y - 0.25 * h - 0.4, y1: y + h + 0.4 };   // textBox's, to the last digit
    if (b.x0 < AREA.x0 || b.x1 > AREA.x1 || b.y0 < AREA.y0 || b.y1 > AREA.y1 || any(b.x0, b.y0, b.x1, b.y1, (t) => overlap(t, b))) continue;
    if (any(Math.min(at[0], end[0]), Math.min(at[1], end[1]), Math.max(at[0], end[0]), Math.max(at[1], end[1]), (t) => !under[n].has(t) && crossesBox(at, end, t))) continue;
    if (clearLines && linesAt(S, s, x, y, h, o, 0.7)) continue;   // the margin keeps it from fitting inside another part
    return { x, y, o, at, end, r };
  }
  return null;
}

/** Unique sorted values (within tol). */
export function uniq(vals, tol = 0.5) {
  const s = [...vals].filter(Number.isFinite).sort((a, b) => a - b), o = [];
  for (const v of s) if (!o.length || v - o[o.length - 1] > tol) o.push(v);
  return o;
}

/** Convex hull (Andrew's monotone chain), counter-clockwise. */
export function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/** Corners of a part's section box swept from t0 to t1 along it (world). */
/**
 * Hidden lines (0.4 D12). runsBehind(pts, closed, occluders) splits a polyline (paper points) where it passes inside any
 * occluder polygon (paper points; concave ones too): [{ pts, hidden }] in order. A point on an occluder's edge (within
 * 0.05 mm) counts as visible, so outlines that meet or share an edge stay drawn.
 */
export function runsBehind(pts, closed, occluders) {
  const segs = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) segs.push([pts[i], pts[(i + 1) % n]]);
  const out = [];
  const push = (a, b, hidden) => {
    const last = out[out.length - 1];
    if (last && last.hidden === hidden && Math.hypot(last.pts[last.pts.length - 1][0] - a[0], last.pts[last.pts.length - 1][1] - a[1]) < 1e-9) last.pts.push(b);
    else out.push({ pts: [a, b], hidden });
  };
  for (const [a, b] of segs) {
    const ts = [0, 1];
    for (const o of occluders) for (let k = 0; k < o.length; k++) {
      const t = segX(a, b, o[k], o[(k + 1) % o.length]);
      if (t !== null && t > 1e-9 && t < 1 - 1e-9) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] < 1e-9) continue;
      const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const m = P((ts[k] + ts[k + 1]) / 2);
      const hidden = occluders.some((o) => inPoly(m, o) && edgeDist(m, o) > 0.05);
      push(P(ts[k]), P(ts[k + 1]), hidden);
    }
  }
  return out;
}
function segX(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * q[1] - r[1] * q[0];
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return u >= -1e-9 && u <= 1 + 1e-9 ? t : null;
}
function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function edgeDist(p, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ab = [b[0] - a[0], b[1] - a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1];
    const k = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2)) : 0;
    best = Math.min(best, Math.hypot(p[0] - a[0] - ab[0] * k, p[1] - a[1] - ab[1] * k));
  }
  return best;
}
let ASM_DIMS = 'all';             // what assembly drawings dimension: 'all', or 'plates' = where the attached parts go, the holes being on each part's drawing
let ASM_3D = true;                // a 3D view on assembly drawings with room for one
let HIDDEN = true;                // hidden-line removal on (drawingSet's hiddenLines; off only to compare in tests)
/** Draws a polyline with its runs behind occluders left out (hidden = null) or in the hidden style. */
function drawHidden(S, pts, style, closed, occluders, hidden) {
  if (!occluders.length || !HIDDEN) { S.P(pts, { ...style, closed }); return; }
  const runs = runsBehind(pts, closed, occluders);
  if (runs.every((r) => !r.hidden)) { S.P(pts, { ...style, closed }); return; }
  for (const r of runs) if (!r.hidden) S.P(r.pts, style); else if (hidden) S.P(r.pts, hidden);
}

function boxCorners(part, t0 = 0, t1 = part.length) {
  if (part.outline && t0 < 1e-3 && t1 > part.length - 1e-3) return worldCorners(part);   // FX.852: the plate's own corners
  const w = part.profile.width / 2, d = part.profile.depth / 2, out = [];
  // a plane-cut end (mitre) puts each corner on its cut face
  const at = (t, u, v) => (part.endCuts?.start && Math.abs(t) < 1e-9 ? endX(part, 'start', u, v) : part.endCuts?.end && Math.abs(t - part.length) < 1e-9 ? endX(part, 'end', u, v) : t);
  for (const t of [t0, t1]) for (const [u, v] of [[-w, -d], [w, -d], [w, d], [-w, d]]) out.push(toWorld(part.frame, at(t, u, v), u, v, part.voff));
  return out;
}

/**
 * Where a hole is in its section: { u, v (its middle), axis ('u' | 'v'), t (from the first face to the last), steel (the steel it goes through:
 * both walls of a tube) }. A channel's web is at −u; an angle's leg along v too.
 */
export function holeSpot(p, h) {
  if (h.face === 'plate') return { u: h.y, v: 0, axis: 'v', t: p.t, steel: p.t };
  if (h.face === 'web') {
    const one = wallOf(p, h); if (one) return { u: one.u, v: h.y, axis: 'u', t: one.t, steel: one.t };   // a tube drilled through one wall
    const u = p.kind === 'C' ? -p.bf / 2 + p.tw / 2 : p.kind === 'L' ? -p.b / 2 + p.t / 2 : 0, t = p.kind === 'CHS' ? p.D : faceThickness(p, 'web');
    return { u, v: h.y, axis: 'u', t, steel: p.kind === 'RHS' || p.kind === 'CHS' ? 2 * p.t : t };
  }
  const t = p.kind === 'CHS' ? p.t : faceThickness(p, h.face);
  return { u: h.y, v: (h.face === 'top' ? 1 : -1) * (p.depth / 2 - t / 2), axis: 'v', t, steel: t };
}
/** A hole's center (world), axis (world, unit) and the thickness it goes through. */
export function holeGeom(part, h) {
  const s = holeSpot(part.profile, h);
  const f = part.frame;
  return { c: toWorld(f, h.x, s.u, s.v, part.voff), axis: f[s.axis], t: s.t, d: h.d, ...(h.slot ? { run: h.slot.run, along: (([c, q]) => add(mul(f.x, c), mul(h.face === 'web' ? f.v : f.u, q)))(slotDir(h)) } : {}) };
}

function frameOfSheet(S) { S.rect(10, 10, SHEET.w - 10, SHEET.h - 10, STYLE.thick); }

function titleBlock(S, tb, office) {
  if (office.layout) { ownBlock(S, SHEET, 'ga', office, tb); return; }
  const x0 = SHEET.w - 170, y0 = 10, x1 = SHEET.w - 10, y1 = 52, mid = SHEET.w - 90;
  const box = hasOffice(office) ? x1 - OFFICE_BOX : x1;   // the office's logo, name and address take the right end of the rows
  S.rect(x0, y0, x1, y1, STYLE.thick);
  S.T(tb.title, x0 + 2, y1 - 6, 3.6, { bold: true });
  const under = [tb.subtitle, ...(tb.project || [])].filter(Boolean), job = jobWords(office, tb.project);   // tb.project: the project's name, client and drawn by (SC.7, SuperCad Studio's export set)
  if (job.length) jobLines([...under, ...job], x1 - x0 - 4, [2.2, 1.8], 2).forEach(([s, h], i, all) => S.T(s, x0 + 2, all.length > 1 ? y1 - 9.2 - 2.6 * i : y1 - 10.5, h));
  else if (tb.subtitle || tb.project) S.T(under.join('   '), x0 + 2, y1 - 10.5, 2.2);
  const rows = [[t('sheet.tb.drawing'), tb.number, t('sheet.tb.scale'), tb.scale], [t('sheet.tb.model'), tb.model, t('sheet.tb.model-ref'), tb.ref], [t('sheet.tb.date'), tb.date, t('sheet.tb.sheet'), tb.sheet]];
  S.P([[x0, y1 - 12.5], [x1, y1 - 12.5]], STYLE.thin);
  rows.forEach((r, i) => {
    const y = y1 - 12.5 - (i + 1) * 8.5;
    S.P([[x0, y], [i < rows.length - 1 ? box : x1, y]], STYLE.thin);
    // beside the office's box a long value (a model's name) is written smaller, never into the box
    const [name, nh] = box < x1 ? fitText(r[1], 2.6, mid - x0 - 3, i === 0) : [r[1] || '', 2.6], [value, vh] = box < x1 ? fitText(r[3], 2.6, box - mid - 3) : [r[3] || '', 2.6];
    S.T(r[0], x0 + 2, y + 5.6, 1.8); S.T(name, x0 + 2, y + 1.6, nh, { bold: i === 0 });
    S.T(r[2], mid + 2, y + 5.6, 1.8); S.T(value, mid + 2, y + 1.6, vh);
  });
  S.P([[mid, y0 + 2.5], [mid, y1 - 12.5]], STYLE.thin);
  const dateRow = y1 - 12.5 - rows.length * 8.5;
  if (box < x1) officeBox(S, [box, dateRow, x1, y1 - 12.5], office);
  if (tb.drawnBy) {   // who drew it, beside the date
    const [value, h] = fitText(tb.drawnBy, 2.6, mid - x0 - 43);
    S.P([[x0 + 40, dateRow], [x0 + 40, dateRow + 8.5]], STYLE.thin);
    S.T(t('sheet.side.drawn'), x0 + 42, dateRow + 5.6, 1.8); S.T(value, x0 + 42, dateRow + 1.6, h);
  }
  S.T(t(ftin() ? 'sheet.tb.footer.ft' : 'sheet.tb.footer'), x0 + 2, y0 + 1, 1.7);
}

/** Where a sheet stands in its approval. */
function statusOf(log, hash) {
  const last = log[log.length - 1];
  return !last ? t('issue.st.new') : last.hash !== hash ? t('issue.st.changed', { rev: last.rev, date: last.date }) : last.note || t('issue.st.current', { rev: last.rev, date: last.date });
}

/** The same down the right side, with the revisions, where the sheet stands in its approval, and boxes to sign. */
function sideTitle(S, tb, log, hash, ptb, office) {
  if (office.layout) { ownBlock(S, SHEET, 'ga', office, tb); return; }
  const status = statusOf(log, hash);
  sideBlock(S, SHEET, { office, title: tb.title, sub: tb.subtitle, project: [...(tb.project?.length ? tb.project : [tb.model]), ...jobWords(office, tb.project)], status, revs: log, sign: ptb?.drawnBy || '',
    rows: [[t('sheet.tb.scale'), tb.scale], [t('sheet.tb.date'), tb.date], [t('sheet.tb.model-ref'), tb.ref], [t('sheet.tb.sheet'), tb.sheet]], number: [t('sheet.tb.drawing'), tb.number] });
}

// ---------------------------------------------------------------------------------------------
// General arrangement

const VIEW_DIR = {
  plan: () => ({ R: [1, 0, 0], U: [0, 1, 0], N: [0, 0, 1] }),
  elevY: () => ({ R: [1, 0, 0], U: [0, 0, 1], N: [0, -1, 0] }),   // on a lettered grid (y = at), seen from −y
  elevX: () => ({ R: [0, 1, 0], U: [0, 0, 1], N: [1, 0, 0] }),    // on a numbered grid (x = at), seen from +x
};

/** Parameter range [t0, t1] of a part's axis inside the slab lo ≤ p·A ≤ hi, or null. */
function clipAxis(part, A, lo, hi) {
  const s0 = dot(part.frame.o, A), k = dot(part.frame.x, A), L = part.length;
  if (Math.abs(k) < 1e-9) return s0 >= lo - 1e-6 && s0 <= hi + 1e-6 ? [0, L] : null;
  let a = (lo - s0) / k, b = (hi - s0) / k;
  if (a > b) [a, b] = [b, a];
  const t0 = Math.max(0, a), t1 = Math.min(L, b);
  return t1 - t0 > 1e-6 || (t1 >= t0 && L < 1e-6) ? [t0, t1] : null;
}

/**
 * The model in one GA view: { prims: [{ kind, pts (view mm), style, part, labelAt }], bbox }.
 * view = { kind, R, U, N, A (slab axis), lo, hi }.
 */
function gaContent(state, built, marks, view) {
  const prims = [];
  const P = (p) => [dot(p, view.R), dot(p, view.U)];
  const depthOf = (pts) => { const d = pts.map((p) => dot(p, view.N)); return [Math.min(...d), Math.max(...d)]; };   // toward the viewer
  for (const part of built.parts) {
    const x = part.frame.x, par = Math.abs(dot(x, view.N));
    const isMain = marks.asmOf.get(part.id) === part.id;
    const tag = isMain ? (marks.asmMark.get(part.id) || '') : '';
    if (view.kind === 'plan' && par > 0.02 && par < 0.98) {
      // sloped member in plan: dashed, full length, on the level its upper end reaches
      const top = part.start[2] >= part.end[2] ? part.start : part.end;
      if (top[2] < view.lo || top[2] > view.hi) continue;
      if (part.bends) { prims.push(...bentPrims(part, view, P, tag)); continue; }
      const a = P(toWorld(part.frame, 0, 0, 0, part.voff)), b = P(toWorld(part.frame, part.length, 0, 0, part.voff));
      const arc = part.curve ? rolledBand(part, 0, part.length, P).center : null;
      prims.push({ kind: 'line', pts: arc || [a, b], style: { w: 0.35, dash: [3, 1.5] }, part, tag, along: [a, b], ...(arc ? { arc, across: 0 } : {}), depth: depthOf(boxCorners(part)) });
      continue;
    }
    const r = clipAxis(part, view.A, view.lo, view.hi);
    if (!r) continue;
    const depth = depthOf(boxCorners(part, r[0], r[1]));
    // a member slanting through an elevation's band belongs to another elevation: leave it out
    if (view.kind === 'elevation' && par < 0.98 && r[1] - r[0] < part.length - 1e-6) continue;
    if (part.bends) { prims.push(...bentPrims(part, view, P, tag)); continue; }
    if (par >= 0.98) {
      const tm = (r[0] + r[1]) / 2, at = part.curve ? (u, v) => rolledPoint(part, tm, u, v) : (u, v) => toWorld(part.frame, tm, u, v, part.voff);
      for (const loop of part.profile.loops) prims.push({ kind: 'loop', pts: loop.map(([u, v]) => P(at(u, v))), style: STYLE.outline, part, tag, section: true, depth });
      continue;
    }
    if (part.outline && Math.abs(dot(part.frame.v, view.N)) > 0.99) {   // FX.852: seen face on: the true outline (and its cutouts)
      for (const loop of worldLoops(part)) prims.push({ kind: 'loop', pts: loop.map(P), style: STYLE.outline, part, tag, depth });
      continue;
    }
    if (part.curve) {   // rolled (curve.js): the band between its outer edges along the arc
      const band = rolledBand(part, r[0], r[1], P), arc = band.center, label = { along: [arc[0], arc[arc.length - 1]], arc, across: band.width }, deep = depthOf(band.corners);
      if (band.width / view.scaleHint < 0.8) prims.push({ kind: 'line', pts: arc, style: STYLE.thick, part, tag, ...label, depth: deep });
      else prims.push({ kind: 'loop', pts: band.loop, style: STYLE.outline, part, tag, ...label, depth: deep });
      if ((part.profile.kind === 'I' || part.profile.kind === 'C') && Math.abs(dot(part.frame.v, view.N)) < 0.02) {
        for (const sg of [1, -1]) prims.push({ kind: 'line', pts: stations(part.curve, r[0], r[1]).map((x) => P(rolledPoint(part, x, 0, sg * (part.profile.depth / 2 - part.profile.tf)))), style: STYLE.thin, owner: part.id, depth: deep });
      }
      continue;
    }
    const pts = hull(boxCorners(part, r[0], r[1]).map(P));
    const a = P(toWorld(part.frame, r[0], 0, 0, part.voff)), b = P(toWorld(part.frame, r[1], 0, 0, part.voff));
    const across = hullWidth(pts, a, b);
    if (across / view.scaleHint < 0.8) prims.push({ kind: 'line', pts: [a, b], style: STYLE.thick, part, tag, along: [a, b], depth });   // too thin to outline: one heavy line
    else prims.push({ kind: 'loop', pts, style: STYLE.outline, part, tag, along: [a, b], depth });
    // flange lines where the depth of an I or channel shows
    if ((part.profile.kind === 'I' || part.profile.kind === 'C') && Math.abs(dot(part.frame.v, view.N)) < 0.02) {
      for (const sg of [1, -1]) {
        const v = sg * (part.profile.depth / 2 - part.profile.tf);
        prims.push({ kind: 'line', pts: [P(toWorld(part.frame, r[0], 0, v, part.voff)), P(toWorld(part.frame, r[1], 0, v, part.voff))], style: STYLE.thin, owner: part.id, depth });
      }
    }
  }
  for (const ft of built.footings) {
    const f = ft.f, rot = (f.rotation || 0) * Math.PI / 180, c = Math.cos(rot), s = Math.sin(rot);
    const zs = [f.top - f.H, f.top];
    if (view.kind === 'plan') { if (f.top < view.lo || f.top - f.H > view.hi) continue; }
    else if (Math.abs(dot([f.x, f.y, 0], view.A) - (view.lo + view.hi) / 2) > (view.hi - view.lo) / 2 + Math.max(f.L, f.B) / 2) continue;   // DC.132: half the elevation's depth
    const corners = [];
    for (const z of zs) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) corners.push([f.x + c * a * f.L / 2 - s * b * f.B / 2, f.y + s * a * f.L / 2 + c * b * f.B / 2, z]);
    prims.push({ kind: 'loop', pts: hull(corners.map(P)), style: STYLE.footing, footing: f, tag: view.kind === 'plan' ? marks.footingMark?.get(f.id) || '' : '' });
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pr of prims) for (const [x, y] of pr.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { prims, bbox: Number.isFinite(x0) ? { x0, y0, x1, y1 } : null };
}

/** A rolled part from x = a to b in a view: its center line, the outline of its outer edges, its widest width there (view mm) and its corners in the world. */
function rolledBand(part, a, b, P) {
  const w = part.profile.width / 2, d = part.profile.depth / 2, xs = stations(part.curve, a, b);
  const center = xs.map((x) => P(rolledPoint(part, x, 0, 0)));
  const A = center[0], B = center[center.length - 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L;
  const hi = [], lo = [], corners = [];
  let width = 0;
  for (const x of xs) {
    const c = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => rolledPoint(part, x, u, v)), q = c.map(P);
    const k = q.map(([qx, qy]) => (qx - A[0]) * nx + (qy - A[1]) * ny);
    hi.push(q[k.indexOf(Math.max(...k))]); lo.push(q[k.indexOf(Math.min(...k))]); corners.push(...c);
    width = Math.max(width, Math.max(...k) - Math.min(...k));
  }
  return { center, loop: [...hi, ...lo.reverse()], width, corners };
}

/** A bent plate (bend.js) in a GA view: seen along its bend lines, its true side; else each leg and each bend outlined. */
function bentPrims(part, view, P, tag) {
  const B = part.bends, t2 = part.profile.t / 2, w = part.profile.width / 2;
  const at = (u, v, x) => { const [V, X] = formed(B, v, x); return toWorld(part.frame, X, u, V, part.voff); };
  const prim = (pts, over) => { const d = over.map((p) => dot(p, view.N)); return { kind: 'loop', pts, style: STYLE.outline, part, depth: [Math.min(...d), Math.max(...d)] }; };
  const cuts = [0, ...B.bends.flatMap((q) => [q.s0, q.s1]), part.length], pieces = [];
  for (let i = 0; i + 1 < cuts.length; i++) {   // leg, bend, leg …
    const n = i % 2 ? 8 : 1, pts = [];
    for (let k = 0; k <= n; k++) for (const [u, v] of [[-w, -t2], [w, -t2], [w, t2], [-w, t2]]) pts.push(at(u, v, cuts[i] + (cuts[i + 1] - cuts[i]) * k / n));
    pieces.push(pts);
  }
  const out = Math.abs(dot(part.frame.u, view.N)) > 0.98
    ? [prim(sideLoop(B, part.profile.t, part.length).map(([x, v]) => P(toWorld(part.frame, x, 0, v, part.voff))), pieces.flat())]
    : pieces.map((pts) => prim(hull(pts.map(P)), pts));
  // the mark is written along the leg that shows longest
  let along = null, best = 0;
  for (let i = 0; i + 1 < cuts.length; i += 2) { const a = P(at(0, 0, cuts[i])), b = P(at(0, 0, cuts[i + 1])), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; along = [a, b]; } }
  Object.assign(out[0], { tag, along });
  return out;
}

/** Width of a projected outline across the line a→b (view mm). */
function hullWidth(pts, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 1e-9) return Infinity;
  const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  const d = pts.map(([x, y]) => (x - a[0]) * nx + (y - a[1]) * ny);
  return Math.max(...d) - Math.min(...d);
}

/** Draws the prims at scale, with labels. M maps view mm → paper. */
function drawPrims(S, prims, M, s) {
  // hidden lines (0.4 D12): a part's lines behind a part wholly in front of it (nearer by 1 mm or more) are left out;
  // occluders are the outlined parts and sections (not footings, not single heavy lines)
  const mapped = prims.map((pr) => pr.pts.map(M));
  const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const occ = prims.map((pr, i) => (pr.kind === 'loop' && pr.part && pr.depth ? { i, id: pr.part.id, near: pr.depth[0], poly: mapped[i], box: bb(mapped[i]) } : null)).filter(Boolean);
  prims.forEach((pr, i) => {
    const q = mapped[i], closed = pr.kind === 'loop';
    const own = pr.part ? pr.part.id : pr.owner;
    let front = [];
    if (pr.depth && !pr.footing) {
      const b = bb(q);
      front = occ.filter((o) => o.id !== own && o.near >= pr.depth[1] + 1 && o.box[0] < b[2] && o.box[2] > b[0] && o.box[1] < b[3] && o.box[3] > b[1]).map((o) => o.poly);
    }
    drawHidden(S, q, pr.style, closed, front, null);
    if (pr.part) S.region('part:' + pr.part.id, q); else if (pr.footing) S.region('footing:' + pr.footing.id, q);
  });
  // one label per main part (its first prim), and per footing
  const done = new Set(), boxes = mapped.map(bb);
  for (const pr of prims) {
    if (!pr.tag) continue;
    const key = pr.part ? pr.part.id : pr.footing.id;
    if (done.has(key)) continue;
    done.add(key);
    const text = pr.part ? pr.tag + ' ' + plateText(pr.part.profileName) : pr.tag;
    if (pr.along) {
      const a = M(pr.along[0]), b = M(pr.along[1]);
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (ang > Math.PI / 2 + 1e-6) ang -= Math.PI; else if (ang <= -Math.PI / 2 + 1e-6) ang += Math.PI;
      // half the width the part is drawn with across its axis, then 1.2 mm clear; either side, then along it
      const nx = -Math.sin(ang), ny = Math.cos(ang), tx = Math.cos(ang), ty = Math.sin(ang);
      const half = pr.arc ? pr.across / s / 2 : pr.part ? Math.max(...prims.flatMap((q, i) => (q.part === pr.part ? mapped[i] : [])).map((q) => Math.abs((q[0] - a[0]) * nx + (q[1] - a[1]) * ny))) : 0;
      const off = Math.min(half, 6) + 1.2;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = (k) => (pr.arc ? M(pr.arc[Math.round((k + 0.5) * (pr.arc.length - 1))]) : [(a[0] + b[0]) / 2 + tx * k * len, (a[1] + b[1]) / 2 + ty * k * len]);   // a rolled part's label goes along its arc
      const cands = [];
      for (const along of [0, 0.25, -0.25, 0.4, -0.4]) for (const side of [off, -(off + 2.2), off + 3, -(off + 5.2)]) {
        const q = at(along);
        cands.push([q[0] + nx * side, q[1] + ny * side, { align: 'center', rot: ang }]);
      }
      // a leader points at the part where no other part runs, so braces that cross are told apart
      const ats = [0, 0.25, -0.25, 0.4, -0.4].map(at);
      const alone = ats.filter((q) => !prims.some((o, i) => o.part && o.part !== pr.part && boxes[i][0] < q[0] + 1 && boxes[i][2] > q[0] - 1 && boxes[i][1] < q[1] + 1 && boxes[i][3] > q[1] - 1 && mapped[i].some((p, j) => j + 1 < mapped[i].length + (o.kind === 'loop' ? 1 : 0) && crossesBox(p, mapped[i][(j + 1) % mapped[i].length], { x0: q[0] - 1, x1: q[0] + 1, y0: q[1] - 1, y1: q[1] + 1 }))));
      S.labelFree(text, cands, 2.2, alone.length ? alone : ats);
    } else {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of pr.pts.map(M)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      S.labelFree(text, [[x1 + 1, y1 + 0.8, {}], [x0 - 1, y1 + 0.8, { align: 'right' }], [x1 + 1, y0 - 3, {}], [x0 - 1, y0 - 3, { align: 'right' }], [x1 + 1, y1 + 4, {}], [x0 - 1, y0 - 6, { align: 'right' }]], 2.2, [[(x0 + x1) / 2, (y0 + y1) / 2]]);
    }
  }
}

function gridBubble(S, c, label) {
  S.C(c, 4, { w: 0.3 });
  S.taken.push({ x0: c[0] - 4.4, x1: c[0] + 4.4, y0: c[1] - 4.4, y1: c[1] + 4.4 });
  S.T(label, c[0], c[1] - 1.25, 3.2, { align: 'center' });
}

/** Fit: the scale and the paper origin for a view bbox with paper margins m = {l, r, b, t}. */
function fit(bbox, m) {
  const W = bbox.x1 - bbox.x0, H = bbox.y1 - bbox.y0;
  const roomW = AREA.x1 - AREA.x0 - m.l - m.r, roomH = AREA.y1 - AREA.y0 - m.b - m.t;
  const s = SCALES.find((n) => W / n <= roomW && H / n <= roomH) || SCALES[SCALES.length - 1];
  const ox = AREA.x0 + m.l + (roomW - W / s) / 2 - bbox.x0 / s, oy = AREA.y0 + m.b + (roomH - H / s) / 2 - bbox.y0 / s;
  return { s, M: ([x, y]) => [ox + x / s, oy + y / s] };
}
const grow = (b, x0, y0, x1, y1) => ({ x0: Math.min(b.x0, x0), y0: Math.min(b.y0, y0), x1: Math.max(b.x1, x1), y1: Math.max(b.y1, y1) });

export function planSheet(state, built, marks, level, i) {
  const lv = [...state.levels].sort((a, b) => a.z - b.z), k = lv.findIndex((l) => l.name === level.name);
  const below = k > 0 ? Math.min(PLAN_BAND, (level.z - lv[k - 1].z) / 2) : PLAN_BAND;
  const above = k < lv.length - 1 ? Math.min(PLAN_BAND, (lv[k + 1].z - level.z) / 2) : PLAN_BAND;
  const view = { kind: 'plan', ...VIEW_DIR.plan(), A: [0, 0, 1], lo: level.z - below, hi: level.z + above, scaleHint: 1e-9 };
  let { prims, bbox } = gaContent(state, built, marks, view);
  if (!prims.length) return null;
  const gx = state.grids.x, gy = state.grids.y;
  let bb = bbox;
  if (gx.length) bb = grow(bb, Math.min(...gx.map((g) => g.at)), bb.y0, Math.max(...gx.map((g) => g.at)), bb.y1);
  if (gy.length) bb = grow(bb, bb.x0, Math.min(...gy.map((g) => g.at)), bb.x1, Math.max(...gy.map((g) => g.at)));
  const { s, M } = fit(bb, { l: gy.length ? 34 : 6, r: gy.length ? 18 : 6, b: gx.length ? 18 : 6, t: gx.length ? 34 : 6 });
  prims = gaContent(state, built, marks, { ...view, scaleHint: s }).prims;
  const S = sheetBuilder();
  frameOfSheet(S);
  const [px0, py0] = M([bb.x0, bb.y0]), [px1, py1] = M([bb.x1, bb.y1]);
  // grids
  for (const g of gx) {
    const [x] = M([g.at, 0]);
    S.P([[x, py0 - 6], [x, py1 + 6]], STYLE.grid);
    gridBubble(S, [x, py1 + 10], g.label); gridBubble(S, [x, py0 - 10], g.label);
  }
  for (const g of gy) {
    const [, y] = M([0, g.at]);
    S.P([[px0 - 6, y], [px1 + 6, y]], STYLE.grid);
    gridBubble(S, [px0 - 10, y], g.label); gridBubble(S, [px1 + 10, y], g.label);
  }
  if (gx.length > 1) S.chainH(gx.map((g) => g.at), (v) => M([v, 0])[0], py1 + 19, py1 + 15, 7, 'grids');
  if (gy.length > 1) S.chainV(gy.map((g) => g.at), (v) => M([0, v])[1], px0 - 19, px0 - 15, -7, 'grids');
  drawPrims(S, prims, M, s);
  S.T(t('sheet.plan.title', { level: level.name }) + ' (' + (level.z >= 0 ? '+' : '') + lenText(level.z) + ')  ' + ratio(s), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
  S.T(t('sheet.plan.sub', { below: lenText(below), above: lenText(above) }), AREA.x0 + 2, AREA.y1 + 3.5, 2);
  return { id: 'plan:' + level.name, kind: 'plan', title: t('sheet.plan.title', { level: level.name }), scale: ratio(s), S, sortKey: i, at: { M, lo: view.lo, hi: view.hi } };
}

export function elevationSheet(state, built, marks, grid, axis, i) {
  const isY = axis === 'y';                                   // a lettered grid: the line y = at
  const dir = isY ? VIEW_DIR.elevY() : VIEW_DIR.elevX();
  const A = isY ? [0, 1, 0] : [1, 0, 0];
  const depth = elevDepthOf(state, grid);   // DC.132: this elevation's own depth, else the project's, else 1000 mm
  const view = { kind: 'elevation', ...dir, A, lo: grid.at - depth, hi: grid.at + depth, scaleHint: 1e-9 };
  let { prims, bbox } = gaContent(state, built, marks, view);
  if (!prims.some((p) => p.part)) return null;
  const cross = isY ? state.grids.x : state.grids.y;          // grids that cross this one, along R
  const levels = [...state.levels].sort((a, b) => a.z - b.z);
  let bb = bbox;
  if (cross.length) bb = grow(bb, Math.min(...cross.map((g) => g.at)), bb.y0, Math.max(...cross.map((g) => g.at)), bb.y1);
  bb = grow(bb, bb.x0, Math.min(...levels.map((l) => l.z)), bb.x1, Math.max(...levels.map((l) => l.z)));
  const { s, M } = fit(bb, { l: levels.length > 1 ? 28 : 8, r: 34, b: cross.length > 1 ? 24 : 8, t: cross.length ? 18 : 6 });
  prims = gaContent(state, built, marks, { ...view, scaleHint: s }).prims;
  const S = sheetBuilder();
  frameOfSheet(S);
  const [px0, py0] = M([bb.x0, bb.y0]), [px1, py1] = M([bb.x1, bb.y1]);
  for (const g of cross) {
    const [x] = M([g.at, 0]);
    S.P([[x, py0 - 3], [x, py1 + 6]], STYLE.grid);
    gridBubble(S, [x, py1 + 10], g.label);
  }
  for (const l of levels) {
    const [, y] = M([0, l.z]);
    S.P([[px0 - 4, y], [px1 + 8, y]], STYLE.level);
    S.P([[px1 + 8, y], [px1 + 10.5, y + 2.5], [px1 + 5.5, y + 2.5]], { w: 0.25, closed: true });
    S.label(l.name, px1 + 12, y + 0.8, 2.5, { bold: true });
    S.T((l.z >= 0 ? '+' : '') + fmt(l.z), px1 + 12, y - 2.8, 2.2);
  }
  if (cross.length > 1) S.chainH(cross.map((g) => g.at), (v) => M([v, 0])[0], py0 - 12, py0 - 4, -7, 'grids');
  if (levels.length > 1) S.chainV(levels.map((l) => l.z), (v) => M([0, v])[1], px0 - 14, px0 - 5, -7, 'levels');
  drawPrims(S, prims, M, s);
  const from = isY ? t('sheet.elev.from-y') : t('sheet.elev.from-x');
  S.T(t('sheet.elev.title', { grid: grid.label }) + '  ' + ratio(s), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
  S.T(t('sheet.elev.sub', { grid: grid.label, from, band: lenText(depth) }), AREA.x0 + 2, AREA.y1 + 3.5, 2);
  return { id: 'elevation:' + axis + ':' + grid.label, kind: 'elevation', title: t('sheet.elev.title', { grid: grid.label }), scale: ratio(s), S, sortKey: i };
}

// ---------------------------------------------------------------------------------------------
// Assembly drawings

/**
 * Everything in an assembly in the main part's own frame: { main, subs, boxes, holes, bolts, welds, ext, left }.
 * Local coordinates [x, u, v]: x along the main part from its cut start, (u, v) from its section center. A rolled main part (curve.js) is taken
 * as cut, before rolling: x is measured along its center line, as on its own shop drawing, and what is welded on moves along with it, unstretched.
 */
export function assemblyGeometry(built, marks, mainId, edgeWelds = []) {
  // a hole or a cope typed off the steel (on-steel.js) is not drawn; `left` names the marks it was left out of
  const asBuilt = built.byId.get(mainId), whole = straight(asBuilt), main = onSteelOnly(whole), left = new Set(main === whole ? [] : [marks.partMark.get(mainId)]);
  const subs = built.parts.filter((p) => p.id !== mainId && marks.asmOf.get(p.id) === mainId).map((p) => { const q = onSteelOnly(p); if (q !== p) left.add(marks.partMark.get(p.id)); return q; });
  const f = main.frame;
  // FX.852: a plate that is the main part of a built-up member (or has its own outline) is drawn with its face to the front:
  // the view's (x, u, v) is the plate's (x, −v, u)
  const face = main.type === 'plate' && !main.conn && !!(main.outline || (subs.length && main.asmAs));
  const loc = (w) => { const l = toLocal(f, w, main.voff); return face ? [l.x, -l.v, l.u] : [l.x, l.u, l.v]; };
  const dir = (a) => (face ? [dot(a, f.x), -dot(a, f.v), dot(a, f.u)] : [dot(a, f.x), dot(a, f.u), dot(a, f.v)]);
  const middle = (p) => loc(toWorld(p.frame, p.length / 2, 0, 0, p.voff)), shift = new Map(asBuilt.curve ? subs.map((p) => { const x = middle(p)[0]; return [p, alongPart(asBuilt, x) - x]; }) : []);
  const on = (p, q) => (shift.has(p) ? [q[0] + shift.get(p), q[1], q[2]] : q);
  const boxes = subs.map((p) => ({ part: p, pts: boxCorners(p).map((q) => on(p, loc(q))), mark: marks.partMark.get(p.id), center: on(p, middle(p)) }));
  const holes = [];
  for (const p of [main, ...subs]) for (const h of p.holes) { const g = holeGeom(p, h); holes.push({ part: p, conn: h.conn || p.conn || null, c: on(p, loc(g.c)), a: dir(g.axis), t: g.t, d: g.d, size: holeSize(h), ...(g.run ? { run: g.run, along: dir(g.along) } : {}) }); }
  const conns = new Set(subs.map((p) => p.conn).filter(Boolean));
  const bolts = built.bolts.filter((b) => conns.has(b.conn) || conns.has(b.also));
  const ids = new Set([mainId, ...subs.map((p) => p.id)]);
  const welds = built.welds.filter((w) => w.between.every((x) => ids.has(x)));
  const pd = face ? faceSection(main.profile.t, -main.profile.b / 2, main.profile.b / 2) : main.profile;
  const all = [[0, -pd.width / 2, -pd.depth / 2], [main.length, pd.width / 2, pd.depth / 2], ...boxes.flatMap((b) => b.pts)];
  const ext = [0, 1, 2].map((k) => [Math.min(...all.map((p) => p[k])), Math.max(...all.map((p) => p[k]))]);
  const edge = edgeWelds.filter((w) => ids.has(w.on)).map((w) => { const p = built.byId.get(w.on), q = p && edgeWeldPath(p, w); return q && { size: w.size, length: q.length, side: w.side, tip: loc(q.mid), mark: marks.partMark.get(w.on) }; }).filter(Boolean);   // FX.1358
  return { main, subs, boxes, holes, bolts, welds, edge, ext, face, section: pd, left: [...left] };
}
/** A plate's cross-section seen along it, for the face-on assembly views: t wide, from v = lo to hi. */
const faceSection = (t, lo, hi) => ({ kind: 'PL', width: t, depth: hi - lo, t, loops: [[[-t / 2, lo], [t / 2, lo], [t / 2, hi], [-t / 2, hi]]] });

/** A row of heights beside a view and the overall height after it. */
function sideRow(S, all, at, line, from, view) {
  const D = dimStyle(), vals = D.heights ? all : all.length ? [all[0], all[all.length - 1]] : all;   // heights left out: the overall only
  if (vals.length < 2) return;
  const sg = line < from ? -1 : 1;
  const end = vals.length > 2 ? rowV(S.row('v', view), { vals, at, line, from, ord: 'need' }) : line - sg * far(5);
  const by = S.track.conns;
  S.track.using(null);   // the overall measures the steel, not a connection
  if (D.overall) S.dimV(at(vals[0]), at(vals[vals.length - 1]), end + sg * far(5), vals.length > 2 ? end + sg * 0.5 : from, vals[vals.length - 1] - vals[0], view);
  S.track.using(by);
}

/**
 * The whole assembly seen from its start, front and top, in the largest room left on the sheet; none when it would be too small to
 * help. Put on last, so nothing else moves, and left out of the sheet's content hash (the other views show what changes).
 */
function view3d(S, G) {
  const { main, subs, face } = G, f = main.frame, [x, front, up] = face ? [f.x, f.v, f.u] : [f.x, mul(f.u, -1), f.v];
  const N = norm(add(add(mul(x, -0.55), front), mul(up, 0.6))), U = norm(sub(up, mul(N, dot(up, N)))), R = cross(U, N), o = f.o;
  const solids = [main, ...subs].map(partSolid);   // as it leaves the shop: its bolts and rods are put in on site
  const pts = solids.flatMap((s) => s.faces.flatMap((q) => q.loops[0])).map((p) => sub(p, o)), at = (d) => { const v = pts.map((p) => dot(p, d)); return [Math.min(...v), Math.max(...v)]; };
  const [x0, x1] = at(R), [y0, y1] = at(U), w = x1 - x0, h = y1 - y0, scaleFor = (rw, rh) => SCALES.find((n) => w / n <= rw - 8 && h / n <= rh - 13);
  const boxes = S.items.map((it) => {
    if (it.k === 'text') return textBox(it.s, it.x, it.y, it.h, it);
    if (it.k === 'circle') return { x0: it.c[0] - it.r, x1: it.c[0] + it.r, y0: it.c[1] - it.r, y1: it.c[1] + it.r };
    const xs = it.pts.map((p) => p[0]), ys = it.pts.map((p) => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }).filter((b) => b.x1 - b.x0 < SHEET.w - 25 || b.y1 - b.y0 < SHEET.h - 25);   // not the sheet's own frame
  if (!SHEET.strip) boxes.push({ x0: SHEET.w - 282, x1: SHEET.w, y0: 0, y1: 54 });   // the title block and the revision table
  const room = freeRoom(boxes, { x0: 13, y0: 13, x1: SHEET.w - 13, y1: SHEET.h - 13 }, (rw, rh) => { const n = scaleFor(rw, rh); return n && Math.max(w, h) / n >= 45 ? 1e6 / n + Math.min(rw * rh, 9e4) / 1e5 : 0; });
  if (!room) return;
  const n = scaleFor(room.x1 - room.x0, room.y1 - room.y0), cx = (room.x0 + room.x1) / 2, cy = (room.y0 + room.y1) / 2 - 2.5, M = (p) => [cx + (p[0] - (x0 + x1) / 2) / n, cy + (p[1] - (y0 + y1) / 2) / n];
  const first = S.items.length, { lines } = viewOf(solids, { o, R, U, N, win: [x0 - 50, x1 + 50, y0 - 50, y1 + 50], step: Math.max(5, n) });
  for (const l of lines) S.P(l.map(M), STYLE.thin);
  S.T(t('sheet.view.3d'), cx, cy + h / n / 2 + 3, 2.4, { bold: true, align: 'center' });
  for (let k = first; k < S.items.length; k++) S.items[k].ref = true;
}

export function assemblySheet(built, marks, row, i, edgeWelds = [], { state = null, boltsOf = boltsFor(built, marks) } = {}) {
  const G = assemblyGeometry(built, marks, row.ids[0], edgeWelds);
  // FX.1358: pieces of one mark may carry different edge welds (the mark does not tell them apart): the sheet says so
  const sig = (id) => JSON.stringify(assemblyGeometry(built, marks, id, edgeWelds).edge.map((w) => [w.size, Math.round(w.length), w.side]).sort());
  const edgeDiffers = edgeWelds.length > 0 && row.ids.length > 1 && new Set(row.ids.map(sig)).size > 1;
  const { main, boxes, holes, ext, face } = G;
  const p = G.section, L = main.length;
  // FX.852: a face-on main plate's own corners (x, height), and the heights it has at its two ends
  const faceLoops = face ? worldLoops(main, 0, 3).map((l) => l.map((w) => { const q = toLocal(main.frame, w, main.voff); return [q.x, q.u]; })) : null;
  const corners = face ? (main.outline ? [main.outline.pts, ...(main.outline.inner || [])].flat() : [[0, -p.depth / 2], [L, p.depth / 2]]) : [];
  const endSpan = (end) => { const at = corners.filter((q) => (end === 'start' ? q[0] < 0.5 : q[0] > L - 0.5)).map((q) => q[1]); return at.length > 1 ? [Math.min(...at), Math.max(...at)] : [-p.depth / 2, p.depth / 2]; };
  const S = sheetBuilder();
  frameOfSheet(S);
  const [ex, eu, ev] = ext;
  // the layout from the sheet (A3: length room 262, depth 48, width 32, front view at 192, top view at 168, end views at
  // x 362 in rooms 62 × 56, part list and notes from y 104 down): rooms grow with k, dimension gaps stay;
  // on a long low sheet (a custom size) the length keeps to what the height has room for
  const k = SHEET.k, W = SHEET.w, Hs = SHEET.h;
  const roomX = Math.min(W, 1.6 * Hs) - 28 - 62 * k - 68, roomV = 48 * k, roomU = 32 * k;
  // scales: length, then depth / width across where they would be too thin to read
  const nx = pickScale(ex[1] - ex[0], roomX);
  let nv = nx, nu = nx;
  if ((ev[1] - ev[0]) / nx < 20) nv = pickScale(ev[1] - ev[0], roomV);
  if ((eu[1] - eu[0]) / nx < 15) nu = pickScale(eu[1] - eu[0], roomU);
  const X0 = 28, X = (x) => X0 + (x - ex[0]) / nx;
  // front view: x across, v up; on sheets bigger than A3 it hangs from the top (under the assembly's heading)
  const yb = k > 1 ? Hs - 50 - (ev[1] - ev[0]) / nv : Hs - 105 * k, Yf = (v) => yb + (v - ev[0]) / nv;
  // dimensions along the length: the plates' edges and the holes in one row while every figure has room, else a row each
  const few = (list) => (list.length <= 12 ? list : []);   // a many-cornered outline is dimensioned on its own part drawing
  const DS = dimStyle(), noHoles = ASM_DIMS === 'plates' || !DS.holes;   // the set's dimension style (dim-style.js)
  const tol = face ? 2 : 0.5, drilled = noHoles ? [] : holes, across = drilled.filter((h) => Math.abs(h.a[0]) < 0.5);
  const span = (b) => { const v = b.pts.map((q) => q[0]); return [Math.min(...v), Math.max(...v)]; };
  const edge = ([a, b]) => (b - a < 30 && a > 0.5 && b < L - 0.5 ? [a] : [a, b]);   // a thin plate between the ends: its near face only
  const edges = DS.edges ? boxes : [], outline = DS.edges ? few(corners.map((q) => q[0])) : [];
  const all = uniq([ex[0], ex[1], ...edges.flatMap((b) => (ASM_DIMS === 'plates' ? edge(span(b)) : span(b))), ...across.map((h) => h.c[0]), ...outline], tol);
  const tight = spacings(all).slice(1, -1).some((s) => (s.b - s.a) / nx < textWidth(s.label, DS.h) + 1);
  const rowsX = !tight ? [{ vals: all }] : [
    { name: 'plates', vals: uniq([ex[0], ex[1], ...edges.flatMap((b) => edge(span(b))), ...outline], tol) },
    { name: 'holes', vals: uniq([ex[0], ex[1], ...across.filter((h) => h.part === main).map((h) => h.c[0])], tol) },
  ].filter((r) => r.vals.length > 2);
  // the connections a row of stations measures (dim-adjust.js using): the plates whose faces and the holes whose centres are on it
  const connsAt = (vals, ax, hs = drilled, bs = edges, mir = 1) => {
    const out = [];   // [station, connection]
    for (const b of bs) if (b.part.conn) for (const q of b.pts) for (const s of vals) if (Math.abs(s - mir * q[ax]) <= tol) out.push([s, b.part.conn]);
    for (const h of hs) if (h.conn) for (const s of vals) if (Math.abs(s - mir * h.c[ax]) <= tol) out.push([s, h.conn]);
    const seen = new Set();
    return out.filter((p) => { const k = Math.round(p[0] * 10) + '|' + p[1]; if (seen.has(k)) return false; seen.add(k); return true; });
  };
  const yt = yb - (rowsX.some((r) => r.vals.length > 2) ? far(14 + 16 * rowsX.length) : far(24)), Yt = (u) => yt - (eu[1] - u) / nu;                 // top view: x across, u up (its top at yt)
  S.track.frame('front', (x) => X(x), (v) => Yf(v), [X(ex[0]), Yf(ev[0]), X(ex[1]), Yf(ev[1])]);   // for dimensions added on the sheet (dim-adjust.js)
  S.track.frame('top', (x) => X(x), (u) => Yt(u), [X(ex[0]), Yt(eu[0]), X(ex[1]), Yt(eu[1])]);
  const band = Math.min(104, yt - roomU - 8);                             // part list and notes start here, going down
  const mainMark = row.main, asmMark = row.mark;

  // ---- front view (looking at the web): main outline with copes, flange lines, plates, holes ----
  const cope = (end, side) => main.cuts.find((c) => c.kind === 'cope' && c.end === end && c.side === side);
  const h2 = p.depth / 2;
  const notch = [], rr = [];
  const bs = cope('start', 'bottom'), be = cope('end', 'bottom'), te = cope('end', 'top'), ts = cope('start', 'top');
  // square ends at 0 and L; a mitre's (0.7.1 71.20) where its cut face crosses the web's plane
  const xs0 = (v) => endX(main, 'start', 0, v), xs1 = (v) => endX(main, 'end', 0, v);
  const one = (q) => { notch.push(q); rr.push(0); };
  if (bs) pushNotch(notch, rr, bs, [0, -h2 + bs.depth], [bs.length, -h2 + copeIn(bs)], [bs.length, -h2]); else one([xs0(-h2), -h2]);
  if (be) pushNotch(notch, rr, be, [L - be.length, -h2], [L - be.length, -h2 + copeIn(be)], [L, -h2 + be.depth]); else one([xs1(-h2), -h2]);
  if (te) pushNotch(notch, rr, te, [L, h2 - te.depth], [L - te.length, h2 - copeIn(te)], [L - te.length, h2]); else one([xs1(h2), h2]);
  if (ts) pushNotch(notch, rr, ts, [ts.length, h2], [ts.length, h2 - copeIn(ts)], [0, h2 - ts.depth]); else one([xs0(h2), h2]);
  const out = tessellate(filletLoop(notch, rr));   // a cope's inside corner with its radius (cope.js)
  if (face) for (const loop of faceLoops) S.P(loop.map(([x, v]) => [X(x), Yf(v)]), { ...STYLE.thick, closed: true });
  else S.P(out.map(([x, v]) => [X(x), Yf(v)]), { ...STYLE.thick, closed: true });
  S.region('part:' + main.id, out.map(([x, v]) => [X(x), Yf(v)]));
  const inner = p.kind === 'I' || p.kind === 'C' ? p.tf : p.kind === 'RHS' || p.kind === 'CHS' ? p.t : 0;
  if (inner) for (const side of ['top', 'bottom']) {
    const v = side === 'top' ? h2 - inner : -h2 + inner;
    const a = cope('start', side), b = cope('end', side);
    const x0 = a && Math.min(a.depth, copeIn(a)) > inner ? a.length : xs0(v), x1 = b && Math.min(b.depth, copeIn(b)) > inner ? L - b.length : xs1(v);
    if (x1 > x0) S.P([[X(x0), Yf(v)], [X(x1), Yf(v)]], p.kind === 'I' || p.kind === 'C' ? STYLE.outline : STYLE.hidden);
  }
  S.P([[X(ex[0]) - 3, Yf(0)], [X(ex[1]) + 3, Yf(0)]], STYLE.center);
  const projBox = (b, i1, i2, Fi, Fj) => hull(b.pts.map((q) => [Fi(q[i1]), Fj(q[i2])]));
  // hidden lines (0.4 D12): the front view looks from −u, the top view from +v; a plate wholly behind the main part's
  // web (front) or top flange (top) is drawn dashed where the main part covers it
  const k0 = p.kind;
  const webFar = k0 === 'I' ? p.tw / 2 : k0 === 'C' ? -p.width / 2 + p.tw : k0 === 'RHS' || k0 === 'CHS' ? -p.width / 2 + p.t : k0 === 'L' ? -p.width / 2 + p.t : null;
  const flangeUnder = k0 === 'I' || k0 === 'C' ? p.depth / 2 - p.tf : k0 === 'RHS' || k0 === 'CHS' ? p.depth / 2 - p.t : null;
  const frontOcc = webFar === null ? [] : [out.map(([x, v]) => [X(x), Yf(v)])];
  const behindWeb = (b) => webFar !== null && Math.min(...b.pts.map((q) => q[1])) >= webFar - 0.01;
  const places = [];   // where the plates' marks go: { x, y, marks, ids }
  for (const b of boxes) {
    const pts = projBox(b, 0, 2, X, Yf);
    drawHidden(S, pts, STYLE.outline, true, behindWeb(b) ? frontOcc : [], STYLE.hidden);
    S.region('part:' + b.part.id, pts);
    const top = Math.max(...pts.map((q) => q[1])), cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
    const at = places.find((q) => Math.abs(q.x - cx) < 1 && Math.abs(q.y - top) < 1);   // a plate on each side of the web: one label for the two
    if (!at) places.push({ x: cx, y: top, marks: [b.mark], ids: [b.part.id] }); else { at.ids.push(b.part.id); if (!at.marks.includes(b.mark)) at.marks.push(b.mark); }
  }
  // a plate inside the member's outline has its mark above the member, not over its lines; a welded one leaves the arrow's side free
  const welded = new Set(G.welds.flatMap((w) => w.between)), xMidPaper = (X(ex[0]) + X(ex[1])) / 2;
  const opens = (ids) => { const w = G.welds.find((x) => x.open && ids.some((id) => x.between.includes(id))), k = w ? dot(w.open, main.frame.x) : 0; return Math.abs(k) > 0.7 ? Math.sign(k) : 0; };   // the way along the member a part's groove weld opens to: its arrow comes from there
  for (const q of places.sort((a, b) => a.x - b.x)) S.marksAt(q.marks, { x: q.x, top: q.y, y: !face && q.y < Yf(h2) + 0.1 && q.y > Yf(-h2) ? Yf(h2) : q.y, side: !q.ids.some((id) => welded.has(id)) ? 0 : -opens(q.ids) || (q.x <= xMidPaper ? -1 : 1) });
  // a face-on main plate carries its mark inside its face (above it sits the flange's)
  if (face) { const a = main.outline ? corners.filter((q) => q[0] < 0.5).map((q) => q[1]) : [-h2, h2]; S.label(mainMark, X(L * 0.7), Yf((Math.min(...a) + (a.length ? Math.max(...a) : h2)) / 2), 2.6, { align: 'center', bold: true }); }
  else S.marksAt([mainMark], { x: X((ex[0] + ex[1]) / 2), top: Yf(ev[1]) + 0.5 }, 2.6, { bold: true });
  drawHoles(S, holes, 0, 2, 1, X, Yf, 1 / nv);
  // weld symbols: at each welded part's joint with the main part (the top corner where they meet), one per part
  for (const w of [...G.welds.filter((x) => x.open), ...G.welds.filter((x) => !x.open)]) {   // a groove's symbol is the larger: it finds its place first
    const b = boxes.find((bx) => w.between.includes(bx.part.id));
    if (!b || w.zone < 0) continue;   // the groove at an end's other flange is as the first one's, which says so
    const xs = b.pts.map((q) => q[0]), vs = b.pts.map((q) => q[2]);
    const bx0 = Math.min(...xs), bx1 = Math.max(...xs), bv1 = Math.max(...vs), bv0 = Math.min(...vs);
    let tip;
    if (face && bx1 - bx0 > L / 2) {                              // a flange along a built-up member: on the flange itself
      const e = main.outline ? [endSpan('start'), endSpan('end')] : [[-h2, h2], [-h2, h2]];
      const f = b.center[2] > 0 ? 0.35 : 0.65, side = b.center[2] > 0 ? 1 : 0;
      tip = [X(L * f), Yf(e[0][side] + (e[1][side] - e[0][side]) * f)];
    } else if (bx0 >= -0.5 && bx1 <= L + 0.5) {                         // beside the main part (a tab on a column face): at the face
      const above = bv0 >= h2 - 0.5;
      tip = [X((bx0 + bx1) / 2), Yf(above ? h2 : bv1 <= -h2 + 0.5 ? -h2 : Math.min(bv1, h2))];
    } else {                                                       // at an end (end plate, base plate): the end's top corner
      const xc = bx1 <= L / 2 ? Math.max(0, bx1) : Math.min(L, bx0);
      tip = [X(xc), Yf(w.zone === 0 ? 0 : Math.min(bv1, h2))];   // zone 0: the web's own fillets, where the flanges are grooved
    }
    const faced = w.open ? opens([b.part.id]) : 0, right = faced ? faced > 0 : tip[0] <= xMidPaper;
    if (faced) tip[0] = X(right ? bx1 : bx0);
    // the same weld at the same spot (a plate on each side of the web) is one symbol; the notes count the places
    if (S.welds.some((q) => Math.hypot(q.x - tip[0], q.y - tip[1]) < 1 && q.size === w.size && q.allAround === !!w.allRound && !!q.both === !!w.both)) continue;
    S.weldSymbol(tip, w.size, { ...weldLook(w), tail: w.zone ? t('sheet.weld.typ') : '', dir: right ? 1 : -1 });
  }
  // FX.1358: a fillet along a plate edge: the symbol at the middle of the weld
  for (const w of G.edge) {
    const tip = [X(w.tip[0]), Yf(w.tip[2])];
    if (S.welds.some((q) => Math.hypot(q.x - tip[0], q.y - tip[1]) < 1 && q.size === w.size)) continue;
    S.weldSymbol(tip, w.size, { dir: tip[0] <= xMidPaper ? 1 : -1 });
  }

  // dimensions: stations along x (holes seen in this or the top view, plate edges), overall below
  let low = Yf(ev[0]);
  rowsX.forEach((r, i) => {
    if (r.vals.length < 3) return;
    const line = low - far(i ? 5 : 8), from = i ? line + 1.5 : low - 1;
    S.track.using(connsAt(r.vals, 0, r.name === 'plates' ? [] : across, r.name === 'holes' ? [] : edges));
    S.track.begin('front', 'h', from, 'r' + sigOf(r.vals));   // the row's name moves with it
    low = rowH(S.row('h', 'front'), { vals: r.vals, at: X, line, from, ord: 'always', lo: X(ex[0]) - 6, hi: X(ex[1]) + 6 });
    if (r.name) S.T(t('sheet.row.' + r.name), X(ex[0]) - 7, line - 5, 1.9, { align: 'right' });
    S.track.end();
    S.track.using(null);
  });
  // the main plate's own length too, when a flange's square end reaches past it
  if (DS.overall && face && Math.round(ex[1] - ex[0]) !== Math.round(L)) { low = Math.min(low - far(3.5), Yf(ev[0]) - far(8)); S.dimH(X(0), X(L), low, Yf(ev[0]) - 1, L, 'front'); }
  if (DS.overall) S.dimH(X(ex[0]), X(ex[1]), Math.min(low - far(3.5), Yf(ev[0]) - far(8)), low - (low < Yf(ev[0]) ? 0.5 : 1), ex[1] - ex[0], 'front');   // extension lines from under the rows, not through them
  if (face && DS.overall) {   // the web's depth at each end, and the overall height
    const a = endSpan('start'), b = endSpan('end');
    S.dimV(Yf(a[0]), Yf(a[1]), X(ex[0]) - 7, X(0) - 1, a[1] - a[0], 'front');
    S.dimV(Yf(b[0]), Yf(b[1]), X(ex[1]) + 8, X(L) + 1, b[1] - b[0], 'front');
    S.dimV(Yf(ev[0]), Yf(ev[1]), X(ex[1]) + 15, X(ex[1]) + 1, ev[1] - ev[0], 'front');
  } else if (!face) {
    const thick = (b) => { const v = b.pts.map((q) => q[2]), a = Math.min(...v), z = Math.max(...v); return z - a < 30 && a > ev[0] + 0.5 && z < ev[1] - 0.5 ? [a] : [a, z]; };
    const heights = (hs) => uniq([ev[0], ev[1], ...hs.filter((h) => Math.abs(h.a[1]) > 0.99).map((h) => h.c[2]), ...edges.flatMap(thick)]);
    // too many to read: the holes of the attached plates are left to each plate's own drawing
    let vsFront = heights(drilled);
    if (vsFront.length * (DS.h + 0.5) > (ev[1] - ev[0]) / nv + 12) vsFront = heights(drilled.filter((h) => h.part === main));
    S.track.using(connsAt(vsFront, 2, drilled.filter((h) => Math.abs(h.a[1]) > 0.99)));
    sideRow(S, vsFront, Yf, X(ex[1]) + 8, X(ex[1]) + 1, 'front');
    S.track.using(null);
  }
  const fTitle = t('sheet.view.front') + '  ' + (nx === nv ? ratio(nx) : t('sheet.view.two-scales', { length: ratio(nx), depth: ratio(nv) }));
  // over the marks and weld symbols that stand where it goes
  const yTitle = Yf(ev[1]) + 4 + 5 * Math.min(k, 1), over = S.taken.filter((b) => b.x0 < X0 + textWidth(fTitle, 2.8, true) + 3 && b.y1 > yTitle - 2).map((b) => b.y1 + 2.5);
  S.T(fTitle, X0, Math.max(yTitle, Math.min(Math.max(yTitle, ...over), Hs - 31 * Math.min(k, 1))), 2.8, { bold: true });

  // ---- top view (from above the main part's v): flange holes, plate widths ----
  // the top flange's outline (a mitre's ends where its cut face crosses the top of the section)
  const topOut = [[endX(main, 'start', -p.width / 2, h2), -p.width / 2], [endX(main, 'end', -p.width / 2, h2), -p.width / 2], [endX(main, 'end', p.width / 2, h2), p.width / 2], [endX(main, 'start', p.width / 2, h2), p.width / 2]];
  S.P(topOut.map(([x, u]) => [X(x), Yt(u)]), { ...STYLE.thick, closed: true });
  if (p.kind === 'I') for (const sg of [-1, 1]) S.P([[X(endX(main, 'start', sg * p.tw / 2, h2)), Yt(sg * p.tw / 2)], [X(endX(main, 'end', sg * p.tw / 2, h2)), Yt(sg * p.tw / 2)]], STYLE.hidden);
  S.region('part:' + main.id, [[X(0), Yt(-p.width / 2)], [X(L), Yt(p.width / 2)]]);
  const topOcc = flangeUnder === null ? [] : [[[X(0), Yt(-p.width / 2)], [X(L), Yt(-p.width / 2)], [X(L), Yt(p.width / 2)], [X(0), Yt(p.width / 2)]]];
  const underFlange = (b) => flangeUnder !== null && Math.max(...b.pts.map((q) => q[2])) <= flangeUnder + 0.01;
  for (const b of boxes) { const q = projBox(b, 0, 1, X, Yt); drawHidden(S, q, STYLE.outline, true, underFlange(b) ? topOcc : [], STYLE.hidden); S.region('part:' + b.part.id, q); }
  drawHoles(S, holes, 0, 1, 2, X, Yt, 1 / nu);
  const usTop = uniq([eu[0], eu[1], ...drilled.filter((h) => Math.abs(h.a[2]) > 0.99 && h.part === main).map((h) => h.c[1])]);
  S.track.using(connsAt(usTop, 1, drilled.filter((h) => Math.abs(h.a[2]) > 0.99 && h.part === main), []));
  sideRow(S, usTop, Yt, X(ex[1]) + 8, X(ex[1]) + 1, 'top');
  S.track.using(null);
  S.T(t('sheet.view.top') + (nu === nx ? '' : '  ' + t('sheet.view.width', { scale: ratio(nu) })), X0, Yt(eu[1]) + 2, 2.4, { bold: true });

  // ---- end views: one per end that carries plates (or one section view) ----
  const ends = [];
  const half = L / 2;
  const long = (b) => face && Math.max(...b.pts.map((q) => q[0])) - Math.min(...b.pts.map((q) => q[0])) > L / 2;   // a flange shows at both ends
  const at = (end) => boxes.filter((b) => long(b) || (end === 'start' ? b.center[0] < half : b.center[0] >= half));
  if (at('start').length) ends.push('start');
  if (at('end').length) ends.push('end');
  if (!ends.length) ends.push('section');
  const top1 = Hs - 52 - 28 * k;                                          // big sheets: end views hang from the top too
  const slots = k > 1 ? (ends.length === 1 ? [top1] : [top1, top1 - 56 * k - 24])
    : ends.length === 1 ? [yb + 13 * k] : [yb + 36 * k, Math.max(yb - 46 * k, band + 28 * k + 12)];
  ends.forEach((end, k) => {
    const bx = end === 'section' ? [] : at(end);
    const hs = holes.filter((h) => h.part !== main && bx.some((b) => b.part === h.part));
    const mir = end === 'start' ? -1 : 1;                                    // seen from −x: u runs right to left
    // a built-up member's end view shows that end only: the web's depth there and each flange where it crosses it
    const sec = face && end !== 'section' ? faceSection(main.profile.t, ...endSpan(end)) : p;
    const atEnd = (b) => { if (!long(b)) return b.pts; const xs = b.pts.map((q) => q[0]), x = end === 'start' ? Math.min(...xs) : Math.max(...xs); return b.pts.filter((q) => Math.abs(q[0] - x) < Math.abs(Math.max(...xs) - Math.min(...xs)) / 4); };
    const pts = [...sec.loops[0].map(([u, v]) => [mir * u, v]), ...bx.flatMap((b) => atEnd(b).map((q) => [mir * q[1], q[2]]))];
    const ux0 = Math.min(...pts.map((q) => q[0])), ux1 = Math.max(...pts.map((q) => q[0])), vy0 = Math.min(...pts.map((q) => q[1])), vy1 = Math.max(...pts.map((q) => q[1]));
    const ne = pickScale(Math.max((ux1 - ux0) / (62 * SHEET.k), (vy1 - vy0) / (56 * SHEET.k)), 1);
    const cx = W - 58 * SHEET.k, cy = slots[k];
    const U = (u) => cx + (u - (ux0 + ux1) / 2) / ne, V = (v) => cy + (v - (vy0 + vy1) / 2) / ne;
    S.track.frame('end:' + end, U, V, [U(ux0), V(vy0), U(ux1), V(vy1)]);
    for (const loop of sec.loops) S.P(loop.map(([u, v]) => [U(mir * u), V(v)]), { ...STYLE.outline, closed: true });
    for (const b of bx) {
      const q = hull(atEnd(b).map((r) => [U(mir * r[1]), V(r[2])]));
      S.P(q, { ...STYLE.thick, closed: true });
    }
    drawHoles(S, hs.map((h) => ({ ...h, c: [h.c[0], mir * h.c[1], h.c[2]], a: [h.a[0], mir * h.a[1], h.a[2]], ...(h.run ? { along: [h.along[0], mir * h.along[1], h.along[2]] } : {}) })), 1, 2, 0, U, V, 1 / ne);
    const seen = noHoles ? [] : hs.filter((h) => Math.abs(h.a[0]) > 0.99);
    const us = uniq([ux0, ux1, ...seen.map((h) => mir * h.c[1])]);
    S.track.using(connsAt(us, 1, seen, [], mir));
    const under = us.length > 2 ? rowH(S.row('h', 'end'), { vals: us, at: U, line: V(vy0) - far(7), from: V(vy0) - 1, ord: 'need', hi: W - 12 }) : V(vy0) - far(3.5);
    S.track.using(null);
    if (DS.overall) S.dimH(U(ux0), U(ux1), under - far(us.length > 2 ? 5 : 3.5), us.length > 2 ? under - 0.5 : V(vy0) - 1, ux1 - ux0, 'end');
    S.track.using(connsAt(uniq([vy0, vy1, ...seen.map((h) => h.c[2])]), 2, seen, []));
    sideRow(S, uniq([vy0, vy1, ...seen.map((h) => h.c[2])]), V, U(ux0) - 7, U(ux0) - 1, 'end');
    S.track.using(null);
    const name = end === 'section' ? t('sheet.view.section') : end === 'start' ? t('sheet.view.end-start') : t('sheet.view.end-end', { x: lenText(L) });
    S.T(name + '  ' + ratio(ne), cx, V(vy1) + 4, 2.3, { bold: true, align: 'center' });
  });

  // ---- part list, loose bolts, welds ----
  const groups = new Map();
  for (const q of [main, ...G.subs]) {
    const m = marks.partMark.get(q.id);
    if (!groups.has(m)) groups.set(m, { mark: m, n: 0, part: q });
    groups.get(m).n++;
  }
  const rowsT = [['part', 'qty', 'profile', 'length', 'material', 'kg-each', 'kg', 'paint'].map((k) => headText(t('sheet.parts.col.' + k)))];
  let total = 0, paint = 0;   // paint: gross surface, as in the phase report (m²)
  for (const g of groups.values()) { const m2 = g.n * paintArea(g.part); total += g.n * g.part.weight; paint += m2; rowsT.push([g.mark, String(g.n), plateText(g.part.profileName), lenText(cutLength(g.part)), g.part.material, weightText(g.part.weight), weightText(g.n * g.part.weight), m2.toFixed(2)]); }
  rowsT.push([t('sheet.asm.title', { mark: asmMark }), '', '', '', '', '', weightText(total), paint.toFixed(2)]);
  // columns as wide as their contents (2.2 mm text), 3 mm apart; numbers right-aligned
  const right = new Set([1, 3, 5, 6, 7]);
  const widths = rowsT[0].map((_, ci) => Math.max(...rowsT.map((r, ri) => textWidth(r[ci] || '', 2.2, ri === 0 || ri === rowsT.length - 1))));
  widths[0] = Math.max(widths[0], 8);
  const colX = [];
  let cxx = 22;
  widths.forEach((wd, ci) => { colX.push(right.has(ci) ? cxx + wd : cxx); cxx += wd + 3; });
  let listRight = cxx - 3;
  let y = band;
  S.T(t('sheet.parts.title', { count: row.count }), 22, y + 2, 2.6, { bold: true });
  y -= 3;
  rowsT.forEach((r, ri) => {
    y -= 4.6;
    r.forEach((c, ci) => {
      const xx = colX[ci];
      S.T(c, xx, y, 2.2, { bold: ri === 0 || ri === rowsT.length - 1, align: right.has(ci) ? 'right' : 'left' });
    });
    if (ri === 0 || ri === rowsT.length - 2) S.P([[20, y - 1.3], [listRight, y - 1.3]], STYLE.thin);
  });
  const kinds = looseKinds(boltsOf, row.ids), line = (text, x = 22) => { y -= 4.4; S.T(text, x, y, 2.2); };
  if (kinds.length > 1 || G.bolts.length) {
    y -= 7;
    S.T(t('sheet.loose.title'), 22, y, 2.4, { bold: true });
  }
  if (kinds.length < 2) for (const q of looseLines(G.bolts)) line(q);
  else {   // the pieces with this mark do not need the same bolts: which has which
    const room = Math.max(70, W - 165 - 28);
    let left = row.ids.length;
    line(t('sheet.loose.differ'));
    for (const [i, g] of kinds.entries()) {
      if (i && y - 4.4 * (g.lines.length + 1) < (i + 1 < kinds.length ? 18.4 : 14)) { line(t('sheet.loose.others', { n: left })); break; }
      const at = g.ids.map((id) => placeOf(state, built.byId.get(id))), say = (n) => t('sheet.loose.pieces', { n: g.ids.length }) + ': ' + at.slice(0, n).join('; ') + (n < at.length ? ' ' + t('sheet.field.more', { n: at.length - n }) : '');
      let n = at.length;
      while (n > 1 && textWidth(say(n), 2.2) > room) n--;
      line(say(n)); listRight = Math.max(listRight, 22 + textWidth(say(n), 2.2));
      for (const q of g.lines.length ? g.lines : [t('sheet.loose.none')]) line(q, 27);
      left -= g.ids.length;
    }
  }
  const notes = G.left.map((mark) => t('sheet.off-steel', { mark }));
  for (const q of new Map([main, ...G.subs].filter((x) => x.curve).map((x) => [marks.partMark.get(x.id), x])).values()) notes.push(t('sheet.rolled', { mark: marks.partMark.get(q.id), r: lenText(q.curve.R) }));   // curve.js: these views show it as cut
  const count = (list) => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return m; };
  for (const [weld, n] of count(G.welds.map((w) => weldWords(w, marks)))) notes.push(t('sheet.weld.note', { weld, n }));
  for (const note of new Set(G.welds.filter((w) => w.slot).map((w) => t('sheet.tube-slot', { mark: marks.partMark.get(w.between[0]), plate: marks.partMark.get(w.between[1]), t: tenthText(w.slot.t), lap: lenText(w.slot.lap) })))) notes.push(note);
  // a sloped beam's flange plates are not square to the column
  const tilts = G.subs.filter((q) => G.welds.some((w) => w.moment && w.between.includes(q.id))).map((q) => [q, Math.acos(Math.min(1, Math.abs(dot(q.frame.v, main.frame.x)))) * 180 / Math.PI]).filter(([, a]) => a > 0.06 && a < 45);
  for (const note of new Set(tilts.map(([q, a]) => t('sheet.tilt', { mark: marks.partMark.get(q.id), angle: fmt1(a), rise: fmt(Math.tan(a * Math.PI / 180) * 1000) })))) notes.push(note);
  for (const [k, n] of count(G.edge.map((w) => JSON.stringify([w.size, Math.round(w.length), w.mark])))) { const [size, length, mark] = JSON.parse(k); notes.push(t('sheet.edgeweld.note', { n, size: wsz(size), length: lenText(length), mark })); }
  if (edgeDiffers) notes.push(t('sheet.edgeweld.differs'));
  // holes per part, said once per part mark
  const perPart = new Map();
  for (const h of holes) { const k = h.part.id + '|' + h.size; perPart.set(k, (perPart.get(k) || 0) + 1); }
  for (const note of new Set([...perPart].map(([k, n]) => { const [id, d] = k.split('|'); return t(id === main.id ? 'sheet.holes' : 'sheet.holes.each', { n, d: sizeText(d), mark: marks.partMark.get(id) }); }))) notes.push(note);
  for (const q of new Map([main, ...G.subs].map((x) => [marks.partMark.get(x.id), x])).values()) for (const c of q.cuts || []) if (c.kind === 'cope' && (c.r > 0 || copeSloped(c) || c.conn)) notes.push(t(c.r > 0 ? 'sheet.cope-r' : 'sheet.cope', { mark: marks.partMark.get(q.id), length: lenText(c.length), depth: copeSloped(c) ? t('cope.depths', { end: lenText(c.depth), corner: lenText(copeIn(c)) }) : lenText(c.depth), r: lenText(c.r || 0), side: t('app.side.' + c.side).toLowerCase(), end: t('app.word.' + c.end) }));
  for (const k of offNotes(holes.length > 0)) notes.push(t(k));   // what the set's dimension style leaves out
  for (const q of new Map([main, ...G.subs].map((x) => [marks.partMark.get(x.id), x])).values()) for (const n of endCutNotes(q)) notes.push(marks.partMark.get(q.id) + ': ' + n);   // ends cut plumb or at an angle (end-cut.js)
  if (ASM_DIMS === 'plates') { if (holes.length) notes.push(t('sheet.dims-holes')); }
  else if (tight && band - 4.4 * (notes.length + 2) > 55) notes.push(t('sheet.dims-plates'));   // a small sheet has no room for it
  // plates a connection has beveled: once per mark, as its own drawing shows it (a flange plate and the one under it are one piece turned over)
  const own = (q) => (q.conn && q.preps ? built.byId.get(marks.parts.find((g) => g.mark === marks.partMark.get(q.id)).ids[0]) : q), noted = new Set([main, ...G.subs].map(own));
  notes.push(...assemblyNotes([...noted].map((q) => ({ part: q, mark: marks.partMark.get(q.id) }))));   // FX.1153 / FX.1154
  for (const [mark, q] of new Map([main, ...G.subs].filter((q) => q.bends).map((q) => [marks.partMark.get(q.id), q]))) notes.push(t('sheet.bent', { mark, n: q.bends.bends.length }));   // bend.js
  if (G.welds.some((w) => w.open || w.both)) for (let i = notes.length - 1; i >= 0; i--) notes.splice(i, 1, ...wrapped(notes[i], 145, 2.1));   // a groove weld takes many words
  notes.push(t('sheet.dims-from'));
  // above the title block (its top is at 52); what does not fit starts in a column of its own to the left, beside the part list
  const notesX = W - 165, colW = Math.max(...notes.map((n) => textWidth(n, 2.1))) + 6;
  const perCol = Math.max(1, Math.floor((band - 55) / 4.4)), wanted = Math.ceil(notes.length / perCol);
  const cols = Math.max(1, Math.min(wanted, 1 + Math.floor((notesX - listRight - 6) / colW)));
  const x0 = notesX - (cols - 1) * colW, each = Math.max(perCol, Math.ceil(notes.length / cols));
  const pitch = Math.min(4.4, Math.max(2.3, (band - 55) / each));
  S.T(t('sheet.notes'), x0, band + 2, 2.6, { bold: true });
  notes.forEach((n, i) => S.T(n, x0 + Math.floor(i / each) * colW, band - pitch * (i % each + 1), 2.1));

  S.T(t('sheet.asm.title', { mark: asmMark }), 22, Hs - 18, 4.2, { bold: true });
  S.T(t('sheet.asm.sub', { role: main.role, profile: plateText(main.profileName), length: lenText(L), n: G.subs.length, count: row.count }), 22, Hs - 24, 2.6);
  if (ASM_3D && G.subs.length) view3d(S, G);
  return { id: 'assembly:' + asmMark, kind: 'assembly', title: t('sheet.asm.title', { mark: asmMark }), scale: nx !== nv ? ratio(nx) + ' / ' + ratio(nv) : ratio(nx), S, sortKey: i, asm: G };
}

/**
 * The stair sheet of a generator stair (0.10 SU.1814c): the left stringer of each flight drawn straight with its fixing holes (stations from the lower end, written out),
 * and the tread detail: the section of one tread (a folded pan's return, the nosing) and the end flange with its holes. The assembly sheets of the flights, landings and
 * rails are the ordinary ones (the stringer's holes are in its part); this sheet is what the workshop reads the stair's own numbers from.
 */
export function stairSheet(state, built, marks, st, i) {
  const G = stairGeometry(st, (name) => getProfile(name, state.profiles)), g = G.gen, rec = g.rec;
  const S = sheetBuilder();
  frameOfSheet(S);
  const k = SHEET.k, W = SHEET.w, Hs = SHEET.h, td = treadDetailOf(g);
  const asm = marks.asmMark.get(st.id + '.f1stringerL') || st.id;
  S.T(t('sheet.stair.title', { id: asm }), 22, Hs - 18, 4.2, { bold: true });
  S.T(t('sheet.stair.sub', { rule: g.rule, n: g.n, r: lenText(g.riser), g: lenText(g.going), pitch: Math.round(g.pitch * 10) / 10, f: g.flights.length, l: g.landings.length }), 22, Hs - 24, 2.6);
  // stringers: one bar per flight, the part's own length and the holes where its web has them
  const bars = g.parts.filter((p) => /^f\d+stringerL$/.test(p.key)).map((p) => ({ key: p.key, part: built.byId.get(st.id + '.' + p.key) })).filter((b) => b.part), room = W - 28 - 28;
  const nx = pickScale(Math.max(...bars.map((b) => b.part.length)), room);
  let y = Hs - 36 * k;
  S.T(t('sheet.stair.stringer'), 28, y, 2.8, { bold: true });
  for (const b of bars) {
    const part = b.part, L = part.length, flat = part.profile.kind === 'PL', sd = flat ? part.profile.width : part.profile.depth, X = (x) => 28 + x / nx, h = sd / nx;
    const top = y - 10;
    // the part as it is cut (build.js): its stations are from the bar's lower point, wherever the end is cut. N: the way the sheet's up is on its section
    const N = part.frame[flat ? 'u' : 'v'], up = dot(N, frame(part.start, part.end).v) < 0 ? -1 : 1, end = (e, y) => X(endX(part, e, flat ? up * y : 0, flat ? 0 : up * y));
    S.P([[end('start', -sd / 2), top - h], [end('end', -sd / 2), top - h], [end('end', sd / 2), top], [end('start', sd / 2), top]], { ...STYLE.outline, closed: true });
    for (const hole of part.holes) S.C([X(hole.x), top - h / 2 + up * hole.y / nx], Math.max(0.5, hole.d / 2 / nx), { w: 0.25 });
    S.dimH(28, X(L), top + 5, top, L, 'stringer');
    if (part.holes.length > 1) { const far = part.holes[Math.min(2, part.holes.length - 1)]; S.dimH(X(part.holes[0].x), X(far.x), top - h - 4, top - h, far.x - part.holes[0].x, 'stringer'); }
    S.T(`${b.key}  ${plateText(part.profileName)}  ${lenText(L)}`, 28, top - h - 10, 2.2);
    const xs = part.holes.map((hole) => lenText(hole.x));
    for (let r = 0; r * 14 < xs.length; r++) S.T((r === 0 ? t(ftin() ? 'sheet.stair.stations.ft' : 'sheet.stair.stations') + ': ' : '    ') + xs.slice(r * 14, r * 14 + 14).join('  '), 28, top - h - 14 - r * 3.4, 2);
    y = top - h - 22 - Math.ceil(xs.length / 14) * 3.4;
  }
  // tread detail, 1:ns: the section (side) and the end flange (the tread seen from the stringer)
  const ns = pickScale(Math.max(td.depth, 60), 140), ox = 40, oy = Math.max(70, y - 40 - td.fold / ns);
  const X = (v) => ox + v / ns, Y = (v) => oy + v / ns;   // section: x from the nosing, y up from the plate's underside
  const tt = td.t;
  S.T(t('sheet.stair.tread'), 28, Y(tt) + 14, 2.8, { bold: true });
  if (td.type === 'folded') S.P([[X(0), Y(-td.fold)], [X(tt), Y(-td.fold)], [X(tt), Y(0)], [X(td.depth), Y(0)], [X(td.depth), Y(tt)], [X(0), Y(tt)]], { ...STYLE.outline, closed: true });
  else S.rect(X(0), Y(0), X(td.depth), Y(tt), STYLE.outline);
  S.dimH(X(0), X(td.depth), Y(td.fold ? -td.fold : 0) - 8, Y(0), td.depth, 'tread');
  S.dimV(Y(0), Y(tt), X(td.depth) + 8, X(td.depth), tt, 'tread', 1);
  if (td.fold) S.dimV(Y(-td.fold), Y(0), X(0) - 8, X(0), td.fold, 'tread', -1);
  S.T(t('sheet.stair.tread.nosing', { n: sizeText(td.nosing) }), X(0), Y(tt) + 4, 2.1);
  const fx = ox + td.depth / ns + 40;   // the end flange, seen from the stringer: depth across, the return down
  const fh = td.fold || 40;
  S.rect(fx, Y(-fh), fx + td.depth / ns, Y(0), STYLE.outline);
  if (td.bolted) for (const a of td.holeAt) S.C([fx + a / ns, Y(-fh / 2)], Math.max(0.5, td.holeD / 2 / ns), { w: 0.25 });
  S.dimH(fx, fx + td.depth / ns, Y(-fh) - 8, Y(-fh), td.depth, 'tread');
  if (td.bolted) S.dimH(fx, fx + td.holeAt[0] / ns, Y(0) + 6, Y(0), td.holeAt[0], 'tread');
  let ny = Y(-(td.fold || 40)) - 22;   // under the section's dimensions
  const notes = [t('sheet.stair.tread.t', { type: t('app.stair.gen.tread.' + td.type), t: sizeText(td.t), depth: lenText(td.depth), width: lenText(td.width), count: td.count })];
  if (td.fold) notes.push(t('sheet.stair.tread.fold', { fold: sizeText(td.fold) }));
  if (td.bolted) notes.push(t('sheet.stair.tread.holes', { d: sizeText(td.holeD), a: sizeText(td.holeAt[0]), b: sizeText(td.holeAt[1]) }));
  else notes.push(t('sheet.stair.tread.weld'));
  if (td.bar) notes.push(t('sheet.stair.tread.bar', { depth: sizeText(td.bar.depth), t: sizeText(td.bar.t), pitch: sizeText(td.bar.pitch) }));
  notes.push(t(ftin() ? 'sheet.stair.note.ft' : 'sheet.stair.note'));
  for (const n of notes) { S.T(n, 28, ny, 2.1); ny -= 4.4; }
  return { id: 'stair:' + st.id, kind: 'stair', title: t('sheet.stair.title', { id: asm }), scale: ratio(nx) + ' / ' + ratio(ns), S, sortKey: i };
}
/** The numbers the tread detail draws; steelstair.js treadDetail, kept next to the drawing. */
const treadDetailOf = (g) => {
  const rec = g.rec, tr = rec.tread, bolted = rec.fix === 'bolt' || (rec.fix === 'auto' && rec.treadType !== 'chequer'), depth = g.going + tr.nosing;
  return { type: rec.treadType, width: rec.width, depth: Math.round(depth * 10) / 10, t: rec.treadType === 'grating' ? Math.round((tr.barDepth * tr.barT / tr.barPitch) * 100) / 100 : tr.t, nosing: tr.nosing, fold: rec.treadType === 'folded' ? tr.fold : 0,
    bolted, holeD: tr.bolt + 2, holeAt: [0.3, 0.7].map((f) => Math.round((f * depth) * 10) / 10), bar: rec.treadType === 'grating' ? { depth: tr.barDepth, t: tr.barT, pitch: tr.barPitch } : null, count: g.stats.treadCount };
};

/**
 * Holes in a view: paper axes i, j of the local [x, u, v] point, view axis k. A hole whose axis runs into
 * the view is a circle with crosshair center lines; one square to the view is a pair of hidden lines
 * through the thickness it goes through. r is paper mm per model mm for hole sizes (the across scale).
 */
function drawHoles(S, holes, i, j, k, Fi, Fj, r) {
  for (const h of holes) {
    const a = h.a;
    const c = [Fi(h.c[i]), Fj(h.c[j])];
    if (Math.abs(a[k]) > 0.99) {
      const rr = Math.max(0.5, h.d / 2 * r);
      const half = h.run ? h.run / 2 * r : 0, e = h.run ? [h.along[i], h.along[j]] : [0, 0], rx = rr + 1 + half * Math.abs(e[0]), ry = rr + 1 + half * Math.abs(e[1]);
      if (h.run) S.P(slotRing(c, rr, half, e), { w: 0.3, closed: true }); else S.C(c, rr, { w: 0.3 });
      S.P([[c[0] - rx, c[1]], [c[0] + rx, c[1]]], STYLE.center);
      S.P([[c[0], c[1] - ry], [c[0], c[1] + ry]], STYLE.center);
    } else if (Math.abs(a[k]) < 0.01) {
      // axis direction on paper, and the hole's sides either side of it
      const ai = a[i], aj = a[j];
      const half = h.t / 2, rad = h.d / 2 + (h.run ? h.run / 2 * Math.abs(h.along[j] * ai - h.along[i] * aj) : 0);   // a slot seen edge on is as wide as it looks from here
      const P = (s, n) => [Fi(h.c[i] + ai * s - aj * n), Fj(h.c[j] + aj * s + ai * n)];
      for (const n of [-rad, rad]) S.P([P(-half, n), P(half, n)], STYLE.hidden);
      S.P([P(-half - 2 / r * 0.5, 0), P(half + 2 / r * 0.5, 0)], STYLE.center);
    }
  }
}


// ---------------------------------------------------------------------------------------------
// Field connections

/** A field fillet weld (AWS A2.4): the flag at the knee stands for site work. Arrow at tip, reference line to the right (dir 1) or left; both sides of the joint, or the arrow side only. */
function fieldWeld(S, tip, size, dir, both = true) {
  const k = [tip[0] + dir * 7, tip[1] + 9], x0 = Math.min(k[0], k[0] + dir * 14), a = Math.atan2(9, dir * 7), ca = Math.cos(a), sa = Math.sin(a);
  S.P([tip, k, [k[0] + dir * 14, k[1]]], { w: 0.18 });
  S.P([tip, [tip[0] + 1.6 * ca - 0.55 * sa, tip[1] + 1.6 * sa + 0.55 * ca], [tip[0] + 1.6 * ca + 0.55 * sa, tip[1] + 1.6 * sa - 0.55 * ca]], { w: 0.18, closed: true, fill: true });
  for (const sg of both ? [1, -1] : [-1]) {   // both sides of the plate (under the line is the arrow side); the upright leg always on the left
    S.P([[x0 + 7, k[1]], [x0 + 7, k[1] + sg * 2.6], [x0 + 9.6, k[1]]], { w: 0.18 });
    S.T(String(size), x0 + 6.2, sg > 0 ? k[1] + 0.8 : k[1] - 2.6, 2, { align: 'right' });
  }
  S.P([k, [k[0], k[1] + 5.5]], { w: 0.18 });
  S.P([[k[0], k[1] + 5.5], [k[0] + dir * 3, k[1] + 4.5], [k[0], k[1] + 3.5]], { w: 0.18, fill: true, closed: true });
  S.taken.push({ x0: x0 - 0.5, x1: x0 + 14.5, y0: k[1] - 3.2, y1: k[1] + 6 });
}

/** One view of a connection at (cx, cy) on the sheet, at 1:n: its lines, its members' marks, and the bolts' dimensions. */
function detailView(S, g, v, cx, cy, n, marks, main) {
  const mx = (v.win[0] + v.win[1]) / 2, my = (v.win[2] + v.win[3]) / 2, X = (x) => cx + (x - mx) / n, Y = (y) => cy + (y - my) / n;
  const M = (p) => [X(p[0]), Y(p[1])], loc = (p) => { const q = sub(p, g.o); return [dot(q, v.R), dot(q, v.U)]; };
  const { lines, cut, breaks } = viewOf(v.solids || g.solids, { o: g.o, ...v });
  for (const l of lines) S.P(l.map(M), STYLE.outline);
  const [rx0, rx1, ry0, ry1] = [X(v.win[0]), X(v.win[1]), Y(v.win[2]), Y(v.win[3])];
  for (const p of [...g.parts, ...g.plates]) S.region('part:' + p.id, [[rx0, ry0], [rx1, ry0], [rx1, ry1], [rx0, ry1]]);   // a change of any of them clouds the detail
  for (const l of cut) S.P(l.map(M), STYLE.thick);
  for (const [a, b] of breaks.map((q) => q.map(M))) {   // a break line: past the member both ways, a zigzag in the middle
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], q = (d, o) => [a[0] + e[0] * d - e[1] * o, a[1] + e[1] * d + e[0] * o];
    S.P([q(-1.5, 0), q(L / 2 - 1, 0), q(L / 2 - 0.4, 1.4), q(L / 2 + 0.4, -1.4), q(L / 2 + 1, 0), q(L + 1.5, 0)], STYLE.thin);
  }
  // bolts seen end on: their center lines, and the rows with the edges of the plate they go through
  const front = g.type === 'moment' && !main;   // the flange plate one looks at, not the one under it
  const on = g.bolts.filter((b) => (front ? -dot(b.axis, v.N) : Math.abs(dot(b.axis, v.N))) > 0.99), faced = g.plates.filter((p) => Math.abs(dot(p.frame.v, v.N)) > 0.99 && (!front || dot(sub(p.start, g.o), v.N) > 0));
  for (const b of on) { const [x, y] = M(loc(b.head)), r = Math.max(1.4, b.d / n + 0.6); S.P([[x - r, y], [x + r, y]], STYLE.center); S.P([[x, y - r], [x, y + r]], STYLE.center); }
  let low = Y(v.win[2]), left = X(v.win[0]);
  if (on.length && g.type !== 'gusset') {
    const at = on.map((b) => loc(b.head)), near = faced.filter((p) => { const q = worldCorners(p).map(loc); return at.some(([x, y]) => x > Math.min(...q.map((c) => c[0])) && x < Math.max(...q.map((c) => c[0])) && y > Math.min(...q.map((c) => c[1])) && y < Math.max(...q.map((c) => c[1]))); });
    const edge = near.flatMap((p) => worldCorners(p).map(loc));
    const xs = uniq([...at.map((q) => q[0]), ...(edge.length ? [Math.min(...edge.map((q) => q[0])), Math.max(...edge.map((q) => q[0]))] : [])], 1), ys = uniq([...at.map((q) => q[1]), ...(edge.length ? [Math.min(...edge.map((q) => q[1])), Math.max(...edge.map((q) => q[1]))] : [])], 1);
    const rows = (g.type !== 'moment' && g.type !== 'bolted') || new Set(at.map((q) => Math.round(q[0]))).size * new Set(at.map((q) => Math.round(q[1]))).size <= 2 * at.length;   // not for bolts along a slope: their pitch is on the part drawings
    if (rows && xs.length > 1) { S.chainH(xs, X, low - 4, low - 1, -5, 'field'); low -= xs.length > 2 ? 9 : 4; }
    if (rows && ys.length > 1) { S.chainV(ys, Y, left - 4, left - 1, -5, 'field'); left -= ys.length > 2 ? 9 : 4; }
  }
  if (main) for (const p of g.parts) {   // each member's mark and section where the window cuts it
    const a = loc(toWorld(p.frame, 0, 0, 0, p.voff)), b = loc(toWorld(p.frame, p.length, 0, 0, p.voff)), d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d);
    if (L < 1) {   // seen end on (a girder, a purlin): its name over its section, or under it
      const up = Math.abs(dot(p.frame.u, v.U)) * p.profile.width / 2 + Math.abs(dot(p.frame.v, v.U)) * p.profile.depth / 2, c = a, name = (marks.partMark.get(p.id) || '') + ' ' + p.profileName;
      if (c[0] > v.win[0] && c[0] < v.win[1]) S.labelFree(name, [[X(c[0]), Y(c[1] + up) + 2, { align: 'center' }], [X(c[0]), Y(c[1] - up) - 4, { align: 'center' }], [X(c[0]), Y(v.win[3]) + 2, { align: 'center' }]]);
      continue;
    }
    const ks = [0, 1].flatMap((i) => [v.win[2 * i], v.win[2 * i + 1]].map((w) => (Math.abs(d[i]) > 1e-6 ? (w - a[i]) / d[i] : null))).filter((k) => k !== null && k > 0 && k < 1).map((k) => [a[0] + d[0] * k, a[1] + d[1] * k]).filter((q) => q[0] > v.win[0] - 1 && q[0] < v.win[1] + 1 && q[1] > v.win[2] - 1 && q[1] < v.win[3] + 1);
    if (!ks.length) continue;
    // beyond the cut: over it at the top, beside it on the right; on the left, over the member, clear of the dimensions
    const text = (marks.partMark.get(p.id) || '') + ' ' + plateText(p.profileName), [x1, y1] = [X(v.win[1]), Y(v.win[3])];
    const ends = ks.map(M), top = ends.find((q) => q[1] > y1 - 1), right = ends.find((q) => q[0] > x1 - 1), q = right && Math.abs(d[0]) > Math.abs(d[1]) ? right : top || right || ends[0];
    S.labelFree(text, q === right ? [[q[0] + 2, q[1] - 0.8, {}], [q[0] + 2, q[1] + 3, {}], [q[0] + 2, q[1] - 4.6, {}]] : q === top ? [[q[0], q[1] + 2.2, { align: 'center' }]] : [[q[0], Math.min(y1 + 2, q[1] + p.profile.depth / 2 / n + 4.5 + 18 * Math.abs(d[1] / d[0])), {}], [q[0], Y(v.win[2]) - 4, {}]]);
  }
  return { X, Y, loc, left, low };
}

/** The shop welds a moment connection hangs on, in its main view v drawn by detailView (r): at the top flange plate, typical of the two, and at the plate on the web. */
function momentWelds(S, g, v, r) {
  // a plate's end at the column: [its x, its highest point, its lowest]
  const face = (p) => worldCorners(p).map(r.loc).filter((q, _, all) => Math.abs(dot(p.frame.v, v.U)) < 0.9 || q[0] < Math.min(...all.map((c) => c[0])) + p.profile.t).reduce((m, q) => [Math.min(m[0], q[0]), Math.max(m[1], q[1]), Math.min(m[2], q[1])], [Infinity, -Infinity, Infinity]);
  // at a column's web the symbols stay clear of the line of its flange tips
  const col = g.parts.find((p) => p.type === 'column' && Math.abs(dot(p.frame.u, v.R)) > 0.7), tips = (x, d) => (col ? Math.abs(r.X(r.loc(col.frame.o)[0] + d * col.profile.bf / 2) - r.X(x)) : 0);
  for (const w of g.shopWelds) {
    const p = g.plates.find((q) => w.between.includes(q.id)), flat = Math.abs(dot(p.frame.v, v.U)) > 0.8, [x, hi, lo] = face(p);
    if (!flat) S.weldSymbol([r.X(x), r.Y((hi + lo) / 2)], w.size, { ...weldLook(w), reach: w.size ? Math.max(5, tips(x, -1) - 4.7) : 5, lift: Math.max(0, (r.Y(hi) - r.Y(lo)) / 2 - 0.5), dir: -1 });   // over the rows of dimensions on the left
    else if (hi > 0) S.weldSymbol([r.X(x), r.Y(hi)], w.size, { ...weldLook(w), tail: t('sheet.weld.typ'), lift: Math.min(15, Math.max(0, r.Y(Math.max(...worldCorners(p).map((q) => r.loc(q)[1]))) - r.Y(hi))), reach: Math.max(5, tips(x, 1) + 1), dir: 1 });
  }
}

/** The field connections, one detail of each kind, as many to a sheet as fit. */
export function fieldSheets(state, built, marks, types = fieldTypes(state, built, marks)) {
  if (!types.length) return [];
  const aw = AREA.x1 - AREA.x0, ah = AREA.y1 - AREA.y0, cols = Math.max(1, Math.floor(aw / 180)), rows = Math.max(1, Math.floor(ah / 100)), cw = aw / cols, ch = ah / rows, per = cols * rows;
  const pages = Math.ceil(types.length / per), out = [];
  for (let k = 0; k < pages; k++) {
    const S = sheetBuilder(), scales = new Set(), title = t('sheet.field.title') + (pages > 1 ? ' ' + (k + 1) + ' / ' + pages : '');
    frameOfSheet(S);
    S.T(title, AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
    S.T(t(types.some((g) => g.shopWelds.length) ? 'sheet.field.sub.moment' : 'sheet.field.sub') + (types.some((g) => g.type === 'bolted') ? ' ' + t('sheet.field.alike') : ''), AREA.x0 + 2, AREA.y1 + 3.5, 2);
    types.slice(k * per, (k + 1) * per).forEach((g, i) => {
      const x0 = AREA.x0 + (i % cols) * cw, y1 = AREA.y1 - 2 - Math.floor(i / cols) * ch, views = [g.main, g.side].filter(Boolean);
      const notes = [];
      const bolts = new Map();
      for (const b of g.bolts) if (!b.shop) { const q = [b.d, b.length, b.grade].join('|'); bolts.set(q, (bolts.get(q) || 0) + 1); }
      for (const [q, n] of bolts) { const [d, length, grade] = q.split('|'); notes.push(t('sheet.loose.bolt', { n, d: sizeText(d), length: sizeText(length), grade })); }
      for (const s of new Set(g.fieldWelds.map((w) => t(w.toe ? 'sheet.field.weld-angle' : 'sheet.field.weld', { size: wsz(w.size) })))) notes.push(s);
      for (const s of new Set(g.shopWelds.map((w) => t('sheet.field.shop', { weld: weldWords(w, marks) })))) notes.push(s);
      const slope = g.type === 'moment' ? built.infos.get(g.conn.id).slope : 0;
      if (slope > 0.06) notes.push(t('sheet.field.slope', { angle: fmt1(slope), rise: fmt(Math.tan(slope * Math.PI / 180) * 1000) }));
      const pl = new Map();
      for (const p of g.plates) { const m = marks.partMark.get(p.id) + '  ' + plateText(p.profileName) + ' x ' + lenText(p.length) + '  ' + p.material; pl.set(m, (pl.get(m) || 0) + 1); }
      for (const [m, n] of pl) notes.push(n + ' × ' + m);
      const wide = views.reduce((w, v) => w + v.win[1] - v.win[0], 0), high = Math.max(...views.map((v) => v.win[3] - v.win[2]));
      const most = g.shopWelds.length ? 8 : 12, foot = 3.4 * Math.min(most, notes.length) + 5, n = SCALES.find((q) => wide / q <= cw - 10 - 18 * views.length && high / q <= ch - 26 - foot) || SCALES[SCALES.length - 1];
      scales.add(n);
      const name = 'D' + (k * per + i + 1), where = g.places.map((p) => p.a + '–' + p.b + (p.n > 1 ? ' ×' + p.n : ''));
      let list = '', shown = 0;
      for (const w of where) { const next = list + (shown ? ', ' : '') + w; if (shown && textWidth(next, 2.1) > cw - 60) break; list = next; shown++; }
      if (shown < where.length) list += ' ' + t('sheet.field.more', { n: where.length - shown });
      S.C([x0 + 6, y1 - 4.5], 4, { w: 0.35 });
      S.T(name, x0 + 6, y1 - 5.4, 2.6, { bold: true, align: 'center' });
      S.T(t('sheet.field.' + g.type) + '  ' + ratio(n), x0 + 12, y1 - 4, 3, { bold: true });
      S.T(t('sheet.field.places', { n: g.count }) + ': ' + list, x0 + 12, y1 - 8, 2.1);
      let x = x0 + 4;
      const free = (cw - 8 - 18 * views.length - wide / n) / (views.length + 1), cy = y1 - 13 - (ch - 26 - foot) / 2;
      views.forEach((v, j) => {
        x += free + 16;
        const w = (v.win[1] - v.win[0]) / n, r = detailView(S, g, v, x + w / 2, cy, n, marks, j === 0);
        if (j && v.cut) S.T(t('sheet.field.section'), x + w / 2, cy + (v.win[3] - v.win[2]) / 2 / n + 2, 2.1, { align: 'center', bold: true });
        else if (j) S.T(t(g.type === 'moment' && v.N[2] < 0.9999 ? 'sheet.view.normal' : 'sheet.view.top'), x + w / 2, cy + (v.win[3] - v.win[2]) / 2 / n + 2, 2.1, { align: 'center', bold: true });
        // clip angles welded to the column: one symbol at the edge of the angle, for the far angle too (the note says each)
        const toe = !j && g.fieldWelds.find((w) => w.toe);
        if (toe) { const q = r.loc(toe.toe); fieldWeld(S, [r.X(q[0]), r.Y(q[1])], toe.size, -1, false); }
        if (!j) for (const wd of g.fieldWelds.filter((w) => !w.toe)) {   // the arrow on the plate's edge where the brace runs over it
          const brace = g.parts.find((p) => wd.between.includes(p.id)), plate = g.plates.find((p) => wd.between.includes(p.id));
          if (!brace || !plate) continue;
          const e = [brace.start, brace.end].sort((a, b) => len(sub(a, g.o)) - len(sub(b, g.o)))[0], q = r.loc(e), side = brace.profile.depth / 2, dir = r.loc(add(brace.frame.o, mul(brace.frame.x, brace.length)));
          const b0 = r.loc(brace.frame.o), L = Math.hypot(dir[0] - b0[0], dir[1] - b0[1]) || 1, nrm = [-(dir[1] - b0[1]) / L, (dir[0] - b0[0]) / L], sg = nrm[1] >= 0 ? 1 : -1;
          const far = len(sub(brace.start, g.o)) < len(sub(brace.end, g.o)) ? 1 : -1, along = [(dir[0] - b0[0]) / L * far * 40, (dir[1] - b0[1]) / L * far * 40];
          fieldWeld(S, [r.X(q[0] + along[0] + sg * nrm[0] * side), r.Y(q[1] + along[1] + sg * nrm[1] * side)], wd.size, nrm[0] * sg <= 0 ? -1 : 1);
        }
        if (!j) momentWelds(S, g, v, r);
        x += w;
      });
      let y = y1 - ch + 4 + foot - 5;
      notes.slice(0, most).forEach((s, j) => { S.T(s, x0 + 4, y, 2.1); y -= 3.4; if (j === most - 1 && notes.length > most) S.T('…', x0 + 4, y + 1, 2.1); });
    });
    out.push({ id: 'field:' + (k + 1), kind: 'field', title, scale: scales.size === 1 ? ratio([...scales][0]) : t('sheet.field.scales'), S, sortKey: k, field: types.slice(k * per, (k + 1) * per).map((g) => ({ type: g.type, count: g.count, places: g.places })) });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Anchor bolt plan (0.4 D18)

const DIAG_ROOM = 24;   // mm on the paper: a bay's diagonals are drawn from this length up, so their figure fits beside the marks

/**
 * The diagonals a layout is squared with: { bays: [{ x0, y0, x1, y1, d }], overall: { from, to, d } }, from and to
 * naming opposite corners as A/1; null with fewer than two grids each way. Grids are square to each other, so the
 * two diagonals of a bay are the same length: one figure says both.
 */
export function anchorDiagonals(grids) {
  const byAt = (list) => [...list].sort((a, b) => a.at - b.at), gx = byAt(grids.x), gy = byAt(grids.y);
  if (gx.length < 2 || gy.length < 2) return null;
  const bays = [];
  for (let i = 1; i < gx.length; i++) for (let j = 1; j < gy.length; j++) {
    const [x0, x1, y0, y1] = [gx[i - 1].at, gx[i].at, gy[j - 1].at, gy[j].at];
    if (x1 - x0 > 0.5 && y1 - y0 > 0.5) bays.push({ x0, y0, x1, y1, d: Math.hypot(x1 - x0, y1 - y0) });
  }
  const [a, b, c, d] = [gx[0], gx[gx.length - 1], gy[0], gy[gy.length - 1]];
  return { bays, overall: { from: c.label + '/' + a.label, to: d.label + '/' + b.label, d: Math.hypot(b.at - a.at, d.at - c.at) } };
}

/**
 * The anchor bolt plan: every base plate in plan with its column's section and its rods, the grids with chained
 * dimensions, a typical detail per rod pattern at a larger scale (rod spacing, edge distances, the column's center
 * lines), and two schedules: anchor rods by mark (quantity, diameter, length, projection above the plate, embedment,
 * grade) and base plates by grid (plate mark and size, pattern, rods, top of plate). Rod groups are set out from the
 * grid intersection their column stands on; a group off it says by how much. Each bay carries its diagonals, drawn
 * and figured where there is room, and a note gives the one from corner to corner: equal diagonals mean a square
 * layout. Null when there are no base plates.
 */
export function anchorSheet(state, built, marks, i) {
  const conns = state.connections.filter((c) => c.type === 'baseplate');
  const groups = [];
  for (const c of conns) {
    const plate = built.byId.get(c.id + '.plate'), col = built.byId.get(c.column);
    const rods = built.bolts.filter((b) => b.conn === c.id && b.kind === 'ANCHORBOLT');
    if (!plate || !col || !rods.length) continue;
    const p = c.params;
    groups.push({ c, plate, col, rods, p, top: Math.max(...rods.map((r) => r.head[2])) - p.projection });
  }
  if (!groups.length) return null;
  // marks: rods by (diameter, length, projection, embedment, grade); patterns by (sx, sy, plate size, rods)
  const rodKey = (g) => [g.p.rodD, g.rods[0].length, g.p.projection, g.p.embed, g.p.grade].join('|');
  const patKey = (g) => [g.p.sx, g.p.sy, g.plate.profileName, g.plate.length, g.rods.length, g.p.hole].join('|');
  const rodMark = new Map(), patMark = new Map();
  for (const g of groups) { if (!rodMark.has(rodKey(g))) rodMark.set(rodKey(g), 'R' + (rodMark.size + 1)); if (!patMark.has(patKey(g))) patMark.set(patKey(g), 'BP' + (patMark.size + 1)); }
  const gx = state.grids.x, gy = state.grids.y;
  const near = (list, v) => list.reduce((b, g) => (!b || Math.abs(g.at - v) < Math.abs(b.at - v) ? g : b), null);
  const where = (g) => { const x = near(gx, g.col.start[0]), y = near(gy, g.col.start[1]); return x && y && Math.abs(x.at - g.col.start[0]) < 0.5 && Math.abs(y.at - g.col.start[1]) < 0.5 ? y.label + '/' + x.label : '(' + lenText(g.col.start[0]) + ', ' + lenText(g.col.start[1]) + ')'; };

  const S = sheetBuilder();
  frameOfSheet(S);
  // tables on the right, the plan in what is left of the drawing area
  const rodRows = [[t('dwg.anchor.col.mark'), t('dwg.anchor.col.qty'), t('dwg.anchor.col.dia'), t('dwg.anchor.col.length'), t('dwg.anchor.col.proj'), t('dwg.anchor.col.embed'), t('dwg.anchor.col.grade')]];
  for (const [k, m] of rodMark) { const [d, len, pr, em, gr] = k.split('|'); rodRows.push([m, String(groups.filter((g) => rodKey(g) === k).reduce((t, g) => t + g.rods.length, 0)), sizeText(d), sizeText(len), sizeText(pr), sizeText(em), gr]); }
  const bpRows = [[t('dwg.anchor.col.grid'), t('dwg.anchor.col.column'), t('dwg.anchor.col.pattern'), t('dwg.anchor.col.plate'), t('dwg.anchor.col.rods'), t('dwg.anchor.col.top')]];
  for (const g of [...groups].sort((a, b) => where(a).localeCompare(where(b), 'en', { numeric: true }))) bpRows.push([where(g), marks.asmMark.get(marks.asmOf.get(g.col.id)) || '', patMark.get(patKey(g)), plateText(g.plate.profileName) + ' x ' + lenText(g.plate.length), g.rods.length + ' ' + rodMark.get(rodKey(g)), (g.top >= 0 ? '+' : '') + lenText(g.top)]);
  const colW = (rows) => rows[0].map((_, c) => Math.max(...rows.map((r) => textWidth(r[c], 2.2, true))) + 3);
  const wR = colW(rodRows), wB = colW(bpRows);
  const tableW = Math.max(wR.reduce((a, b) => a + b, 0), wB.reduce((a, b) => a + b, 0));
  const right = AREA.x1, tx0 = right - Math.max(tableW, 70);
  const drawTable = (rows, widths, title, y) => {
    S.T(title, tx0, y, 2.8, { bold: true });
    y -= 5;
    rows.forEach((r, ri) => {
      let x = tx0;
      r.forEach((c, ci) => { S.T(c, x, y, 2.2, { bold: ri === 0 }); x += widths[ci]; });
      if (ri === 0) S.P([[tx0, y - 1.3], [tx0 + widths.reduce((a, b) => a + b, 0), y - 1.3]], STYLE.thin);
      y -= 4.4;
    });
    return y - 4;
  };
  let ty = AREA.y1 - 2;
  // typical pattern details, then the schedules
  // pattern details get what the schedules leave (at most 70 mm tall each, none under 30)
  const diags = anchorDiagonals(state.grids);
  const tablesH = (rodRows.length + bpRows.length) * 4.4 + 2 * 9 + (diags ? 16.4 : 10);   // the notes under them: two lines, four with diagonals
  const detW = Math.max(tableW, 70), detH = Math.min(70, (AREA.y1 - AREA.y0 - 6 - tablesH) / patMark.size - 10);
  for (const [k, pm] of patMark) {
    const g = groups.find((x) => patKey(x) === k);
    if (detH < 30) break;
    const cx = tx0 + detW / 2, cy = ty - 6 - detH / 2;
    const pl = hull(boxCorners(g.plate).map((w) => [w[0], w[1]]));
    const cc = [g.col.start[0], g.col.start[1]];
    const ext = Math.max(...pl.map((q) => Math.max(Math.abs(q[0] - cc[0]), Math.abs(q[1] - cc[1])))) * 2 + 60;
    const n = pickScale(ext, Math.min(detW, detH) - 14);
    const D = ([x, y]) => [cx + (x - cc[0]) / n, cy + (y - cc[1]) / n];
    S.P(pl.map(D), { ...STYLE.outline, closed: true });
    for (const loop of g.col.profile.loops) S.P(loop.map(([u, v]) => { const w = toWorld(g.col.frame, 0, u, v, g.col.voff); return D([w[0], w[1]]); }), { ...STYLE.thin, closed: true });
    const half = ext / 2 / n;
    S.P([[cx - half, cy], [cx + half, cy]], STYLE.center); S.P([[cx, cy - half], [cx, cy + half]], STYLE.center);
    const xs = uniq(g.rods.map((r) => r.head[0])), ys = uniq(g.rods.map((r) => r.head[1]));
    for (const r of g.rods) { const q = D([r.head[0], r.head[1]]); S.C(q, Math.max(0.5, g.p.rodD / 2 / n), { w: 0.3 }); }
    const px = pl.map((q) => q[0]), py = pl.map((q) => q[1]);
    S.chainH(uniq([Math.min(...px), ...xs, Math.max(...px)]), (v) => D([v, 0])[0], cy - half - 3, D([0, Math.min(...py)])[1] - 1, -5, 'anchor');
    S.chainV(uniq([Math.min(...py), ...ys, Math.max(...py)]), (v) => D([0, v])[1], cx - half - 3, D([Math.min(...px), 0])[0] - 1, -5, 'anchor');
    S.T(pm + '  ' + ratio(n), tx0, ty, 2.6, { bold: true });
    S.T(t('dwg.anchor.typical', { n: g.rods.length, mark: rodMark.get(rodKey(g)), hole: lenText(g.p.hole) }), tx0 + 22, ty, 2.1);
    ty -= detH + 10;
  }
  ty = drawTable(rodRows, wR, t('dwg.anchor.rods'), ty);
  ty = drawTable(bpRows, wB, t('dwg.anchor.plates'), ty);
  S.T(t('dwg.anchor.note1'), tx0, ty, 1.9);
  S.T(t('dwg.anchor.note2'), tx0, ty - 3.2, 1.9);
  if (diags) {
    const { from, to, d } = diags.overall;
    S.T(t('dwg.anchor.note3'), tx0, ty - 6.4, 1.9);
    S.T(t('dwg.anchor.note4', { from, to, d: lenText(d) }), tx0, ty - 9.6, 1.9);
  }

  // the plan: plates, column sections, rods, grids with chained dimensions
  const pts = groups.flatMap((g) => boxCorners(g.plate).map((w) => [w[0], w[1]]));
  let bb = { x0: Math.min(...pts.map((q) => q[0])), y0: Math.min(...pts.map((q) => q[1])), x1: Math.max(...pts.map((q) => q[0])), y1: Math.max(...pts.map((q) => q[1])) };
  if (gx.length) bb = grow(bb, Math.min(...gx.map((g) => g.at)), bb.y0, Math.max(...gx.map((g) => g.at)), bb.y1);
  if (gy.length) bb = grow(bb, bb.x0, Math.min(...gy.map((g) => g.at)), bb.x1, Math.max(...gy.map((g) => g.at)));
  const saved = AREA;
  AREA = { ...AREA, x1: tx0 - 8 };
  const { s, M } = fit(bb, { l: gy.length ? 34 : 6, r: gy.length ? 18 : 6, b: gx.length ? 18 : 6, t: gx.length ? 34 : 6 });
  AREA = saved;
  const [px0, py0] = M([bb.x0, bb.y0]), [px1, py1] = M([bb.x1, bb.y1]);
  for (const g of gx) { const [x] = M([g.at, 0]); S.P([[x, py0 - 6], [x, py1 + 6]], STYLE.grid); gridBubble(S, [x, py1 + 10], g.label); gridBubble(S, [x, py0 - 10], g.label); }
  for (const g of gy) { const [, y] = M([0, g.at]); S.P([[px0 - 6, y], [px1 + 6, y]], STYLE.grid); gridBubble(S, [px0 - 10, y], g.label); gridBubble(S, [px1 + 10, y], g.label); }
  if (gx.length > 1) S.chainH(gx.map((g) => g.at), (v) => M([v, 0])[0], py1 + 19, py1 + 15, 7, 'grids');
  if (gy.length > 1) S.chainV(gy.map((g) => g.at), (v) => M([0, v])[1], px0 - 19, px0 - 15, -7, 'grids');
  for (const g of groups) {
    const pl = hull(boxCorners(g.plate).map((w) => [w[0], w[1]]));
    S.P(pl.map(M), { ...STYLE.outline, closed: true });
    S.region('part:' + g.plate.id, pl.map(M));
    for (const loop of g.col.profile.loops) S.P(loop.map(([u, v]) => { const w = toWorld(g.col.frame, 0, u, v, g.col.voff); return M([w[0], w[1]]); }), { ...STYLE.thin, closed: true });
    for (const r of g.rods) S.C(M([r.head[0], r.head[1]]), Math.max(0.4, g.p.rodD / 2 / s), { w: 0.25 });
    const cx = g.rods.reduce((t, r) => t + r.head[0], 0) / g.rods.length, cy = g.rods.reduce((t, r) => t + r.head[1], 0) / g.rods.length;
    const off = Math.hypot(cx - g.col.start[0], cy - g.col.start[1]) > 0.5 ? ' ' + t('dwg.anchor.off', { x: lenText(cx - g.col.start[0]), y: lenText(cy - g.col.start[1]) }) : '';
    const q = pl.map(M), x1 = Math.max(...q.map((v) => v[0])), y1 = Math.max(...q.map((v) => v[1])), x0 = Math.min(...q.map((v) => v[0])), y0 = Math.min(...q.map((v) => v[1]));
    S.labelFree(patMark.get(patKey(g)) + off, [[x1 + 1, y1 + 0.8, {}], [x0 - 1, y1 + 0.8, { align: 'right' }], [x1 + 1, y0 - 3, {}], [x0 - 1, y0 - 3, { align: 'right' }]]);
  }
  // the bays' diagonals, last: their figures keep clear of the pattern marks
  for (const b of diags ? diags.bays : []) {
    const [a, c] = [M([b.x0, b.y0]), M([b.x1, b.y1])], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len < DIAG_ROOM) continue;
    const at = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    for (const [p, q] of [[a, c], [[a[0], c[1]], [c[0], a[1]]]]) S.P([at(p, q, 0.08), at(p, q, 0.92)], STYLE.center);
    const rot = Math.atan2(c[1] - a[1], c[0] - a[0]), off = [-Math.sin(rot) * 0.7, Math.cos(rot) * 0.7];
    S.labelFree(fmt(b.d), [0.72, 0.28, 0.64, 0.36].map((k) => { const q = at(a, c, k); return [q[0] + off[0], q[1] + off[1], { align: 'center', rot }]; }));
  }
  const lowest = Math.min(...groups.map((g) => g.top));
  S.T(t('dwg.anchor.title') + '  ' + ratio(s), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
  S.T(t('dwg.anchor.sub', { z: (lowest >= 0 ? '+' : '') + fmt(lowest) }), AREA.x0 + 2, AREA.y1 + 3.5, 2);
  return { id: 'anchor', kind: 'anchor', title: t('dwg.anchor.title'), scale: ratio(s), S, sortKey: i, rods: { marks: [...rodMark.values()], count: groups.reduce((t, g) => t + g.rods.length, 0), rows: rodRows, plates: bpRows } };
}

// ---------------------------------------------------------------------------------------------

/** The model ref printed in title blocks: CRC-32 of the model text, 8 hex digits. */
export function modelRef(state) {
  return crc32(new TextEncoder().encode(JSON.stringify(state))).toString(16).toUpperCase().padStart(8, '0');
}

/** Every GA plan and elevation, then every assembly drawing, with title blocks. */
export function drawingSet(state, built, marks, { dims = null, date = '', paper = DEFAULT_PAPER, block = 'corner', hiddenLines = true, asm3d = true, asmDims = 'all', titleBlock: ptb = null, office = [] } = {}) {   // ptb: the project's title block { use, project, client, drawnBy, revision, date, labels } (SC.7); office: the office's fields (office.js)
  usePaper(paper, block);
  HIDDEN = hiddenLines; ASM_3D = asm3d; ASM_DIMS = asmDims;
  try { return withDims(dims ?? dimStyle(), () => makeSet(state, built, marks, date, ptb, officeWords(office))); } finally { usePaper(DEFAULT_PAPER); HIDDEN = true; ASM_3D = true; ASM_DIMS = 'all'; }
}

/**
 * Prints of every part and footing (0.4 D19), CRC-32 of what a sheet shows of it, so a cloud marks only a change you can
 * see there: { detail (assembly drawings, anchor plan): profile, material, ends, turn, holes, cuts; ga (plans and
 * elevations, which draw no holes or copes): profile, material, ends, turn, and the assembly mark written beside it;
 * weld: the welds of each welded-on part in its assembly (assembly drawings); fieldWeld: the site welds of a connection's part (site details) }.
 * Welds have prints of their own, stored as 'part:weld:<id>': a sheet issued without them does not cloud every weld.
 * A footing: its size, place, bars and mark.
 */
export function partPrints(built, marks) {
  const r = (v) => Math.round(v * 10) / 10;
  const crc = (o) => crc32(new TextEncoder().encode(JSON.stringify(o))).toString(16).toUpperCase().padStart(8, '0');
  const detail = new Map(), ga = new Map(), said = new Map(), weld = new Map(), fieldWeld = new Map(), weldsOf = new Map();
  for (const w of built.welds) for (const id of w.between) (weldsOf.get(id) || weldsOf.set(id, []).get(id)).push(w);
  const weldPrint = (l) => crc(l.map((w) => weldForm(w) + (w.zone || 0)).sort());
  for (const w of built.welds) if (countedBefore(w)) for (const id of w.between) said.set(id, [...(said.get(id) || []), [w.kind, w.size, w.groove || 0, w.zone ?? null]]);
  for (const p of built.parts) {
    const body = [p.profileName, p.material, p.start.map(r), p.end.map(r), r(p.rotation || 0), r(p.voff || 0), r(p.length), ...(p.bends ? [p.bends.bends.map((q) => [r(q.at), r(q.angle), r(q.r)])] : [])];
    body.push(...sizesSaid(p.profile));
    if (p.curve) body.push({ curve: [p.curve.axis, r(p.curve.R), r(p.curve.dev), Math.sign(p.curve.rise)] });   // said only where a part is rolled: older prints stay good
    // said only where a part has them, so the prints of every other part stay as they were issued
    if (p.outline) body.push({ outline: [p.outline.pts, ...(p.outline.inner || [])].map((l) => l.map((q) => [r(q[0]), r(q[1]), Math.round((q[2] || 0) * 1e4)])) });
    if (p.endCuts) body.push({ ends: ['start', 'end'].map((e) => { const c = p.endCuts[e]; return !c ? 0 : c.saddle ? ['s', r(c.x0), c.saddle.cut.d, c.saddle.cut.angle, c.saddle.cut.turn, c.saddle.cut.offset, c.saddle.cut.shift, c.saddle.cut.gap] : [r(c.x0), Math.round(c.ku * 1e4), Math.round(c.kv * 1e4)]; }) });
    const made = [...(p.preps?.length ? [{ preps: p.preps }] : []), ...(p.holes.some((h) => h.cone) ? [{ cones: p.holes.map((h) => h.cone || 0) }] : [])];
    const cut = [...(p.endBevels ? [{ ends: p.endBevels }] : []), ...(said.has(p.id) ? [{ welds: said.get(p.id) }] : [])];   // what a groove weld cuts, and what those welds say
    detail.set('part:' + p.id, crc([...body, ...made, ...cut, p.holes.map((h) => [h.face, r(h.x), r(h.y), r(h.d), ...slotForm(h, r)]), (p.cuts || []).map((c) => [c.kind, c.end, c.side, r(c.length), r(c.depth), ...(c.r > 0 ? [r(c.r)] : []), ...(c.depthIn > 0 ? ['i', r(c.depthIn)] : [])])]));
    const main = marks.asmOf.get(p.id), own = weldsOf.get(p.id) || [];
    if (main !== p.id) weld.set('part:' + p.id, weldPrint(own.filter((w) => w.between.every((id) => marks.asmOf.get(id) === main))));
    if (p.conn) fieldWeld.set('part:' + p.id, weldPrint(own.filter((w) => new Set(w.between.map((id) => marks.asmOf.get(id))).size > 1)));
    ga.set('part:' + p.id, crc([...body, marks.asmOf.get(p.id) === p.id ? marks.asmMark.get(p.id) || '' : '']));
  }
  for (const ft of built.footings || []) { const { id, ...f } = ft.f; const v = crc([f, marks.footingMark?.get(id) || '']); detail.set('footing:' + id, v); ga.set('footing:' + id, v); }
  return { detail, ga, weld, fieldWeld };
}

/**
 * Revision clouds (0.4 D19) round every region whose part is new or changed since the sheet's cloud base (issues.js
 * cloudBase), each with a revision triangle carrying the revision letter. Scalloped: arcs bulging outward, about 4 mm.
 * Drawn after the content hash, so a cloud never counts as a change itself. Returns the clouds' boxes.
 */
function revisionClouds(S, prints, base, welds) {
  const byKey = new Map();
  for (const g of S.regions) {
    const was = base.parts[weldKey(g.key)], sameWelds = was === undefined || !welds?.has(g.key) || was === welds.get(g.key);
    if (sameWelds && base.parts[g.key] !== undefined && base.parts[g.key] === prints.get(g.key)) continue;
    (byKey.get(g.key) || byKey.set(g.key, []).get(g.key)).push(g);
  }
  const clouds = [];
  for (const [key, list] of byKey) for (const g of list) {
    const pad = 2.5;
    const b = { x0: Math.max(AREA.x0, g.x0 - pad), y0: Math.max(11, g.y0 - pad), x1: Math.min(SHEET.w - 11, g.x1 + pad), y1: Math.min(SHEET.h - 11, g.y1 + pad) };
    if (clouds.some((c) => c.key === key && c.x0 <= b.x0 + 0.1 && c.y0 <= b.y0 + 0.1 && c.x1 >= b.x1 - 0.1 && c.y1 >= b.y1 - 0.1)) continue;
    S.P(cloudPath(b), { w: 0.3, closed: true });
    // the revision triangle at the cloud's top right corner
    const tx = b.x1, ty = b.y1 + 0.6;
    S.P([[tx - 2.6, ty], [tx + 2.6, ty], [tx, ty + 4.5]], { w: 0.25, closed: true });
    S.T(base.rev, tx, ty + 0.9, 2, { align: 'center' });
    clouds.push({ key, ...b });
  }
  return clouds;
}
/** Under which name a part's weld print is stored with an issue. */
const weldKey = (key) => key.replace('part:', 'part:weld:');
/** A closed scalloped outline round a box (counter-clockwise, arcs bulging out). */
function cloudPath(b) {
  const pts = [], side = (ax, ay, bx, by) => {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 4)), nx = (by - ay) / L, ny = -(bx - ax) / L;   // outward normal (ccw)
    for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) {
      const f = (i + j / 6) / n, bulge = Math.sin(Math.PI * j / 6) * Math.min(1.3, L / n / 3);
      pts.push([ax + (bx - ax) * f + nx * bulge, ay + (by - ay) * f + ny * bulge]);
    }
  };
  side(b.x0, b.y0, b.x1, b.y0); side(b.x1, b.y0, b.x1, b.y1); side(b.x1, b.y1, b.x0, b.y1); side(b.x0, b.y1, b.x0, b.y0);
  return pts;
}

/** The revision table beside the title block (to its left, in the bottom band): latest issue first, at most 6 rows. */
function revisionTable(S, log) {
  if (!log.length) return;
  const x1 = SHEET.w - 172, x0 = x1 - 108, h = 5.2;
  // as many rows (up to 6) as fit under whatever is already drawn in that corner (a small sheet's part list)
  let low = 52;
  for (const it of S.items) {
    const ys = it.k === 'text' ? (() => { const b = textBox(it.s, it.x, it.y, it.h, it); return b.x1 > x0 && b.x0 < x1 ? [b.y0] : []; })()
      : it.k === 'circle' ? (it.c[0] + it.r > x0 && it.c[0] - it.r < x1 ? [it.c[1] - it.r] : []) : it.pts.filter((p) => p[0] > x0 && p[0] < x1).map((p) => p[1]);
    for (const y of ys) if (y > 11 && y < low + 1.5) low = Math.min(low, y - 1.5);
  }
  const fit = Math.floor((low - 10) / h) - 1;
  if (fit < 1) return;
  const rows = log.slice(-Math.min(6, fit)).reverse();
  const y1 = Math.min(52, low), y0 = y1 - h * (rows.length + 1);
  S.rect(x0, y0, x1, y1, STYLE.thin);
  S.P([[x0 + 12, y0], [x0 + 12, y1]], STYLE.thin); S.P([[x0 + 33, y0], [x0 + 33, y1]], STYLE.thin);
  for (const [s, x] of [[t('dwg.rev.rev'), x0 + 2], [t('dwg.rev.date'), x0 + 14], [t('dwg.rev.desc'), x0 + 35]]) S.T(s, x, y1 - h + 1.6, 2, { bold: true });
  S.P([[x0, y1 - h], [x1, y1 - h]], STYLE.thin);
  rows.forEach((r, i) => {
    const y = y1 - h * (i + 2) + 1.6;
    S.T(r.rev, x0 + 2, y, 2.2, { bold: i === 0 }); S.T(r.date, x0 + 14, y, 2); S.T(String(r.note || '').slice(0, 40), x0 + 35, y, 2);
  });
}

/**
 * On a plan, beside each joint made on site at its level: the number of the field connection detail that shows it (D1, D2 …).
 * Put on last, so nothing else moves, and left out of the sheet's content hash: an issued plan does not show as changed for it.
 */
function detailRefs(r, joints) {
  const { M, lo, hi } = r.at, S = r.S, n0 = S.items.length;
  joints.forEach((g, i) => {
    for (const o of g.spots) {
      if (o[2] < lo || o[2] > hi) continue;
      const [x, y] = M([o[0], o[1]]), b = { bold: true };
      S.labelFree('D' + (i + 1), [[x + 1.5, y + 1.5, b], [x - 1.5, y + 1.5, { ...b, align: 'right' }], [x + 1.5, y - 3.5, b], [x - 1.5, y - 3.5, { ...b, align: 'right' }]], 2, [[x, y]]);
    }
  });
  for (let k = n0; k < S.items.length; k++) S.items[k].ref = true;
}

function makeSet(state, built, marks, date, ptb, office) {
  const ref = modelRef(state);
  const raw = [];
  [...state.levels].sort((a, b) => a.z - b.z).forEach((lv, i) => { const s = planSheet(state, built, marks, lv, i); if (s) raw.push(s); });
  for (const g of state.grids.y) { const s = elevationSheet(state, built, marks, g, 'y'); if (s) raw.push(s); }
  for (const g of state.grids.x) { const s = elevationSheet(state, built, marks, g, 'x'); if (s) raw.push(s); }
  const anchor = anchorSheet(state, built, marks, raw.length);
  if (anchor) raw.push(anchor);
  const joints = fieldTypes(state, built, marks);
  raw.push(...fieldSheets(state, built, marks, joints));
  for (const r of raw) if (r.kind === 'plan') detailRefs(r, joints);
  const nGa = raw.length, boltsOf = boltsFor(built, marks);
  for (const a of marks.assemblies) raw.push({ ...assemblySheet(built, marks, a, undefined, state.edgeWelds || [], { state, boltsOf }), of: a.ids, likeOf: () => (marks.phased ? a.phase + ':' : '') + asmLike(built, marks, a.ids[0]) });   // of, like: its notes go with these (sheet-notes.js)
  for (const st of state.stairs || []) if (st.gen && built.byId.has(st.id + '.f1stringerL')) raw.push(stairSheet(state, built, marks, st, raw.length));   // 0.10 SU.1814c
  const printSets = partPrints(built, marks);
  const edits = new Map();   // the dimensions moved or hidden on each sheet (dim-adjust.js)
  for (const e of state.dimEdits || []) { if (!edits.has(e.sheet)) edits.set(e.sheet, []); edits.get(e.sheet).push(e); }
  const sheets = raw.map((r, k) => {
    const ed = applyEdits(r.S, r.S.track.groups, edits.get(r.id) || [], r.S.track.frames);
    if (ed.items !== r.S.items) { r.S.items.splice(0, r.S.items.length, ...ed.items); r.S.dims.splice(0, r.S.dims.length, ...ed.dims); }
    const number = r.kind === 'assembly' ? 'A-' + r.id.slice('assembly:'.length) : r.kind === 'stair' ? 'ST-' + (marks.asmMark.get(r.id.slice('stair:'.length) + '.f1stringerL') || r.id.slice('stair:'.length)) : 'GA-' + String(k + 1).padStart(2, '0');
    let kin;   // what the piece is like (sheet-notes.js), worked out only when a note asks
    const same = { id: r.id, of: r.of, get like() { return (kin ??= r.likeOf?.()); } };
    const log = (state.issues || []).filter((x) => x.sheet === r.id);
    // the notes written on the sheet (sheet-notes.js), clear of the title block and of the revision table's place beside it,
    // taken or not: a sheet's first issue must not move a note and so change the sheet it has just issued
    const corner = SHEET.strip ? [] : [{ x0: SHEET.w - 280, y0: 10, x1: SHEET.w - 10, y1: 52 }];
    const noted = drawNotes(sheetNotes(state.sheetNotes, same), SHEET, ed.adjust.snaps, r.S.track.frames, corner, r.of?.[0]);
    const hash = contentHash([...r.S.items.filter((q) => !q.ref), ...noted.items]);
    const rev = log.length ? log[log.length - 1].rev : '';
    const allPrints = r.kind === 'plan' || r.kind === 'elevation' ? printSets.ga : printSets.detail;
    const prints = {}, weldPrints = r.kind === 'assembly' ? printSets.weld : r.kind === 'field' ? printSets.fieldWeld : null;   // the sheets that show welds
    for (const g of r.S.regions) { if (allPrints.has(g.key)) prints[g.key] = allPrints.get(g.key); if (weldPrints?.has(g.key)) prints[weldKey(g.key)] = weldPrints.get(g.key); }
    const base = cloudBase(log, hash);
    const clouds = base ? revisionClouds(r.S, allPrints, base, weldPrints) : [];
    const tb = { title: r.title, subtitle: r.kind === 'assembly' ? t('sheet.sub.assembly') : r.kind === 'stair' ? t('sheet.sub.stair') : t('sheet.sub.ga'), number: (rev || ptb?.revision) ? t('dwg.rev.number', { number, rev: rev || ptb.revision }) : number, project: ptb ? [ptb.project, ptb.client && `${ptb.labels?.client || ''}: ${ptb.client}`, ptb.drawnBy && `${ptb.labels?.drawn_by || ''}: ${ptb.drawnBy}`].filter(Boolean) : null, scale: r.scale, model: state.name, ref, date, sheet: t('sheet.tb.sheet-of', { n: k + 1, total: raw.length }) + '  ' + paperName(SHEET.key) };
    if (office.layout) Object.assign(tb, { sub: tb.subtitle, fields: jobWords(office, tb.project), drawn: ptb?.drawnBy || office.drawnBy, status: statusOf(log, hash), revs: log });
    tb.drawnBy = ptb?.drawnBy ? '' : office.drawnBy;   // a project's own drawn by is printed with its name and client: not two names
    if (SHEET.strip) sideTitle(r.S, tb, log, hash, ptb, office); else { titleBlock(r.S, tb, office); revisionTable(r.S, log); }
    r.S.items.push(...noted.items);   // last, so a note never moves the revision table
    return { get like() { return same.like; }, id: r.id, kind: r.kind, number, title: r.title, scale: r.scale, w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items: r.S.items, dims: r.S.dims, adjust: { ...ed.adjust, notes: noted.placed, area: noted.area }, of: r.of, labels: r.S.labels, asm: r.asm, rods: r.rods, field: r.field, welds: r.S.welds, hash, rev, prints, clouds };
  });
  return { sheets, ref, gaCount: nGa, paper: SHEET.key, orphanNotes: orphanNotes(state.sheetNotes, sheets, ['plan', 'elevation', 'anchor', 'assembly', 'stair']) };
}
