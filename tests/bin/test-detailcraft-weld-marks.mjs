#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-weld-marks.mjs — assemblies welded differently have different marks and sheets, marks issued before that stay with their pieces,
 * a changed weld is clouded, and a weld said to be on both sides has the symbol of both sides. Invented examples only.
 *   node bin/test-detailcraft-weld-marks.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
(await load('i18n.js')).init({ strings: words });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), K = await load('kept-marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), Is = await load('issues.js');
const { STAIR_DEFAULTS } = await load('stair.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const model = (fn) => { const m = new Md.Model(Md.starterState('Weld marks')); m.change('set', fn); return m; };
const look = (m) => { const b = build(m.state), k = markParts(b, { kept: m.state.keptMarks }); return { b, k }; };
const sheets = (m) => { const { b, k } = look(m); return Dw.drawingSet(m.state, b, k, { date: '2026-12-26', paper: 'A3' }).sheets; };
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
/** A beam 6 m long at y with plates standing on its top flange: [x, weld size]. */
const beam = (tx, y, plates) => {
  const id = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [6000, y, 3000] });
  return { id, plates: plates.map(([x, w]) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x200', position: 'middle', start: [x, y - 100, 3260], end: [x, y + 100, 3260], rotation: 90 }); tx.setAttach([p], id, w); return p; }) };
};

// ---- 1. two weld sizes, two marks
{
  let A, B, C;
  const m = model((tx) => { A = beam(tx, 0, [[1000, 6]]); B = beam(tx, 2000, [[1000, 12]]); C = beam(tx, 4000, [[5000, 6]]); }), { b, k } = look(m), mk = (q) => k.asmMark.get(q.id);
  ok(k.assemblies.length === 2 && mk(A) !== mk(B) && mk(A) === mk(C), 'welds of 6 and 12 are two marks; 6 turned end for end is the same one', [A, B, C].map(mk).join());
  ok(new Set([A, B, C].flatMap((q) => [k.partMark.get(q.id), k.partMark.get(q.plates[0])])).size === 2, 'the pieces of steel keep their part marks');
  const set = sheets(m), sheet = (q) => set.find((s) => s.id === 'assembly:' + mk(q)), says = (q) => sheet(q).welds.map((w) => w.size).join() + texts(sheet(q)).filter((s) => /fillet weld/.test(s)).join();
  ok(/^66 mm/.test(says(A)) && /^1212 mm/.test(says(B)), 'each sheet has its own size', says(A) + ' | ' + says(B));
  const say = (l) => (p) => { const w = l.b.welds.find((x) => x.between.includes(p.id)); return w ? w.size + ' mm' : ''; }, shop = (l, id) => texts(Sh.shopSet(l.b, l.k, { weld: say(l) }).sheets.find((s) => s.ids.includes(id))).filter((s) => /weld/i.test(s)).join(' | ');
  ok(shop({ b, k }, A.plates[0]) === 'Weld in ' + mk(A) + ': 6 mm | Weld in ' + mk(B) + ': 12 mm', 'the plate\'s own sheet, one for all, gives both', shop({ b, k }, A.plates[0]));
  ok(shop({ b, k }, A.id) === words['shopdwg.weld.differ'], 'the beam\'s says that they differ', shop({ b, k }, A.id));
  const same = look(model((tx) => { A = beam(tx, 0, [[1000, 6]]); beam(tx, 2000, [[1000, 6]]); }));
  ok(same.k.assemblies.length === 1 && shop(same, A.plates[0]) === 'Weld: 6 mm' && shop(same, A.id) === 'Weld: 6 mm', 'one size: one mark, and the sheets as before', shop(same, A.id));
  const two = look(model((tx) => { A = beam(tx, 0, [[1000, 6], [4000, 8]]); B = beam(tx, 2000, [[4000, 8], [1000, 6]]); }));
  ok(two.k.assemblies.length === 1 && shop(two, A.id) === words['shopdwg.weld.differ'] && shop(two, A.plates[0]) === words['shopdwg.weld.differ'], 'two sizes in one assembly, drawn in another order: one mark, and no size said for all', shop(two, A.id) + ' | ' + shop(two, A.plates[0]));
  ok(markParts({ ...same.b, welds: same.b.welds.map((w, i) => ({ ...w, length: 100 + i })) }).assemblies.length === 1, 'a length alone does not split a mark');
}

// ---- 2. marks kept before every weld counted. The prints (s) were taken with the app as it was then
{
  let q;
  const m = model((tx) => { q = [[-2000, 2000, 6], [0, 1000, 12], [2000, 1000, 6], [4000, 1000, 6]].map(([y, x, w]) => beam(tx, y, [[x, w]]).id); }), { b } = look(m), [far, twelve, six, six2] = q;
  const kept = [{ id: 'asm:B1', m: 'B1', p: 1, s: 'BF3BFB1E7E178AF8', ids: [twelve, six, six2] }, { id: 'asm:B2', m: 'B2', p: 1, s: '7624F3A10276AF23', ids: [far] }];
  const of = (k, l = b) => { const x = markParts(l, { kept: k }).asmMark; return q.map((id) => x.get(id)).join(); };
  ok(of(kept) === 'B2,B3,B1,B1', 'the mark that covered two sizes stays with most of its pieces, the other gets a number nobody had', of(kept));
  ok(of(kept.map((r) => ({ ...r, ids: [] }))).startsWith('B2,'), 'and is found by the form alone where the ids are gone');
  const two = { ...b, parts: b.parts.filter((p) => p.id !== six2 && p.attachTo !== six2) }, pair = [{ ...kept[0], ids: [twelve, six] }, kept[1]];
  ok(of(pair, two) === 'B2,B1,B3,', 'one of each: with the piece its sheet was drawn from', of(pair, two));
  const again = K.keptFrom(markParts(b, { kept }), []);
  m.change('more', (tx) => beam(tx, 8000, [[1500, 8]]));
  ok(of(again, build(m.state)) === 'B2,B3,B1,B1', 'marks kept with their welds stay when a piece is added');
  // grooves and moment connections counted already: their older prints are found too
  const g = model((tx) => { for (const y of [0, 9000]) {
    const c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, y, 0], end: [0, y, 8000] }), at = (z) => tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, y, z], end: [6000, y, z] });
    tx.addConnection({ type: 'endplate', beam: at(4000), end: 'start', column: c, params: { weld: 6, fJoint: 1, fBevel: 45, fRoot: 3, fBack: 1 } }); tx.addConnection({ type: 'moment', beam: at(6000), end: 'start', column: c, params: {} });
  } }), old = [['C7', 'E529FCA0A461F253'], ['B8', '81D214ADA942E6D7'], ['B9', 'C45569A2AFC1F0E6']].map(([n, s]) => ({ id: 'asm:' + n, m: n, p: 1, s, ids: [] }));
  const got = markParts(build(g.state), { kept: old }).assemblies.map((a) => a.mark + ' ' + a.count).join(); ok(got === 'C7 2,B8 2,B9 2', 'also of grooved and moment connections', got);
  // and so did those of haunches and stiffened seats in 0.17: prints taken from it
  const h = model((tx) => { for (const y of [0, 9000]) {
    const c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, y, 0], end: [0, y, 8000] }), at = (z) => tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, y, z], end: [6000, y, z] });
    tx.addConnection({ type: 'endplate', beam: at(4000), end: 'start', column: c, params: { haunchD: 250 } }); tx.addConnection({ type: 'clipangle', beam: at(6000), end: 'start', column: c, params: { seat: 1, seatStiff: 1 } });
  } }), old17 = [['C7', '20035301F5117E6C'], ['B8', '81D214ADA942E6D7'], ['B9', 'D9F33966F6B24038']].map(([n, s]) => ({ id: 'asm:' + n, m: n, p: 1, s, ids: [] }));
  const got17 = markParts(build(h.state), { kept: old17 }).assemblies.map((a) => a.mark + ' ' + a.count).join(); ok(got17 === 'C7 2,B8 2,B9 2', 'also of haunches and stiffened seats', got17);
}

// ---- 3. a weld changed after the issue has its cloud, on that plate alone
{
  let A;
  const m = model((tx) => { A = beam(tx, 0, [[1000, 6], [4000, 8]]); }), sheet = () => sheets(m).find((s) => s.id === 'assembly:B1'), clouds = () => sheet().clouds.map((c) => c.key);
  m.change('issue', (tx) => tx.addIssues(Is.planIssue(sheets(m), [], ['assembly:B1'], { date: '2026-12-26' })));
  ok(clouds().length === 0, 'nothing changed, no cloud');
  m.change('weld', (tx) => tx.setAttach([A.plates[0]], A.id, 12));
  ok(clouds().length === 2 && clouds().every((c) => c === 'part:' + A.plates[0]) && Is.sheetStatus([sheet()], m.state.issues).get('assembly:B1').changed, '6 to 12: the plate is clouded in both views', clouds().join());
  const back = Md.readModel(JSON.stringify(m.state)).state; ok(Object.keys(back.issues[0].parts).some((x) => x.startsWith('part:weld:')), 'the file keeps the prints of the welds');
  for (const x of Object.keys(m.state.issues[0].parts)) if (x.startsWith('part:weld:')) delete m.state.issues[0].parts[x];
  m.change('hole', (tx) => tx.addHole(A.plates[1], { face: 'plate', x: 50, y: 0, d: 22 }));
  ok(clouds().length > 0 && clouds().every((c) => c === 'part:' + A.plates[1]), 'a sheet issued before welds had prints clouds only the new hole', clouds().join());
}
// a site weld (a slotted tube to its gusset) on the site details; the shop weld of the same gusset is not shown there
{
  const m = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 6000] }), br = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 500], end: [4000, 0, 3000] }); tx.addConnection({ type: 'gusset', brace: br, end: 'start', support: c }); }), g = m.state.connections[0].id;
  const field = () => sheets(m).find((s) => s.kind === 'field'); m.change('issue', (tx) => tx.addIssues(Is.planIssue(sheets(m), [], [field().id], { date: '2026-12-26' })));
  ok(field().clouds.length === 0, 'site details: no change, no cloud'); m.change('weld', (tx) => tx.updateConnection(g, { weld: 10 })); ok(field().clouds.length > 0 && field().clouds.every((c) => c.key.startsWith('part:' + g)), 'a changed site weld is clouded', field().clouds.map((c) => c.key).join());
}

// ---- 4. every weld whose words say both sides is on both sides, and so is its symbol
{
  const m = model((tx) => {
    const col = (x, y) => tx.addMember({ type: 'column', profile: 'W12x65', start: [x, y, 0], end: [x, y, 6000] }), bm = (a, b, z = 4000) => tx.addMember({ type: 'beam', profile: 'W16x31', start: [...a, z], end: [...b, z] });
    const c1 = col(0, 0), c2 = col(6000, 0), b1 = bm([0, 0], [6000, 0]); tx.addConnection({ type: 'baseplate', column: c1, params: { stiffeners: 4 } });
    tx.addConnection({ type: 'sheartab', beam: b1, end: 'start', column: c1 }); tx.addConnection({ type: 'endplate', beam: b1, end: 'end', column: c2, params: { cstSides: 2 } });
    tx.addConnection({ type: 'moment', beam: bm([6000, 0], [12000, 0]), end: 'start', column: c2, params: { fpWeld: 8, weld: 6 } });
    const br = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 500], end: [0, 4000, 3000] }); tx.addConnection({ type: 'gusset', brace: br, end: 'start', support: c1 });
    const r1 = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 9000, 4500], end: [3000, 9000, 4500], position: 'middle' }), r2 = tx.addMember({ type: 'beam', profile: 'W16x36', start: [3000, 9000, 4500], end: [6000, 9000, 3500], position: 'middle' }); tx.addConnection({ type: 'mitre', a: r1, aEnd: 'end', b: r2, bEnd: 'start', params: { stiffs: 1 } });
    const c3 = col(20000, 0); tx.addConnection({ type: 'endplate', beam: bm([20000, 0], [26000, 0]), end: 'start', column: c3, params: { haunchD: 250 } });
    tx.addConnection({ type: 'clipangle', beam: bm([20000, 0], [14000, 0], 2500), end: 'start', column: c3, params: { seat: 1, seatStiff: 1 } });
    beam(tx, 14000, [[1000, 6]]); tx.addStair({ x: 0, y: 20000, z: 0, dir: 90, rise: 3000 }); tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 5000, y: 20000, z: 0, rise: 3000, fix: 'weld' });
  }), { b } = look(m), said = b.welds.filter((w) => /both sides|^treads to/i.test(w.where)), keys = Object.keys(words).filter((x) => /^(conn|build|stair)\.weld\./.test(x) && /both sides/i.test(words[x]) && !/f-web|mo-web/.test(x));
  ok(keys.length >= 8 && keys.every((x) => said.some((w) => w.where === words[x])) && said.some((w) => /^treads/.test(w.where)), 'the model has each of them', keys.filter((x) => !said.some((w) => w.where === words[x])).join());
  ok(said.every((w) => w.both), 'none of them is marked with one side', [...new Set(said.filter((w) => !w.both).map((w) => w.where))].join(' | '));
  const c = model((tx) => { const col = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 6000] }), bm = tx.addMember({ type: 'beam', profile: 'W16x31', start: [0, 0, 3000], end: [6000, 0, 3000] }); tx.addConnection({ type: 'sheartab', beam: bm, end: 'start', column: col }); });
  const s = sheets(c).find((x) => x.id === 'assembly:C1'), size = s.items.filter((i) => i.k === 'text' && i.s === '6' && i.h === 2);
  ok(s.welds.length === 1 && s.welds[0].both && size.length === 2 && Math.abs(size[0].x - size[1].x) < 1e-9, 'a shear tab: 6 below the line and 6 above it', JSON.stringify(s.welds));
}

console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
