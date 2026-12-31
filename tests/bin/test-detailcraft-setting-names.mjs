#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-setting-names.mjs — a connection setting that is refused is named as its box is ("Gauge", not "gauge" the model's own word) and
 * the range is given; and a problem of a part says what the part is once ("End plate: …", "Column: …").
 *   node bin/test-detailcraft-setting-names.mjs [--build dev]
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
const Md = await load('model.js'), { build } = await load('build.js'), C = await load('connections.js'), { codeOf } = await load('problems-detailcraft.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const col = (tx, x, y, more = {}) => tx.addMember({ type: 'column', profile: 'W14x90', start: [x, y, 0], end: [x, y, 8000], ...more });
const beam = (tx, start, end, more = {}) => tx.addMember({ type: 'beam', profile: 'W16x31', start, end, ...more });
const onColumn = (type) => (tx) => { const c = col(tx, 0, 0), b = beam(tx, [0, 0, 4000], [6000, 0, 4000]); return { type, beam: b, end: 'start', column: c }; };
const SCENES = {
  endplate: onColumn('endplate'), sheartab: onColumn('sheartab'), clipangle: onColumn('clipangle'), moment: onColumn('moment'),
  baseplate: (tx) => ({ type: 'baseplate', column: col(tx, 0, 0) }),
  splice: (tx) => ({ type: 'splice', a: beam(tx, [0, 0, 3000], [3000, 0, 3000]), aEnd: 'end', b: beam(tx, [3000, 0, 3000], [6000, 0, 3000]) }),
  mitre: (tx) => ({ type: 'mitre', a: tx.addMember({ type: 'column', profile: 'W16x31', start: [0, 0, 0], end: [0, 0, 3000] }), aEnd: 'end', b: beam(tx, [0, 0, 3000], [3000, 0, 3000]), bEnd: 'start' }),
  gusset: (tx) => { const c = col(tx, 0, 0), r = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 0], end: [3000, 0, 3000] }); return { type: 'gusset', brace: r, end: 'start', support: c }; },
  purlin: (tx) => ({ type: 'purlin', support: beam(tx, [0, 0, 3000], [0, 6000, 3000]), purlin: tx.addMember({ type: 'beam', profile: 'HSS4x4x1/4', start: [-1000, 3000, 3050.8], end: [1000, 3000, 3050.8], position: 'middle' }) }),
};
const scene = (type) => { const m = new Md.Model(Md.starterState('Names')); let id; m.change('set', (tx) => { id = tx.addConnection(SCENES[type](tx)); }); return { m, id }; };
/** What setting `k` to `v` said when it was refused, or null when it went through; a refusal must change nothing. */
const said = (m, id, k, v) => {
  const was = JSON.stringify(m.state), steps = m.undoStack.length;
  try { m.change('set', (tx) => tx.updateConnection(id, { [k]: v })); return null; } catch (e) {
    ok(JSON.stringify(m.state) === was && m.undoStack.length === steps, `${k} = ${v}: nothing changed, no undo step`);
    return e.message;
  }
};

// ---- the values that were typed ----
{
  const ep = scene('endplate'), bp = scene('baseplate');
  for (const [s, k, v, want] of [
    [ep, 'tp', -20, 'Plate thickness must be 1–500 mm.'],
    [ep, 'extTop', -500, 'Extension above beam: enter a number from 0 to 10000.'],
    [ep, 'gauge', -100, 'Gauge: enter a number from 0 to 10000.'],
    [bp, 'embed', 100000, 'Rod embedment below plate: enter a number from 0 to 10000.'],
    [ep, 'forceV', 20000, 'Shear VEd (kN): enter a number from 0 to 10000.'],
  ]) { const got = said(s.m, s.id, k, v); ok(got === want, `${k} = ${v}`, String(got)); }
}

// ---- every number setting of every connection: the name of its box and the range, never the model's own word ----
const FORCES = { forceV: en['frame.joint.f-v'], forceN: en['frame.joint.f-n'], forceM: en['frame.joint.f-m'] };
const COUNTS = new Set(['rows', 'fpRows', 'flangeRows', 'webRows', 'webCols', 'cols', 'bolts', 'tubeCols']);
let tried = 0;
for (const type of Object.keys(SCENES)) {
  const { m, id } = scene(type);
  for (const [k, d] of Object.entries({ ...C.DEFAULTS_OF[type], ...C.EN_EXTRA[type] })) {
    if (typeof d !== 'number' || k === 'forceNc') continue;   // forceNc: a list on the page, tension or compression
    const label = C.PARAM_LABELS[k] || FORCES[k], bare = label?.replace(/ *\(mm\)$/, '');
    ok(!!label, `${type} ${k} has a name`);
    const signed = (type === 'moment' || type === 'sheartab') && (k === 'ev' || k === 'lift'), low = signed ? -10000 : 0;
    // a count under 1 is refused too; its words are the count's own
    for (const v of [...(COUNTS.has(k) ? [] : [low - 1, NaN]), 10001]) {
      tried++;
      const got = said(m, id, k, v);
      ok(got === `${label}: enter a number from ${low} to 10000.` || (C.plateSizeError(k, v) && got.startsWith(bare + ' must be ')), `${type} ${k} = ${v}`, String(got));
    }
    // what was taken before is still taken: both ends of the range
    for (const v of [low, 10000]) if (!C.plateSizeError(k, v) && !COUNTS.has(k)) ok(said(m, id, k, v) === null, `${type} ${k} = ${v} is taken`);
  }
}
ok(tried > 200, 'the settings were found', tried);
// lowering the bolts of clip angles is not built: the range says so, and a shear tab's takes it
{
  const ca = scene('clipangle'), st = scene('sheartab');
  ok(said(ca.m, ca.id, 'ev', -20) === en['conn.param.ev'] + ': enter a number from 0 to 10000.', 'clip angles: bolts raised by -20');
  ok(said(st.m, st.id, 'ev', -20) === null && st.m.state.connections[0].params.ev === -20, 'a shear tab: bolts raised by -20');
}

// ---- in the language of the page ----
for (const loc of ['es-ES', 'es-MX', 'de']) {
  const L = strings(loc);
  T.init({ locale: loc, strings: { ...en, ...L } });
  const { m, id } = scene('endplate'), got = said(m, id, 'gauge', -100);
  ok(got === L['mitre.dlg.bad'].replace('{name}', L['conn.param.gauge']), loc + ': the gauge', String(got));
  if (loc !== 'de') { const s = scene('sheartab'), up = said(s.m, s.id, 'ev', 10001); ok(up.startsWith(L['conn.param.ev'] + ': ') && /-10000/.test(up) && !/enter/.test(up), loc + ': the raised bolts', up); }
}
T.init({ strings: en });

// ---- a problem says what the part is once ----
const offEnd = (state) => build(state).problems.filter((p) => codeOf(p.text, en)?.key === 'build.err.hole-off').map((p) => p.text);
const OFF = ': a hole is off the end of the part.';
/** The parts named by "a hole is off the end of the part", without repeats. */
const named = (state) => [...new Set(offEnd(state))].map((s) => { ok(s.endsWith(OFF), 'the sentence is as it was', s); return s.slice(0, -OFF.length); });
{
  // the plate: rows pitched past its ends
  const { m, id } = scene('endplate');
  m.change('set', (tx) => tx.updateConnection(id, { pitch: 200 }));
  ok(named(m.state).includes('End plate') && !named(m.state).some((n) => /End plate End plate/.test(n)), 'an end plate', JSON.stringify(named(m.state)));
  const b = scene('baseplate');
  b.m.change('set', (tx) => tx.updateConnection(b.id, { sx: 1000 }));
  ok(JSON.stringify(named(b.m.state)) === '["Base plate"]', 'a base plate', JSON.stringify(named(b.m.state)));
}
{
  // members: no name, a name, a name that begins with the kind
  for (const [type, name, want] of [['column', '', 'Column'], ['beam', '', 'Beam'], ['beam', 'B12', 'Beam B12'], ['beam', 'Beam 12', 'Beam 12'], ['beam', 'beam', 'beam'], ['beam', 'Beamish', 'Beam Beamish'], ['column', 'Post 3', 'Column Post 3']]) {
    const m = new Md.Model(Md.starterState('Names'));
    m.change('set', (tx) => { const id = type === 'column' ? col(tx, 0, 0, { name }) : beam(tx, [0, 0, 3000], [6000, 0, 3000], { name }); tx.addHole(id, { face: 'web', x: 9000, y: 0, d: 22 }); });
    ok(JSON.stringify(named(m.state)) === JSON.stringify([want]), `a ${type} named "${name}"`, JSON.stringify(named(m.state)));
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
