/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prep-draw.js — FX.1153 / FX.1154: what a plate's shop drawing and an assembly drawing say about edge preparations and cone holes. No DOM.
 * It only adds display-list items (shop.js's T / P / C helpers) and note lines; the numbers come from prep.js.
 *   edgeMarks   in the plate's face view: a dashed line just inside each prepared edge, a leader and its mark (B1-G1)
 *   coneMarks   in the plate's face view: the large circle of each cone hole (solid when it opens to the viewed face, dashed when it opens behind), its mark (B1-C1)
 *   prepBlock   a groove sketch of the first preparation and one row per preparation and cone hole
 *   coneLines   hole schedule lines for the cone holes, counted by diameter
 *   assemblyNotes  note lines for an assembly sheet: each part's preparations and cone holes with the part mark
 */
import { t } from './i18n.js';
import { partPreps, partCones, prepText, coneText, prepMark, coneMark, isDouble, coneDepth } from './prep.js';
import { ftin, sizeText, tenthText, unitText } from './sheet-units.js';

const f1 = (v) => String(Math.round(v * 10) / 10 + 0);

/** Dashed line inside each prepared edge with a leader and the mark, in the face view. ex(x) and ey(y) give paper mm. */
export function edgeMarks({ part, mark, ex, ey, T, P }) {
  for (const g of partPreps(part)) {
    const a = [ex(g.a[0]), ey(g.a[1])], b = [ex(g.b[0]), ey(g.b[1])];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const n = [dy / len, -dx / len];   // outward for a counter-clockwise contour
    const off = (p, d) => [p[0] - n[0] * d, p[1] - n[1] * d];
    P([off(a, 1.3), off(b, 1.3)], { w: 0.18, dash: [1.5, 1] });
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = [mid[0] - n[0] * 3.2, mid[1] - n[1] * 3.2];   // the mark sits inside the plate, under the dashed line
    T(prepMark(mark, g.n), q[0] + (n[0] < -0.3 ? 0.6 : n[0] > 0.3 ? -0.6 : 0), q[1] - 0.7, 2, { bold: true, align: n[0] < -0.3 ? 'left' : n[0] > 0.3 ? 'right' : 'center' });
  }
}

/** The large circle of every cone hole in the face view. rs = paper mm per model mm across the hole (the view's scale). */
export function coneMarks({ part, mark, ex, ey, rs, C, T }) {
  for (const h of partCones(part)) {
    if (h.face !== 'plate' && h.face !== 'web') continue;   // drawn where the hole itself is drawn as a circle
    const r = Math.max(0.9, h.cone.D / 2 * rs);
    C([ex(h.x), ey(h.y)], r, h.cone.side === 'far' ? { w: 0.2, dash: [1.5, 1] } : { w: 0.25 });
    T(coneMark(mark, h.n), ex(h.x) + r + 1, ey(h.y) + r * 0.6, 1.8, { bold: true });
  }
}

/** Hole schedule lines for cone holes: [text]. */
export function coneLines(part) {
  const groups = new Map();
  for (const h of partCones(part)) { const k = [h.d, h.cone.D, h.cone.angle, h.cone.side].join('|'); groups.set(k, (groups.get(k) || 0) + 1); }
  return [...groups].map(([k, n]) => { const [d, D, angle, side] = k.split('|').map((v, i) => (i === 3 ? v : Number(v))); return t('shopdwg.cone.group', { n, d: tenthText(d), D: tenthText(D), angle: f1(angle), depth: tenthText(coneDepth(d, { D, angle })), side: t('prep.side.' + side) }); });
}

/** The groove sketch of one preparation: the plate's edge in section, plate to the right, near face up. Origin (x, y) = the edge at the plate's middle. */
function sketch(g, x, y, { T, P }) {
  const tk = g.tk, geo = g.geo, two = geo.two;
  const run = geo.run;
  const sc = Math.min(15 / tk, 2.5, 22 / (run + 6));
  const W = run + 6, near = g.side !== 'far';
  const X = (v) => x + v * sc, Y = (v) => y + v * sc;
  const h = tk / 2;
  let pts;
  if (two) pts = [[0, -h + geo.depth], [0, h - geo.depth], [run, h], [W, h], [W, -h], [run, -h]];
  else if (near) pts = [[0, -h], [0, -h + geo.land], [run, h], [W, h], [W, -h]];
  else pts = [[0, h], [0, h - geo.land], [run, -h], [W, -h], [W, h]];
  P(pts.map(([u, v]) => [X(u), Y(v)]), { w: 0.4, closed: true });
  if (g.gap > 0) { P([[X(-g.gap), Y(-h)], [X(-g.gap), Y(h)]], { w: 0.15, dash: [1.5, 1] }); T(t('shopdwg.prep.gap', { gap: tenthText(g.gap) }), X(-g.gap) - 0.8, Y(-h) - 3.2, 1.8, { align: 'right' }); }
  T(t('shopdwg.prep.angle', { angle: f1(g.angle) }), X(run) + 1, Y(near || two ? h : -h) + (near || two ? 1.2 : -3), 1.8);
  T(t('shopdwg.prep.land', { land: tenthText(geo.land) }), X(W) + 1.2, Y(0) - 0.6, 1.8);
  return Math.max(tk * sc, 12);
}

/** A member's ends whose flanges a connection's groove weld has beveled (build.js endBevels): a row each. */
export function endBevelRows(part) {
  return ['start', 'end'].filter((e) => part.endBevels?.[e]).map((e) => {
    const g = part.endBevels[e], depth = g.depth ? t('shopdwg.bevel.depth', { s: tenthText(g.depth) }) : '';
    return t('shopdwg.bevel.row', { x: tenthText(e === 'start' ? 0 : part.length), text: g.angle ? t(g.double ? 'shopdwg.bevel.double' : 'shopdwg.bevel.single', { angle: f1(g.angle), depth }) : t('shopdwg.bevel.wps') });
  });
}

/** How tall the block is, in paper mm (so a sheet can put it above its title block). */
export function prepBlockHeight(part) {
  const n = partPreps(part).length + partCones(part).length;
  return n ? 4.5 + Math.max(partPreps(part).length ? 30 : 0, 3.6 * (n + 1)) : 0;
}

/** The block: heading, the sketch of the first preparation, a row for each preparation and each cone hole. → the y under it. Stops above minY. */
export function prepBlock({ part, mark, T, P, x, y, minY = 14 }) {
  const preps = partPreps(part), cones = partCones(part);
  if (!preps.length && !cones.length) return y;
  T(t('shopdwg.prep.title'), x, y, 2.8, { bold: true });
  let ty = y - 4.5, tx = x;
  if (preps.length) {
    const hh = sketch(preps[0], x + 24, ty - 9, { T, P });
    tx = x + 62;
    T(t('shopdwg.prep.sketch', { mark: prepMark(mark, preps[0].n) }), x + 24, ty - 9 - hh / 2 - 4.5, 1.8);
  }
  const rows = [
    ...preps.map((g) => t('shopdwg.prep.row', { mark: prepMark(mark, g.n), edge: g.edge + 1, len: tenthText(g.len), text: prepText(g) })),
    ...cones.map((h) => t('shopdwg.cone.row', { mark: coneMark(mark, h.n), text: coneText(h.d, h.cone) })),
  ];
  let shown = 0;
  for (const r of rows) {
    if (ty - 3.6 < minY) break;
    ty -= 3.6; T(r, tx, ty, 2); shown++;
  }
  if (shown < rows.length) { ty -= 3.6; T(t('shopdwg.prep.more', { n: rows.length - shown }), tx, ty, 2); }
  return Math.min(ty, y - 4.5 - (preps.length ? 28 : 0));
}

/** Note lines for an assembly drawing: every part of the assembly with a preparation or cone hole. parts = [{ part, mark }]. */
export function assemblyNotes(parts) {
  const out = [];
  for (const { part, mark } of parts) {
    for (const g of partPreps(part)) out.push(t('sheet.prep', { mark: prepMark(mark, g.n), part: mark, edge: g.edge + 1, text: prepText(g) }));
    for (const h of partCones(part)) out.push(t('sheet.cone', { mark: coneMark(mark, h.n), part: mark, text: coneText(h.d, h.cone) }));
    for (const text of endBevelRows(part)) out.push(t('sheet.bevel', { part: mark, text }));
  }
  return out;
}
