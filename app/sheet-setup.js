/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-setup.js — the settings about sheets as one small file, to give to a colleague (Settings › DetailCraft). No DOM.
 *
 *   setupText(settings) → the file: { format, version, settings }, with the settings of ROWS and no others. Who draws stays out of it:
 *     that is a person, not the office
 *   readSetup(text) → { take: Map(key → value), bad: [names], unknown: n }: what the file sets, the settings whose value this version does
 *     not know, and how many entries are no sheet setting. Read as untrusted. Throws an Error whose message is 'not' (no sheet set-up) or
 *     'newer' (from a newer version)
 *   setupChanges(settings, take) → [{ key, what, from, to, was, now }]: only what differs, with words for a person
 *   withSetup(settings, changes) → settings with all the changes
 *   stillSet(settings, changes) → the changes whose value is still the one that was loaded (the rest was set by hand since)
 *   withoutSetup(settings, changes) → settings as they were before those changes; what was set by hand since stays
 *
 * The office's name and address are one setting here: half of one office's address over half of another's would print an address that
 * does not exist. A file without them leaves the ones that are there. So is each layout of a title block (block-layout.js): all its rows.
 */
import { t as tr } from './i18n.js';
import { DEFAULT_PAPER, isPaperKey, paperLabel } from './paper.js';
import { DIM_HEIGHTS, DIM_STYLES, cleanDims } from './dim-style.js';
import { OFFICE_BOXES, cleanFields, withField } from './office.js';
import { KEYS, cleanRows, kindName } from './block-layout.js';

export const SETUP_BYTES = 65536;   // the largest file that is read
const FORMAT = 'detailcraft-sheet-setup', VERSION = 1;
export const OFFICE_LENGTH = 80;   // what the boxes of settings.inc take
const OFFICE = Object.values(OFFICE_BOXES).filter(([key]) => key !== 'drawn');

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const officeOf = (fields) => { const list = cleanFields(fields); return OFFICE.map(([key]) => list.find((f) => f.key === key)?.value || ''); };

/** The office's lines in a file: the four values; null when it names no office; undefined when one of them is no text or too long for its box. */
function readOffice(list) {
  const mine = list.filter((f) => OFFICE.some(([key]) => key === f?.key)), keys = new Set(mine.map((f) => f.key));
  if (keys.size !== mine.length || mine.some((f) => typeof f.value !== 'string')) return undefined;
  const lines = officeOf(mine.map(({ key, value }) => ({ key, value })));
  return lines.some((s) => s.length > OFFICE_LENGTH) ? undefined : lines.some(Boolean) ? lines : null;
}

/** One setting: read(value of a file) → the value, or undefined when it is not one of this setting's. */
const choice = (key, label, words) => ({
  key, say: () => tr(label), get: (s) => s[key] ?? words[0][0], put: (s, v) => ({ ...s, [key]: v }),
  read: (v) => (words.some(([w]) => w === v) ? v : undefined), word: (v) => tr(words.find(([w]) => w === v)[1]),
});
const dim = (key, say, read, word) => ({ key: 'dims.' + key, say, get: (s) => cleanDims(s.dims)[key], put: (s, v) => ({ ...s, dims: cleanDims({ ...s.dims, [key]: v }) }), read: (v) => (read(v) ? v : undefined), word });
const onOff = (key, say) => dim(key, say, (v) => typeof v === 'boolean', (v) => tr(v ? 'set.setup.on' : 'set.setup.off'));

/** One layout of a title block: its rows, or 'standard' for the rows of the standard block. */
const layout = (key) => ({
  key: 'blockRows.' + key, say: () => tr('set.layout.label') + ' (' + tr(key.startsWith('ga') ? 'set.layout.of.ga' : 'set.layout.of.shop') + '; ' + tr(key.endsWith('Side') ? 'set.block.side' : 'set.block.corner') + ')',
  get: (s) => s.blockRows?.[key] ?? 'standard', read: (v) => (v === 'standard' ? v : cleanRows(v, key) ?? undefined),
  put: (s, v) => { const { [key]: was, ...rest } = s.blockRows || {}; return { ...s, blockRows: v === 'standard' ? rest : { ...rest, [key]: v } }; },
  word: (v) => (v === 'standard' ? tr('set.layout.standard') : v.map((r) => r.cells.filter((c) => c.k !== 'up').map((c) => c.s || kindName(c.k)).join(', ')).join(' / ')),
});
const PARTS = ['dims', 'blockRows'];   // settings of several parts, each one a row of its own here

const ROWS = [
  { key: 'paper', say: () => tr('set.paper.label'), get: (s) => s.paper ?? DEFAULT_PAPER, put: (s, v) => ({ ...s, paper: v }), read: (v) => (typeof v === 'string' && isPaperKey(v) ? v : undefined), word: paperLabel },
  choice('block', 'set.block.label', [['corner', 'set.block.corner'], ['side', 'set.block.side']]),
  choice('blockLayout', 'set.layout.label', [['standard', 'set.layout.standard'], ['own', 'set.layout.own']]),
  ...KEYS.map(layout),
  choice('asmDims', 'set.asm-dims.label', [['all', 'set.asm-dims.all'], ['plates', 'set.asm-dims.plates']]),
  choice('sheetUnits', 'set.sheet-units.label', [['mm', 'set.sheet-units.mm'], ['ftin', 'set.sheet-units.ftin']]),
  choice('cadLayers', 'dwg.layers.label', [['dc', 'dwg.layers.dc'], ['ncs', 'dwg.layers.ncs']]),
  dim('style', () => tr('set.dims.style'), (v) => DIM_STYLES.includes(v), (v) => tr('set.dims.style.' + v)),
  dim('h', () => tr('set.dims.h'), (v) => DIM_HEIGHTS.includes(v), (v) => v + ' mm'),
  onOff('group', () => tr('set.dims.group')),
  ...['holes', 'edges', 'heights', 'overall'].map((k) => onOff(k, () => tr('set.dims.show') + ' ' + tr('set.dims.' + k))),
  choice('barNames', 'set.rebar.names', [['imperial', 'set.rebar.names.imperial'], ['metric', 'set.rebar.names.metric']]),
  choice('shapeCodes', 'set.rebar.codes', [['dc', 'app.codes.dc'], ['aci', 'app.codes.aci'], ['bs8666', 'app.codes.bs8666']]),
  { key: 'office', say: () => tr('set.setup.office'), get: (s) => officeOf(s.office), read: (v) => (Array.isArray(v) ? readOffice(v) : undefined),
    put: (s, v) => ({ ...s, office: OFFICE.reduce((list, [key, label, params], i) => withField(list, key, tr(label, params), v[i]), s.office) }),
    word: (v) => v.filter(Boolean).join(', ') || tr('set.setup.empty') },
];
const rowOf = (key) => ROWS.find((r) => r.key === key);

export function setupText(settings) {
  const out = {};
  for (const r of ROWS) if (!r.key.includes('.') && r.key !== 'office') out[r.key] = r.get(settings);
  out.blockRows = Object.fromEntries(KEYS.map((key) => [key, rowOf('blockRows.' + key).get(settings)]));
  out.dims = cleanDims(settings.dims);
  out.office = cleanFields(settings.office).filter((f) => OFFICE.some(([key]) => key === f.key));
  return JSON.stringify({ format: FORMAT, version: VERSION, settings: out }, null, 1) + '\n';
}

export function readSetup(text) {
  let file = null;
  try { file = String(text).length <= SETUP_BYTES ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!isObject(file) || file.format !== FORMAT || !Number.isInteger(file.version) || file.version < 1) throw new Error('not');
  if (file.version > VERSION) throw new Error('newer');
  if (!isObject(file.settings)) throw new Error('not');
  const entries = Object.entries(file.settings).flatMap(([k, v]) => (PARTS.includes(k) && isObject(v) ? Object.entries(v).map(([d, x]) => [k + '.' + d, x]) : [[k, v]]));
  const take = new Map(), bad = [];
  let unknown = Object.keys(file).length - 3;
  for (const [key, v] of entries) {
    const r = rowOf(key), now = r?.read(v);
    if (!r) unknown++;
    else if (now === undefined) bad.push(r.say());
    else if (now !== null) take.set(key, now);
    if (key === 'office' && Array.isArray(v)) unknown += v.filter((f) => !OFFICE.some(([k]) => k === f?.key)).length;   // who draws, or a field no box shows
  }
  return { take, bad, unknown };
}

export function setupChanges(settings, take) {
  return ROWS.filter((r) => take.has(r.key)).map((r) => ({ key: r.key, was: r.get(settings), now: take.get(r.key) })).filter((c) => !same(c.was, c.now))
    .map((c) => { const r = rowOf(c.key); return { ...c, what: r.say(), from: r.word(c.was), to: r.word(c.now) }; });
}
export const withSetup = (settings, changes) => changes.reduce((s, c) => rowOf(c.key).put(s, c.now), settings);
export const stillSet = (settings, changes) => changes.filter((c) => same(rowOf(c.key).get(settings), c.now));
export const withoutSetup = (settings, changes) => stillSet(settings, changes).reduce((s, c) => rowOf(c.key).put(s, c.was), settings);
