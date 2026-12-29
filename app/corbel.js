/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — check ids and clause names; the words the person reads come from the language file (corbel.*) */
/**
 * corbel.js — a concrete corbel (bracket) on a column, checked to ACI 318-19 16.5 (MW.1055). No DOM: tools/detailcraft-test/test-corbel.mjs runs it in Node.
 *
 *   cleanCorbel(c) → corbel | null            a saved corbel with every number clamped
 *   cleanCorbels(list) → [corbel]             [] when there is none, so a model without corbels saves as before
 *   checkCorbel(c) → { checks: [check], figures: { d, mu, phi, Nuc, Avf, Af, An, Asc, Ah } }
 *   corbelDrawing(c, result) → { w, h, paths, texts, circles }   the section to scale (mm, y down), a list the way rc/sheets.js builds one
 *   check = { id, clause, demand, capacity, unit, ratio, status: 'ok' | 'fail' | 'note', vars, calc? }
 *
 * Units: kN, kN·m, mm, MPa (N inside the formulas), areas mm². Our own reading of the public code text; a first check for an engineer to review.
 * Every line of a corbel takes φ = 0.75 (Table 21.2.1); bearing on the plate takes 0.65 (22.8). Not checked, and said so as notes: anchorage of the
 * main bars, the column, seismic detailing.
 */
import { BARS } from './rebar.js';

export const PHI = 0.75, PHI_BEARING = 0.65;
export const CORBEL_DEFAULTS = Object.freeze({ bw: 400, h: 500, h1: 300, proj: 300, cover: 40, av: 150, Vu: 300, Nuc: 60, fc: 35, fy: 420, lambda: 1, surface: 'monolithic', prevented: false, bl: 150, bb: 300, mainN: 3, mainBar: '#6', tieN: 3, tieBar: '#3' });
const ri = (v) => (Number.isFinite(v) ? Math.round(v) : '∞'), r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const fin = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
const idOf = (v, d) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : d);

export function cleanCorbelHost(h) {
  if (!h || typeof h !== 'object' || typeof h.el !== 'string' || !/^[A-Za-z0-9_.-]{1,60}$/.test(h.el) || ![0, 1, 2, 3].includes(h.face)) return null;
  const z = Number(h.z);
  return Number.isFinite(z) && Math.abs(z) <= 1e6 ? { el: h.el, face: h.face, z } : null;
}
export function cleanCorbel(c) {
  if (!c || typeof c !== 'object') return null;
  const D = CORBEL_DEFAULTS, o = {
    id: idOf(c.id, 'cb1'),
    name: typeof c.name === 'string' ? c.name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60) || 'Corbel' : 'Corbel',
    bw: fin(c.bw, 50, 5000, D.bw), h: fin(c.h, 100, 5000, D.h), h1: fin(c.h1, 50, 5000, D.h1), proj: fin(c.proj, 50, 5000, D.proj), cover: fin(c.cover, 0, 200, D.cover),
    av: fin(c.av, 0, 5000, D.av), Vu: fin(c.Vu, 0, 1e6, D.Vu), Nuc: fin(c.Nuc, 0, 1e6, D.Nuc), fc: fin(c.fc, 10, 100, D.fc), fy: fin(c.fy, 200, 700, D.fy), lambda: fin(c.lambda, 0.5, 1, D.lambda),
    surface: c.surface === 'hardened' ? 'hardened' : 'monolithic', prevented: c.prevented === true,
    bl: fin(c.bl, 10, 5000, D.bl), bb: fin(c.bb, 10, 5000, D.bb),
    mainN: Math.round(fin(c.mainN, 0, 50, D.mainN)), mainBar: BARS.has(c.mainBar) ? c.mainBar : D.mainBar,
    tieN: Math.round(fin(c.tieN, 0, 50, D.tieN)), tieBar: BARS.has(c.tieBar) ? c.tieBar : D.tieBar,
  };
  const host = cleanCorbelHost(c.host);
  if (host) o.host = host;   // MW.1506: placed on a column face of the model
  if (c.bwOwn === true) o.bwOwn = true;
  return o;
}
export function cleanCorbels(list) {
  const out = [], seen = new Set();
  for (const c of (Array.isArray(list) ? list : []).slice(0, 50)) {
    const k = cleanCorbel(c);
    if (!k) continue;
    while (seen.has(k.id)) k.id += 'x';
    seen.add(k.id); out.push(k);
  }
  return out;
}

const mk = (id, clause, demand, capacity, unit, vars = {}, extra = {}) => {
  const ratio = capacity > 0 ? demand / capacity : (demand > 0 ? Infinity : 0);
  return { id, clause, demand, capacity, unit, ratio, status: ratio <= 1 + 1e-9 ? 'ok' : 'fail', vars, ...extra };
};
const note = (id, clause, vars = {}) => ({ id, clause, status: 'note', unit: '', demand: 0, capacity: 0, ratio: 0, vars });
/** A worked line with no pass or fail of its own: the figure the later lines use. */
const calc = (id, clause, unit, vars = {}) => ({ id, clause, status: 'ok', calc: true, unit, demand: 0, capacity: 0, ratio: 0, vars });

/** Af from Mu = φ·Af·fy·(d − a/2), a = Af·fy/(0.85·fc·bw), by the quadratic's smaller root (N, mm, MPa); Infinity when the section cannot carry Mu. */
export function bendingSteel(Mu, d, bw, fc, fy, phi = PHI) {
  if (Mu <= 0) return 0;
  const A = phi * fy * fy / (1.7 * fc * bw), B = phi * fy * d, disc = B * B - 4 * A * Mu;
  return disc < 0 ? Infinity : (B - Math.sqrt(disc)) / (2 * A);
}

/** c may carry `d` (mm) to override the depth taken from h, cover and the main bar (the tests do). */
export function checkCorbel(c0) {
  const c = { ...CORBEL_DEFAULTS, ...c0 };
  const main = BARS.get(c.mainBar) || BARS.get('#6'), tie = BARS.get(c.tieBar) || BARS.get('#3');
  const d = c0 && c0.d > 0 ? c0.d : c.h - c.cover - main.db / 2, cb = c.h - d;   // d to the main bars at the top; cb = cover + half a bar
  const Vu = c.Vu * 1000, fc = c.fc, fy = c.fy, bw = c.bw, lam = c.lambda;
  const mono = c.surface !== 'hardened';
  const mu = (mono ? 1.4 : 1.0) * lam;
  const figures = { d, mu: 0, phi: PHI, Nuc: c.Nuc, Avf: 0, Af: 0, An: 0, Asc: 0, Ah: 0 };
  const checks = [];
  const ratioAv = d > 0 ? c.av / d : Infinity;
  const inScope = ratioAv <= 1 + 1e-9 && c.Nuc <= c.Vu + 1e-9;
  checks.push({ ...mk('scope', 'ACI 318-19 16.5.1', Math.max(ratioAv, c.Vu > 0 ? c.Nuc / c.Vu : 0), 1, '', { av: r1(c.av), d: r1(d), ratio: r2(ratioAv), Nuc: r1(c.Nuc), Vu: r1(c.Vu) }) });
  if (!inScope) { checks[0].status = 'fail'; return { checks, figures }; }
  // the horizontal force, never less than 0.2 Vu unless the bearing detail prevents tension (16.5.4.3)
  let Nuc = c.Nuc;
  const raised = !c.prevented && Nuc < 0.2 * c.Vu - 1e-9;
  if (raised) Nuc = 0.2 * c.Vu;
  figures.Nuc = Nuc;
  checks.push(raised ? note('nuc-raised', 'ACI 318-19 16.5.4.3', { typed: r1(c.Nuc), used: r1(Nuc) }) : note('nuc-used', 'ACI 318-19 16.5.4.3', { used: r1(Nuc), prevented: c.prevented }));
  const Nn = Nuc * 1000;
  // greatest shear (16.5.2.4), normal-weight concrete: the same for a plane cast with the column and for a hardened face roughened to about 6 mm
  // (Table 22.9.4.4 (a) to (c)), the only hardened face taken here. Lightweight concrete has its own limits (16.5.2.5), not worked out
  if (lam === 1) {
    const lim = Math.min(0.2 * fc * bw * d, (3.3 + 0.08 * fc) * bw * d, 11 * bw * d);
    checks.push(mk('shear-max', 'ACI 318-19 16.5.2.4', c.Vu, PHI * lim / 1000, 'kN', { Vu: r1(c.Vu), lim: r1(PHI * lim / 1000) }));
  } else checks.push(note('shear-max', 'ACI 318-19 16.5.2.5', { why: 'light' }));
  // shear friction (22.9.4)
  const fyf = Math.min(fy, 420);   // ACI 318-19 Table 20.2.2.4(a): fy of shear friction steel is taken as no more than 420 MPa
  const Avf = Vu / (PHI * fyf * mu);
  figures.mu = mu; figures.Avf = Avf;
  checks.push(calc('shear-friction', 'ACI 318-19 22.9', 'mm²', { Avf: ri(Avf), mu: r2(mu), fy: fyf }));
  if (fyf < fy) checks.push(note('friction-fy', 'ACI 318-19 20.2.2.4', { fy, used: fyf }));
  // bending at the face, 16.5.4.3
  const Mu = Vu * c.av + Nn * (c.h - d);   // N·mm
  const Af = bendingSteel(Mu, d, bw, fc, fy);
  const An = Nn / (PHI * fy);
  figures.mu_kNm = Mu / 1e6; figures.Mu = Mu / 1e6; figures.Af = Af; figures.An = An;
  checks.push(calc('bending', 'ACI 318-19 16.5.4', 'mm²', { Mu: r2(Mu / 1e6), Af: ri(Af) }));
  checks.push(calc('pull', 'ACI 318-19 16.5.4', 'mm²', { An: ri(An) }));
  // main tension steel (16.5.5.1 and the least amount)
  const Amin = 0.04 * (fc / fy) * bw * d;
  const Asc = Math.max(Af + An, (2 / 3) * Avf + An, Amin);
  figures.Asc = Asc;
  const provided = c.mainN * main.area;
  checks.push(mk('main-steel', 'ACI 318-19 16.5.5.1', Asc, provided, 'mm²', { req: ri(Asc), n: c.mainN, bar: c.mainBar, prov: ri(provided), Af: ri(Af), Avf23: ri(2 * Avf / 3 + An), Amin: ri(Amin) }));
  // closed ties (16.5.5.2): from the REQUIRED Asc, spread over the upper two thirds of d below the main bars
  const Ah = 0.5 * (Asc - An);
  figures.Ah = Ah;
  const tieProv = c.tieN * 2 * tie.area;
  checks.push(mk('ties', 'ACI 318-19 16.5.5.2', Ah, tieProv, 'mm²', { req: ri(Ah), n: c.tieN, bar: c.tieBar, prov: ri(tieProv), within: Math.round(2 * d / 3) }));
  // depth at the outer edge
  checks.push(mk('outer-depth', 'ACI 318-19 16.5.1', 0.5 * d, c.h1 - cb, 'mm', { h1: r1(c.h1), eff: r1(c.h1 - cb), need: r1(0.5 * d) }));
  // bearing under the plate (22.8): no increase for a larger supporting area
  const A1 = c.bl * c.bb, Bn = PHI_BEARING * 0.85 * fc * A1 / 1000;
  checks.push(mk('bearing', 'ACI 318-19 22.8', c.Vu, Bn, 'kN', { Vu: r1(c.Vu), cap: r1(Bn), area: Math.round(A1), a1: 'none' }));
  const edge = c.av + c.bl / 2;
  if (edge > c.proj - c.cover + 1e-9 || c.bb > bw + 1e-9) checks.push(note('bearing-edge', 'ACI 318-19 16.5.1', { edge: r1(edge), limit: r1(c.proj - c.cover), bb: r1(c.bb), bw: r1(bw) }));
  // not checked
  for (const k of ['anchorage', 'column', 'seismic']) checks.push(note('not-' + k, 'ACI 318-19 16.5.6'));
  return { checks, figures };
}

/**
 * The section to scale: x from the column face outward (the column is drawn to the left), y down from the top of the plate; all in mm. Paths are
 * { d, k } with k one of 'outline' 'column' 'plate' 'main' 'tie' 'dim' 'arrow'; texts { x, y, s, a } (a = anchor); circles { cx, cy, r }.
 * It draws what was typed; it does not design anything.
 */
export function corbelDrawing(c0, result) {
  const c = { ...CORBEL_DEFAULTS, ...c0 }, main = BARS.get(c.mainBar) || BARS.get('#6');
  const d = result?.figures?.d ?? c.h - c.cover - main.db / 2, cb = c.h - d, Nu = result?.figures?.Nuc ?? c.Nuc;
  const top = 160, colW = 200, left = colW + 60, P = [], T = [], C = [];
  const X = (x) => left + x, Y = (y) => top + (c.h - y);   // y measured up from the underside at the face
  const path = (k, ...pts) => P.push({ k, d: pts.map((p, i) => (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1])).join(' ') });
  const text = (x, y, s, a = 'middle') => T.push({ x: r1(x), y: r1(y), s, a });
  const hOut = Math.max(c.h - c.h1, 0);
  path('column', [X(-colW), Y(c.h + 200) - 0], [X(0), Y(c.h + 200)], [X(0), Y(-200)], [X(-colW), Y(-200)]);
  P[P.length - 1].d = `M${r1(X(0))} ${r1(Y(c.h + 140))} L${r1(X(0))} ${r1(Y(c.h))} L${r1(X(c.proj))} ${r1(Y(c.h))} L${r1(X(c.proj))} ${r1(Y(hOut))} L${r1(X(0))} ${r1(Y(0))} L${r1(X(0))} ${r1(Y(-200))}`;
  P[P.length - 1].k = 'outline';
  P.unshift({ k: 'column', d: `M${r1(X(-colW))} ${r1(Y(c.h + 140))} L${r1(X(-colW))} ${r1(Y(-200))}` });
  // plate on top, centered at av
  path('plate', [X(c.av - c.bl / 2), Y(c.h)], [X(c.av + c.bl / 2), Y(c.h)], [X(c.av + c.bl / 2), Y(c.h) - 20], [X(c.av - c.bl / 2), Y(c.h) - 20], [X(c.av - c.bl / 2), Y(c.h)]);
  // loads
  const ar = (x1, y1, x2, y2) => { path('arrow', [x1, y1], [x2, y2]); const a = Math.atan2(y2 - y1, x2 - x1), s = 16; path('arrow', [x2 - s * Math.cos(a - 0.4), y2 - s * Math.sin(a - 0.4)], [x2, y2], [x2 - s * Math.cos(a + 0.4), y2 - s * Math.sin(a + 0.4)]); };
  ar(X(c.av), Y(c.h) - 130, X(c.av), Y(c.h) - 22);
  text(X(c.av), Y(c.h) - 140, `Vu ${r1(c.Vu)} kN`);
  if (Nu > 0) { ar(X(c.av + c.bl / 2) + 10, Y(c.h) - 10, X(c.av + c.bl / 2) + 110, Y(c.h) - 10); text(X(c.av + c.bl / 2) + 60, Y(c.h) - 30, `Nuc ${r1(Nu)} kN`, 'start'); }
  // main bars: at d from the underside at the face, into the column, forward, turned down at the front
  const yb = Y(d), xf = c.proj - c.cover;
  path('main', [X(-colW + 30), yb], [X(xf), yb], [X(xf), yb + Math.min(0.4 * c.h, 180)]);
  const nDots = Math.max(0, Math.min(c.mainN, 12));
  for (let i = 0; i < nDots; i++) C.push({ cx: r1(X(xf) - main.db * 0.5 - 0.0), cy: r1(yb + 14 + i * Math.max(main.db * 1.1, 12) + 20), r: r1(main.db / 2) });
  text(X(-colW + 30), yb - 14, `${c.mainN} ${c.mainBar}`, 'start');
  // closed ties in the upper two thirds of d below the main bars
  const nT = Math.max(0, Math.min(c.tieN, 12));
  for (let i = 0; i < nT; i++) { const y = yb + 25 + (nT > 1 ? i * (2 * d / 3 - 25) / (nT - 1) : 0); path('tie', [X(c.cover), y], [X(xf), y]); }
  if (nT) text(X(c.cover) + 6, yb + 2 * d / 3 + 40, `${c.tieN} ${c.tieBar} ties`, 'start');
  // dimensions
  const dim = (x1, y1, x2, y2, s, tx, ty, a = 'middle') => { path('dim', [x1, y1], [x2, y2]); text(tx, ty, s, a); };
  dim(X(-colW) + 20, Y(c.h), X(-colW) + 20, Y(0), '', 0, 0); T.pop();
  text(X(-colW) + 10, Y(c.h / 2), `h ${r1(c.h)}`, 'end');
  dim(X(c.proj) + 30, Y(c.h), X(c.proj) + 30, Y(hOut), '', 0, 0); T.pop();
  text(X(c.proj) + 40, Y(c.h) + (c.h - hOut) / 2 + 6, `h1 ${r1(c.h1)}`, 'start');
  dim(X(0), Y(-60), X(c.av), Y(-60), '', 0, 0); T.pop();
  text(X(c.av / 2), Y(-80), `av ${r1(c.av)}`);
  dim(X(0), Y(-130), X(c.proj), Y(-130), '', 0, 0); T.pop();
  text(X(c.proj / 2), Y(-150), `${r1(c.proj)}`);
  text(X(c.proj / 2), Y(-190), `${r1(c.bw)} wide`);
  const w = left + c.proj + 300, h = top + c.h + 260;
  return { w: r1(w), h: r1(h), paths: P, texts: T, circles: C };
}
