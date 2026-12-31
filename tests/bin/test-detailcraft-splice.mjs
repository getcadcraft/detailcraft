#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-splice.mjs — a splice between two depths set out by top (or bottom) of steel: the plates bear on each piece's own
 * flanges, the whole step is packed on the one side, the web plates stay in both webs. Figures are worked by hand from the shapes'
 * table (W16x26: d 398.78, tf 8.763, r 10.2108; W16x50: d 414.02, tf 16.002, r 10.16). Invented example only.
 *   node bin/test-detailcraft-splice.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Cn = await load('connections.js'), Cl = await load('clash.js'), Dw = await load('drawings.js'), Fd = await load('field-details.js'), Mk = await load('marks.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const P = Cn.SPLICE_DEFAULTS;
const LIGHT = { d: 398.78, tf: 8.763, r: 10.2108 }, HEAVY = { d: 414.02, tf: 16.002, r: 10.16 };
const TOS = 4000;   // the height of the line both beams are drawn on

/** Two W16x26 end to end, the splice added, then one of them made a W16x50 (the Splice command itself takes one profile only). */
const make = ({ position = 'top', positionB = position, heavy = 'b', flip = false } = {}) => {
  const id = {}, m = new Md.Model(Md.starterState('Splice'));
  m.change('set', (tx) => {
    id.a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, TOS], end: [3000, 0, TOS], position });
    id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: flip ? [6000, 0, TOS] : [3000, 0, TOS], end: flip ? [3000, 0, TOS] : [6000, 0, TOS], position: positionB });
    id.s = tx.addConnection({ type: 'splice', a: id.a, aEnd: 'end', b: id.b });
  });
  m.change('profile', (tx) => tx.updateMember(id[heavy], { profile: 'W16x50' }));
  const b = build(m.state), mine = b.problems.filter((x) => x.ref === id.s);
  const part = (s) => b.byId.get(id.s + '.' + s);
  return { m, id, b, part, said: mine.map((x) => x.text).join(' | '), hard: mine.some((x) => x.hard), bolts: b.bolts.filter((x) => x.conn === id.s) };
};
const faces = (p) => [p.start[2] - p.profile.t / 2, p.start[2] + p.profile.t / 2];   // a flange plate or filler lies flat
const tall = (p) => [p.start[2] - p.profile.b / 2, p.start[2] + p.profile.b / 2];   // a web plate stands upright
const fillersOf = (q) => ['fta', 'ftb', 'fba', 'fbb'].filter((s) => q.part(s));
/** Every bolt runs through its plate and the member (and filler): worked from the parts' own holes. */
const fits = (q) => {
  const holes = q.b.parts.flatMap((p) => p.holes.map((h) => Dw.holeGeom(p, h).c));
  return q.bolts.length === 36 && q.bolts.every((x) => holes.filter((h) => { const d = h.map((v, i) => v - x.head[i]), s = d.reduce((t, v, i) => t + v * x.axis[i], 0); return s > 0 && s < x.grip && Math.hypot(...d.map((v, i) => v - s * x.axis[i])) < 0.02; }).length >= 2);
};
/** Grips of the flange bolts at the top and at the bottom, on the side of piece a (x < 3000) or of piece b. */
const grip = (q, top, side) => [...new Set(q.bolts.filter((x) => Math.abs(x.axis[2]) > 0.99 && (x.axis[2] < 0) === top && (x.head[0] < 3000) === (side === 'a')).map((x) => Math.round(x.grip * 1000) / 1000))].join();
const r3 = (v) => String(Math.round(v * 1000) / 1000);
/** The web plates stand between the root fillets of both pieces (flange faces: hi and lo of each). */
const inWebs = (q, pieces, tag) => {
  const lo = Math.max(...pieces.map(([s, top]) => top - s.d + s.tf + s.r)), hi = Math.min(...pieces.map(([s, top]) => top - s.tf - s.r));
  for (const s of ['w1', 'w2']) { const [z0, z1] = tall(q.part(s)); ok(z0 >= lo - 0.01 && z1 <= hi + 0.01, tag + ': web plate ' + s + ' between the fillets of both webs', `${r3(z0)}..${r3(z1)} in ${r3(lo)}..${r3(hi)}`); }
};
const step = HEAVY.d - LIGHT.d;   // 15.24

// ---- 1. tops flush: nothing to pack on top, the whole 15.2 under the lighter piece's bottom flange
for (const heavy of ['b', 'a']) for (const flip of [false, true]) {
  const q = make({ heavy, flip }), tag = 'top of steel, W16x50 is ' + heavy + (flip ? ', b drawn the other way' : ''), light = heavy === 'b' ? 'a' : 'b';
  ok(!q.hard && !/not turned alike/.test(q.said), tag + ': built, no word that the pieces are turned', q.said);
  near(faces(q.part('ft'))[0], TOS, 0.01, tag + ': the top plate sits on the top flanges');
  near(faces(q.part('fb'))[1], TOS - HEAVY.d, 0.01, tag + ': the bottom plate bears on the deeper bottom flange');
  ok(fillersOf(q).join() === 'fb' + light, tag + ': one flange filler, under the lighter piece', fillersOf(q).join());
  const fl = q.part('fb' + light);
  near(fl?.profile.t, 15.2, 1e-9, tag + ': the filler is the whole step thick');
  near(fl ? faces(fl)[1] : NaN, TOS - LIGHT.d, 0.05, tag + ': the filler is against the lighter bottom flange');
  ok(grip(q, true, light) === r3(LIGHT.tf + P.flangeT) && grip(q, true, heavy) === r3(HEAVY.tf + P.flangeT), tag + ': top flange grips, no filler', grip(q, true, light) + ' / ' + grip(q, true, heavy));
  ok(grip(q, false, light) === r3(LIGHT.tf + P.flangeT + 15.2) && grip(q, false, heavy) === r3(HEAVY.tf + P.flangeT), tag + ': bottom flange grips, through the filler', grip(q, false, light) + ' / ' + grip(q, false, heavy));
  inWebs(q, [[LIGHT, TOS], [HEAVY, TOS]], tag);
  ok(/filler 15\.2 mm/.test(q.said), tag + ': the 15.2 filler is the one warned of', q.said);
  ok(fits(q) && !Cl.clashCheck(q.m.state, q.b).clashes.length, tag + ': 36 bolts through their holes, no clash');
}

// ---- 2. bottoms flush: the same the other way up
{
  const q = make({ position: 'bottom' }), tag = 'bottom of steel';
  ok(!q.hard && !/not turned alike/.test(q.said), tag + ': built, no word that the pieces are turned', q.said);
  near(faces(q.part('fb'))[1], TOS, 0.01, tag + ': the bottom plate sits under the bottom flanges');
  near(faces(q.part('ft'))[0], TOS + HEAVY.d, 0.01, tag + ': the top plate bears on the deeper top flange');
  ok(fillersOf(q).join() === 'fta', tag + ': one flange filler, on the lighter piece\'s top', fillersOf(q).join());
  near(q.part('fta') ? faces(q.part('fta'))[0] : NaN, TOS + LIGHT.d, 0.05, tag + ': against its top flange');
  inWebs(q, [[LIGHT, TOS + LIGHT.d], [HEAVY, TOS + HEAVY.d]], tag);
  ok(fits(q) && !Cl.clashCheck(q.m.state, q.b).clashes.length, tag + ': bolts through their holes, no clash');
}

// ---- 3. centred on the line, as before: half the step on each side
{
  const q = make({ position: 'middle' }), tag = 'centred';
  ok(!q.hard && !/not turned alike/.test(q.said) && fillersOf(q).join() === 'fta,fba', tag + ': a filler top and bottom on the lighter piece', q.said + ' ' + fillersOf(q).join());
  near(q.part('fta').profile.t, 7.6, 1e-9, tag + ': 7.6 thick'); near(q.part('fba').profile.t, 7.6, 1e-9, tag + ': 7.6 thick');
  near(faces(q.part('ft'))[0], TOS + HEAVY.d / 2, 0.01, tag + ': top plate on the deeper flange'); near(faces(q.part('fb'))[1], TOS - HEAVY.d / 2, 0.01, tag + ': bottom plate on the deeper flange');
  near(q.part('w1').start[2], TOS, 0.01, tag + ': web plates on the line'); near(q.part('w1').profile.b, Math.floor((LIGHT.d - 2 * (LIGHT.tf + LIGHT.r) - 20) / 5) * 5, 1e-9, tag + ': web plate height');
  ok(fits(q) && !Cl.clashCheck(q.m.state, q.b).clashes.length, tag + ': bolts through their holes, no clash');
}

// ---- 4. two reference lines on one line: half a depth apart, which no filler takes, so it is still said
{
  const q = make({ position: 'top', positionB: 'middle' });
  ok(/not turned alike/.test(q.said) && faces(q.part('ft'))[0] < TOS + 25, 'top against centred: warned, the plates follow the first piece', q.said);
}

// ---- 5. the field detail lists every bolt length and every plate: with fillers there are more lines than five
for (const position of ['top', 'bottom', 'middle']) for (const heavy of ['a', 'b']) {
  const q = make({ position, heavy }), k = Mk.markParts(q.b);
  const [g] = Fd.fieldTypes(q.m.state, q.b, k);
  const text = Dw.drawingSet(q.m.state, q.b, k, {}).sheets.filter((s) => s.kind === 'field').flatMap((s) => s.items.filter((i) => i.k === 'text').map((i) => i.s));
  const missing = [...new Set(g.plates.map((p) => k.partMark.get(p.id)))].filter((m) => !text.some((s) => s.includes('\u00d7 ' + m + '  ')));
  ok(!missing.length && !text.includes('\u2026'), `${position}, heavy ${heavy}: the detail lists every plate`, missing.join(' '));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
