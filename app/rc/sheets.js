/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — layout only; every word comes through `w(key, vars)` from the app's language file (rc.sheet.*) */
/**
 * sheets.js — reinforcement shop drawings as display lists (cc-rc, 0.9 RC.1): for each element an elevation (or a plan for a
 * slab) with every bar, its mark, the stirrup / tie zones and the laps dimensioned, and a section; then bar-bending sheets over the
 * whole structure (mark, size, shape sketch with its dimensions, number, cut length, weight). Nothing is stored: the app makes them
 * again from the model on every change (the title block carries the model ref). No DOM.
 *
 *   elementSheet(item, o) → sheet         item = { el, res, marks: [{ group, mark }] } (elements.js + schedule.js)
 *   bendingSheets(rows, o) → [sheet]      rows = the schedule's rows (rebar.js footing rows and schedule.js rows alike)
 *   o = { paper: { w, h, key, k }, textWidth(s, h, bold), w(key, vars) → text, model, ref, date, label(row) → text, bar(name) → bar,
 *         barLabel(name) → text, shapeCode(shape) → text, scheduleDims(shape, dims) → { A, B, C }, codeName, codesName, first, total }
 *   sheet = { w, h, paper, items: [{ k: 'path', pts, w, dash, closed } | { k: 'text', s, x, y, h, align, rot, bold } | { k: 'circle', c, r, w }],
 *             title, kind: 'rc-element' | 'rc-bending', scale, labels: [mark…], dims: [{ value, label }] }
 * Same item vocabulary as drawings.js / shop.js, so pdf.js, dwgout.js and the preview canvas draw them.
 * Where something would stand on the title block, the frame or other words, sheet-clear.js moves it (st.as says what a text is) or has the
 * view drawn again at the scale and place it finds: o.room = { scale, x0, y0, from: the scale it had }.
 */
import { tessellate, attachHooks } from './bars.js';
import { besidePiece, pointAt, acrossAt, planeNormal } from './barlaps.js';   // MW.1514
import { SCALES, about, pens, drawDetail, clearSheet } from './sheet-clear.js';
import { safeWidth, wrapText } from '../sideblock.js';
import { lapMarks } from './laps.js';
import { beamFrame, columnFrame, panelFrame } from './elements.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fmt = (v) => String(Math.round(v));

function sheetKit(o) {
  const S = o.paper, items = [], dims = [], { P, T, C } = pens(items);
  const thin = { w: 0.18 };
  const dimH = (x1, x2, y, from, value, label = fmt(value)) => {
    P([[x1, from], [x1, y - 1.5]], thin); P([[x2, from], [x2, y - 1.5]], thin); P([[x1, y], [x2, y]], thin);
    for (const x of [x1, x2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35 });
    const tw = o.textWidth(label, 2.2);
    T(label, (x1 + x2) / 2, y + (Math.abs(x2 - x1) >= tw + 1 ? 0.8 : -3.2), 2.2, { align: 'center', as: { is: 'dim', dir: 'h', a: x1, b: x2, at: y } });
    dims.push({ dir: 'h', value: Math.round(value), label });
  };
  const dimV = (y1, y2, x, from, value, label = fmt(value)) => {
    P([[from, y1], [x + 1.5, y1]], thin); P([[from, y2], [x + 1.5, y2]], thin); P([[x, y1], [x, y2]], thin);
    for (const y of [y1, y2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35 });
    T(label, x - 0.8, (y1 + y2) / 2, 2.2, { align: 'center', rot: Math.PI / 2, as: { is: 'dim', dir: 'v', a: y1, b: y2, at: x } });
    dims.push({ dir: 'v', value: Math.round(value), label });
  };
  const frameAndTitle = (title, sub2, n, total) => {
    P([[10, 10], [S.w - 10, 10], [S.w - 10, S.h - 10], [10, S.h - 10]], { w: 0.5, closed: true, as: { is: 'frame' } });   // next in the list: the title block
    const tb = [S.w - 190, 10, S.w - 10, 46];
    P([[tb[0], tb[1]], [tb[2], tb[1]], [tb[2], tb[3]], [tb[0], tb[3]]], { w: 0.5, closed: true });
    P([[tb[0], tb[1] + 18], [tb[2], tb[1] + 18]], thin); P([[tb[0] + 90, tb[1] + 6], [tb[0] + 90, tb[3]]], thin); P([[tb[0], tb[1] + 6], [tb[2], tb[1] + 6]], thin);
    T(o.w('rc.sheet.tb.drawing'), tb[0] + 2, tb[3] - 4, 1.9); T(title, tb[0] + 2, tb[3] - 9.5, 3, { bold: true });
    T(o.w('rc.sheet.tb.model'), tb[0] + 92, tb[3] - 4, 1.9); T(o.model || '', tb[0] + 92, tb[3] - 9.5, 2.6);
    T(o.w('rc.sheet.tb.ref'), tb[0] + 2, tb[1] + 14, 1.9); T(o.ref || '', tb[0] + 2, tb[1] + 9, 2.6);
    T(o.w('rc.sheet.tb.date'), tb[0] + 92, tb[1] + 14, 1.9); T((o.date || '') + '   ' + o.w('rc.sheet.tb.sheet', { n, total }), tb[0] + 92, tb[1] + 9, 2.6);
    T(o.w('rc.sheet.tb.check'), tb[0] + 2, tb[1] + 2, 1.9);
    T(S.key, tb[2] - 2, tb[1] + 2, 1.9, { align: 'right' });
    T(title, 30, S.h - 22, 5, { bold: true, as: { is: 'title' } });
    if (sub2) T(sub2, 30, S.h - 29, 3, { as: { is: 'title' } });
  };
  return { S, items, dims, P, T, C, thin, dimH, dimV, frameAndTitle };
}

/** Labels placed without overlapping each other: returns the y used. */
function placer() {
  const used = [];
  return (x, y, wdt, h = 3) => {
    let yy = y;
    for (let k = 0; k < 40; k++) {
      if (!used.some((u) => Math.abs(u.x - x) < (u.w + wdt) / 2 + 1 && Math.abs(u.y - yy) < h)) break;
      yy += h;
    }
    used.push({ x, y: yy, w: wdt });
    return yy;
  };
}

/** One element's shop drawing. */
export const elementSheet = (item, o) => clearSheet(drawElement, item, o);
function drawElement(item, o) {
  const K = sheetKit(o), { S, P, T, C, dimH, dimV } = K;
  const { el, res } = item, k = S.k || 1;
  const markOf = new Map((item.marks || []).map((m) => [m.group, m.mark]));
  const kindWord = o.w('rc.kind.' + el.kind);
  const title = (el.name || kindWord) + ' — ' + o.w('rc.sheet.title');
  // views: [projection axes, origin, size u × v]
  let A, Bx, O, U, V, secA, secB, secO, secU, secV, secAt, secN, secLabel;
  if (el.kind === 'beam') {
    const F = beamFrame(el);
    A = F.ex; Bx = F.ez; O = sub(el.a, [F.ez[0] * el.h, F.ez[1] * el.h, F.ez[2] * el.h]); U = F.L; V = el.h;
    secA = F.ey; secB = F.ez; secAt = F.L / 2; secN = F.ex; secU = el.w; secV = el.h;
    secO = [el.a[0] + F.ex[0] * secAt - F.ey[0] * el.w / 2 - F.ez[0] * el.h, el.a[1] + F.ex[1] * secAt - F.ey[1] * el.w / 2 - F.ez[1] * el.h, el.a[2] + F.ex[2] * secAt - F.ey[2] * el.w / 2 - F.ez[2] * el.h];
  } else if (el.kind === 'column') {
    const F = columnFrame(el);
    A = F.ex; Bx = F.ez; O = [F.o[0] - F.ex[0] * el.w / 2, F.o[1] - F.ex[1] * el.w / 2, F.o[2]]; U = el.w; V = F.H;
    secA = F.ex; secB = F.ey; secAt = F.H / 2; secN = F.ez; secU = el.w; secV = el.d;
    secO = [F.o[0] - F.ex[0] * el.w / 2 - F.ey[0] * el.d / 2, F.o[1] - F.ex[1] * el.w / 2 - F.ey[1] * el.d / 2, F.o[2] + secAt];
  } else {
    const F = panelFrame(el);
    A = F.eu; Bx = F.ev; O = F.O; U = F.U; V = F.V;
    secA = el.kind === 'slab' ? F.eu : F.en; secB = el.kind === 'slab' ? F.en : F.ev; secN = el.kind === 'slab' ? F.ev : F.eu;
    secAt = (el.kind === 'slab' ? F.V : F.U) / 2; secU = el.kind === 'slab' ? F.U : F.t; secV = el.kind === 'slab' ? F.t : F.V;
    secO = el.kind === 'slab' ? [F.O[0] + F.ev[0] * secAt, F.O[1] + F.ev[1] * secAt, F.O[2]] : [F.O[0] + F.eu[0] * secAt, F.O[1] + F.eu[1] * secAt, F.O[2]];
  }
  const long = el.kind === 'column' || el.kind === 'wall';   // tall views: the elevation is drawn upright
  // room: the elevation on the left two thirds, the section on the right
  const roomW = S.w - 60 - 110 * Math.max(k, 1), roomH = S.h - 110 * k;
  const det = item.details || [];   // MW.1506: the dapped end's or corbel's own drawing, with its check summary
  const scaleE = o.room?.scale || SCALES.find((n) => U / n <= (det.length && long ? roomW * 0.35 : roomW) && V / n <= (det.length && !long ? roomH * 0.3 : roomH)) || SCALES[SCALES.length - 1];
  const sE = 1 / scaleE, X0 = o.room?.x0 ?? (det.length && long ? 45 : 30), Y0 = o.room?.y0 ?? 70 * k + (long || det.length ? 0 : Math.max(0, (roomH - V * sE) / 2));
  const ex = (p) => X0 + dot(sub(p, O), A) * sE, ey = (p) => Y0 + dot(sub(p, O), Bx) * sE;
  T(o.w(el.kind === 'slab' ? 'rc.sheet.view.plan' : 'rc.sheet.view.elevation', { scale: '1:' + scaleE }), X0, Y0 + V * sE + 8, 3, { bold: true, as: { is: 'head' } });
  // outline (+ openings); MW.1506: a dapped beam's notched profile, and the corbels on a column as they stand in this view
  if (res.body.profile) P(res.body.profile.map(([x, z]) => [X0 + x * sE, Y0 + (el.h + z) * sE]), { w: 0.5, closed: true });
  else P([[X0, Y0], [X0 + U * sE, Y0], [X0 + U * sE, Y0 + V * sE], [X0, Y0 + V * sE]], { w: 0.5, closed: true });
  if (el.kind === 'column') for (const q of res.body.solids || []) for (const side of [-q.width / 2, q.width / 2]) {
    P(q.pts.map(([x, z]) => { const p = [0, 1, 2].map((i) => q.o[i] + q.u[i] * x + q.v[i] * z + q.w[i] * side); return [ex(p), ey(p)]; }), { w: 0.4, closed: true });
  }
  if (res.body.openings) for (const [u0, v0, u1, v1] of res.body.openings) {
    P([[X0 + u0 * sE, Y0 + v0 * sE], [X0 + u1 * sE, Y0 + v0 * sE], [X0 + u1 * sE, Y0 + v1 * sE], [X0 + u0 * sE, Y0 + v1 * sE]], { w: 0.5, closed: true });
    P([[X0 + u0 * sE, Y0 + v0 * sE], [X0 + u1 * sE, Y0 + v1 * sE]], { w: 0.18 }); P([[X0 + u1 * sE, Y0 + v0 * sE], [X0 + u0 * sE, Y0 + v1 * sE]], { w: 0.18 });
  }
  // bars: every bar projected; a slab's top mat dashed in the plan
  const place = placer();
  const labels = [];
  const T_ = (s, x, y, as) => T(s, x, y, 2.4, { align: 'center', bold: true, as: { is: 'mark', ...as } });
  for (const g of res.groups) {
    const dashed = el.kind === 'slab' && /^top-/.test(g.role);
    for (const pts of g.polys) P(tessellate(pts, g.rc, 3).map((p) => [ex(p), ey(p)]), { w: isTie(g.shape) ? 0.18 : 0.35, dash: dashed ? [2, 1] : null });
    const mark = markOf.get(g) || '';
    if (!mark) continue;
    const pts = g.polys[Math.floor(g.polys.length / 2)];
    const mid = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2, (pts[0][2] + pts[pts.length - 1][2]) / 2];
    const s = g.count + ' ' + o.barLabel(g.bar) + ' ' + mark;
    const x = Math.min(Math.max(ex(mid), X0 + 2), X0 + U * sE - 2), y0 = ey(mid);
    const y = place(x, y0 + 1.2, o.textWidth(s, 2.2));
    if (Math.abs(y - y0) > 2) P([[x, y0], [x, y - 0.6]], { w: 0.13 });
    T(s, x, y, 2.2, { align: 'center', as: { is: 'mark', bar: y0 } });
    labels.push(mark);
  }
  // welded mesh (MW.407): each sheet's outline, a diagonal and its mark, the lap dimensioned once each way, the cover in the notes
  const meshNotes = [];
  for (const L of res.info?.mesh || []) {
    const T = L.type, pcs = L.pieces;
    const rx = (u) => X0 + u * sE, ry = (v) => Y0 + v * sE;
    for (const p of pcs) {
      const [u0, v0, u1, v1] = p.rect;
      P([[rx(u0), ry(v0)], [rx(u1), ry(v0)], [rx(u1), ry(v1)], [rx(u0), ry(v1)]], { w: 0.3, closed: true, dash: L.face === 1 ? [2, 1] : null });
      for (const [a0, b0, a1, b1] of p.cuts || []) P([[rx(a0), ry(b0)], [rx(a1), ry(b0)], [rx(a1), ry(b1)], [rx(a0), ry(b1)]], { w: 0.3, closed: true, dash: L.face === 1 ? [2, 1] : null });
      P([[rx(u0), ry(v0)], [rx(u1), ry(v1)]], { w: 0.13, dash: L.face === 1 ? [2, 1] : null });
      const cx = rx((u0 + u1) / 2), cy = ry((v0 + v1) / 2), tw = o.textWidth(p.mark, 2.4);
      const holds = (f) => tw < (u1 - u0) * f && 2.4 < (v1 - v0) * f;   // drawn again smaller, a view keeps every mark it had
      if (holds(1 / (o.room?.from || scaleE))) T_(p.mark, cx, cy - 0.8, { bar: cy, rect: holds(sE) ? [rx(u0), ry(v0), rx(u1), ry(v1)] : null });
      if (p.mark && !labels.includes(p.mark)) labels.push(p.mark);
    }
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
    let doneH = false, doneV = false;
    for (let i = 0; i < pcs.length && !(doneH && doneV); i++) for (let j = i + 1; j < pcs.length && !(doneH && doneV); j++) {
      const a = pcs[i].rect, b = pcs[j].rect, du = ov(a[0], a[2], b[0], b[2]), dv = ov(a[1], a[3], b[1], b[3]);
      if (!doneH && du > 1 && dv > Math.min(a[3] - a[1], b[3] - b[1]) * 0.9) { dimH(rx(Math.max(a[0], b[0])), rx(Math.min(a[2], b[2])), Y0 + V * sE + 14, Y0 + V * sE + 1, du, o.w('rc.sheet.mesh.lap', { len: fmt(du) })); doneH = true; }
      else if (!doneV && dv > 1 && du > Math.min(a[2] - a[0], b[2] - b[0]) * 0.9) { dimV(ry(Math.max(a[1], b[1])), ry(Math.min(a[3], b[3])), X0 - 5, X0 - 1, dv, o.w('rc.sheet.mesh.lap', { len: fmt(dv) })); doneV = true; }
    }
    meshNotes.push(o.w('rc.sheet.mesh.layer', { layer: o.w('rc.mesh.layer.' + L.key), dl: fmt(T.dL), pl: fmt(T.pL), dc: fmt(T.dC), pc: fmt(T.pC), len: fmt(T.length), wid: fmt(T.width), end: fmt(L.lapEnd), side: fmt(L.lapSide), cover: fmt(L.cover) }));
    meshNotes.push(o.w('rc.sheet.mesh.heights', { outer: fmt(L.heights.outer), inner: fmt(L.heights.inner) }));
  }
  // dimensions: overall, zones of stirrups / ties, laps
  if (el.kind !== 'column') dimH(X0, X0 + U * sE, Y0 - 16, Y0 - 1, U);
  if (long) dimV(Y0, Y0 + V * sE, X0 - 12, X0 - 1, V);
  if (el.kind === 'slab') dimV(Y0, Y0 + V * sE, X0 + U * sE + 10, X0 + U * sE + 1, V);
  const zl = el.kind === 'beam' ? el.stir : el.kind === 'column' ? el.ties : null;
  if (zl && res.info.stations?.length) {
    const st = res.info.stations, a = st[0], b = st[st.length - 1];
    const zoneEnd = Math.min(zl.ends.len, (b - a) / 2);
    const chain = [0, a, a + zoneEnd, b - zoneEnd, b, el.kind === 'beam' ? U : V].filter((v, i, arr) => i === 0 || v > arr[i - 1] + 0.5);
    for (let i = 1; i < chain.length; i++) {
      const v0 = chain[i - 1], v1 = chain[i];
      const isEnd = (v0 >= a - 0.5 && v1 <= a + zoneEnd + 0.5) || (v0 >= b - zoneEnd - 0.5 && v1 <= b + 0.5);
      const isMid = v0 >= a + zoneEnd - 0.5 && v1 <= b - zoneEnd + 0.5;
      // the spacing the bars really have where a rule sets them out ('≤' when it varies), the one asked for otherwise
      const at = (typed, rule) => {
        const g = rule ? st.slice(1).map((x, k) => [x - st[k], (x + st[k]) / 2]).filter(([, m]) => m > v0 && m < v1).map(([d]) => d) : [];
        return g.length ? (Math.max(...g) - Math.min(...g) > 1 ? '≤ ' : '') + fmt(Math.max(...g)) : fmt(typed);
      };
      const lab = isEnd ? o.w('rc.sheet.zone', { s: at(zl.ends.s, zl.ends.rule), len: fmt(v1 - v0) }) : isMid ? o.w('rc.sheet.zone', { s: at(zl.s, zl.rule), len: fmt(v1 - v0) }) : fmt(v1 - v0);
      if (!long) dimH(X0 + v0 * sE, X0 + v1 * sE, Y0 - 8, Y0 - 1, v1 - v0, lab); else dimV(Y0 + v0 * sE, Y0 + v1 * sE, X0 - 5, X0 - 1, v1 - v0, lab);
    }
  }
  for (const m of res.marks || []) P([[ex(m.pts[0]), ey(m.pts[0])], [ex(m.pts[1]), ey(m.pts[1])]], { w: 0.3 });   // MW.501: a tick at each end of a lap, or a lap mark
  res.laps.forEach((l, i) => {
    const s = o.w('rc.sheet.lap', { len: fmt(l.provided), bar: o.barLabel(l.bar) });
    if (!long) T(s, X0 + l.at * sE, Y0 + V * sE + 2 + (i % 3) * 2.8, 2, { align: 'center', as: { is: 'lap' } });
    else T(s, X0 + U * sE + 3, Y0 + Math.min(l.at, V) * sE + (i % 3) * 2.8, 2, { as: { is: 'lap' } });
  });
  about.set(K.items, { view: [X0, Y0, X0 + U * sE, Y0 + V * sE], section: K.items.length });
  // section at the middle
  {
    const ns = SCALES.find((n) => secU / n <= 80 * k && secV / n <= 80 * k) || 500, ss = 1 / ns;
    const CX = S.w - 70 * Math.max(k, 1), CY = S.h / 2 + 10 * k;
    const sx = (p) => CX + (dot(sub(p, secO), secA) - secU / 2) * ss, sy = (p) => CY + (dot(sub(p, secO), secB) - secV / 2) * ss;
    T(o.w('rc.sheet.view.section', { scale: '1:' + ns }), CX, CY + secV * ss / 2 + 8, 3, { bold: true, align: 'center', as: { is: 'head' } });
    P([[CX - secU * ss / 2, CY - secV * ss / 2], [CX + secU * ss / 2, CY - secV * ss / 2], [CX + secU * ss / 2, CY + secV * ss / 2], [CX - secU * ss / 2, CY + secV * ss / 2]], { w: 0.5, closed: true });
    const cutAt = dot(secO, secN) + 0;   // the plane through secO, normal secN
    let nearTie = null, nearD = Infinity;
    const crossTies = [];
    for (const g of res.groups) {
      const b = o.bar(g.bar);
      for (const pts of g.polys) {
        if (g.shape === 'CT') { crossTies.push({ pts, g, b }); continue; }
        if (isTie(g.shape)) {   // the tie nearest the cut, drawn whole
          const d = Math.abs(dot(pts[1], secN) - cutAt);
          if (d < nearD) { nearD = d; nearTie = { pts, g }; }
          continue;
        }
        const tp = tessellate(pts, g.rc, 3);
        for (let i = 1; i < tp.length; i++) {
          const d0 = dot(tp[i - 1], secN) - cutAt, d1 = dot(tp[i], secN) - cutAt;
          if ((d0 < 0) === (d1 < 0) || Math.abs(d1 - d0) < 1e-9) continue;
          const f = d0 / (d0 - d1), q = [tp[i - 1][0] + (tp[i][0] - tp[i - 1][0]) * f, tp[i - 1][1] + (tp[i][1] - tp[i - 1][1]) * f, tp[i - 1][2] + (tp[i][2] - tp[i - 1][2]) * f];
          C([sx(q), sy(q)], Math.max(0.5, b.db / 2 * ss), { fill: true });
        }
      }
    }
    if (nearTie) P(tessellate(nearTie.pts, nearTie.g.rc, 4).map((p) => [sx(p), sy(p)]), { w: 0.3 });
    for (const x of crossTies) {   // and the cross-ties lying on it (up to two bar diameters above)
      const up = nearTie ? dot(x.pts[1], secN) - dot(nearTie.pts[1], secN) : -1;
      if (up > 0 && up <= 2 * x.b.db + 1) P(tessellate(x.pts, x.g.rc, 4).map((p) => [sx(p), sy(p)]), { w: 0.3 });
    }
    dimH(CX - secU * ss / 2, CX + secU * ss / 2, CY - secV * ss / 2 - 8, CY - secV * ss / 2 - 1, secU);
    dimV(CY - secV * ss / 2, CY + secV * ss / 2, CX - secU * ss / 2 - 6, CX - secU * ss / 2 - 1, secV);
  }
  if (det.length) {
    const bx0 = long ? X0 + U * sE + 45 : X0, bx1 = S.w - 135 * Math.max(k, 1);
    const by0 = long ? 70 * k : Y0 + V * sE + 16, by1 = S.h - 36;
    const bw = (bx1 - bx0) / det.length;
    det.forEach((d, i) => {
      const dr = d.drawing, x0 = bx0 + i * bw, lines = d.lines || [], textH = lines.length * 3.4 + 7;
      const f = Math.max(Math.min((bw - 6) / dr.w, (by1 - by0 - textH) / dr.h), 0.005);
      T(d.title, x0, by1 - 2, 3, { bold: true });
      lines.forEach((s, n) => T(s, x0, by1 - 7 - n * 3.4, 2.2));
      drawDetail(K, dr, x0, by1 - textH, f);
    });
  }
  // notes: cover, materials, the check list's state
  const notes = [...(item.notes || []), ...meshNotes];
  notes.slice(0, 12).forEach((s, i) => T(s, 30, 58 * k - i * 3.6, 2.3, { as: { is: 'note' } }));
  K.frameAndTitle(title, o.w('rc.sheet.sub', { kind: kindWord, code: o.codeName }), item.n || 1, item.total || 1);
  return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title, kind: 'rc-element', scale: scaleE, labels };
}

const isTie = (shape) => shape === 'T' || shape === 'T90' || shape === 'CT';

/** A shape's sketch in a box (x, y bottom-left, w × h). */
function sketch(K, shape, x, y, wdt, h) {
  const { P } = K, m = 1.2;
  const L = x + m, R = x + wdt - m, B = y + m, T2 = y + h - m;
  if (shape === 'S') P([[L, (B + T2) / 2], [R, (B + T2) / 2]], { w: 0.35 });
  else if (shape === 'L') P([[L, B], [R, B], [R, T2]], { w: 0.35 });
  else if (shape === 'U') P([[L, T2], [L, B], [R, B], [R, T2]], { w: 0.35 });
  else if (shape === 'CT') P([[L + 2.5, T2 - 3], [L, (B + T2) / 2 - 1], [L, B], [R, B], [R, T2 - 2]], { w: 0.35 });
  else if (shape === 'T90') P([[L + 4, T2], [L, T2], [L, B], [R, B], [R, T2 - 1], [L + 0.8, T2 - 1], [L + 0.8, T2 - 5]], { w: 0.35 });
  else if (shape === 'T') { P([[L + 2, B], [R, B], [R, T2], [L, T2], [L, B + 1], [L + 2, B]], { w: 0.35 }); P([[L, T2], [L + 2.5, T2 - 2.5]], { w: 0.35 }); P([[L + 0.6, T2], [L + 3.1, T2 - 2.5]], { w: 0.35 }); }
  else P([[L, B], [(L + R) / 2, T2], [R, B]], { w: 0.35 });
}

/** MW.1645: the views of a centre line: one (its own plane), or for a bar out of plane two — the plane of its first legs and a view
 *  square to that. → { space, views: [p → [u, v]] } */
export function barViews(pts) {
  const n0 = planeNormal(pts);
  if (n0 && n0[2] === 1 && pts.every((p) => Math.abs(p[2] || 0) <= 1e-6)) return { space: false, views: [(p) => [p[0], p[1]]] };
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const u = unit(sub(pts[1], pts[0]));
  let n = n0;
  for (let i = 2; !n && i < pts.length; i++) { const q = cr(u, sub(pts[i], pts[i - 1])); if (Math.hypot(...q) > 1) n = unit(q); }
  if (!n) n = [0, 0, 1];
  const v = cr(n, u), views = [(p) => [dot(p, u), dot(p, v)]];
  if (!n0) views.push((p) => [dot(p, u), dot(p, n)]);
  return { space: !n0, views };
}
const extent = (list) => { const u = list.map((p) => p[0]), v = list.map((p) => p[1]), u0 = Math.min(...u), v0 = Math.min(...v); return { u0, v0, U: Math.max(1, Math.max(...u) - u0), V: Math.max(1, Math.max(...v) - v0) }; };

/** MW.1656: the hooks (angle and tail) and cranks (offset / length @ place) of a row, as words. */
export function endWords(row, o) {
  const hooks = (row.ends || []).map((e, i) => (e.kind === 'hook' ? o.w(i ? 'rc.sheet.hook.end' : 'rc.sheet.hook.start', { a: e.angle, tail: e.tail ?? '?' }) : '')).filter(Boolean);
  const cranks = (row.cranks || []).map((c) => o.w('rc.sheet.crank', { offset: fmt(c.offset), length: fmt(c.length), at: fmt(c.at) }));
  return [...hooks, ...cranks].join('  ');
}
/** MW.1656: one fitting row in words. */
export function fitWords(f, o) {
  const size = f.kind === 'headed' ? o.w('rc.fit.size.headed', { side: f.side ?? '?', thick: f.thick ?? '?' }) : f.kind === 'coupler' ? o.w('rc.fit.size.coupler', { length: f.length ?? '?', dia: f.dia ?? '?' }) : o.w('rc.fit.size.threaded', { length: f.length ?? '?' });
  return o.w('rc.fit.kind.' + f.kind) + ' ' + size;
}

/** MW.1645: the true shape of a curved or non-planar piece in its cell, each radius written. */
function curveSketch(K, row, o, x, y, wdt, h) {
  const { P, T } = K, { pts, rc } = row.curve, V = barViews(pts), line = tessellate(pts, rc, 4), bw = wdt / V.views.length;
  V.views.forEach((view, i) => {
    const q = line.map(view), e = extent(q), sc = Math.min((bw - 3) / e.U, (h - 7) / e.V);
    const x0 = x + i * bw + (bw - e.U * sc) / 2, y0 = y + 6 + (h - 7 - e.V * sc) / 2;
    P(q.map((p) => [x0 + (p[0] - e.u0) * sc, y0 + (p[1] - e.v0) * sc]), { w: 0.35 });
  });
  // MW.1656: the hooks and cranks with their numbers
  const said = endWords(row, o);
  if (said) T(said, x + 0.5, y + 5.4, 1.7);
  const radii = Array.isArray(rc) ? [...new Set(rc.map((r) => Math.round(r)))] : [];
  if (row.radii && radii.length) T(radii.slice(0, 4).map((r) => 'R' + r).join(' '), x + 0.5, y + 3.2, 1.9);
  if (V.space) T(o.w('rc.sheet.space'), x + 0.5, y + 0.6, 1.7);
}

/** MW.1795: a bar's cross-section (mm²): from the table (barOf), or π d²/4 where the name is a bare diameter. */
export function barArea(name, barOf) {
  const a = barOf?.(name)?.area;
  if (a) return a;
  const m = /^Ø?(\d+(?:\.\d+)?)$/.exec(String(name));
  return m ? Math.PI * Number(m[1]) ** 2 / 4 : 0;
}
/** MW.1795: steel volume of one schedule row (all its bars), dm³. */
export const rowVolume = (r, barOf) => barArea(r.bar, barOf) * r.totalLength / 1e6;
/**
 * MW.1795: totals per bar size, smallest first, and the grand total. Lengths (m) are rounded to 0.01, volumes (dm³) to 0.001 and
 * weights (kg) to 0.1, as they are written, and the grand total is the sum of the size lines as written, so a reader can add them up.
 */
export function sizeTotals(rows, barOf) {
  const by = new Map();
  for (const r of rows) {
    let s = by.get(r.bar);
    if (!s) by.set(r.bar, s = { bar: r.bar, count: 0, m: 0, v: 0, kg: 0 });
    s.count += r.count; s.m += r.totalLength / 1000; s.v += rowVolume(r, barOf); s.kg += r.totalWeight;
  }
  const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
  const sizes = [...by.values()].sort((p, q) => barArea(p.bar, barOf) - barArea(q.bar, barOf) || String(p.bar).localeCompare(String(q.bar)));
  for (const s of sizes) { s.m = round(s.m, 2); s.v = round(s.v, 3); s.kg = round(s.kg, 1); }
  const sum = (k) => sizes.reduce((a, s) => a + s[k], 0);
  return { sizes, total: { count: sum('count'), m: round(sum('m'), 2), v: round(sum('v'), 3), kg: round(sum('kg'), 1) } };
}

/** What a row is used for, on as many lines as the last column needs: from 249 mm to the frame. */
const usedLines = (r, paper, label) => wrapText(r.fit ? r.fit.marks.join(', ') : label ? label(r) : (r.roles || []).join('; '), 2.3, Math.max(20, paper.w - 11 - 249), false, safeWidth);
/** The height of a row in steps of 9 mm: three lines of words stand in one. */
const rowSteps = (r, used) => Math.max(r.curve ? 3 : 1, Math.ceil(used.length / 3));
/** MW.1645: the schedule's rows over as many pages as they need; a curved or non-planar piece takes three lines. */
export function bendingPages(rows, paper, label) {
  const perPage = Math.max(8, Math.floor((paper.h - 110) / 9));
  const pages = [[]];
  let used = 0;
  for (const r of rows) {
    const n = rowSteps(r, usedLines(r, paper, label));
    if (used + n > perPage) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(r);
    used += n;
  }
  // MW.1795: the size totals (5 mm a line) stand above the title block, on a page of their own if the last one is full
  const sizes = new Set(rows.filter((r) => !r.fit).map((r) => r.bar)).size;
  if (used && 9 * used + 5 * (sizes + 1) > paper.h - 96.5) pages.push([]);
  return pages;
}

/** Bar-bending sheets: as many as the rows need. */
export function bendingSheets(rows, o) {
  const k = o.paper.k || 1;
  const pages = bendingPages([...rows, ...(o.fittings || []).map((f) => ({ fit: f }))], o.paper, o.label);
  return pages.map((page, pi) => {
    const K = sheetKit(o), { S, P, T } = K;
    const cols = [['mark', 20], ['size', 16], ['shape', 30], ['code', 12], ['a', 18], ['b', 18], ['c', 18], ['count', 14], ['cut', 20], ['total', 22], ['vol', 20], ['kg', 20], ['used', 0]];
    const x0 = 20, yTop = S.h - 42;
    let x = x0;
    const xs = cols.map(([, wd]) => { const v = x; x += wd || 0; return v; });
    const xEnd = S.w - 20;
    T(o.w('rc.sheet.bbs.title'), x0, yTop + 6, 3.2, { bold: true });
    P([[x0, yTop], [xEnd, yTop]], { w: 0.35 });
    cols.forEach(([key], i) => T(o.w('rc.sheet.bbs.' + key), xs[i] + 1, yTop - 4.5, 2.1, { bold: true }));
    P([[x0, yTop - 6.5], [xEnd, yTop - 6.5]], { w: 0.25 });
    let low = yTop - 6.5;
    page.forEach((r) => {
      const words = usedLines(r, o.paper, o.label), n = words.length, top = low, tall = 9 * rowSteps(r, words);
      const mid = n < 2 ? top - 6 : top - (n > 3 ? tall : 9) / 2 - 0.9 + (n - 1) * 1.45;   // one line stands level with the other columns
      const used = () => words.forEach((s, i) => T(s, xs[12] + 1, mid - i * 2.9, 2.3));
      low = top - tall;
      if (r.fit) {   // MW.1656: fittings in rows of their own, under the bars
        const y = top - 9;
        T(o.w('rc.sheet.fit'), xs[0] + 1, y + 3, 2.3, { bold: true });
        T(o.barLabel(r.fit.bar), xs[1] + 1, y + 3, 2.3);
        T(fitWords(r.fit, o), xs[2] + 1, y + 3, 2.3);
        T(String(r.fit.count), xs[7] + 1, y + 3, 2.3);
        used();
        P([[x0, low], [xEnd, low]], { w: 0.13 });
        return;
      }
      const y = top - 9;
      const d = o.scheduleDims(r.shape, r.dims);
      const cells = [r.mark, o.barLabel(r.bar), '', o.shapeCode(r.shape), d.A === undefined ? '' : fmt(d.A), d.B === undefined ? '' : fmt(d.B), d.C === undefined ? '' : fmt(d.C), String(r.count), fmt(r.length), (r.totalLength / 1000).toFixed(2), rowVolume(r, o.bar).toFixed(3), r.totalWeight.toFixed(1)];
      cells.forEach((c, i) => { if (i !== 2) T(c, xs[i] + 1, y + 3, 2.3, { bold: i === 0 }); });
      used();
      if (r.curve) curveSketch(K, r, o, xs[2] + 1, low + 0.5, 28, tall - 1);
      else sketch(K, r.shape, xs[2] + 2, y + 0.8, 24, 7);
      P([[x0, low], [xEnd, low]], { w: 0.13 });
    });
    if (pi === pages.length - 1) {
      const { sizes, total } = sizeTotals(rows, o.bar);
      const said = (s) => ({ n: s.count, m: s.m.toFixed(2), v: s.v.toFixed(3), kg: s.kg.toFixed(1) });
      sizes.forEach((s, i) => T(o.w('rc.sheet.bbs.size-total', { size: o.barLabel(s.bar), ...said(s) }), x0 + 1, low - 5 * (i + 1), 2.3));
      const y = low - 5 * (sizes.length + 1) - 3;
      T(o.w('rc.sheet.bbs.totals-volume', said(total)), x0 + 1, y + 3, 2.6, { bold: true });
      if (!rows.length) T(o.w('rc.sheet.bbs.none'), x0 + 1, y + 12, 2.6);
    }
    K.frameAndTitle(o.w('rc.sheet.bbs.title'), o.sub || o.w('rc.sheet.bbs.sub', { codes: o.codesName || '' }), (o.first || 0) + pi + 1, o.total || pages.length);
    return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title: o.w('rc.sheet.bbs.title'), kind: 'rc-bending', rows: page.filter((r) => !r.fit).map((r) => r.mark) };
  });
}

/** MW.1514: one lapped placed bar (or the first bar of a set) drawn flat in its own plane: every piece, the laps dimensioned, its marks.
 *  item = { name, info (handbars lapInfo), groups, marks: [{ group, mark }], notes: [text] } */
export const placedSheet = (item, o) => clearSheet(drawPlaced, item, o);
function drawPlaced(item, o) {
  const K = sheetKit(o), { S, P, T } = K, k = S.k || 1;
  const r = item.info.bars[0], line = r.line;
  const all = line.pts, V = barViews(all), outline = tessellate(all, line.rc, 6);
  const boxes = V.views.map((view) => extent(outline.map(view)));
  const roomW = S.w - 80, roomH = S.h - 150 * k - 24 * (boxes.length - 1);
  const U = Math.max(...boxes.map((b) => b.U)), H = boxes.reduce((t, b) => t + b.V, 0);
  const scale = o.room?.scale || SCALES.find((n) => U / n <= roomW && H / n <= roomH) || SCALES[SCALES.length - 1], sc = 1 / scale;
  // the views stacked, the first (the bar's plane, or the plane of its first legs) on top
  const base = o.room?.y0 ?? 70 * k + Math.max(0, (roomH - H * sc) / 2);
  about.set(K.items, { view: [40, base, 40 + U * sc, base + H * sc + 24 * (boxes.length - 1)] });
  const places = boxes.map((b, i) => base + boxes.slice(i + 1).reduce((t, q) => t + q.V * sc + 24, 0));
  const onto = (i) => (p) => { const q = V.views[i](p); return [40 + (q[0] - boxes[i].u0) * sc, places[i] + (q[1] - boxes[i].v0) * sc]; };
  const title = item.name + ' — ' + o.w('rc.sheet.title');
  const db = o.bar(item.groups[0].bar).db, draw = r.plan.draw;
  const labels = [], markOf = new Map((item.marks || []).map((m) => [m.group, m.mark]));
  V.views.forEach((_, i) => {
    const at = onto(i);
    T(o.w(V.space ? (i ? 'rc.sheet.view.square' : 'rc.sheet.view.first') : 'rc.sheet.view.elevation', { scale: '1:' + scale }), 40, places[i] + boxes[i].V * sc + 14, 3, { bold: true, as: { is: 'head' } });
    r.pieces.forEach((pc, j) => {
      // side by side: the second bar of each lap is drawn beside the first, at least 0.8 mm apart on paper
      const q = draw === 'side' && j % 2 && !pc.cranked ? besidePiece(pc, line, Math.max(db, 0.8 * scale), 'plane', r.laps[j - 1]?.at, (o.lapArc ?? 20) * db) : pc;
      const h = attachHooks(q.pts, q.rc ?? line.rc, r.def, pc.hooks);   // MW.1656
      P(tessellate(h.pts, h.rc, 3).map(at), { w: 0.35 });
    });
    if (draw !== 'side') for (const lap of r.laps) {
      const a = pointAt(line, lap.at - lap.len / 2), b = pointAt(line, lap.at + lap.len / 2);
      for (const m of lapMarks(draw, a.p, b.p, acrossAt(line, lap.at - lap.len / 2), Math.max(1.5 * db, 1.6 * scale))) P([at(m.pts[0]), at(m.pts[1])], { w: 0.3 });
    }
  });
  if (V.space) T(o.w('rc.sheet.space'), 40, S.h - 36, 3, { bold: true });
  const at = onto(0);
  const place = placer();
  r.laps.forEach((l) => {
    const [x, y] = at(pointAt(line, l.at).p), s = o.w('rc.sheet.lap', { len: fmt(l.len), bar: o.barLabel(item.groups[0].bar) }) + ' @ ' + fmt(l.at);
    T(s, x, place(x, y + 4, o.textWidth(s, 2.2)), 2.2, { align: 'center', as: { is: 'mark' } });
  });
  r.pieces.forEach((pc) => {
    const g = item.groups.find((q) => Math.abs(q.length - pc.length) < 0.5 && q.shape === pc.shape && q.pieceAt === r.pieces.indexOf(pc));
    const mark = (g && markOf.get(g)) || '';
    const [x, y] = at(pointAt(line, (pc.s0 + pc.s1) / 2).p), s = (mark ? mark + '  ' : '') + fmt(pc.length);
    T(s, x, place(x, y - 4, o.textWidth(s, 2.4)), 2.4, { align: 'center', bold: true, as: { is: 'mark' } });
    if (mark) labels.push(mark);
  });
  // MW.1645: the radius at each curved corner, when the bar has its own
  if (Array.isArray(line.rc)) for (const b of line.bends) {
    const [x, y] = at(pointAt(line, (b.s0 + b.s1) / 2).p), s = 'R ' + fmt(b.r);
    T(s, x, place(x, y + 9, o.textWidth(s, 2.2)), 2.2, { align: 'center', as: { is: 'mark' } });
    K.dims.push({ dir: 'r', value: Math.round(b.r), label: s });
  }
  // MW.1656: the hooks and cranks in words, and the fittings' bodies
  const said = endWords({ ends: item.groups.flatMap((g) => g.ends || []).length ? [0, 1].map((i) => item.groups.map((g) => g.ends?.[i]).find((e) => e && e.kind !== 'plain') || { kind: 'plain' }) : [], cranks: item.groups.flatMap((g) => g.cranks || []) }, o);
  if (said) T(said, 40, 66, 2.6);
  for (const g of item.groups) for (const f of g.fits || []) {
    const [x, y] = at(f.p), [x2, y2] = at([f.p[0] + f.d[0], f.p[1] + f.d[1], (f.p[2] || 0) + (f.d[2] || 0)]), l = Math.hypot(x2 - x, y2 - y) || 1;
    const u = [(x2 - x) / l, (y2 - y) / l], lg = (f.kind === 'headed' ? f.thick || db : f.length || 2 * db) * sc, half = (f.kind === 'headed' ? f.side || 3 * db : f.kind === 'coupler' ? f.dia || 1.6 * db : db) * sc / 2;
    const c = (s, t) => [x + u[0] * s - u[1] * t, y + u[1] * s + u[0] * t];
    const s0 = f.kind === 'threaded' ? -lg : f.kind === 'coupler' ? -lg / 2 : 0;
    P([c(s0, -half), c(s0 + lg, -half), c(s0 + lg, half), c(s0, half), c(s0, -half)], { w: 0.25 });
    T(fitWords(f, o), x, y - half - 3, 2.2, { align: 'center', as: { is: 'mark' } });
  }
  (item.notes || []).forEach((n, i) => T(n, 40, 60 - i * 4, 2.6, { as: { is: 'note' } }));
  K.frameAndTitle(title, '', item.n, item.total);
  return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title, kind: 'rc-element', scale, labels };
}
