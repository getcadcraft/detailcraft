#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-grating.mjs — grating is bought to size: no NC file, cutting DXF, shop drawing, plate to cut or blank on a plate sheet, the reason said, its weight as before.
 * A chequer plate deck and chequer treads are still cut.
 *   node bin/test-detailcraft-grating.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { ncRefusal } = await load('nc1.js'), { cutFiles } = await load('cutfile.js');
const { kissFile } = await load('kiss.js'), { plateCutTable, plateSheetTable } = await load('nest.js'), { shopSet } = await load('shop.js'), PS = await load('plantsteel/plantsteel.js'), SS = await load('steelstair/steelstair.js');
const { STAIR_DEFAULTS } = await load('stair.js'), { getProfile } = await load('profiles.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const look = (fn, kept) => {
  const m = new Md.Model(Md.starterState('Grating')); m.change('add', fn);
  const b = build(m.state), k = markParts(b, { kept });
  return { m, b, k, plates: b.parts.filter((p) => p.type === 'plate') };
};
const deck = (kind) => { const rec = PS.defaults('platform'); rec.deck.kind = kind; return (tx) => tx.addPlant({ kind: 'platform', rec }); };
const stair = (treadType, more = {}) => (tx) => tx.addStair({ ...STAIR_DEFAULTS, gen: 1, x: 0, y: 0, z: 0, rise: 3000, treadType, rails: 'none', ...more });
const bill = ({ m, b, k }) => kissFile(m.state, b, k).text.split(/\r?\n/).filter((l) => l.startsWith('D,')).map((l) => l.split(',')).filter((f) => /tread|Grating|Chequer|landing/i.test(f[11]));

/** Not cut anywhere, and says why. */
const bought = (what, x, n, name) => {
  ok(x.plates.length === n && x.plates.every((p) => p.profileName === name), what + ': named by its bars', x.plates.length + ' ' + x.plates[0]?.profileName);
  ok(x.plates.every((p) => /bought to size/.test(ncRefusal(p) || '') && ncRefusal(p).includes(name)), what + ': no NC file, and the reason', ncRefusal(x.plates[0]));
  ok(cutFiles(x.b, x.k).length === 0, what + ': no cutting DXF', cutFiles(x.b, x.k).map((f) => f.name).join());
  ok(plateCutTable(x.b, x.k).length === 0, what + ': not in the plates to cut');
  const sh = plateSheetTable(x.b, x.k, { sheet: [6000, 3000] }); ok(!sh.count && !sh.table.length, what + ': on no plate sheet', JSON.stringify(sh.table));
  ok(!plateSheetTable(x.b, x.k, { sheet: [200, 200] }).tooBig.length, what + ': not a plate larger than the sheet', plateSheetTable(x.b, x.k, { sheet: [200, 200] }).tooBig.join());
  const s = shopSet(x.b, x.k), marks = x.k.parts.filter((r) => r.type === 'plate').map((r) => r.mark);
  ok(marks.length === 1 && s.refused.join() === marks.join() && !s.sheets.some((q) => marks.includes(q.mark)), what + ': no shop drawing', s.refused.join());
  const rows = bill(x); ok(rows.length === 1 && rows[0][6] === 'MI' && rows[0][7] === name.toUpperCase().replace(' X ', 'X'), what + ': not a plate in the KISS file', rows.map((r) => r.slice(5, 8).join()).join());
};
// bars 30 x 3 at 30: 3 mm of steel; a panel 2980 x 2980 x 3 x 7850e-9 = 209.1 kg
const d = look(deck('grating')); bought('deck', d, 2, 'Grating 30x3/30 x 2980'); ok(d.plates.every((p) => near(p.weight, 209.14, 0.05)), 'deck: the weight of its bars', d.plates[0].weight);
// bars 25 x 5 at 30: 4.17 mm; a tread 1000 x 316.7 x 4.17 x 7850e-9 = 10.37 kg
const s = look(stair('grating')); bought('treads', s, 17, 'Grating 25x5/30 x 316.7'); ok(s.plates.every((p) => near(p.weight, 10.37, 0.01)), 'treads: the weight of their bars', s.plates[0].weight);
const l = look(stair('grating', { rise: 4500, landings: 1 })), cover = l.plates.filter((p) => /cover/i.test(p.id));
ok(cover.length > 0 && cover.every((p) => /^Grating 25x5\/30 x /.test(p.profileName) && ncRefusal(p)) && cutFiles(l.b, l.k).length === 0, 'a landing of grating too', cover.map((p) => p.profileName).join());

// the cut lists: the name of the grating, the weight as before
const profileOf = (n) => getProfile(n), rec = PS.defaults('platform');
const dl = PS.cutList(PS.build(rec, { profileOf }), { profileOf }).rows.find((r) => /^Grating/.test(r.section)), sl = SS.cutList(SS.build(SS.clean(l.m.state.stairs[0]), { profileOf }), { profileOf }).rows.filter((r) => /^Grating/.test(r.section));
ok(dl && near(dl.unitKg, 209.14, 0.05) && /^bought to size/.test(dl.note), 'cut list of the platform', JSON.stringify(dl)); ok(sl.length === 2 && sl.every((r) => r.unitKg > 0 && /^bought to size/.test(r.note)), 'cut list of the stair', JSON.stringify(sl));

// plate is still cut
for (const [what, x] of [['chequer deck', look(deck('chequer'))], ['chequer treads', look(stair('chequer'))]]) {
  const n = x.k.parts.filter((r) => r.type === 'plate').length;
  ok(n > 0 && x.plates.every((p) => !ncRefusal(p) && /^PL/.test(p.profileName)) && cutFiles(x.b, x.k).length === n && plateCutTable(x.b, x.k).length === n + 2 && !shopSet(x.b, x.k).refused.length && bill(x).every((r) => r[6] === 'PL'), what + ' is still cut', cutFiles(x.b, x.k).map((f) => f.name).join());
}

// grating beside plate: the sheets hold the plate alone, and every plate to cut
const onSheets = (x) => plateSheetTable(x.b, x.k, { sheet: [6000, 3000] }).table.slice(1), toCut = (x) => plateCutTable(x.b, x.k).slice(1, -1);
const real = (tx) => { for (const y of [6000, 7000]) tx.addMember({ type: 'plate', profile: 'PL3x500', material: 'S355', start: [0, y, 0], end: [800, y, 0] }); };
const one = look(real), pieces = (x) => onSheets(x).reduce((n, r) => n + Number(r[4]), 0);
for (const [what, fn, n] of [['deck and plate', (tx) => { real(tx); deck('grating')(tx); }, 2], ['treads and plate', (tx) => { real(tx); stair('grating')(tx); }, 17]]) {
  const x = look(fn), g = x.plates.filter((p) => p.bought), mark = x.k.partMark.get(x.plates.find((p) => !p.bought).id);
  ok(g.length === n && toCut(x).length === 1 && toCut(x)[0][0] === mark && toCut(x)[0][6] === '2', what + ': one plate mark of two to cut', JSON.stringify(toCut(x)));
  ok(onSheets(x).length === 1 && pieces(x) === 2 && onSheets(x)[0][6].split('; ').every((c) => c.startsWith(mark + ' @ ')), what + ': only the plate on the sheet', JSON.stringify(onSheets(x)));
  ok(onSheets(x)[0].slice(0, 6).join() === onSheets(one)[0].slice(0, 6).join(), what + ': the sheet of the plate as with no grating', onSheets(x)[0].join('|'));
}
for (const [what, x] of [['chequer deck', look(deck('chequer'))], ['chequer treads', look(stair('chequer'))]]) ok(pieces(x) === x.plates.length, what + ': still on the plate sheets', pieces(x) + ' of ' + x.plates.length);

// a mark issued when the deck was named as a plate (the prints are the app's own of then) stays with the deck
const kept = [{ id: 'part:p1', m: 'p1', p: 1, s: '9FDDB88DEC116A07', ids: d.plates.map((p) => p.id) }, { id: 'asm:P1', m: 'P1', p: 1, s: 'A2894578B6E091C9', ids: d.plates.map((p) => p.id) }];
const k = markParts(d.b, { kept }); ok(d.plates.every((p) => k.partMark.get(p.id) === 'p1' && k.asmMark.get(p.id) === 'P1'), 'an issued mark stays');

console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
