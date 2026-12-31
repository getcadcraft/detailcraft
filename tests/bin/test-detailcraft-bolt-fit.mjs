#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bolt-fit.mjs — bolts, holes and welds no shop can make (bolt-fit.js): a bolt or rod with no size or bigger than its hole, bolts or
 * rods whose holes meet, a fillet weld with no size. Listed under Problems for every kind of connection, nothing refused or changed; and the EN strength
 * check does not pass such a joint, nor one that could not be made at all: it says what it did not check.
 *   node bin/test-detailcraft-bolt-fit.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const T = await load('i18n.js');
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), EN = words('en');
T.init({ strings: EN });
const Md = await load('model.js'), { build } = await load('build.js'), J = await load('joint-check.js'), P = await load('problems-detailcraft.js');
const AN = await load('analysis.js'), { generateCombos } = await load('frame/frame-combos.js'), { cleanDesign } = await load('frame/frame-design.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

// ---- one connection of each kind ----
const col = (tx, h = 8000) => tx.addMember({ type: 'column', profile: 'W14x90', material: 'S355', start: [0, 0, 0], end: [0, 0, h] });
const beam = (tx, start, end, profile = 'W16x31') => tx.addMember({ type: 'beam', profile, material: 'S355', start, end });
const onColumn = (type) => (tx) => { const c = col(tx), b = beam(tx, [0, 0, 4000], [6000, 0, 4000]); return { type, beam: b, end: 'start', column: c }; };
const brace = (profile) => (tx) => { const c = col(tx, 4000), r = tx.addMember({ type: 'brace', profile, material: 'S355', start: [0, 0, 0], end: [3000, 0, 3000] }); return { type: 'gusset', brace: r, end: 'start', support: c }; };
const base = (tx) => ({ type: 'baseplate', column: col(tx) });
const SCENES = {
  endplate: [onColumn('endplate'), { cstSides: 2, haunchD: 200 }],
  sheartab: [onColumn('sheartab'), {}],
  clipangle: [onColumn('clipangle'), {}],
  welded: [onColumn('clipangle'), { webWeld: 1, colWeld: 1 }],
  seat: [onColumn('clipangle'), { seat: 1, seatStiff: 1 }],
  moment: [onColumn('moment'), {}],
  baseplate: [base, { stiffeners: 2, lugD: 100 }],
  splice: [(tx) => ({ type: 'splice', a: beam(tx, [0, 0, 3000], [3000, 0, 3000]), aEnd: 'end', b: beam(tx, [3000, 0, 3000], [6000, 0, 3000]) }), {}],
  mitre: [(tx) => ({ type: 'mitre', a: col(tx, 3000), aEnd: 'end', b: beam(tx, [0, 0, 3000], [3000, 0, 3000]), bEnd: 'start' }), { plates: 1, stiffs: 1 }],
  gusset: [brace('L4x4x3/8'), {}],
  tube: [brace('HSS4x4x1/4'), { tube: 1 }],
  knife: [brace('HSS4x4x1/4'), {}],
  purlin: [(tx) => ({ type: 'purlin', support: beam(tx, [0, 0, 3000], [0, 6000, 3000]), purlin: tx.addMember({ type: 'beam', profile: 'HSS4x4x1/4', start: [-1000, 3000, 3050.8], end: [1000, 3000, 3050.8], position: 'middle' }) }), {}],
};
const scene = (name, params = {}) => {
  const [make, own] = SCENES[name], m = new Md.Model(Md.starterState('Fit'));
  let id;
  m.change('set', (tx) => { const c = make(tx); id = tx.addConnection({ ...c, params: own }); });
  if (Object.keys(params).length) m.change('sizes', (tx) => tx.updateConnection(id, params));
  return { m, id, conn: () => m.state.connections.find((c) => c.id === id) };
};
/** The messages this file is about, found by their keys (so a missing one is seen as missing, not as another sentence). */
const FIT = /^conn\.warn\.fit-/;
const fits = (b, state, id) => P.dcProblems(b, state, { strings: EN }).filter((p) => FIT.test(p.code) && p.about[0]?.id === id);
const said = (name, params) => { const s = scene(name, params); return fits(build(s.m.state), s.m.state, s.id).map((p) => p.text); };

// ---- as an end plate and a base plate are set by hand, in the words a person reads ----
const GOES = 'the bolt or rod does not go through.';
const HANDS = [
  ['endplate', { boltD: 0 }, ['"Bolt diameter" is 0 mm, which is not the size of a bolt or rod.']],
  ['endplate', { boltD: 500 }, ['"Hole diameter" is 22 mm, smaller than "Bolt diameter" (500 mm): ' + GOES, 'Two bolts are 75 mm apart, less than the 500 mm of a bolt or its hole. Check the bolt spacings.']],
  ['endplate', { hole: 10 }, ['"Hole diameter" is 10 mm, smaller than "Bolt diameter" (20 mm): ' + GOES]],
  ['endplate', { pitch: 0 }, ['Two bolts are 0 mm apart, less than the 22 mm of a bolt or its hole. Check the bolt spacings.']],
  ['endplate', { pitch: 3 }, ['Two bolts are 3 mm apart, less than the 22 mm of a bolt or its hole. Check the bolt spacings.']],   // 3 in. typed as millimeters
  ['sheartab', { weld: 0 }, ['A fillet weld of 0 mm is no weld: both sides of the tab to the column. Give its size.']],
  ['baseplate', { rodD: 0 }, ['"Rod diameter" is 0 mm, which is not the size of a bolt or rod.']],
  ['baseplate', { rodD: 500 }, ['"Hole diameter" is 33 mm, smaller than "Rod diameter" (500 mm): ' + GOES, 'Two anchor rods are 300 mm apart, less than the 500 mm of a rod or its hole. Check the rod spacing.']],
  ['baseplate', { hole: 5 }, ['"Hole diameter" is 5 mm, smaller than "Rod diameter" (20 mm): ' + GOES]],
  ['baseplate', { sx: 0 }, ['Two anchor rods are 0 mm apart, less than the 33 mm of a rod or its hole. Check the rod spacing.']],
  ['baseplate', { sy: 0 }, ['Two anchor rods are 0 mm apart, less than the 33 mm of a rod or its hole. Check the rod spacing.']],
];
for (const [name, params, want] of HANDS) { const got = said(name, params); ok(JSON.stringify(got) === JSON.stringify(want), name + ' ' + JSON.stringify(params), got.join(' | ')); }
{
  const got = said('baseplate', { weld: 0 });   // the plate, its stiffeners and its lug take one size: one line that names them
  ok(got.length === 1 && got[0].startsWith('A fillet weld of 0 mm is no weld: all around the column base; ') && got[0].split(';').length === 3, 'a base plate with weld 0 names its three welds', got.join(' | '));
}

// ---- every kind of connection: none of it as first made, each fault said once ----
const D = 'conn.warn.fit-size', H = 'conn.warn.fit-hole', W = 'conn.warn.fit-weld', O = 'conn.warn.fit-place';
const FAULTS = {
  endplate: [['boltD', 0, D], ['hole', 19, H], ['weld', 0, W], ['cstWeld', 0, W], ['pitch', 0, O], ['gauge', 0, O]],
  sheartab: [['boltD', 0, D], ['hole', 19, H], ['weld', 0, W], ['pitch', 0, O]],
  clipangle: [['boltD', 0, D], ['hole', 19, H], ['pitch', 0, O]],
  welded: [['weld', 0, W]],
  seat: [['boltD', 0, D], ['hole', 19, H], ['seatStWeld', 0, W], ['seatGauge', 0, O]],
  moment: [['boltD', 0, D], ['hole', 19, H], ['fpD', 0, D], ['fpHole', 19, H], ['pitch', 0, O], ['fpPitch', 0, O]],
  baseplate: [['rodD', 0, D], ['hole', 19, H], ['weld', 0, W], ['sx', 0, 'conn.warn.fit-rods']],
  splice: [['boltD', 0, D], ['hole', 19, H], ['flangePitch', 0, O], ['webPitch', 0, O], ['webPitchX', 0, O]],
  mitre: [['boltD', 0, D], ['hole', 19, H], ['weld', 0, W]],
  gusset: [['boltD', 0, D], ['hole', 19, H], ['weld', 0, W], ['bracePitch', 0, O]],
  tube: [['boltD', 0, D], ['hole', 19, H], ['weld', 0, W], ['tubeWeld', 0, W], ['tubeGauge', 0, O]],
  knife: [['weld', 0, W]],
  purlin: [['boltD', 0, D], ['hole', 11, H], ['weld', 0, W], ['pitch', 0, O], ['gauge', 0, O]],
};
for (const [name, list] of Object.entries(FAULTS)) {
  const s = scene(name), b = build(s.m.state);
  ok(b.parts.some((q) => q.conn === s.id) && fits(b, s.m.state, s.id).length === 0, name + ': built as first made, none of these', fits(b, s.m.state, s.id).map((q) => q.text).join(' | '));
  for (const [k, v, code] of list) {
    const q = scene(name, { [k]: v }), made = build(q.m.state), got = fits(made, q.m.state, q.id);
    ok(q.conn().params[k] === v, `${name} ${k} = ${v} is taken as typed`);
    ok(got.length === 1 && got[0].code === code && got[0].severity === 'warning', `${name} ${k} = ${v} is listed once as ${code}`, got.map((x) => x.text).join(' | '));
    ok(made.parts.some((x) => x.conn === q.id), `${name} ${k} = ${v}: the joint is still built`);
  }
}

// ---- what is right stays quiet ----
for (const [name, params, why] of [
  ['endplate', { hole: 20 }, 'a fitted bolt: the hole as big as the bolt'],
  ['endplate', { boltD: 19.05, hole: 20.6375 }, 'a 3/4 in. bolt in a 13/16 in. hole'],
  ['endplate', { boltD: 1, hole: 2, weld: 1 }, 'the least sizes'],
  ['baseplate', { sx: 33, sy: 33 }, 'rods whose holes just do not meet'],
  ['sheartab', { pitch: 22 }, 'bolts whose holes just do not meet'],
  ['moment', { fpHole: 30 }, 'flange bolts and web bolts with holes of their own'],
  ['splice', { flangeGauge: 0 }, 'a gauge of 0 that is worked out'],
  ['mitre', { mPitch: 0, mGauge: 0 }, 'a miter\'s pitch and gauge of 0 that are worked out'],
  ['mitre', { plates: 0, stiffs: 0, boltD: 0, hole: 0, weld: 0 }, 'a miter with no plates has no bolts and no such weld'],
  ['welded', { boltD: 0, hole: 0 }, 'angles welded on both sides have no bolts'],
  ['knife', { boltD: 0, hole: 5, tubeWeld: 0 }, 'a tube slotted over its gusset has no bolts'],
  ['clipangle', { weld: 0 }, 'angles bolted on both sides have no weld'],
]) { const got = said(name, params); ok(got.length === 0, why, got.join(' | ')); }
ok(said('baseplate', { sx: 32 }).length === 1 && said('baseplate', { sx: 30, hole: 21 }).length === 0, 'rods: their holes meet at 32 mm, and not at 30 mm with 21 mm holes');
ok(said('sheartab', { pitch: 21 }).length === 1 && said('sheartab', { pitch: 21, hole: 21 }).length === 0, 'bolts: their holes meet at 21 mm, and not with 21 mm holes');
ok(said('endplate', { boltD: 0.75 }).length === 1 && said('sheartab', { weld: 0.25 }).length === 1, 'inches typed as millimeters are no sizes');
{
  // a weld that is not decided has its own warning, and is not said twice
  const texts = (name, params) => { const s = scene(name, params), b = build(s.m.state); return [fits(b, s.m.state, s.id).length, b.problems.filter((q) => /not set/.test(q.text)).length].join(); };
  ok(texts('moment', { weld: 0, fpWeld: 0 }) === '0,1' && texts('endplate', { fJoint: 1, weld: 0, cstSides: 0, haunchD: 0 }) === '0,1', 'a PENDING weld keeps its own warning', texts('moment', {}) + ' / ' + texts('endplate', { fJoint: 1, weld: 0, cstSides: 0, haunchD: 0 }));
}

// ---- a file saved with such values opens as it was, is built as it was, lists them, and can be put right ----
{
  const s = scene('baseplate', {}), file = JSON.parse(s.m.toJSON());
  Object.assign(file.connections[0].params, { rodD: 20, hole: 5, sx: 0, weld: 0 });
  const old = new Md.Model();
  old.load(JSON.stringify(file));
  const c = old.state.connections[0], was = JSON.stringify(c);
  ok(c.params.hole === 5 && c.params.sx === 0 && c.params.weld === 0, 'the file is opened as it was saved');
  const cache = {}, b = build(old.state, { cache }), again = build(old.state, { cache }), plain = build(old.state);
  ok(b.bolts.filter((q) => q.conn === c.id).length === 4 && b.byId.get(c.id + '.plate').holes.every((h) => h.d === 5) && b.welds.every((w) => w.size === 0), 'its rods, holes and welds are the ones it held');
  const list = (x) => JSON.stringify(fits(x, old.state, c.id).map((q) => q.code));
  ok(list(b) === '["conn.warn.fit-hole","conn.warn.fit-rods","conn.warn.fit-weld"]', 'the three faults are listed', list(b));
  ok(list(again) === list(b) && list(plain) === list(b), 'the same from a second build and with no cache');
  ok(JSON.stringify(c) === was && JSON.stringify(JSON.parse(old.toJSON()).connections[0].params) === JSON.stringify(file.connections[0].params), 'nothing in the file is changed by it');
  old.change('right', (tx) => tx.updateConnection(c.id, { hole: 33, sx: 350, weld: 8 }));
  ok(fits(build(old.state, { cache }), old.state, c.id).length === 0, 'put right, they are gone');
}
{
  // required and found, as the Problems panel shows them
  const s = scene('endplate', { hole: 10 }), [q] = fits(build(s.m.state), s.m.state, s.id);
  ok(q?.found?.value === 10 && q.req.op === '>=' && q.req.value === 20, 'the Problems panel gets the size found and the size needed', JSON.stringify([q?.found, q?.req]));
}

// ---- the EN strength check: no pass, and it names what it did not check ----
const enSet = { boltClass: '8.8', grade: '8.8', plateGrade: 'S355' };
const NOTE = { [D]: 'notChecked.boltSize', [H]: 'notChecked.hole', [W]: 'notChecked.weldSize', [O]: 'notChecked.onePlace', 'conn.warn.fit-rods': 'notChecked.onePlace' };
const BIG = { baseplate: { length: 600, width: 500, sx: 480, concrete: 'C25/30', stiffeners: 0, lugD: 0 }, endplate: { cstSides: 0, haunchD: 0 } };
const LIGHT = { endplate: { VEd: 40 }, sheartab: { VEd: 40 }, gusset: { NEd: 40 }, baseplate: { NEd: -100, MEd: 5 } }, HEAVY = { endplate: { VEd: 4e4 }, sheartab: { VEd: 4e4 }, gusset: { NEd: 4e4 }, baseplate: { NEd: -4e5, MEd: 5 } };
for (const [name, F] of Object.entries(LIGHT)) {
  const check = (params, f = F) => { const s = scene(name, { ...enSet, ...BIG[name], ...params }); return J.checkOne(s.m.state, s.conn(), build(s.m.state), f); };
  const good = check({});
  ok(good.checked && good.ok && !good.notes.some((n) => n.startsWith('notChecked')), name + ': a sound joint passes as before', good.notes.join());
  const list = [...FAULTS[name].filter(([k]) => !(name === 'baseplate' && k === 'sx') && k !== 'cstWeld' && k !== 'gauge'), ...(name === 'baseplate' ? [['sy', 0, 'conn.warn.fit-rods']] : [])];
  for (const [k, v, code] of list) {
    const r = check({ [k]: v });
    ok(!(r.checked && r.ok) && r.notes.includes(NOTE[code]), `${name} ${k} = ${v}: no pass, and says ${NOTE[code]}`, JSON.stringify([r.checked, r.ok, r.notes]));
    const bad = check({ [k]: v }, HEAVY[name]);
    ok(bad.checked && !bad.ok, `${name} ${k} = ${v}: a part over 1 still fails`, JSON.stringify([bad.checked, bad.ok]));
  }
}
for (const [name, params] of [['gusset', { bracePitch: 3 }], ['gusset', { bracePitch: 21 }], ['sheartab', { pitch: 21 }]]) {
  const s = scene(name, { ...enSet, ...params }), r = J.checkOne(s.m.state, s.conn(), build(s.m.state), { VEd: 5, NEd: 5 }), k = Object.values(params)[0];
  ok(!(r.checked && r.ok) && r.notes.includes('notChecked.onePlace'), `${name}: bolts ${k} mm apart in 22 mm holes do not pass`, JSON.stringify([r.checked, r.ok]));
}
{
  // a joint that could not be made (a shear tab on a tube column) has no plate and no bolts to check
  const m = new Md.Model(Md.starterState('Tube'));
  let id;
  m.change('set', (tx) => { const c = tx.addMember({ type: 'column', profile: 'HSS8x8x1/2', material: 'S355', start: [0, 0, 0], end: [0, 0, 8000] }); id = tx.addConnection({ type: 'sheartab', beam: beam(tx, [0, 0, 4000], [6000, 0, 4000]), end: 'start', column: c, params: { ...enSet, hole: 10 } }); });
  const b = build(m.state), r = J.checkOne(m.state, m.state.connections[0], b, { VEd: 5 });
  ok(b.problems.some((q) => q.ref === id && q.hard) && !b.parts.some((q) => q.conn === id), 'a shear tab on a tube column is not made, and Problems says so');
  ok(!(r.checked && r.ok) && r.notes.includes('notChecked.notBuilt'), 'and it does not pass', JSON.stringify([r.checked, r.ok, r.notes]));
}
ok((() => { const s = scene('endplate', { ...enSet, ...BIG.endplate, fJoint: 1, weld: 0 }), r = J.checkOne(s.m.state, s.conn(), build(s.m.state), { VEd: 40 }); return !r.checked && r.notes.includes('notChecked.weldSize'); })(), 'an end plate whose web weld is PENDING does not pass');
for (const l of ['en', 'es-ES', 'es-MX']) { const w = words(l); ok([...Object.values(NOTE), 'notChecked.notBuilt'].every((n) => w['frame.joint.note.' + n.toLowerCase()]) && Object.keys(NOTE).every((k) => w[k]), l + ': the words are there'); }

// ---- Check connections, with the forces of a solved frame ----
{
  const m = new Md.Model(Md.starterState('Frame'));
  let b, tabs;
  m.change('frame', (tx) => {
    const cs = [0, 5000].map((x) => tx.addMember({ type: 'column', profile: 'HEB200', material: 'S235', start: [x, 0, 0], end: [x, 0, 3000] }));
    b = tx.addMember({ type: 'beam', profile: 'IPE300', material: 'S235', start: [0, 0, 3000], end: [5000, 0, 3000] });
    tabs = cs.map((column, i) => tx.addConnection({ type: 'sheartab', beam: b, end: i ? 'end' : 'start', column, params: { ...enSet, rows: 3, pitch: 70 } }));
  });
  const run = (w, params) => {
    m.change('load', (tx) => {
      const a = tx.s.analysis || AN.ANALYSIS_DEFAULTS(), cases = a.cases.map((c) => (c.kind === 'live' ? { ...c, loads: [{ type: 'udl', member: b, dir: 'Z', w }] } : c));
      tx.s.analysis = { ...a, cases, design: cleanDesign({ code: 'en', grade: 'S235' }), combos: generateCombos('en', cases.map((c) => ({ id: c.id, name: c.name, kind: c.kind })), {}).combos };
      tx.updateConnection(tabs[0], params);
    });
    const r = AN.analyse(m.state, m.state.analysis);
    return J.checkAll(m.state, build(m.state), r.frame, r.sol);
  };
  const sound = run(-20, {}), bad = run(-20, { hole: 10 }), none = run(-20, { hole: 22, weld: 0 }), over = run(-300, {});
  ok(sound.every((r) => r.status === 'ok'), 'two sound tabs pass', sound.map((r) => r.status).join());
  ok(bad[0].status === 'not-checked' && bad[0].notes.includes('notChecked.hole') && bad[1].status === 'ok', 'the tab with a 10 mm hole is "not checked", the other passes', bad.map((r) => r.status).join());
  ok(none[0].status === 'not-checked' && none[0].notes.includes('notChecked.weldSize'), 'the tab with no weld is "not checked"', none.map((r) => r.status).join());
  ok(over[0].status === 'fail', 'and fails when its bolts are over 1', over.map((r) => r.status).join());
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
