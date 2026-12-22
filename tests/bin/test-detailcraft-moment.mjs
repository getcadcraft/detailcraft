#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-moment.mjs — flange plates (a moment connection) at a column's flange and web, level and sloped; complete and partial joint
 * penetration welds there and at end plates and base plates; what the drawings, lists, NC, IFC and frame make of them; older files as before.
 * Figures are worked by hand from the shapes' tables (W14x90: d 355.6, bf 368.3, tf 18.034, tw 11.176; W16x31: d 403.86, bf 140.462, tf 11.176;
 * W18x50: d 457.2, bf 190.5, tf 14.478). Invented examples only.
 *   node bin/test-detailcraft-moment.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const T = await load('i18n.js'), tongue = (l) => T.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')) });
tongue('en');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), Cn = await load('connections.js'), Tp = await load('conn-templates.js');
const Gm = await load('geom.js'), Cl = await load('clash.js'), Pp = await load('prep.js'), Nc = await load('nc1.js'), Ks = await load('kiss.js'), Wl = await load('weld-list.js'), An = await load('analysis.js'), Rb = await load('rebar.js'), Jc = await load('joint-check.js'), { writeIfc } = await load('ifc.js'), { sampleModel } = await load('sample.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const model = (fn) => { const m = new Md.Model(Md.starterState('Moment')); m.change('set', fn); return m; };
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const drawn = (m, b, k) => Dw.drawingSet(m.state, b, k, { date: '2026-12-21', paper: 'A3' }).sheets;
const shop = (b, k) => Sh.shopSet(b, k, { model: 'Moment', date: '2026-12-21', paper: 'A3', weld: () => '' }).sheets;

/** A W14x90 column at the origin, turned rot, and a beam from it at z 4000 out along +x, 6000 long in plan. flip: the beam drawn toward the column. */
const make = (rot, params = {}, { rise = 0, skew = 0, flip = false, beam = 'W16x31', type = 'moment', column = 'W14x90', position } = {}) => {
  const id = {}, near_ = [0, 0, 4000], far = [6000, 6000 * skew, 4000 + rise];
  const m = model((tx) => {
    id.c = tx.addMember({ type: 'column', profile: column, start: [0, 0, 0], end: [0, 0, 8000], rotation: rot, ...(position ? { position } : {}) });
    id.b = tx.addMember({ type: 'beam', profile: beam, start: flip ? far : near_, end: flip ? near_ : far });
    id.j = tx.addConnection({ type, beam: id.b, end: flip ? 'end' : 'start', column: id.c, params });
  });
  const b = build(m.state), k = markParts(b), p = (s) => b.byId.get(id.j + s), mine = b.problems.filter((x) => x.ref === id.j);
  return { m, id, b, k, top: p('.top'), bottom: p('.bottom'), web: p('.plate'), beam: b.byId.get(id.b), col: b.byId.get(id.c), said: mine.map((x) => x.text).join(' | '), hard: mine.some((x) => x.hard), pending: b.welds.filter((w) => w.pending).length };
};
const DONE = { fpWeld: 8, weld: 6, fpGauge: 86 };           // fillets decided; bolts 27.2 from the edge of a 140.462 flange
const CJP = { fpJoint: 1, fpBevel: 45, fpRoot: 6, fpBack: 1, weld: 6, fpGauge: 86 }, PJP = { fpJoint: 2, fpBevel: 45, fpDepth: 12, fpThroat: 9, weld: 6, fpGauge: 86 };
/** The corners of a plate in the world. */
const corners = (p) => (p.outline ? p.outline.pts.map((q) => [q[0], q[1]]) : [[0, -p.profile.b / 2], [p.length, -p.profile.b / 2], [p.length, p.profile.b / 2], [0, p.profile.b / 2]])
  .flatMap(([x, v]) => [-1, 1].map((s) => Gm.toWorld(p.frame, x, v, s * p.profile.t / 2, p.voff)));
const minX = (p) => Math.min(...corners(p).map((c) => c[0]));
/** Every bolt runs through exactly two holes, both on its line: worked from the parts' own holes, not from the connection. */
const fits = (b) => {
  const holes = b.parts.flatMap((p) => p.holes.map((h) => Dw.holeGeom(p, h).c));
  return b.bolts.every((x) => holes.filter((h) => { const d = h.map((v, i) => v - x.head[i]), s = d.reduce((a, v, i) => a + v * x.axis[i], 0); return s > 0 && s < x.grip && Math.hypot(...d.map((v, i) => v - s * x.axis[i])) < 0.02; }).length === 2);
};
const clashes = (q) => Cl.clashCheck(q.m.state, q.b).clashes.length;

// ---- 1. level, at the column's flange: face at 355.6/2 = 177.8, the beam 13 off it
for (const flip of [false, true]) {
  const q = make(0, DONE, { flip }), tag = 'flange' + (flip ? ', beam drawn the other way' : '');
  ok(q.top && q.bottom && q.web && !q.said && !clashes(q), tag + ': three plates, nothing to say, no clash', q.said);
  near(q.beam.length, 6000 - 177.8 - 13, 0.01, tag + ': the beam is cut to 5809.2');
  near(q.top.length, 13 + 50 + 2 * 75 + 40, 0.01, tag + ': plate 253 long'); near(q.top.profile.b, 150, 1e-9, tag + ': as wide as set'); ok(!q.top.outline, tag + ': straight');
  near(minX(q.top), 177.8, 0.01, tag + ': the plate touches the column');
  // z: the beam is centered at 4000 − 403.86/2 (top of steel on the line), the plates 10 (half of 20) outside its flanges
  near(q.top.start[2], 4010, 0.01, tag + ': top plate on the top flange'); near(q.bottom.start[2], 4000 - 403.86 - 10, 0.01, tag + ': bottom plate under the bottom flange');
  ok(q.b.bolts.length === 15 && fits(q.b), tag + ': 12 flange bolts and 3 web bolts, each through two holes', q.b.bolts.length);
  const fb = q.b.bolts.filter((x) => Math.abs(x.axis[2]) > 0.9), wb = q.b.bolts.filter((x) => Math.abs(x.axis[1]) > 0.9);
  ok(fb.length === 12 && fb.every((x) => x.length === 65 && Math.abs(x.grip - 31.176) < 1e-6), tag + ': flange bolts: grip 20 + 11.176, and 30 makes 65');
  ok(wb.length === 3 && wb.every((x) => x.length === 50), tag + ': web bolts: grip 10 + 6.985, and 30 makes 50');
  ok([...new Set(fb.map((x) => Math.round((x.head[0] - 177.8) * 100) / 100))].sort((a, c) => a - c).join() === '63,138,213', tag + ': rows at 63, 138 and 213 from the column');
  ok(q.beam.holes.filter((h) => h.face === 'top').length === 6 && q.beam.holes.filter((h) => h.face === 'bottom').length === 6 && q.beam.holes.filter((h) => h.face === 'web').length === 3, tag + ': the beam drilled in its flanges and web');
  ok(['top', 'bottom', 'web'].every((n) => q.k.asmOf.get(q[n].id) === q.id.c) && q.k.partMark.get(q.top.id) === q.k.partMark.get(q.bottom.id), tag + ': the plates go with the column; top and bottom are one mark');
  const w = q.b.welds; ok(w.length === 3 && w.every((x) => x.kind === 'fillet' && !x.pending) && w.filter((x) => x.size === 8 && Math.abs(x.length - 300) < 1e-6).length === 2 && w.some((x) => x.size === 6 && Math.abs(x.length - 2 * 226) < 1e-6), tag + ': fillets: 2 × 150 at each flange plate, 2 × 226 at the web plate');
}

// ---- 2. level, at the column's web: web face at 5.588, flange tips at 184.15, 355.6 − 2 × 18.034 = 319.532 clear
{
  const q = make(90, DONE); ok(q.top && !q.said && !clashes(q), 'web: built, no clash', q.said);
  near(q.beam.length, 6000 - 184.15 - 13, 0.01, 'web: the beam stops 13 clear of the flange tips');
  near(q.top.profile.b, 319.5, 1e-6, 'web: the plates fill the column'); near(q.top.length, 184.15 - 5.588 + 253, 0.01, 'web: 431.56 long');
  // clip = 15.24 + 5 up to a whole mm = 21; sheet corners by hand, from the plate's start and its middle
  const want = [[0, -138.75], [21, -159.75], [178.562, -159.75], [431.562, -75], [431.562, 75], [178.562, 159.75], [21, 159.75], [0, 138.75]];
  ok(q.top.outline.pts.length === 8 && want.every((c) => q.top.outline.pts.some((p) => Math.hypot(p[0] - c[0], Math.abs(p[1]) - Math.abs(c[1])) < 0.02)), 'web: clipped at the web, full to the tips, narrowing to 150', JSON.stringify(q.top.outline.pts));
  near(q.b.welds.find((w) => w.between.includes(q.top.id)).length, 2 * (319.5 - 42 + 2 * (178.562 - 21)), 0.05, 'web: welded to the web and both flanges, both sides');
  near(q.web.profile.b, 278.6, 1e-6, 'web: the plate on the web reaches out past the flanges'); ok(fits(q.b), 'web: bolts in their holes');
  const tall = make(90, { ...DONE, baseH: 380 }); near(tall.web.length, 380, 1e-6, 'web: the web plate taller inside the column');
  ok(tall.web.outline?.pts.length === 10 && !tall.said && !clashes(tall) && fits(tall.b), 'web: with a round inside corner at each step', tall.said + JSON.stringify(tall.web.outline));
  const inn = make(90, { ...DONE, out: 0, fpClip: 25 }); near(inn.beam.length, 6000 - 5.588 - 13, 0.01, 'web: the beam goes in between the flanges when told to');
  const beside = make(90, DONE, { position: 'top' }); ok(!beside.top && beside.hard && /not centered on its line/.test(beside.said), 'web: a column beside its line is refused with the reason', beside.said);
}

// ---- 3. sloped 800 in 6000: tan 0.13333, cos 0.991228, sin 0.132164, 7.595°
for (const [rot, face] of [[0, 177.8], [90, 5.588]]) for (const rise of [800, -800]) {
  const q = make(rot, { ...DONE, eh: 110, width: 155 }, { rise }), tag = (rot ? 'web' : 'flange') + ', rise ' + rise, sn = Math.sign(rise) * 0.132164, cs = 0.991228;
  ok(q.top && !q.said && !clashes(q), tag + ': built, no clash', q.said); if (!q.top) continue;
  for (const p of [q.top, q.bottom]) { near(minX(p), face, 0.02, tag + ': a corner of the plate touches the column'); near(p.frame.x[0] * cs + p.frame.x[2] * sn, 1, 1e-5, tag + ': the plate runs with the beam'); }
  ok(q.k.partMark.get(q.top.id) === q.k.partMark.get(q.bottom.id), tag + ': top and bottom still one piece');
  ok(fits(q.b), tag + ': each bolt through two holes');
  const wb = q.b.bolts.filter((x) => Math.abs(x.axis[1]) > 0.9).map((x) => x.head); ok(wb.length === 3 && wb.every((h) => Math.abs(h[0] - wb[0][0]) < 1e-3) && Math.abs(Math.abs(wb[0][2] - wb[1][2]) - 75) < 1e-3, tag + ': the web bolts stand plumb, 75 apart');
  const xs = [...new Set(corners(q.web).map((c) => Math.round(c[0] * 10) / 10))]; ok(xs.length === 2, tag + ': the web plate\'s sides are plumb', xs.join());
  // the beam's nearest corner stays 13 off the flange (or its tips)
  const end = [-1, 1].map((s) => Gm.toWorld(q.beam.frame, 0, 0, s * 403.86 / 2, q.beam.voff)[0]); near(Math.min(...end), (rot ? 184.15 : 177.8) + 13, 0.02, tag + ': the beam\'s nearest corner is 13 clear');
  const set = drawn(q.m, q.b, q.k), all = set.flatMap(texts);
  ok(all.some((s) => /^Beam slope 7\.6° \(133 mm per m\)/.test(s)) && all.includes('Seen square to the plate') && all.some((s) => /is welded on at 7\.6° from square/.test(s)), tag + ': the drawings give the slope', all.filter((s) => /slope|square/.test(s)).join(' | '));
}
{
  const steep = make(0, DONE, { rise: 3600 }), skew = make(0, DONE, { skew: 0.4 }), tube = make(0, DONE, { column: 'HSS8x8x1/2' });
  ok([steep, skew].every((q) => !q.top && q.hard && /square to the column in plan/.test(q.said)) && !tube.top && /I-shape column/.test(tube.said), 'steeper than 30°, skewed in plan, or at a tube: refused with the reason', [steep, skew, tube].map((q) => q.said).join(' / '));
  ok(/gap under/.test(make(0, { ...DONE, fpT: 30, eh: 160, width: 205 }, { rise: 1200 }).said), 'a slope that opens a gap of 30 × 0.2 = 6 mm is said');
  ok(/nut does not clear/.test(make(0, { ...DONE, fpGauge: 45 }).said) && /beam's end/.test(make(0, { ...DONE, fpFirst: 20 }).said) && /runs into the flange plates/.test(make(0, { ...DONE, rows: 5 }).said) === false && /runs into the flange plates/.test(make(90, { ...DONE, baseH: 403 }).said), 'warnings: gauge, first bolts, a web plate too tall');
}

// ---- 4. welds nobody has decided yet
{
  const q = make(0), set = drawn(q.m, q.b, q.k), all = set.flatMap(texts);
  ok(q.pending === 3 && /weld size is not set/.test(q.said) && !q.hard, 'the welds start undecided and the problems list says so', q.said);
  ok(all.includes('PENDING') && all.some((s) => /^Weld PENDING/.test(s)) && !all.some((s) => /(^| )0 mm fillet/.test(s)), 'and so do the drawings', all.filter((s) => /weld/i.test(s)).join(' | '));
  const rows = Wl.weldRows(q.m.state, q.b, q.k); ok(rows.length === 3 && rows.every((r) => r.size === ''), 'the weld list leaves their size empty');
  ok(!make(0, DONE).said, 'with sizes there is nothing to say');
  // an end plate whose weld is 0 has always been drawn as it is
  const old = make(0, { weld: 0 }, { type: 'endplate' }); ok(!old.pending && !/not set/.test(old.said), 'an end plate made with weld 0 is as before', old.said);
}

// ---- 5. penetration welds at the flange plates
for (const rot of [0, 90]) {
  const tag = rot ? 'web' : 'flange', f = make(rot, DONE), c = make(rot, CJP), p = make(rot, PJP);
  ok(!c.said && !p.said && !clashes(c) && !clashes(p) && !c.pending && !p.pending, tag + ': nothing to say, no clash', c.said + p.said);
  near(c.top.length, f.top.length - 6, 0.01, tag + ' CJP: shorter by the root opening'); near(p.top.length, f.top.length, 0.01, tag + ' PJP without one: as long as before');
  near(minX(c.top), (rot ? 5.588 : 177.8) + 6, 0.01, tag + ' CJP: 6 off the column'); if (rot) near(c.top.profile.b, 307.5, 1e-6, tag + ' CJP: 6 off both flanges');
  ok(JSON.stringify(c.b.bolts) === JSON.stringify(f.b.bolts), tag + ' CJP: the bolts stay where they were');
  const cw = c.b.welds.filter((w) => w.kind === 'cjp'), pw = p.b.welds.filter((w) => w.kind === 'pjp');
  ok(cw.length === 2 && cw.every((w) => w.size === 0 && w.groove.angle === 45 && w.groove.root === 6 && w.groove.bar) && pw.length === 2 && pw.every((w) => w.size === 9 && w.groove.depth === 12), tag + ': the weld records', JSON.stringify(cw[0]) + JSON.stringify(pw[0]));
  const ce = Pp.partPreps(c.top), pe = Pp.partPreps(p.top), at = rot ? 3 : 1;
  ok(ce.length === at && ce.every((g) => g.angle === 45 && g.land === 0 && g.gap === 6) && pe.length === at && pe.every((g) => g.land === 8 && g.gap === 0), tag + ': the plate\'s edges at the column are cut: 20 − 12 leaves a land of 8');
  // the bevel opens away from the beam: on the top plate up, on the bottom one down
  const opens = (x) => { const pr = x.preps[0]; return Math.sign((pr.side === 'near' ? 1 : -1) * x.frame.v[2]); }; ok(opens(c.top) === -opens(c.bottom), tag + ': cut on the outer faces');
  ok(c.k.partMark.get(c.top.id) === c.k.partMark.get(c.bottom.id), tag + ': one piece turned over');
  ok(/45\.00/.test(Nc.writeNc1(c.top, { mark: 'p1' })) && !/45\.00/.test(Nc.writeNc1(f.top, { mark: 'p1' })), tag + ': the bevel is in the NC file');
  const set = drawn(c.m, c.b, c.k), fd = set.find((s) => s.kind === 'field'), asm = set.find((s) => s.id === 'assembly:' + c.k.asmMark.get(c.id.c));
  ok(texts(fd).includes('CJP TYP.') && texts(asm).filter((s) => s === 'CJP').length === 2 && texts(asm).some((s) => /^Complete joint penetration weld \(CJP\), 45° bevel, 6 mm root opening, on a steel backing bar/.test(s)), tag + ' CJP: symbols and notes', texts(asm).filter((s) => /CJP/.test(s)).join(' | '));
  const notes = texts(asm).filter((s) => /-G\d/.test(s)); ok(notes.length === at, tag + ': each beveled edge noted once', notes.join(' | '));
  const ps = drawn(p.m, p.b, p.k).flatMap(texts); ok(ps.includes('12(9)') && ps.some((s) => /\(PJP\) 12\(9\), 45° bevel/.test(s)), tag + ' PJP: 12(9) at the symbol and in the notes');
}
{
  const wps = make(0, { fpJoint: 1, weld: 6, fpGauge: 86 }), s = drawn(wps.m, wps.b, wps.k).flatMap(texts); ok(!wps.top.preps && !wps.said && s.includes('CJP TYP.') && s.some((x) => /shop's WPS/.test(x)), 'CJP with no bevel given: cut square, left to the shop');
  const open = make(0, { fpJoint: 2, weld: 6 }), t = drawn(open.m, open.b, open.k).flatMap(texts); ok(open.pending === 2 && t.some((x) => /\(PJP\) PENDING/.test(x)) && !t.some((x) => /0\(0\)/.test(x)), 'PJP with nothing given: PENDING');
  const dbl = make(0, { ...PJP, fpDepth: 8, fpThroat: 6, fpDouble: 1 }), d = drawn(dbl.m, dbl.b, dbl.k).flatMap(texts);
  ok(!dbl.said && Pp.partPreps(dbl.top)[0].type === 'double-bevel' && Pp.partPreps(dbl.top)[0].land === 4 && d.some((x) => /8\(6\) on each face, 45° double bevel/.test(x)), 'both faces: 8 cut from each of 20 leaves 4', dbl.said);
  // the web plate stands between the two flange plates: its symbol keeps clear of theirs, words and broken leaders (four points each)
  const as = drawn(dbl.m, dbl.b, dbl.k).find((x) => x.id === 'assembly:' + dbl.k.asmMark.get(dbl.id.c)).items, six = as.filter((i) => i.k === 'text' && i.s === '6'), jogs = as.filter((i) => i.pts?.length === 4 && !i.closed && i.w === 0.18);
  const along = (l) => l.pts.slice(1).flatMap((c, i) => Array.from({ length: 21 }, (_, n) => [0, 1].map((e) => l.pts[i][e] + (c[e] - l.pts[i][e]) * n / 20)));
  ok(six.length === 2 && jogs.length >= 2 && six.every((i) => !jogs.some((l) => along(l).some(([x, y]) => x > i.x - 1.6 && x < i.x + 0.2 && y > i.y - 0.2 && y < i.y + 1.8))) && six.every((i) => !as.some((o) => o.k === 'text' && o !== i && /^(8\(6\)|45°)$/.test(o.s) && Math.abs(o.x - i.x) < 5 && Math.abs(o.y - i.y) < 2)), 'the symbols of the three plates stand apart', JSON.stringify([six, jogs.length]));
  // a sloped beam on each side of the column: at the bottom flanges every nearer place is taken, and the web plate's symbol goes higher
  {
    const m = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 0, 0], end: [0, 0, 6000] }); for (const s of [1, -1]) tx.addConnection({ type: 'moment', beam: tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 0, 4000], end: [s * 6000, 0, 4500] }), end: 'start', column: c, params: { ...CJP, eh: 110, width: 155 } }); });
    const b = build(m.state), it = drawn(m, b, markParts(b)).find((x) => x.id === 'assembly:C1').items, size = it.filter((i) => i.k === 'text' && i.s === '6' && i.h === 2), lead = it.filter((i) => i.pts?.length === 4 && !i.closed && i.w === 0.18);
    ok(size.length === 4 && lead.length >= 4 && size.every((i) => !lead.some((l) => along(l).some(([x, y]) => x > i.x - 1.6 && x < i.x + 0.2 && y > i.y - 0.2 && y < i.y + 1.8))), 'a sloped beam on each side: no size over a leader', JSON.stringify([size, lead.length]));
  }
  ok(/less than half/.test(make(0, { ...PJP, fpDouble: 1 }).said) && /less than the plate's thickness/.test(make(0, { ...PJP, fpDepth: 20 }).said) && /more than the bevel depth/.test(make(0, { ...PJP, fpThroat: 14 }).said)
    && /needs a root opening/.test(make(0, { ...CJP, fpRoot: 0 }).said) && /Bevel angles go/.test(make(0, { ...CJP, fpBevel: 80 }).said), 'warnings: S too deep, E over S, a bar with no opening, an angle out of range');
  ok(Cn.weldHides({ fpJoint: 0 }, 'fpBevel') && !Cn.weldHides({ fpJoint: 0 }, 'fpWeld') && Cn.weldHides({ fpJoint: 1 }, 'fpWeld') && Cn.weldHides({ fpJoint: 1, fpBevel: 45 }, 'fpDepth') && !Cn.weldHides({ fpJoint: 2 }, 'fpDepth'), 'the properties show only what the chosen weld needs');
}

// ---- 6. the same welds at an end plate and a base plate
{
  const both = (e = {}, f = {}, column = 'W14x90') => {
    const id = {}, m = model((tx) => {
      id.c = tx.addMember({ type: 'column', profile: column, start: [0, 0, 0], end: [0, 0, 8000] }); id.c2 = tx.addMember({ type: 'column', profile: column, start: [0, 9000, 0], end: [0, 9000, 8000] });
      const bm = (y) => tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, y, 4000], end: [6000, y, 4000] }); id.b = bm(0); id.b2 = bm(9000);
      if (column === 'W14x90') { id.e = tx.addConnection({ type: 'endplate', beam: id.b, end: 'start', column: id.c, params: { weld: 6, ...e } }); id.e2 = tx.addConnection({ type: 'endplate', beam: id.b2, end: 'start', column: id.c2, params: { weld: 6 } }); }
      id.p = tx.addConnection({ type: 'baseplate', column: id.c, params: { width: 420, length: 480, ...f } }); id.p2 = tx.addConnection({ type: 'baseplate', column: id.c2, params: { width: 420, length: 480 } });
    }), b = build(m.state), k = markParts(b);
    return { m, id, b, k, of: (c) => b.welds.filter((w) => w.conn === c), said: b.problems.filter((x) => x.ref === id.e || x.ref === id.p).map((x) => x.text).join(' | ') };
  };
  const q = both({ fJoint: 1, fBevel: 45, fRoot: 3, fBack: 1 }, { fJoint: 2, fBevel: 45, fDepth: 8, fThroat: 6 }), e = q.of(q.id.e), p = q.of(q.id.p);
  ok(e.length === 3 && e.filter((w) => w.kind === 'cjp' && Math.abs(w.length - 140.462) < 1e-6).length === 2 && e.some((w) => w.kind === 'fillet' && w.size === 6 && Math.abs(w.length - 2 * (403.86 - 2 * 11.176)) < 1e-6), 'end plate: a groove at each flange, fillets on the web', JSON.stringify(e));
  ok(p.length === 3 && p.filter((w) => w.kind === 'pjp' && w.size === 6 && Math.abs(w.length - 368.3) < 1e-6).length === 2 && !/PJP|bevel/.test(q.said), 'base plate: the same', q.said);
  const bare = q.of(q.id.e2); ok(bare.length === 1 && bare[0].allRound && q.of(q.id.p2)[0].allRound, 'without the choice: the fillet all round');
  ok(q.k.partMark.get(q.id.b) !== q.k.partMark.get(q.id.b2) && q.k.partMark.get(q.id.c) !== q.k.partMark.get(q.id.c2) && q.b.byId.get(q.id.b).length === q.b.byId.get(q.id.b2).length, 'a beveled member is another piece, as long as the square-cut one');
  const all = shop(q.b, q.k).flatMap(texts); ok(all.includes('Flanges at x = 0: 45° bevel, for a groove weld to the plate') && all.includes('Flanges at x = 0: 45° bevel, S = 8 mm, for a groove weld to the plate') && all.filter((s) => /^Flanges at/.test(s)).length === 2, 'the members\' own drawings say so', all.filter((s) => /Flanges/.test(s)).join(' | '));
  const set = drawn(q.m, q.b, q.k), sheet = (id) => set.find((s) => s.id === 'assembly:' + q.k.asmMark.get(id)), ts = texts(sheet(q.id.c)), tb = texts(sheet(q.id.b));
  ok(tb.includes('CJP TYP.') && ts.includes('8(6)') && ts.includes('TYP.') && !texts(sheet(q.id.b2)).some((s) => /CJP/.test(s)), 'and the assembly drawings carry the symbols', tb.filter((s) => /CJP/.test(s)).join(' | '));
  ok(set.filter((s) => s.kind === 'assembly').every((s) => s.items.every((i) => i.k !== 'text' || (i.a && i.a !== 'l') || i.x + i.s.length * (i.h || 2.5) * 0.45 < s.w)), 'no note runs off its sheet');
  const kiss = Ks.kissFile(q.m.state, q.b, q.k, { date: new Date(0) }).text; ok(/,CJP/.test(kiss) && /,PJP/.test(kiss) && /,Fillet/.test(kiss), 'KISS names the kinds');
  // the EN check of a base plate: a fillet of 8 at the flanges (throat 8/√2) brings the bend line in; a groove weld has none
  { const st = { ...q.m.state, members: q.m.state.members.map((x) => ({ ...x, material: 'S355' })) }, d = (c) => Jc.jointDesc(st, { ...st.connections.find((x) => x.id === c), params: { ...st.connections.find((x) => x.id === c).params, weld: 8, boltClass: '8.8', plateGrade: 'S235', concrete: 'C25/30', sx: 420 } }).desc; ok(d(q.id.p)?.weldThroat === 0 && Math.abs(d(q.id.p2)?.weldThroat - 5.65685) < 1e-4, 'EN base plate: no fillet counted at grooved flanges', JSON.stringify([d(q.id.p), d(q.id.p2)])); }
  const csv = Wl.weldCsv(Wl.weldRows(q.m.state, q.b, q.k)); ok(/CJP groove/.test(csv) && /PJP groove/.test(csv), 'the weld list too');
  const hs = both({}, { fJoint: 1 }, 'HSS8x8x1/2'); ok(hs.of(hs.id.p).length === 1 && hs.of(hs.id.p)[0].allRound && /needs an I-shaped column/.test(hs.said), 'a tube keeps its fillet, with a warning', hs.said);
  ok(/less than the flange's thickness/.test(both({ fJoint: 2, fBevel: 45, fDepth: 12, fThroat: 6 }).said), 'S over a flange of 11.176 is said');
}

// ---- 7. an assembly mark tells these welds apart, whichever way round
{
  let id;
  const two = (a, b2) => { const m = model((tx) => { id = [a, b2].map((p, i) => { const c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 5000 * i, 0], end: [0, 5000 * i, 8000] }), b = tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 5000 * i, 4000], end: [6000, 5000 * i, 4000] }); tx.addConnection({ type: 'moment', beam: b, end: 'start', column: c, params: p }); return c; }); }), k = markParts(build(m.state)); return id.map((c) => k.asmMark.get(c)); };
  let r = two(DONE, DONE); ok(r[0] === r[1], 'same welds, one mark'); r = two(DONE, { ...DONE, fpWeld: 10 }); ok(r[0] !== r[1], 'fillets of 8 and 10, two marks'); r = two(CJP, PJP); ok(r[0] !== r[1], 'CJP and PJP, two marks');
}

// ---- 8. files, settings, similar joints, templates
{
  const q = make(90, { ...PJP, lift: -10, ev: -5, baseH: 380 }), text = q.m.serialize ? q.m.serialize() : JSON.stringify(q.m.state), back = Md.readModel(text), c = back.state.connections[0], c0 = q.m.state.connections[0];
  ok(!back.warnings.length && c.type === 'moment' && Object.keys(c0.params).every((k) => c.params[k] === c0.params[k]) && c.params.lift === -10, 'saved and read back the same', JSON.stringify(back.warnings));
  const bad = JSON.parse(text); Object.assign(bad.connections[0].params, { fpJoint: 7, fpT: -3, fpRows: 'x', junk: 1 }); const g = Md.readModel(JSON.stringify(bad)).state.connections[0].params;
  ok(g.fpT === 20 && g.fpRows === 3 && !('junk' in g), 'nonsense in a file falls back to the defaults', JSON.stringify([g.fpT, g.fpRows]));
  const odd = make(0, { ...DONE, fpJoint: 7 }), oddE = make(0, { fJoint: 7 }, { type: 'endplate' }); ok(odd.b.welds.every((w) => w.kind === 'fillet') && oddE.b.welds.length === 1 && oddE.b.welds[0].allRound, 'a weld kind there is not is a fillet');
  const no = (p) => { try { q.m.change('x', (tx) => tx.updateConnection(q.id.j, p)); return false; } catch { return true; } }; ok(no({ fpT: -1 }) && no({ fpRows: 'a' }) && !no({ lift: -5 }), 'and is refused in the settings');
  const tpl = Tp.templateFromConn(c0, 'Moment 1'); ok(tpl.type === 'moment' && tpl.params.fpDepth === 12 && tpl.params.lift === c0.params.lift && tpl.params.lift < 0, 'a template keeps them');
  const e = Tp.templateFromConn({ type: 'endplate', params: { ...Cn.ENDPLATE_DEFAULTS, fJoint: 1, fBevel: 45 } }, 'E'), e0 = Tp.templateFromConn({ type: 'endplate', params: { ...Cn.ENDPLATE_DEFAULTS } }, 'E0'); ok(e.params.fJoint === 1 && e.params.fBevel === 45 && !('fJoint' in e0.params), 'an end plate\'s template keeps its grooves, and has none when there are none');
  let j; const m = model((tx) => { const C = [0, 6000].map((x) => tx.addMember({ type: 'column', profile: 'W14x90', start: [x, 0, 0], end: [x, 0, 8000] })), b = tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 0, 4000], end: [6000, 0, 4000] }); j = tx.addConnection({ type: 'moment', beam: b, end: 'start', column: C[0], params: DONE }); });
  const like = Cn.similarJoints(m.state, m.state.connections.find((x) => x.id === j)); ok(like.length === 1 && like[0].end === 'end', 'the beam\'s other end is a similar joint');
}

// ---- 9. the frame: rigid, as with an end plate
{
  const f = (type) => An.frameOf(make(0, {}, { type }).m.state, An.ANALYSIS_DEFAULTS()), strip = (x) => JSON.stringify(x.frame ?? x.model ?? { ...x, notes: 0 }), m = f('moment');
  ok(strip(m) === strip(f('endplate')) && strip(m) !== strip(f('sheartab')), 'the frame is the one with an end plate there, not a shear tab'); ok(m.notes.some((n) => n.key === 'frame.note.moment' && n.n === 1), 'and says so', JSON.stringify(m.notes));
}

// ---- 10. IFC and the three languages
{
  const q = make(90, CJP), txt = writeIfc(q.m.state, q.b, Object.assign(q.k, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date(0) }); ok((txt.match(/=IFCPLATE\(/g) || []).length === 3 && !/NaN|undefined/.test(txt), 'IFC: three plates');
  for (const [l, pend] of [['es-MX', 'PENDIENTE'], ['es-ES', 'PENDIENTE']]) { tongue(l); const p = make(0), s = drawn(p.m, p.b, p.k).flatMap(texts); ok(s.includes(pend) && !s.some((x) => /PENDING|sheet\.|conn\./.test(x)), l + ': the drawings are in the language', s.filter((x) => /PENDING|sheet\.|conn\./.test(x)).join(' | ')); }
  tongue('en');
}

// ---- 11. a model that uses none of it: the same marks, drawings, NC, IFC, lists and file as before. The sums were taken with the app as it was
// before flange plates (0.16.0), by this same code; numbers are rounded to 0.001 first.
{
  const plain = model((tx) => {
    const C = [[0, 0, 0], [6000, 0, 0], [12000, 0, 90], [0, 6000, 90], [6000, 6000, 30]].map(([x, y, r]) => tx.addMember({ type: 'column', profile: 'W12x65', start: [x, y, 0], end: [x, y, 8000], rotation: r })), P = [[0, 0], [6000, 0], [12000, 0], [0, 6000], [6000, 6000]];
    C.forEach((c, i) => tx.addConnection({ type: 'baseplate', column: c, params: i === 1 ? { stiffeners: 4 } : {} }));
    const bm = (a, b, za, zb, profile = 'W16x31') => tx.addMember({ type: 'beam', profile, start: [...P[a], za], end: [...P[b], zb] }), L = [bm(0, 1, 4000, 4000), bm(1, 2, 4000, 4500), bm(0, 3, 4000, 4000), bm(3, 4, 4000, 4000), bm(1, 4, 4000, 4300, 'C12x20.7')];
    for (const [b, end, c, type, params] of [[0, 'start', 0, 'endplate'], [0, 'end', 1, 'sheartab'], [1, 'start', 1, 'sheartab'], [1, 'end', 2, 'sheartab'], [2, 'start', 0, 'endplate'], [2, 'end', 3, 'sheartab'], [3, 'start', 3, 'endplate', { weld: 0, cstSides: 2 }], [3, 'end', 4, 'sheartab'], [4, 'start', 1, 'sheartab'], [4, 'end', 4, 'sheartab']]) tx.addConnection({ type, beam: L[b], end, column: C[c], params: params || {} });
    tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, -900, 0], end: [500, -900, 0], preps: [{ edge: 1, type: 'v', angle: 30, land: 2, gap: 2, side: 'near' }] });
  });
  const sum = (x) => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 + 0 : v instanceof Map ? [...v] : v))).digest('hex').slice(0, 12);
  const of = (m) => {
    const b = build(m.state), k = markParts(b);
    return { marks: sum([k.parts, k.assemblies]), sheets: sum(drawn(m, b, k).map((s) => [s.id, s.items, s.dims, s.welds, s.prints])), shop: sum(shop(b, k).map((s) => [s.mark, s.items])), nc: sum(b.parts.filter((p) => !Nc.ncRefusal(p)).map((p) => Nc.writeNc1(p, { mark: k.partMark.get(p.id) }))),
      ifc: sum(writeIfc(m.state, b, Object.assign(k, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date(0) }).replace(/'[0-9A-Za-z_$]{22}'/g, "''").replace(/DetailCraft [\d.]+/g, '')), welds: sum(Wl.weldCsv(Wl.weldRows(m.state, b, k))), kiss: sum(Ks.kissFile(m.state, b, k, { date: new Date(0) }).text), file: sum(m.state.connections) };
  };
  const sample = sampleModel(), BEFORE = {
    plain: { marks: '56e8a341023c', sheets: '7acf00bdc41c', shop: '621e89eb940f', nc: 'ae18d338f89d', ifc: '9372036ea3ff', welds: '0683cfd28224', kiss: '7b5da2ebe2e4', file: 'f8b69a0c5715' },
    sample: { marks: '11afea7792c4', sheets: '95ed4ed789f8', shop: '6e7ffe143a4b', nc: '385630643b09', ifc: '8305986df6cd', welds: 'db52aa4b6732', kiss: '15a9cdbaace5', file: '7539750e58f6' },
  };
  const now = { plain: of(plain), sample: of(sample.state ? sample : new Md.Model(sample)) };
  if (process.argv.includes('--sums')) console.log(JSON.stringify(now));
  for (const n of ['plain', 'sample']) for (const [k, v] of Object.entries(now[n])) ok(v === BEFORE[n]?.[k], n + ' model: ' + k + ' as before', v);
  ok(plain.state.connections.every((c) => !Object.keys(c.params).some((k) => k in Cn.FLANGE_JOINT)), 'and nothing new is written to its file');
}

console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
