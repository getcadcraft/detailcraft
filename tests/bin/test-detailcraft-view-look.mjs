#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-view-look.mjs — steel and concrete drawn filled, X-ray or wireframe (view-look.js): the materials of the
 * view, what is left as it was, the setting that is none, and that every button has its command, its words and its place in both ribbons.
 *   node bin/test-detailcraft-view-look.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import module from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { LOOKS, cleanLook, applyLook } = await load('view-look.js'), { COMMANDS, STYLES } = await load('input-detailcraft.js'), THREE = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor/three/current')).href + '/';
module.registerHooks?.({ resolve: (s, c, next) => next(s === 'three' ? THREE + 'three.module.js' : s.startsWith('three/addons/') ? THREE + 'addons/' + s.slice(13) : s, c) });   // the page's import map; Node before 22.15 has no such hook and leaves the view out
const View3D = module.registerHooks ? (await load('view3d.js')).View3D : null;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' for ' + JSON.stringify(b));

const mat = (o = {}) => ({ transparent: false, opacity: 1, depthWrite: true, visible: true, forceSinglePass: false, needsUpdate: false, userData: {}, ...o });
const make = () => ({ column: mat(), beam: mat(), brace: mat(), plate: mat(), bolt: mat(), bar: mat(), hole: mat(), concrete: mat({ transparent: true, opacity: 0.22, depthWrite: false }), pick: mat(), pickGlass: mat({ transparent: true, opacity: 0.35 }), edge: mat({ transparent: true, opacity: 0.6 }), grid: mat() });
const say = (m) => [m.transparent, m.opacity, m.depthWrite, m.visible, m.forceSinglePass], all = (mats) => Object.fromEntries(Object.entries(mats).map(([k, m]) => [k, say(m)]));
const STEEL = ['column', 'beam', 'brace', 'plate'], KEPT = ['pick', 'pickGlass', 'edge', 'bar', 'grid'];

{
  const mats = make(), was = all(mats);
  applyLook(mats, {}); eq(all(mats), was, 'filled is as it was');
  ok(Object.values(mats).every((m) => !m.needsUpdate), 'nothing changed, nothing to compile again');
  applyLook(mats, { steel: 'xray', concrete: 'fill' });
  ok([...STEEL, 'bolt'].every((k) => mats[k].transparent && mats[k].opacity < 0.5 && !mats[k].depthWrite && mats[k].visible), 'X-ray steel');
  ok(STEEL.every((k) => mats[k].needsUpdate) && !mats.concrete.needsUpdate, 'what changed is compiled again');
  ok(!mats.hole.visible, 'the dark disks of the holes are away'); eq(say(mats.concrete), was.concrete, 'concrete by itself');
  eq(KEPT.map((k) => say(mats[k])), KEPT.map((k) => was[k]), 'the selection, edges, bars and grids stay');
  applyLook(mats, { steel: 'wire', concrete: 'xray' });
  ok(STEEL.every((k) => mats[k].visible && mats[k].opacity > 0 && mats[k].opacity < 0.1), 'wireframe steel keeps a breath of its faces, so it can be clicked'); ok(mats.bolt.opacity > mats.beam.opacity, 'bolts are seen');
  ok(mats.concrete.opacity > 0 && mats.concrete.opacity < 0.22, 'X-ray concrete');
  const xray = mats.concrete.opacity; applyLook(mats, { steel: 'fill', concrete: 'wire' }); ok(mats.concrete.opacity > 0 && mats.concrete.opacity < xray, 'wireframe concrete');
  eq(STEEL.map((k) => say(mats[k])), STEEL.map((k) => was[k]), 'steel filled again');
  applyLook(mats, { steel: 'fill', concrete: 'fill' }); eq(all(mats), was, 'and all of it is back');
}
if (View3D) { // the view: sets both and draws once
  let drawn = 0; const mats = make(), v = { mats, look: { steel: 'fill', concrete: 'fill' }, render() { drawn++; } };
  View3D.prototype.setLook.call(v, { steel: 'xray', concrete: 'wire' });
  eq([v.look, drawn], [{ steel: 'xray', concrete: 'wire' }, 1], 'the view'); ok(mats.beam.opacity < 0.5 && mats.concrete.opacity < 0.1, 'its materials');
  // another theme makes the materials anew: the look stays
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' }); globalThis.document = { documentElement: null };
  const themed = Object.assign(Object.create(View3D.prototype), { scene: {}, look: { steel: 'wire', concrete: 'fill' }, render() {} });
  themed.applyTheme();
  ok(themed.mats.beam.opacity < 0.1 && !themed.mats.hole.visible && themed.mats.concrete.opacity === 0.22, 'and the look stays when the theme changes');
}
eq([LOOKS.map(cleanLook), cleanLook('neon'), cleanLook(undefined), cleanLook(null)], [LOOKS, 'fill', 'fill', 'fill'], 'a setting that is none is filled');

{ // buttons, commands, words, ribbons
  const inc = fs.readFileSync(path.join(APP, 'ui.inc'), 'utf8'), L = Object.fromEntries(['en', 'es-ES', 'es-MX'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8'))]));
  const idsOf = (style) => STYLES[style].tabs.flatMap((t) => t.panels.flatMap((p) => p.items.flatMap((i) => (typeof i === 'string' ? [i] : i.split || [i.id]))));
  for (const what of ['steel', 'concrete']) for (const look of LOOKS) {
    const id = `view.${what}-${look}`, c = COMMANDS.find((q) => q.id === id);
    ok(inc.includes(`data-act="look:${what}:${look}"`), 'a button for ' + id); ok(c?.sel === `.dc-viewbar [data-act="look:${what}:${look}"]`, 'a command for ' + id);
    for (const l of Object.keys(L)) ok(L[l][`page.view.${what}-${look}`], `${l} has the words of ${id}`);
    for (const s of ['drafting', 'steel']) ok(idsOf(s).includes(id), `${id} in the ribbon ${s}`);
  }
  const typed = Object.values(STYLES.drafting.typed).flat(); eq(typed.filter((w, i) => typed.indexOf(w) !== i), [], 'no typed word is of two commands');
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
