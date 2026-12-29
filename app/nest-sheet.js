/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nest-sheet.js — FX.1358: plate blanks laid out on sheets. No DOM. Millimeters.
 *
 *   nestSheets(plates, { sheet: [long, short], kerf, trim }) → { sheets: [{ thickness, material, w, h, items, used }], tooBig: [mark], pieces }
 *     plates  [{ mark, thickness, material, w, h, count }]   w x h = the blank the plate fits in (a shaped plate is nested by its blank)
 *     items   [{ mark, x, y, w, h, turned }]   x, y = the blank's corner from the sheet's lower left corner
 * Each thickness and material is laid out on its own, largest blanks first, each into the free rectangle that leaves the
 * shortest side over (turned a quarter when that fits better). The kerf is kept between blanks and `trim` along every edge.
 */
export function nestSheets(plates, { sheet = [3000, 1500], kerf = 3, trim = 0 } = {}) {
  const [W, H] = sheet, aw = W - 2 * trim + kerf, ah = H - 2 * trim + kerf;   // the last blank of a row needs no kerf after it
  const groups = new Map(), tooBig = [];
  let pieces = 0;
  for (const p of plates) {
    if (!(p.w > 0 && p.h > 0 && p.count > 0)) continue;
    const w = p.w + kerf, h = p.h + kerf;
    if (!((w <= aw && h <= ah) || (h <= aw && w <= ah))) { tooBig.push(p.mark); continue; }
    const key = p.thickness + '|' + String(p.material).toUpperCase();
    if (!groups.has(key)) groups.set(key, { thickness: p.thickness, material: p.material, items: [] });
    for (let i = 0; i < p.count && pieces < 20000; i++, pieces++) groups.get(key).items.push({ mark: p.mark, w: p.w, h: p.h });
  }
  const sheets = [];
  for (const g of [...groups.values()].sort((a, b) => a.thickness - b.thickness || String(a.material).localeCompare(String(b.material)))) {
    const open = [];
    for (const it of g.items.sort((a, b) => b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h))) {
      let best = null;
      for (const s of open) { const fit = bestFit(s.free, it, kerf); if (fit) { best = { s, ...fit }; break; } }
      if (!best) {
        const s = { thickness: g.thickness, material: g.material, w: W, h: H, items: [], used: 0, free: [{ x: 0, y: 0, w: aw, h: ah }] };
        open.push(s);
        best = { s, ...bestFit(s.free, it, kerf) };
      }
      const { s, x, y, turned } = best, w = turned ? it.h : it.w, h = turned ? it.w : it.h;
      s.items.push({ mark: it.mark, x: x + trim, y: y + trim, w, h, turned });
      s.used += w * h;
      s.free = split(s.free, { x, y, w: w + kerf, h: h + kerf });
    }
    for (const s of open) { delete s.free; s.used /= W * H; sheets.push(s); }
  }
  return { sheets, tooBig, pieces };
}

/** The free rectangle and turn that leave the least over along their shorter side. */
function bestFit(free, it, kerf) {
  let best = null;
  for (const f of free) for (const turned of [false, true]) {
    const w = (turned ? it.h : it.w) + kerf, h = (turned ? it.w : it.h) + kerf;
    if (w > f.w + 1e-6 || h > f.h + 1e-6) continue;
    const short = Math.min(f.w - w, f.h - h), long = Math.max(f.w - w, f.h - h);
    if (!best || short < best.short - 1e-6 || (short < best.short + 1e-6 && long < best.long - 1e-6)) best = { x: f.x, y: f.y, turned, short, long };
  }
  return best;
}
/** The free rectangles left after `used` is taken out of them (maximal rectangles: they may overlap each other). */
function split(free, used) {
  const out = [];
  for (const f of free) {
    if (used.x >= f.x + f.w || used.x + used.w <= f.x || used.y >= f.y + f.h || used.y + used.h <= f.y) { out.push(f); continue; }
    if (used.x > f.x) out.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h });
    if (used.x + used.w < f.x + f.w) out.push({ x: used.x + used.w, y: f.y, w: f.x + f.w - used.x - used.w, h: f.h });
    if (used.y > f.y) out.push({ x: f.x, y: f.y, w: f.w, h: used.y - f.y });
    if (used.y + used.h < f.y + f.h) out.push({ x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - used.y - used.h });
  }
  const inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  return out.filter((a, i) => !out.some((b, j) => i !== j && inside(a, b) && (!inside(b, a) || j < i)));
}
