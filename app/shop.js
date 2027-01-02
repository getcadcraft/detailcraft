/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shop.js — a single-part shop drawing as a display list (a sheet, A3 unless info.paper names another of
 * paper.js; mm, y up) for pdf.js and the in-page preview. No DOM.
 *
 *   info.block 'side' puts the title block down the right side (sideblock.js).
 *   info.office: the office's name, address lines and drawn by for the title block, as office.js keeps them, the model's own fields and the logo.
 *   shopDrawing(part, info) → { w, h, paper, items, dims, scale, refused? }
 * The layout comes from the sheet (A3: length room 265, depth 60, section at 372, 205): rooms grow with paper.k,
 * text sizes and dimension gaps stay.
 *
 * Members (I-shapes, channels, angles, rectangular and round hollow sections): elevation looking at the web or the
 * side (web holes as circles, flange holes as hidden lines, copes notched), a top-flange plan when there are flange
 * holes, a section, hole and cope dimensions, a title block. A hollow section's walls and the hidden side of an angle are
 * hidden lines. Plates: the plate face with its holes, and its edge as the section.
 * A plate with an outline (FX.852): the true shape with its corners numbered, the corner positions chained along the bottom
 * and up the right side from the lower left corner, a point table (X, Y, edge radius), hole positions, cutouts.
 *
 *   shopSet(built, marks, info) → { sheets: [one sheet per part mark, with .mark and .partId], refused: [marks] }
 * makes the whole set at once, as the GA drawings are made: one sheet per mark, not per piece, in the marks' order.
 * A rolled part (curve.js) is drawn as cut, straight and at its developed length, with notes to roll it by.
 * Long parts are drawn with the length at one scale and the depth at a larger one when the depth would
 * otherwise be under 30 mm on paper; the view title then says both scales (dimensions govern).
 */
import { textWidth } from './pdf.js';
import { paperOf, paperName } from './paper.js';
import { straight, cutLength } from './curve.js';
import { dimStyle, withDims, offNotes, spread as far } from './dim-style.js';
import { tracker, applyEdits, sigOf } from './dim-adjust.js';
import { sheetNotes, orphanNotes, drawNotes } from './sheet-notes.js';
import { printOf } from './kept-marks.js';
import { t } from './i18n.js';
import { rowH, rowV } from './dimrows.js';
import { sideBlock, withStrip, fitText } from './sideblock.js';
import { officeWords, officeBox, hasOffice, OFFICE_BOX, jobLines } from './office.js';   // the office's name, address lines and drawn by; the model's own fields
import { logoItem } from './logo.js';   // and its logo
import { ownBlock } from './block-layout.js';   // and its own title block
import { holeSize, slotDir, slotReach, slotRing, wallOf } from './slot.js';
import { steelRefusal } from './on-steel.js';
import { endX } from './geom.js';
import { endCutNotes } from './end-cut.js';
import { unroll } from './saddle.js';   // a round tube cut to sit on another
import { filletLoop, pushNotch, copeIn, copeSloped } from './cope.js';
import { dimRec } from './dwgout.js';
import { contentHash, sheetLog } from './issues.js';
import { lenText, sizeText, tenthText, plateText, unitText, weightText, weightUnit, ftin } from './sheet-units.js';   // detailcraft#46
import { tessellate, radiusOf, outlineArea, outlinePerimeter } from './plate.js';
import { sideLoop } from './bend.js';   // a bent plate is drawn flat, with its bend lines and its side
import { edgeMarks, coneMarks, coneLines, prepBlock, prepBlockHeight, endBevelRows } from './prep-draw.js';   // FX.1153/FX.1154
import { wrapText } from './sideblock.js';
import { lowOf, onCorner, underFrame, besideCorner, CORNER_TOP } from './corner-clear.js';   // nothing of the drawing on the title block in the corner

const SCALES = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
const pickScale = (size, room) => SCALES.find((n) => size / n <= room) || SCALES[SCALES.length - 1];
const fmtLen = lenText;
const sadSize = (v) => (ftin() ? lenText(v) : String(Math.round(v * 10) / 10));
const tenth = (v) => String(Math.round(v * 10) / 10);
const ratio = (n) => '1:' + String(n);
const HOLES_IN = { plate: 'shopdwg.holes.plate', web: 'shopdwg.holes.web', top: 'shopdwg.holes.top', bottom: 'shopdwg.holes.bottom' };
const HOLES_IN_TUBE = { 'web-1': 'shopdwg.holes.wall-near', web1: 'shopdwg.holes.wall-far' };   // a tube drilled through one wall only
const HOLES_IN_LEG = { web: 'shopdwg.holes.leg-up', bottom: 'shopdwg.holes.leg-flat' };   // an angle: the leg the elevation shows, and the other one

export function shopRefusal(part) {
  if (!part) return t('shopdwg.err.select');
  if (part.bought) return t('nc.refusal.bought', { profile: part.profileName });
  if (['I', 'C', 'L', 'RHS', 'CHS', 'PL'].includes(part.profile.kind)) return steelRefusal(part);   // on-steel.js: a hole or a cope that is not on the steel
  return t('shopdwg.err.kind', { profile: part.profileName });
}

/** The part marks that get no shop drawing because a hole or a cope is not on the steel (on-steel.js). */
export function offSteelMarks(built, marks) {
  const byId = new Map(built.parts.map((p) => [p.id, p]));
  return marks.parts.filter((r) => { const p = byId.get(r.ids[0]); return p && !p.bought && steelRefusal(p); }).map((r) => r.mark);
}

export function shopDrawing(part0, info = {}) {
  if (info.dims) return withDims(info.dims, () => shopDrawing(part0, { ...info, dims: null }));   // the set's dimension style (dim-style.js)
  const r = clearDrawing(straight(part0), info);
  if (r.refused) return r;
  const { groups, frames, ...sheet } = r, ed = applyEdits(sheet, groups, info.edits || [], frames);   // dimensions moved or hidden on the sheet (dim-adjust.js)
  // a sheet with a dimension moved, hidden or added shows as changed: its hash covers the edits that applied
  const hash = ed.items === sheet.items ? sheet.hash : contentHash([{ k: 'text', s: sheet.hash + JSON.stringify((info.edits || []).filter((e) => !ed.adjust.lost.includes(e.key))), x: 0, y: 0, h: 0 }]);
  // the notes written on the sheet (sheet-notes.js), inside the drawing area: left of a title block down the side
  const strip = withStrip(paperOf(info.paper), info.block).strip, w = sheet.w - strip;
  const noted = drawNotes(info.notes || [], { w, h: sheet.h }, ed.adjust.snaps, frames, strip ? [] : [{ x0: w - 190, y0: 10, x1: w - 10, y1: 64 }], part0.id), any = noted.items.length > 0;
  return { ...sheet, items: any ? [...ed.items, ...noted.items] : ed.items, dims: ed.dims, adjust: { ...ed.adjust, notes: noted.placed, area: noted.area }, hash: any ? contentHash([{ k: 'text', s: hash + contentHash(noted.items), x: 0, y: 0, h: 0 }]) : hash };
}
/**
 * The drawing with nothing standing on the title block in the corner. Where something does, the views are drawn again closer together, then the
 * flange's plan at smaller scales, until it is clear; where no step clears it, the one with the least on the block or under the sheet's frame. A
 * sheet with nothing in the way stays as it is, and so does one whose dimensions were moved or hidden out of the way by hand. A step that would
 * lose a dimension added on the sheet is not taken.
 */
function clearDrawing(part, info) {
  const sheet = withStrip(paperOf(info.paper), info.block), edits = info.edits || [], moved = edits.filter((e) => !e.add);
  let best = null, least = Infinity, gone = [];
  for (let tight = 0, more = true; more; tight++) {
    const lay = { tight, more: false, end: 0, broken: false }, r = drawPart(part, { ...info, lay });
    if (r.refused) return r;
    const items = r.items.slice(0, lay.end), on = onCorner(items, sheet), n = on + underFrame(items);
    const lost = edits.length ? applyEdits({ items }, r.groups, edits, r.frames).adjust.lost : [];
    if (!tight) gone = lost;
    if (n < least && lost.every((q) => gone.includes(q))) { best = r; least = n; }
    const clear = tight || lay.broken ? !n : !on;   // broken notes take more lines: they must not push the last ones off the sheet
    more = !clear && lay.more && !(!tight && moved.length && !onCorner(applyEdits({ items }, r.groups, moved, r.frames).items, sheet));
  }
  return best;
}
/** info.lay (clearDrawing): its tight is 0 for the sheet as it always was, from 1 up closer together. Sets lay.end, how many items the drawing has before its title block, lay.more, whether a next step can help, and lay.broken, whether a note was broken into lines. */
function drawPart(part, info) {
  const { lay } = info;
  const refused = shopRefusal(part);
  if (refused) return { refused };
  const SHEET = withStrip(paperOf(info.paper), info.block), k = SHEET.k;
  const items = [], dims = [], track = tracker(items, dims);
  // the connection each dimension measures (dim-adjust.js using): all of a connection's plate; on a member, its rows of holes
  const own = part.conn ? [part.conn] : null, holeConns = (hs, at) => own || hs.map((h) => (at ? [h[at], h.conn] : h.conn));   // at: the hole's station on the row
  track.using(own);
  let nDim = 0;   // each dimension's pieces carry its number, its line what it measures (dwgout.js)
  const P = (pts, o = {}) => items.push({ k: 'path', pts, w: o.w ?? 0.35, dash: o.dash || null, closed: !!o.closed, fill: !!o.fill, ...(o.dim ? { dim: o.dim } : {}), ...(o.dimRec ? { dimRec: o.dimRec } : {}) });
  const T = (s, x, y, h = 2.5, o = {}) => items.push({ k: 'text', s: unitText(s), x, y, h, align: o.align || 'left', rot: o.rot || 0, bold: !!o.bold, ...(o.dim ? { dim: o.dim } : {}), ...(o.dimRow ? { dimRow: o.dimRow } : {}) });
  const C = (c, r, o = {}) => items.push({ k: 'circle', c, r, w: o.w ?? 0.3, dash: o.dash || null });
  const I = imagesOf(items);
  /** A hole seen face on, at scale s about its middle (the length can have another scale than the depth); returns its half width and height. */
  const hole = (c, h, r, s, st = { w: 0.3 }) => {
    if (!h.slot) { C(c, r, st); return [r, r]; }
    const d = slotDir(h), half = h.slot.run / 2 * s;
    P(slotRing(c, r, half, d), { ...st, closed: true });
    return [r + half * Math.abs(d[0]), r + half * Math.abs(d[1])];
  };
  const draw = (dir) => ({ P, T, rec: (value, extra) => dims.push({ dir, value, label: String(value), ...extra }), dim: (d, from, line, a, b, value) => ({ dim: ++nDim, dimRow: { ...dimRec(d, from, value, b - a), line, a, b } }), begin: (d, from, sig) => track.begin('part', d, from, sig), end: track.end });   // a row of dimrows.js
  const thin = { w: 0.18 }, hidden = { w: 0.18, dash: [1.5, 1] }, center = { w: 0.13, dash: [4, 1, 0.6, 1] };

  /** Horizontal dimension between paper x1 and x2 at paper y; value in model mm. */
  const dimH = (x1, x2, y, from, value, label = fmtLen(value)) => {
    track.begin('part', 'h', from, 'd' + sigOf([value]));
    const dim = ++nDim, line = { ...thin, dim };
    P([[x1, from], [x1, y - 1.5]], line); P([[x2, from], [x2, y - 1.5]], line);
    P([[x1, y], [x2, y]], { ...line, dimRec: dimRec('h', from, value, x2 - x1) });
    for (const x of [x1, x2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
    const H = dimStyle().h, tw = textWidth(label, H);
    const above = Math.abs(x2 - x1) >= tw + 1;
    T(label, (x1 + x2) / 2, y + (above ? far(0.8) : -far(3.2)), H, { align: 'center', dim });
    dims.push({ dir: 'h', value: Math.round(value), label });
    track.end();
  };
  const dimV = (y1, y2, x, from, value, label = fmtLen(value)) => {
    track.begin('part', 'v', from, 'd' + sigOf([value]));
    const dim = ++nDim, line = { ...thin, dim };
    P([[from, y1], [x + 1.5, y1]], line); P([[from, y2], [x + 1.5, y2]], line);
    P([[x, y1], [x, y2]], { ...line, dimRec: dimRec('v', from, value, y2 - y1) });
    for (const y of [y1, y2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
    T(label, x - far(0.8), (y1 + y2) / 2, dimStyle().h, { align: 'center', rot: Math.PI / 2, dim });
    dims.push({ dir: 'v', value: Math.round(value), label });
    track.end();
  };
  /** Unique sorted positions (within 0.5 mm). */
  const uniq = (vals) => { const s = [...vals].sort((a, b) => a - b), o = []; for (const v of s) if (!o.length || v - o[o.length - 1] > 0.5) o.push(v); return o; };

  // sheet frame
  P([[10, 10], [SHEET.w - 10, 10], [SHEET.w - 10, SHEET.h - 10], [10, SHEET.h - 10]], { w: 0.5, closed: true });

  const p = part.profile, L = part.length, isPlate = p.kind === 'PL';
  const H = isPlate ? p.b : p.depth;                                // height of the face view
  const wall = p.kind === 'I' || p.kind === 'C' ? p.tf : p.t;       // what a flange hole goes through
  const faceHoles = part.holes.filter((h) => (isPlate ? h.face === 'plate' : h.face === 'web'));
  const flangeHoles = isPlate ? [] : part.holes.filter((h) => h.face === 'top' || h.face === 'bottom');

  // scales
  const X0 = 30, Y0 = SHEET.h - 122 * k;                            // elevation: left end, bottom of part
  const roomH = SHEET.h - 52 - Y0;                                  // up to the view title, under the sheet heading
  let nx = pickScale(L, SHEET.w - 30 - 55 * k - 70);
  if (H / nx > roomH) nx = pickScale(H, roomH);                     // a wide plate: its height decides
  let ny = nx;
  if (H / nx < 30 * Math.min(k, 1)) ny = pickScale(H, Math.min(60 * k, roomH));
  const sx = 1 / nx, sy = 1 / ny;
  // closer together (clearDrawing): the elevation hangs under the sheet heading, the flange's plan right under its dimensions, at one standard scale
  // after the other down to 5 mm deep
  const slant = !isPlate && ['start', 'end'].some((e) => Math.abs(part.endCuts?.[e]?.ku || 0) > 1e-3);   // an end cut seen from above only
  const planAt = flangeHoles.length || slant ? Math.min(ny, pickScale(p.width, 40 * k)) : Infinity, plans = SCALES.filter((n) => n === planAt || (n > planAt && p.width / n >= 5));
  const saddled = (end) => (p.kind === 'CHS' && part.endCuts?.[end]?.saddle ? end : null), sads = ['start', 'end'].filter(saddled);
  lay.more = lay.tight < (plans.length || 1);
  const Yb = lay.tight ? Math.max(Y0, SHEET.h - 52 - H * sy) : Y0;
  const ex = (x) => X0 + x * sx, ey = (y) => Yb + (y + H / 2) * sy;
  // a shaped plate (FX.852) is drawn at one scale, to its true outline
  if (part.outline) {
    const n = Math.max(pickScale(L, Math.max(120, SHEET.w - 150 - 55 * k)), pickScale(H, roomH));
    return shapedDrawing(part, info, { hole, SHEET, k, items, dims, track, P, T, C, I, dimH, dimV, uniq, X0, n, thin, center });
  }
  track.frame('part', ex, ey, [ex(0), ey(-H / 2), ex(L), ey(H / 2)]);   // for dimensions added on the sheet (dim-adjust.js)
  const viewName = isPlate ? t('shopdwg.view.plate') : t('shopdwg.view.elevation');
  T(viewName + (nx === ny ? ' ' + ratio(nx) : ' — ' + t('shopdwg.view.two-scales', { length: ratio(nx), depth: ratio(ny) })), X0, Math.min(ey(H / 2) + 14, SHEET.h - 37), 3, { bold: true });

  // outline (with copes) and flange lines
  const copes = part.cuts.filter((c) => c.kind === 'cope');
  const cope = (end, side) => copes.find((c) => c.end === end && c.side === side);
  const out = [], rr = [];
  const h2 = H / 2;
  const bs = cope('start', 'bottom'), be = cope('end', 'bottom'), te = cope('end', 'top'), ts = cope('start', 'top');
  // a mitre's ends (0.7.1 71.20) where the cut face crosses the web's plane; square ends at 0 and L
  // a plate is seen on its face, its width up the sheet (a stair's flat-bar stringer)
  // a round tube cut to sit on another (saddle.js): its end as the elevation sees it, the farther out of the near and the far wall
  const sil = (end, v) => { const u = Math.sqrt(Math.max(0, h2 * h2 - v * v)), a = endX(part, end, u, v), b = endX(part, end, -u, v); return end === 'start' ? Math.min(a, b) : Math.max(a, b); };
  const silPts = (end) => Array.from({ length: 23 }, (_, i) => -h2 + (i + 1) * H / 24).map((v) => [sil(end, v), v]);
  const xs0 = (v) => (isPlate ? endX(part, 'start', v, 0) : saddled('start') ? sil('start', v) : endX(part, 'start', 0, v)), xs1 = (v) => (isPlate ? endX(part, 'end', v, 0) : saddled('end') ? sil('end', v) : endX(part, 'end', 0, v));
  const one = (q) => { out.push(q); rr.push(0); };
  if (bs) pushNotch(out, rr, bs, [0, -h2 + bs.depth], [bs.length, -h2 + copeIn(bs)], [bs.length, -h2]); else one([xs0(-h2), -h2]);
  if (be) pushNotch(out, rr, be, [L - be.length, -h2], [L - be.length, -h2 + copeIn(be)], [L, -h2 + be.depth]); else one([xs1(-h2), -h2]);
  if (saddled('end')) for (const q of silPts('end')) one(q);
  if (te) pushNotch(out, rr, te, [L, h2 - te.depth], [L - te.length, h2 - copeIn(te)], [L - te.length, h2]); else one([xs1(h2), h2]);
  if (ts) pushNotch(out, rr, ts, [ts.length, h2], [ts.length, h2 - copeIn(ts)], [0, h2 - ts.depth]); else one([xs0(h2), h2]);
  if (saddled('start')) for (const q of silPts('start').reverse()) one(q);
  P(tessellate(filletLoop(out, rr)).map(([x, y]) => [ex(x), ey(y)]), { w: 0.5, closed: true });   // a cope's inside corner with its radius (cope.js)
  if (!isPlate) {
    const look = p.kind === 'RHS' || p.kind === 'CHS' ? hidden : { w: 0.3 };   // a tube's walls are behind its face
    for (const [side, y] of [['top', h2 - wall], ['bottom', -h2 + wall]]) {
      if (p.kind === 'L' && side === 'top') continue;               // an angle's leg along v is the face itself
      const a = cope('start', side), b = cope('end', side);
      const x0 = a && Math.min(a.depth, copeIn(a)) > wall ? a.length : xs0(y), x1 = b && Math.min(b.depth, copeIn(b)) > wall ? L - b.length : xs1(y);
      if (x1 > x0) P([[ex(x0), ey(y)], [ex(x1), ey(y)]], look);
    }
  }
  // holes
  for (const h of faceHoles) {
    const r = Math.max(0.6, h.d / 2 * sy);
    const x = hole([ex(h.x), ey(h.y)], h, r, sy, h.wall === 1 ? hidden : { w: 0.3 })[0];
    P([[ex(h.x) - x - 1, ey(h.y)], [ex(h.x) + x + 1, ey(h.y)]], center);
  }
  if (isPlate) { coneMarks({ part, mark: info.mark, ex, ey, rs: sy, C, T }); edgeMarks({ part, mark: info.mark, ex, ey, T, P }); }   // FX.1153 / FX.1154
  for (const h of flangeHoles) {
    const yA = h.face === 'top' ? h2 : -h2, yB = h.face === 'top' ? h2 - wall : -h2 + wall;
    for (const dx of [-h.d / 2 - slotReach(h), h.d / 2 + slotReach(h)]) P([[ex(h.x + dx), ey(yA)], [ex(h.x + dx), ey(yB)]], hidden);
    P([[ex(h.x), ey(yA) + (h.face === 'top' ? 1.5 : -1.5)], [ex(h.x), ey(yB) + (h.face === 'top' ? -1.5 : 1.5)]], center);
  }

  // dimensions: the stations of the holes seen in this view along the bottom (a flange's under the flange plan), overall length below that
  const DS = dimStyle(), seenHoles = DS.holes ? faceHoles : [];   // the set's dimension style: which groups are dimensioned
  const endsX = { lo: ex(0) - 8, hi: ex(L) + 8 };
  const stations = uniq([0, ...seenHoles.map((h) => h.x), L]);
  track.using(holeConns(seenHoles, 'x'));
  const low = stations.length > 2 ? rowH(draw('h'), { vals: stations, at: ex, line: ey(-h2) - far(8), from: ey(-h2) - 1, ord: 'always', ...endsX }) : ey(-h2) - far(5);
  track.using(own);
  if (DS.overall) dimH(ex(0), ex(L), Math.min(low - far(3.5), ey(-h2) - far(9)), stations.length > 2 ? low - 0.5 : ey(-h2) - 1, L);   // its extension lines start under the row, not through it
  // face hole heights on the right, from the underside
  const ys = DS.heights ? uniq(seenHoles.map((h) => h.y)) : [];
  let right = ex(L) + far(18), after = ex(L) + 1;
  if (ys.length && !part.outline) {
    track.using(holeConns(seenHoles, 'y'));
    const end = rowV(draw('v'), { vals: [-h2, ...ys, h2], at: ey, line: ex(L) + far(10), from: ex(L) + 1, ord: 'need' });
    right = Math.max(right, end + far(4)); after = end + 0.5;
    track.using(own);
  }
  if (DS.overall) dimV(ey(-h2), ey(h2), right, after, H);
  copes.forEach((c, i) => {
    const x = c.end === 'start' ? ex(c.length / 2) : ex(L - c.length / 2);
    T(t(c.r > 0 ? 'shopdwg.cope-r' : 'shopdwg.cope', { length: fmtLen(c.length), depth: copeSloped(c) ? t('cope.depths', { end: fmtLen(c.depth), corner: fmtLen(copeIn(c)) }) : fmtLen(c.depth), r: fmtLen(c.r || 0) }), x, c.side === 'top' ? ey(h2) + 3 + i * 3 : ey(-h2) - 4 - i * 3, 2.2, { align: 'center' });
  });

  let under = Infinity;   // how low the flange plan's dimensions reach
  // a bent plate (bend.js): each bend line across the flat plate, named B1, B2 …, and their places along it over the view
  const bendList = isPlate && part.bends ? part.bends.bends : [];
  bendList.forEach((q, i) => {
    P([[ex(q.at), ey(-h2) - 2], [ex(q.at), ey(h2) + 2]], center);
    T('B' + (i + 1), ex(q.at) + 1.2, ey(h2) - 3.4, 2.2, { bold: true });
  });
  if (bendList.length) { const at = [0, ...bendList.map((q) => q.at), L]; for (let i = 1; i < at.length; i++) dimH(ex(at[i - 1]), ex(at[i]), ey(h2) + 9, ey(h2) + 3, at[i] - at[i - 1]); }

  // an end cut at an angle: how far its corners are from the part's end, over and under the elevation
  for (const [end, x] of [['start', xs0], ['end', xs1]]) if (part.endCuts?.[end] && !part.endCuts[end].saddle && !isPlate) for (const v of [h2, -h2]) {
    const x0 = end === 'start' ? 0 : L, off = Math.abs(x(v) - x0); if (off < 0.5) continue;
    const y = v > 0 ? ey(h2) + 5 : ey(-h2) - 4.5; dimH(Math.min(ex(x0), ex(x(v))), Math.max(ex(x0), ex(x(v))), y, v > 0 ? ey(h2) + 1 : ey(-h2) - 1, off);
  }

  // top flange plan (members with flange holes, or an end cut across the flanges)
  if (flangeHoles.length || slant) {
    const bf = p.width, nf = pickScale(bf, 40 * k), sf = lay.tight ? 1 / plans[lay.tight - 1] : Math.max(sy, 1 / nf);
    const Y1 = lay.tight ? lowOf(items.slice(1)) - 8.5 - bf * sf : Y0 - 80 * k;
    const fy = (u) => Y1 + (u + bf / 2) * sf;
    T(t(p.kind === 'L' ? 'shopdwg.view.leg-flat' : 'shopdwg.view.top-flange', { scale: ratio(Math.round(1 / sf * 100) / 100) }), X0, fy(bf / 2) + 5, 2.6, { bold: true });
    const a = cope('start', 'top'), b = cope('end', 'top');
    const x0 = a && Math.min(a.depth, copeIn(a)) > wall ? a.length : 0, x1 = b && Math.min(b.depth, copeIn(b)) > wall ? L - b.length : L;
    const e0 = (u) => (x0 ? x0 : endX(part, 'start', u, h2)), e1 = (u) => (x1 < L ? x1 : endX(part, 'end', u, h2));
    P([[ex(e0(-bf / 2)), fy(-bf / 2)], [ex(e1(-bf / 2)), fy(-bf / 2)], [ex(e1(bf / 2)), fy(bf / 2)], [ex(e0(bf / 2)), fy(bf / 2)]], { w: 0.5, closed: true });
    if (slant) for (const u of [bf / 2, -bf / 2]) for (const [q, x] of [[e0(u), 0], [e1(u), L]]) if (Math.abs(q - x) > 0.5) dimH(Math.min(ex(q), ex(x)), Math.max(ex(q), ex(x)), u > 0 ? fy(u) + 3 : fy(u) - 4.5, u > 0 ? fy(u) + 0.5 : fy(u) - 1, Math.abs(q - x));
    P([[ex(0) - 3, fy(0)], [ex(L) + 3, fy(0)]], center);
    for (const h of flangeHoles) hole([ex(h.x), fy(h.y)], h, Math.max(0.6, h.d / 2 * Math.min(sx, sf)), Math.min(sx, sf), h.face === 'top' || p.kind === 'L' ? { w: 0.3 } : hidden);
    const seenF = DS.holes ? flangeHoles : [], us = DS.heights ? uniq(seenF.map((h) => h.y)) : [];
    track.using(holeConns(seenF));
    track.frame('flange', ex, fy, [ex(0), fy(-bf / 2), ex(L), fy(bf / 2)]);
    if (us.length || DS.overall) rowV(draw('v'), { vals: [-bf / 2, ...us, bf / 2], at: fy, line: ex(L) + far(10), from: ex(L) + 1, ord: 'need' });
    // the flange's own stations, not mixed with the web's; the bottom flange gets a row of its own when its holes are elsewhere
    const along = (face) => uniq([0, ...seenF.filter((h) => h.face === face).map((h) => h.x), L]);
    const top = along('top'), bottom = along('bottom');
    const same = top.length === bottom.length && top.every((v, i) => Math.abs(v - bottom[i]) <= 0.5);
    under = fy(-bf / 2);
    for (const [face, vals] of same ? [['both', top]] : [['top', top], ['bottom', bottom]]) {
      if (vals.length < 3) continue;
      const line = under - far(under === fy(-bf / 2) ? 7 : 5), from = under === fy(-bf / 2) ? under - 1 : line + 1.5;
      // on a short sheet the row is down at the title block (to 64 mm), or was before the views moved together: running positions only where a figure has no room
      track.begin('part', 'h', from, 'r' + sigOf(vals));   // the row's name moves with it
      under = rowH(draw('h'), { vals, at: ex, line, from, ord: !SHEET.strip && line - Y1 + Y0 - 80 * k < 70 ? 'need' : 'always', ...endsX });
      if (!same) T(t('shopdwg.row.' + face), ex(0) - 3, line - 4, 1.9, { align: 'right' });
      track.end();
    }
    track.using(own);
  }

  // section
  {
    const W = isPlate ? p.b : p.width, D = isPlate ? p.t : p.depth;
    const ns = pickScale(Math.max(W, D), 55 * k), ss = 1 / ns;
    const CX = SHEET.w - 48 * Math.max(k, 1), CY = SHEET.h - 92 * k;
    T(t('shopdwg.view.section', { scale: ratio(ns) }), CX, CY + Math.max(D * ss, 20) / 2 + 12, 3, { bold: true, align: 'center' });
    if (isPlate) {
      // edge view: width across, thickness up
      P([[CX - W / 2 * ss, CY - D / 2 * ss], [CX + W / 2 * ss, CY - D / 2 * ss], [CX + W / 2 * ss, CY + D / 2 * ss], [CX - W / 2 * ss, CY + D / 2 * ss]], { w: 0.5, closed: true });
      for (const u of uniq(faceHoles.map((h) => h.y))) P([[CX + u * ss, CY - D / 2 * ss - 2], [CX + u * ss, CY + D / 2 * ss + 2]], center);
      dimH(CX - W / 2 * ss, CX + W / 2 * ss, CY - D / 2 * ss - 8, CY - D / 2 * ss - 1, W);
      T('t = ' + fmtLen(D), CX + W / 2 * ss + 3, CY - 1, 2.2);
      if (part.bends) {   // the side of the bent plate, seen along its bend lines, with its outside sizes
        const loop = sideLoop(part.bends, p.t, L), xs = loop.map((q) => q[0]), vs = loop.map((q) => q[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), v0 = Math.min(...vs), v1 = Math.max(...vs);
        const nb = pickScale(Math.max(x1 - x0, v1 - v0), 50 * k), sb = 1 / nb, BY = CY - 30 * k - (v1 - v0) * sb, L0 = CX - (x1 - x0) / 2 * sb;
        T(t('shopdwg.view.bent', { scale: ratio(nb) }), CX, BY + (v1 - v0) * sb + 6, 3, { bold: true, align: 'center' });
        P(loop.map(([x, v]) => [L0 + (x - x0) * sb, BY + (v - v0) * sb]), { w: 0.5, closed: true });
        dimH(L0, L0 + (x1 - x0) * sb, BY - 6, BY - 1, x1 - x0);
        dimV(BY, BY + (v1 - v0) * sb, L0 - 5, L0 - 1, v1 - v0);
      }
    } else {
      for (const loop of p.loops) P(loop.map(([u, v]) => [CX + u * ss, CY + v * ss]), { w: 0.5, closed: true });
      // the web's middle and half its thickness (a tube's hole goes through both walls)
      const wu = p.kind === 'C' ? -p.bf / 2 + p.tw / 2 : p.kind === 'L' ? -p.b / 2 + p.t / 2 : 0;
      const wh = p.kind === 'I' || p.kind === 'C' ? p.tw / 2 : p.kind === 'L' ? p.t / 2 : W / 2;
      for (const y of uniq(faceHoles.map((h) => h.y))) {
        const at = faceHoles.filter((h) => Math.abs(h.y - y) < 0.5), one = at.every((h) => h.wall === at[0].wall) ? wallOf(p, at[0]) : null, u0 = one ? one.u : wu, half = one ? one.t / 2 : wh;   // through one wall of a tube, or through it all
        P([[CX + (u0 - half) * ss - 3, CY + y * ss], [CX + (u0 + half) * ss + 3, CY + y * ss]], center);
      }
      for (const h of flangeHoles) { const v = h.face === 'top' ? D / 2 : -D / 2; P([[CX + h.y * ss, CY + v * ss + (h.face === 'top' ? 2 : -2)], [CX + h.y * ss, CY + (v - Math.sign(v) * wall) * ss + (h.face === 'top' ? -2 : 2)]], center); }
      dimH(CX - W / 2 * ss, CX + W / 2 * ss, CY - D / 2 * ss - 8, CY - D / 2 * ss - 1, W);
      dimV(CY - D / 2 * ss, CY + D / 2 * ss, CX - W / 2 * ss - 6, CX - W / 2 * ss - 1, D);
      if (p.kind === 'L' || p.kind === 'RHS' || p.kind === 'CHS') T('t = ' + (ftin() ? sizeText(p.t) : Number(p.t.toFixed(1))), CX + W / 2 * ss + 3, CY - 1, 2.2);
    }
  }

  // hole schedule
  const deck = lowOf(items.slice(1)), closer = lay.tight && sads.length && !plans.length, listed = isPlate && prepBlockHeight(part) > 0;   // closer: a tube's template from right under the views down to the title block's top, the notes under it
  const groups = new Map();
  for (const h of part.holes) { const k = (isPlate ? 'plate' : h.face === 'web' ? 'web' + (h.wall || '') : h.face) + '|' + holeSize(h); groups.set(k, (groups.get(k) || 0) + 1); }
  let ly = closer ? CORNER_TOP - 4 : Math.min(72, lay.tight && !listed ? deck - 5 : Y0 - 103 * k, under - 5);
  T(t('shopdwg.holes'), 30, ly, 2.8, { bold: true });
  // a line of them, broken where it would run into the title block
  const note = (s, step, h = 2.5, o = {}) => { ly -= step; besideCorner(s, h, ly, SHEET, o.bold).forEach((line, i) => { if (i) { ly -= h + 0.8; lay.broken = true; } T(line, 30, ly, h, o); }); };
  if (!groups.size) { ly -= 4.5; T(t('shopdwg.holes.none'), 30, ly, 2.5); }
  for (const [k, n] of groups) { ly -= 4.5; const [where, d] = k.split('|'); const at = p.kind === 'L' ? HOLES_IN_LEG[where] : HOLES_IN_TUBE[where] || HOLES_IN[where]; T(at ? t(at, { n, d: sizeText(d) }) : n + ' x Ø' + sizeText(d) + ' ' + where, 30, ly, 2.5); }
  for (const line of coneLines(part)) { ly -= 4.2; T(line, 30, ly, 2.3); }   // FX.1154: cone holes counted
  for (const q of offNotes(part.holes.length > 0)) note(t(q), 4.2, 2.3);   // what the set's dimension style leaves out
  if (info.weld) note(t('shopdwg.weld', { weld: info.weld }), 6);
  for (const line of info.weldLines || []) note(line, 4.5);
  if (listed) prepBlock({ part, mark: info.mark, T, P, x: 110, y: Math.min(lay.tight ? deck - 4 : Math.min(72, Y0 - 103 * k) + 30, 68 + prepBlockHeight(part)), minY: lay.tight ? 68 : 14 });   // FX.1153 + FX.1154
  for (const row of endBevelRows(part)) note(row, 4.5);   // the flanges a groove weld has beveled
  for (const line of endCutNotes(part)) note(line, 4.5);
  const pitch = Math.max(3, Math.min(4.5, (ly - 12) / (bendList.length || 1)));   // many bends on a small sheet: closer lines
  for (const line of bendNotes(bendList)) note(line, pitch, 2.5, { bold: true });

  // a saddle cut (saddle.js): what it sits on, and its template, the cut unrolled round the outside of the tube with its ordinates
  sads.forEach((end, i) => {
    const c = part.endCuts[end].saddle.cut, rows = unroll(part, end, 72), far = Math.max(...rows.map((r) => r.back));
    note(t('shopdwg.saddle.note', { end: t('shopdwg.end.' + end), d: sadSize(c.d), angle: String(Math.round(c.angle * 10) / 10), offset: fmtLen(Math.abs(c.offset)), gap: fmtLen(c.gap), back: fmtLen(far) }), 4.5);
    // side by side under the elevation, each as large as a standard scale lets it be
    const top = closer ? deck - 1 : Y0 - 32 * k, band = closer ? top - CORNER_TOP : 68 * k, hc = band - 21, W = (SHEET.w - 60) / sads.length - 12, C = Math.PI * p.depth;
    const n = Math.max(pickScale(C, W), pickScale(far, Math.max(6, hc))), sc = 1 / n, x0 = 30 + i * (W + 12), yb = top - 5 - hc, X = (a) => x0 + a * sc, Y = (b) => yb + b * sc;
    T(t('shopdwg.saddle.title', { end: t('shopdwg.end.' + end), scale: ratio(n) }) + (n === 1 ? ' ' + t('shopdwg.saddle.wrap') : ''), x0, top - 2.6, 2.6, { bold: true });
    if (flangeHoles.length) return;   // the flange's own view is there: the ordinates in the table say it all
    P([[X(0), yb], [X(C), yb]], { w: 0.35 });
    P(rows.map((r) => [X(r.arc), Y(r.back)]), { w: 0.5 });
    for (let d = 0; d <= 360; d += 30) { const r = rows[d / 5]; P([[X(r.arc), yb], [X(r.arc), Y(r.back)]], thin); if (d % 90 === 0) T(d + '°', X(r.arc), yb - 3, 2, { align: 'center' }); }
    T(t('shopdwg.saddle.end'), X(C) + 2, yb - 0.8, 2);
    const cell = (r) => r.deg + '°: ' + fmtLen(r.back), tab = rows.filter((r) => r.deg % 15 === 0 && r.deg < 360);
    for (let q = 0; q < 3; q++) T(tab.slice(q * 8, q * 8 + 8).map(cell).join('    '), x0, yb - 7.5 - q * 3.6, 2.1);
  });
  // how to read the template, in lines short enough to stay clear of the title block
  if (sads.length) for (const line of t(ftin() ? 'shopdwg.saddle.how-ftin' : 'shopdwg.saddle.how').match(/.{1,120}(\s+|$)/g) || []) note(line.trim(), 4.2);

  if (part.rolled) for (const line of rollNotes(part.rolled, SHEET.w - 190 - 34)) { ly -= 4.2; T(line, 30, ly, 2.5, { bold: true }); }
  lay.end = items.length;

  // hashed before the title block, so the date, the sheet count and the revision never count as a change (issues.js)
  const hash = contentHash(items);
  titleBlock(part, info, { SHEET, P, T, I, thin });
  return { w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items, dims, hash, groups: track.groups, frames: track.frames, scale: { length: nx, depth: ny } };
}

/** What the shop needs to roll a part (curve.js rollData): the radius and the axis, which side of the elevation is the outside of the bend, then the chord and rise it is checked by. Lines no wider than `room`, clear of the title block. */
function rollNotes(r, room) {
  const notes = [t('shopdwg.roll', { r: lenText(r.R), axis: t('shopdwg.roll.' + r.axis) }), t('shopdwg.roll.' + r.axis + (r.side < 0 ? '.minus' : '.plus')), t('shopdwg.roll.check', { chord: lenText(r.chord), rise: lenText(r.rise), dev: lenText(r.dev) })];
  return notes.flatMap((s) => s.split(' ').reduce((lines, word) => {
    const last = lines[lines.length - 1], longer = last === undefined ? word : last + ' ' + word;
    if (last !== undefined && textWidth(longer, 2.5, true) > room) lines.push(word); else lines[Math.max(0, lines.length - 1)] = longer;
    return lines;
  }, []));
}

/** A bent plate's bends (bend.js layout): where, which way and how far, and the inside radius; seen as drawn, from the face shown. */
function bendNotes(list) {
  return list.map((q, i) => t('shopdwg.bend', { n: i + 1, at: fmtLen(q.at), way: t(q.angle > 0 ? 'shopdwg.bend.up' : 'shopdwg.bend.down'), angle: tenth(Math.abs(q.angle)), r: tenthText(q.r) }));
}

/** The assemblies the pieces of a part go to (row: marks.parts'): the mark when they all go to one, else [[mark, how many of the pieces]]. */
export function asmsOf(marks, row) {
  const n = new Map();
  for (const id of row.ids) { const m = marks.asmMark.get(marks.asmOf.get(id)) || ''; if (m) n.set(m, (n.get(m) || 0) + 1); }
  return n.size > 1 ? [...n].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })) : [...n.keys()][0] || '';
}
/** Those in words, "B1 ×6, B2 ×2": as many as fit in the title block's cell (mm, at its text height), and how many more there are. */
export function asmText(asm, room = 86, h = 3) {
  if (!Array.isArray(asm)) return asm || '';
  const say = (k) => asm.slice(0, k).map(([m, n]) => m + ' ×' + n).join(', ') + (k < asm.length ? ' ' + t('sheet.field.more', { n: asm.length - k }) : '');
  let k = asm.length;
  while (k > 1 && textWidth(say(k), h, true) > room) k--;
  return say(k);
}

const imagesOf = (items) => (picture, x, y, w, h) => items.push(logoItem(picture, x, y, w, h));   // the office's logo, from its lower left corner

/** The title block, sheet heading and sheet number of a part's drawing. */
function titleBlock(part, info, { SHEET, P, T, I, thin }) {
  const L = part.length, office = officeWords(info.office);
  const rows = [
    [t('shopdwg.tb.part-mark'), info.rev ? t('dwg.rev.number', { number: info.mark || '', rev: info.rev }) : info.mark || '', t('shopdwg.tb.assembly'), asmText(info.asmMark)],
    [t('shopdwg.tb.profile'), plateText(part.profileName), t('shopdwg.tb.material'), part.material],
    [t('shopdwg.tb.length'), fmtLen(L) + ' mm', t('shopdwg.tb.quantity'), String(info.count || 1)],
    [t('shopdwg.tb.weight-each'), weightText(part.weight) + ' ' + weightUnit(), t('shopdwg.tb.total'), weightText(part.weight * (info.count || 1)) + ' ' + weightUnit()],
    [t('shopdwg.tb.model'), info.model || '', t('shopdwg.tb.date'), info.date || ''],
  ];
  let foot = 12.5;   // how high the words at the block's foot stand
  const no = (info.sheet ? t('shopdwg.sheet-of', { n: info.sheet, of: info.sheets }) + '   ' : '') + paperName(SHEET.key);
  if (office.layout) {
    const [[, mark,, assembly], [, profile,, material], [, length,, quantity], [, each,, total], [, model,, date]] = rows;
    ownBlock({ P, T, I }, SHEET, 'shop', office, { title: t('shopdwg.title', { mark: info.mark || '' }), mark, assembly, profile, material, length, quantity, each, total, model, date, sheet: no, fields: office.job, drawn: office.drawnBy });
  } else if (SHEET.strip) {   // down the right side (sideblock.js): the mark at its foot, the model at its head
    const cells = [...rows.slice(0, 4).flatMap(([a, b, c, d]) => [[a, b], [c, d]]).slice(1), rows[4].slice(2), [t('sheet.tb.sheet'), no]];
    sideBlock({ P, T, I }, SHEET, { office, title: t('shopdwg.title', { mark: info.mark || '' }), project: [...(info.model ? [info.model] : []), ...office.job], sign: '', rows: cells, number: rows[0].slice(0, 2) });
  } else foot = cornerBlock(rows, office, { SHEET, P, T, I, thin });
  T(t('shopdwg.title', { mark: info.mark || '' }), 30, SHEET.h - 22, 5, { bold: true });
  T(t(info.count > 1 ? 'shopdwg.sub.off' : 'shopdwg.sub', { role: part.role, profile: plateText(part.profileName), length: fmtLen(L), count: info.count }), 30, SHEET.h - 29, 3);
  if (!SHEET.strip && !office.layout) T(no, SHEET.w - 12, foot, 1.9, { align: 'right' });
}

/** The rows in a box in the lower right corner, and under them the model's own fields. Returns how high the words at its foot stand. */
function cornerBlock(rows, office, { SHEET, P, T, I, thin }) {
  const tb = [SHEET.w - 190, 10, SHEET.w - 10, 64];
  // the office's logo, name and address: at the right end of the rows under the assembly list, which keeps its whole width
  const box = hasOffice(office) ? tb[2] - OFFICE_BOX : tb[2];
  const last = tb[3] - 9 - (rows.length - 1) * 9;   // the row of the model and the date
  const job = office.job.length ? jobLines(office.job, tb[2] - tb[0] - 4, [1.8, 1.5], 1.5) : [], foot = job.length > 1 ? 11.2 : 12.5;
  P([[tb[0], tb[1]], [tb[2], tb[1]], [tb[2], tb[3]], [tb[0], tb[3]]], { w: 0.5, closed: true });
  rows.forEach((r, i) => {
    const y = tb[3] - 9 - i * 9;
    P([[tb[0], y - 2.2], [i && i < rows.length - 1 ? box : tb[2], y - 2.2]], thin);
    // beside the office's box a long value (a model's name) is written smaller, never into the box
    const [name, nh] = box < tb[2] ? fitText(r[1], 3, 86, i === 0) : [r[1], 3], [value, vh] = box < tb[2] ? fitText(r[3], 3, (i ? box : tb[2]) - tb[0] - 93, i === 0) : [r[3], 3];
    T(r[0], tb[0] + 2, y + 2.6, 1.9); T(name, tb[0] + 2, y - 0.6, nh, { bold: i === 0 });
    T(r[2], tb[0] + 92, y + 2.6, 1.9); T(value, tb[0] + 92, y - 0.6, vh, { bold: i === 0 });
  });
  P([[tb[0] + 90, job.length ? last - 2.2 : tb[1]], [tb[0] + 90, tb[3]]], thin);
  // who drew it: at the foot of the office's box, level with the date; with no box, beside the date
  const at = box < tb[2] ? box : tb[0] + 111, drawnTop = last + 6.8;
  if (box < tb[2]) officeBox({ P, T, I }, [box, office.drawnBy ? drawnTop : last - 2.2, tb[2], tb[3] - 11.2], office);
  if (office.drawnBy) {
    const [value, h] = fitText(office.drawnBy, 3, tb[2] - at - 3);
    P([[at, last - 2.2], [at, drawnTop]], thin);
    if (box < tb[2]) P([[box, drawnTop], [tb[2], drawnTop]], thin);
    T(t('sheet.side.drawn'), at + 2, last + 2.6, 1.9); T(value, at + 2, last - 0.6, h);
  }
  job.forEach(([s, h], i) => T(s, tb[0] + 2, job.length > 1 ? last - 3.7 - 2.1 * i : last - 4.4, h));
  T(t(ftin() ? 'shopdwg.tb.footer.ft' : 'shopdwg.tb.footer'), tb[0] + 2, foot, 1.9);
  return foot;
}

/** The sheet of a plate with an outline (FX.852). Coordinates are from the lower left corner of its box, as in its NC and DXF. */
function shapedDrawing(part, info, g) {
  const { SHEET, k, items, dims, track, P, T, C, dimH, dimV, uniq, X0, n, thin, center } = g;
  const o = part.outline, L = part.length, w = part.profile.b, tk = part.profile.t, s = 1 / n;
  const top = SHEET.h - 52, Y0 = top - Math.max(w * s, 20) - 4;       // the face hangs under its heading
  const ex = (x) => X0 + x * s, ey = (y) => Y0 + (y + w / 2) * s;
  track.frame('part', ex, ey, [ex(0), ey(-w / 2), ex(L), ey(w / 2)]);   // for dimensions added on the sheet (dim-adjust.js)
  T(t('shopdwg.view.plate') + ' ' + ratio(n), X0, top + 6, 3, { bold: true });
  const loops = [o.pts, ...(o.inner || [])];
  for (const l of loops) P(tessellate(l, 3).map(([x, y]) => [ex(x), ey(y)]), { w: 0.5, closed: true });
  // corner numbers, just outside each corner (the same numbers as in the point table and in the app)
  let no = 0;
  const rows = [];
  loops.forEach((l, li) => l.forEach((p, i) => {
    no++;
    const prev = l[(i + l.length - 1) % l.length], next = l[(i + 1) % l.length];
    const a = [p[0] - prev[0], p[1] - prev[1]], b = [p[0] - next[0], p[1] - next[1]];
    const al = Math.hypot(...a) || 1, bl = Math.hypot(...b) || 1;
    let d = [a[0] / al + b[0] / bl, a[1] / al + b[1] / bl];
    const dl = Math.hypot(...d);
    d = dl > 1e-6 ? [d[0] / dl, d[1] / dl] : [0, 1];
    const convex = (p[0] - prev[0]) * (next[1] - p[1]) - (p[1] - prev[1]) * (next[0] - p[0]) > 0;
    const sg = (convex ? 1 : -1) * (li ? -1 : 1);
    if (no <= 60) T(String(no), ex(p[0]) + sg * d[0] * 3, ey(p[1]) + sg * d[1] * 3 - 0.8, 2, { align: 'center', bold: true });
    const r = radiusOf(p, next, p[2] || 0);
    rows.push([String(no), fmt1(p[0]), fmt1(p[1] + w / 2), r ? fmt1(r) : '']);
  }));
  for (const h of part.holes) {
    const r = Math.max(0.6, h.d / 2 * s);
    const [x, y] = g.hole([ex(h.x), ey(h.y)], h, r, s);
    P([[ex(h.x) - x - 1, ey(h.y)], [ex(h.x) + x + 1, ey(h.y)]], center);
    P([[ex(h.x), ey(h.y) - y - 1], [ex(h.x), ey(h.y) + y + 1]], center);
  }
  coneMarks({ part, mark: info.mark, ex, ey, rs: s, C, T });   // FX.1154
  edgeMarks({ part, mark: info.mark, ex, ey, T, P });   // FX.1153
  // positions along: every corner and hole, chained, then the overall length; up the right side the same for the heights
  const pts = loops.flat();
  // positions closer than their figures are left to the point and hole lists; too many: the overall only
  const spaced = (vals) => { const out = [vals[0]], end = vals[vals.length - 1]; for (const v of vals.slice(1, -1)) if ((v - out[out.length - 1]) * s >= 4 && (end - v) * s >= 4) out.push(v); out.push(end); return out; };
  const thinOut = (all, room) => { const vals = spaced(all); return vals.length > 2 && vals.length <= room ? vals : [vals[0], vals[vals.length - 1]]; };
  // the set's dimension style: which groups; any style but 'auto' draws them as the other drawings' rows
  const DS = dimStyle(), corners = DS.edges ? pts : [], holesAt = DS.holes ? part.holes : [], rowsOf = DS.style !== 'auto';
  const xs = thinOut(uniq([0, L, ...corners.map((p) => p[0]), ...holesAt.map((h) => h.x)]), 24);
  const ys = DS.heights ? thinOut(uniq([-w / 2, w / 2, ...corners.map((p) => p[1]), ...holesAt.map((h) => h.y)]), 16) : [-w / 2, w / 2];
  let yChain = ey(-w / 2) - far(9), xEnd = ex(L) + far(ys.length > 2 ? 19 : 10);
  const rec = (dir) => ({ P, T, rec: (value, extra) => dims.push({ dir, value, label: String(value), ...extra }), begin: (d, from, sig) => track.begin('part', d, from, sig), end: track.end });
  // along, then its overall; up the side, then its overall (in this order: the sheet's content hash is made from it)
  if (xs.length > 2 && rowsOf) yChain = rowH(rec('h'), { vals: xs, at: ex, line: ey(-w / 2) - far(8), from: ey(-w / 2) - 1, ord: 'always', lo: ex(0) - 8, hi: ex(L) + 8 }) + far(8) - 0.5;
  else if (xs.length > 2) for (let i = 1; i < xs.length; i++) dimH(ex(xs[i - 1]), ex(xs[i]), yChain, ey(-w / 2) - 1, xs[i] - xs[i - 1]);
  if (DS.overall) dimH(ex(0), ex(L), yChain - far(8), ey(-w / 2) - 1, L);
  if (ys.length > 2 && rowsOf) xEnd = rowV(rec('v'), { vals: ys, at: ey, line: ex(L) + far(10), from: ex(L) + 1, ord: 'need' }) + far(5);
  else if (ys.length > 2) for (let i = 1; i < ys.length; i++) dimV(ey(ys[i - 1]), ey(ys[i]), ex(L) + far(10), ex(L) + 1, ys[i] - ys[i - 1]);
  if (DS.overall) dimV(ey(-w / 2), ey(w / 2), xEnd, ex(L) + 1, w);
  // the height of the left end too when it differs from the width (a tapered web: its two depths)
  const left = uniq(pts.filter((p) => p[0] < 0.5).map((p) => p[1]));
  if (DS.overall && left.length >= 2 && Math.abs(left[left.length - 1] - left[0] - w) > 0.5) dimV(ey(left[0]), ey(left[left.length - 1]), X0 - 8, ex(0) - 1, left[left.length - 1] - left[0]);

  // point table, in columns under the face
  let ly = yChain - 20;
  T(t('shopdwg.points'), 30, ly, 2.8, { bold: true });
  ly -= 5;
  const head = [t('shopdwg.points.no'), 'X', 'Y', t('shopdwg.points.r')], colW = [10, 18, 18, 16], block = colW.reduce((a, c) => a + c, 0) + 6;
  const perCol = Math.max(3, Math.floor((ly - 24) / 3.8) - 1), cols = Math.max(1, Math.min(Math.floor((SHEET.w - 225) / block), Math.ceil(rows.length / perCol)));
  for (let c = 0; c < cols; c++) {
    let x = 30 + c * block, y = ly;
    head.forEach((h, i) => { T(h, x + colW.slice(0, i).reduce((a, q) => a + q, 0), y, 2.2, { bold: true }); });
    P([[x, y - 1.2], [x + block - 6, y - 1.2]], thin);
    for (const r of rows.slice(c * perCol, (c + 1) * perCol)) { y -= 3.8; r.forEach((v, i) => T(v, x + colW.slice(0, i).reduce((a, q) => a + q, 0), y, 2.2)); }
  }
  if (rows.length > cols * perCol) T(t('shopdwg.points.more', { n: rows.length - cols * perCol }), 30, 18, 2.2);

  // section (the thickness), holes, notes
  const CX = SHEET.w - 48 * Math.max(k, 1), CY = SHEET.h - 62;
  const ns = pickScale(Math.max(w, tk), 40 * k), ss = 1 / ns;
  T(t('shopdwg.view.section', { scale: ratio(ns) }), CX, CY + Math.max(tk * ss, 8) / 2 + 8, 3, { bold: true, align: 'center' });
  P([[CX - w / 2 * ss, CY - tk / 2 * ss], [CX + w / 2 * ss, CY - tk / 2 * ss], [CX + w / 2 * ss, CY + tk / 2 * ss], [CX - w / 2 * ss, CY + tk / 2 * ss]], { w: 0.5, closed: true });
  dimH(CX - w / 2 * ss, CX + w / 2 * ss, CY - tk / 2 * ss - 8, CY - tk / 2 * ss - 1, w);
  T('t = ' + fmt1(tk), CX, CY - tk / 2 * ss - 15, 2.4, { align: 'center' });

  // closer together (clearDrawing): the notes go on beside where they would stand on the title block, from the top again, and the list of beveled
  // edges and countersinks goes under the section, above them
  const { lay } = info, closer = lay.tight > 0, listed = prepBlockHeight(part) > 0, ends = [];
  if (listed) prepBlock({ part, mark: info.mark, T: (str, x, y, h) => ends.push(x + textWidth(str, h)), P: () => {}, x: 0, y: 0, minY: -1000 });   // how wide the list is
  const listAt = [SHEET.w - 13 - Math.max(0, ...ends), CY - tk / 2 * ss - 21];
  lay.more = !closer && (!listed || listAt[0] > xEnd + 3);   // clear of the face's own dimensions
  let ny = closer && listed ? Math.min(yChain - 20, listAt[1] - 3 - Math.min(30, prepBlockHeight(part))) : yChain - 20, nx = Math.max(30 + cols * block + 8, SHEET.w - 185), wide = 0;
  const nyTop = ny;
  /** A line of the notes, `step` under the last one. */
  const note = (str, step, h = 2.5, o = {}) => {
    ny -= step;
    if (closer && ny < CORNER_TOP + 0.5 && nx + wide + 46 < SHEET.w) { nx += wide + 6; ny = nyTop; wide = 0; }
    (closer ? wrapText(str, h, SHEET.w - 12 - nx, o.bold) : [str]).forEach((line, i) => { if (i) ny -= h + 0.8; T(line, nx, ny, h, o); wide = Math.max(wide, textWidth(line, h, o.bold)); });
  };
  note(t('shopdwg.holes'), 0, 2.8, { bold: true });
  const groups = new Map();
  for (const h of part.holes) groups.set(holeSize(h), (groups.get(holeSize(h)) || 0) + 1);
  if (!groups.size) note(t('shopdwg.holes.none'), 4.5);
  for (const [d, count] of groups) note(t('shopdwg.holes.plate', { n: count, d: sizeText(d) }), 4.5);
  for (const h of part.holes.slice(0, 8)) note(t('shopdwg.hole.at', { d: holeSize(h, fmt1), x: fmt1(h.x), y: fmt1(h.y + w / 2) }), 3.8, 2.2);
  if (info.weld) note(t('shopdwg.weld', { weld: info.weld }), 6);
  for (const line of info.weldLines || []) note(line, 4.5);
  note(t('shopdwg.area', { area: (outlineArea(o) / 1e6).toFixed(4), cut: lenText(outlinePerimeter(o)) }), 6, 2.4);
  note(t('shopdwg.origin'), 4.5, 2.2);
  for (const line of coneLines(part)) note(line, 4.2, 2.2);   // FX.1154
  for (const q of offNotes(part.holes.length > 0)) note(t(q), 4.2, 2.2);
  prepBlock({ part, mark: info.mark, T, P, ...(closer ? { x: listAt[0], y: listAt[1], minY: nyTop + 7 } : { x: nx, y: ny - 6, minY: 68 }) });   // FX.1153 + FX.1154
  lay.end = items.length;

  const hash = contentHash(items);
  titleBlock(part, info, g);
  return { w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items, dims, hash, groups: track.groups, frames: track.frames, scale: { length: n, depth: n } };
}
const fmt1 = tenthText;

/** How much of a template is kept beyond its shortest point: a band to wrap round the tube, with a straight edge to set it square by. */
const TPL_BAND = 25;
/**
 * The full-size templates of a round tube's saddle cuts (saddle.js, GH.31): for each cut end, the cut unrolled round the outside of the
 * tube at 1:1, on as many sheets as its circumference needs, with a line to join them on. Each sheet has the degrees along the tube's
 * end, a 100 mm line to check the print by, and the part's title block. [] when the part has none, or one is too deep for the sheet.
 */
export function saddleSheets(part, info = {}) {
  const p = part.profile, out = [];
  if (p.kind !== 'CHS' || !part.endCuts) return out;
  const SHEET = withStrip(paperOf(info.paper), info.block), x0 = 30, W = SHEET.w - 60, yb = 84, room = SHEET.h - 64 - yb, C = Math.PI * p.depth;
  for (const end of ['start', 'end']) {
    const S = part.endCuts[end]?.saddle;
    if (!S) continue;
    const rows = unroll(part, end, 360), far = Math.max(...rows.map((r) => r.back)), tall = far + TPL_BAND;
    if (tall > room) continue;   // deeper than the sheet: the part drawing's ordinates are the way
    const pages = Math.max(1, Math.ceil((C - 0.01) / W));
    for (let k = 0; k < pages; k++) {
      const items = [], a0 = k * W, a1 = Math.min(C, a0 + W), X = (a) => x0 + a - a0;
      const P = (pts, o = {}) => items.push({ k: 'path', pts, w: o.w ?? 0.35, dash: o.dash || null, closed: !!o.closed, fill: !!o.fill });
      const T = (str, x, y, h = 2.5, o = {}) => items.push({ k: 'text', s: unitText(String(str)), x, y, h, align: o.align || 'left', rot: o.rot || 0, bold: !!o.bold });
      const thin = { w: 0.18 }, join = { w: 0.25, dash: [4, 1, 0.6, 1] };
      P([[10, 10], [SHEET.w - 10, 10], [SHEET.w - 10, SHEET.h - 10], [10, SHEET.h - 10]], { w: 0.5, closed: true });
      // the band: the tube's end below, a straight edge above, the cut between them
      const at = (a) => { const f = a / C * 360, i = Math.min(359, Math.floor(f)), q = f - i; return rows[i].back * (1 - q) + rows[i + 1].back * q; };
      const cut = [[X(a0), yb + at(a0)]];
      for (const r of rows) if (r.arc > a0 && r.arc < a1) cut.push([X(r.arc), yb + r.back]);
      cut.push([X(a1), yb + at(a1)]);
      P(cut, { w: 0.6 });
      P([[X(a0), yb], [X(a1), yb]], thin); P([[X(a0), yb + tall], [X(a1), yb + tall]], { w: 0.35 });
      for (const [a, first] of [[a0, true], [a1, false]]) {
        const seam = (first && k === 0) || (!first && k === pages - 1);
        P([[X(a), yb - 6], [X(a), yb + tall + 6]], seam ? { w: 0.35 } : join);
        T(seam ? t('shopdwg.tpl.seam') : t('shopdwg.tpl.join', { n: first ? k : k + 1 }), X(a) + (first ? 1.5 : -1.5), yb + tall + 2.5, 2.2, { align: first ? 'left' : 'right' });
      }
      for (let d = 0; d <= 360; d += 15) { const a = C * d / 360; if (a < a0 - 1e-6 || a > a1 + 1e-6) continue; P([[X(a), yb - (d % 90 ? 2 : 4)], [X(a), yb + at(a)]], thin); if (X(a) > x0 + 3 && X(a) < x0 + W - 3) T(d + '\u00b0', X(a), yb - 7.5, d % 90 ? 2 : 2.6, { align: 'center', bold: d % 90 === 0 }); }
      T(t('shopdwg.saddle.end'), X(a0) + 2, yb + 1.2, 2); T(t('shopdwg.tpl.keep'), X(a0) + 2, yb + tall - 3.5, 2);
      // what it is, and a line to check the print's size by
      const c = S.cut, hy = SHEET.h - 37;   // under the part's own title, which the title block writes
      T(t('shopdwg.tpl.title', { mark: info.mark || '', end: t('shopdwg.end.' + end) }) + (pages > 1 ? '   ' + t('shopdwg.sheet-of', { n: k + 1, of: pages }) : ''), 30, hy, 4, { bold: true });
      T(t('shopdwg.saddle.note', { end: t('shopdwg.end.' + end), d: sadSize(c.d), angle: String(Math.round(c.angle * 10) / 10), offset: fmtLen(Math.abs(c.offset)), gap: fmtLen(c.gap), back: fmtLen(far) }), 30, hy - 6, 2.6);
      T(t('shopdwg.tpl.how', { d: sadSize(p.depth), around: sadSize(C) }), 30, hy - 11, 2.5);
      P([[30, 70], [130, 70]], { w: 0.5 }); for (const x of [30, 130]) P([[x, 68], [x, 72]], { w: 0.5 });
      T(t('shopdwg.tpl.check'), 30, 64, 2.3);
      const tb0 = items.length, name = (info.mark || '') + ' T' + (out.length + 1);
      titleBlock(part, { ...info, mark: name, sheet: null }, { SHEET, P, T, I: imagesOf(items), thin });
      out.push({ w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items, dims: [], scale: { length: 1, depth: 1 }, hash: contentHash(items.slice(0, tb0)), template: { end, page: k + 1, pages, from: a0, to: a1 }, name });
    }
  }
  return out;
}

/**
 * Pieces with one mark can be welded differently, each in its own assembly: [] when the weld line (`say`) is the same for all of them; else a
 * plate's sheet has one for each assembly mark, up to four, and a member's says that they differ; so does a plate's welded in two ways under one mark.
 */
function weldLines(row, part, byId, marks, say) {
  const ways = new Map();
  for (const id of row.ids) { const w = say(byId.get(id)); if (w) (ways.get(w) || ways.set(w, []).get(w)).push(id); }
  if (ways.size < 2) return [];
  const at = [...ways].map(([weld, ids]) => ({ weld, asm: asmsOf(marks, { ids }), in: new Set(ids.map((id) => marks.asmMark.get(marks.asmOf.get(id)))) }));
  if (part.type !== 'plate' || at.length > 4 || new Set(at.flatMap((q) => [...q.in])).size < at.reduce((n, q) => n + q.in.size, 0)) return [t('shopdwg.weld.differ')];
  return at.map((q) => t('shopdwg.weld.in', { asm: asmText(q.asm, 40, 2.5), weld: q.weld }));
}

/**
 * Every part mark's shop drawing, in the marks' order: what would otherwise be made one selection at a time.
 * A sheet's id is 'shop:<mark>' and its drawing number the mark; hash (issues.js contentHash) and rev as on the drawing set's
 * sheets, so a part drawing is issued and shows as changed the same way (info.issues = state.issues). partMarks: the marks an
 * issue keeps (kept-marks.js).
 * info: model, date, paper, block, office (the office's fields, office.js), weld(part) → the weld line for that part or '',
 * edits (state.dimEdits), notes (state.sheetNotes).
 */
export function shopSet(built, marks, info = {}) {
  const byId = new Map(built.parts.map((p) => [p.id, p]));
  const rows = marks.parts.filter((r) => byId.has(r.ids[0]));
  const refused = rows.filter((r) => shopRefusal(byId.get(r.ids[0]))).map((r) => r.mark);
  const good = rows.filter((r) => !refused.includes(r.mark));
  const sheets = good.map((r, i) => {
    const part = byId.get(r.ids[0]), like = (marks.phased ? r.phase + ':' : '') + printOf(marks.forms.get('part:' + r.mark));   // like: what its notes go by (sheet-notes.js)
    const lines = info.weld ? weldLines(r, part, byId, marks, info.weld) : [];
    const id = 'shop:' + r.mark, log = sheetLog(info.issues, id), rev = log.length ? log[log.length - 1].rev : '';
    const sheet = shopDrawing(part, { dims: info.dims || null, edits: (info.edits || []).filter((e) => e.sheet === id), notes: sheetNotes(info.notes, { id, of: r.ids, like }), rev, mark: r.mark, asmMark: asmsOf(marks, r), count: r.count, model: info.model, date: info.date, paper: info.paper, block: info.block, office: info.office, weld: info.weld && !lines.length ? info.weld(part) : '', weldLines: lines, sheet: i + 1, sheets: good.length });
    const own = { ...sheet, of: r.ids, like, id, number: r.mark, title: t('shopdwg.title', { mark: r.mark }), rev, partMarks: [r.mark], mark: r.mark, partId: part.id, ids: r.ids, count: r.count, profileName: part.profileName, length: cutLength(part) };
    // a round tube's saddle cuts: their full-size templates follow its drawing
    const tpls = saddleSheets(part, { mark: r.mark, asmMark: asmsOf(marks, r), count: r.count, model: info.model, date: info.date, paper: info.paper, block: info.block, office: info.office, rev })
      .map((q, n) => ({ ...q, id: id + ':t' + (n + 1), number: q.name, title: t('shopdwg.tpl.title', { mark: r.mark, end: t('shopdwg.end.' + q.template.end) }), rev, partMarks: [r.mark], mark: r.mark, partId: part.id, ids: r.ids, count: r.count, profileName: part.profileName, length: own.length }));
    return [own, ...tpls];
  }).flat();
  return { sheets, refused, orphanNotes: orphanNotes(info.notes, sheets.filter((s) => s.of), ['shop']) };
}
