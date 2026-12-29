/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — check ids and codes; the words come from the app's language file (rc.chk.*) */
/**
 * placed-rc.js — which dapped ends and corbels stand on which concrete member (MW.1506), and what the member's problem list says about them.
 * No DOM. The geometry is rc/placed.js; the records and their checks are dapped.js and corbel.js.
 *
 *   placedOf(state) → Map(element id → { daps: [{ end, rec }], corbels: [{ face, z, rec }] })   records with the member's sizes in
 *   placedChecks(items, placed, bars, frames) → seats [{ beam, dap, column, corbel, seat }]      adds checks to the items
 */
import { hosted, seatOf, faceFrame } from './rc/placed.js';
import { checkDapped } from './dapped.js';
import { checkCorbel } from './corbel.js';

export function placedOf(state) {
  const map = new Map(), els = new Map((state.rc?.elements || []).map((e) => [e.id, e]));
  const at = (id) => { if (!map.has(id)) map.set(id, { daps: [], corbels: [] }); return map.get(id); };
  for (const r of state.dappedEnds || []) {
    const el = r.host && els.get(r.host.el);
    if (!el || el.kind !== 'beam' || at(el.id).daps.some((d) => d.end === r.host.end)) continue;
    at(el.id).daps.push({ end: r.host.end, rec: hosted(r, el, 'dap') });
  }
  for (const r of state.corbels || []) {
    const el = r.host && els.get(r.host.el);
    if (!el || el.kind !== 'column') continue;
    at(el.id).corbels.push({ face: r.host.face, z: r.host.z, rec: hosted(r, el, 'corbel') });
  }
  return map;
}

/** The column faces a dapped end's nib is over, nearest first: where a corbel would take it. → [{ face, z }] */
export function nibsOver(state, placed, column, corbel, { beamFrame, columnFrame }) {
  const out = [];
  for (const beam of state.rc?.elements || []) {
    for (const d of placed.get(beam.id)?.daps || []) {
      for (let face = 0; face < 4; face++) {
        const s = seatOf(beam, beamFrame(beam), d, column, columnFrame(column), { face, z: 0, rec: corbel });
        if (Math.abs(s.along) <= corbel.bl / 2 + 1 && Math.abs(s.across) <= corbel.bb / 2 && s.dz > column.z0 && s.dz <= column.z1 + 1) out.push({ face, z: s.dz, off: Math.abs(s.along) });
      }
    }
  }
  return out.sort((a, b) => a.off - b.off);
}

const fail = (id, code, vars, severity = 'warning', clause = '') => ({ id, code, clause, status: 'fail', severity, vars });

/** Member bars that run along `dir` as [{ p0, p1, db, role }]. */
function straight(groups, bars, filter) {
  const out = [];
  for (const g of groups) if (filter(g.role)) for (const pts of g.polys) for (let i = 1; i < pts.length; i++) out.push({ a: pts[i - 1], b: pts[i], db: bars.get(g.bar).db, role: g.role });
  return out;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function placedChecks(items, placed, bars, { beamFrame, columnFrame }) {
  const seats = [];
  for (const it of items) {
    const p = placed.get(it.el.id);
    if (!p) continue;
    for (const d of p.daps) {
      const bad = checkDapped(d.rec), list = [...bad.checks, ...bad.limits].filter((c) => c.status === 'fail');
      if (list.length) it.checks.push({ ...fail('dap:' + d.rec.id, 'dap-check', { name: d.rec.name, n: list.length }, 'error'), tab: 'dapped', rec: d.rec.id });
    }
    for (const c of p.corbels) {
      const list = checkCorbel(c.rec).checks.filter((x) => x.status === 'fail');
      if (list.length) it.checks.push({ ...fail('corbel:' + c.rec.id, 'corbel-check', { name: c.rec.name, n: list.length }, 'error'), tab: 'corbel', rec: c.rec.id });
    }
    // the placed bars against the member's own: parallel bars closer than allowed are listed, not moved
    const groups = it.res.groups, mine = groups.filter((g) => /^(dap|cb)-/.test(g.role));
    if (it.el.kind === 'beam' && p.daps.length) {
      const F = beamFrame(it.el), yz = (q) => [dot(sub(q, it.el.a), F.ey), dot(sub(q, it.el.a), F.ez)];
      const along = (s) => { const v = sub(s.b, s.a); return Math.abs(dot(v, F.ex)) > 0.99 * Math.hypot(...v); };
      const own = straight(groups, bars, (r) => /^(top|bot|skin)/.test(r)).filter(along);
      let hits = 0;
      for (const s of straight(mine, bars, (r) => r === 'dap-nib').filter(along)) {
        const [y, z] = yz(s.a), xs = [dot(sub(s.a, it.el.a), F.ex), dot(sub(s.b, it.el.a), F.ex)].sort((a, b) => a - b);
        if (own.some((o) => { const [oy, oz] = yz(o.a), ox = [dot(sub(o.a, it.el.a), F.ex), dot(sub(o.b, it.el.a), F.ex)].sort((a, b) => a - b); return ox[0] < xs[1] && xs[0] < ox[1] && Math.hypot(oy - y, oz - z) < (s.db + o.db) / 2 - 1; })) hits++;
      }
      if (hits) it.checks.push(fail('placed-hit', 'placed-hit', { n: hits }));
      for (const d of p.daps) {
        const db = bars.get(d.rec.nibBar).db, n = d.rec.nibN, clear = n > 1 ? (it.el.w - 2 * it.el.cover - 2 * bars.get(it.el.stir.bar).db - n * db) / (n - 1) : Infinity;
        if (clear < Math.max(25, db)) it.checks.push(fail('placed-clear:' + d.rec.id, 'placed-clear', { name: d.rec.name, found: Math.round(clear), min: Math.round(Math.max(25, db)) }));
      }
    } else if (it.el.kind === 'column' && p.corbels.length) {
      const own = straight(groups, bars, (r) => r === 'long');
      for (const c of p.corbels) {
        const G = columnFrame(it.el), f = faceFrame(it.el, c.face, G), s = (q) => dot(sub(q, f.o), f.s), db = bars.get(c.rec.mainBar).db;
        const main = mine.filter((g) => g.role === 'cb-main' && g.bar === c.rec.mainBar).flatMap((g) => g.polys).filter((pts) => Math.abs(dot(sub(pts[0], f.o), f.n) - f.half - Math.max(c.rec.proj - c.rec.cover - db / 2, 0)) < 1);
        const hits = main.filter((pts) => own.some((o) => Math.abs(s(o.a) - s(pts[0])) < (db + o.db) / 2 - 1)).length;
        if (hits) it.checks.push(fail('placed-hit:' + c.rec.id, 'placed-hit', { n: hits }));
        const n = c.rec.mainN, clear = n > 1 && main.length > 1 ? (Math.abs(s(main[main.length - 1][0]) - s(main[0][0])) - (main.length - 1) * db) / (main.length - 1) : Infinity;
        if (clear < Math.max(25, db)) it.checks.push(fail('placed-clear:' + c.rec.id, 'placed-clear', { name: c.rec.name, found: Math.round(clear), min: Math.round(Math.max(25, db)) }));
      }
    }
  }
  // seats: a dapped end lying on a corbel's pad
  for (const beam of items) {
    for (const d of placed.get(beam.el.id)?.daps || []) {
      for (const col of items) {
        for (const c of placed.get(col.el.id)?.corbels || []) {
          const seat = seatOf(beam.el, beamFrame(beam.el), d, col.el, columnFrame(col.el), c);
          if (!seat.tied) continue;
          seats.push({ beam: beam.el.id, dap: d.rec.id, column: col.el.id, corbel: c.rec.id, seat });
          if (seat.narrow) col.checks.push(fail('seat-width:' + c.rec.id, 'seat-width', { bw: Math.round(beam.el.w), bb: Math.round(c.rec.bb) }));
          if (seat.overhang > 0.5) col.checks.push(fail('seat-over:' + c.rec.id, 'seat-over', { over: Math.round(seat.overhang) }));
        }
      }
    }
  }
  return seats;
}
