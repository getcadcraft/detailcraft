/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nest.js — cut-list nesting: the linear parts of a model cut from stock bars (0.4 D24). No DOM. Millimeters.
 *
 *   nestBars(pieces, { stock, kerf, trim, keep }) → { groups: [group], totals }
 *     pieces  [{ mark, profile, material, length, count }]   (the bill of materials' rows; plates are not nested here)
 *     stock   stock lengths to buy, e.g. [6000, 9000, 12000] (per profile you may pass { 'W16X26': [12000, 18000], 'HSS*': [6000], '*': [12000] };
 *             the name that says most wins, see stockFor)
 *     kerf    saw blade width taken by each cut (default 3)
 *     trim    end trim on every bar before the first cut (default 0)
 *     keep    a drop at least this long is kept as usable stock (default 500); shorter = scrap
 *     splice  { min, per, long } = pieces may be spliced in the shop to buy fewer bars (nest-splice.js); a piece's `zones` say
 *             where, and `whole` that it is never spliced
 *   group = { profile, material, bars: [{ stock, cuts: [{ mark, length }], used, drop, scrap }], pieces, waste (0–1), bought,
 *             tooLong: [marks longer than every stock length] }
 *
 * Each profile and material is nested on its own. Pieces are cut first-fit decreasing into the bars already started; a new
 * bar starts as the longest stock length. Then every bar is shrunk to the shortest stock length its cuts
 * still fit in (a 12 m bar holding 7.5 m of cuts becomes a 9 m bar when 9 m is offered). A bar of n cuts loses n kerfs
 * (the last cut also needs one unless it ends exactly at the bar's end) and the trim. used + kerfs + trim + drop = stock.
 */

import { t } from './i18n.js';
import { lenText, sizeText, weightText, metersText, headText } from './sheet-units.js';   // detailcraft#46
import { outlineArea } from './plate.js';
import { spliceBars, spliceZones } from './nest-splice.js';
import { nestSheets } from './nest-sheet.js';   // FX.1358

const sum = (a) => a.reduce((s, v) => s + v, 0);

/** Material a set of cuts needs on one bar. */
export function barNeed(cuts, kerf, trim) {
  return trim + sum(cuts) + kerf * cuts.length;
}

/** The stock lengths of a profile: its own name's, else those of the longest name ending in * that it starts with ('W16*' before 'W*' before '*'). */
export function stockFor(stock, profile) {
  if (Array.isArray(stock)) return stock;
  const p = squeeze(profile), by = new Map(Object.entries(stock).map(([k, v]) => [squeeze(k), v]));
  if (by.has(p)) return by.get(p);
  const best = [...by.keys()].filter((k) => k.endsWith('*') && p.startsWith(k.slice(0, -1))).sort((a, b) => b.length - a.length)[0];
  return best ? by.get(best) : [12000];
}
const squeeze = (s) => String(s).toUpperCase().replace(/\s+/g, '');

/**
 * 'W* C*: 12000; HSS6x6x1/4: 6000 9000' → { by: { 'W*': [12000], 'C*': [12000], 'HSS6X6X1/4': [6000, 9000] }, bad: [what could not be read] }.
 * Lengths 100 to 30000 mm, up to eight a rule, as the stock lengths of every other profile.
 */
export function readStockBy(text) {
  const by = {}, bad = [];
  for (const rule of String(text || '').split(/[;\n]+/).map((r) => r.trim()).filter(Boolean)) {
    const [names, lengths, more] = rule.split(':'), ns = (names || '').toUpperCase().split(/[\s,]+/).filter(Boolean), ls = (lengths || '').split(/[\s,]+/).filter(Boolean).map(Number);
    if (more !== undefined || !ns.length || !ls.length || ls.length > 8 || !ls.every((v) => v >= 100 && v <= 30000)) { bad.push(rule); continue; }
    for (const n of ns) by[n] = ls;
  }
  return { by, bad };
}

export function nestBars(pieces, { stock = [6000, 12000], kerf = 3, trim = 0, keep = 500, splice = null } = {}) {
  const byProfile = new Map();
  for (const p of pieces) {
    if (!(p.length > 0) || !(p.count > 0)) continue;
    const k = p.profile.toUpperCase() + '|' + String(p.material).toUpperCase();
    if (!byProfile.has(k)) byProfile.set(k, { profile: p.profile, material: p.material, items: [] });
    for (let i = 0; i < p.count; i++) byProfile.get(k).items.push({ mark: p.mark, length: Math.round(p.length * 10) / 10, ...(splice && p.zones ? { zones: p.zones } : {}), ...(splice && p.whole ? { whole: true } : {}) });
  }
  const groups = [];
  for (const g of byProfile.values()) {
    const lengths = stockFor(stock, g.profile).filter((v) => v > 0).sort((a, b) => a - b);
    const max = lengths[lengths.length - 1];
    const items = g.items.sort((a, b) => b.length - a.length || a.mark.localeCompare(b.mark, 'en', { numeric: true }));
    const room = (cuts) => max + kerf - barNeed([...cuts.map((c) => c.length), 0], kerf, trim);
    const spliced = splice ? spliceBars(items, { ...splice, max: max - trim, room }) : null;
    const bars = (spliced?.bars || []).map((b) => ({ stock: max, cuts: b.cuts.sort((x, y) => y.length - x.length).map(({ zones, whole, ...c }) => c) })), tooLong = spliced?.tooLong || [];
    for (const it of spliced ? [] : items) {
      if (barNeed([it.length], kerf, trim) - kerf > max) { tooLong.push(it.mark); continue; }
      let bar = bars.find((b) => barNeed([...b.cuts.map((c) => c.length), it.length], kerf, trim) <= b.stock + kerf);
      if (!bar) { bar = { stock: max, cuts: [] }; bars.push(bar); }   // filled as the longest bar, shrunk below
      bar.cuts.push(it);
    }
    for (const b of bars) {
      const need = barNeed(b.cuts.map((c) => c.length), kerf, trim);
      b.stock = lengths.find((L) => need <= L + kerf) || b.stock;          // the shortest stock length that still takes the cuts
      b.used = sum(b.cuts.map((c) => c.length));
      const kerfs = kerf * b.cuts.length;
      b.drop = Math.max(0, Math.round((b.stock - trim - b.used - kerfs) * 10) / 10);
      if (b.drop < 0.05) b.drop = 0;                                       // the last cut ends at the bar's end: no kerf after it
      b.scrap = b.drop < keep;
    }
    const bought = sum(bars.map((b) => b.stock)), used = sum(bars.map((b) => b.used));
    groups.push({ profile: g.profile, material: g.material, bars, pieces: items.length - tooLong.length, splices: bars.reduce((n, b) => n + b.cuts.filter((c) => c.seg > 1).length, 0), bought, used, waste: bought ? 1 - used / bought : 0, tooLong,
      stock: Object.fromEntries(lengths.map((L) => [L, bars.filter((b) => b.stock === L).length])) });
  }
  groups.sort((a, b) => a.profile.localeCompare(b.profile, 'en', { numeric: true }));
  const bought = sum(groups.map((g) => g.bought)), used = sum(groups.map((g) => g.used));
  return { groups, totals: { bars: sum(groups.map((g) => g.bars.length)), splices: sum(groups.map((g) => g.splices)), bought, used, waste: bought ? 1 - used / bought : 0 } };
}

/**
 * The bill of materials' part rows → nesting pieces (linear parts only: plates are cut from sheet, not bars). With `built`, each
 * also says where it may be spliced (`clear` mm from holes, copes and welded parts), and `whole` when its mark or profile is in
 * `keep` ('b12 HSS6x6x1/4 C*'; a name that ends in * takes all that start so).
 */
export function piecesFromMarks(marks, built = null, { clear = 150, keep = '' } = {}) {
  const names = keep.toUpperCase().split(/[\s,;]+/).filter(Boolean);
  const whole = (p) => names.some((n) => [p.mark, p.profile].some((v) => { const u = v.toUpperCase().replace(/\s+/g, ''); return n.endsWith('*') ? u.startsWith(n.slice(0, -1)) : u === n; }));
  return marks.parts.filter((p) => p.type !== 'plate').map((p) => ({ mark: p.mark, profile: p.profile, material: p.material, length: p.length, count: p.count, ...(built ? { zones: spliceZones(built, p.ids, clear), whole: whole(p) } : {}) }));
}

/** The spliced members of a nested cut list, like ones together: [{ mark, length, at: [mm from its start], count }]. */
export function spliceList(res) {
  const by = new Map(), out = new Map();
  res.groups.forEach((g, gi) => g.bars.forEach((b) => b.cuts.forEach((c) => { if (c.of) { const k = gi + '|' + c.of; if (!by.has(k)) by.set(k, []); by.get(k).push(c); } })));
  for (const segs of by.values()) {
    segs.sort((a, b) => a.seg - b.seg);
    const row = { mark: segs[0].mark, length: sum(segs.map((c) => c.length)), at: segs.slice(1).map((c) => Math.round(c.at * 10) / 10), count: 1 }, k = row.mark + '|' + row.at.join();
    if (out.has(k)) out.get(k).count++; else out.set(k, row);
  }
  return [...out.values()].sort((a, b) => a.mark.localeCompare(b.mark, 'en', { numeric: true }) || a.at[0] - b.at[0]);
}

/** The part rows cut from plate. Grating is a plate in the model, but bought to size: not one of them. */
const plateRows = (built, marks) => marks.parts.filter((r) => { const p = built.byId.get(r.ids[0]); return r.type === 'plate' && p?.profile.kind === 'PL' && !p.bought; });

/**
 * FX.852: the plates to cut, one row per plate mark (header first, total last): thickness, material, the blank (the plate's
 * box) and the true face area and weight. Plates are not nested, and grating is bought: [] when there are none.
 */
export function plateCutTable(built, marks) {
  const rows = plateRows(built, marks);
  if (!rows.length) return [];
  let count = 0, area = 0, weight = 0;
  const out = rows.map((r) => {
    const p = built.byId.get(r.ids[0]);
    const a = (p.outline ? outlineArea(p.outline) : p.length * p.profile.b) / 1e6;
    count += r.count; area += a * r.count; weight += p.weight * r.count;
    return [r.mark, sizeText(p.profile.t), p.material, lenText(p.length), lenText(p.profile.b), t(p.outline ? 'nest.plate.shaped' : 'nest.plate.rect'), String(r.count), a.toFixed(4), weightText(p.weight, 2), weightText(p.weight * r.count, 2)];
  });
  return [['mark', 'thickness', 'material', 'length', 'width', 'shape', 'count', 'area', 'each', 'total'].map((k) => headText(t('nest.plate.' + k))), ...out,
    [t('nest.total'), '', '', '', '', '', String(count), area.toFixed(4), '', weightText(weight, 2)]];
}

/**
 * FX.1358: the plate blanks on sheets: one row per sheet with each blank's mark and its corner from the sheet's lower left
 * (header first), of the same plates as plateCutTable. { table: [] when there are none, tooBig: [marks larger than the sheet], count }.
 */
export function plateSheetTable(built, marks, { sheet = [3000, 1500], kerf = 3, trim = 0 } = {}) {
  const plates = plateRows(built, marks).map((r) => {
    const p = built.byId.get(r.ids[0]);
    return { mark: r.mark, thickness: p.profile.t, material: p.material, w: p.length, h: p.profile.b, count: r.count };
  });
  const res = nestSheets(plates, { sheet, kerf, trim });
  if (!res.sheets.length) return { table: [], tooBig: res.tooBig, count: 0 };
  const rows = res.sheets.map((s, i) => [String(i + 1), sizeText(s.thickness), s.material, sizeText(s.w) + ' x ' + sizeText(s.h), String(s.items.length), (s.used * 100).toFixed(1),
    s.items.map((p) => p.mark + ' @ ' + lenText(p.x) + ',' + lenText(p.y) + (p.turned ? ' ' + t('nest.sheet.turned') : '')).join('; ')]);
  return { table: [['no', 'thickness', 'material', 'size', 'pieces', 'used', 'layout'].map((k) => headText(t('nest.sheet.' + k))), ...rows], tooBig: res.tooBig, count: res.sheets.length };
}

/**
 * The cut list as tables (header row first): summary per profile (pieces, bars to buy by stock length, bought, used,
 * waste) with a total row, every bar with its cuts and drop, and the shop splices ([] when there are none). Lengths in mm,
 * bought / used in m. A cut of a spliced member says which piece it is: b12 (1/2) 4200.
 */
export function cutListTables(res) {
  const m = (v) => metersText(v / 1000), pc = (v) => (v * 100).toFixed(1);
  const summary = [['profile', 'material', 'pieces', 'bars', 'bought', 'used', 'waste', 'too-long'].map((k) => headText(t('nest.col.' + k)))];
  const bars = [['profile', 'bar', 'stock', 'cuts', 'drop', 'keep'].map((k) => headText(t('nest.col.' + k)))];
  for (const g of res.groups) {
    const buy = Object.entries(g.stock).filter(([, n]) => n).sort((a, b) => Number(b[0]) - Number(a[0])).map(([L, n]) => n + ' × ' + sizeText(Number(L))).join(', ');
    summary.push([g.profile, g.material, String(g.pieces), buy, m(g.bought), m(g.used), pc(g.waste), g.tooLong.join(' ')]);
    g.bars.forEach((b, i) => bars.push([g.profile, String(i + 1), sizeText(b.stock), b.cuts.map((c) => c.mark + (c.of ? ' (' + c.seg + '/' + c.segs + ')' : '') + ' ' + lenText(c.length)).join(' + '), lenText(b.drop), b.scrap ? t('nest.scrap') : t('nest.kept')]));
  }
  summary.push([t('nest.total'), '', String(sum(res.groups.map((g) => g.pieces))), String(res.totals.bars), m(res.totals.bought), m(res.totals.used), pc(res.totals.waste), '']);
  const list = spliceList(res), splices = !list.length ? [] : [['mark', 'length', 'at', 'count'].map((k) => headText(t('nest.splice.' + k))),
    ...list.map((r) => [r.mark, lenText(r.length), r.at.map((v) => lenText(v)).join(', '), String(r.count)]),
    [t('nest.total'), '', '', String(sum(list.map((r) => r.count * r.at.length)))]];
  return { summary, bars, splices };
}
