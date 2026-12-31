#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The labels of a sheet and the nodes of the analysis model look only at what is near (cells.js): the same answer as looking at everything, on invented
 *  sheets and frames, and far fewer looks. Looks are counted, no time is measured.
 *  Run: node bin/test-detailcraft-near.mjs */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { sheetBuilder } = await load('drawings.js'), { frameOf, ANALYSIS_DEFAULTS, MERGE_TOL, SPLIT_TOL } = await load('analysis.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x).slice(0, 300) : '')); } };
let seed = 5; const rnd = (n) => (seed = (seed * 48271) % 2147483647) / 2147483647 * n;
let looks = 0;
/** The same points or box, counting how often its first figure is read. */
const counted = (o, k) => { const v = o[k]; Object.defineProperty(o, k, { get: () => { looks++; return v; }, enumerable: true }); return o; };

// ---- a label's place on a sheet, the plain way ----
const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
function crosses(p, q, b) {
  let t0 = 0, t1 = 1;
  for (const [v, d, lo, hi] of [[p[0], q[0] - p[0], b.x0, b.x1], [p[1], q[1] - p[1], b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (v <= lo || v >= hi) return false; continue; }
    t0 = Math.max(t0, Math.min((lo - v) / d, (hi - v) / d)); t1 = Math.min(t1, Math.max((lo - v) / d, (hi - v) / d));
  }
  return t1 > t0;
}
const shift = (o, w) => (o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0);
function boxOf(s, x, y, h, o) {
  const w = textWidth(s, h), c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0), d = shift(o, w), P = [[d, -0.25 * h], [d + w, -0.25 * h], [d + w, h], [d, h]].map(([u, v]) => [x + u * c - v * n, y + u * n + v * c]);
  return { x0: Math.min(...P.map((p) => p[0])) - 0.4, x1: Math.max(...P.map((p) => p[0])) + 0.4, y0: Math.min(...P.map((p) => p[1])) - 0.4, y1: Math.max(...P.map((p) => p[1])) + 0.4 };
}
function struck(items, s, x, y, h, o, pad) {
  const w = textWidth(s, h), c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0), d = shift(o, w), b = { x0: d - pad, x1: d + w + pad, y0: -pad, y1: 0.72 * h + pad }, L = ([p, q]) => [(p - x) * c + (q - y) * n, (q - y) * c - (p - x) * n];
  return items.some((it) => {
    if (it.k === 'path') return it.pts.some((p, i) => { const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null); return q && crosses(L(p), L(q), b); });
    if (it.k !== 'circle') return false;
    const q = L(it.c); return Math.hypot(Math.max(b.x0 - q[0], 0, q[0] - b.x1), Math.max(b.y0 - q[1], 0, q[1] - b.y1)) < it.r && Math.hypot(Math.max(q[0] - b.x0, b.x1 - q[0]), Math.max(q[1] - b.y0, b.y1 - q[1])) > it.r;
  });
}
/** → where the label goes: { x, y } and, with a leader, its two ends. On an A3 sheet, inside the drawing's area. */
function place(S, area, s, cands, h, ats) {
  const open = cands.filter(([x, y, o]) => !S.taken.some((t) => meet(t, boxOf(s, x, y, h, o)))), free = open.find(([x, y, o]) => !struck(S.items, s, x, y, h, o, 0));
  const spot = (clear, reach) => {
    for (let r = 5; r <= reach; r += 1.5) for (const at of ats) for (let i = 0; i < 24; i++) {
      const a = (i + 0.5) * Math.PI / 12, end = [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a)], right = end[0] >= at[0], x = end[0] + (right ? 0.6 : -0.6), y = end[1] - 0.36 * h, o = right ? {} : { align: 'right' }, b = boxOf(s, x, y, h, o);
      if (b.x0 < area.x0 || b.x1 > area.x1 || b.y0 < area.y0 || b.y1 > area.y1) continue;
      if (S.taken.some((t) => meet(t, b) || (crosses(at, end, t) && !meet(t, { x0: at[0] - 0.01, x1: at[0] + 0.01, y0: at[1] - 0.01, y1: at[1] + 0.01 })))) continue;
      if (!clear || !struck(S.items, s, x, y, h, o, 0.7)) return { x, y, at, end };
    }
    return null;
  };
  const led = !free && (spot(true, open.length ? 20 : 40) || (open.length ? null : spot(false, 40)));
  if (led) return led;
  const [x, y] = free || open[0] || cands[0]; return { x, y };
}
{
  const AREA = { x0: 15, x1: 405, y0: 58, y1: 270 };   // an A3's, over the title block
  let bad = 0, leaders = 0, n = 0;
  for (let sheet = 0; sheet < 12; sheet++) {
    const S = sheetBuilder(), crowd = sheet % 4, at = () => [30 + rnd(crowd < 2 ? 340 : 120), 40 + rnd(crowd < 2 ? 190 : 90)];
    for (let i = 0; i < 120 * (crowd + 1); i++) {
      const p = at(), a = rnd(4) < 2 ? Math.round(rnd(3)) * Math.PI / 2 : rnd(7), l = rnd(i % 9 ? 30 : 250), q = [p[0] + l * Math.cos(a), p[1] + l * Math.sin(a)];
      if (i % 7 === 0) S.C(p, rnd(6)); else if (i % 5 === 0) S.rect(p[0], p[1], p[0] + rnd(20), p[1] + rnd(9)); else S.P([p, q]);
    }
    for (let i = 0; i < 40; i++) {
      const s = 'B' + Math.ceil(rnd(9999)), p = at(), q = [p[0] + rnd(20), p[1]], rot = [0, 0, Math.PI / 2, 0.6][Math.floor(rnd(4))];
      const cands = [[p[0], p[1] + 1, { align: 'center', rot }], [p[0], p[1] - 3, { align: 'center', rot }], [p[0] + 2, p[1], {}], [p[0] - 2, p[1], { align: 'right' }]];
      const want = place(S, AREA, s, cands, 2.2, [p, q]), from = S.items.length;
      S.labelFree(s, cands, 2.2, [p, q]);
      const got = S.items.slice(from), text = got.find((g) => g.k === 'text'), line = got.find((g) => g.k === 'path');
      n++; if (line) leaders++;
      if (text.x !== want.x || text.y !== want.y || !!line !== !!want.end || (line && JSON.stringify(line.pts) !== JSON.stringify([want.at, want.end]))) bad++;
    }
  }
  ok(!bad && leaders > 40 && n - leaders > 40, 'labels stand where looking at everything puts them', { bad, leaders, n });

  // a full sheet, with no clear place: how often a box or a line is looked at
  const S = sheetBuilder(); let c = 0;
  for (let x = 20; x < 400; x += 5) for (let y = 60; y < 265; y += 5, c++) { S.P([counted([x, y], 0), [x + 4, y + 3]]); S.taken.push(counted({ x0: x, x1: x + 3, y0: y, y1: y + 3 }, 'x0')); }
  S.labelFree('B1', [[200, 160, {}]], 2.2, [[200, 160]]); looks = 0; S.labelFree('B2', [[200, 161, {}]], 2.2, [[200, 161]]);
  ok(looks < 6 * c, 'and few things are looked at', [looks, c]);
}

// ---- the nodes of a frame, the plain way ----
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** → the nodes, and each piece of a member as its two nodes. */
function plain(members, loads) {
  const nodes = [], pieces = [], node = (p) => { let i = nodes.findIndex((n) => dist(n, p) <= MERGE_TOL); if (i < 0) i = nodes.push([...p]) - 1; return i; }, points = [...members.flatMap((m) => [m.start, m.end]), ...loads];
  for (const m of members) {
    const L = dist(m.start, m.end), u = m.end.map((v, i) => (v - m.start[i]) / L), on = (s) => m.start.map((v, i) => v + u[i] * s), cuts = [0, L];
    for (const q of points) { const s = (q[0] - m.start[0]) * u[0] + (q[1] - m.start[1]) * u[1] + (q[2] - m.start[2]) * u[2]; if (s > SPLIT_TOL && s < L - SPLIT_TOL && dist(on(s), q) <= SPLIT_TOL) cuts.push(s); }
    cuts.sort((a, b) => a - b);
    const at = cuts.filter((s, i) => !i || s - cuts[i - 1] > MERGE_TOL); if (L - at[at.length - 1] > MERGE_TOL) at.push(L); else at[at.length - 1] = L;
    for (let k = 0; k + 1 < at.length; k++) { const a = node(k ? on(at[k]) : m.start), b = node(k + 2 === at.length ? m.end : on(at[k + 1])); if (a !== b) pieces.push([a, b]); }
  }
  return { nodes, pieces };
}
const state = (members) => ({ name: 't', members, connections: [], profiles: [], plates: [] });
const mem = (i, type, start, end) => ({ id: 'm' + i, name: 'm' + i, type, profile: 'W12X26', start, end, rotation: 0, material: 'A992' });
{
  let bad = 0, split = 0;
  for (let r = 0; r < 40; r++) {
    // ends on a coarse net and a little off it, some far away or at negative places; beams along, across and slanting
    const off = () => (rnd(3) < 1 ? rnd(5) - 2.5 : 0), far = r % 8 === 7 ? 9e6 : 0, p = () => [Math.floor(rnd(5)) * 1500 - 3000 + off() + far, Math.floor(rnd(4)) * 1500 + off(), Math.floor(rnd(3)) * 3000 + off()];
    const members = Array.from({ length: 40 }, (_, i) => mem(i, ['beam', 'column', 'brace'][i % 3], p(), p())).filter((m) => dist(m.start, m.end) > 1), loads = [p(), p()];
    const A = { ...ANALYSIS_DEFAULTS() }; A.cases = [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 0, loads: loads.map((at) => ({ type: 'node', at, F: [0, 0, -1, 0, 0, 0] })) }];
    const { model } = frameOf(state(members), A), w = plain(members, loads), ix = new Map(model.nodes.map((n, i) => [n.id, i]));
    if (JSON.stringify([model.nodes.map((n) => [n.x, n.y, n.z]), model.members.map((q) => [ix.get(q.i), ix.get(q.j)])]) !== JSON.stringify([w.nodes, w.pieces])) bad++;
    split += w.pieces.length - members.length;
  }
  ok(!bad && split > 200, 'the same nodes and pieces', { bad, split });
  const count = (n) => {
    const members = []; for (let i = 0; i < n; i++) for (let j = 0; j < 10; j++) members.push(mem(i * 10 + j, 'beam', counted([i * 6000, j * 6000, 0], 0), counted([i * 6000 + 6000, j * 6000, 0], 0)));
    looks = 0; frameOf(state(members)); return looks / members.length;
  };
  const a = count(10), b = count(40); ok(b < a * 1.5, 'four times the frame, no more looks for each member', [a, b]);
}
console.log(`near: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
