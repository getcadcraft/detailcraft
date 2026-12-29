/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-prism.js — FX.1358: is a faceted body (IfcFacetedBrep, IfcPolygonalFaceSet) a flat plate? No DOM.
 *
 *   faceReader({ line, ref, val, clsName }) → (item) → faces [[outer, …inner]] of points [x, y, z] in the file's units, or null
 *   prismOf(faces) → { loops: [outer, …inner] on the middle plane, normal, thickness } or null
 * A plate is two equal flat faces, parallel, with every other face square to them and every corner on one of the two.
 * A tapered, bevelled or bent body does not pass and is reported as before. Triangulated meshes are not read.
 */
const MAX_FACES = 4100;

export function faceReader({ line, ref, val, clsName }) {
  const num = (v) => Number(val(v));
  return (item) => {
    const it = item, faces = [];
    if (!it) return null;
    const c = clsName(it);
    if (c === 'IfcFacetedBrep') {
      const shell = line(ref(it.Outer)), list = shell?.CfsFaces || [];
      if (list.length > MAX_FACES) return null;
      for (const f of list) {
        const loops = [];
        for (const br of line(ref(f))?.Bounds || []) {
          const bound = line(ref(br)), poly = line(ref(bound?.Bound));
          if (!poly?.Polygon) return null;
          const pts = poly.Polygon.map((p) => { const q = (line(ref(p))?.Coordinates || []).map(num); return [q[0], q[1], q[2]]; });
          if (clsName(bound) === 'IfcFaceOuterBound') loops.unshift(pts); else loops.push(pts);
        }
        faces.push(loops);
      }
    } else if (c === 'IfcPolygonalFaceSet') {
      const pts = (line(ref(it.Coordinates))?.CoordList || []).map((p) => p.map(num));
      const map = it.PnIndex ? it.PnIndex.map(num) : null;
      const at = (i) => pts[(map ? map[num(i) - 1] : num(i)) - 1];
      const list = it.Faces || [];
      if (list.length > MAX_FACES) return null;
      for (const f of list) {
        const face = line(ref(f));
        if (!face?.CoordIndex) return null;
        faces.push([face.CoordIndex.map(at), ...(face.InnerCoordIndices || []).map((l) => l.map(at))]);
      }
    } else return null;
    return faces.every((f) => f.length && f.every((l) => l.length >= 3 && l.every((p) => p && p.every(Number.isFinite)))) ? faces : null;
  };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Newell's normal of a loop; its length is twice the area. */
function newell(loop) {
  const n = [0, 0, 0];
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
}

export function prismOf(faces) {
  if (!faces || faces.length < 5) return null;
  const info = faces.map((f) => { const n = newell(f[0]), l = Math.hypot(...n); return { f, area: l / 2, n: l ? n.map((v) => v / l) : [0, 0, 0] }; });
  const A = info.reduce((a, b) => (b.area > a.area ? b : a));
  if (!(A.area > 0)) return null;
  const n = A.n, base = dot(n, A.f[0][0]);
  const size = Math.sqrt(A.area), tol = Math.max(1e-9, size * 1e-4);
  const B = info.find((b) => b !== A && dot(b.n, n) < -0.99999 && Math.abs(b.area - A.area) <= A.area * 1e-3);
  if (!B) return null;
  const off = dot(n, B.f[0][0]) - base;
  if (!(Math.abs(off) > tol)) return null;
  const on = (p, d) => Math.abs(dot(n, p) - base - d) <= tol;
  if (!A.f.every((l) => l.every((p) => on(p, 0))) || !B.f.every((l) => l.every((p) => on(p, off)))) return null;
  for (const s of info) {
    if (s === A || s === B) continue;
    if (s.f.length !== 1 || (s.area > 0 && Math.abs(dot(s.n, n)) > 1e-3)) return null;
    if (!s.f[0].every((p) => on(p, 0) || on(p, off))) return null;
  }
  // every edge of the one face has its side: nothing is missing and nothing is extra
  if (info.length - 2 !== A.f.reduce((s, l) => s + l.length, 0)) return null;
  return { loops: A.f.map((l) => l.map((p) => p.map((v, i) => v + n[i] * off / 2))), normal: n, thickness: Math.abs(off) };
}
