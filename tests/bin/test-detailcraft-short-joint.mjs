#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-short-joint.mjs — the EN 1993-1-8 check (joint-check.js) on a member too short for its connections (short-member.js): the joints that make
 * it too short are no pass and say why, a row over 1 still fails, every other joint reads as before. One joint, two ends, one end alone, nothing left, all joints.
 *   node bin/test-detailcraft-short-joint.mjs [--build dev]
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
const Md = await load('model.js'), { build } = await load('build.js'), J = await load('joint-check.js');
const AN = await load('analysis.js'), { generateCombos } = await load('frame/frame-combos.js'), { cleanDesign } = await load('frame/frame-design.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const NOTE = 'notChecked.memberShort', enSet = { boltClass: '8.8', grade: '8.8', plateGrade: 'S355' };
const FACE = 177.8;   // half a W14x90
const scene = (f) => { const m = new Md.Model(Md.starterState('Short')); let made; m.change('set', (tx) => { made = f(tx); }); return { m, ...made }; };
const col = (tx, x = 0, z = 8000) => tx.addMember({ type: 'column', profile: 'W14x90', material: 'S355', start: [x, 0, 0], end: [x, 0, z] });
const bm = (tx, a, b) => tx.addMember({ type: 'beam', profile: 'W16x31', material: 'S355', start: a, end: b });
const read = (s, id, F, b = build(s.m.state)) => J.checkOne(s.m.state, s.m.state.connections.find((c) => c.id === id), b, F);
const passes = (r) => r.checked && r.ok && !r.notes.includes(NOTE);
const open = (r) => !r.checked && r.rows.length > 0 && r.notes.filter((n) => n === NOTE).length === 1;
const show = (r) => JSON.stringify([r.checked, r.ok, r.notes]);
const short = (b, id) => b.problems.filter((q) => q.ref === id).map((q) => q.text);

// ---- a beam between two columns, `left` mm of it left: [type, params, cut-back], V in kN ----
const PLATE = ['endplate', {}, 20], TAB = ['sheartab', {}, 13], SEAT = ['clipangle', { seat: 1 }, 13];
const both = (a, b, left) => scene((tx) => {
  const X = 2 * FACE + a[2] + (b ? b[2] : -FACE) + left, c = col(tx), d = b && col(tx, X), beam = bm(tx, [0, 0, 4000], [X, 0, 4000]);
  const at = ([type, params], end, column) => tx.addConnection({ type, beam, end, column, params: { ...enSet, ...params } });
  return { beam, c, d, ids: [at(a, 'start', c), ...(b ? [at(b, 'end', d)] : [])] };
});
const V = { VEd: 20 };

for (const [name, kind, need] of [['end plate', PLATE, 8], ['shear tab', TAB, 65 - 13 + 1.2 * 22]]) {
  const long = both(kind, null, 3000), at = (left) => both(kind, null, left);
  ok(passes(read(long, long.ids[0], V)), name + ' on a beam of 3 m: passes as before', show(read(long, long.ids[0], V)));
  const over = at(need + 0.4), under = at(need - 0.4), b = build(under.m.state), r = read(under, under.ids[0], V, b);
  ok(passes(read(over, over.ids[0], V)), name + ', just long enough: passes', show(read(over, over.ids[0], V)));
  ok(short(b, under.beam).length === 1, name + ', just too short: one line in Problems, on the member', short(b, under.beam).join(' | '));
  ok(open(r), name + ', just too short: no pass, and says why', show(r));
  const heavy = read(under, under.ids[0], { VEd: 4e4 }, b);
  ok(heavy.checked && !heavy.ok && heavy.notes.includes(NOTE), name + ', too short and a row over 1: fails', show(heavy));
  const gone = at(-5), g = build(gone.m.state), q = read(gone, gone.ids[0], V, g);
  ok(!g.byId.has(gone.beam) && short(g, gone.beam).join() === EN['build.err.cut-to-nothing'], name + ', nothing left: that one line in Problems', short(g, gone.beam).join(' | '));
  ok(open(q), name + ', nothing left of the beam: no pass', show(q));
}

// ---- both ends: the joints that take part, and only those ----
const pair = (a, b, left) => { const s = both(a, b, left), B = build(s.m.state); return { s, listed: short(B, s.beam).length, r: s.ids.map((id) => read(s, id, V, B)) }; };
{
  const two = pair(TAB, TAB, 150), apart = pair(TAB, TAB, 160);
  ok(two.listed === 1 && two.r.every(open), 'two shear tabs, each with room alone, not together: neither passes', two.r.map(show).join(' '));
  ok(!apart.listed && apart.r.every(passes), 'and with room for both: both pass', apart.r.map(show).join(' '));
  const mix = pair(TAB, PLATE, 82);
  ok(mix.listed === 1 && mix.r.every(open), 'the bolts of a tab run into the weld of an end plate: neither passes', mix.r.map(show).join(' '));
  const bolts = pair(PLATE, PLATE, 60);
  ok(bolts.listed === 1 && bolts.r.every(open), 'two end plates with no room to put a bolt in: neither passes', bolts.r.map(show).join(' '));
  const one = pair(PLATE, ['endplate', { boltD: 12, hole: 14 }, 20], 80), why = one.s.m.state.connections.map((c) => build(one.s.m.state).bolts.find((x) => x.conn === c.id)).map((x) => x && x.length + 0.65 * x.d);
  ok(one.listed === 1 && why[0] > 80 && why[1] < 80 && open(one.r[0]) && passes(one.r[1]), 'room for the M12 bolts of one end, not for the M20 of the other: only the M20 joint is left open', JSON.stringify(why) + one.r.map(show).join(' '));
  const faces = pair(['sheartab', { eh: 90, width: 130 }, 13], SEAT, 90);   // the tab needs 103 mm of the web, the seat 77 of the bottom flange
  ok(faces.listed === 1 && open(faces.r[0]) && !faces.r[1].notes.includes(NOTE), 'a tab on the web and a seat on the flanges pass each other: only the tab is too long', faces.r.map(show).join(' '));
}

// ---- a short column: its base plate, and a beam that only touches it ----
{
  const s = scene((tx) => {
    const c = tx.addMember({ type: 'column', profile: 'W14x90', material: 'S355', start: [0, 0, 0], end: [0, 0, 300] }), beam = bm(tx, [0, 0, 60], [5000, 0, 60]);
    const base = tx.addConnection({ type: 'baseplate', column: c, params: { ...enSet, length: 600, width: 500, sx: 480, concrete: 'C25/30', stiffeners: 2, stiffH: 400, lugD: 0 } });
    return { c, beam, base, tab: tx.addConnection({ type: 'sheartab', beam, end: 'start', column: c, params: enSet }) };
  });
  const b = build(s.m.state), base = read(s, s.base, { NEd: -100 }, b), tab = read(s, s.tab, V, b);
  ok(short(b, s.c).some((x) => /too short/.test(x)) && open(base), 'a base plate whose stiffeners are taller than the column: no pass', show(base) + short(b, s.c).join(' | '));
  ok(passes(tab), 'the beam on that column has its own length: its tab passes as before', show(tab));
  s.m.change('gone', (tx) => tx.updateMember(s.c, { end: [0, 0, 20] }));
  const g = build(s.m.state);
  ok(!g.byId.has(s.c) && open(read(s, s.base, { NEd: -100 }, g)) && open(read(s, s.tab, V, g)), 'nothing left of the column: neither its base plate nor the tab on it passes', show(read(s, s.base, { NEd: -100 }, g)) + show(read(s, s.tab, V, g)));
}

// ---- a brace on its gussets: the knife plates of a tube ----
{
  const at = (L) => scene((tx) => { const c = col(tx), k = L * Math.SQRT1_2, r = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', material: 'S355', start: [0, 0, 1000], end: [k, 0, 1000 + k] }); return { r, id: tx.addConnection({ type: 'gusset', brace: r, end: 'start', support: c, params: enSet }) }; });
  const long = at(3000), back = 3000 - build(long.m.state).byId.get(long.r).length, tight = at(back + 150);
  ok(passes(read(long, long.id, { NEd: 20 })) && open(read(tight, tight.id, { NEd: 20 })), 'a tube with 150 mm left for a 200 mm slot: no pass', show(read(tight, tight.id, { NEd: 20 })));
}

// ---- results kept between builds, and the saved model ----
{
  const s = both(TAB, TAB, 3000), cache = {}, far = s.m.state.members.find((x) => x.id === s.beam).end[0];
  const to = (x) => { s.m.change('x', (tx) => { tx.updateMember(s.d, { start: [x, 0, 0], end: [x, 0, 8000] }); tx.updateMember(s.beam, { end: [x, 0, 4000] }); }); const b = build(s.m.state, { cache }); ok(JSON.stringify(b.problems) === JSON.stringify(build(s.m.state).problems), 'kept results say the same at ' + Math.round(x)); return s.ids.map((id) => read(s, id, V, b)); };
  ok(to(far).every(passes) && to(far - 2850).every(open) && to(far).every(passes), 'moved in and back: open, then passes again');
  ok(!/memberShort|misfit/.test(s.m.toJSON()), 'nothing of it is saved');
}

// ---- Check connections, with the forces of a solved frame ----
{
  const s = scene((tx) => {
    const cs = [0, 5000, 5300].map((x) => tx.addMember({ type: 'column', profile: 'HEB200', material: 'S235', start: [x, 0, 0], end: [x, 0, 3000] }));
    const on = (a, b) => { const beam = tx.addMember({ type: 'beam', profile: 'IPE300', material: 'S235', start: [[0, 5000, 5300][a], 0, 3000], end: [[0, 5000, 5300][b], 0, 3000] }); return [beam, ...[a, b].map((k, i) => tx.addConnection({ type: 'sheartab', beam, end: i ? 'end' : 'start', column: cs[k], params: { ...enSet, rows: 3, pitch: 70, eh: 90, width: 130 } }))]; };
    return { long: on(0, 1), link: on(1, 2) };   // the link between two columns 300 mm apart has 74 mm left
  });
  const run = (w) => {
    s.m.change('load', (tx) => {
      const a = tx.s.analysis || AN.ANALYSIS_DEFAULTS(), cases = a.cases.map((c) => (c.kind === 'live' ? { ...c, loads: [s.long[0], s.link[0]].map((member) => ({ type: 'udl', member, dir: 'Z', w })) } : c));
      tx.s.analysis = { ...a, cases, design: cleanDesign({ code: 'en', grade: 'S235' }), combos: generateCombos('en', cases.map((c) => ({ id: c.id, name: c.name, kind: c.kind })), {}).combos };
    });
    const r = AN.analyse(s.m.state, s.m.state.analysis), rows = J.checkAll(s.m.state, build(s.m.state), r.frame, r.sol);
    return (ids) => ids.map((id) => rows.find((x) => x.conn === id));
  };
  const at = run(-10), [a, b] = at(s.long.slice(1)), link = at(s.link.slice(1)), say = (l) => l.map((r) => [r.status, r.util, r.notes.join()].join(' ')).join(' | ');
  ok(link.every((r) => r.status === 'not-checked' && r.util === null && r.notes.includes(NOTE)), 'both joints of the short link are "not checked" and say why', say(link));
  ok(a.status === 'ok' && b.status === 'ok', 'the joints of the long beam pass, the one on the same column too', say([a, b]));
  ok(run(-8000)(s.link.slice(1)).every((r) => r.status === 'fail'), 'and the link fails when its joints are over 1');
}

// ---- the words ----
for (const l of ['en', 'es-ES', 'es-MX']) { const w = words(l)['frame.joint.note.' + NOTE.toLowerCase()]; ok(w && (l === 'en' || w !== EN['frame.joint.note.' + NOTE.toLowerCase()]), l + ': the words are there'); }

console.log((fail ? 'FAILED: ' : 'ok: ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
