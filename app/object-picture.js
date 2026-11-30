/* SPDX-License-Identifier: Apache-2.0 */
/**
 * object-picture.js: a Library object's plan drawing as a reference picture (0.12 PO.3, My objects in DetailCraft). DetailCraft has no 2D library
 * symbols of its own, so the object comes in the way a copied area of a sheet does (picture.js): a PNG lying flat on a level, at the object's own
 * size (its plan is in mm, so mmPerPx is exact: the longest side of the drawing is `maxPx` pixels and as many mm as the plan says).
 *   itemPlanBounds(item) → { minX, minY, maxX, maxY } | null          of the plan's lines, circles, arcs and polylines (bulges included)
 *   objectPicture(item, { maxPx }) → { picture (no id/hash/x/y/z), px, mmPerPx, src, widthMm, heightMm } | null     (needs a canvas)
 * Plan entities as the library item format 1 has them (docs/LIBRARY-SPEC.md § 1): line, circle, arc (degrees), poly with bulges; the rest is left out.
 */
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

/** One entity as polylines of [x, y] points (arcs sampled every few degrees). */
function strokes(e) {
  const out = [];
  const arc = (cx, cy, r, a0, a1) => { const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 36))); const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };
  if (!e || typeof e !== 'object') return out;
  if (e.type === 'line' && [e.x1, e.y1, e.x2, e.y2].every(fin)) out.push([[e.x1, e.y1], [e.x2, e.y2]]);
  else if (e.type === 'circle' && [e.x, e.y, e.r].every(fin) && e.r > 0) out.push(arc(e.x, e.y, e.r, 0, 2 * Math.PI));
  else if (e.type === 'arc' && [e.x, e.y, e.r, e.a0, e.a1].every(fin) && e.r > 0) { let a1 = e.a1 * Math.PI / 180; const a0 = e.a0 * Math.PI / 180; while (a1 <= a0) a1 += 2 * Math.PI; out.push(arc(e.x, e.y, e.r, a0, a1)); }
  else if (e.type === 'poly' && Array.isArray(e.pts)) {
    const pts = e.pts.filter((p) => Array.isArray(p) && fin(p[0]) && fin(p[1])), run = [];
    const n = e.closed ? pts.length : pts.length - 1;
    if (pts.length) run.push([pts[0][0], pts[0][1]]);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], b = fin(p[2]) ? p[2] : 0;
      if (b) {   // a bulge b = tan(angle / 4): the arc from p to q
        const ang = 4 * Math.atan(b), ch = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (ch > 0 && Math.abs(ang) > 1e-9) {
          const r = ch / (2 * Math.sin(Math.abs(ang) / 2)), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, h = r * Math.cos(ang / 2);
          const nx = -(q[1] - p[1]) / ch, ny = (q[0] - p[0]) / ch, cx = mx + nx * h * Math.sign(ang), cy = my + ny * h * Math.sign(ang);
          const a0 = Math.atan2(p[1] - cy, p[0] - cx);
          const n2 = Math.max(4, Math.ceil(Math.abs(ang) / (Math.PI / 36)));
          for (let k = 1; k <= n2; k++) { const a = a0 + ang * k / n2; run.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
          continue;
        }
      }
      run.push([q[0], q[1]]);
    }
    if (run.length > 1) out.push(run);
  }
  return out;
}

export function itemPlanBounds(item) {
  const ents = item && item.plan && Array.isArray(item.plan.entities) ? item.plan.entities.slice(0, 20000) : [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const e of ents) for (const s of strokes(e)) for (const [x, y] of s) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  return Number.isFinite(minX) && maxX - minX + (maxY - minY) > 0 ? { minX, minY, maxX, maxY } : null;
}

export function objectPicture(item, { maxPx = 1200, doc = document } = {}) {
  const b = itemPlanBounds(item);
  if (!b) return null;
  const w = Math.max(b.maxX - b.minX, 1e-6), h = Math.max(b.maxY - b.minY, 1e-6), pad = 8;
  const k = (maxPx - 2 * pad) / Math.max(w, h);   // px per mm
  const pw = Math.max(1, Math.ceil(w * k + 2 * pad)), ph = Math.max(1, Math.ceil(h * k + 2 * pad));
  const c = doc.createElement('canvas'); c.width = pw; c.height = ph;
  const g = c.getContext('2d'); if (!g) return null;
  g.strokeStyle = '#111111'; g.lineWidth = 2; g.lineJoin = 'round'; g.lineCap = 'round';
  for (const e of item.plan.entities.slice(0, 20000)) for (const s of strokes(e)) {
    g.beginPath();
    s.forEach(([x, y], i) => { const X = pad + (x - b.minX) * k, Y = ph - pad - (y - b.minY) * k; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
    g.stroke();
  }
  const src = c.toDataURL('image/png');
  if (src.length > 3 * 1024 * 1024) return null;
  return { src, px: [pw, ph], mmPerPx: 1 / k, widthMm: pw / k, heightMm: ph / k, bounds: b };
}
