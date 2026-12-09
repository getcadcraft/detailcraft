#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-ifc-curves.mjs — IFC B-spline curves (ifc/geo-curve.js sampleBSpline) against a plain Cox–de Boor reference
 * written here (no shared code): clamped, double, triple and close knots, very large knot values, an unclamped (periodic-style)
 * knot vector, each plain and rational. Every sample, the end point included, must be the curve's own point. Up to 0.13 an
 * unclamped curve's last point was snapped to its last control point, drawing a false segment out to it.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', 'dev');
const { sampleBSpline } = await import(pathToFileURL(path.join(APP, 'ifc/geo-curve.js')).href);

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
console.log('\nIFC B-spline curves');

function N(i, p, u, U, endSpan) {
  if (p === 0) return (U[i] <= u && u < U[i + 1]) || (i === endSpan && u === U[i + 1]) ? 1 : 0;
  const a = U[i + p] - U[i], b = U[i + p + 1] - U[i + 1];
  return (a ? (u - U[i]) / a * N(i, p - 1, u, U, endSpan) : 0) + (b ? (U[i + p + 1] - u) / b * N(i + 1, p - 1, u, U, endSpan) : 0);
}
function ref(p, P, U, w, u) {
  let endSpan = -1;   // only at the domain's end does the last non-empty span close on its right (half-open spans elsewhere)
  if (u >= U[P.length]) for (let i = 0; i < P.length; i++) if (U[i] < U[i + 1]) endSpan = i;
  const s = [0, 0, 0, 0];
  for (let i = 0; i < P.length; i++) { const b = N(i, p, u, U, endSpan) * (w ? w[i] : 1); for (let k = 0; k < 3; k++) s[k] += b * P[i][k]; s[3] += b; }
  return [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const p = 3, P = [[0, 0, 0], [10, 12, 1], [20, -8, 2], [30, 15, 0], [40, -5, 3], [50, 10, 1], [60, -12, 2], [70, 4, 0]], n = P.length;
const W = [1, 0.5, 2, 1, 1, 3, 0.7, 1];
const CASES = {
  'clamped uniform': [0, 0, 0, 0, 1, 2, 3, 4, 5, 5, 5, 5],
  'interior double knot': [0, 0, 0, 0, 1, 2, 2, 3, 4, 4, 4, 4],
  'interior triple knot (corner)': [0, 0, 0, 0, 1, 2, 2, 2, 3, 3, 3, 3],
  'interior knot p + 1 times (break)': [0, 0, 0, 0, 2, 2, 2, 2, 3, 3, 3, 3],
  'close knots': [0, 0, 0, 0, 0.1, 0.1000001, 3, 7, 8, 8, 8, 8],
  'large knot values': [0, 0, 0, 0, 1e6, 2e6, 3e6, 4e6, 5e6, 5e6, 5e6, 5e6],
  'unclamped (periodic-style)': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  'unclamped at the end only': [0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8],
};
for (const [name, U] of Object.entries(CASES)) {
  for (const w of [null, W]) {
    const tag = name + (w ? ', rational' : '');
    const out = sampleBSpline(p, P, U, w, 12);
    const spans = [];
    for (let k = p; k < n; k++) if (U[k + 1] > U[k]) spans.push([U[k], U[k + 1]]);
    let worst = 0, j = 0;
    for (const [a, b] of spans) for (let s = 0; s < 12; s++) worst = Math.max(worst, dist(out[j++], ref(p, P, U, w, a + (b - a) * s / 12)));
    const end = dist(out[out.length - 1], ref(p, P, U, w, U[n]));
    ok(out.length === spans.length * 12 + 1, tag + ': 12 samples per non-empty span and the end');
    ok(worst < 1e-9, tag + ': every sample on the curve', worst.toExponential(2));
    ok(end < 1e-9, tag + ': the end point is the curve\'s end', end.toExponential(2));
  }
}
{
  const out = sampleBSpline(p, P, CASES['unclamped (periodic-style)'], null, 12);
  ok(dist(out[out.length - 1], P[n - 1]) > 1, 'unclamped: the end is not snapped to the last control point');
  const cl = sampleBSpline(p, P, CASES['clamped uniform'], null, 12);
  ok(dist(cl[cl.length - 1], P[n - 1]) === 0, 'clamped: the end is exactly the last control point');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
