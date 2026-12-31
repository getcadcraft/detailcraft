/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — check ids, clause names, formulas and unit marks; the words the person reads come from the language file (dapped.*) */
/**
 * dapped.js — the dapped (notched) end of a precast concrete beam: the nib, the hanger steel and the re-entrant corner, checked from ACI 318-19
 * formulas (MW.1413). No DOM: tools/detailcraft-test/test-dapped.mjs runs it in Node. An aid for an engineer to check, not a design.
 *
 *   cleanDapped(c) → end | null                a saved end with every number clamped
 *   cleanDappedList(list) → [end]              [] when there is none, so a model without dapped ends saves as before
 *   dappedDefaults(units) → end                the starting figures, 'us' or 'si'
 *   checkDapped(c) → { checks: [6], limits: [check], figures }
 *   dappedDrawing(c, result, words) → { w, h, paths, texts, circles }   the end to scale (mm, y down)
 *   check = { id, clause, demand, capacity, unit: 'area'|'force'|'length'|'', ratio, status: 'ok'|'fail'|'warn', vars: { formula }, q: { name: [value, kind] } }
 *
 * Stored figures are SI: mm, kN, MPa, mm². c.units ('us' | 'si') only says what is shown and typed. The arithmetic is done once, in lb, in and psi
 * (the units the formulas are published in here), from exact conversions, so a ratio is the same whichever units are shown.
 *
 * φ = 0.75 for the nib, hanger and shear lines (Table 21.2.1, as for corbels); 0.65 for bearing. fy is taken as at most 420 MPa (the 60 ksi grade) for shear friction,
 * the hanger steel and the nib ties (Table 20.2.2.4a). The bearing plate is taken as wide as the beam. Not looked at: prestressing strand in the nib,
 * inclined hanger steel, anchorage of the nib bars at the beam end (a welded cross bar or plate), seismic detailing.
 */
import { BARS } from './rebar.js';

export const PHI = 0.75, PHI_BEARING = 0.65;
export const MM_IN = 25.4, KN_KIP = 4.4482216152605, MPA_PSI = 0.0068947572932, MM2_IN2 = 645.16;

const LENGTHS = ['bw', 'h', 'dn', 'ln', 'bl', 'xb', 'a', 'ext', 'cover'];
const DEF_US_IN = { bw: 16, h: 28, dn: 16, ln: 8, bl: 4, xb: 4, a: 8, ext: 54, cover: 1.5 };
const STEEL = Object.freeze({ nibN: 5, nibBar: '#6', hanN: 6, hanLegs: 2, hanBar: '#4', thN: 3, thBar: '#4', tvN: 3, tvBar: '#4' });
export const DEFAULTS_SI = Object.freeze({ units: 'si', bw: 400, h: 700, dn: 400, ln: 200, bl: 100, xb: 100, a: 200, ext: 1350, cover: 40, Vu: 450, Nu: 90, fc: 35, fy: 420, lambda: 1, ...STEEL });
export const DEFAULTS_US = Object.freeze({ units: 'us', ...Object.fromEntries(LENGTHS.map((k) => [k, DEF_US_IN[k] * MM_IN])), Vu: 100 * KN_KIP, Nu: 20 * KN_KIP, fc: 5000 * MPA_PSI, fy: 60000 * MPA_PSI, lambda: 1, ...STEEL });
export const dappedDefaults = (units) => ({ ...(units === 'us' ? DEFAULTS_US : DEFAULTS_SI) });

/** kind: 'length' | 'force' | 'stress' | 'area'. Stored (SI) → shown, and back. */
/** "60 ksi" and "420 MPa" are the same grade of bar: the limit on fy sits at 420 MPa, so neither is cut short (psi). */
export const GRADE60 = 420 / MPA_PSI;
const PER = { length: MM_IN, force: KN_KIP, stress: MPA_PSI, area: MM2_IN2 };
export const MARKS = Object.freeze({ si: { length: 'mm', force: 'kN', stress: 'MPa', area: 'mm²' }, us: { length: 'in', force: 'kip', stress: 'psi', area: 'in²' } });
export const toShown = (v, kind, units) => (units === 'us' ? v / PER[kind] : v);
export const fromShown = (v, kind, units) => (units === 'us' ? v * PER[kind] : v);
/** The figure as words show it: "152.4" mm, "6" in. */
export function num(v, kind, units) {
  if (!Number.isFinite(v)) return '∞';
  const x = toShown(v, kind, units);
  const dec = units === 'us' ? (kind === 'stress' ? 0 : kind === 'length' ? 3 : 2) : (kind === 'area' ? 0 : 1);
  return String(Math.round(x * 10 ** dec) / 10 ** dec);
}
export const shown = (v, kind, units) => num(v, kind, units) + ' ' + MARKS[units === 'us' ? 'us' : 'si'][kind];

const fin = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
const idOf = (v, d) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : d);
export const RANGE = Object.freeze({
  bw: [50, 3000], h: [100, 4000], dn: [75, 3000], ln: [50, 2000], bl: [10, 1000], xb: [5, 2000], a: [0, 3000], ext: [0, 10000], cover: [0, 150],
  Vu: [0, 1e5], Nu: [0, 1e5], fc: [15, 100], fy: [200, 700], lambda: [0.5, 1], nibN: [0, 40], hanN: [0, 40], hanLegs: [1, 8], thN: [0, 40], tvN: [0, 40],
});
export const COUNTS = new Set(['nibN', 'hanN', 'hanLegs', 'thN', 'tvN']);

export function cleanDapHost(h) {
  return h && typeof h === 'object' && typeof h.el === 'string' && /^[A-Za-z0-9_.-]{1,60}$/.test(h.el) && (h.end === 'start' || h.end === 'end') ? { el: h.el, end: h.end } : null;
}
export function cleanDapped(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const units = c.units === 'us' ? 'us' : 'si', D = dappedDefaults(units);
  const o = { id: idOf(c.id, 'de1'), name: typeof c.name === 'string' ? c.name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60) || 'Dapped end' : 'Dapped end', units };
  for (const [k, [lo, hi]] of Object.entries(RANGE)) o[k] = fin(c[k], lo, hi, D[k]);
  for (const k of COUNTS) o[k] = Math.round(o[k]);
  for (const k of ['nibBar', 'hanBar', 'thBar', 'tvBar']) o[k] = BARS.has(c[k]) ? c[k] : D[k];
  const host = cleanDapHost(c.host);
  if (!host && o.dn >= o.h) o.dn = Math.max(RANGE.dn[0], o.h - 25);   // a placed end is measured against its beam, not the typed depth
  if (host) o.host = host;   // MW.1506: placed on a beam end of the model
  return o;
}
export function cleanDappedList(list) {
  const out = [], seen = new Set();
  for (const c of (Array.isArray(list) ? list : []).slice(0, 50)) {
    const k = cleanDapped(c);
    if (!k) continue;
    while (seen.has(k.id)) k.id += 'x';
    seen.add(k.id); out.push(k);
  }
  return out;
}

const div = (dem, cap) => (cap > 0 ? dem / cap : (dem > 0 ? Infinity : 0));
const statusOf = (ratio) => (ratio <= 1 + 1e-9 ? 'ok' : 'fail');

/** Straight bar in tension, 25.4.2.3, clear cover and spacing at least db with ties (in, psi). */
export function straightLength(bar, fy, fc, lambda, psiT) {
  const db = bar.pub.d, psiG = fy <= GRADE60 + 1e-6 ? 1 : fy <= 550 / MPA_PSI + 1e-6 ? 1.15 : 1.3;
  return Math.max(12, fy * psiT * psiG * db / ((bar.num <= 6 ? 25 : 20) * lambda * Math.min(Math.sqrt(fc), 100)));
}
/** Hooked bar, 25.4.3.1, with no credit for confining steel or side cover (ψr 1.6, ψo 1.25) (in, psi). */
export function hookLength(bar, fy, fc, lambda) {
  const db = bar.pub.d, psiC = fc < 6000 ? fc / 15000 + 0.6 : 1;
  return Math.max(8 * db, 6, fy * 1.6 * 1.25 * psiC / (55 * lambda * Math.min(Math.sqrt(fc), 100)) * db ** 1.5);
}

export function checkDapped(c0) {
  const c = { ...dappedDefaults(c0?.units), ...c0 };
  const bar = (k) => BARS.get(c[k]) || BARS.get('#4');
  const nib = bar('nibBar'), han = bar('hanBar'), th = bar('thBar'), tv = bar('tvBar');
  // to lb, in, psi
  const L = (v) => v / MM_IN, F = (v) => v / KN_KIP * 1000, S = (v) => v / MPA_PSI;
  const bw = L(c.bw), h = L(c.h), dn = L(c.dn), ln = L(c.ln), bl = L(c.bl), xb = L(c.xb), a = L(c.a), ext = L(c.ext), cover = L(c.cover);
  const Vu = F(c.Vu), fc = S(c.fc), fy = S(c.fy), lam = c.lambda;
  const Nu = Math.max(F(c.Nu), 0.2 * Vu);
  const d = dn - cover - nib.pub.d / 2;
  const fyv = Math.min(fy, GRADE60);
  const As = c.nibN * nib.pub.a, Ash = c.hanN * c.hanLegs * han.pub.a, Ah = c.thN * 2 * th.pub.a, Av = c.tvN * 2 * tv.pub.a;
  // flexure and axial tension in the nib
  const Af = d > 0 ? Vu * a / (PHI * fy * d) : Infinity, An = Nu / (PHI * fy), AsFlex = Af + An;
  // shear friction, 22.9
  const mu = 1.4 * lam, Avf = Vu / (PHI * fyv * mu), AnF = Nu / (PHI * fyv), AsShear = 2 / 3 * Avf + AnF;
  const Ac = bw * Math.max(d, 0);
  const VnMax = (lam === 1 ? Math.min(0.2 * fc, 480 + 0.08 * fc, 1600) : Math.min(0.2 * fc, 800)) * Ac;
  const AhReq = 0.5 * Math.max(Af, 2 / 3 * Avf);
  // diagonal tension at the re-entrant corner
  const AshReq = Vu / (PHI * fyv);
  // diagonal tension in the nib
  const Vc = 2 * lam * Math.min(Math.sqrt(fc), 100) * Ac;
  const phiVn = PHI * (Av * fyv + Ah * fyv + Vc);
  const half = Math.max(Vu / PHI - Vc, 0) / 2;   // lb of steel each way, at least
  // bearing, 22.8
  const Bn = PHI_BEARING * 0.85 * fc * bl * bw;
  // anchorage
  const psiT = h - d > 12 ? 1.3 : 1;
  const ldNib = straightLength(nib, fy, fc, lam, psiT), availNib = Math.max(ext - Math.max(d, 0), 0);
  const xh = xb + a;   // the hanger steel's centroid from the beam end
  const ldHan = hookLength(han, fyv, fc, lam), availHan = Math.max((h - dn) + Math.max(xh - ln, 0) - cover, 0);

  const A = (v) => [v * MM2_IN2, 'area'], FF = (v) => [v / 1000 * KN_KIP, 'force'], LL = (v) => [v * MM_IN, 'length'];
  const mk = (id, clause, parts, unit, formula, q) => {
    // the part with the greatest ratio is the line's demand and capacity
    let best = parts[0];
    for (const p of parts) if (div(p[0], p[1]) > div(best[0], best[1])) best = p;
    const ratio = div(best[0], best[1]), k = unit === 'area' ? MM2_IN2 : unit === 'force' ? KN_KIP / 1000 : MM_IN;
    return { id, clause, demand: best[0] * k, capacity: best[1] * k, unit, ratio, status: statusOf(ratio), vars: { formula }, q };
  };
  const checks = [
    mk('nib-steel', 'ACI 318-19 16.5.4 (nib taken as a bracket)', [[AsFlex, As]], 'area', 'As = Vu·a / (φ·fy·d) + Nu / (φ·fy)',
      { req: A(AsFlex), prov: A(As), Af: A(Af), An: A(An), Nu: FF(Nu), d: LL(d), Vu: FF(Vu) }),
    mk('direct-shear', 'ACI 318-19 22.9', [[AsShear, As]], 'area', 'Avf = Vu / (φ·fy·μ); As ≥ 2/3·Avf + An; Ah ≥ 0.5·(As − An)',
      { Avf: A(Avf), As: A(AsShear), prov: A(As), Ah: A(AhReq), AhProv: A(Ah), Vu: FF(Vu), lim: FF(PHI * VnMax) }),
    mk('hanger', 'Precast practice: hanger steel carries Vu; φ Table 21.2.1', [[AshReq, Ash]], 'area', 'Ash = Vu / (φ·fy)',
      { req: A(AshReq), prov: A(Ash), Vu: FF(Vu) }),
    mk('nib-diagonal', 'Precast practice; φ ACI 318-19 Table 21.2.1', [[Vu, phiVn], [half, Av * fyv], [half, Ah * fyv]], 'force', 'φVn = φ·(Av·fy + Ah·fy + 2λ·√fc′·b·d) in psi units; Av·fy and Ah·fy each ≥ (Vu/φ − 2λ·√fc′·b·d) / 2',
      { Vu: FF(Vu), cap: FF(phiVn), half: FF(half), Av: FF(Av * fyv), Ah: FF(Ah * fyv), Vc: FF(Vc) }),
    mk('bearing', 'ACI 318-19 22.8', [[Vu, Bn]], 'force', 'φBn = 0.65 · 0.85·fc′·A1', { Vu: FF(Vu), cap: FF(Bn) }),
    mk('anchorage', 'ACI 318-19 25.4.2 (straight), 25.4.3 (hooked)', [[ldNib, availNib], [ldHan, availHan]], 'length', 'ld = fy·ψt·ψg·db / ((25 or 20)·λ·√fc′); ldh = fy·ψr·ψo·ψc·db^1.5 / (55·λ·√fc′)',
      { ld: LL(ldNib), avail: LL(availNib), ldh: LL(ldHan), availh: LL(availHan) }),
  ];
  // the direct shear line compares unlike things (a force and two areas): its figures show in the words, not as one demand and capacity
  const ds = checks[1];
  ds.ratio = Math.max(div(Vu, PHI * VnMax), div(AsShear, As), div(AhReq, Ah));
  ds.status = statusOf(ds.ratio);
  if (ds.ratio === div(Vu, PHI * VnMax)) Object.assign(ds, { unit: 'force', demand: Vu / 1000 * KN_KIP, capacity: PHI * VnMax / 1000 * KN_KIP });
  else if (ds.ratio === div(AsShear, As)) Object.assign(ds, { unit: 'area', demand: AsShear * MM2_IN2, capacity: As * MM2_IN2 });
  else Object.assign(ds, { unit: 'area', demand: AhReq * MM2_IN2, capacity: Ah * MM2_IN2 });

  const ad = d > 0 ? a / d : Infinity;
  const limits = [
    { id: 'nib-depth', clause: 'Advice of the method, not a code limit', demand: c.h / 2, capacity: c.dn, unit: 'length', ratio: div(h / 2, dn), status: dn >= h / 2 - 1e-9 ? 'ok' : 'warn', vars: {}, q: { dn: LL(dn), half: LL(h / 2) } },
    { id: 'span-depth', clause: 'ACI 318-19 16.5.1', demand: ad, capacity: 1, unit: '', ratio: ad, status: ad <= 1 + 1e-9 ? 'ok' : 'fail', vars: { ad: Math.round(ad * 100) / 100 }, q: { a: LL(a), d: LL(d) } },
  ];
  if (xh < ln + cover - 1e-9) limits.push({ id: 'hanger-place', clause: 'ACI 318-19 16.5.1', demand: (ln + cover) * MM_IN, capacity: xh * MM_IN, unit: 'length', ratio: div(ln + cover, xh), status: 'fail', vars: {}, q: { at: LL(xh), least: LL(ln + cover) } });
  const figures = { d: d * MM_IN, Nu: Nu / 1000 * KN_KIP, raisedNu: F(c.Nu) < 0.2 * Vu - 1e-6, As: As * MM2_IN2, Af: Af * MM2_IN2, An: An * MM2_IN2, Avf: Avf * MM2_IN2, Ah: AhReq * MM2_IN2, Ash: AshReq * MM2_IN2, ldNib: ldNib * MM_IN, ldHan: ldHan * MM_IN, xh: xh * MM_IN };
  return { checks, limits, figures };
}

const r1 = (v) => Math.round(v * 10) / 10;
/**
 * The end of the beam to scale: x from the beam end into the beam, y down from the top; all in mm. Paths are { d, k } with k one of
 * 'outline' 'plate' 'main' 'tie' 'hanger' 'crack' 'dim' 'arrow'. It draws what was typed; it does not design anything.
 */
export function dappedDrawing(c0, result, words = {}) {
  const c = { ...dappedDefaults(c0?.units), ...c0 }, W = { hangers: 'hangers', hties: 'level ties', vties: 'upright ties', wide: 'wide', crack: 'likely cracks', ...words };
  const bar = (k) => BARS.get(c[k]) || BARS.get('#4');
  const d = result?.figures?.d ?? c.dn - c.cover - bar('nibBar').db / 2, Nu = result?.figures?.Nu ?? Math.max(c.Nu, 0.2 * c.Vu);
  const u = c.units, ox = 260, oy = 200, P = [], T = [], C = [];
  const xh = c.xb + c.a;
  const end = Math.max(c.ln + c.ext, c.ln + c.dn, xh + 150) + 120;
  // drawn spacing of the hanger stirrups: about their centroid, and never into the nib when the centroid allows it
  const room = Math.max(xh - c.ln - c.cover, 0), many = Math.min(c.hanN, 20) - 1;
  const s = many > 0 && room > 0 ? Math.min(Math.max(c.cover * 1.2, 45), 2 * room / many) : Math.max(c.cover * 1.2, 45);
  const X = (x) => ox + x, Y = (y) => oy + y;
  const path = (k, ...pts) => P.push({ k, d: pts.map((p, i) => (i ? 'L' : 'M') + r1(X(p[0])) + ' ' + r1(Y(p[1]))).join(' ') });
  const text = (x, y, str, a = 'middle') => T.push({ x: r1(X(x)), y: r1(Y(y)), s: str, a });
  path('outline', [end, 0], [0, 0], [0, c.dn], [c.ln, c.dn], [c.ln, c.h], [end, c.h]);
  path('dim', [end, -30], [end, c.h / 2 - 30], [end - 30, c.h / 2], [end + 30, c.h / 2 + 30], [end, c.h / 2 + 60], [end, c.h + 30]);   // the beam goes on
  // bearing plate under the nib
  path('plate', [c.xb - c.bl / 2, c.dn], [c.xb + c.bl / 2, c.dn], [c.xb + c.bl / 2, c.dn + 18], [c.xb - c.bl / 2, c.dn + 18], [c.xb - c.bl / 2, c.dn]);
  const arrow = (x1, y1, x2, y2) => { path('arrow', [x1, y1], [x2, y2]); const an = Math.atan2(y2 - y1, x2 - x1), k = 18; path('arrow', [x2 - k * Math.cos(an - 0.4), y2 - k * Math.sin(an - 0.4)], [x2, y2], [x2 - k * Math.cos(an + 0.4), y2 - k * Math.sin(an + 0.4)]); };
  arrow(c.xb, c.dn + 140, c.xb, c.dn + 22);
  text(c.xb, c.dn + 165, `Vu ${shown(c.Vu, 'force', u)}`);
  if (Nu > 0) { arrow(c.xb - c.bl / 2, c.dn + 36, c.xb - c.bl / 2 - 100, c.dn + 36); text(c.xb - c.bl / 2 - 40, c.dn + 66, `Nu ${shown(Nu, 'force', u)}`, 'end'); }
  // nib bars
  const xm = c.ln + c.ext;
  if (c.nibN) { path('main', [c.cover, d], [xm, d]); text(xm, d - 12, `${c.nibN} ${c.nibBar}`, 'end'); }
  // level ties above the nib bars
  const nTh = Math.min(c.thN, 12);
  for (let i = 0; i < nTh; i++) { const y = d - (i + 1) * (d * 2 / 3) / nTh; path('tie', [c.cover, y], [Math.min(c.ln + d, end - 20), y]); }
  // upright ties in the nib
  const nTv = Math.min(c.tvN, 12), x1 = Math.max(c.ln - c.cover, c.cover), x0 = c.cover + (x1 - c.cover) * 0.3;
  for (let i = 0; i < nTv; i++) { const x = nTv > 1 ? x0 + i * (x1 - x0) / (nTv - 1) : (x0 + x1) / 2; path('tie', [x, c.cover], [x, c.dn - c.cover]); }
  // hanger stirrups about their centroid
  const nH = Math.min(c.hanN, 20);
  for (let i = 0; i < nH; i++) { const x = xh + (i - (nH - 1) / 2) * s; path('hanger', [x, c.cover], [x, c.h - c.cover]); }
  // the two likely cracks: from the re-entrant corner into the beam, and across the nib
  path('crack', [c.ln, c.dn], [c.ln + c.dn, 0]);
  path('crack', [c.xb + c.bl / 2, c.dn], [c.ln, 0]);
  // labels and dimensions
  const dim = (ax, ay, bx, by, str, tx, ty, al = 'middle') => { path('dim', [ax, ay], [bx, by]); text(tx, ty, str, al); };
  dim(-60, 0, -60, c.h, `h ${shown(c.h, 'length', u)}`, -70, c.h - 20, 'end');
  dim(-30, 0, -30, c.dn, `${shown(c.dn, 'length', u)}`, -40, c.dn / 2, 'end');
  dim(0, -40, c.ln, -40, `${shown(c.ln, 'length', u)}`, c.ln / 2, -50);
  dim(c.xb, -100, xh, -100, `a ${shown(c.a, 'length', u)}`, (c.xb + xh) / 2, -110);
  if (nH) text(xh, c.h + 45, `${c.hanN} ${c.hanBar} ${W.hangers}`, 'start');
  text(xh, c.h + 75, `${c.thN} ${c.thBar} ${W.hties}, ${c.tvN} ${c.tvBar} ${W.vties}`, 'start');
  text(end, c.h + 105, `${shown(c.bw, 'length', u)} ${W.wide}`, 'end');
  text(c.ln + c.dn, -10, W.crack, 'start');
  return { w: r1(ox + Math.max(end + 90, xh + 520)), h: r1(oy + c.h + 140), paths: P, texts: T, circles: C };
}
