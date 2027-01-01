#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-logo.mjs — the office's logo in the title blocks of general-arrangement, assembly and shop drawings: where it stands,
 * the picture in the PDF (once in the file, its own pixels and transparency), DXF and DWG without it, which pictures are taken, and the
 * settings block. Invented pictures only. No browser, light.
 *   node bin/test-detailcraft-logo.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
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

const Lo = await load('logo.js').catch(() => null), Ui = await load('logo-ui.js').catch(() => null);
ok(!!Lo && !!Ui, 'app/logo.js and app/logo-ui.js are there');
if (!Lo || !Ui) done();
const { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), Pa = await load('paper.js'), { textWidth, toPdf } = await load('pdf.js');
const { sheetDxf, sheetModel } = await load('dwgout.js');

// ---- pictures: a PNG written with a filter per row, as the PNG standard has them, and the headers of a JPEG
const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(data.length); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out; };
function png(w, h, n, px, { filter = (y) => y % 5, depth = 8, lace = 0 } = {}) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([depth, { 1: 0, 2: 4, 3: 2, 4: 6 }[n], 0, 0, lace], 8);
  const row = w * n, raw = Buffer.alloc((row + 1) * h), at = (x, y) => (x < 0 || y < 0 ? 0 : px[y * row + x]);
  for (let y = 0; y < h; y++) {
    const f = filter(y); raw[y * (row + 1)] = f;
    for (let x = 0; x < row; x++) {
      const a = at(x - n, y), b = at(x, y - 1), c = x < n ? 0 : at(x - n, y - 1), p = a + b - c, d = [a, b, c].map((v) => Math.abs(p - v));
      raw[y * (row + 1) + 1 + x] = px[y * row + x] - [0, a, b, Math.floor((a + b) / 2), [a, b, c][d.indexOf(Math.min(...d))]][f];
    }
  }
  const z = zlib.deflateSync(raw), half = z.length >> 1;   // the pixels in two pieces, as larger files have them
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', z.subarray(0, half)), chunk('IDAT', z.subarray(half)), chunk('IEND', Buffer.alloc(0))]);
}
const noise = (n, seed = 7) => Uint8Array.from({ length: n }, () => (seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 24);
const url = (b, type = 'png') => `data:image/${type};base64,${Buffer.from(b).toString('base64')}`;
/** A JPEG as far as its headers go: size, channels, and how it was turned. */
const jpeg = (w, h, comps = 3, turned = 1, body = 40) => Buffer.from([0xff, 0xd8, ...(turned > 1 ? [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turned, 0, 0, 0, 0, 0, 0] : []),
  0xff, 0xc0, 0, 8 + 3 * comps, 8, h >> 8, h & 255, w >> 8, w & 255, comps, ...Array(3 * comps).fill(1), ...noise(body, 3).map((v) => v & 127), 0xff, 0xd9]);
const picture = (w, h) => Lo.cleanLogo(url(png(w, h, 4, noise(w * h * 4))));
const WIDE = picture(40, 8), SQUARE = picture(16, 16), TALL = picture(6, 30);

// ---- the sheets
const state = sampleModel().state, b = build(state), k = markParts(b, {});
k.footingMark = markFootings(state.footings, {});
const KINDS = [['set', (o, s = state) => Dw.drawingSet(s, b, k, { date: '2026-12-21', ...o }).sheets], ['shop', (o, s = state) => Sh.shopSet(b, k, { model: s.name, date: '2026-12-21', ...o }).sheets]];
const field = (key, value) => ({ key, label: key, value });
const office = (name, line, who) => [field('firm', name), field('address1', line), field('address2', line), field('address3', line), ...(who ? [field('drawn', who)] : [])];
const OFFICES = { 'no words': [], 'a name': [field('firm', 'Example Steel Design')], 'an office': office('Example Steel Design', '12 Sample Road', 'QXZ'), 'long words': office('Example Structural Steelwork Detailing and Consulting Engineers of Exampleton', 'Sample Building, 1200 Example Trading Road, Exampletonshire-upon-the-Sample EX1', 'Alexandra Pennyfeather-Hollingsworth QS'), 'the widest letters': office('W'.repeat(80), 'W'.repeat(80), 'W'.repeat(40)) };
const LOGO = (logo) => ({ key: 'logo', label: '', value: logo.src });
const isPicture = (i) => i.k === 'image', rect = (i) => [i.x, i.y, i.x + i.w, i.y + i.h];
const wordBox = (i) => { const w = textWidth(i.s, i.h, i.bold), x = i.align === 'center' ? i.x - w / 2 : i.align === 'right' ? i.x - w : i.x; return i.rot ? null : [x, i.y - i.h * 0.2, x + w, i.y + i.h * 0.72]; };
const cross = (p, q) => p[0] < q[2] - 0.01 && p[2] > q[0] + 0.01 && p[1] < q[3] - 0.01 && p[3] > q[1] + 0.01;
const blockOf = (paper, block, kind) => {
  const p = Pa.paperOf(paper), strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0;
  return strip ? [p.w - strip - 10, 10, p.w - 10, p.h - 10] : [p.w - (kind === 'shop' ? 190 : 170), 10, p.w - 10, kind === 'shop' ? 64 : 52];
};

const LOW = Pa.customKey(400, 210);
await part('where it stands', () => {
  const wrong = { one: [], out: [], shape: [], small: [], words: [], lines: [], lost: [], hash: [] }; let n = 0;
  const s2 = { ...state, name: 'EXAMPLE DISTRIBUTION CENTRE EXTENSION PHASE TWO STEELWORK, SAMPLE ROAD' };
  // the corner is the same on every size; down the side: the 62 mm strip, the lowest sheet that has one, and the 80 mm strip
  for (const [block, paper] of [['corner', 'A4'], ['side', 'A3'], ['side', LOW], ['side', 'A1']]) for (const [kind, make] of KINDS) for (const [what, words] of Object.entries(OFFICES)) {
    const was = make({ paper, block, office: words }, s2);
    for (const [shape, logo] of Object.entries({ WIDE, SQUARE, TALL })) make({ paper, block, office: [...words, LOGO(logo)] }, s2).forEach((s, i) => {
      n++;
      const at = [block, paper, s.id, what, shape].join(' '), all = s.items.filter(isPicture), it = all[0], to = blockOf(paper, block, kind);
      if (all.length !== 1 || it.src !== logo.src) { wrong.one.push(at); return; }
      const r = rect(it);
      if (r[0] < to[0] + 0.5 || r[1] < to[1] + 0.5 || r[2] > to[2] - 0.5 || r[3] > to[3] - 0.5) wrong.out.push(at);
      if (Math.abs(it.w / it.h - logo.w / logo.h) > 1e-6) wrong.shape.push(at);
      if (Math.max(it.w / 40, it.h / 8) < 0.99) wrong.small.push(at + ' ' + it.w.toFixed(1) + ' × ' + it.h.toFixed(1));
      const word = s.items.find((x) => x.k === 'text' && x.s.trim() && wordBox(x) && cross(wordBox(x), r));
      if (word) wrong.words.push(at + ': ' + word.s);
      for (const x of s.items) if (x.k === 'path') for (const [j, p] of x.pts.entries()) { const q = x.pts[j + 1] || (x.closed && x.pts[0]); if (q && cross([Math.min(p[0], q[0]) - 0.02, Math.min(p[1], q[1]) - 0.02, Math.max(p[0], q[0]) + 0.02, Math.max(p[1], q[1]) + 0.02], r)) wrong.lines.push(at); }
      // the words are all there still, however they are wrapped now (four lines of 80 W leave no room for them all on the lowest strip)
      const said = (sheet) => sheet.items.filter((x) => x.k === 'text').map((x) => x.s).join('').replace(/\s/g, '').length;
      if (said(s) !== said(was[i]) && !(what === 'the widest letters' && paper === LOW)) wrong.lost.push(at);
      if (s.hash !== was[i].hash) wrong.hash.push(at);
    });
  }
  const none = (list, m) => ok(!list.length, m, list.length + ': ' + list.slice(0, 3).join(' | '));
  ok(n > 500, 'every sheet was looked at', String(n));
  none(wrong.one, 'one logo on every sheet'); none(wrong.out, 'inside the title block'); none(wrong.shape, 'in its own proportions');
  none(wrong.small, 'not a speck: a wide one 40 mm wide, another 8 mm high'); none(wrong.words, 'on no word'); none(wrong.lines, 'on no line');
  none(wrong.lost, 'no word is lost to it'); none(wrong.hash, 'an issued sheet does not show as changed');
  // sheets that were issued: the revision table beside the corner block, and the revisions in the strip
  const issues = KINDS[0][1]({ paper: 'A3' }).flatMap((s) => ['A', 'B'].map((rev, i) => ({ sheet: s.id, number: s.number, rev, date: '2026-12-0' + (i + 1), note: 'For approval', hash: s.hash })));
  for (const [kind, make] of KINDS) for (const block of ['corner', 'side']) {
    const words = OFFICES['an office'], said = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).sort();
    const [bare, now] = [words, [...words, LOGO(WIDE)]].map((of) => make({ paper: 'A3', block, issues, office: of }, { ...state, issues }));
    ok(now.every((s) => s.items.some(isPicture)) && bare.some((s) => said(s).includes('For approval')) === (kind === 'set'), kind + ', ' + block + ': issued sheets carry the logo');
    same(now.map(said), bare.map(said), kind + ', ' + block + ': with the same revisions and words');
  }
  for (const [kind, make] of KINDS) for (const block of ['corner', 'side']) {
    const o = { paper: 'A3', block, office: OFFICES['an office'] };
    same(make({ ...o, office: [...o.office, { key: 'logo', label: '', value: 'data:image/svg+xml;base64,PHN2Zy8+' }] }), make(o), kind + ', ' + block + ': something that is no logo changes nothing');
    ok(!make(o).some((s) => s.items.some(isPicture)), 'without a logo there is no picture on the sheets');
  }
});

// ---- the PDF
/** The objects of a PDF: number → { dict, data (of its stream), at (its place in the file) }. */
function objects(bytes) {
  const b = Buffer.from(bytes), s = b.toString('latin1'), out = new Map();
  for (const m of s.matchAll(/\n(\d+) 0 obj\n/g)) {
    const from = m.index + m[0].length, dict = s.slice(from, Math.min(...['\nstream\n', '\nendobj'].map((w) => s.indexOf(w, from)).filter((i) => i >= 0))), data = from + dict.length + 8;
    out.set(Number(m[1]), { dict, data: s.startsWith('\nstream\n', data - 8) ? b.subarray(data, data + Number(/\/Length (\d+)/.exec(dict)[1])) : null, at: m.index + 1 });
  }
  return out;
}
await part('the PDF', async () => {
  const w = 23, h = 11, px = noise(w * h * 4), logo = Lo.cleanLogo(url(png(w, h, 4, px)));
  const [, set] = KINDS[0], sheets = set({ paper: 'A3', office: [...OFFICES['an office'], LOGO(logo)] });
  const pdf = await toPdf(sheets, { title: 'x' }), all = objects(pdf.bytes), pages = [...all.values()].filter((o) => /\/Type \/Page\b/.test(o.dict)), images = [...all].filter(([, o]) => /\/Subtype \/Image/.test(o.dict));
  same([pdf.lost, pages.length, images.length], [0, sheets.length, 2], 'the picture and its transparency are in the file once, for all sheets');
  const [n, im] = images.find(([, o]) => o.dict.includes('/SMask')), mask = all.get(Number(/\/SMask (\d+) 0 R/.exec(im.dict)[1]));
  ok(pages.every((p) => p.dict.includes(`/XObject << /Im1 ${n} 0 R >>`)), 'every page shows that one', pages[0].dict);
  ok(im.dict.includes(`/Width ${w} /Height ${h}`) && im.dict.includes('/DeviceRGB') && mask.dict.includes('/DeviceGray'), 'its size and colors', im.dict);
  ok(zlib.inflateSync(im.data).equals(Buffer.from(px.filter((_, i) => i % 4 < 3))) && zlib.inflateSync(mask.data).equals(Buffer.from(px.filter((_, i) => i % 4 === 3))), 'pixel for pixel, whichever way the rows of the PNG are written');
  const it = sheets[0].items.find(isPicture), ops = zlib.inflateSync(all.get(Number(/\/Contents (\d+)/.exec(pages[0].dict)[1])).data).toString('latin1'), cm = /q ([-\d. ]+) cm \/Im1 Do Q/.exec(ops);
  ok(cm && cm[1].split(' ').map(Number).every((v, i) => Math.abs(v - [it.w, 0, 0, it.h, it.x, it.y][i]) < 1e-3), 'upright, at its place on the sheet', cm?.[0]);
  const s = Buffer.from(pdf.bytes).toString('latin1'), at = Number(/startxref\n(\d+)/.exec(s)[1]), table = [...s.slice(at).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
  ok(table.length === all.size && table.every((v, i) => all.get(i + 1).at === v), 'the table of contents of the file is right', table.length + ' of ' + all.size);

  for (const [what, count, colors] of [['gray', 1, [0, 0, 0]], ['gray and transparency', 2, [0, 0, 0]], ['colors', 3, [0, 1, 2]]]) {
    const q = noise(w * h * count, 5), p = await Lo.logoPicture(url(png(w, h, count, q)));
    ok(p && zlib.inflateSync(p.rgb).equals(Buffer.from(Array.from({ length: w * h * 3 }, (_, i) => q[Math.floor(i / 3) * count + colors[i % 3]]))) && !!p.alpha === (count === 2), 'a PNG of ' + what);
  }
  const photo = jpeg(300, 100), mixed = [{ w: 100, h: 50, items: [{ k: 'image', src: url(photo, 'jpeg'), x: 1, y: 2, w: 30, h: 10 }] }, { w: 100, h: 50, items: [] }];
  const file = await toPdf(mixed, { title: 'x' }), list = [...objects(file.bytes).values()], j = list.find((o) => /\/Subtype \/Image/.test(o.dict));
  ok(j?.dict.includes('/DCTDecode') && j.data.equals(photo), 'a JPEG goes in as it is, byte for byte');
  same(list.filter((o) => /\/Type \/Page\b/.test(o.dict)).map((o) => o.dict.includes('/XObject')), [true, false], 'only the pages that show it name it');

  const broken = png(w, h, 4, px); broken.fill(0, 45, 90);
  const bad = await toPdf([{ w: 100, h: 50, items: [{ k: 'image', src: url(broken), x: 1, y: 2, w: 30, h: 10 }, { k: 'text', s: 'words', x: 5, y: 5, h: 3 }] }], { title: 'x', compress: false }), text = Buffer.from(bad.bytes).toString('latin1');
  ok(bad.lost === 1 && text.includes('(words)') && !/XObject|Im1/.test(text), 'a damaged one is left out and counted; the sheet is made all the same');
  const plain = await toPdf(set({ paper: 'A3' }), { title: 'x', compress: false });
  ok(plain.lost === 0 && !/XObject/.test(Buffer.from(plain.bytes).toString('latin1')), 'without a logo there is nothing of it in the file');
});

await part('DXF and DWG', () => {
  for (const [kind, make] of KINDS) {
    const now = make({ paper: 'A3', office: [...OFFICES['an office'], LOGO(WIDE)] })[0], bare = { ...now, items: now.items.filter((i) => !isPicture(i)) };
    same(sheetDxf(now, { title: 'x' }), sheetDxf(bare, { title: 'x' }), kind + ': the DXF has everything but the picture');
    same(sheetModel(now, { title: 'x' }), sheetModel(bare, { title: 'x' }), kind + ': so has the DWG');
    ok(sheetDxf(now).text.includes('Example Steel Design'), kind + ': with the name of the office');
  }
});

// ---- which pictures are taken
await part('what this browser kept', () => {
  same([WIDE.w, WIDE.h, Lo.cleanLogo(url(jpeg(300, 100), 'jpeg')).w], [40, 8, 300], 'its size is read from the picture itself');
  const no = { nothing: null, 'a number': 5, 'an empty text': '', 'an SVG': 'data:image/svg+xml;base64,PHN2Zy8+', 'an address': 'https://example.com/logo.png', 'a PNG that is none': url(Buffer.from('not a picture at all, only words')), 'a JPEG under the name of a PNG': url(jpeg(30, 10)), 'words after it': WIDE.src + '" onerror="x',
    'too many pixels': url(png(1001, 1, 1, noise(1001))), 'too much of it': url(jpeg(300, 100, 3, 1, Lo.LOGO_CHARS), 'jpeg'), 'no size': url(png(0, 5, 1, [])) };
  for (const [what, raw] of Object.entries(no)) same(Lo.cleanLogo(raw), null, what + ' is no logo');
});

/** A browser's canvas as far as makeLogo needs it: it writes what it is told to have drawn. */
const drawn = [];
globalThis.document = { createElement: () => { const c = { width: 0, height: 0, getContext: () => ({ drawImage: (bmp, x, y, w, h) => { c.drawn = [w, h]; } }), toDataURL: (type) => { drawn.push([type, ...c.drawn]); return type === 'image/png' ? url(png(c.width, c.height, 1, noise(c.width * c.height).map((v) => (plain ? v & 1 : v)), { filter: () => 0 })) : url(jpeg(c.width, c.height), 'jpeg'); } }; return c; } };
let plain = true, opened = 0, size = null;
globalThis.createImageBitmap = async () => { opened++; if (!size) throw new Error('damaged'); return { width: size[0], height: size[1], close() {} }; };
const fileOf = (bytes, more = {}) => ({ size: bytes.length, arrayBuffer: async () => Uint8Array.from(bytes).buffer, ...more });
const make = async (bytes, bitmap, more) => { size = bitmap; drawn.length = 0; opened = 0; try { return await Lo.makeLogo(fileOf(bytes, more)); } catch (e) { return e.message; } };

await part('a picture that somebody chooses', async () => {
  same([await make(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), [10, 10]), await make(Buffer.alloc(0), [10, 10]), opened], ['kind', 'kind', 0], 'an SVG or an empty file is refused before it is opened');
  same([await make(png(4, 4, 1, noise(16)), [4, 4], { size: Lo.LOGO_BYTES + 1 }), opened], ['big', 0], 'so is a file that is too large');
  same([await make(jpeg(Lo.LOGO_PIXELS + 1, 10), [6001, 10]), opened], ['large', 0], 'and a huge picture');
  same(await make(jpeg(300, 100), null), 'read', 'a damaged one');
  const own = jpeg(300, 100);
  same([(await make(own, [300, 100])).src, drawn], [url(own, 'jpeg'), []], 'a JPEG that a PDF takes stays as it is');
  let logo = await make(jpeg(300, 100, 3, 6), [100, 300]);
  same([logo.w, logo.h, drawn], [100, 300, [['image/jpeg', 100, 300]]], 'a turned JPEG is drawn upright');
  logo = await make(jpeg(300, 100, 4), [300, 100]);
  same([logo.w, logo.h, drawn.length], [300, 100, 1], 'a CMYK JPEG is drawn in the colors of a screen');
  logo = await make(jpeg(4000, 1000), [4000, 1000]);
  same([logo.w, logo.h], [1000, 250], 'a large JPEG is made smaller');
  logo = await make(png(3000, 1500, 1, new Uint8Array(3000 * 1500), { filter: () => 0 }), [3000, 1500]);
  same([logo.w, logo.h, logo.src.length <= Lo.LOGO_CHARS], [1000, 500, true], 'so is a large PNG');
  plain = false; logo = await make(png(900, 900, 1, new Uint8Array(810000), { filter: () => 0 }), [900, 900]);
  same([logo.w, logo.h, drawn.map((d) => d[1])], [350, 350, [900, 700, 500, 350]], 'one with much detail is made smaller until the browser has room for it');
  ok(await Lo.logoPicture(logo.src), 'and a PDF can take it');
});

// ---- the page: the block of settings.inc on stand-ins, and the lines of the page that need a browser
await part('Settings', async () => {
  const doc = {}, node = () => ({ on: {}, hidden: false, textContent: '', addEventListener(type, fn) { (this.on[type] ||= []).push(fn); }, focus() { doc.active = this; }, removeAttribute(a) { delete this[a]; }, click() { return Promise.all((this.on.click || []).map((fn) => fn())); } });
  const inc = read('settings.inc'), block = inc.slice(inc.indexOf('data-office-logo>'), inc.indexOf("'set.office.name'")), names = [...block.matchAll(/data-logo-(\w+)/g)].map((m) => m[1]);
  same([...names].sort(), ['file', 'pick', 'remove', 'says', 'shown'], 'settings.inc has every piece of the block');
  const parts = Object.fromEntries(names.map((n) => [n, node()])), dlg = { ...node(), querySelector: () => ({ querySelector: (s) => parts[/^\[data-logo-(\w+)\]$/.exec(s)[1]] }) }, fire = (type) => dlg.on[type].forEach((fn) => fn());
  const store = new Map([['detailcraft.settings', '{"paper":"A1"}']]); let full = false;
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem(key, v) { if (full) throw new Error('quota'); store.set(key, v); }, removeItem: (key) => store.delete(key) };
  const printed = [], form = Ui.mountLogo({ dlg, print: (s) => printed.push(s) }), says = () => parts.says.textContent, seen = () => [parts.shown.hidden, parts.remove.hidden, parts.shown.src, Lo.keptLogo()?.src];
  const choose = (bytes, bitmap = [300, 100], more) => { size = bitmap; parts.file.files = [fileOf(bytes, more)]; return Promise.all(parts.file.on.change.map((fn) => fn())); };
  same(seen(), [true, true, undefined, undefined], 'to start there is none');
  const A = jpeg(300, 100), B = jpeg(200, 100), a = url(A, 'jpeg');
  await choose(A);
  same([seen(), parts.shown.alt, says() === printed.at(-1), says().length > 10], [[false, false, a, a], 'Your logo, 300 × 100 pixels', true, true], 'a logo is shown and kept');
  same([Lo.logoField().length, Lo.logoField()[0].value === a], [1, true], 'and goes to the drawings with the office\'s fields');
  await choose(Buffer.from('<svg/>')); ok(says().includes('not a PNG or JPEG'), 'an SVG: a message', says());
  await choose(A, null); ok(says().includes('could not be read'), 'a damaged one: a message', says());
  await choose(A, [1, 1], { size: 6e6 }); ok(says().includes('larger than 5 MB'), 'a large file: a message', says());
  await choose(jpeg(7000, 10)); ok(says().includes('more than 6000 pixels'), 'a huge picture: a message', says());
  await choose(A, [1, 1], { arrayBuffer: async () => { throw new Error('gone'); } }); ok(says().includes('could not be read'), 'a file that is gone: a message', says());
  full = true; await choose(B, [200, 100]); full = false;
  ok(says().includes('cannot keep the logo'), 'a browser that is full: a message', says());
  same([seen(), store.get('detailcraft.settings')], [[false, false, a, a], '{"paper":"A1"}'], 'and with all of these the logo and the settings are as they were');
  store.set(Lo.LOGO_KEY, url(B, 'jpeg')); form.refresh(); same(seen()[2], url(B, 'jpeg'), 'one that was chosen in another tab');
  store.set(Lo.LOGO_KEY, 'damaged'); form.refresh(); same(seen(), [true, true, undefined, undefined], 'a damaged entry is no logo');
  await choose(A); await parts.remove.click();
  same([seen(), store.has(Lo.LOGO_KEY), doc.active === parts.pick], [[true, true, undefined, undefined], false, true], 'Remove takes it away');
  await choose(A); fire('cc-settings-reset'); same([seen()[3], store.has(Lo.LOGO_KEY)], [undefined, false], 'so does a reset of the settings');
  const slow = choose(A); fire('cc-settings-reset'); await slow; same(store.has(Lo.LOGO_KEY), false, 'also while a file is still being read');
  same(I18n.missing(), [], 'every word is there');
  const hint = I18n.t('set.office.logo.hint'), help = read('help/settings.md');
  ok([hint, help].every((s) => s.includes(Lo.LOGO_BYTES / 2 ** 20 + ' MB') && s.includes(Lo.LOGO_PIXELS + ' pixels a side')), 'the limits in the words are those of the app');
  ok(Ui.mountLogo({ dlg: { querySelector: () => null } }).refresh() === undefined, 'a page without the block starts as before');
  const page = read('detailcraft.js');
  ok(['ST.logoForm?.refresh();', 'ST.logoForm = mountLogo({ dlg: settingsDlg,', 'e.key === LOGO_KEY) reloadSettings();', '.concat(logoField()) }; }'].every((l) => page.includes(l)), 'the page mounts it and hands it to the drawings with the other fields');
});
done();
