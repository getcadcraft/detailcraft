/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pdf.js — a vector PDF 1.4 (one or more pages) written by hand, adapted from the CadCraft drafting app's
 * plot.js (assemble + WinAnsi text). No DOM, no library.
 *
 *   toPdf(list | [list, …], { title }) → { bytes: Uint8Array, missing, lost }   one page per list; lost = pictures that could not be read
 * list = { w, h (mm), items: [
 *   { k: 'path', pts: [[x,y]…], closed, w (pen mm), dash: [on, off] | null, fill: bool },
 *   { k: 'circle', c: [x,y], r, w, dash },
 *   { k: 'text', x, y, s, h (font size mm), align: left|center|right, rot (rad), bold },
 *   { k: 'image', src (a data URL, logo.js), x, y, w, h: its lower left corner and its size } ] }  y up, mm.
 * A picture is in the file once, however many pages show it (picture-pdf.js).
 * Text is Helvetica (WinAnsiEncoding) while every text fits Windows-1252. When a text needs more (Cyrillic, Greek, Polish, Czech, Turkish ...)
 * the PDF embeds Liberation Sans (Regular and Bold, SIL OFL 1.1; report/pdf-font.js) as a subset Type 0 / CIDFontType2 font with a ToUnicode
 * map, so the text stays selectable and searchable; a character the font lacks still prints "?" and is counted in `missing`. If the font
 * cannot be loaded (Node without bytes, offline) the PDF falls back to Helvetica as before.
 * The content stream is FlateDecode-compressed when CompressionStream exists (browsers, Node 18+).
 */
import { CP1252, SUBST, advance } from './font.js';
import { t } from './i18n.js';
import { readTtf, FontUse, fontObjects } from './report/pdf-font.js';
import { imageObjects, drawOps } from './picture-pdf.js';
import { logoPicture } from './logo.js';

const K = 72 / 25.4;

// ---------------------------------------------------------------------------
// The embedded font (FX.1151)
let srcRegular = null, srcBold = null, cacheRegular = null, cacheBold = null;
/** Where the font bytes come from: bytes (Uint8Array), an async function returning bytes, or null for the default vendor folders. Node tests pass bytes. */
export function setPdfFont(regular, bold = null) { srcRegular = regular; srcBold = bold; cacheRegular = null; cacheBold = null; }
async function fetchBytes(src, urls) {
  let bytes = null;
  if (src instanceof Uint8Array || src instanceof ArrayBuffer) bytes = src;
  else if (typeof src === 'function') bytes = await src();
  else for (const u of urls) {
    if (!/^https?:|^blob:/.test(u) || typeof fetch !== 'function') continue;
    try { const r = await fetch(u); if (r.ok) { bytes = new Uint8Array(await r.arrayBuffer()); break; } } catch { /* the next place */ }
  }
  if (!bytes) throw new Error('font not loaded');   // i18n-ignore (developers)
  return bytes;
}
function loadFont(bold) {
  if (bold ? !cacheBold : !cacheRegular) {
    const p = bold
      ? fetchBytes(srcBold, [new URL('../../../vendor/liberation-fonts/current/LiberationSans-Bold.ttf', import.meta.url).href]).then((b) => readTtf(b, { name: 'LiberationSans-Bold', family: 'Liberation Sans' }))   // i18n-ignore (a font's name)
      : fetchBytes(srcRegular, [new URL('../../../vendor/liberation-sans/current/LiberationSans-Regular.ttf', import.meta.url).href]).then((b) => readTtf(b));
    if (bold) cacheBold = p; else cacheRegular = p;
  }
  const p = bold ? cacheBold : cacheRegular;
  return p.catch((err) => { if (bold) cacheBold = null; else cacheRegular = null; throw err; });
}

export function num(v) {
  if (!Number.isFinite(v)) return '0';
  const s = (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4);
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

/** A string as an escaped PDF literal in WinAnsiEncoding + how many characters had no glyph. */
export function winAnsi(s) {
  let str = '', missing = 0;
  for (let ch of String(s)) {
    ch = SUBST[ch] || ch;
    let code = ch.codePointAt(0);
    if (CP1252[ch] !== undefined) code = CP1252[ch];
    else if (code > 0xff || (code >= 0x7f && code < 0xa0) || code < 0x20) { code = 0x3f; missing++; }
    if (code === 0x28 || code === 0x29 || code === 0x5c) str += '\\' + String.fromCharCode(code);
    else if (code >= 0x20 && code < 0x7f) str += String.fromCharCode(code);
    else str += '\\' + code.toString(8).padStart(3, '0');
  }
  return { str, missing };
}

/** Text width in mm at size h (Helvetica; bold is drawn ~5% wider). */
export function textWidth(s, h, bold = false) { return advance(String(s)) / 1000 * h * (bold ? 1.05 : 1); }

export function contentStream(list, fonts = null, pictures = null) {
  const out = [];
  let missing = 0;
  out.push(num(K) + ' 0 0 ' + num(K) + ' 0 0 cm', '1 J 1 j 0 0 0 RG 0 0 0 rg');
  let lw = null, dash = '';
  const pen = (w, d) => {
    if (w !== lw) { out.push(num(w) + ' w'); lw = w; }
    const ds = d ? '[' + d.map(num).join(' ') + '] 0 d' : '[] 0 d';
    if (ds !== dash) { out.push(ds); dash = ds; }
  };
  for (const it of list.items) {
    if (it.k === 'path') {
      if (it.pts.length < 2) continue;
      pen(it.w ?? 0.25, it.dash);
      out.push(num(it.pts[0][0]) + ' ' + num(it.pts[0][1]) + ' m');
      for (const p of it.pts.slice(1)) out.push(num(p[0]) + ' ' + num(p[1]) + ' l');
      out.push(it.fill ? 'h f' : it.closed ? 'h S' : 'S');
    } else if (it.k === 'circle') {
      pen(it.w ?? 0.25, it.dash);
      const [cx, cy] = it.c, r = it.r, k = 0.5522847498 * r;
      out.push(num(cx + r) + ' ' + num(cy) + ' m',
        [cx + r, cy + k, cx + k, cy + r, cx, cy + r].map(num).join(' ') + ' c',
        [cx - k, cy + r, cx - r, cy + k, cx - r, cy].map(num).join(' ') + ' c',
        [cx - r, cy - k, cx - k, cy - r, cx, cy - r].map(num).join(' ') + ' c',
        [cx + k, cy - r, cx + r, cy - k, cx + r, cy].map(num).join(' ') + ' c', it.fill ? 'h f' : 'h S');
    } else if (it.k === 'text') {
      const use = fonts ? (it.bold ? fonts.bold : fonts.regular) : null;
      const enc = use ? use.encode(it.s) : winAnsi(it.s);
      missing += enc.missing;
      const h = it.h, wdt = use ? enc.width / 1000 * h : textWidth(it.s, h, it.bold);
      const dx = it.align === 'center' ? -wdt / 2 : it.align === 'right' ? -wdt : 0;
      const c = Math.cos(it.rot || 0), s = Math.sin(it.rot || 0);
      const x = it.x + dx * c, y = it.y + dx * s;
      out.push('BT /' + (use ? (it.bold ? 'F4' : 'F3') : it.bold ? 'F2' : 'F1') + ' 1 Tf ' + [h * c, h * s, -h * s, h * c, x, y].map(num).join(' ') + ' Tm ' + (use ? '<' + enc.hex + '>' : '(' + enc.str + ')') + ' Tj ET');   // i18n-ignore (PDF operators)
    } else if (it.k === 'image') {
      const im = pictures?.get(it.src);
      if (im) out.push(drawOps({ im: im.key, cm: [it.w, 0, 0, it.h, it.x, it.y] }));
    }
  }
  return { text: out.join('\n') + '\n', missing };
}

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch { return null; }
}

/** Does any text of these lists (or the title) need more than Windows-1252? */
function needsFont(lists, title) {
  if (winAnsi(title).missing) return true;
  for (const l of lists) for (const it of l.items) if (it.k === 'text' && winAnsi(it.s).missing) return true;
  return false;
}

export async function toPdf(lists, { title = t('pdf.title'), compress = true } = {}) {
  const pages = [], all = Array.isArray(lists) ? lists : [lists];
  let missing = 0, fonts = null;
  if (needsFont(all, title)) {
    try {
      const regular = new FontUse(await loadFont(false));
      let bold = regular;
      if (all.some((l) => l.items.some((it) => it.k === 'text' && it.bold))) { try { bold = new FontUse(await loadFont(true)); } catch { /* bold prints in the regular face */ } }
      fonts = { regular, bold };
    } catch { fonts = null; }   // no font: Helvetica, "?" counted, as before
  }
  const pictures = new Map();
  let lost = 0;
  for (const l of all) for (const { k, src } of l.items) {
    if (k !== 'image' || pictures.has(src)) continue;
    const picture = await logoPicture(src);
    pictures.set(src, picture && { key: 'Im' + (pictures.size + 1), picture });
    if (!picture) lost++;
  }
  for (const list of all) {
    const cs = contentStream(list, fonts, pictures);
    missing += cs.missing;
    const raw = new TextEncoder().encode(cs.text);
    const packed = compress ? await deflate(raw) : null;
    pages.push({ w: list.w, h: list.h, content: packed || raw, flate: !!packed, images: [...new Set(list.items.filter((it) => it.k === 'image').map((it) => pictures.get(it.src)))].filter(Boolean) });
  }
  let embed = [], first = 6 + 2 * pages.length;
  if (fonts) {
    const add = async (key, use) => { if (!use.order.length) return; const o = await fontObjects(use, first, compress ? deflate : null); first += o.objects.length; embed.push({ key, n: o.objects[0].n, objects: o.objects }); };
    await add('F3', fonts.regular);
    if (fonts.bold !== fonts.regular) await add('F4', fonts.bold);
    else if (embed.length) embed.push({ key: 'F4', n: embed[0].n, objects: [] });   // bold prints in the regular face
  }
  const images = [...pictures.values()].filter(Boolean);
  for (const im of images) { im.n = first; im.objs = imageObjects(im.picture, first).objs; first += im.objs.length; }
  return { bytes: assemble(pages, title, embed, images), missing, embedded: embed.length > 0, lost };
}

/** A PDF text string: a plain literal when it fits Windows-1252, else UTF-16BE with a byte order mark. */
function pdfText(s) {
  const w = winAnsi(s);
  if (!w.missing) return '(' + w.str + ')';
  let h = 'FEFF';
  for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0');
  return '<' + h.toUpperCase() + '>';
}

/** Objects: 1 catalog, 2 pages, 3 Helvetica, 4 Helvetica-Bold, 5 info, then a page + its content per page, the embedded fonts, the pictures. */
function assemble(pages, title, embed = [], images = []) {
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let size = 0;
  const push = (b) => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); size += u.length; };
  const obj = (n, body) => { offsets[n] = size; push(n + ' 0 obj\n'); for (const b of [].concat(body)) push(b); push('\nendobj\n'); };
  const pt = (mm) => num(mm * K);
  const now = new Date(), pad = (x) => String(x).padStart(2, '0');
  const date = 'D:' + now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + 'Z';
  const pageObj = (i) => 6 + 2 * i;
  push('%PDF-1.4\n');
  push(Uint8Array.from([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + pages.map((_, i) => pageObj(i) + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>');
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  obj(5, '<< /Title ' + pdfText(title) + ' /Producer (DetailCraft) /Creator (DetailCraft) /CreationDate (' + date + ') >>');
  pages.forEach((pg, i) => {
    const n = pageObj(i);
    obj(n, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pt(pg.w) + ' ' + pt(pg.h) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R' + embed.map((e) => ' /' + e.key + ' ' + e.n + ' 0 R').join('') + ' >>' + (pg.images.length ? ' /XObject <<' + pg.images.map((im) => ' /' + im.key + ' ' + im.n + ' 0 R').join('') + ' >>' : '') + ' >> /Contents ' + (n + 1) + ' 0 R >>');
    obj(n + 1, ['<< /Length ' + pg.content.length + (pg.flate ? ' /Filter /FlateDecode' : '') + ' >>\nstream\n', pg.content, '\nendstream']);
  });
  for (const e of embed) for (const o of e.objects) obj(o.n, o.parts);
  for (const im of images) im.objs.forEach((o, i) => obj(im.n + i, ['<< ' + o.dict + ' /Length ' + o.data.length + ' >>\nstream\n', o.data, '\nendstream']));
  const count = offsets.length;
  const xref = size;
  push('xref\n0 ' + count + '\n0000000000 65535 f \n' + offsets.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  push('trailer\n<< /Size ' + count + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
