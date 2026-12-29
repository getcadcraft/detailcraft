/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — roles and check codes only; the words a person reads come from the app's language file (rc.*) */
/**
 * placed.js — details placed on concrete members (MW.1506): a dapped (notched) end on a beam, a corbel on a column face. Pure geometry,
 * no DOM. Nothing here is stored: the records (dapped.js, corbel.js) carry `host`, the solids and bars are made from them each time.
 *
 *   dap record host:    { el: beam id, end: 'start' | 'end' }
 *   corbel record host: { el: column id, face: 0..3 (+x, +y, -x, -y of the column), z: height of the bearing surface }
 *   hosted(rec, el, kind)        → the record with the sizes the member owns put in (kind 'dap' | 'corbel')
 *   placedBody(el, placed, F)    → { profile?, solids: [{ part, ref?, o, u, v, w, width, pts: [[u, v]] }], issues }
 *   placedBars(el, placed, C, ctx, F)   adds the detail's bar groups to the member's collector
 *   seatOf(beam, F, dap, column, G, corbel) → { tied, along, across, dz, overhang, narrow }
 * placed = { daps: [{ end, rec }], corbels: [{ face, z, rec }] }, records already passed through hosted().
 */
import { bend, hookTail, closedTie } from './bars.js';

export const PAD_T = 10;          // the bearing pad drawn as a thin plate (mm)
export const SEAT_Z = 5;          // levels within this are one seat (mm)

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export const faceWidth = (col, face) => (face % 2 ? col.w : col.d);
export const faceDepth = (col, face) => (face % 2 ? col.d : col.w);

/** The frame of a column face: n out of the face, s across it, o = the column's axis at z = 0 of the model. G = columnFrame(col). */
export function faceFrame(col, face, G) {
  const n = [G.ex, G.ey, mul(G.ex, -1), mul(G.ey, -1)][face] || G.ex;
  return { n, s: [-n[1], n[0], 0], o: [col.x, col.y, 0], half: faceDepth(col, face) / 2, width: faceWidth(col, face) };
}

export function hosted(rec, el, kind) {
  if (!rec || !el) return rec;
  if (kind === 'dap') return { ...rec, bw: el.w, h: el.h, cover: el.cover };
  const fw = faceWidth(el, rec.host?.face || 0);
  return { ...rec, bw: rec.bwOwn && rec.bw < fw ? rec.bw : fw };
}

/** The dap's sizes as they can be drawn on this beam, and what does not fit. L = the beam's length. */
function dapFit(el, rec, L, both) {
  const issues = [];
  const dn = clamp(rec.dn, 25, el.h - 25);
  if (rec.dn >= el.h - 1e-6) issues.push({ code: 'dap-deep', vars: { dn: Math.round(rec.dn), h: Math.round(el.h) } });
  const most = L / (both ? 2 : 1) - 50;
  const ln = clamp(rec.ln, 25, most);
  if (rec.ln > most + 1e-6) issues.push({ code: 'dap-long', vars: { ln: Math.round(rec.ln), span: Math.round(L) } });
  return { dn, ln, issues };
}

/** Where a corbel's solid stands; issues when it leaves the column's height. */
function corbelFit(el, rec, z) {
  const zt = z - PAD_T, issues = [];
  if (zt - rec.h < el.z0 - 0.5 || z > el.z1 + 0.5) issues.push({ code: 'corbel-range', vars: { z: Math.round(z), zfrom: Math.round(el.z0), zto: Math.round(el.z1) } });
  return { zt, h1: Math.min(rec.h1, rec.h), issues };
}

export function placedBody(el, placed, F) {
  const issues = [], solids = [];
  if (el.kind === 'beam' && placed.daps?.length) {
    const { ex, ey, ez, L } = F, both = placed.daps.length > 1;
    const fit = {};
    for (const d of placed.daps) { fit[d.end] = { ...dapFit(el, d.rec, L, both), id: d.rec.id }; issues.push(...fit[d.end].issues); }
    const s = fit.start, e = fit.end, h = el.h;
    // the side profile, x along the beam from its start, y up from the top line (top 0, soffit -h); counter-clockwise
    const profile = [];
    if (s) profile.push([0, 0], [0, -s.dn], [s.ln, -s.dn], [s.ln, -h]); else profile.push([0, 0], [0, -h]);
    if (e) profile.push([L - e.ln, -h], [L - e.ln, -e.dn], [L, -e.dn]); else profile.push([L, -h]);
    profile.push([L, 0]);
    const x0 = s ? s.ln : 0, x1 = e ? L - e.ln : L;
    const piece = (part, a, b, depth, ref) => solids.push({ part, ...(ref ? { ref } : {}), o: el.a, u: ex, v: ez, w: ey, width: el.w, pts: [[a, -depth], [b, -depth], [b, 0], [a, 0]] });
    piece('member', x0, x1, h);
    if (s) piece('nib', 0, s.ln, s.dn, { tab: 'dapped', id: s.id });
    if (e) piece('nib', L - e.ln, L, e.dn, { tab: 'dapped', id: e.id });
    return { profile, solids, issues };
  }
  if (el.kind === 'column' && placed.corbels?.length) {
    for (const c of placed.corbels) {
      const rec = c.rec, fit = corbelFit(el, rec, c.z), f = faceFrame(el, c.face, F);
      issues.push(...fit.issues);
      const o = add(f.o, mul(f.n, f.half)), ref = { tab: 'corbel', id: rec.id };
      const zt = fit.zt;
      solids.push({ part: 'corbel', ref, id: rec.id, face: c.face, o, u: f.n, v: [0, 0, 1], w: f.s, width: rec.bw, pts: [[0, zt - rec.h], [rec.proj, zt - fit.h1], [rec.proj, zt], [0, zt]] });
      const p0 = Math.max(rec.av - rec.bl / 2, 0), p1 = rec.av + rec.bl / 2;
      solids.push({ part: 'pad', ref, id: rec.id, face: c.face, o, u: f.n, v: [0, 0, 1], w: f.s, width: rec.bb, pts: [[p0, zt], [p1, zt], [p1, c.z], [p0, c.z]] });
    }
    return { solids, issues };
  }
  return null;
}

/** n positions evenly from a to b. */
const spread = (a, b, n) => (n <= 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)));

/**
 * The limits a beam's own steel keeps to where it has daps: where the bottom bars and stirrups may start and end (x along the beam).
 * null for an end without a dap.
 */
export function dapLimits(el, placed, L, cover, dbStir) {
  const out = [null, null], both = (placed?.daps?.length || 0) > 1;
  for (const d of placed?.daps || []) {
    const { ln, dn } = dapFit(el, d.rec, L, both), i = d.end === 'end' ? 1 : 0, at = ln + cover + dbStir;
    out[i] = { x: i ? L - at : at, face: i ? L - ln : ln, dn };
  }
  return out;
}

export function placedBars(el, placed, C, ctx, F, opts) {
  const bars = ctx.bars, S = ctx.settings;
  const tieShape = (bar, hook) => { const rc = bend(bar, 'tie').rc; return { rc, tail: hookTail(bar, hook, S.code, 'tie').value + rc * Math.tan(67.5 * Math.PI / 180) }; };
  if (el.kind === 'beam') {
    const { ex, ey, ez, L } = F, c = el.cover, st = bars.get(el.stir.bar), both = (placed.daps?.length || 0) > 1;
    for (const d of placed.daps || []) {
      const r = d.rec, { dn, ln } = dapFit(el, r, L, both), atEnd = d.end === 'end';
      const X = (x) => (atEnd ? L - x : x);
      const P = (x, y, z) => add(add(add(el.a, mul(ex, X(x))), mul(ey, y)), mul(ez, z));
      const nib = bars.get(r.nibBar), han = bars.get(r.hanBar), th = bars.get(r.thBar), tv = bars.get(r.tvBar);
      const yEdge = (db) => Math.max(el.w / 2 - c - st.db - db / 2, 0);
      const dEff = Math.max(dn - c - nib.db / 2, nib.db);
      // nib bars: hooked up at the beam's end, running ext past the notch face
      const far = Math.min(ln + Math.max(r.ext, 0), L - c);
      const hookUp = Math.min(12 * nib.db + bend(nib, 'main').rc, Math.max(dEff - c - nib.db, 0));
      for (const y of r.nibN ? spread(-yEdge(nib.db), yEdge(nib.db), r.nibN) : []) {
        const x = c + nib.db / 2;
        C.add('dap-nib', r.nibBar, hookUp > 0 ? 'L' : 'S', hookUp > 0 ? [P(far, y, -dEff), P(x, y, -dEff), P(x, y, -dEff + hookUp)] : [P(x, y, -dEff), P(far, y, -dEff)], bend(nib, 'main').rc);
      }
      // hanger stirrups in the full depth, about their centroid and never in the nib
      if (r.hanN) {
        const pitch = Math.max(2 * han.db + 25, 45), lo = ln + c + han.db / 2;
        const first = Math.max(r.xb + r.a - pitch * (r.hanN - 1) / 2, lo);
        const { rc, tail } = tieShape(han, 135);
        const full = el.w - 2 * c - han.db, hc = el.h - 2 * c - han.db, legs = Math.max(r.hanLegs, 1);
        for (let i = 0; i < r.hanN; i++) {
          const x = first + i * pitch;
          for (let k = 0; k < Math.floor(legs / 2); k++) C.add('dap-hanger', r.hanBar, 'T', closedTie(P(x, 0, -el.h / 2), ex, ey, ez, Math.max(full - k * 4 * han.db, 3 * han.db), hc, tail, han.db), rc);
          if (legs % 2) C.add('dap-hanger', r.hanBar, 'S', [P(x, 0, -c - han.db / 2), P(x, 0, -el.h + c + han.db / 2)], rc);
        }
      }
      // level ties: U-bars closed at the beam's end, above the nib bars
      for (let i = 0; i < r.thN; i++) {
        const z = -dEff + (i + 1) * (dEff * 2 / 3) / r.thN;
        const y = Math.max(yEdge(th.db) - th.db, th.db), x0 = c + th.db / 2, x1 = Math.min(ln + dEff, L - c);
        C.add('dap-htie', r.thBar, 'U', [P(x1, y, z), P(x0, y, z), P(x0, -y, z), P(x1, -y, z)], bend(th, 'main').rc);
      }
      // upright ties in the nib
      if (r.tvN) {
        const { rc, tail } = tieShape(tv, 135);
        const x1 = Math.max(ln - c - tv.db / 2, c + tv.db), x0 = c + nib.db + tv.db;
        for (const x of spread(Math.min(x0, x1), x1, r.tvN)) C.add('dap-vtie', r.tvBar, 'T', closedTie(P(x, 0, -dn / 2), ex, ey, ez, el.w - 2 * c - tv.db, Math.max(dn - 2 * c - tv.db, 3 * tv.db), tail, tv.db), rc);
      }
    }
  } else if (el.kind === 'column') {
    const c0 = el.cover, colTie = bars.get(el.ties.bar);
    for (const cb of placed.corbels || []) {
      const r = cb.rec, { zt, h1 } = corbelFit(el, r, cb.z), f = faceFrame(el, cb.face, F);
      const main = bars.get(r.mainBar), tie = bars.get(r.tieBar), cc = r.cover;
      // u from the column face, outward; negative goes into the column
      const P = (u, s, z) => add(add(add(f.o, mul(f.n, f.half + u)), mul(f.s, s)), [0, 0, z]);
      const back = -(2 * f.half - c0 - colTie.db - main.db / 2), front = Math.max(r.proj - cc - main.db / 2, 0);
      const zm = zt - cc - main.db / 2;
      const half = Math.max(Math.min(r.bw, f.width - 2 * c0 - 2 * colTie.db) / 2 - tie.db - main.db / 2, 0);
      const down = Math.min(12 * main.db + bend(main, 'main').rc, Math.max(zm - el.z0 - c0, 0));
      for (const s of r.mainN ? spread(-half, half, r.mainN) : []) {
        C.add('cb-main', r.mainBar, down > 0 ? 'L' : 'S', down > 0 ? [P(front, s, zm), P(back, s, zm), P(back, s, zm - down)] : [P(front, s, zm), P(back, s, zm)], bend(main, 'main').rc);
      }
      // the framing bar across the front, under the main bars
      if (half > 0) C.add('cb-frame', r.mainBar, 'S', [P(front - main.db / 2, -half, zm - main.db), P(front - main.db / 2, half, zm - main.db)], bend(main, 'main').rc);
      // closed ties over the upper two thirds of d below the main bars
      const d = r.h - cc - main.db / 2, { rc, tail } = tieShape(tie, 135);
      for (let i = 0; i < r.tieN; i++) {
        const z = zm - (i + 1) * (d * 2 / 3) / Math.max(r.tieN, 1);
        const below = zt - z, lim = below <= h1 || r.h <= h1 ? r.proj : r.proj * clamp((r.h - below) / (r.h - h1), 0, 1);
        const uf = Math.max(lim - cc - tie.db / 2, 0), ub = back - tie.db / 2 + main.db / 2;
        const across = Math.max(2 * half + main.db + tie.db, 3 * tie.db);
        C.add('cb-tie', r.tieBar, 'T', closedTie(P((uf + ub) / 2, 0, z), [0, 0, 1], f.n, f.s, uf - ub, across, tail, tie.db), rc);
      }
    }
  }
  if (opts) opts.done = true;
}

/**
 * Does this dapped end sit on this corbel? The nib's bearing (xb from the beam end, at the underside of the nib) against the corbel's pad
 * (av from the column face). along / across are the offsets in plan, dz the difference in level.
 */
export function seatOf(beam, F, dap, column, G, corbel) {
  const r = dap.rec, q = corbel.rec, atEnd = dap.end === 'end';
  const { dn } = dapFit(beam, r, F.L, false);
  const bearing = add(add(beam.a, mul(F.ex, atEnd ? F.L - r.xb : r.xb)), mul(F.ez, -dn));
  const f = faceFrame(column, corbel.face, G);
  const rel = sub(bearing, add(f.o, mul(f.n, f.half)));
  const u = dot(rel, f.n), across = dot(rel, f.s), dz = bearing[2] - corbel.z;
  const along = u - q.av;
  const tied = Math.abs(along) <= q.bl / 2 && Math.abs(across) <= q.bb / 2 && Math.abs(dz) <= SEAT_Z;
  // the nib's plate runs xb ± bl/2 along the beam, which lies along the face's normal
  const overhang = Math.max(Math.abs(along) + r.bl / 2 - q.bl / 2, 0) * (Math.abs(dot(F.ex, f.n)) > 0.7 ? 1 : 0);
  const narrow = beam.w > q.bb + 0.5;
  return { tied, along, across, dz, overhang: tied ? overhang : 0, narrow: tied && narrow, at: bearing };
}
