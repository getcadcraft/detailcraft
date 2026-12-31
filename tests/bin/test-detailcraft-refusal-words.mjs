#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-refusal-words.mjs — what a refused number says is true, and calls the box what the page calls it: the cover of a slab or a wall
 * (5 mm and more), every number of a stair and of a generator stair, the sizes of a custom profile, the bar sizes of a footing. What is taken and
 * what is refused is the same as before, and a refusal changes nothing. Also what Help says about work that was not saved. DOM-free, invented models only.
 *   node bin/test-detailcraft-refusal-words.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (loc) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', loc + '.json'), 'utf8'));
const T = await load('i18n.js'), en = strings('en');
T.init({ strings: en });
const Md = await load('model.js'), Pr = await load('profiles.js'), Rb = await load('rebar.js'), Gen = await load('steelstair/steelstair.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const thing = (add, change) => { const m = new Md.Model(Md.starterState('Words')); const id = m.change('add', (tx) => add(tx)); return { m, set: (p) => m.change('set', (tx) => change(tx, id, p)) }; };
const concrete = (e) => thing((tx) => tx.addRc(e), (tx, id, p) => tx.updateRc(id, p));
const stair = (x = {}) => thing((tx) => tx.addStair({ x: 0, y: 0, z: 0, ...x }), (tx, id, p) => tx.updateStair(id, p));
const genStair = () => stair({ ...Gen.defaults(), tread: { ...Gen.defaults().tread } });
const footing = () => thing((tx) => tx.addFooting({ x: 0, y: 0, top: 0 }), (tx, id, p) => tx.updateFooting(id, p));
/** What a change said when it was refused, or null when it went through; a refusal must change nothing. */
const said = (s, patch) => {
  const was = JSON.stringify(s.m.state), steps = s.m.undoStack.length;
  try { s.set(patch); return null; } catch (e) {
    ok(JSON.stringify(s.m.state) === was && s.m.undoStack.length === steps, JSON.stringify(patch) + ': nothing changed, no undo step');
    return e.message;
  }
};
const range = (key, lo, hi) => `${en[key]}: enter a number from ${lo} to ${hi}.`;
/** Both ends of a range are taken; a step past either end is refused with the box and the range. */
const ends = (what, make, key, lo, hi, patch) => {
  for (const v of [lo - 1, hi + 1]) { const got = said(make(), patch(v)); ok(got === range(key, lo, hi), `${what}, ${en[key]} = ${v}`, String(got)); }
  for (const v of [lo, hi]) { const got = said(make(), patch(v)); ok(got === null, `${what}, ${en[key]} = ${v} is taken`, String(got)); }
};

// ---- the cover of a slab and of a wall: 5 mm and more; a beam and a column: 10 mm and more ----
const SLAB = { kind: 'slab', x: 0, y: 0, z: 3000, L: 6000, B: 5000, t: 600 }, WALL = { kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 600 };
ends('a slab', () => concrete(SLAB), 'rc.f.cover.bot', 5, 150, (v) => ({ cover: { bot: v } }));
ends('a slab', () => concrete(SLAB), 'rc.f.cover.top', 5, 150, (v) => ({ cover: { top: v } }));
ends('a wall', () => concrete(WALL), 'rc.f.cover', 5, 150, (v) => ({ cover: v }));
ok(said(concrete(SLAB), { cover: { bot: 3 } }) === 'Cover, bottom (mm): enter a number from 5 to 150.', 'a slab with 3 mm of cover');
for (const e of [{ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000 }, { kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000] }]) {
  ok(said(concrete(e), { cover: 9 }) === 'Cover must be 10–150 mm.' && said(concrete(e), { cover: 10 }) === null, 'a ' + e.kind + ' takes 10 mm and more');
}

// ---- a stair: the boxes of its form (footing-stair-ui.js) ----
const one = (k) => (v) => ({ [k]: v }), tread = (k) => (v) => ({ tread: { [k]: v } });
for (const [key, lo, hi, patch] of [
  ['app.foot.cx', -1e7, 1e7, one('x')], ['app.foot.cy', -1e7, 1e7, one('y')], ['app.stair.z', -1e7, 1e7, one('z')], ['app.stair.dir', -3600, 3600, one('dir')],
  ['app.stair.rise', 300, 10000, one('rise')], ['app.stair.going', 150, 600, one('going')], ['app.stair.width', 400, 5000, one('width')], ['app.stair.max-riser', 100, 300, one('maxRiser')],
  ['app.stair.tread-t', 3, 50, tread('t')], ['app.stair.nosing', 0, 100, tread('nosing')],
]) ends('a stair', stair, key, lo, hi, patch);
ok(said(stair(), { maxRiser: 90 }) === 'Highest riser allowed: enter a number from 100 to 300.', 'a stair, highest riser 90');
ok(said(stair(), { rise: 'x' }) === range('app.stair.rise', 300, 10000), 'a rise that is no number');

// ---- a generator stair: the boxes of its form (stair-ui.js); its ranges are the generator's own ----
for (const [key, lo, hi, patch] of [
  ['app.foot.cx', -1e7, 1e7, one('x')], ['app.foot.cy', -1e7, 1e7, one('y')], ['app.stair.z', -1e7, 1e7, one('z')], ['app.stair.dir', -3600, 3600, one('dir')],
  ['app.stair.rise', 600, 12000, one('rise')], ['app.stair.gen.run', 0, 40000, one('run')], ['app.stair.width', 400, 5000, one('width')],
  ['app.stair.tread-t', 2, 25, tread('t')], ['app.stair.nosing', 0, 100, tread('nosing')], ['app.stair.gen.fold', 20, 100, tread('fold')], ['app.stair.gen.bolt', 6, 24, tread('bolt')],
  ['app.stair.gen.bar-depth', 15, 80, tread('barDepth')], ['app.stair.gen.bar-t', 2, 12, tread('barT')], ['app.stair.gen.bar-pitch', 15, 80, tread('barPitch')],
  ['app.stair.gen.landings', -1, 4, one('landings')], ['app.stair.gen.landing-depth', 0, 5000, one('landingDepth')], ['app.stair.gen.rail-top', 500, 1500, one('railTop')],
  ['app.stair.gen.post-spacing', 400, 3000, one('postSpacing')], ['app.stair.gen.baluster-gap', 20, 600, one('balusterGap')],
  ['app.stair.gen.base-t', 6, 40, one('baseT')], ['app.stair.gen.anchor', 8, 36, one('anchor')],
]) ends('a generator stair', genStair, key, lo, hi, patch);
ok(said(genStair(), { railTop: 2000 }) === 'Rail height above the nosings: enter a number from 500 to 1500.', 'a rail 2 m above the nosings');
{   // a damaged file: the stair that is left out is named by its box too
  for (const [make, k, v, box] of [[stair, 'maxRiser', 900, 'Highest riser allowed'], [genStair, 'railTop', 9000, 'Rail height above the nosings']]) {
    const file = JSON.parse(make().m.toJSON()); file.stairs[0][k] = v;
    const { state, warnings } = Md.readModel(JSON.stringify(file));
    ok(state.stairs.length === 0 && warnings.includes(`A stair was left out: its ${box} is out of range.`), 'a file whose stair has ' + k + ' ' + v, JSON.stringify(warnings));
  }
}

// ---- a custom profile: the boxes of its form, above 0 and up to 5000 mm (a fillet radius can be 0) ----
const GOOD = { I: { d: 300, bf: 150, tw: 8, tf: 12, r: 10 }, C: { d: 300, bf: 90, tw: 8, tf: 12 }, L: { b: 100, t: 10 }, RHS: { h: 200, b: 100, t: 8 }, CHS: { D: 200, t: 8 }, FLAT: { b: 200, t: 10 } };
const BOX = { d: 'depth', bf: 'flange-width', tw: 'web', tf: 'flange', r: 'fillet', b: 'width', t: 'thickness', h: 'height', D: 'diameter' };
const refused = (kind, patch) => { const m = new Md.Model(Md.starterState('Words')), was = JSON.stringify(m.state); try { m.change('p', (tx) => tx.addProfile({ name: 'Mine', kind, ...GOOD[kind], ...patch })); return null; } catch (e) { ok(JSON.stringify(m.state) === was, 'no profile was added'); return e.message; } };
for (const [kind, keys] of Object.entries(Pr.CUSTOM_KINDS)) for (const k of keys) {
  const box = en['app.dim.' + BOX[k]];
  ok(refused(kind, {}) === null, kind + ' is taken');
  if (k === 'r') {
    for (const v of [-1, 5001, NaN]) ok(refused(kind, { r: v }) === `${box}: enter a number from 0 to 5000.`, `${kind}, ${k} = ${v}`, String(refused(kind, { r: v })));
    ok(refused(kind, { r: 0 }) === null, 'a fillet radius of 0 is taken');
    continue;
  }
  for (const v of [0, -5, NaN]) ok(refused(kind, { [k]: v }) === `Size "${box}" must be a positive number of millimeters.`, `${kind}, ${k} = ${v}`, String(refused(kind, { [k]: v })));
  ok(refused(kind, { [k]: 5001 }) === `${box}: enter a number above 0, up to 5000.`, `${kind}, ${k} = 5001`, String(refused(kind, { [k]: 5001 })));
}
ok(refused('FLAT', { b: 5000 }) === null, 'a flat bar 5000 mm wide is taken');
ok(refused('I', { d: 0 }) === 'Size "Depth d (mm)" must be a positive number of millimeters.', 'a depth of 0');

// ---- bar sizes: the ASTM ones and the BS ones, in every language ----
for (const b of Rb.BARS.keys()) ok(said(footing(), { mat: { barX: b }, starters: { bar: b } }) === null, 'a footing takes ' + b);
ok(said(footing(), { mat: { barX: '#2' } }) === 'Bar sizes are #3 to #11 and H8 to H40.', 'a mat of #2', String(said(footing(), { mat: { barX: '#2' } })));
ok(said(footing(), { starters: { bar: 'H50' } }) === 'Starter bar sizes are #3 to #11 and H8 to H40.', 'starters of H50', String(said(footing(), { starters: { bar: 'H50' } })));
const locales = fs.readdirSync(path.join(APP, 'lang')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const loc of locales) for (const k of ['rebar.err.bar-size', 'rebar.err.starter-size']) {
  const s = strings(loc)[k];
  if (s !== undefined) ok(['#3', '#11', 'H8', 'H40'].every((b) => s.includes(b)), `${loc}: ${k} names both sets`, s);
}

// ---- in the language of the page ----
for (const [loc, cover, riser, depth] of [
  ['es-ES', ': escriba un número de 5 a 150.', ': escriba un número de 100 a 300.', ': escriba un número mayor que 0, hasta 5000.'],
  ['es-MX', ': escriba un número de 5 a 150.', ': escriba un número de 100 a 300.', ': escriba un número mayor que 0, hasta 5000.'],
]) {
  const L = strings(loc);
  T.init({ locale: loc, strings: { ...en, ...L } });
  ok(said(concrete(SLAB), { cover: { top: 3 } }) === L['rc.f.cover.top'] + cover, loc + ': the cover of a slab');
  ok(said(stair(), { maxRiser: 90 }) === L['app.stair.max-riser'] + riser, loc + ': a stair');
  ok(refused('I', { d: 6000 }) === L['app.dim.depth'] + depth, loc + ': a custom profile', String(refused('I', { d: 6000 })));
}
{   // a language without the new sentence: the box in its own words, and what it has of its own is still used
  const de = strings('de');
  T.init({ locale: 'de', strings: { ...en, ...de } });
  ok(said(stair(), { maxRiser: 90 }).startsWith(de['app.stair.max-riser'] + ':'), 'de: a stair');
  ok(refused('I', { d: 0 }) === de['prof.err.size'].replace('{name}', de['app.dim.depth']), 'de: a custom profile');
}
T.init({ strings: en });

// ---- Help, "Unsaved work": in every language it says what the page about files says, that the next start offers the work back ----
const help = path.join(APP, 'help'), read = (...p) => fs.readFileSync(path.join(help, ...p), 'utf8').replace(/\r\n/g, '\n');
for (const dir of ['', ...fs.readdirSync(help, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)]) {
  if (!fs.existsSync(path.join(help, dir, 'troubleshooting.md')) || !fs.existsSync(path.join(help, dir, 'files.md'))) continue;
  const offer = read(dir, 'files.md').split('\n').find((l) => l.startsWith('- ') && l.includes('(common:recover)')).slice(2);
  const unsaved = read(dir, 'troubleshooting.md').split('\n').filter((l) => l.includes('(common:recover)'));
  ok(unsaved.length === 1 && unsaved[0].includes('{{key:Mod+S}}') && unsaved[0].endsWith(offer), (dir || 'en') + ': unsaved work can be recovered', JSON.stringify(unsaved));
}
ok(!/cannot recover/i.test(read('troubleshooting.md')), 'Help does not say a model cannot be recovered');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
