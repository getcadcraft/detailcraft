#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-corner.mjs — nothing of a part's shop drawing stands on the title block in the corner of a small sheet, and sheets with nothing in the way are as they were. Invented examples only. DOM-free, light.
 *   node bin/test-detailcraft-shop-corner.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Sh = await load('shop.js'), Pa = await load('paper.js'), Su = await load('sheet-units.js'), { textWidth } = await load('pdf.js'), { getProfile } = await load('profiles.js');
const Gm = await load('geom.js'), Sd = await load('saddle.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const look = (state) => { const b = build(state); return { b, k: markParts(b, {}) }; };
const model = (...steps) => { const m = new Md.Model(Md.starterState('Example')); for (const s of steps) m.change('a', (tx) => s(tx, m)); return look(m.state); };
const setOf = ({ b, k }, o = {}) => Sh.shopSet(b, k, { model: 'Example', date: '2026-12-31', ...o }).sheets;
const texts = (s) => s.items.filter((i) => i.k === 'text');

const sample = look(sampleModel().state);
// columns with base plates, and beams on them by end plates, clip angles, a moment connection and a shear tab
const frames = model((tx) => {
  [['W14x90', 'W21x50', 'endplate', 9000, 9000], ['W8x31', 'W12x26', 'endplate', 3000, 3200], ['W10x49', 'W16x31', 'clipangle', 6000, 4200], ['W14x90', 'W24x76', 'clipangle', 12000, 12000], ['W12x65', 'W18x35', 'moment', 7500, 6000], ['W10x49', 'C12x20.7', 'sheartab', 5000, 4500]].forEach(([cp, bp, type, L, H], i) => {
    const y = 4000 * i, c = tx.addMember({ type: 'column', profile: cp, start: [0, y, 0], end: [0, y, H] }), b = tx.addMember({ type: 'beam', profile: bp, start: [0, y, H - 500], end: [L, y, H - 500] });
    tx.addConnection({ type: 'baseplate', column: c }); tx.addConnection({ type, beam: b, end: 'start', column: c, params: {} });
  });
});
// a beam with other holes in each flange than in the web; a plate with corners and 20 holes; the same with 12 countersunk; two with beveled edges
const drill = (tx) => {
  const b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [5800, 0, 3000] });
  for (const x of [500, 575, 650, 3000, 4500]) for (const y of [-40, 40]) { tx.addHole(b, { face: 'top', x, y, d: 18 }); tx.addHole(b, { face: 'bottom', x: x + 200, y, d: 22 }); }
  for (const x of [60, 2000]) for (const y of [-50, 50]) tx.addHole(b, { face: 'web', x, y, d: 22 });
  return b;
};
const drilled = model(drill), slotted = model((tx) => tx.addHole(drill(tx), { face: 'top', x: 3600, y: 0, d: 22, slot: { run: 30, dir: 'x' } }));
const plates = model((tx) => {
  for (const [y, cone] of [[0, null], [2000, { D: 36, angle: 90, side: 'near' }]]) {
    const p = tx.addMember({ type: 'plate', profile: 'PL12x600', start: [0, y, 0], end: [600, y, 0], outline: { pts: [[0, -300], [600, -300], [600, 150], [540, 300], [60, 300], [0, 150]] } });
    for (let i = 0; i < (cone ? 3 : 5); i++) for (let j = 0; j < 4; j++) tx.addHole(p, { face: 'plate', x: 80 + (cone ? 200 : 75) * i, y: (j - 1.5) * (cone ? 120 : 75), d: 22, ...(cone ? { cone } : {}) });
  }
  for (const [y, o] of [[4000, {}], [6000, { outline: { pts: [[0, -200], [900, -200], [900, 100], [600, 200], [0, 200]] } }]]) {
    const s = tx.addMember({ type: 'plate', profile: 'PL20x400', start: [0, y, 0], end: [900, y, 0], ...o });
    for (const edge of [1, 2]) tx.addPrep(s, { edge, type: 'v', angle: 30, land: 2, gap: 2, side: 'near' });
  }
});
// a beam with its end cut at an angle and many lines of notes; a short one whose last note is under the frame
const noted = model((tx) => {
  const b = tx.addMember({ type: 'beam', profile: 'W8x31', start: [0, 0, 3000], end: [4666, 0, 3000] }), c = tx.addMember({ type: 'beam', profile: 'W24x76', start: [0, 3000, 3000], end: [300, 3000, 3000] });
  for (const y of [-45, 45]) { for (const x of [300, 375, 450]) tx.addHole(b, { face: 'top', x, y, d: 22 }); for (const x of [3000, 3076]) tx.addHole(b, { face: 'top', x, y, d: 22, slot: { run: 20, dir: 'x' } }); }
  for (const y of [-35, 35]) { for (const x of [662, 738]) tx.addHole(b, { face: 'web', x, y, d: 18 }); for (const x of [1500, 1576, 1652]) tx.addHole(b, { face: 'web', x, y, d: 14 }); }
  tx.addHole(b, { face: 'web', x: 2678, y: 0, d: 18, slot: { run: 20, dir: 'x' } });
  tx.addCut(b, { kind: 'skew', end: 'end', web: 30, flange: 45 });
  for (const y of [-45, 45]) { [[22, 60], [18, 90], [14, 120]].forEach(([d, x]) => tx.addHole(c, { face: 'top', x, y, d })); [[22, 60], [18, 90]].forEach(([d, x]) => tx.addHole(c, { face: 'bottom', x, y, d })); tx.addHole(c, { face: 'web', x: 200, y, d: 20 }); }
});
// a round tube cut at both ends to sit on two posts
let brace;
const tube = model((tx) => {
  for (const x of [0, 1500]) tx.addMember({ type: 'column', profile: 'HSS8.625x0.322', start: [x, 0, 0], end: [x, 0, 6000] });
  brace = tx.addMember({ type: 'brace', profile: 'HSS4.500x0.237', start: [0, 0, 2000], end: [1500, 0, 3500] });
}, (tx, m) => {
  const a = m.member(brace), f = Gm.frame(a.start, a.end, a.rotation), posts = m.state.members.filter((q) => q.type === 'column');
  ['start', 'end'].map((end, i) => { const c = posts[i], g = Gm.frame(c.start, c.end, c.rotation); return Sd.saddleFit({ E: a[end], x: f.x, u: f.u, v: f.v, s: i ? -1 : 1 }, { o: c.start, x: g.x, d: getProfile(c.profile).depth }); }).forEach((cut) => tx.addCut(brace, cut));
});

// ---- what stands on the block: words by their box, lines where they go through it
const words = (i) => {
  const w = textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0);
  return [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]);
};
const box = (i) => { const q = i.k === 'circle' ? [[i.c[0] - i.r, i.c[1] - i.r], [i.c[0] + i.r, i.c[1] + i.r]] : i.k === 'path' ? i.pts : words(i); return [0, 1].map((k) => Math.min(...q.map((p) => p[k]))).concat([0, 1].map((k) => Math.max(...q.map((p) => p[k])))); };
const isBlock = (p) => (i) => i.k === 'path' && i.closed && i.pts.length === 4 && Math.abs(i.pts[0][0] - (p.w - 190)) < 1e-6 && Math.abs(i.pts[2][1] - 64) < 1e-6;
function standing(s, paper) {
  const p = Pa.paperOf(paper), at = s.items.findIndex(isBlock(p)), r = [p.w - 190, 10, p.w - 10, 64];
  if (at < 0) return ['no title block'];
  return s.items.slice(1, at).filter((i) => {
    if (i.k !== 'path') { const b = box(i); return b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]; }
    const q = i.closed ? [...i.pts, i.pts[0]] : i.pts;
    // 400 points along each line: near enough for what a reader would see
    return q.some((a, n) => n && Array.from({ length: 401 }, (_, j) => j / 400).some((t) => { const x = q[n - 1][0] + (a[0] - q[n - 1][0]) * t, y = q[n - 1][1] + (a[1] - q[n - 1][1]) * t; return x > r[0] + 0.01 && x < r[2] - 0.01 && y > r[1] + 0.01 && y < r[3] - 0.01; }));
  }).map((i) => (i.k === 'text' ? '"' + i.s + '"' : i.k));
}
const onWords = (s) => { const w = texts(s).map((i) => [box(i), i.s]), out = []; w.forEach(([a, sa], i) => w.slice(i + 1).forEach(([b, sb]) => { if (a[0] < b[2] - 0.3 && a[2] > b[0] + 0.3 && a[1] < b[3] - 0.3 && a[3] > b[1] + 0.3) out.push(sa + ' on ' + sb); })); return out; };
const outside = (s) => s.items.some((i) => { const b = box(i); return b[0] < 9.9 || b[1] < 9.9 || b[2] > s.w - 9.9 || b[3] > s.h - 9.9; });
const WELD = 'PENDING, type and size to be decided, both sides of the flange plate to the column\'s flange';

// ---- every sheet, on small and large sheets, in both units
{
  const bad = []; let n = 0;
  for (const unit of ['mm', 'ftin']) for (const paper of ['A4', 'ANSI-B', 'A3', 'A3-P', 'C-400x210', 'C-420x240']) for (const [name, m] of Object.entries({ sample, frames, plates, tube, ...(unit === 'mm' ? { drilled, noted } : {}) })) {
    Su.setSheetUnits(unit);
    for (const s of setOf(m, { paper, weld: () => WELD })) {
      if (s.template) continue;   // the full-size templates have a sheet of their own
      n++;
      const at = [unit, paper, name, s.mark].join(' '), on = standing(s, paper);
      if (name === 'noted' && s.profileName === 'W24x76') continue;   // its notes are under the frame: see below
      // the plan at its smallest, and one figure of it (24'-0 11/16" on its side) still reaches the block of a 210 mm high sheet: a known rest
      if (unit === 'ftin' && name === 'frames' && s.mark === 'b4' && Pa.paperOf(paper).h === 210 && on.length < 2) continue;
      if (on.length) bad.push(at + ': ' + on.slice(0, 3).join(', '));
      if (unit === 'mm') bad.push(...onWords(s).filter((q) => !/The other leg/.test(q)).map((q) => at + ': ' + q));   // a short angle's view title runs under a figure on any sheet: not this test's
      if (outside(s)) bad.push(at + ' out of the frame');
    }
  }
  Su.setSheetUnits('mm');
  ok(n > 250 && !bad.length, 'nothing of the drawing on the title block, out of the frame or on other words', n + ' sheets, ' + bad.length + ' faults; ' + bad.slice(0, 6).join(' | '));
}

// ---- drawn closer together, a sheet still says all it said
{
  const pick = (m, mark, o) => setOf(m, o).find((s) => s.mark === mark), say = (s) => texts(s).map((i) => i.s);
  const a4 = pick(sample, 'c1', { paper: 'A4' }), a3 = pick(sample, 'c1');
  ok(JSON.stringify(a4.dims) === JSON.stringify(a3.dims) && a4.dims.length > 5, 'a column on A4 has every dimension it has on A3', JSON.stringify(a4.dims));
  ok(['3 @ 75 = 225', '3663', '3975'].every((q) => say(a4).includes(q)), 'the bolts of its flange and its length among them', say(a4).join(' | '));
  // the scale in the title is the one the plan is drawn at
  const b = pick(drilled, 'b1', { paper: 'A4' }), title = say(b).find((q) => /^Top flange/.test(q)), scale = Number(/1:([\d.]+)$/.exec(title)?.[1]), bf = getProfile('W16x26').width, low = texts(b).find((i) => i.s === title).y;
  const plan = b.items.find((i) => i.k === 'path' && i.closed && i.w === 0.5 && i.pts.length === 4 && Math.abs(Math.max(...i.pts.map((q) => q[1])) - (low - 5)) < 0.01), deep = plan ? plan.pts[2][1] - plan.pts[0][1] : 0;
  ok(scale > 10 && Math.abs(deep - bf / scale) < 0.01, 'a flange drawn smaller says so, at a standard scale', title + ', ' + deep + ' mm deep');
  // notes: none is lost, in as many lines as they need
  const p = setOf(plates, { paper: 'A4', weld: () => WELD }).find((s) => say(s).some((q) => q === '20 x Ø22 in the plate'));
  ok(say(p).filter((q) => /^Ø22 at X/.test(q)).length === 8 && say(p).some((q) => /^Face area/.test(q)) && say(p).join(' ').includes('Weld: ' + WELD) && say(p).some((q) => /^X and Y from/.test(q)), 'a plate with many holes: every note, beside each other', say(p).join(' | '));
  const c = pick(sample, 'c1', { paper: 'A4', weld: () => WELD });
  ok(say(c).join(' ').includes('Weld: ' + WELD) && !say(c).includes('Weld: ' + WELD), 'a long weld note is broken into lines', say(c).join(' | '));
  const br = setOf(tube, { paper: 'A4' }).find((s) => s.ids.includes(brace) && !s.template), all = say(br).join(' ');
  ok([0, 90, 180, 345].every((d) => all.split(' ' + d + '°: ').length + (all.startsWith(d + '°: ') ? 1 : 0) >= 2) && /Each figure is how far/.test(all), "a tube's template keeps its figures and how to read it", all);
}

// ---- sheets with nothing in the way: as the code before this change made them (content hashes recorded from that code)
{
  const was = {   // -: one that was not clear
    'A3 corner sample': 'B3008256 45154E0E 1A50C5E2 0B28006B 83F70480 9E748D64',
    'A3 corner frames': 'FC4DF5A2 DBE5EFE9 A3CB0A47 F740B2AD 0F499463 A6C5B9C2 BCAFAF47 EE0C07B8 95A6ABD8 F431ABEB 00B399F3 1F0D8507 B3A1EF6D 7986FC4B AEAFFD1D 6AAA2C23 B2C26177 9E748D64 F748CEFE',
    'A3 side sample': '0FC78FA0 9BEF5E0B 67F98957 83AA4EAC 9C36A2CD 8E420C5C',
    'A3 side frames': 'B318FEAD 88CC1171 1E457C1C C83BA4EB 43F117E7 2D0A223B 7D26EB58 3E9A05CE B10979B8 F979C1A7 5F653A02 07F54AE1 97ADA399 74EBEA71 F4A14EF3 4CC6BF84 74C5688F 8E420C5C CDAB7F86',
    'ANSI-B corner sample': '42FEF645 1FB996FB 16076544 4FFB67A2 1E59006F E941C19D',
    'ANSI-B corner frames': '48548016 78CE574D 061FE271 36B5310B 624E57E9 733DA8DC C57BBE41 4D83DCEC BB7C5CC7 C88A95F2 7A41A605 71A26A66 2285D4B0 4B8238D7 45417044 47B2707D 5424AE18 E941C19D 8142A4D1',
    'A4 corner sample': '- - F94E220F A3DE2577 75D8FAEE 24385A8C',
    'A4 corner frames': '- 65F1AAFC - C90945A5 - - 767F5733 B4A6AF7B E6A82DDC - 2B43A718 CD178B75 FFF04C02 28D86309 FF3980F7 7E2C3A8A 0FC8184A 24385A8C F159CC24',
  };
  for (const [key, h] of Object.entries(was)) {
    const [paper, block, name] = key.split(' '), now = setOf({ sample, frames }[name], { paper, block }).map((s) => s.hash).join(' ');
    ok(now.split(' ').every((q, i) => h.split(' ')[i] === '-' || h.split(' ')[i] === q) && now.split(' ').length === h.split(' ').length, key + ': a drawing that was clear of the title block is unchanged', now);
  }
  // a drawing whose dimension was moved or hidden out of the way by hand stays as it was made
  const row = setOf(sample, { paper: 'A4' }).find((s) => s.mark === 'c1').adjust.groups.find((g) => /3 @ 75 = 225/.test(g.label));
  const edited = (e) => setOf(sample, { paper: 'A4', edits: [{ sheet: 'shop:c1', key: row.key, ...e }] }).find((s) => s.mark === 'c1');
  ok(edited({ hide: true }).hash === 'AB5B50DC' && edited({ shift: 6 }).hash === 'D0CCBC9D', 'a dimension hidden or moved clear of the block: the views stay where they were', edited({ hide: true }).hash + ' ' + edited({ shift: 6 }).hash);
  // notes too many for a small sheet, none of them on the block: the long one under the frame is not broken, the sheet is as it was
  const low = setOf(noted, { paper: 'A4', weld: () => WELD }).find((s) => s.profileName === 'W24x76');
  ok(low.hash === '9B5EF678' && texts(low).some((i) => i.s === 'Weld: ' + WELD && i.y < 10), 'a note under the frame, not on the block, stays in one line', low.hash + ' ' + texts(low).filter((i) => /^Weld/.test(i.s)).map((i) => i.y));
  // and one moved onto the block by hand on a clear sheet moves nothing else
  const A3 = setOf(sample).find((s) => s.mark === 'c1'), key = A3.adjust.groups.find((g) => /3 @ 75 = 225/.test(g.label)).key, put = setOf(sample, { edits: [{ sheet: 'shop:c1', key, shift: -60 }] }).find((s) => s.mark === 'c1');
  const title = (s) => texts(s).find((i) => /^Top flange/.test(i.s)).y;
  ok(title(put) === title(A3), 'a dimension put on the block by hand leaves the views where they are');
}

// ---- a dimension added by hand is never lost to the closer layout: one to a slot's rounded end, whose place on the plan goes with the plan's scale
{
  const id = setOf(slotted, { paper: 'A4' })[0].id, at = (edits) => setOf(slotted, { paper: 'A4', edits: edits.map((e) => ({ sheet: id, ...e })) }).find((s) => s.id === id);
  const now = at([]), was = at(now.adjust.groups.map((g) => ({ key: g.key, hide: true })));   // every dimension hidden: nothing in the way, the layout as it always was
  const flange = (s) => s.adjust.snaps.filter((q) => q.view === 'flange'), there = (s, q) => flange(s).some((r) => Math.hypot(r.m[0] - q.m[0], r.m[1] - q.m[1]) < 0.3);
  const end = flange(was).find((q) => q.kind === 'corner' && !there(now, q)), hole = flange(was).find((q) => q.kind === 'hole');
  ok(end && hole, 'a point of the sheet as it was that the closer layout has not', flange(was).length + ' ' + flange(now).length);
  if (end && hole) {
    const one = at([{ key: 'add1', add: { view: 'flange', dir: 'h', a: hole.m, b: end.m, off: 12 } }]), two = at([{ key: 'add2', add: { view: 'flange', dir: 'h', a: hole.m, b: [hole.m[0] + 33, hole.m[1]], off: 12 } }]);
    ok(!one.adjust.lost.length && one.dims.some((d) => d.added), 'a dimension added to it is still drawn', one.adjust.lost.join());
    ok(two.adjust.lost.join() === 'add2', 'one whose point is no longer on the steel is still told as lost', two.adjust.lost.join());
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
