#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-sheet-setup.mjs — the settings about sheets as a file for a colleague: what goes in and what stays out, damaged,
 * hostile and newer files, the list of changes, all or nothing, one step back, and the same sheets on the other computer.
 * Invented examples only. No browser, light.
 *   node bin/test-detailcraft-sheet-setup.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8').replace(/\r\n/g, '\n');
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(read('lang/en.json')) });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' instead of ' + JSON.stringify(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, e.stack || String(e)); } };
const done = () => { console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };

const Su = await load('sheet-setup.js').catch(() => null), Ui = await load('sheet-setup-ui.js').catch(() => null);
ok(!!Su && !!Ui, 'app/sheet-setup.js and app/sheet-setup-ui.js are there');
if (!Su || !Ui) done();
const { cleanFields } = await load('office.js'), { DIM_DEFAULTS } = await load('dim-style.js');

const field = (key, value, label = key) => ({ key, label, value });
/** What the page keeps for two people: everything at the start, and an office that has set its sheets up. */
const START = { steel: 'us', offset: [6000, 0, 0], conns: true, bolts: true, bars3d: 'show', corner: 'cube', paper: 'A3', block: 'corner', asmDims: 'all', dims: { ...DIM_DEFAULTS }, cadLayers: 'dc', kiss: 'auto', ncMarks: false, barNames: 'imperial',
  shapeCodes: 'dc', dragSel: 'rect', nest: { stock: [6000, 12000], kerf: 3, trim: 0, keep: 500, sheet: [3000, 1500] }, office: [] };
const DIMS = { style: 'both', group: false, h: 3, holes: true, edges: false, heights: true, overall: true };
const OFFICE = [field('firm', 'Example Steel Design', 'Office name'), field('address1', '12 Sample Road', 'Address line 1'), field('address2', 'Exampleton', 'Address line 2'), field('drawn', 'QXZ', 'Drawn by')];
const SENDER = { ...START, steel: 'eu', offset: [7200, 0, 0], corner: 'axes', kiss: 'metric', ncMarks: true, nest: { stock: [15000] }, paper: 'ANSI-D', block: 'side', asmDims: 'plates', dims: DIMS, sheetUnits: 'ftin', cadLayers: 'ncs', barNames: 'metric', shapeCodes: 'aci', office: OFFICE };
const copy = (o) => JSON.parse(JSON.stringify(o));
const fileOf = (settings, more = {}) => JSON.stringify({ format: 'detailcraft-sheet-setup', version: 1, settings, ...more });
const lines = (f) => { const v = new Map(cleanFields(f).map((x) => [x.key, x.value])); return ['firm', 'address1', 'address2', 'address3', 'drawn'].map((k) => v.get(k) || ''); };
const load1 = (text, mine) => { const r = Su.readSetup(text), c = Su.setupChanges(mine, r.take); return { ...r, changes: c, after: Su.withSetup(mine, c) }; };
const refusal = (text) => { try { Su.readSetup(text); return 'read'; } catch (e) { return e.message; } };

await part('the file', () => {
  const text = Su.setupText(SENDER), f = JSON.parse(text);
  same([f.format, f.version, Object.keys(f)], ['detailcraft-sheet-setup', 1, ['format', 'version', 'settings']], 'its format and version');
  same(Object.keys(f.settings).sort(), ['asmDims', 'barNames', 'block', 'blockLayout', 'blockRows', 'cadLayers', 'dims', 'office', 'paper', 'shapeCodes', 'sheetUnits'], 'the settings about sheets, and no others');
  ok(!text.includes('QXZ') && !/drawn/i.test(text), 'who draws is not in it', text);
  same(Su.setupText({ ...SENDER, ids: 'x', path: 'x', office: [...OFFICE, field('client', 'Someone')] }), text, 'nothing else that the settings may hold comes in');
  ok(text.length < 1500, 'it is small', String(text.length));
  same(JSON.parse(Su.setupText({})).settings.paper, 'A3', 'a setting that is not kept yet is written as what it stands for');
});

await part('a colleague loads it', () => {
  const mine = copy({ ...START, office: [field('firm', 'Old Name'), field('address1', 'Old Street'), field('address3', 'Oldtown'), field('drawn', 'PJW', 'Drawn by')] }), was = copy(mine);
  const { changes, after, bad, unknown } = load1(Su.setupText(SENDER), mine);
  same([bad, unknown], [[], 0], 'everything in it is taken');
  same(mine, was, 'reading it changes nothing');
  same([after.paper, after.block, after.asmDims, after.dims, after.sheetUnits, after.cadLayers, after.barNames, after.shapeCodes], ['ANSI-D', 'side', 'plates', DIMS, 'ftin', 'ncs', 'metric', 'aci'], 'then the sheets are set up as in the office');
  same(lines(after.office), ['Example Steel Design', '12 Sample Road', 'Exampleton', '', 'PJW'], 'with its name and whole address, and the colleague still draws');
  for (const k of ['steel', 'offset', 'conns', 'bolts', 'bars3d', 'corner', 'kiss', 'ncMarks', 'dragSel', 'nest']) same(after[k], START[k], k + ' is not a sheet setting and stays');
  same(changes.length, 12, 'each setting that differs is one change');
  const said = changes.map((c) => c.what + ' | ' + c.from + ' | ' + c.to);
  for (const s of ['Sheet size | A3 (420 × 297 mm) | ANSI D (22 × 34 in)', 'Title block | In the lower right corner | Down the right side', 'Figure height | 2.2 mm | 3 mm', 'Equal spaces as one figure (3 @ 75 = 225) | on | off',
    'Office name and address | Old Name, Old Street, Oldtown | Example Steel Design, 12 Sample Road, Exampleton', 'Bending schedule shape codes | DetailCraft (S, L, U) | ACI 315']) ok(said.includes(s), 'the list says: ' + s, said.join('\n'));
  ok(!said.some((s) => /set\.|undefined/.test(s)) && !I18n.missing().length, 'in words', said.join('\n') + I18n.missing());
  same(load1(Su.setupText(SENDER), after).changes, [], 'loading it again has nothing to change');
  same(load1(Su.setupText(after), SENDER).changes, [], 'and saved again it is the same set-up');
  // every sheet size, dimension style and figure height the settings can hold
  for (const [k, v] of [['paper', 'C-600x400'], ['paper', 'A1-P'], ['paper', 'A0'], ['dims', { ...DIMS, style: 'running', h: 2.5 }], ['dims', { ...DIM_DEFAULTS, overall: false }]]) same(load1(Su.setupText({ ...START, [k]: v }), SENDER).after[k], v, k + ' ' + JSON.stringify(v));
});

await part('one step back', () => {
  const mine = copy({ ...START, office: [field('firm', 'Old Name'), field('drawn', 'PJW')] }), { changes, after } = load1(Su.setupText(SENDER), mine);
  const back = Su.withoutSetup(after, changes);
  same([back.paper, back.block, back.asmDims, back.dims, back.sheetUnits, back.cadLayers, back.barNames, back.shapeCodes, lines(back.office)], ['A3', 'corner', 'all', DIM_DEFAULTS, 'mm', 'dc', 'imperial', 'dc', ['Old Name', '', '', '', 'PJW']], 'puts back what was there');
  const typed = { ...after, paper: 'A1', dims: { ...after.dims, h: 3.5 }, steel: 'eu' }, now = Su.withoutSetup(typed, changes);
  same([now.paper, now.dims.h, now.steel, now.dims.style, now.block], ['A1', 3.5, 'eu', 'auto', 'corner'], 'what was set by hand since then stays, the rest goes back');
  same([Su.stillSet(after, changes).length, Su.stillSet(typed, changes).length, Su.stillSet(mine, changes).length], [12, 10, 0], 'and it is known how much there is to put back');
});

await part('the office', () => {
  const mine = copy({ ...START, office: [field('firm', 'Mine'), field('address1', 'My Street'), field('address3', 'My Town')] });
  same(lines(load1(Su.setupText(START), mine).after.office), ['Mine', 'My Street', '', 'My Town', ''], 'a file without one leaves mine');
  same(lines(load1(fileOf({ office: [field('firm', 'Theirs')] }), mine).after.office), ['Theirs', '', '', '', ''], 'a name does not land on my address');
  for (const [office, why] of [[[field('firm', 'x'.repeat(81))], 'too long for its box'], [[field('firm', 'Theirs'), field('address2', 7)], 'one line is no text'], [[field('firm', 'A'), field('firm', 'B')], 'two names'], ['Theirs', 'not a list'], [[{ key: 'firm', value: { toString: 1, valueOf: 1 } }], 'an object']]) {
    const r = load1(fileOf({ paper: 'A1', office }), mine);
    same([r.after.office, r.bad, r.after.paper], [mine.office, ['Office name and address'], 'A1'], why + ': mine stays whole, and it is said');
  }
  const r = load1(fileOf({ office: [field('firm', 'Theirs\u202e\u0007 Ltd'), field('drawn', 'QXZ'), field('job1', 'hidden words'), null] }), mine);
  same([lines(r.after.office), r.after.office.length, r.unknown], [['Theirs Ltd', '', '', '', ''], 1, 3], 'marks that turn the text round are cleaned; who draws, a field that no box shows and an empty entry are left out and counted');
});

await part('files that are not a set-up, or a damaged one', () => {
  for (const [text, why] of [['', 'empty'], ['{', 'cut off'], ['null', 'null'], ['[]', 'a list'], ['7', 'a number'], ['{}', 'another JSON file'], [JSON.stringify({ format: 'detailcraft', version: 1, settings: { paper: 'A1' } }), 'a model'], [fileOf({}, { version: '1' }), 'a version that is no number'],
    [fileOf({}, { version: 0 }), 'version 0'], [fileOf({}, { version: 1.5 }), 'version 1.5'], [fileOf(null), 'no settings'], [fileOf([['paper', 'A1']]), 'settings as a list'], [fileOf({ paper: 'A1' }) + ' '.repeat(70000), 'a file far too large'], ['['.repeat(60000), 'deep nesting']]) same(refusal(text), 'not', why + ' is refused');
  same([refusal(fileOf({ paper: 'A1' }, { version: 2 })), refusal(fileOf('other', { version: 99 }))], ['newer', 'newer'], 'a newer version says so');
  const mine = copy(SENDER);
  const r = load1(fileOf({ paper: 'A7', block: ['corner'], asmDims: 'ALL', sheetUnits: 'feet', cadLayers: null, barNames: {}, shapeCodes: 3, dims: { style: 'wide', h: '3.5', holes: 'no', group: 1, edges: true } }), mine);
  same([r.changes.map((c) => c.key), r.bad.length, r.unknown], [['dims.edges'], 11, 0], 'values it does not know are left, each is named, and the good one is taken');
  ok(r.bad.includes('Sheet size') && r.bad.includes('Dimension: Holes'), 'by the names on the page', r.bad.join('; '));
  same({ ...r.after, dims: 0 }, { ...mine, dims: 0 }, 'and nothing else moves');
  const x = load1('{"format":"detailcraft-sheet-setup","version":1,"by":"me","settings":{"steel":"eu","nest":{},"dims":{"far":1,"__proto__":{"h":3.5}},"__proto__":{"paper":"A0"},"constructor":1,"paper":"C-99999x10"}}', copy(START));
  same([x.changes, x.unknown, x.bad, x.after], [[], 7, ['Sheet size'], START], 'other settings and made-up names are left out and counted');
  ok({}.paper === undefined && {}.h === undefined, 'and touch nothing else');
  for (const size of ['C-600x400.5', 'C-100x100', 'c-600x400', ' A1', 'A4-P']) same(load1(fileOf({ paper: size }), copy(START)).bad, ['Sheet size'], 'sheet size ' + size);
});

await part('the sheets themselves', async () => {
  const { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js'), Dw = await load('drawings.js');
  const { state } = sampleModel(), b = build(state), k = markParts(b, {});
  k.footingMark = markFootings(state.footings, {});
  const sheets = (s) => JSON.stringify(Dw.drawingSet(state, b, k, { date: '2026-12-21', paper: s.paper, block: s.block, asmDims: s.asmDims, dims: s.dims, office: s.office }).sheets);
  const office = { ...SENDER, paper: 'A2', office: OFFICE.slice(0, 3) }, mine = copy(START), { after, changes } = load1(Su.setupText(office), mine);
  ok(sheets(mine) !== sheets(office) && sheets(after) === sheets(office), 'the colleague\'s drawings come out as the office\'s');
  ok(sheets(Su.withoutSetup(after, changes)) === sheets(mine), 'and after the step back as before');
});

// ---- the page: the block of settings.inc on stand-ins, and the lines of detailcraft.js that need a browser
await part('Settings', async () => {
  const doc = { activeElement: null };
  const node = () => ({ on: {}, kids: [], hidden: false, textContent: '', value: '', files: null, addEventListener(type, fn) { (this.on[type] ||= []).push(fn); }, append(...x) { this.kids.push(...x); }, replaceChildren(...x) { this.kids = x; }, focus() { doc.activeElement = this; }, click() { return Promise.all((this.on.click || []).map((fn) => fn())); } });
  globalThis.document = { createElement: node };
  const inc = read('settings.inc'), block = inc.slice(inc.indexOf('data-sheet-setup>'), inc.indexOf("'set.setup.hint'")), names = [...block.matchAll(/data-setup-(\w+)( hidden)?/g)].map((m) => m[1]);
  same([...names].sort(), ['ask', 'back', 'cancel', 'file', 'list', 'load', 'save', 'says', 'use'], 'settings.inc has every piece of the block');
  const parts = Object.fromEntries(names.map((n) => [n, node()])), box = { querySelector: (s) => parts[/^\[data-setup-(\w+)\]$/.exec(s)[1]] };
  const dlg = { on: {}, querySelector: () => box, addEventListener(type, fn) { (this.on[type] ||= []).push(fn); } }, fire = (type) => dlg.on[type].forEach((fn) => fn());
  let kept = copy({ ...START, office: [field('drawn', 'PJW')] }), form = null; const files = [], printed = [], taken = [];
  form = Ui.mountSheetSetup({ dlg, settings: () => kept, take: (s) => { taken.push(s); kept = s; form.refresh(); }, download: (...a) => files.push(a), print: (s) => printed.push(s) });
  const choose = (text, name = 'office.json', size = text.length) => { parts.file.files = [{ name, size, text: async () => text }]; return Promise.all(parts.file.on.change.map((fn) => fn())); };
  const list = () => parts.list.kids.map((li) => li.kids.join('')), says = () => parts.says.textContent;
  same([parts.ask.hidden, parts.list.hidden, parts.back.hidden, says()], [true, true, true, ''], 'to start: two buttons and nothing else');

  await parts.save.click();
  same([files.length, files[0][0], files[0][1], says()], [1, 'DetailCraft sheet set-up.json', Su.setupText(kept), 'Saved the sheet set-up: DetailCraft sheet set-up.json'], 'Save sheet set-up');

  const theirs = Su.setupText({ ...START, paper: 'A1', block: 'side' });
  await choose(theirs, 'office\u202enosj.json');
  same([parts.ask.hidden, list(), taken.length, kept.paper], [false, ['Sheet size: now “A3 (420 × 297 mm)”, then “A1 (841 × 594 mm)”.', 'Title block: now “In the lower right corner”, then “Down the right side”.'], 0, 'A3'], 'a file shows what it would change, and changes nothing');
  ok(says().startsWith('“office nosj.json” changes 2 settings. Nothing changes until you choose Use this set-up.') && says().includes('issued') && doc.activeElement === parts.use, 'and asks', says());
  kept = { ...kept, block: 'side' }; form.refresh();
  same([list().length, says().includes('changes 1 setting.')], [1, true], 'a setting changed by hand meanwhile: the list follows');
  await parts.cancel.click();
  same([parts.ask.hidden, list(), says(), taken.length, doc.activeElement === parts.load], [true, [], '', 0, true], 'Cancel: nothing changed');
  await parts.use.click(); same(taken.length, 0, 'and there is nothing left to use');

  kept = { ...kept, block: 'corner' }; await choose(theirs); fire('close');
  same([parts.ask.hidden, taken.length, says()], [true, 0, ''], 'closing Settings is a no');
  const slow = choose(theirs); fire('close'); await slow;
  same([parts.ask.hidden, says()], [true, ''], 'also while the file is still being read');

  await choose(theirs); await parts.use.click();
  same([taken.length, kept.paper, kept.block, lines(kept.office)[4], parts.ask.hidden, list(), parts.back.hidden], [1, 'A1', 'side', 'PJW', true, [], false], 'Use this set-up: all of it at once, and the step back is there');
  same([says(), printed.at(-1)], ['Sheet set-up loaded: 2 settings changed.', 'Sheet set-up loaded: 2 settings changed.'], 'said in Settings and on the status line');
  fire('close'); same(parts.back.hidden, false, 'the step back is still there when Settings is opened again');
  kept = { ...kept, paper: 'A2' }; form.refresh(); await parts.back.click();
  same([kept.paper, kept.block, parts.back.hidden, says()], ['A2', 'corner', true, '1 setting is back as it was before the file.'], 'the step back leaves what was changed by hand since');

  await choose(theirs); await parts.use.click(); kept = copy(START); fire('cc-settings-reset'); same(parts.back.hidden, true, 'a reset of the settings ends the step back');

  const before = JSON.stringify(kept), n = taken.length;
  await choose(Su.setupText(kept)); same([says(), parts.ask.hidden], ['“office.json” has nothing to change here.', true], 'the same set-up');
  await choose('{"a": 1}', 'frame.json'); same([says(), parts.ask.hidden], ['“frame.json” is not a DetailCraft sheet set-up. Nothing was changed.', true], 'another file');
  await choose(theirs, 'big.json', 5e8); same(says(), '“big.json” is not a DetailCraft sheet set-up. Nothing was changed.', 'a very large file is not read');
  await choose(fileOf({}, { version: 3 })); same(says(), '“office.json” is from a newer DetailCraft. Nothing was changed: update DetailCraft to load it.', 'a newer file');
  parts.file.files = [{ name: 'x.json', size: 10, text: async () => { throw new Error('gone'); } }]; await Promise.all(parts.file.on.change.map((fn) => fn())); same(says(), 'Could not open: gone', 'a file that cannot be read');
  await choose(fileOf({ paper: 'A7', far: 1, block: 'corner' })); same(says(), '“office.json” has nothing to change here. Left as they are, because this version does not know the value in the file: Sheet size. 1 entry of the file is not a sheet setting of this version and was left out.', 'what is left out is said');
  same([JSON.stringify(kept), taken.length], [before, n], 'none of these changed anything');
  same(I18n.missing(), [], 'every word is there');
  ok(Ui.mountSheetSetup({ dlg: { querySelector: () => null } }).refresh() === undefined, 'a page without the block starts as before');

  const max = [...inc.matchAll(/name="dcOffice(?:Firm|Address\d)" maxlength="(\d+)"/g)].map((m) => Number(m[1]));
  same(max, Array(4).fill(Su.OFFICE_LENGTH), 'a name or address line from a file is no longer than its box takes');
  const page = read('detailcraft.js'), need = ['ST.sheetSetup?.refresh();', 'ST.sheetSetup = mountSheetSetup({ dlg: settingsDlg, settings: () => ST.settings, take: takeSettings,', '    ST.settings = next;\n    persistSettings();\n    setSheetUnits(next.sheetUnits);\n    renderProps(); renderReport(); syncSettingsForm();'];
  ok(need.every((l) => page.includes(l)), 'the page mounts it, keeps what was taken and shows it', need.filter((l) => !page.includes(l)).join(' | '));
});
done();
