/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-outline.js — the 2D curves of an IFC profile as loops [[x, y, bulge?]] in the file's units (FX.852). No DOM.
 *
 *   curveReader({ line, ref, val, clsName, angle }) → (curveId) → { loop } | { circle: { c: [x, y], r } } | null
 * Reads IfcPolyline, IfcIndexedPolyCurve (line and three-point arc segments), IfcCircle, and IfcCompositeCurve made of
 * polylines, indexed curves and trimmed lines or circles. `angle` is what one plane angle unit of the file is in radians.
 * An arc of more than half a turn comes back as two. Anything else gives null (the importer says why).
 */
import { bulgeThrough } from './plate.js';

export function curveReader({ line, ref, val, clsName, angle = 1 }) {
  const point = (id) => { const c = (line(id)?.Coordinates || []).map((v) => Number(val(v))); return [c[0] || 0, c[1] || 0]; };
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6 * Math.max(1, Math.abs(a[0]), Math.abs(a[1]));

  /** An open run: [[x, y, bulge of the edge that leaves it], …, [last x, last y]]. */
  function run(id, depth = 0) {
    const cv = line(id);
    if (!cv || depth > 4) return null;
    const c = clsName(cv);
    if (c === 'IfcPolyline') return (cv.Points || []).map((p) => point(ref(p)));
    if (c === 'IfcIndexedPolyCurve') {
      const list = line(ref(cv.Points));
      const pts = (list?.CoordList || []).map((p) => [Number(val(p[0])), Number(val(p[1]))]);
      if (!cv.Segments) return pts;
      const out = [];
      const put = (i, b = 0) => { const p = pts[i - 1]; if (!p) return false; const last = out[out.length - 1]; if (last && same(last, p)) { if (b) last[2] = b; } else out.push(b ? [p[0], p[1], b] : [p[0], p[1]]); return true; };
      for (const s of cv.Segments) {
        const ix = (s.value || []).map((v) => Number(val(v)));
        if (/ARC/i.test(s.name || s.constructor?.name || '')) {
          const [a, m, b] = ix.map((i) => pts[i - 1]);
          if (!a || !m || !b) return null;
          const k = bulgeThrough(a, m, b);
          if (Math.abs(k) <= 1) { if (!put(ix[0], k) || !put(ix[2])) return null; }
          else if (!put(ix[0], bulgeHalf(k)) || !put(ix[1], bulgeHalf(k)) || !put(ix[2])) return null;   // more than half a turn: two arcs through the middle point
        } else for (const i of ix) if (!put(i)) return null;
      }
      return out;
    }
    if (c === 'IfcTrimmedCurve') return trimmed(cv);
    if (c === 'IfcCompositeCurve') {
      const out = [];
      for (const s of cv.Segments || []) {
        const seg = line(ref(s));
        let part = seg ? run(ref(seg.ParentCurve), depth + 1) : null;
        if (!part || part.length < 2) return null;
        const sense = seg.SameSense;
        if (sense === false || val(sense) === false || val(sense) === 'F') part = reverseRun(part);
        if (out.length) {
          const last = out[out.length - 1];
          if (!same(last, part[0])) return null;                     // a gap: not one closed outline
          if (part[0][2]) last[2] = part[0][2];
          part = part.slice(1);
        }
        out.push(...part.map((p) => p.slice()));
      }
      return out;
    }
    return null;
  }
  const bulgeHalf = (k) => Math.tan(Math.atan(k) / 2);        // half the sweep, each side of the middle point
  const reverseRun = (r) => r.map((p, i) => r[r.length - 1 - i]).map((p, i) => { const k = i < r.length - 1 ? r[r.length - 2 - i][2] || 0 : 0; return k ? [p[0], p[1], -k] : [p[0], p[1]]; });

  function trimmed(cv) {
    const basis = line(ref(cv.BasisCurve));
    if (!basis) return null;
    const pick = (list) => {
      let pt = null, par = null;
      for (const x of list || []) { if (x && x.type === 5) pt = point(x.value); else if (x !== null && x !== undefined) par = Number(val(x)); }
      return { pt, par };
    };
    const t1 = pick(cv.Trim1), t2 = pick(cv.Trim2);
    const s = cv.SenseAgreement, agree = !(s === false || val(s) === false || val(s) === 'F');
    if (clsName(basis) === 'IfcLine') {
      if (!t1.pt || !t2.pt) return null;
      return [t1.pt, t2.pt];
    }
    if (clsName(basis) !== 'IfcCircle') return null;
    const place = line(ref(basis.Position)), c = point(ref(place.Location)), r = Number(val(basis.Radius));
    const d = place.RefDirection ? (line(ref(place.RefDirection))?.DirectionRatios || []).map((v) => Number(val(v))) : [1, 0];
    const a0 = Math.atan2(d[1] || 0, d[0] ?? 1);
    const ang = (t) => (t.par !== null ? a0 + t.par * angle : Math.atan2(t.pt[1] - c[1], t.pt[0] - c[0]));
    if ((t1.par === null && !t1.pt) || (t2.par === null && !t2.pt)) return null;
    const from = ang(t1);
    let sweep = ((ang(t2) - from) * (agree ? 1 : -1)) % (2 * Math.PI);
    if (sweep <= 1e-9) sweep += 2 * Math.PI;
    sweep *= agree ? 1 : -1;
    const n = Math.max(1, Math.ceil(Math.abs(sweep) / Math.PI - 1e-9)), k = Math.tan(sweep / n / 4);
    const at = (t) => [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)];
    const out = [];
    for (let i = 0; i < n; i++) out.push([...at(from + sweep * i / n), k]);
    out.push(at(from + sweep));
    return out;
  }

  return (id) => {
    const cv = line(id);
    if (!cv) return null;
    if (clsName(cv) === 'IfcCircle') {
      const place = line(ref(cv.Position));
      return { circle: { c: point(ref(place.Location)), r: Number(val(cv.Radius)) } };
    }
    const r = run(id);
    if (!r || r.length < 2 || r.flat().some((v) => !Number.isFinite(v))) return null;
    if (same(r[0], r[r.length - 1])) r.pop();                        // closed: the last point is the first again
    return { loop: r };
  };
}
