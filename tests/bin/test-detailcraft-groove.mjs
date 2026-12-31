#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-groove.mjs — complete and partial joint penetration welds at the flanges of an end plate's beam and of a base plate's column:
 * the weld records, marks, drawings, lists and the EN check; a model that uses none of it is as before.
 * Figures are worked by hand from the shapes' tables (W14x90: d 355.6, bf 368.3, tf 18.034; W16x31: d 403.86, bf 140.462, tf 11.176).
 * Invented examples only.
 *   node bin/test-detailcraft-groove.mjs [--build dev]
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
const Nc = await load('nc1.js'), Ks = await load('kiss.js'), Wl = await load('weld-list.js'), Rb = await load('rebar.js'), Jc = await load('joint-check.js'), { writeIfc } = await load('ifc.js'), { sampleModel } = await load('sample.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const model = (fn) => { const m = new Md.Model(Md.starterState('Moment')); m.change('set', fn); return m; };
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const drawn = (m, b, k) => Dw.drawingSet(m.state, b, k, { date: '2026-12-21', paper: 'A3' }).sheets;
const shop = (b, k) => Sh.shopSet(b, k, { model: 'Moment', date: '2026-12-21', paper: 'A3', weld: () => '' }).sheets;

/** Two W14x90 columns with a W16x31 beam each: the first beam's end plate takes e, the first column's base plate f; the second ones are plain. */
const both = (e = {}, f = {}, column = 'W14x90') => {
  const id = {}, m = model((tx) => {
    id.c = tx.addMember({ type: 'column', profile: column, start: [0, 0, 0], end: [0, 0, 8000] }); id.c2 = tx.addMember({ type: 'column', profile: column, start: [0, 9000, 0], end: [0, 9000, 8000] });
    const bm = (y) => tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, y, 4000], end: [6000, y, 4000] }); id.b = bm(0); id.b2 = bm(9000);
    if (column === 'W14x90') { id.e = tx.addConnection({ type: 'endplate', beam: id.b, end: 'start', column: id.c, params: { weld: 6, ...e } }); id.e2 = tx.addConnection({ type: 'endplate', beam: id.b2, end: 'start', column: id.c2, params: { weld: 6 } }); }
    id.p = tx.addConnection({ type: 'baseplate', column: id.c, params: { width: 420, length: 480, ...f } }); id.p2 = tx.addConnection({ type: 'baseplate', column: id.c2, params: { width: 420, length: 480 } });
  }), b = build(m.state), k = markParts(b);
  return { m, id, b, k, of: (c) => b.welds.filter((w) => w.conn === c), said: b.problems.filter((x) => x.ref === id.e || x.ref === id.p).map((x) => x.text).join(' | ') };
};

// ---- 1. at an end plate and a base plate
{
  const q = both({ fJoint: 1, fBevel: 45, fRoot: 3, fBack: 1 }, { fJoint: 2, fBevel: 45, fDepth: 8, fThroat: 6 }), e = q.of(q.id.e), p = q.of(q.id.p);
  ok(e.length === 3 && e.filter((w) => w.kind === 'cjp' && Math.abs(w.length - 140.462) < 1e-6).length === 2 && e.some((w) => w.kind === 'fillet' && w.size === 6 && Math.abs(w.length - 2 * (403.86 - 2 * 11.176)) < 1e-6), 'end plate: a groove at each flange, fillets on the web', JSON.stringify(e));
  ok(p.length === 3 && p.filter((w) => w.kind === 'pjp' && w.size === 6 && Math.abs(w.length - 368.3) < 1e-6).length === 2 && !/PJP|bevel/.test(q.said), 'base plate: the same', q.said);
  const bare = q.of(q.id.e2); ok(bare.length === 1 && bare[0].allRound && q.of(q.id.p2)[0].allRound, 'without the choice: the fillet all round');
  ok(q.k.partMark.get(q.id.b) !== q.k.partMark.get(q.id.b2) && q.k.partMark.get(q.id.c) !== q.k.partMark.get(q.id.c2) && q.b.byId.get(q.id.b).length === q.b.byId.get(q.id.b2).length, 'a beveled member is another piece, as long as the square-cut one');
  const all = shop(q.b, q.k).flatMap(texts); ok(all.includes('Flanges at x = 0: 45° bevel, for a groove weld to the plate') && all.includes('Flanges at x = 0: 45° bevel, S = 8 mm, for a groove weld to the plate') && all.filter((s) => /^Flanges at/.test(s)).length === 2, 'the members\' own drawings say so', all.filter((s) => /Flanges/.test(s)).join(' | '));
  const set = drawn(q.m, q.b, q.k), sheet = (id) => set.find((s) => s.id === 'assembly:' + q.k.asmMark.get(id)), ts = texts(sheet(q.id.c)), tb = texts(sheet(q.id.b));
  ok(tb.includes('CJP TYP.') && ts.includes('8(6)') && ts.includes('TYP.') && !texts(sheet(q.id.b2)).some((s) => /CJP/.test(s)), 'and the assembly drawings carry the symbols', tb.filter((s) => /CJP/.test(s)).join(' | '));
  ok(set.filter((s) => s.kind === 'assembly').every((s) => s.items.every((i) => i.k !== 'text' || (i.a && i.a !== 'l') || i.x + i.s.length * (i.h || 2.5) * 0.45 < s.w)), 'no note runs off its sheet');
  const kiss = Ks.kissFile(q.m.state, q.b, q.k, { date: new Date(1969, 11, 31, 18, 0, 0) }).text; ok(/,CJP/.test(kiss) && /,PJP/.test(kiss) && /,Fillet/.test(kiss), 'KISS names the kinds');
  // the EN check of a base plate: a fillet of 8 at the flanges (throat 8/√2) brings the bend line in; a groove weld has none
  { const st = { ...q.m.state, members: q.m.state.members.map((x) => ({ ...x, material: 'S355' })) }, d = (c) => Jc.jointDesc(st, { ...st.connections.find((x) => x.id === c), params: { ...st.connections.find((x) => x.id === c).params, weld: 8, boltClass: '8.8', plateGrade: 'S235', concrete: 'C25/30', sx: 420 } }).desc; ok(d(q.id.p)?.weldThroat === 0 && Math.abs(d(q.id.p2)?.weldThroat - 5.65685) < 1e-4, 'EN base plate: no fillet counted at grooved flanges', JSON.stringify([d(q.id.p), d(q.id.p2)])); }
  const csv = Wl.weldCsv(Wl.weldRows(q.m.state, q.b, q.k)); ok(/CJP groove/.test(csv) && /PJP groove/.test(csv), 'the weld list too');
  const hs = both({}, { fJoint: 1 }, 'HSS8x8x1/2'); ok(hs.of(hs.id.p).length === 1 && hs.of(hs.id.p)[0].allRound && /needs an I-shaped column/.test(hs.said), 'a tube keeps its fillet, with a warning', hs.said);
  ok(/less than the flange's thickness/.test(both({ fJoint: 2, fBevel: 45, fDepth: 12, fThroat: 6 }).said), 'S over a flange of 11.176 is said');
}

// ---- 2. welds nobody has decided yet, and settings that are not there
{
  const q = both({ fJoint: 2 }), all = drawn(q.m, q.b, q.k).flatMap(texts); ok(q.of(q.id.e).filter((w) => w.pending).length === 2 && /weld size is not set/.test(q.said) && all.includes('PENDING TYP.') && all.some((s) => /\(PJP\) PENDING/.test(s)) && !all.some((s) => /0\(0\)/.test(s)), 'PJP with nothing given: PENDING', q.said + all.filter((s) => /PENDING/.test(s)).join(' | '));
  const wps = both({ fJoint: 1 }), w = drawn(wps.m, wps.b, wps.k).flatMap(texts); ok(!/PENDING|bevel/.test(wps.said) && w.includes('CJP TYP.') && w.some((s) => /shop's WPS/.test(s)), 'CJP with no bevel given: left to the shop', wps.said);
  // an end plate whose weld is 0 has always been drawn as it is
  const old = both({ weld: 0 }); ok(!old.b.welds.some((x) => x.pending) && !/not set/.test(old.said), 'an end plate made with weld 0 is as before', old.said);
  const odd = both({ fJoint: 7 }).of; ok(odd('x').length === 0 && both({ fJoint: 7 }).b.welds.every((x) => x.kind === 'fillet' && x.allRound), 'a weld kind there is not is a fillet');
  ok(/less than half/.test(both({ fJoint: 2, fBevel: 45, fDepth: 8, fThroat: 6, fDouble: 1 }).said) && /more than the bevel depth/.test(both({ fJoint: 2, fBevel: 45, fDepth: 8, fThroat: 9 }).said) && /needs a root opening/.test(both({ fJoint: 1, fBevel: 45, fBack: 1 }).said) && /Bevel angles go/.test(both({ fJoint: 1, fBevel: 80 }).said), 'warnings: S too deep, E over S, a bar with no opening, an angle out of range');
  ok(Cn.weldHides({ fJoint: 0 }, 'fBevel', 'f') && Cn.weldHides({ fJoint: 1, fBevel: 45 }, 'fDepth', 'f') && !Cn.weldHides({ fJoint: 2 }, 'fDepth', 'f'), 'the properties show only what the chosen weld needs');
}

// ---- 3. files and templates
{
  const q = both({ fJoint: 2, fBevel: 45, fDepth: 8, fThroat: 6 }), back = Md.readModel(JSON.stringify(q.m.state)), c = back.state.connections.find((x) => x.id === q.id.e); ok(!back.warnings.length && c.params.fJoint === 2 && c.params.fDepth === 8 && c.params.fThroat === 6, 'saved and read back the same', JSON.stringify(back.warnings));
  const e = Tp.templateFromConn({ type: 'endplate', params: { ...Cn.ENDPLATE_DEFAULTS, fJoint: 1, fBevel: 45 } }, 'E'), e0 = Tp.templateFromConn({ type: 'endplate', params: { ...Cn.ENDPLATE_DEFAULTS } }, 'E0'); ok(e.params.fJoint === 1 && e.params.fBevel === 45 && !('fJoint' in e0.params), 'an end plate\'s template keeps its grooves, and has none when there are none');
}

// ---- 4. the Spanish drawings
for (const l of ['es-MX', 'es-ES']) { tongue(l); const p = both({ fJoint: 2 }), s = drawn(p.m, p.b, p.k).flatMap(texts); ok(s.includes('PENDIENTE TÍP.') && !s.some((x) => /PENDING|sheet\.|conn\./.test(x)), l + ': the drawings are in the language', s.filter((x) => /PENDI|sheet\.|conn\./.test(x)).join(' | ')); }
tongue('en');

// ---- 5. a model that uses none of it: the same marks, drawings, NC, IFC, lists and file as before. The sums were taken with the app as it was
// before these welds (0.16.0), by this same code; numbers are rounded to 0.001 first.
// The two sums of the sheets were taken again since: a weld on both sides has its second triangle, and a sheet keeps the prints of its welds.
// The plain model's sheets, shop and NC sums were taken again: the three bolt holes at the far end of its sloped C12x20.7 run over the cut end, so that beam
// has no shop drawing or NC file and its assembly sheet leaves those holes out (on-steel.js). The other shop sheets differ only in "Sheet n of N".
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
    return { marks: sum([k.parts, k.assemblies]), sheets: sum(drawn(m, b, k).map((s) => [s.id, s.items.filter((i) => !i.ref), s.dims, s.welds, s.prints])) /* ref: what was added later beside the sheet's own drawing (detail numbers on plans, the 3D view) */, shop: sum(shop(b, k).map((s) => [s.mark, s.items])), nc: sum(b.parts.filter((p) => !Nc.ncRefusal(p)).map((p) => Nc.writeNc1(p, { mark: k.partMark.get(p.id) }))),
      ifc: sum(writeIfc(m.state, b, Object.assign(k, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date(0) }).replace(/'[0-9A-Za-z_$]{22}'/g, "''").replace(/DetailCraft [\d.]+/g, '')), welds: sum(Wl.weldCsv(Wl.weldRows(m.state, b, k))), kiss: sum(Ks.kissFile(m.state, b, k, { date: new Date(1969, 11, 31, 18, 0, 0) }).text), file: sum(m.state.connections) };
  };
  const sample = sampleModel(), BEFORE = {
    plain: { marks: '56e8a341023c', sheets: '9901488a532a', shop: '4ee183ece693', nc: 'd59dd96c632a', ifc: 'bbe196d54a4c', welds: '0683cfd28224', kiss: '7b5da2ebe2e4', file: 'f8b69a0c5715' },
    sample: { marks: '11afea7792c4', sheets: '92ddc34e2c2c', shop: 'dc2b2478ef1c', nc: '385630643b09', ifc: '6db2f868b65f', welds: 'db52aa4b6732', kiss: '15a9cdbaace5', file: '7539750e58f6' },
  };
  const now = { plain: of(plain), sample: of(sample.state ? sample : new Md.Model(sample)) };
  if (process.argv.includes('--sums')) console.log(JSON.stringify(now));
  for (const n of ['plain', 'sample']) for (const [k, v] of Object.entries(now[n])) ok(v === BEFORE[n]?.[k], n + ' model: ' + k + ' as before', v);
  ok(plain.state.connections.every((c) => !Object.keys(c.params).some((k) => k in Cn.FLANGE_JOINT)), 'and nothing new is written to its file');
}

console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
