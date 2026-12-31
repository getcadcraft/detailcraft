/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc1.js — DSTV NC files (.nc1) for I-shapes, channels, angles, rectangular and round HSS, and plates. No DOM. Millimeters.
 *
 * Written to DSTV "Standard Description for Steel Structure Pieces for the Numerical Controls",
 * 7th edition, July 1998 (English translation; the German text governs), as hosted by Tekla at
 * support.tekla.com/dist/sxf/document/dstv_nc_eng.pdf. Page numbers below are that document's.
 * One file per part mark:
 *   ST  header, 24 lines, each "2 spaces + value" (p. 9): order, drawing, phase, piece, steel quality,
 *       quantity, profile, profile code (I, U, L, M, RO or B; p. 7), length, profile height, flange width, flange thickness,
 *       web thickness, radius, weight per m, paint surface per m, web start / end cut, flange start / end
 *       cut (degrees), four text lines. For plates ("For the sheets", p. 9): height = plate width, flange
 *       width 0.0, flange thickness 0.0, web thickness = plate thickness, weight in kg/m² and paint
 *       surface in m²/m² (both faces: 2).
 *   AK  outer contours, closed, counter-clockwise ("mathematic orientation", p. 13), row: face, x, y, radius.
 *   BO  holes (p. 10), row: face, x, y, diameter, depth (0.00 = through).
 *   KA  bend lines of a bent plate (p. 18): x1, y1, x2, y2, angle, radius; no face letter.
 *   EN  end.
 * Faces (p. 10): o = top flange, v = front web, u = bottom flange (plates: v).
 * Coordinates (figure p. 7): the zero point is on the outside of the bottom flange, on the behind (h)
 * side; Y runs from the bottom flange toward the top flange, Z from the behind face toward the front.
 * So on the web y is measured from the underside of the profile, and on a flange from its edge on the
 * BEHIND side. DetailCraft puts the front (v) at the part's −u side, so the behind edge is +u:
 * flange y = bf/2 − u. (Up to 2026-10-10 flange y was measured from the front edge: mirrored.)
 * x runs from the part's cut start. On a plate y is measured from the plate's −u edge.
 * Other profiles (0.4 D10), each placed as the p. 7 figure draws it, with x, Y, Z right-handed like DetailCraft's
 * x, u, v (so nothing comes out mirrored):
 *   U  channel: lying on its back, toes up (Z = u + bf/2). Y = d/2 − v, so DSTV's u flange (Y = 0) is DetailCraft's TOP
 *      flange and o is the bottom one. Web y from the u flange's outside; flange y from the back of the web.
 *   L  angle: heel at the zero point, the leg along u lying flat (face v, y = u + b/2), the leg along v standing at
 *      the u face (y = v + b/2 up from the heel). Holes only come from brace gussets (0.4 D22): DetailCraft's face
 *      'bottom' is the leg along u (→ v), 'web' the leg along v (→ u).
 *   M  rectangular HSS: like an I (Z = b/2 − u, Y = v + h/2): o = top wall, u = bottom wall, v and h the side walls.
 *      A DetailCraft web hole goes through both side walls: one BO row on v and one on h. Header: height h, flange
 *      width b, both thicknesses t, radius = the outside corner radius.
 *   RO round HSS: the p. 9 header has no column for tubes; written as height D, flange width D, both thicknesses t,
 *      radius 0, and one contour, the tube seen from the front (v): L × D. No holes (DetailCraft has no tube holes).
 * A plate with an outline (FX.852) has its true contour in AK (arcs by their radius) and its cutouts in IK.
 * Copes on channels and RHS are notched like an I's; an angle or a round tube with a cope is refused, and so is a round tube with holes
 * and any part with a hole on a face its section does not have.
 * Mitre ends (0.7.1 71.20, I-shapes only: DetailCraft makes them only on I-shapes): the header's skew cut angles (p. 9: "must be
 * given in any case"; web cuts as seen on the front face, flange cuts on the bottom face; positive anti-clockwise, p. 6 — from the
 * p. 9 figure, a start whose top reaches further out than its bottom is +), and the contours follow the cut: the web's at its
 * middle plane, each flange's at its outside face. The length is the overall length (the smallest x is 0, p. 8); no saw length.
 * Any other profile with a plane-cut end is refused.
 * Read back in the test by two independent readers (DSTV.Net 1.3.0 and the Rust crate dstv 0.8.0), and by D.E.V.'s NC1 reader
 * (bin/test-detailcraft-nc1.mjs: every catalog kind, the sample frame, the real-file forms of fixtures/nc1/).
 * Weld edge preparation (FX.1153, plates): the standard's p. 14 values (flame cutting angle Phi to the vertical, distance Y; a second couple for
 * the other side) follow the radius of the edge's first AK point (prep.js ncPrepValues), and each preparation is also written as a plain text line in the
 * header's four free lines. A countersunk hole (FX.1154) is written as a PLAIN hole in BO: the standard's p. 11 countersink flag carries one diameter and
 * A slotted hole (slot.js) is a BO row with the flag l after the depth, then the run along x and y and an angle, counter-clockwise; its x, y is the
 * center of its first round end.
 * a depth only (no large diameter, no angle), so the cone is written as text in the header lines instead.
 * A rolled part (curve.js) is written as the straight bar the saw cuts, at its developed length; the radius, the axis and the side are header text.
 * Markings (standard p. 13), only when asked for (info.sign, info.outlines; a file without them is as it always was):
 *   SI  the part mark, 10 mm high, on the main face (v), turning with the piece (flag r), where it is on the steel and clear of the holes and
 *       of the marked outlines. A piece with no such place gets none.
 *   KO  one block per closed contour, written like an outer contour: where a plate welded to an I-shape sits on its web (v or h) or on the
 *       outside of a flange (o or u). From markOutlines, which gives none when the pieces of the mark have their plates at different places.
 * Not written: saw cuts, unrolled hole positions on round tubes, bevels on anything but plates.
 */

import { slotEnds } from './slot.js';
import { STEEL_DENSITY as STEEL_KG_PER_M3, missesSteel } from './profiles.js';
import { steelRefusal } from './on-steel.js';
import { t } from './i18n.js';
import { endX, toLocal } from './geom.js';
import { loopArea, radiusOf, reverseLoop, rectOutline, tessellate, worldCorners } from './plate.js';
import { ncPrepValues, ncNoteLines } from './prep.js';   // FX.1153/FX.1154
import { filletLoop, pushNotch, copeIn } from './cope.js';
import { straight } from './curve.js';
import { turnsOnto } from './marks.js';

const f2 = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
const pad = (s, n = 12) => String(s).padStart(n);
const tenth = (v) => String(Math.round(v * 10) / 10);
// a text field that starts with ** would be taken for a comment line and shift every header field after it: written as * *
const txt = (s) => String(s ?? '').replace(/[^\x20-\x7e]/g, '?').replace(/^( *)\*\*/, '$1* *').slice(0, 50) || '-';

/** A bent plate's bends in as many of the ST block's text lines as `room` leaves (50 characters each); what has no room is counted at the end. */
function bendLines(bends, room) {
  const each = bends.map((q) => Math.round(q.at) + ' ' + (q.angle > 0 ? '+' : '-') + tenth(Math.abs(q.angle)) + ' R' + tenth(q.r)), out = [];
  const line = (list, more) => t('nc1.bends', { list: list.join('; ') }) + (more ? ' ' + t('nc1.bends.more', { n: more }) : '');
  let i = 0;
  while (i < each.length && out.length < room) {
    const last = out.length === room - 1;
    let n = 1;
    while (i + n < each.length && line(each.slice(i, i + n + 1), last ? each.length - i - n - 1 : 0).length <= 50) n++;
    out.push(line(each.slice(i, i + n), last ? each.length - i - n : 0)); i += n;
  }
  return out;
}

/** Can this part go to an NC file? null if yes, else the reason. */
const CODE = { I: 'I', C: 'U', L: 'L', RHS: 'M', CHS: 'RO', PL: 'B' };
export function ncRefusal(part) {
  const k = part.profile.kind;
  if (part.bought) return t('nc.refusal.bought', { profile: part.profileName });   // grating: the plate it is drawn as is not a piece to cut
  const KIND = { L: 'nc.kind.l', CHS: 'nc.kind.chs' };
  if ((k === 'L' || k === 'CHS') && (part.cuts || []).some((c) => c.kind === 'cope')) return t('nc.refusal.cope', { profile: part.profileName, kind: t(KIND[k]) });
  if (part.endCuts && k !== 'I') return t('nc.refusal.endcut', { profile: part.profileName });
  // a round tube's holes would need their places unrolled on the tube (not written yet): refused, never written as NaN (it was, up to 0.13)
  if (k === 'CHS' && (part.holes || []).length) return t('nc.refusal.tube-holes', { profile: part.profileName });
  if (CODE[k] && (part.holes || []).some((h) => missesSteel(part.profile, h))) return t('nc.refusal.hole-face', { profile: part.profileName });   // it would be drilled in another face
  if (CODE[k]) return steelRefusal(part);   // on-steel.js: a hole or a cope that is not on the steel
  return t('nc.refusal.profile', { profile: part.profileName });
}

/**
 * The web's outline with copes notched, y up from the side at v = −h/2 (counter-clockwise). x0(y) / x1(y): where the start / end
 * face is at height y (square ends: 0 and L; a mitre: its cut face at the web's middle).
 */
function webOutline(L, h, copes, x0 = () => 0, x1 = () => L) {
  const cs = (end, side) => copes.find((c) => c.end === end && c.side === side);
  const pts = [], rr = [], one = (q) => { pts.push(q); rr.push(0); };
  const bs = cs('start', 'bottom'), be = cs('end', 'bottom'), te = cs('end', 'top'), ts = cs('start', 'top');
  if (bs) pushNotch(pts, rr, bs, [0, bs.depth], [bs.length, copeIn(bs)], [bs.length, 0]); else one([x0(0), 0]);
  if (be) pushNotch(pts, rr, be, [L - be.length, 0], [L - be.length, copeIn(be)], [L, be.depth]); else one([x1(0), 0]);
  if (te) pushNotch(pts, rr, te, [L, h - te.depth], [L - te.length, h - copeIn(te)], [L - te.length, h]); else one([x1(h), h]);
  if (ts) pushNotch(pts, rr, ts, [ts.length, h], [ts.length, h - copeIn(ts)], [0, h - ts.depth]); else one([x0(h), h]);
  return filletLoop(pts, rr);   // a cope's inside corner with its radius: [x, y, bulge] (cope.js)
}
/** The web outline seen from the other face (y → h − y), walked the other way so it is counter-clockwise again; the arcs go with their edges. */
function flipped(pts, h) {
  const n = pts.length;
  return pts.map((_, j) => { const q = pts[n - 1 - j], k = pts[(2 * n - 2 - j) % n][2] || 0; return k ? [q[0], h - q[1], k] : [q[0], h - q[1]]; });
}
/** [x0, x1] of a flange (or wall) of thickness t after the copes on its side. */
function flangeSpan(L, copes, side, t) {
  const a = copes.find((c) => c.end === 'start' && c.side === side), b = copes.find((c) => c.end === 'end' && c.side === side);
  return [a && Math.min(a.depth, copeIn(a)) >= t ? a.length : 0, b && Math.min(b.depth, copeIn(b)) >= t ? L - b.length : L];
}

/** A rolled part's text lines: the radius and the axis, and a face of the file that is on the outside of the bend or inside it (a round tube has none). */
function rollNotes(kind, r) {
  if (!r) return [];
  const [face, out] = r.axis === 'weak' ? [kind === 'L' ? 'u' : 'v', r.side < 0] : kind === 'L' ? ['v', r.side < 0] : [kind === 'C' ? 'u' : 'o', r.side > 0];
  return [t('nc1.roll', { r: r.R, axis: t('nc1.roll.' + r.axis) }), ...(kind === 'CHS' ? [] : [t(out ? 'nc1.roll.out' : 'nc1.roll.in', { face })])];
}

/**
 * NC1 text for a part. info: { order, mark, count, phase }, and for the markings { sign: true (write the part mark, SI), outlines (KO, from
 * markOutlines), under (outlines not written, which the part mark keeps clear of all the same) }.
 */
export function writeNc1(part0, info) {
  const part = straight(part0), p = part.profile, L = part.length;
  const isPlate = p.kind === 'PL', k = p.kind;
  const lines = ['ST', '** DetailCraft ' + txt(info.mark) + '.nc1'];
  const field = (v) => lines.push('  ' + v);
  field(txt(info.order));
  field(txt(info.mark));
  field(txt(info.phase || '1'));
  field(txt(info.mark));
  field(txt(part.material));
  field(String(info.count || 1));
  field(txt(isPlate ? 'PL' + p.t + '*' + p.b : part.profileName));
  field(CODE[k]);
  const per = p.perimeter / 1000;
  const nums = isPlate ? [L, p.b, 0, 0, p.t, 0, p.t * STEEL_KG_PER_M3 / 1000, 2]
    : k === 'L' ? [L, p.b, p.h ?? p.b, p.t, p.t, 0, p.mass, per]
      : k === 'RHS' ? [L, p.h, p.b, p.t, p.t, p.ro, p.mass, per]
        : k === 'CHS' ? [L, p.D, p.D, p.t, p.t, 0, p.mass, per]
          : [L, p.d, p.bf, p.tf, p.tw, p.r || 0, p.mass, per];
  for (const n of nums) lines.push(pad(f2(n)));
  // skew cuts (mitres): web on the front face (y = v + h/2: −atan(dx/dy)), flange on the bottom face (y = bf/2 − u: +atan(ku))
  const ec = k === 'I' && part.endCuts ? part.endCuts : null;
  const ang = (c, web) => (!c ? 0 : (web ? -1 : 1) * Math.atan(web ? c.kv : c.ku) * 180 / Math.PI);
  const skew = ec ? [ang(ec.start, true), ang(ec.end, true), ang(ec.start, false), ang(ec.end, false)] : [0, 0, 0, 0];
  for (const a of skew) lines.push(pad((Math.abs(a) < 0.000005 ? 0 : a).toFixed(5)));
  // the four free text lines of ST: edge preparations and countersinks as plain text (FX.1153/FX.1154), else '-'
  const prepNotes = ncNoteLines(part, info.mark);
  const notes = [...rollNotes(k, part.rolled), ...(part.bends ? bendLines(part.bends.bends, Math.max(1, 4 - prepNotes.length)) : []), ...prepNotes];   // bend.js: the flat plate, its bends said in notes
  for (let i = 0; i < 4; i++) field(notes[i] ? txt(notes[i]) : '-');
  const prepV = isPlate ? ncPrepValues(part) : new Map();   // FX.1153: welding preparation values after the radius (standard p. 14)

  // outer contours
  const front = [];                     // the front face's contours, tessellated: the steel the part mark goes on
  const ak = (face, pts) => {
    if (face === 'v') front.push(pts);
    lines.push('AK');
    const closed = [...pts, pts[0]];
    closed.forEach(([x, y, k], i) => lines.push('  ' + face + pad(f2(x)) + pad(f2(y)) + pad(f2(i < pts.length && k ? radiusOf([x, y], closed[i + 1], k) : 0))));   // a row's radius: the arc to the next point, + counter-clockwise
  };
  const copes = (part.cuts || []).filter((c) => c.kind === 'cope');
  const rect = (face, x0, x1, w) => ak(face, [[x0, 0], [x1, 0], [x1, w], [x0, w]]);
  if (isPlate && (part.outline || prepV.size)) {
    // FX.852: the true contour, y from the −u edge. A row's radius is the arc from that point to the next, + counter-clockwise
    // (the standard's "Bloc external & internal contour"); the outer contour runs counter-clockwise, cutouts (IK) clockwise.
    const contour = (type, loop) => {
      lines.push(type);
      for (let i = 0; i <= loop.length; i++) {
        const a = loop[i % loop.length], b = loop[(i + 1) % loop.length];
        const rad = i < loop.length ? radiusOf(a, b, a[2] || 0) : 0;
        const prep = type === 'AK' && i < loop.length ? prepV.get(i) : null;
        lines.push('  v' + pad(f2(a[0])) + pad(f2(a[1] + p.b / 2)) + pad(f2(rad)) + (prep ? prep.map((v) => pad(f2(v))).join('') : ''));
      }
    };
    front.push(...[(part.outline || rectOutline(L, p.b)).pts, ...(part.outline?.inner || [])].map((l) => tessellate(l).map(([x, y]) => [x, y + p.b / 2])));
    contour('AK', (part.outline || rectOutline(L, p.b)).pts);
    for (const l of part.outline?.inner || []) contour('IK', reverseLoop(l));
  } else if (isPlate) rect('v', 0, L, p.b);
  else if (k === 'L') { rect('v', 0, L, p.b); rect('u', 0, L, p.h ?? p.b); }
  else if (k === 'CHS') rect('v', 0, L, p.D);
  else if (k === 'C') {
    // Y = d/2 − v: the web outline mirrored top for bottom (reversed to stay counter-clockwise)
    ak('v', flipped(webOutline(L, p.d, copes), p.d));
    for (const [face, side] of [['o', 'bottom'], ['u', 'top']]) { const [x0, x1] = flangeSpan(L, copes, side, p.tf); rect(face, x0, x1, p.bf); }
  } else {
    const h = k === 'RHS' ? p.h : p.d, tf = k === 'RHS' ? p.t : p.tf, w = k === 'RHS' ? p.b : p.bf;
    if (ec) {
      ak('v', webOutline(L, h, copes, (y) => endX(part, 'start', 0, y - h / 2), (y) => endX(part, 'end', 0, y - h / 2)));
      // each flange's outside face: y = w/2 − u from the behind edge (the copes' notches are square, as before)
      for (const [face, side, v] of [['o', 'top', h / 2], ['u', 'bottom', -h / 2]]) {
        const [x0, x1] = flangeSpan(L, copes, side, tf), sq0 = x0 > 0, sq1 = x1 < L;
        const at = (end, y) => endX(part, end, w / 2 - y, v);
        ak(face, [[sq0 ? x0 : at('start', 0), 0], [sq1 ? x1 : at('end', 0), 0], [sq1 ? x1 : at('end', w), w], [sq0 ? x0 : at('start', w), w]]);
      }
    } else {
      ak('v', webOutline(L, h, copes));
      if (k === 'RHS') ak('h', webOutline(L, h, copes));
      for (const [face, side] of [['o', 'top'], ['u', 'bottom']]) { const [x0, x1] = flangeSpan(L, copes, side, tf); rect(face, x0, x1, w); }
    }
  }

  // holes
  const at = (hh) => {
    if (isPlate) return [['v', hh.x, hh.y + p.b / 2, hh.d]];
    if (k === 'C') {
      if (hh.face === 'web') return [['v', hh.x, p.d / 2 - hh.y, hh.d]];
      return [[hh.face === 'top' ? 'u' : 'o', hh.x, hh.y + p.bf / 2, hh.d]];      // from the back of the web
    }
    if (k === 'RHS') {
      if (hh.face === 'web') return (hh.wall ? [hh.wall < 0 ? 'v' : 'h'] : ['v', 'h']).map((f) => [f, hh.x, hh.y + p.h / 2, hh.d]);
      return [[hh.face === 'top' ? 'o' : 'u', hh.x, p.b / 2 - hh.y, hh.d]];
    }
    if (k === 'L') return [hh.face === 'web' ? ['u', hh.x, hh.y + (p.h ?? p.b) / 2, hh.d] : ['v', hh.x, hh.y + p.b / 2, hh.d]];
    if (hh.face === 'web') return [['v', hh.x, hh.y + p.d / 2, hh.d]];
    return [[hh.face === 'top' ? 'o' : 'u', hh.x, p.bf / 2 - hh.y, hh.d]];          // from the behind (+u) edge
  };
  // a slot (flag l): from the center of its first round end, the run to the other one, and an angle that turns it counter-clockwise
  const holes = part.holes.flatMap((hh) => {
    if (!hh.slot) return at(hh);
    const [p1, p2] = slotEnds(hh).map(([x, y]) => at({ ...hh, x, y }));
    return p1.map((q, i) => {
      const [s, e] = q[1] < p2[i][1] - 0.005 || (Math.abs(q[1] - p2[i][1]) <= 0.005 && q[2] <= p2[i][2]) ? [q, p2[i]] : [p2[i], q], ang = Math.atan2(e[2] - s[2], e[1] - s[1]) * 180 / Math.PI;
      const up = Math.abs(ang - 90) < 0.01;
      return [...s, up ? 0 : hh.slot.run, up ? hh.slot.run : 0, up || Math.abs(ang) < 0.01 ? 0 : ang];
    });
  });
  if (holes.length) {
    lines.push('BO');
    for (const [face, x, y, d, ...slot] of holes) lines.push('  ' + face + pad(f2(x)) + pad(f2(y)) + pad(f2(d)) + pad(f2(0)) + (slot.length ? 'l' + slot.map((v) => pad(f2(v))).join('') : ''));
  }
  // bent plates (standard p. 18, block KA): one row a bend line, on the plate not yet bent: its two end points, the angle (positive: the plate
  // turns toward +Z, as DetailCraft's +v) and the inside radius
  if (isPlate && part.bends) {
    lines.push('KA');
    for (const q of part.bends.bends) lines.push('  ' + pad(f2(q.at)) + pad(f2(0)) + pad(f2(q.at)) + pad(f2(p.b)) + pad(f2(q.angle)) + pad(f2(q.r)));
  }
  // markings: the outlines of the plates welded on, then the part mark
  for (const o of info.outlines || []) {
    lines.push('KO');
    for (const [x, y] of [...o.pts, o.pts[0]]) lines.push('  ' + o.face + pad(f2(x)) + pad(f2(y)) + pad('0.00'));
  }
  if (info.sign && String(info.mark || '').trim()) {
    const text = txt(info.mark), w = text.length * 0.7 * SIGN_H;
    const busy = [...holes.filter((q) => q[0] === 'v').map(([, x, y, d]) => [x - d / 2, y - d / 2, x + d / 2, y + d / 2]),
      ...[...(info.outlines || []), ...(info.under || [])].filter((o) => o.face === 'v').map((o) => boxOf(o.pts))];
    const at = signPlace(part, w, front, busy);
    if (at) lines.push('SI', '  v' + pad(f2(at[0])) + pad(f2(at[1])) + pad('0.00') + ' ' + SIGN_H + 'r ' + text);
  }
  lines.push('EN');
  return lines.join('\r\n') + '\r\n';
}

const SIGN_H = 10;   // mm, the part mark's letters; a letter and its gap are taken as 0.7 of that wide
const boxOf = (pts) => [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
const meet = (a, b, gap) => a[0] < b[2] + gap && a[2] > b[0] - gap && a[1] < b[3] + gap && a[3] > b[1] - gap;

/** Is point (x, y) inside the loops (an outer one and its cutouts)? */
function inside(loops, x, y) {
  let odd = false;
  for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd;
  return odd;
}
/** The part of a loop inside the box [x0, y0, x1, y1]. */
function clipTo(pts, [x0, y0, x1, y1]) {
  let out = pts;
  for (const [i, lim, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const from = out; out = [];
    for (let k = 0; k < from.length; k++) {
      const a = from[k], b = from[(k + 1) % from.length], da = s * (a[i] - lim), db = s * (b[i] - lim);
      if (da >= 0) out.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const q = da / (da - db), c = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; c[i] = lim; out.push(c); }
    }
  }
  return out;
}

/** Where the part mark's lower left corner goes on the front face: [x, y], w = the text's width; null when there is no room. */
function signPlace(part, w, loops, busy) {
  const p = part.profile, k = p.kind, H = k === 'I' || k === 'C' ? p.d : k === 'RHS' ? p.h : k === 'CHS' ? p.D : p.b;
  // the flat of the face: off the flanges and fillets, the corners of a tube, an angle's other leg; a round tube only along its middle
  const flat = k === 'I' || k === 'C' ? p.tf + (p.r || 0) : k === 'RHS' ? p.ro || p.t : k === 'L' ? p.t : 1;
  const free = (x, y) => {
    const b = [x, y, x + w, y + SIGN_H], c = [x - 1, y - 1, x + w + 1, y + SIGN_H + 1];   // 1 mm to the steel's edge, 5 to anything on it
    return y >= flat && b[3] <= H - (k === 'L' ? 1 : flat) && inside(loops, x, y) && !loops.some((l) => crosses(l, c)) && !busy.some((q) => meet(b, q, 5));
  };
  for (const f of k === 'CHS' ? [0.5] : [0.5, 0.3, 0.7]) {
    const y = H * f - SIGN_H / 2;
    for (let x = 20; x + w <= part.length; x += 5) if (free(x, y)) return [x, y];
    for (const x of [15, 10, 5, 2]) if (free(x, y)) return [x, y];
  }
  return null;
}
/** Does an edge of the loop pass through the box? */
const crosses = (l, box) => l.some((a, i) => {
  const b = l[(i + 1) % l.length]; let t0 = 0, t1 = 1;
  for (const [j, lo, hi] of [[0, box[0], box[2]], [1, box[1], box[3]]]) {
    const d = b[j] - a[j];
    if (Math.abs(d) < 1e-9) { if (a[j] <= lo || a[j] >= hi) return false; } else { const u = (lo - a[j]) / d, v = (hi - a[j]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  }
  return t1 - t0 > 1e-9;
});

/** The smallest convex loop round some points, counter-clockwise. */
function hull(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-3) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(s), ...half(s.reverse())];
}
/** The plates each part is welded to, from build()'s welds. Kept with the list. */
const MATES = new WeakMap();
function matesOf(built) {
  let m = MATES.get(built.welds);
  if (!m) {
    m = new Map();
    for (const w of built.welds) for (const a of w.between) for (const b of w.between) if (a !== b) { if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); }
    MATES.set(built.welds, m);
  }
  return m;
}
/**
 * Where the plates welded to an I-shape sit on its faces, for the NC file's KO blocks: [{ face, pts }], each a closed loop, counter-clockwise, in
 * the file's x, y (the same as its holes'). A plate that stands on the face gives its footprint, one that lies on it its outline, cut off at the
 * face's edges. Only a plate with a weld to the part that touches its web (front v at −u, behind h) or a flange's outside.
 */
export function ncOutlines(part, built) {
  if (part.profile.kind !== 'I') return [];
  const p = part.profile, d2 = p.d / 2, w2 = p.tw / 2, TOL = 1, out = [];
  const FACES = [['v', 1, -w2], ['h', 1, w2], ['o', 2, d2], ['u', 2, -d2]];
  for (const id of matesOf(built).get(part.id) || []) {
    const q = built.byId.get(id);
    if (q?.profile.kind !== 'PL') continue;
    const loc = worldCorners(q).map((c) => { const l = toLocal(part.frame, c, part.voff); return [l.x, l.u, l.v]; });
    for (const [face, i, at] of FACES) {
      const on = (c) => Math.abs(c[i] - at) < TOL, touch = loc.filter(on);
      if (touch.length < 3) continue;
      const half = loc.length / 2, flat = touch.length === half && [loc.slice(0, half), loc.slice(half)].some((l) => l.every(on));   // lies on the face: its own outline
      let pts = touch.map((c) => (i === 1 ? [c[0], c[2] + d2] : [c[0], p.bf / 2 - c[1]]));
      if (!flat) pts = hull(pts); else if (loopArea(pts) < 0) pts.reverse();
      pts = clipTo(pts, [0, 0, part.length, i === 1 ? p.d : p.bf]).filter((c, n, l) => Math.hypot(c[0] - l[(n + 1) % l.length][0], c[1] - l[(n + 1) % l.length][1]) > 0.005);
      if (pts.length < 3) continue;
      const [x0, y0, x1, y1] = boxOf(pts);
      if (x1 - x0 < 0.5 || y1 - y0 < 0.5) continue;
      const first = pts.reduce((b, c, n) => (c[0] < pts[b][0] - 0.005 || (c[0] < pts[b][0] + 0.005 && c[1] < pts[b][1]) ? n : b), 0);
      out.push({ face, pts: [...pts.slice(first), ...pts.slice(0, first)] });
    }
  }
  return out.sort((a, b) => (a.face < b.face ? -1 : a.face > b.face ? 1 : a.pts[0][0] - b.pts[0][0] || a.pts[0][1] - b.pts[0][1]));
}

/** The outlines of an I-shape's piece turned over by variant v (marks.js): the same places, in the coordinates of the piece it is laid on. */
function turnOutlines(list, part, v) {
  const p = part.profile, rev = v === 'rv' || v === 'ru', fu = v === 'rv' || v === 'rx', fv = v === 'ru' || v === 'rx';
  return list.map((o) => {
    const web = o.face === 'v' || o.face === 'h', other = web ? fu : fv, over = web ? fv : fu, H = web ? p.d : p.bf;
    return { face: other ? { v: 'h', h: 'v', o: 'u', u: 'o' }[o.face] : o.face, pts: o.pts.map(([x, y]) => [rev ? part.length - x : x, over ? H - y : y]) };
  });
}
/** Do two lists of outlines mark the same places, within the marks' 1 mm? */
function sameOutlines(a, b) {
  const near = (l, m) => l.every((q) => m.some((c) => Math.abs(c[0] - q[0]) <= 1.01 && Math.abs(c[1] - q[1]) <= 1.01)), left = [...b];
  return a.length === b.length && a.every((o) => { const i = left.findIndex((q) => q.face === o.face && near(q.pts, o.pts) && near(o.pts, q.pts)); if (i >= 0) left.splice(i, 1); return i >= 0; });
}
/**
 * The outlines for the one file of a part mark: { outlines, under, differ }. ids: the pieces with the mark; the file is the first one's. Pieces
 * alike as parts can have their plates at different places: then no outline is right for all of them, `outlines` is empty, `differ` is true and
 * `under` has every place where one of them has a plate.
 */
export function markOutlines(ids, built) {
  const [first, ...rest] = ids.map((id) => built.byId.get(id)), outlines = ncOutlines(first, built), under = [...outlines];
  let differ = false;
  for (const q of rest) {
    const o = ncOutlines(q, built);
    if (!o.length && !outlines.length) continue;
    const seen = turnsOnto(q, first).map((v) => turnOutlines(o, q, v));
    if (seen.some((s) => sameOutlines(s, outlines))) continue;
    differ = true; under.push(...(seen[0] || o));
  }
  return differ ? { outlines: [], under, differ } : { outlines, under: [], differ };
}

/** The most text, lines and rows readNc1 takes from one file (input may be hostile). */
export const NC_LIMITS = Object.freeze({ bytes: 64 * 1024 * 1024, lines: 2000000, rows: 500000 });
const BLOCK = /^([A-Z]{2})(?:[ \t].*)?$/;            // a block opens on two capitals at column 1 (data lines are indented or start with a face letter)
const NUM = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))([a-z]*)$/;  // a number, then the letters some files put after it (flags: the slot's l, references)

const CODES = new Set(['BO', 'AK', 'IK', 'SI', 'KO', 'PU', 'KA', 'SC', 'EN']);   // the blocks that end a header however early they come
/** The line without its trailing spaces, tabs and CRs (a loop: the regex for this is quadratic on a long run of spaces inside a line). */
function rtrim(l) {
  let e = l.length;
  while (e && (l[e - 1] === ' ' || l[e - 1] === '\t' || l[e - 1] === '\r')) e--;
  return e === l.length ? l : l.slice(0, e);
}
/** A header number by the rows' own test, with no letters after it; NaN when it is anything else (blank, 0x10, 1e999, abc). */
function headerNum(s) {
  const m = s.trim().match(NUM), v = m && !m[2] ? Number(m[1]) : NaN;
  return Number.isFinite(v) ? v : NaN;
}

/** One data line: { face, nums } as before, + flags (the letters after numbers, by index) and text (words that are not numbers) when the line has them. */
function dataRow(l) {
  const toks = l.trim().match(/'[^']*'|\S+/g) || [];
  let face = null;
  if (toks.length && /^[vohu]$/.test(toks[0])) face = toks.shift();
  else if (toks.length && /^[vohu][+-]?[\d.]/.test(toks[0])) { face = toks[0][0]; toks[0] = toks[0].slice(1); }   // the face stuck to the first number: v100.00
  const nums = [], flags = [], text = [];
  for (const tk of toks) {
    const m = text.length ? null : tk.match(NUM);   // after the first word, everything is text (an SI marking's words)
    if (m) { if (m[2]) flags[nums.length] = m[2]; nums.push(Number(m[1])); } else text.push(tk.replace(/^'|'$/g, ''));
  }
  const row = { face, nums };
  if (flags.length) row.flags = flags;
  if (text.length) row.text = text.join(' ');
  return row;
}
/** A slot on a BO row (a depth flagged l: the run dx, dy and an angle that turns it counter-clockwise follow), else null. */
export function slotOf(row) {
  const i = (row.flags || []).findIndex((f) => f === 'l');
  return i === 3 && row.nums.length >= 6 ? { dx: row.nums[4], dy: row.nums[5], angle: row.nums[6] || 0 } : null;
}

/**
 * Reads an NC1 file: { header, blocks } (+ notes when the reader had to be lenient). It reads what writeNc1 writes, and the
 * forms real files from other programs use (checked against D.E.V.'s rules, nc1-import-plugin README, from about 14,000 real plate files):
 *   header: one field to a line, a field may hold spaces (PL1 1/2, a job name), a blank line is an empty field; the length line may carry
 *     the saw length after a comma (4000.00,3996.00 → length 4000, sawLength 3996; a note when the two differ by more than 5 percent,
 *     as a decimal comma reads the same way); a short header (fewer than the 24 lines, at least the 9 up to the length) reads, its
 *     missing fields NaN, with a note; a number that is there but is not one (blank, 0x10, 1e999, a word) is NaN with a note;
 *     two capitals at column 1 end the header only if they are a known block code or come after 9 header lines (else a text field);
 *   a leading byte-order mark is dropped, and CR alone ends a line when the file has no LF at all;
 *   data lines: the face letter on its own or stuck to the first number (v100.00) or absent (face null); letters after a number are kept
 *     in row.flags (slotOf reads a slot; a slot flag with no run gets a note), words in row.text (SI markings); quoted words keep their spaces;
 *   blocks: a code may have words after it on its line; anything after EN is ignored with a note; ** lines are comments anywhere.
 * Still refused: no ST at the start, no length above zero, no EN (a file cut short would lose its last holes without a word), more than NC_LIMITS.
 * A clean file gives exactly the shape it always did (no notes, no flags, no text): the add-on test compares it byte for byte.
 */
export function readNc1(text) {
  if (text.length > NC_LIMITS.bytes) throw new Error(t('nc.read.too-big'));
  // The header is positional: a blank line there is a real, empty field (a shop may leave the drawing or the phase empty), so blank lines
  // are kept until the first block starts. Dropping them shifted every later field by one, silently.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const all = text.split(text.includes('\n') ? /\r?\n/ : '\r');
  if (all.length > NC_LIMITS.lines) throw new Error(t('nc.read.too-big'));
  const raw = all.map(rtrim).filter((l) => !l.trimStart().startsWith('**'));
  const notes = [];
  let s = 0;
  while (s < raw.length && raw[s].trim() === '') s++;
  if (raw[s] === undefined || raw[s].match(BLOCK)?.[1] !== 'ST') throw new Error(t('nc.read.start'));
  const header = [];
  let h0 = s + 1;
  for (; h0 < raw.length; h0++) {
    const code = raw[h0].match(BLOCK)?.[1];
    if (code && (CODES.has(code) || header.length >= 9)) break;
    header.push(raw[h0].trim());
  }
  while (header.length && header[header.length - 1] === '') header.pop();     // blank lines between the header and the first block
  if (header.length < 9) throw new Error(t('nc.read.fields', { n: header.length, min: 9 }));
  if (header.length < 20) notes.push(t('nc.read.short-header', { n: header.length }));
  const number = (i, s = header[i]) => {
    if (i >= header.length) return NaN;   // missing because the header is short: the short-header note says so
    const v = headerNum(s);
    if (Number.isNaN(v)) notes.push(t('nc.read.number', { n: i + 1, value: s.slice(0, 40) }));
    return v;
  };
  const [len, saw] = header[8].split(',');
  const length = headerNum(len);
  if (!(length > 0)) throw new Error(t('nc.read.length', { value: header[8].slice(0, 40) }));
  const h = {
    order: header[0], drawing: header[1], phase: header[2], piece: header[3], steel: header[4], quantity: number(5),
    profile: header[6], code: header[7], length, height: number(9), flangeWidth: number(10),
    flangeThickness: number(11), webThickness: number(12), radius: number(13), kgPerM: number(14), paintPerM: number(15),
  };
  if (saw !== undefined) {
    h.sawLength = number(8, saw);
    if (Math.abs(h.sawLength - length) > 0.05 * length) notes.push(t('nc.read.saw', { length, saw: h.sawLength }));
  }
  const blocks = [];
  let cur = null, rows = 0, ended = false;
  for (let i = h0; i < raw.length; i++) {
    const l = raw[i];
    if (l.trim() === '') continue;
    if (ended) { notes.push(t('nc.read.after-en')); break; }
    const code = l.match(BLOCK)?.[1];
    if (code) { if (code === 'EN') { blocks.push({ type: 'EN', rows: [] }); cur = null; ended = true; continue; } cur = { type: code, rows: [] }; blocks.push(cur); continue; }
    if (!cur) throw new Error(t('nc.read.outside', { line: l }));
    if (++rows > NC_LIMITS.rows) throw new Error(t('nc.read.too-big'));
    const row = dataRow(l);
    const numeric = cur.type === 'BO' || cur.type === 'AK' || cur.type === 'IK' || cur.type === 'KO' || cur.type === 'PU' || cur.type === 'KA';
    if (numeric && (row.text !== undefined || !row.nums.length)) { notes.push(t('nc.read.skipped', { block: cur.type, line: l.trim() })); continue; }
    if (row.face === null && numeric && cur.type !== 'KA') notes.push(t('nc.read.no-face', { block: cur.type, line: l.trim() }));
    if (cur.type === 'BO' && row.flags?.includes('l') && !slotOf(row)) notes.push(t('nc.read.slot', { line: l.trim() }));
    cur.rows.push(row);
  }
  if (!blocks.length || blocks[blocks.length - 1].type !== 'EN') throw new Error(t('nc.read.no-en'));
  return notes.length ? { header: h, blocks, notes } : { header: h, blocks };
}
