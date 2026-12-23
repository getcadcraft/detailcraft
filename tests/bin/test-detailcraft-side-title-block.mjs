#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-side-title-block.mjs — the title block down the right side of the sheets, and sheets with it in the corner as they were. Invented examples only. DOM-free, light.
 *   node bin/test-detailcraft-side-title-block.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js');
I18n.init({ strings: strings('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), Pa = await load('paper.js'), Sb = await load('sideblock.js'), { textWidth } = await load('pdf.js'), Is = await load('issues.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const look = (state) => { const b = build(state), k = markParts(b, {}); k.footingMark = markFootings(state.footings, {}); return { state, b, k }; };
const setOf = ({ state, b, k }, o = {}) => Dw.drawingSet(state, b, k, { date: '2026-12-21', ...o });
const shopOf = ({ b, k }, o = {}) => Sh.shopSet(b, k, { model: 'Example', date: '2026-12-21', ...o }).sheets;
const texts = (s) => s.items.filter((i) => i.k === 'text');
const sample = look(sampleModel().state);
// two beams 12 m long, 6 m apart, on the starting grids (1, 2, 3 at 0, 6000, 12000; A, B at 0, 6000)
const m = new Md.Model(Md.starterState('Two beams'));
m.change('a', (tx) => { for (const y of [0, 6000]) tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [12000, y, 4000] }); });
const two = look(m.state);

// ---- every sheet on every size, with the title block in the corner and down the side: inside the frame, and no words on others
{
  const box = (i) => {
    if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r];
    const w = i.k === 'text' && textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0);
    const q = i.k === 'path' ? i.pts : [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]);
    return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
  };
  const bad = []; let n = 0;
  for (const block of ['corner', 'side']) for (const paper of [...Pa.PAPER_KEYS]) {
    const p = Pa.paperOf(paper), strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0, x = p.w - strip - 10;   // where the strip starts
    for (const s of [...setOf(sample, { paper, block }).sheets, ...shopOf(sample, { paper, block })]) {
      n++;
      const at = block + ' ' + paper + ' ' + (s.id || s.mark), all = s.items.map(box);
      if (Math.abs(s.w - p.w) > 1e-9 || Math.abs(s.h - p.h) > 1e-9) bad.push(at + ' size');
      if (all.some((b) => b[0] < 9.9 || b[1] < 9.9 || b[2] > p.w - 9.9 || b[3] > p.h - 9.9)) bad.push(at + ' out of the frame');
      if (strip && all.some((b) => b[0] < x - 0.2 && b[2] > x + 0.2 && b[2] < p.w - 10.2)) bad.push(at + ' into the strip');
      const w = texts(s).map((i) => [box(i), i.s]);
      w.forEach(([a, sa], i) => w.slice(i + 1).forEach(([b, sb]) => { if (a[0] < b[2] - 0.3 && a[2] > b[0] + 0.3 && a[1] < b[3] - 0.3 && a[3] > b[1] + 0.3) bad.push(at + ': ' + sa + ' on ' + sb); }));
    }
  }
  ok(n > 250 && !bad.length, 'the sample model on every size, both title blocks', n + ' sheets; ' + bad.slice(0, 4).join(' | '));
}

// ---- nothing asked for: the sheets are as they were
{
  // each sheet's content hash as the code before this change gives it (recorded from that code)
  const was = { A3: 'AF6C0211 DD13B2E1 B6E9A0B8 641C9C58 EC6369A8 7B7E00D5 FFA8EF72 8490BDED CDFB0CD8 E837A238 25A71651 281CF56E 8DDEAC1A', 'ANSI-C': '17866DBD 1463B47A 7E5B524A F5924D87 4056A08E D003EB1E DA3C7966 D2F2B969 9E81C410 D66C167C CDE9D266 AEDF19AD 39F69B6A' };
  for (const [paper, h] of Object.entries(was)) ok(setOf(sample, { paper }).sheets.map((s) => s.hash).join(' ') === h, paper + ': an issued sheet does not show as changed');
  const same = (a, b) => JSON.stringify(a.sheets || a) === JSON.stringify(b.sheets || b);
  ok(same(setOf(sample), setOf(sample, { paper: 'A3', block: 'corner' })) && same(shopOf(sample), shopOf(sample, { paper: 'A3', block: 'corner' })), 'A3 and the corner are what you get without asking');
  setOf(sample, { paper: 'A1', block: 'side' });
  ok(setOf(sample).sheets.map((s) => s.hash).join(' ') === was.A3, 'a set with the side block leaves nothing behind for the next');
  ok(same(setOf(sample, { paper: 'A4' }), setOf(sample, { paper: 'A4', block: 'side' })), 'under 400 mm wide the block stays in the corner');
}

// ---- the title block down the side
{
  const st = structuredClone(sample.state), at = { ...sample, state: st }, say = (s) => texts(s).map((i) => i.s);
  const first = setOf(at, { block: 'side' }), plan = first.sheets[0], find = (set, s) => set.sheets.find((x) => x.id === s.id);
  ok(['Status', 'Drawn', 'Checked', 'Approved', 'Rev', plan.number].every((w) => say(plan).includes(w)), 'status, boxes to sign, revisions and drawing number', say(plan).slice(-25).join(' | '));
  // under Checked and Approved nothing is written but the word Date
  const lab = (w) => texts(plan).find((i) => i.s === w), under = (w) => texts(plan).filter((i) => i.x > 348 && i.y < lab(w).y - 0.1 && i.y > lab(w).y - 6);
  ok(!under('Checked').length && !under('Approved').length, 'who checked and approved is left for people to sign');
  const log = first.sheets.map((x) => ({ sheet: x.id, number: x.number, rev: 'A', date: '2026-12-01', note: 'For approval', hash: x.hash, parts: x.prints }));
  st.issues = log;
  const now = find(setOf(at, { block: 'side' }), plan);
  ok(say(now).filter((s) => s === 'For approval').length === 2 && now.hash === plan.hash, 'issued: the status and the revision row say what for, and it is not changed');
  st.issues = log.map((x) => ({ ...x, hash: '00000000' }));
  const changed = find(setOf(at, { block: 'side' }), plan), status = I18n.t('issue.st.changed', { rev: 'A', date: '2026-12-01' });
  ok(say(changed).filter((s) => s === 'For approval').length === 1 && Sb.wrapText(status, 2.6, 58, true).every((l) => say(changed).includes(l)), 'changed since: the status says so instead');
  st.issues = [];
  ok(find(setOf(at), plan).hash !== plan.hash || setOf(at).sheets.some((s, i) => s.hash !== first.sheets[i].hash), 'another title block is another sheet: some are laid out again');
  const own = find(setOf(at, { block: 'side', titleBlock: { use: true, project: 'Example hall', client: 'Example client', drawnBy: 'AB' } }), plan);
  ok(['Example hall', 'AB'].every((w) => say(own).some((s) => s.includes(w))), "the project's own title block fills the strip", say(own).slice(-25).join(' | '));
  const part = shopOf(sample, { block: 'side' })[0];
  ok(say(part).includes(part.mark) && !say(part).includes('Status') && !say(part).includes('Rev'), 'a part drawing has its mark there, and no status or revisions');
  for (const l of ['es-MX', 'es-ES']) {
    I18n.init({ strings: { ...strings('en'), ...strings(l) } });
    const es = say(setOf(sample, { block: 'side' }).sheets[0]);
    ok(es.includes('Estado') && !es.includes('Status') && !es.includes('Checked'), l + ': the strip');
  }
  I18n.init({ strings: strings('en') });
  const lines = Sb.wrapText('one two ' + 'x'.repeat(60) + ' three', 3, 40);
  ok(lines.every((l) => textWidth(l, 3) <= 40) && lines.join('').replace(/ /g, '') === 'onetwo' + 'x'.repeat(60) + 'three' && !Sb.wrapText('', 3, 40).length, 'words cut into lines, all of them kept');
}

// ---- the model file keeps nothing of it
{
  const before = JSON.stringify(m.state);
  setOf(two, { paper: 'A2', block: 'side' });
  ok(JSON.stringify(m.state) === before, 'making drawings writes nothing in the model');
  const st = structuredClone(m.state), side = setOf(two, { paper: 'A1', block: 'side' }).sheets;
  st.issues = side.map((x) => ({ sheet: x.id, number: x.number, rev: 'A', date: '2026-12-01', note: '', hash: x.hash, parts: x.prints }));
  const again = new Md.Model(JSON.parse(JSON.stringify(st)));
  ok(JSON.stringify(again.state.issues) === JSON.stringify(st.issues) && setOf(look(again.state), { paper: 'A1', block: 'side' }).sheets.every((s, i) => s.hash === side[i].hash), 'sheets issued with the side block open again and are not changed');
  const status = Is.sheetStatus(setOf(look(again.state)).sheets, again.state.issues);
  ok([...status.values()].every((x) => x.issued && x.changed), 'with the corner block, as an older version makes them, they show as changed', JSON.stringify([...status.values()]));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
