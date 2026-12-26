/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shop.js — a single-part shop drawing as a display list (a sheet, A3 unless info.paper names another of
 * paper.js; mm, y up) for pdf.js and the in-page preview. No DOM.
 *
 *   info.block 'side' puts the title block down the right side (sideblock.js).
 *   info.office: the office's name, address lines and drawn by for the title block, as office.js keeps them.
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
import { t } from './i18n.js';
import { rowH, rowV } from './dimrows.js';
import { sideBlock, withStrip, fitText } from './sideblock.js';
import { officeWords, officeBox, OFFICE_BOX } from './office.js';   // the office's name, address lines and drawn by
import { endX } from './geom.js';
import { filletLoop, pushNotch } from './cope.js';
import { dimRec } from './dwgout.js';
import { tessellate, radiusOf, outlineArea, outlinePerimeter } from './plate.js';
import { sideLoop } from './bend.js';   // a bent plate is drawn flat, with its bend lines and its side
import { edgeMarks, coneMarks, coneLines, prepBlock, prepBlockHeight, endBevelRows } from './prep-draw.js';   // FX.1153/FX.1154

const SCALES = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
const pickScale = (size, room) => SCALES.find((n) => size / n <= room) || SCALES[SCALES.length - 1];
const fmtLen = (v) => String(Math.round(v));
const tenth = (v) => String(Math.round(v * 10) / 10);
const ratio = (n) => '1:' + String(n);
const HOLES_IN = { plate: 'shopdwg.holes.plate', web: 'shopdwg.holes.web', top: 'shopdwg.holes.top', bottom: 'shopdwg.holes.bottom' };
const HOLES_IN_LEG = { web: 'shopdwg.holes.leg-up', bottom: 'shopdwg.holes.leg-flat' };   // an angle: the leg the elevation shows, and the other one

export function shopRefusal(part) {
  if (!part) return t('shopdwg.err.select');
  if (['I', 'C', 'L', 'RHS', 'CHS', 'PL'].includes(part.profile.kind)) return null;
  return t('shopdwg.err.kind', { profile: part.profileName });
}

export function shopDrawing(part0, info = {}) {
  const part = straight(part0);
  const refused = shopRefusal(part);
  if (refused) return { refused };
  const SHEET = withStrip(paperOf(info.paper), info.block), k = SHEET.k;
  const items = [], dims = [];
  let nDim = 0;   // each dimension's pieces carry its number, its line what it measures (dwgout.js)
  const P = (pts, o = {}) => items.push({ k: 'path', pts, w: o.w ?? 0.35, dash: o.dash || null, closed: !!o.closed, fill: !!o.fill, ...(o.dim ? { dim: o.dim } : {}), ...(o.dimRec ? { dimRec: o.dimRec } : {}) });
  const T = (s, x, y, h = 2.5, o = {}) => items.push({ k: 'text', s: String(s), x, y, h, align: o.align || 'left', rot: o.rot || 0, bold: !!o.bold, ...(o.dim ? { dim: o.dim } : {}), ...(o.dimRow ? { dimRow: o.dimRow } : {}) });
  const C = (c, r, o = {}) => items.push({ k: 'circle', c, r, w: o.w ?? 0.3, dash: o.dash || null });
  const draw = (dir) => ({ P, T, rec: (value, extra) => dims.push({ dir, value, label: String(value), ...extra }), dim: (d, from, line, a, b, value) => ({ dim: ++nDim, dimRow: { ...dimRec(d, from, value, b - a), line, a, b } }) });   // a row of dimrows.js
  const thin = { w: 0.18 }, hidden = { w: 0.18, dash: [1.5, 1] }, center = { w: 0.13, dash: [4, 1, 0.6, 1] };

  /** Horizontal dimension between paper x1 and x2 at paper y; value in model mm. */
  const dimH = (x1, x2, y, from, value, label = fmtLen(value)) => {
    const dim = ++nDim, line = { ...thin, dim };
    P([[x1, from], [x1, y - 1.5]], line); P([[x2, from], [x2, y - 1.5]], line);
    P([[x1, y], [x2, y]], { ...line, dimRec: dimRec('h', from, value, x2 - x1) });
    for (const x of [x1, x2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
    const tw = textWidth(label, 2.2);
    const above = Math.abs(x2 - x1) >= tw + 1;
    T(label, (x1 + x2) / 2, y + (above ? 0.8 : -3.2), 2.2, { align: 'center', dim });
    dims.push({ dir: 'h', value: Math.round(value), label });
  };
  const dimV = (y1, y2, x, from, value, label = fmtLen(value)) => {
    const dim = ++nDim, line = { ...thin, dim };
    P([[from, y1], [x + 1.5, y1]], line); P([[from, y2], [x + 1.5, y2]], line);
    P([[x, y1], [x, y2]], { ...line, dimRec: dimRec('v', from, value, y2 - y1) });
    for (const y of [y1, y2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
    T(label, x - 0.8, (y1 + y2) / 2, 2.2, { align: 'center', rot: Math.PI / 2, dim });
    dims.push({ dir: 'v', value: Math.round(value), label });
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
  const ex = (x) => X0 + x * sx, ey = (y) => Y0 + (y + H / 2) * sy;
  // a shaped plate (FX.852) is drawn at one scale, to its true outline
  if (part.outline) {
    const n = Math.max(pickScale(L, Math.max(120, SHEET.w - 150 - 55 * k)), pickScale(H, roomH));
    return shapedDrawing(part, info, { SHEET, k, items, dims, P, T, C, dimH, dimV, uniq, X0, n, thin, center });
  }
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
  const xs0 = (v) => (isPlate ? endX(part, 'start', v, 0) : endX(part, 'start', 0, v)), xs1 = (v) => (isPlate ? endX(part, 'end', v, 0) : endX(part, 'end', 0, v));
  const one = (q) => { out.push(q); rr.push(0); };
  if (bs) pushNotch(out, rr, bs, [0, -h2 + bs.depth], [bs.length, -h2 + bs.depth], [bs.length, -h2]); else one([xs0(-h2), -h2]);
  if (be) pushNotch(out, rr, be, [L - be.length, -h2], [L - be.length, -h2 + be.depth], [L, -h2 + be.depth]); else one([xs1(-h2), -h2]);
  if (te) pushNotch(out, rr, te, [L, h2 - te.depth], [L - te.length, h2 - te.depth], [L - te.length, h2]); else one([xs1(h2), h2]);
  if (ts) pushNotch(out, rr, ts, [ts.length, h2], [ts.length, h2 - ts.depth], [0, h2 - ts.depth]); else one([xs0(h2), h2]);
  P(tessellate(filletLoop(out, rr)).map(([x, y]) => [ex(x), ey(y)]), { w: 0.5, closed: true });   // a cope's inside corner with its radius (cope.js)
  if (!isPlate) {
    const look = p.kind === 'RHS' || p.kind === 'CHS' ? hidden : { w: 0.3 };   // a tube's walls are behind its face
    for (const [side, y] of [['top', h2 - wall], ['bottom', -h2 + wall]]) {
      if (p.kind === 'L' && side === 'top') continue;               // an angle's leg along v is the face itself
      const a = cope('start', side), b = cope('end', side);
      const x0 = a && a.depth > wall ? a.length : xs0(y), x1 = b && b.depth > wall ? L - b.length : xs1(y);
      if (x1 > x0) P([[ex(x0), ey(y)], [ex(x1), ey(y)]], look);
    }
  }
  // holes
  for (const h of faceHoles) {
    const r = Math.max(0.6, h.d / 2 * sy);
    C([ex(h.x), ey(h.y)], r, { w: 0.3 });
    P([[ex(h.x) - r - 1, ey(h.y)], [ex(h.x) + r + 1, ey(h.y)]], center);
  }
  if (isPlate) { coneMarks({ part, mark: info.mark, ex, ey, rs: sy, C, T }); edgeMarks({ part, mark: info.mark, ex, ey, T, P }); }   // FX.1153 / FX.1154
  for (const h of flangeHoles) {
    const yA = h.face === 'top' ? h2 : -h2, yB = h.face === 'top' ? h2 - wall : -h2 + wall;
    for (const dx of [-h.d / 2, h.d / 2]) P([[ex(h.x + dx), ey(yA)], [ex(h.x + dx), ey(yB)]], hidden);
    P([[ex(h.x), ey(yA) + (h.face === 'top' ? 1.5 : -1.5)], [ex(h.x), ey(yB) + (h.face === 'top' ? -1.5 : 1.5)]], center);
  }

  // dimensions: the stations of the holes seen in this view along the bottom (a flange's under the flange plan), overall length below that
  const endsX = { lo: ex(0) - 8, hi: ex(L) + 8 };
  const stations = uniq([0, ...faceHoles.map((h) => h.x), L]);
  const low = stations.length > 2 ? rowH(draw('h'), { vals: stations, at: ex, line: ey(-h2) - 8, from: ey(-h2) - 1, ord: 'always', ...endsX }) : ey(-h2) - 5;
  dimH(ex(0), ex(L), Math.min(low - 3.5, ey(-h2) - 9), stations.length > 2 ? low - 0.5 : ey(-h2) - 1, L);   // its extension lines start under the row, not through it
  // face hole heights on the right, from the underside
  const ys = uniq(faceHoles.map((h) => h.y));
  let right = ex(L) + 18, after = ex(L) + 1;
  if (ys.length && !part.outline) {
    const end = rowV(draw('v'), { vals: [-h2, ...ys, h2], at: ey, line: ex(L) + 10, from: ex(L) + 1, ord: 'need' });
    right = Math.max(right, end + 4); after = end + 0.5;
  }
  dimV(ey(-h2), ey(h2), right, after, H);
  copes.forEach((c, i) => {
    const x = c.end === 'start' ? ex(c.length / 2) : ex(L - c.length / 2);
    T(t(c.r > 0 ? 'shopdwg.cope-r' : 'shopdwg.cope', { length: fmtLen(c.length), depth: fmtLen(c.depth), r: fmtLen(c.r || 0) }), x, c.side === 'top' ? ey(h2) + 3 + i * 3 : ey(-h2) - 4 - i * 3, 2.2, { align: 'center' });
  });

  let under = Infinity;   // how low the flange plan's dimensions reach
  // a bent plate (bend.js): each bend line across the flat plate, named B1, B2 …, and their places along it over the view
  const bendList = isPlate && part.bends ? part.bends.bends : [];
  bendList.forEach((q, i) => {
    P([[ex(q.at), ey(-h2) - 2], [ex(q.at), ey(h2) + 2]], center);
    T('B' + (i + 1), ex(q.at) + 1.2, ey(h2) - 3.4, 2.2, { bold: true });
  });
  if (bendList.length) { const at = [0, ...bendList.map((q) => q.at), L]; for (let i = 1; i < at.length; i++) dimH(ex(at[i - 1]), ex(at[i]), ey(h2) + 9, ey(h2) + 3, at[i] - at[i - 1]); }

  // top flange plan (members with flange holes)
  if (flangeHoles.length) {
    const bf = p.width, nf = pickScale(bf, 40 * k), sf = Math.max(sy, 1 / nf);
    const Y1 = Y0 - 80 * k;
    const fy = (u) => Y1 + (u + bf / 2) * sf;
    T(t(p.kind === 'L' ? 'shopdwg.view.leg-flat' : 'shopdwg.view.top-flange', { scale: ratio(Math.round(1 / sf * 100) / 100) }), X0, fy(bf / 2) + 5, 2.6, { bold: true });
    const a = cope('start', 'top'), b = cope('end', 'top');
    const x0 = a && a.depth > wall ? a.length : 0, x1 = b && b.depth > wall ? L - b.length : L;
    P([[ex(x0), fy(-bf / 2)], [ex(x1), fy(-bf / 2)], [ex(x1), fy(bf / 2)], [ex(x0), fy(bf / 2)]], { w: 0.5, closed: true });
    P([[ex(0) - 3, fy(0)], [ex(L) + 3, fy(0)]], center);
    for (const h of flangeHoles) C([ex(h.x), fy(h.y)], Math.max(0.6, h.d / 2 * Math.min(sx, sf)), h.face === 'top' || p.kind === 'L' ? { w: 0.3 } : hidden);
    const us = uniq(flangeHoles.map((h) => h.y));
    rowV(draw('v'), { vals: [-bf / 2, ...us, bf / 2], at: fy, line: ex(L) + 10, from: ex(L) + 1, ord: 'need' });
    // the flange's own stations, not mixed with the web's; the bottom flange gets a row of its own when its holes are elsewhere
    const along = (face) => uniq([0, ...flangeHoles.filter((h) => h.face === face).map((h) => h.x), L]);
    const top = along('top'), bottom = along('bottom');
    const same = top.length === bottom.length && top.every((v, i) => Math.abs(v - bottom[i]) <= 0.5);
    under = fy(-bf / 2);
    for (const [face, vals] of same ? [['both', top]] : [['top', top], ['bottom', bottom]]) {
      if (vals.length < 3) continue;
      const line = under - (under === fy(-bf / 2) ? 7 : 5);
      // on a short sheet the row is down at the title block (to 64 mm): running positions only where a figure has no room
      under = rowH(draw('h'), { vals, at: ex, line, from: under === fy(-bf / 2) ? under - 1 : line + 1.5, ord: !SHEET.strip && line < 70 ? 'need' : 'always', ...endsX });
      if (!same) T(t('shopdwg.row.' + face), ex(0) - 3, line - 4, 1.9, { align: 'right' });
    }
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
      for (const y of uniq(faceHoles.map((h) => h.y))) P([[CX + (wu - wh) * ss - 3, CY + y * ss], [CX + (wu + wh) * ss + 3, CY + y * ss]], center);
      for (const h of flangeHoles) { const v = h.face === 'top' ? D / 2 : -D / 2; P([[CX + h.y * ss, CY + v * ss + (h.face === 'top' ? 2 : -2)], [CX + h.y * ss, CY + (v - Math.sign(v) * wall) * ss + (h.face === 'top' ? -2 : 2)]], center); }
      dimH(CX - W / 2 * ss, CX + W / 2 * ss, CY - D / 2 * ss - 8, CY - D / 2 * ss - 1, W);
      dimV(CY - D / 2 * ss, CY + D / 2 * ss, CX - W / 2 * ss - 6, CX - W / 2 * ss - 1, D);
      if (p.kind === 'L' || p.kind === 'RHS' || p.kind === 'CHS') T('t = ' + Number(p.t.toFixed(1)), CX + W / 2 * ss + 3, CY - 1, 2.2);
    }
  }

  // hole schedule
  const groups = new Map();
  for (const h of part.holes) { const k = (isPlate ? 'plate' : h.face === 'web' ? 'web' : h.face) + '|' + h.d; groups.set(k, (groups.get(k) || 0) + 1); }
  let ly = Math.min(72, Y0 - 103 * k, under - 5);
  T(t('shopdwg.holes'), 30, ly, 2.8, { bold: true });
  if (!groups.size) { ly -= 4.5; T(t('shopdwg.holes.none'), 30, ly, 2.5); }
  for (const [k, n] of groups) { ly -= 4.5; const [where, d] = k.split('|'); const at = p.kind === 'L' ? HOLES_IN_LEG[where] : HOLES_IN[where]; T(at ? t(at, { n, d }) : n + ' x Ø' + d + ' ' + where, 30, ly, 2.5); }
  for (const line of coneLines(part)) { ly -= 4.2; T(line, 30, ly, 2.3); }   // FX.1154: cone holes counted
  if (info.weld) { ly -= 6; T(t('shopdwg.weld', { weld: info.weld }), 30, ly, 2.5); }
  if (isPlate && prepBlockHeight(part)) prepBlock({ part, mark: info.mark, T, P, x: 110, y: Math.min(Math.min(72, Y0 - 103 * k) + 30, 68 + prepBlockHeight(part)), minY: 14 });   // FX.1153 + FX.1154
  for (const row of endBevelRows(part)) { ly -= 4.5; T(row, 30, ly, 2.5); }   // the flanges a groove weld has beveled
  // mitre cuts (0.7.1 71.20): each cut end's angle from square, in the web's plane and across the flanges
  const deg = (k) => (Math.atan(Math.abs(k)) * 180 / Math.PI).toFixed(1);
  for (const end of ['start', 'end']) {
    const c = part.endCuts && part.endCuts[end];
    if (!c) continue;
    ly -= 4.5;
    T(isPlate ? t('shopdwg.endcut.plate', { end: t('shopdwg.end.' + end), across: deg(c.ku), thick: deg(c.kv) }) : t('shopdwg.endcut', { end: t('shopdwg.end.' + end), web: deg(c.kv), flange: deg(c.ku) }), 30, ly, 2.5);
  }
  const pitch = Math.max(3, Math.min(4.5, (ly - 12) / (bendList.length || 1)));   // many bends on a small sheet: closer lines
  for (const line of bendNotes(bendList)) { ly -= pitch; T(line, 30, ly, 2.5, { bold: true }); }

  if (part.rolled) for (const line of rollNotes(part.rolled, SHEET.w - 190 - 34)) { ly -= 4.2; T(line, 30, ly, 2.5, { bold: true }); }

  titleBlock(part, info, { SHEET, P, T, thin });
  return { w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items, dims, scale: { length: nx, depth: ny } };
}

/** What the shop needs to roll a part (curve.js rollData): the radius and the axis, which side of the elevation is the outside of the bend, then the chord and rise it is checked by. Lines no wider than `room`, clear of the title block. */
function rollNotes(r, room) {
  const notes = [t('shopdwg.roll', { r: r.R, axis: t('shopdwg.roll.' + r.axis) }), t('shopdwg.roll.' + r.axis + (r.side < 0 ? '.minus' : '.plus')), t('shopdwg.roll.check', { chord: r.chord, rise: r.rise, dev: r.dev })];
  return notes.flatMap((s) => s.split(' ').reduce((lines, word) => {
    const last = lines[lines.length - 1], longer = last === undefined ? word : last + ' ' + word;
    if (last !== undefined && textWidth(longer, 2.5, true) > room) lines.push(word); else lines[Math.max(0, lines.length - 1)] = longer;
    return lines;
  }, []));
}

/** A bent plate's bends (bend.js layout): where, which way and how far, and the inside radius; seen as drawn, from the face shown. */
function bendNotes(list) {
  return list.map((q, i) => t('shopdwg.bend', { n: i + 1, at: fmtLen(q.at), way: t(q.angle > 0 ? 'shopdwg.bend.up' : 'shopdwg.bend.down'), angle: tenth(Math.abs(q.angle)), r: tenth(q.r) }));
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

/** The title block, sheet heading and sheet number of a part's drawing. */
function titleBlock(part, info, { SHEET, P, T, thin }) {
  const L = part.length, office = officeWords(info.office);
  const rows = [
    [t('shopdwg.tb.part-mark'), info.mark || '', t('shopdwg.tb.assembly'), asmText(info.asmMark)],
    [t('shopdwg.tb.profile'), part.profileName, t('shopdwg.tb.material'), part.material],
    [t('shopdwg.tb.length'), fmtLen(L) + ' mm', t('shopdwg.tb.quantity'), String(info.count || 1)],
    [t('shopdwg.tb.weight-each'), part.weight.toFixed(1) + ' kg', t('shopdwg.tb.total'), (part.weight * (info.count || 1)).toFixed(1) + ' kg'],
    [t('shopdwg.tb.model'), info.model || '', t('shopdwg.tb.date'), info.date || ''],
  ];
  const no = (info.sheet ? t('shopdwg.sheet-of', { n: info.sheet, of: info.sheets }) + '   ' : '') + paperName(SHEET.key);
  if (SHEET.strip) {   // down the right side (sideblock.js): the mark at its foot, the model at its head
    const cells = [...rows.slice(0, 4).flatMap(([a, b, c, d]) => [[a, b], [c, d]]).slice(1), rows[4].slice(2), [t('sheet.tb.sheet'), no]];
    sideBlock({ P, T }, SHEET, { office, title: t('shopdwg.title', { mark: info.mark || '' }), project: info.model ? [info.model] : [], sign: '', rows: cells, number: rows[0].slice(0, 2) });
  } else cornerBlock(rows, office, { SHEET, P, T, thin });
  T(t('shopdwg.title', { mark: info.mark || '' }), 30, SHEET.h - 22, 5, { bold: true });
  T(t(info.count > 1 ? 'shopdwg.sub.off' : 'shopdwg.sub', { role: part.role, profile: part.profileName, length: fmtLen(L), count: info.count }), 30, SHEET.h - 29, 3);
  if (!SHEET.strip) T(no, SHEET.w - 12, 12.5, 1.9, { align: 'right' });
}

/** The rows in a box in the lower right corner. */
function cornerBlock(rows, office, { SHEET, P, T, thin }) {
  const tb = [SHEET.w - 190, 10, SHEET.w - 10, 64];
  // the office's name and address: at the right end of the rows under the assembly list, which keeps its whole width
  const box = office.name || office.address.length ? tb[2] - OFFICE_BOX : tb[2];
  const last = tb[3] - 9 - (rows.length - 1) * 9;   // the row of the model and the date
  P([[tb[0], tb[1]], [tb[2], tb[1]], [tb[2], tb[3]], [tb[0], tb[3]]], { w: 0.5, closed: true });
  rows.forEach((r, i) => {
    const y = tb[3] - 9 - i * 9;
    P([[tb[0], y - 2.2], [i && i < rows.length - 1 ? box : tb[2], y - 2.2]], thin);
    // beside the office's box a long value (a model's name) is written smaller, never into the box
    const [name, nh] = box < tb[2] ? fitText(r[1], 3, 86, i === 0) : [r[1], 3], [value, vh] = box < tb[2] ? fitText(r[3], 3, (i ? box : tb[2]) - tb[0] - 93, i === 0) : [r[3], 3];
    T(r[0], tb[0] + 2, y + 2.6, 1.9); T(name, tb[0] + 2, y - 0.6, nh, { bold: i === 0 });
    T(r[2], tb[0] + 92, y + 2.6, 1.9); T(value, tb[0] + 92, y - 0.6, vh, { bold: i === 0 });
  });
  P([[tb[0] + 90, tb[1]], [tb[0] + 90, tb[3]]], thin);
  // who drew it: at the foot of the office's box, level with the date; with no box, beside the date
  const at = box < tb[2] ? box : tb[0] + 111, drawnTop = last + 6.8;
  if (box < tb[2]) officeBox({ P, T }, [box, office.drawnBy ? drawnTop : last - 2.2, tb[2], tb[3] - 11.2], office);
  if (office.drawnBy) {
    const [value, h] = fitText(office.drawnBy, 3, tb[2] - at - 3);
    P([[at, last - 2.2], [at, drawnTop]], thin);
    if (box < tb[2]) P([[box, drawnTop], [tb[2], drawnTop]], thin);
    T(t('sheet.side.drawn'), at + 2, last + 2.6, 1.9); T(value, at + 2, last - 0.6, h);
  }
  T(t('shopdwg.tb.footer'), tb[0] + 2, tb[1] + 2.5, 1.9);
}

/** The sheet of a plate with an outline (FX.852). Coordinates are from the lower left corner of its box, as in its NC and DXF. */
function shapedDrawing(part, info, g) {
  const { SHEET, k, items, dims, P, T, C, dimH, dimV, uniq, X0, n, thin, center } = g;
  const o = part.outline, L = part.length, w = part.profile.b, tk = part.profile.t, s = 1 / n;
  const top = SHEET.h - 52, Y0 = top - Math.max(w * s, 20) - 4;       // the face hangs under its heading
  const ex = (x) => X0 + x * s, ey = (y) => Y0 + (y + w / 2) * s;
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
    C([ex(h.x), ey(h.y)], r, { w: 0.3 });
    P([[ex(h.x) - r - 1, ey(h.y)], [ex(h.x) + r + 1, ey(h.y)]], center);
    P([[ex(h.x), ey(h.y) - r - 1], [ex(h.x), ey(h.y) + r + 1]], center);
  }
  coneMarks({ part, mark: info.mark, ex, ey, rs: s, C, T });   // FX.1154
  edgeMarks({ part, mark: info.mark, ex, ey, T, P });   // FX.1153
  // positions along: every corner and hole, chained, then the overall length; up the right side the same for the heights
  const pts = loops.flat();
  // positions closer than their figures are left to the point and hole lists; too many: the overall only
  const spaced = (vals) => { const out = [vals[0]], end = vals[vals.length - 1]; for (const v of vals.slice(1, -1)) if ((v - out[out.length - 1]) * s >= 4 && (end - v) * s >= 4) out.push(v); out.push(end); return out; };
  const thinOut = (all, room) => { const vals = spaced(all); return vals.length > 2 && vals.length <= room ? vals : [vals[0], vals[vals.length - 1]]; };
  const xs = thinOut(uniq([0, L, ...pts.map((p) => p[0]), ...part.holes.map((h) => h.x)]), 24);
  const ys = thinOut(uniq([-w / 2, w / 2, ...pts.map((p) => p[1]), ...part.holes.map((h) => h.y)]), 16);
  const yChain = ey(-w / 2) - 9;
  if (xs.length > 2) for (let i = 1; i < xs.length; i++) dimH(ex(xs[i - 1]), ex(xs[i]), yChain, ey(-w / 2) - 1, xs[i] - xs[i - 1]);
  dimH(ex(0), ex(L), yChain - 8, ey(-w / 2) - 1, L);
  if (ys.length > 2) for (let i = 1; i < ys.length; i++) dimV(ey(ys[i - 1]), ey(ys[i]), ex(L) + 10, ex(L) + 1, ys[i] - ys[i - 1]);
  dimV(ey(-w / 2), ey(w / 2), ex(L) + (ys.length > 2 ? 19 : 10), ex(L) + 1, w);
  // the height of the left end too when it differs from the width (a tapered web: its two depths)
  const left = uniq(pts.filter((p) => p[0] < 0.5).map((p) => p[1]));
  if (left.length >= 2 && Math.abs(left[left.length - 1] - left[0] - w) > 0.5) dimV(ey(left[0]), ey(left[left.length - 1]), X0 - 8, ex(0) - 1, left[left.length - 1] - left[0]);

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

  let ny = yChain - 20;
  const nx0 = Math.max(30 + cols * block + 8, SHEET.w - 185);
  T(t('shopdwg.holes'), nx0, ny, 2.8, { bold: true });
  const groups = new Map();
  for (const h of part.holes) groups.set(h.d, (groups.get(h.d) || 0) + 1);
  if (!groups.size) { ny -= 4.5; T(t('shopdwg.holes.none'), nx0, ny, 2.5); }
  for (const [d, count] of groups) { ny -= 4.5; T(t('shopdwg.holes.plate', { n: count, d }), nx0, ny, 2.5); }
  for (const h of part.holes.slice(0, 8)) { ny -= 3.8; T(t('shopdwg.hole.at', { d: fmt1(h.d), x: fmt1(h.x), y: fmt1(h.y + w / 2) }), nx0, ny, 2.2); }
  if (info.weld) { ny -= 6; T(t('shopdwg.weld', { weld: info.weld }), nx0, ny, 2.5); }
  ny -= 6; T(t('shopdwg.area', { area: (outlineArea(o) / 1e6).toFixed(4), cut: Math.round(outlinePerimeter(o)) }), nx0, ny, 2.4);
  ny -= 4.5; T(t('shopdwg.origin'), nx0, ny, 2.2);
  for (const line of coneLines(part)) { ny -= 4.2; T(line, nx0, ny, 2.2); }   // FX.1154
  prepBlock({ part, mark: info.mark, T, P, x: nx0, y: ny - 6, minY: 68 });   // FX.1153 + FX.1154

  titleBlock(part, info, g);
  return { w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items, dims, scale: { length: n, depth: n } };
}
const fmt1 = (v) => String(Math.round(v * 10) / 10 + 0);

/**
 * Every part mark's shop drawing, in the marks' order: what would otherwise be made one selection at a time.
 * info: model, date, paper, block, office (the office's fields, office.js), weld(part) → the weld line for that part or ''.
 */
export function shopSet(built, marks, info = {}) {
  const byId = new Map(built.parts.map((p) => [p.id, p]));
  const rows = marks.parts.filter((r) => byId.has(r.ids[0]));
  const refused = rows.filter((r) => shopRefusal(byId.get(r.ids[0]))).map((r) => r.mark);
  const good = rows.filter((r) => !refused.includes(r.mark));
  const sheets = good.map((r, i) => {
    const part = byId.get(r.ids[0]);
    const sheet = shopDrawing(part, { mark: r.mark, asmMark: asmsOf(marks, r), count: r.count, model: info.model, date: info.date, paper: info.paper, block: info.block, office: info.office, weld: info.weld ? info.weld(part) : '', sheet: i + 1, sheets: good.length });
    return { ...sheet, mark: r.mark, partId: part.id, ids: r.ids, count: r.count, profileName: part.profileName, length: cutLength(part) };
  });
  return { sheets, refused };
}
