/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-welded-i.mjs — the check of an I-shape welded from three plates to AISC 360-16 (frame/frame-design-aisc.js), against the same rules written again here in kips and inches,
 * AISC's Example E.2 (a built-up column with a slender web), what must hold where one rule hands over to the next, and a whole beam through the Analysis tab's check.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public_html/assets/apps/detailcraft', 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
await load('model.js');
const A = await load('frame/frame-design-aisc.js'), D = await load('frame/frame-design.js'), AN = await load('analysis.js'), { cleanCustom, getProfile } = await load('profiles.js'), { sectionOf } = await load('frame/frame-model.js');
let n = 0, bad = 0; const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol * Math.abs(b), `${what}: ${a} for ${b}`);
const IN = 25.4, KSI = 6.894757293168, KIP = 4448.2216, E = 29000, own = (d, bf, tw, tf, r = 0) => getProfile('W', [cleanCustom({ name: 'W', kind: 'I', d, bf, tw, tf, r }).profile]);
/** A section of flanges bf × tf and a web h × tw, inches. */
const sec = (h, tw, bf, tf) => { const q = own((h + 2 * tf) * IN, bf * IN, tw * IN, tf * IN), s = { ...sectionOf(q), shape: { kind: 'I', d: q.d, bf: q.bf, tw: q.tw, tf: q.tf, r: q.r, welded: true } }; return { p: A.props(s.shape, s), h, tw, bf, tf, s }; };
/** Its strength in major bending, kip-in, from the plates alone. */
function hand({ h, tw, bf, tf }, Fy, Lb, Cb = 1) {
  const d = h + 2 * tf, ho = h + tf, I = (bf * d ** 3 - (bf - tw) * h ** 3) / 12, Sx = 2 * I / d, Zx = bf * tf * ho + tw * h * h / 4, J = (2 * bf * tf ** 3 + h * tw ** 3) / 3, aw = h * tw / bf / tf, w = h / tw, f = bf / 2 / tf;
  const root = Math.sqrt(E / Fy), kc = Math.max(0.35, Math.min(0.76, 4 / Math.sqrt(w))), lp = 0.38 * root, lr = 0.95 * Math.sqrt(kc * E / 0.7 / Fy), My = Fy * Sx, slender = w > 5.7 * root, compact = w <= 3.76 * root;
  const Mp = compact ? Fy * Zx : Math.min(Fy * Zx, 1.6 * My), top = compact ? Mp : slender ? My : Mp - (Mp - My) * (w - 3.76 * root) / (1.94 * root), Rpg = slender ? 1 - aw / (1200 + 300 * aw) * (w - 5.7 * root) : 1;
  const Iy = (2 * tf * bf ** 3 + h * tw ** 3) / 12, ry = Math.sqrt(Iy / (2 * bf * tf + h * tw)), r = compact ? Math.sqrt(Iy * ho / 2 / Sx) : bf / Math.sqrt(12 + 2 * aw), Lp = compact ? 1.76 * ry * root : 1.1 * r * root, x = slender ? 0 : J / Sx / ho;
  const Fe = (L) => Math.PI ** 2 * E / (L / r) ** 2 * Math.sqrt(1 + 0.078 * x * (L / r) ** 2); let lo = Lp, hi = 1e5; for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (Fe(m) > 0.7 * Fy) lo = m; else hi = m; }     // Lr: where the elastic stress comes down to 0.7 Fy
  const ltb = Lb <= Lp ? top : Lb <= lo ? Cb * (top - (top - 0.7 * My) * (Lb - Lp) / (lo - Lp)) : Cb * Fe(Lb) * Sx, flb = f <= lp ? top : f <= lr ? top - (top - 0.7 * My) * (f - lp) / (lr - lp) : 0.9 * E * kc * Sx / f ** 2;
  return 0.9 * Rpg * Math.min(top, ltb, flb);
}
const M = (q, Fy, Lb, Cb = 1) => A.flexureMajor(q.p, Fy * KSI, E * KSI, Lb * IN, Cb);

{ // every pair of a compact, noncompact and slender web with a compact, noncompact and slender flange, at three lengths
  const seen = new Set();
  for (const [web, h, tw] of [['compact', 20, 0.375], ['noncompact', 30, 0.25], ['slender', 40, 0.25]]) for (const [fl, bf, tf] of [['compact', 10, 1], ['noncompact', 14, 0.5], ['slender', 20, 0.375]]) for (const Lb of [24, 160, 600]) for (const Cb of [1, 1.6]) {
    const q = sec(h, tw, bf, tf), g = M(q, 50, Lb, Cb); near(g.phiMn, hand(q, 50, Lb, Cb) * KIP * IN, 0.004, `${web} web, ${fl} flange, ${Lb} in, Cb ${Cb}`); seen.add(web + g.zone + g.clause);
  }
  for (const w of ['compactplasticF2', 'compactinelasticF2', 'compactelasticF2', 'noncompactplasticF4', 'noncompactinelasticF4', 'noncompactelasticF4', 'slenderplasticF5', 'slenderinelasticF5', 'slenderelasticF5']) ok([...seen].some((s) => s.startsWith(w)), w + ' was worked out');
}
{ // no step where one rule ends and the next begins
  const root = Math.sqrt(E / 50), join = (at, make, tol, what) => near(make(at * 1.0001), make(at * 0.9999), tol, what), web = (w) => M(sec(30, 30 / w, 10, 1), 50, 24).phiMn;
  join(5.7 * root, web, 0.004, 'noncompact to slender web'); join(3.76 * root, web, 0.004, 'compact to noncompact web, short');
  const lr = 0.95 * Math.sqrt(0.35 * E / 35); for (const tw of [0.375, 0.2]) { const h = 40, kc = Math.max(0.35, Math.min(0.76, 4 / Math.sqrt(h / tw))), l = 0.95 * Math.sqrt(kc * E / 35); join(l, (f) => M(sec(h, tw, 2 * f * 0.5, 0.5), 50, 24).phiMn, 0.01, 'noncompact to slender flange, web ' + tw); }
  ok(lr > 0, 'kc has a floor'); near(A.kcOf(400), 0.35, 1e-9, 'kc, thin web'); near(A.kcOf(20), 0.76, 1e-9, 'kc, thick web'); near(A.kcOf(29), 0.743, 1e-3, 'kc of AISC Example E.3');
  let last = Infinity; for (let L = 10; L < 900; L += 10) { const m = M(sec(40, 0.25, 12, 0.75), 50, L).phiMn; ok(m <= last + 1, 'a longer length is never stronger, ' + L); last = m; }
  join(1.0 * root, (f) => A.flexureMinor(sec(20, 0.375, 2 * f * 0.4, 0.4).p, 50 * KSI, E * KSI).phiMn, 0.02, 'weak way, noncompact to slender flange');
}
{ // AISC Example E.2: flanges PL1x8, web PL1/4x15, Fy 50, 15 ft: 506 kips by the 2010 method (Q); by E7 of 2016, with 12.6 in of the web at work, a little under it
  const q = sec(15, 0.25, 8, 1), L = 180 * IN, c = A.compression(q.p, 50 * KSI, E * KSI, 11200 * KSI, L, L, L); near(c.KLr, 86.5, 0.002, 'E.2 slenderness'); near(c.Fe / KSI, 38.3, 0.005, 'E.2 Fe, printed from a rounded radius');
  const F = 0.658 ** (50 / 38.25) * 50, l = 35.88 * Math.sqrt(50 / F), z = 1.31 * l / 60, be = 15 * (1 - 0.18 * z) * z; near(c.phiPn / KIP, 0.9 * F * (16 + be / 4), 0.003, 'E.2 strength'); ok(c.phiPn / KIP > 0.97 * 506 && c.phiPn / KIP < 506, 'E.2 near the older figure: ' + c.phiPn / KIP);
  // Example E.3: flanges PL3/8x10 1/2, web PL1/4x7 1/4: the flange is slender with kc, and would not be with a rolled one's limit at its edge
  const s = sec(7.25, 0.25, 10.5, 0.375); ok(s.p.bt > 0.64 * Math.sqrt(0.743 * E / 50) && A.slender(s.p, 50 * KSI, E * KSI).compression.why === 'slender-compression', 'E.3 slender flange'); near(s.p.A / IN ** 2, 9.69, 0.001, 'E.3 area');
}
{ // a rolled section with a slender web, W30x90: E7 in the form Geschwindner and Troemner print it for a web (Engineering Journal 2016 Q3, Eq. 7)
  const w = getProfile('W30x90'), a = sectionOf(w), q = A.props({ kind: 'I', d: w.d, bf: w.bf, tw: w.tw, tf: w.tf, r: w.r }, a), E2 = 199948;
  for (const F of [345, 300, 200, 120]) { const r = Math.sqrt(E2 / F), be = Math.min(q.hw, 1.95 * q.tw * r * (1 - 0.351 / q.htw * r)); near(A.effectiveArea(q, 345, E2, F), q.htw > 1.49 * r ? q.A - (q.hw - be) * q.tw : q.A, 0.002, 'W30x90 at ' + F); }
  ok(A.effectiveArea(q, 345, E2, 345) < 0.93 * q.A, 'and it is well under the whole one');
}
{ // shear without stiffeners: the depth of the whole section, kv 5.34, and never the 1.00 of rolled webs
  const V = (q, Fy) => A.shearMajor(q.p, Fy * KSI, E * KSI), thick = sec(20, 0.5, 10, 1), thin = sec(40, 0.25, 12, 0.75); near(V(thick, 50).phiVn / KIP, 0.9 * 0.6 * 50 * 22 * 0.5, 1e-3, 'stocky web'); near(V(thin, 50).phiVn / KIP, 0.9 * 0.6 * 50 * 41.5 * 0.25 * 1.1 * Math.sqrt(5.34 * E / 50) / 160, 1e-3, 'thin web');
}
{ // past the proportions of F13.2 no figure is given
  const S = (q) => A.slender(q.p, 50 * KSI, E * KSI).bending; ok(!S(sec(57, 0.25, 12, 1)), 'h/tw 228'); ok(S(sec(59, 0.25, 12, 1))?.why === 'web-too-thin', 'h/tw 236 is over 0.40 E/Fy'); ok(S(sec(60, 0.5, 5, 0.5))?.why === 'web-too-thin', 'aw 12');
  ok(A.props({ d: 500, bf: 200, tw: 8, tf: 12, r: 10, welded: true }, sec(20, 0.375, 10, 1).s).hw === 476, 'h is clear between the flanges, whatever fillet was typed');
}
{ // the beam of the request: flanges PL12x200, web PL6x750, 9 m, held at its ends and in the middle, 12 kN/m
  const P = cleanCustom({ name: 'WB', kind: 'I', d: 774, bf: 200, tw: 6, tf: 12, r: 0 }).profile, hold = [true, true, true, true, false, false];
  const state = { name: 't', members: [{ id: 'q', name: 'q', type: 'beam', profile: 'WB', start: [0, 0, 0], end: [9000, 0, 0], rotation: 0, material: 'A992' }], connections: [], profiles: [P], plates: [] };
  const an = AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), beamEnds: 'rigid', cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 0, loads: [{ type: 'udl', member: 'q', dir: 'Z', w: -12 }] }], combos: [{ id: 'U', name: 'U', limit: 'strength', clause: 'x', factors: [{ case: 'D', f: 1.4 }] }],
    supports: [{ at: [0, 0, 0], fix: hold }, { at: [9000, 0, 0], fix: [false, ...hold.slice(1)] }] });
  const { frame, sol } = AN.analyse(state, an), model = frame.model; ok(sol.ok, 'solved: ' + JSON.stringify(sol.error) + JSON.stringify(an.cases));
  if (sol.ok) for (const [code, want] of [['asce-aisc', 'partial'], ['en', 'not-checked']]) {
    const r = D.checkFrame(model, sol, D.cleanDesign({ code, grade: code === 'en' ? 'S355' : 'A992', lbRatio: 0.5 })), q = r.members[0]; ok(q.status === want, `${code}: ${q.status} ${q.why || ''}`);
    if (code === 'en') { ok(q.why === 'welded', 'not to EN'); continue; }
    ok(q.partial.includes('web-weld') && q.partial.length === 1, 'the weld of the web is said: ' + q.partial); const b = q.sets[0].checks.find((c) => c.id === 'bending-y'); ok(['F4', 'F5'].some((c) => b.clause.includes(c)), b.clause);
    near(b.demand, 1.4 * 12 * 9000 ** 2 / 8, 0.01, 'its moment'); near(b.capacity, hand({ h: 750 / IN, tw: 6 / IN, bf: 200 / IN, tf: 12 / IN }, 345 / KSI, 4500 / IN, A.cb({ max: 1, a: 0.4375, b: 0.75, c: 0.9375 })) * KIP * IN, 0.006, 'its strength');
  }
}
console.log(`${n - bad} of ${n} checks pass`); process.exit(bad ? 1 : 0);
