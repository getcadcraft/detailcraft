/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-design-aisc.js — steel member checks to ANSI/AISC 360-16 (LRFD), doubly symmetric I-shapes, rolled or welded from three plates (0.7 SU.878,
 * session make-07). DOM-free, imports nothing. Units: mm, N, MPa, N·mm. Every function names the clause it follows; the
 * engine (frame-design.js) calls them and the report prints the clauses.
 *
 * Built: tension yielding (D2) and rupture when an effective net area is given; compression, flexural buckling about
 * both axes and torsional / flexural-torsional buckling (E3, E4), with the effective area of slender flanges and webs (E7); major-axis flexure with lateral-torsional buckling and
 * flange local buckling (F2, F3); minor-axis flexure (F6); shear of the web and, in the weak direction, of the flanges
 * (G2, G4); bending + axial force (H1.1). NOT built (the check says "not checked", never a number): slender elements
 * in bending of rolled shapes (F3 slender, F4 web), a welded web past the proportions of F13.2, the weld between web and flanges, torsion (H3), shapes other than I, second-order effects (Chapter C: the
 * analysis is first order — use the direct analysis method's B1/B2 or a second-order run before relying on a result).
 *
 * Welded (shape.welded: two equal flanges, no stiffeners): h is the clear distance between the flanges; the flange limits have kc (Table B4.1a case 2, B4.1b case 11); a web
 * that is not compact goes by F4, a slender one by F5; shear by G2.1(b), kv = 5.34 and φ = 0.90. Where the forms were read, as the Specification itself is not quoted here:
 * Latif & White, Engineering Journal 2022 Q2, figures 2 and 3 (kc, λrf, F3, F4, F5, rt, Lp, Lr); FHWA-HIF-19-063 (the web's factors Rpc and Rpg, AASHTO's and AISC's are the
 * same); Modern Steel Construction, August 2017 (Cv1).
 *
 *   props(shape, sec) → section properties used here (Zx, Sx, ry, rts, ho, Cw …)
 *   slender(p, fy, E) → { compression, bending }   each null or { why, clause }: bending: what stops its check (F3 slender, F4 web); compression: what E7 lowers
 *   tension(p, fy, fu, Ae?) → { phiPn, clause }
 *   compression(p, fy, E, G, Lcy, Lcz, Lt) → { phiPn, Ae, mode, Fcr, Fe, KLr }
 *   flexureMajor(p, fy, E, Lb, Cb) → { phiMn, Mp, Lp, Lr, zone }
 *   flexureMinor(p, fy, E) → { phiMn }
 *   shearMajor(p, fy, E) · shearMinor(p, fy, E) → { phiVn, phi, Cv }
 *   cb(M) → Cb of AISC F1-1 from the segment's moments { max, a, b, c } (absolute values)
 *   interaction(Pr, Pc, Mrx, Mcx, Mry, Mcy) → { ratio, eq } (H1-1a / H1-1b)
 */
export const EDITION = 'ANSI/AISC 360-16';
const FILLET = 1 - Math.PI / 4, FC = 0.2234;       // spandrel area / r² and its centroid distance from the corner / r

/** kc of the flange of a welded section: how firmly its web holds it (Table B4.1a and B4.1b, note a). */
export const kcOf = (htw) => Math.min(0.76, Math.max(0.35, 4 / Math.sqrt(htw)));

export function props(shape, sec) {
  const { d, bf, tw, tf } = shape, r = shape.r || 0;
  const ho = d - tf, hc = d - 2 * tf, hw = shape.welded ? hc : hc - 2 * r;          // hw: clear between the fillets (AISC h = d − 2k)
  const Af = FILLET * r * r;
  const Zx = bf * tf * (d - tf) + tw * hc * hc / 4 + 4 * Af * (hc / 2 - FC * r);
  const Zy = tf * bf * bf / 2 + hc * tw * tw / 4 + 4 * Af * (tw / 2 + FC * r);
  const Sx = sec.Iy / (d / 2), Sy = sec.Iz / (bf / 2);
  const Cw = sec.Iz * ho * ho / 4;
  const rx = Math.sqrt(sec.Iy / sec.A), ry = Math.sqrt(sec.Iz / sec.A);
  const rts = Math.sqrt(Math.sqrt(sec.Iz * Cw) / Sx);
  return { d, bf, tw, tf, r, ho, hw, A: sec.A, Ix: sec.Iy, Iy: sec.Iz, J: sec.J, Zx, Zy, Sx, Sy, Cw, rx, ry, rts, htw: hw / tw, bt: bf / (2 * tf), ...(shape.welded ? { welded: true, kc: kcOf(hw / tw), aw: hw * tw / (bf * tf) } : {}) };
}

/** Table B4.1a cases 1 and 2: the flange's limit in compression. */
const flangeLimit = (p, k) => (p.welded ? 0.64 * Math.sqrt(p.kc) : 0.56) * k;

/** The slender elements: in bending what we do not build, in compression what lowers the area (effectiveArea): { compression, bending } = null | { why, clause }. */
export function slender(p, fy, E) {
  const k = Math.sqrt(E / fy);
  const out = { compression: null, bending: null };
  if (p.bt > flangeLimit(p, k) || p.htw > 1.49 * k) out.compression = { why: p.bt > flangeLimit(p, k) ? 'slender-compression' : 'slender-web-compression', clause: 'E7' };       // Table B4.1a cases 1, 2, 5
  if (p.welded) {                                                                 // F13.2: no stiffeners, so the panel is as long as the member
    if (p.htw > Math.min(260, 0.40 * E / fy) || p.aw > 10) out.bending = { why: 'web-too-thin', clause: 'F13.2' };
    return out;
  }
  if (p.bt > 1.0 * k) out.bending = { why: 'slender-flange', clause: 'F3' };                                     // Table B4.1b case 10 (λr)
  else if (p.htw > 3.76 * k) out.bending = { why: 'noncompact-web', clause: 'F4' };                              // case 15 (λp)
  return out;
}

export function tension(p, fy, fu, Ae = null) {
  const yielding = 0.9 * fy * p.A;                                              // (D2-1), φt = 0.90
  const rupture = Ae ? 0.75 * fu * Ae : Infinity;                               // (D2-2), φt = 0.75
  return { phiPn: Math.min(yielding, rupture), yielding, rupture, clause: rupture < yielding ? 'D2(b)' : 'D2(a)' };
}

/**
 * The area that works at the stress Fcr when a flange or the web is slender (E7-2, E7-3, E7-5; Table E7.1). The constants are those printed by Geschwindner and
 * Troemner, "Notes on the AISC 360-16 Provisions for Slender Compression Elements in Compression Members", Engineering Journal 2016 Q3, Table 1.
 */
export function effectiveArea(p, fy, E, Fcr) {
  const k = Math.sqrt(E / fy);
  let A = p.A;
  for (const [b, t, lr, c1, c2, n] of [[p.bf / 2, p.tf, flangeLimit(p, k), 0.22, 1.49, 4], [p.hw, p.tw, 1.49 * k, 0.18, 1.31, 1]]) {
    if (b / t <= lr * Math.sqrt(fy / Fcr)) continue;                              // (E7-2)
    const q = c2 * lr / (b / t) * Math.sqrt(fy / Fcr);                              // √(Fel / Fcr), Fel of (E7-5)
    A -= n * t * (b - Math.min(b, b * (1 - c1 * q) * q));                           // (E7-3)
  }
  return A;
}

export function compression(p, fy, E, G, Lcy, Lcz, Lt) {
  const Feof = (KLr) => Math.PI * Math.PI * E / (KLr * KLr);
  const Fcr = (Fe) => (fy / Fe <= 2.25 ? Math.pow(0.658, fy / Fe) * fy : 0.877 * Fe);        // (E3-2), (E3-3); Fy/Fe ≤ 2.25 ⇔ KL/r ≤ 4.71√(E/Fy)
  const KLry = Lcy / p.rx, KLrz = Lcz / p.ry;
  const Fey = Feof(KLry), Fez = Feof(KLrz);
  const Fet = (Math.PI * Math.PI * E * p.Cw / (Lt * Lt) + G * p.J) / (p.Ix + p.Iy);          // (E4-4), doubly symmetric
  const cands = [['y', Fey, KLry], ['z', Fez, KLrz], ['t', Fet, null]];
  const [mode, Fe, KLr] = cands.reduce((a, b) => (b[1] < a[1] ? b : a));
  const fcr = Fcr(Fe), Ae = effectiveArea(p, fy, E, fcr);
  return { phiPn: 0.9 * fcr * Ae, Ae, mode, Fe, Fcr: fcr, KLr, KLry, KLrz, Fey, Fez, Fet };
}

export function cb(M) {
  const { max, a, b, c } = M;
  return max < 1e-9 ? 1 : 12.5 * max / (2.5 * max + 3 * a + 4 * b + 3 * c);                  // (F1-1), Rm = 1
}

/**
 * A welded section whose web is not compact: F4 (noncompact) or F5 (slender), doubly symmetric, so the tension flange never yields first. Rpg lowers what the slender
 * web leaves to the flange; Rpc goes from the shape factor at λpw to 1 at λrw. The flange's own buckling: F4-13, F4-14; F5-8, F5-9.
 */
function flexureThinWeb(p, fy, E, Lb, Cb) {
  const k = Math.sqrt(E / fy), FL = 0.7 * fy, thin = p.htw > 5.70 * k, My = fy * p.Sx, Mp = Math.min(fy * p.Zx, 1.6 * My);
  const rt = p.bf / Math.sqrt(12 * (1 + p.aw / 6));                                            // (F4-11)
  const Rpg = thin ? Math.min(1, 1 - p.aw / (1200 + 300 * p.aw) * (p.htw - 5.70 * k)) : 1;     // (F5-6)
  const Rpc = thin ? 1 : Math.min(Mp / My, Mp / My - (Mp / My - 1) * (p.htw - 3.76 * k) / ((5.70 - 3.76) * k));     // (F4-9b)
  const top = Rpc * My, x = p.J / (p.Sx * p.ho), q = Lb / rt;
  const Lp = 1.1 * rt * k;                                                                     // (F4-7)
  const Lr = thin ? Math.PI * rt * Math.sqrt(E / FL) : 1.95 * rt * E / FL * Math.sqrt(x + Math.sqrt(x * x + 6.76 * (FL / E) ** 2));     // (F5-5), (F4-8)
  let Mn = top, zone = 'plastic';
  if (Lb > Lr) { Mn = Math.min(top, Cb * Math.PI ** 2 * E / (q * q) * Math.sqrt(1 + (thin ? 0 : 0.078 * x * q * q)) * p.Sx); zone = 'elastic'; }     // (F4-5), (F5-4)
  else if (Lb > Lp) { Mn = Math.min(top, Cb * (top - (top - FL * p.Sx) * (Lb - Lp) / (Lr - Lp))); zone = 'inelastic'; }                             // (F4-2), (F5-3)
  const lp = 0.38 * k, lr = 0.95 * Math.sqrt(p.kc * E / FL);                                     // Table B4.1b case 11
  let flb = null;
  if (p.bt > lp) { flb = p.bt > lr ? 0.9 * E * p.kc * p.Sx / (p.bt * p.bt) : top - (top - FL * p.Sx) * (p.bt - lp) / (lr - lp); Mn = Math.min(Mn, flb); flb *= Rpg; }
  return { phiMn: 0.9 * Rpg * Mn, Mp, Lp, Lr, zone, flb, Cb, Rpg, Rpc, clause: thin ? 'F5' : 'F4' };
}

export function flexureMajor(p, fy, E, Lb, Cb) {
  if (p.welded && p.htw > 3.76 * Math.sqrt(E / fy)) return flexureThinWeb(p, fy, E, Lb, Cb);
  const Mp = fy * p.Zx;
  const Lp = 1.76 * p.ry * Math.sqrt(E / fy);                                                 // (F2-5)
  const c = 1;                                                                                // doubly symmetric I (F2-8a)
  const x = p.J * c / (p.Sx * p.ho);
  const Lr = 1.95 * p.rts * E / (0.7 * fy) * Math.sqrt(x + Math.sqrt(x * x + 6.76 * Math.pow(0.7 * fy / E, 2)));   // (F2-6)
  let Mn, zone;
  if (Lb <= Lp) { Mn = Mp; zone = 'plastic'; }
  else if (Lb <= Lr) { Mn = Math.min(Mp, Cb * (Mp - (Mp - 0.7 * fy * p.Sx) * (Lb - Lp) / (Lr - Lp))); zone = 'inelastic'; }   // (F2-2)
  else {
    const q = Lb / p.rts;
    const Fcr = Cb * Math.PI * Math.PI * E / (q * q) * Math.sqrt(1 + 0.078 * x * q * q);     // (F2-4)
    Mn = Math.min(Mp, Fcr * p.Sx); zone = 'elastic';                                          // (F2-3)
  }
  // flange local buckling of a noncompact flange (F3-1): Table B4.1b cases 10 and 11, λp = 0.38√(E/Fy), λr = 1.0√(E/Fy), welded 0.95√(kc E/FL); of a slender welded one (F3-2)
  const k = Math.sqrt(E / fy), lp = 0.38 * k, lr = p.welded ? 0.95 * Math.sqrt(p.kc * E / (0.7 * fy)) : 1.0 * k;
  let flb = null;
  if (p.bt > lp) { flb = p.welded && p.bt > lr ? 0.9 * E * p.kc * p.Sx / (p.bt * p.bt) : Mp - (Mp - 0.7 * fy * p.Sx) * (p.bt - lp) / (lr - lp); Mn = Math.min(Mn, flb); }
  return { phiMn: 0.9 * Mn, Mp, Lp, Lr, zone, flb, Cb, clause: flb ? 'F2, F3' : 'F2' };
}

export function flexureMinor(p, fy, E) {
  const Mp = Math.min(fy * p.Zy, 1.6 * fy * p.Sy);                                            // (F6-1)
  const k = Math.sqrt(E / fy), lp = 0.38 * k, lr = 1.0 * k;
  let Mn = Mp;
  if (p.bt > lp) Mn = Math.min(Mp, fy * p.Zy - (fy * p.Zy - 0.7 * fy * p.Sy) * (p.bt - lp) / (lr - lp));   // (F6-2)
  if (p.welded && p.bt > lr) Mn = Math.min(Mn, 0.69 * E / (p.bt * p.bt) * p.Sy);                        // (F6-3), (F6-4)
  return { phiMn: 0.9 * Mn, Mp };
}

export function cv(h_t, kv, fy, E) {
  const a = Math.sqrt(kv * E / fy);
  if (h_t <= 1.10 * a) return 1;                                                              // (G2-3)
  if (h_t <= 1.37 * a) return 1.10 * a / h_t;                                                 // (G2-4)
  return 1.51 * kv * E / (h_t * h_t * fy);                                                    // (G2-5)
}
export function shearMajor(p, fy, E) {
  const Aw = p.d * p.tw;                                                                      // (G2-1)
  if (p.welded) { const a = 1.10 * Math.sqrt(5.34 * E / fy), C = Math.min(1, a / p.htw); return { phiVn: 0.9 * 0.6 * fy * Aw * C, phi: 0.9, Cv: C }; }     // G2.1(b): (G2-3), (G2-4), no stiffeners
  if (p.htw <= 2.24 * Math.sqrt(E / fy)) return { phiVn: 1.0 * 0.6 * fy * Aw, phi: 1.0, Cv: 1 };       // G2.1(a)
  const C = cv(p.htw, 5, fy, E);
  return { phiVn: 0.9 * 0.6 * fy * Aw * C, phi: 0.9, Cv: C };
}
export function shearMinor(p, fy, E) {
  const Aw = 2 * p.bf * p.tf;                                                                 // G4: Aw = bf tf per flange, kv = 1.2
  const C = cv(p.bt * 1, 1.2, fy, E);
  return { phiVn: 0.9 * 0.6 * fy * Aw * C, phi: 0.9, Cv: C };
}

export function interaction(Pr, Pc, Mrx, Mcx, Mry, Mcy) {
  const m = Mrx / Mcx + Mry / Mcy, a = Pr / Pc;
  return a >= 0.2 ? { ratio: a + 8 / 9 * m, eq: 'H1-1a' } : { ratio: a / 2 + m, eq: 'H1-1b' };
}
