#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-help-limits.mjs — Help's page "What is not built yet" names no limit the app no longer has. Each thing is made with the
 * app's own code first; where that works, the page's "Not yet" column must not say it is missing, and the page points to its topic. A limit
 * that is still there must stay on the page. English and both Spanish pages; invented models only. No browser, light.
 *   node bin/test-detailcraft-help-limits.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8').replace(/\r\n/g, '\n');
(await load('i18n.js')).init({ strings: JSON.parse(read('lang/en.json')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), J = await load('joint-check.js');
const { defaults: stairOf } = await load('steelstair/steelstair.js'), { ncRefusal } = await load('nc1.js'), { windStories } = await load('frame/wind-asce7.js');
const { filterMembers } = await load('select-filter.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

// ---- the pages: the "Not yet" cells of every table, and the topics the page links to
const LANGS = ['en', 'es-ES', 'es-MX'];
const page = Object.fromEntries(LANGS.map((l) => {
  const text = read('help/' + (l === 'en' ? '' : l + '/') + 'not-built-yet.md');
  const rows = text.split('\n').filter((s) => s.startsWith('| ') && !s.startsWith('|---')).map((s) => s.slice(2).split(' | ')[0]);
  return [l, { rows, topics: new Set([...text.matchAll(/\]\(topic:([a-z0-9-]+)/g)].map((q) => q[1])) }];
}));
/** `works`: the app does it. `not`: the words with which a page would call it missing; `topic`: where the page sends the reader. */
function built(what, works, not, topic) {
  ok(works, 'the app does it: ' + what);
  LANGS.forEach((l, i) => {
    const re = Array.isArray(not) ? not[i] : not, row = re && page[l].rows.find((r) => re.test(r));
    ok(!row, `${l}: the page does not call it missing: ${what} (${row})`);
    if (topic) ok(page[l].topics.has(topic), `${l}: the page points to ${topic}: ${what}`);
  });
}
/** `missing`: the app still cannot. The page has to say so. */
function missing(what, still, say) {
  ok(still, 'the app still cannot: ' + what);
  LANGS.forEach((l, i) => ok(page[l].rows.some((r) => say[i].test(r)), `${l}: the page names the limit: ${what}`));
}

// ---- one joint: a beam at `deg` in plan from the column's flange, rising `up`, with a connection of `type`
function joint(type, { deg = 0, up = 0, params = {} } = {}) {
  const m = new Model(starterState()), a = deg * Math.PI / 180;
  const column = m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'HEB300', material: 'S355', start: [0, 0, 0], end: [0, 0, 6000] }));
  const beam = m.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'IPE300', material: 'S355', start: [0, 0, 3000], end: [6000 * Math.cos(a), 6000 * Math.sin(a), 3000 + up] }));
  m.change('j', (tx) => tx.addConnection({ type, beam, end: 'start', column, params: { ...J.enValues(m.state), ...params } }));
  const b = build(m.state);
  return { made: b.parts.filter((p) => p.conn).length, hard: (b.problems || []).filter((p) => p.hard).length, parts: b.parts, check: () => J.checkOne(m.state, m.state.connections[0], b, { VEd: 50 }) };
}

// ---- connections
for (const deg of [30, 59, 75]) {
  const j = joint('endplate', { deg });
  built(`an end plate on a beam at ${deg}° in plan`, j.made === 1 && !j.hard && !!j.parts.find((p) => p.type === 'beam').endCuts?.start, [/^Skewed or sloped end plates/, /^Placas de extremo sesgadas/, /^Placas de extremo sesgadas/], 'end-plates');
}
const sloped = joint('endplate', { up: 600 });
missing('an end plate on a beam that slopes', sloped.made === 0 && sloped.hard > 0, [/^End plates on a beam that slopes/, /^Placas de extremo en una viga con pendiente/, /^Placas de extremo en una viga con pendiente/]);
const clip = joint('clipangle');
built('clip angles', clip.made === 2 && !clip.hard, [/^Clip angles;/, /^Casquillos de alma;/, /^Ángulos de sujeción;/], 'clip-angles');
built('a haunch under an end plate', joint('endplate', { params: { haunchD: 250 } }).made === 3, [/^Haunches;/, /^Ménsulas;/, /^Quiebres \(haunches\);/]);
built('slotted holes', joint('sheartab', { params: { slot: 40 } }).parts.some((p) => p.holes.some((h) => h.slot)), [/^Slotted holes$/, /^Agujeros alargados$/, /^Perforaciones alargadas$/]);
built('a strength check of a shear tab', joint('sheartab').check().checked, [/^Connection design checks \(strength\)/, /^Comprobaciones de diseño de la conexión/, /^Verificaciones de diseño de conexiones/], 'connection-checks');
const open = ['clipangle', 'moment'].map((type) => joint(type).check().checked);
missing('a strength check of clip angles and flange plates', open.every((c) => !c), [/EN 1993-1-8.*clip angles, flange plates/, /EN 1993-1-8.*casquillos de alma, las chapas de ala/, /EN 1993-1-8.*ángulos de alma, las placas de patín/]);
missing('a strength check of a shear tab with slotted holes', !joint('sheartab', { params: { slot: 40 } }).check().checked, [/EN 1993-1-8.*a shear tab with slotted holes/, /EN 1993-1-8.*placa de cortante con agujeros alargados/, /EN 1993-1-8.*placa de cortante con perforaciones alargadas/]);
// a beam at an angle is checked as if it were square, and the check does not say so: the page has to, until it does
const turned = [0, 30, 59].map((deg) => joint('endplate', { deg }).check());
missing('the angle of a beam in the check of its end plate', turned.every((c) => c.checked && c.governing.ratio === turned[0].governing.ratio && c.notes.join() === turned[0].notes.join()),
  [/EN 1993-1-8.*at an angle or on a slope/, /EN 1993-1-8.*en ángulo o con pendiente/, /EN 1993-1-8.*en ángulo o con pendiente/]);
/** A tube brace at its gusset on a column, and its check; tube 0: slotted over the gusset, 1: bolted through a plate in its end. */
function gusset(tube) {
  const m = new Model(starterState());
  const support = m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'HEB300', material: 'S355', start: [0, 0, 0], end: [0, 0, 6000] }));
  const brace = m.change('b', (tx) => tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', material: 'S355', start: [0, 0, 1000], end: [3000, 0, 4000] }));
  m.change('j', (tx) => tx.addConnection({ type: 'gusset', brace, end: 'start', support, params: { ...J.enValues(m.state), tube } }));
  return J.checkOne(m.state, m.state.connections[0], build(m.state), { VEd: 0, NEd: 100 });
}
built('a strength check of a tube slotted over its gusset', gusset(0).checked, [/tubes at a gusset/, /los tubos en una cartela/, /los tubos en una cartela/], 'connection-checks');
missing('a strength check of a tube bolted to its gusset', !gusset(1).checked, [/EN 1993-1-8.*a tube bolted to its gusset/, /EN 1993-1-8.*un tubo atornillado a su cartela/, /EN 1993-1-8.*un tubo atornillado a su cartela/]);
// a shear tab on the web of another beam
const gm = new Model(starterState());
const girder = gm.change('g', (tx) => tx.addMember({ type: 'beam', profile: 'IPE400', material: 'S355', start: [0, -3000, 3000], end: [0, 3000, 3000] }));
const onGirder = gm.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'IPE300', material: 'S355', start: [0, 0, 3000], end: [5000, 0, 3000] }));
gm.change('j', (tx) => tx.addConnection({ type: 'sheartab', beam: onGirder, end: 'start', column: girder, params: J.enValues(gm.state) }));
const gb = build(gm.state);
missing('a strength check of a shear tab on another beam', gb.parts.some((p) => p.conn) && !J.checkOne(gm.state, gm.state.connections[0], gb, { VEd: 50 }).checked, [/EN 1993-1-8.*a shear tab .*on another beam/, /EN 1993-1-8.*placa de cortante .*en otra viga/, /EN 1993-1-8.*placa de cortante .*en otra viga/]);

// ---- stairs: a generator stair of two flights
const m = new Model(starterState());
m.change('s', (tx) => tx.addStair({ ...stairOf(), x: 0, y: 0, z: 0, rise: 5000, treadType: 'grating' }));
const parts = build(m.state).parts, has = (role) => parts.some((p) => p.role === role), strings = parts.filter((p) => /^Stringer/.test(p.role));
built('landings, handrails and grating treads', has('Grating landing panel') && has('Top rail') && has('Grating tread'), [/\b(handrails|landings|grating treads)\b/i, /pasamanos|descansillos|peldaños de rejilla/i, /pasamanos|descansos|peldaños de rejilla/i], 'steel-stair');
built('stringer ends cut to the floors', strings.length === 4 && strings.every((p) => p.endCuts?.start && p.endCuts?.end), [/^Stringer end cuts against the floors/, /^Cortes de extremo de zancas/, /^Cortes en el extremo de las zancas/], 'steel-stair');
missing('an NC file of a stringer with cut ends', strings.every((p) => !!ncRefusal(p)), [/^Stringer ends .*NC file/, /^Extremos de las zancas .*archivo NC/, /^Extremos de las zancas .*archivo NC/]);

// ---- the model and the view
const cm = new Model(starterState());
const tube = cm.change('t', (tx) => tx.addMember({ type: 'beam', profile: 'HSS6x6x1/4', material: 'A500 Gr C', start: [0, 0, 0], end: [3000, 0, 0] }));
cm.change('k', (tx) => tx.addCut(tube, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40, depthIn: 30, r: 13 }));
cm.change('w', (tx) => tx.addMember({ type: 'beam', profile: 'W12x50', material: 'A992', start: [0, 5000, 0], end: [3000, 5000, 0] }));
built('a select filter by section and length', [['HSS*', 2900], ['HSS*', 3100]].map(([profile, min]) => filterMembers(cm.state, { profile, min }).map((q) => q.id).join()).join('/') === tube + '/', [/^A select filter/, /^Un filtro de selección/, /^Un filtro de selección/]);
const cope = build(cm.state).parts.find((p) => p.member === tube).cuts[0];
built('a cope with a radius, cut at an angle, on a tube', cope?.r === 13 && cope?.depthIn === 30, [/^Rounded or angled copes/, null, null], 'holes-and-copes');

// ---- analysis
const wind = windStories({ V: 45, floors: [{ z: 4 }, { z: 8 }], B: 20, L: 12 });
built('wind forces on the floors of a building', wind.rows.length === 2 && wind.total > 0, [/^Floor, wind and snow loads/, /^Cargas de forjado, de viento/, /^Cargas de piso, viento/], 'wind-seismic-combinations');

// ---- working together
built('other people\'s pointers in a live session', /attachPresence\(/.test(read('live.js')), [/cursors/i, /cursores/i, /cursores/i], 'work-live');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
