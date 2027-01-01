/* SPDX-License-Identifier: Apache-2.0 */
/**
 * logo.js — the office's logo for the title blocks (Settings › DetailCraft › Your office). It is one picture, a PNG or a JPEG as a data URL,
 * kept in this browser beside the settings, not in them: a browser without room for it loses no setting. It is not in the model, and
 * nothing here sends it anywhere.
 *
 *   cleanLogo(anything) → { src, w, h } | null           a data URL read as untrusted: its own size in pixels, from its header
 *   keptLogo() → that of this browser, or null · keepLogo(src) → false when the browser refuses; '' takes the logo away
 *   logoField() → [the kept logo as a field] or []: with the office's other fields (office.js) it goes to the drawings
 *   makeLogo(file) → { src, w, h }                       from a file somebody chose. Throws an Error whose message is 'big' (the file), 'kind'
 *     (no PNG or JPEG), 'large' (the picture), 'read' (damaged, or this browser cannot read it) or 'heavy' (too much in it to keep)
 *   logoPicture(src) → the picture for a PDF (picture-pdf.js imageObjects), or null when it cannot be read
 *   fitLogo(logo, w, h) → [w, h] of the logo inside that room, in its own proportions
 *   logoItem(logo, x, y, w, h) → it on a sheet (pdf.js item 'image'), with its corners as a path has them (pts), for all that asks where things stand
 *
 * A JPEG that a PDF takes as it is, and that is small enough, stays as it is. Everything else is drawn again once, when it is chosen (a
 * browser's canvas): turned JPEGs come upright, CMYK and other color spaces come as the RGB of a screen, a PNG keeps its transparency.
 */
import { jpegInfo, directJpeg } from './picture-pdf.js';

export const LOGO_KEY = 'detailcraft.logo';
export const LOGO_BYTES = 5 * 2 ** 20, LOGO_PIXELS = 6000;   // the largest file, and the longest side of a picture, that is read
export const LOGO_CHARS = 200000;                            // what is kept: a browser has about 5 million for all apps
const SIDES = [1000, 700, 500, 350, 250];                    // its longest side in pixels: the first with which it is small enough
const DATA_URL = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const u32 = (b, o) => new DataView(b.buffer, b.byteOffset).getUint32(o);

/** What a picture's first bytes say: { type, w, h }, or null when it is no PNG and no JPEG. */
function headOf(b) {
  const png = PNG.every((v, i) => b[i] === v) && b.length > 24, jpeg = png ? null : jpegInfo(b);
  const [w, h] = png ? [u32(b, 16), u32(b, 20)] : jpeg ? [jpeg.w, jpeg.h] : [0, 0];
  return w > 0 && h > 0 ? { type: png ? 'image/png' : 'image/jpeg', w, h } : null;
}
function bytesOf(src) {
  const m = DATA_URL.exec(src);
  try { return m && Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); } catch { return null; }
}

let last = { raw: null, logo: null };   // read once: every sheet asks for it
export function cleanLogo(raw) {
  if (typeof raw !== 'string' || raw.length > LOGO_CHARS) return null;
  if (raw !== last.raw) {
    const b = bytesOf(raw), head = b && headOf(b);
    last = { raw, logo: head && raw.startsWith('data:' + head.type) && Math.max(head.w, head.h) <= SIDES[0] ? { src: raw, w: head.w, h: head.h } : null };
  }
  return last.logo;
}

export function keptLogo() {
  try { return cleanLogo(localStorage.getItem(LOGO_KEY)); } catch { return null; }   // storage blocked
}
export const logoField = () => (keptLogo() ? [{ key: 'logo', label: '', value: keptLogo().src }] : []);
export function keepLogo(src) {
  try { if (src) localStorage.setItem(LOGO_KEY, src); else localStorage.removeItem(LOGO_KEY); return true; } catch { return false; }
}

export function fitLogo({ w, h }, roomW, roomH) {
  const k = Math.max(0, Math.min(roomW / w, roomH / h));
  return [w * k, h * k];
}
export const logoItem = ({ src }, x, y, w, h) => ({ k: 'image', src, x, y, w, h, closed: true, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });

export async function makeLogo(file) {
  if (file.size > LOGO_BYTES) throw new Error('big');
  const bytes = new Uint8Array(await file.arrayBuffer()), head = headOf(bytes);
  if (!head) throw new Error('kind');
  if (Math.max(head.w, head.h) > LOGO_PIXELS) throw new Error('large');
  let bmp = null;
  try { bmp = await createImageBitmap(new Blob([bytes], { type: head.type })); } catch { throw new Error('read'); }
  try {
    if (head.type === 'image/jpeg' && directJpeg(bytes)) {
      const logo = cleanLogo('data:image/jpeg;base64,' + btoa(Array.from(bytes, (v) => String.fromCharCode(v)).join('')));
      if (logo) return logo;
    }
    const long = Math.max(bmp.width, bmp.height);
    for (const side of SIDES.filter((s, i) => !i || s < long)) {
      const k = Math.min(1, side / long), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
      canvas.width = Math.max(1, Math.round(bmp.width * k)); canvas.height = Math.max(1, Math.round(bmp.height * k));
      g.imageSmoothingQuality = 'high';
      g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const logo = cleanLogo(canvas.toDataURL(head.type, 0.92));
      if (!logo) continue;
      if (!await logoPicture(logo.src)) throw new Error('read');
      return logo;
    }
  } finally { bmp.close?.(); }
  throw new Error('heavy');
}

// ---- for the PDF: a JPEG goes in as it is, a PNG as its colors and its transparency
const through = async (parts, stream) => new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(stream)).arrayBuffer());

/** Which of three neighbors is nearest to left + up - corner (the PNG standard's Paeth predictor). */
function nearest(left, up, corner) {
  const a = Math.abs(up - corner), b = Math.abs(left - corner), c = Math.abs(left + up - 2 * corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

/** The pixels of a PNG with 8 bits a channel and no interlacing, which is what a canvas writes: { w, h, rgb, alpha }; null for another. */
async function pngPixels(b) {
  const { w, h } = headOf(b), n = { 0: 1, 2: 3, 4: 2, 6: 4 }[b[25]], row = w * n, data = [];
  if (b[24] !== 8 || !n || b[28]) return null;
  for (let o = 8; o + 12 <= b.length; o += 12 + u32(b, o)) if (String.fromCharCode(...b.subarray(o + 4, o + 8)) === 'IDAT') data.push(b.subarray(o + 8, o + 8 + u32(b, o)));
  const px = await through(data, new DecompressionStream('deflate')), out = new Uint8Array(row * h);
  if (px.length < (row + 1) * h) return null;
  for (let y = 0; y < h; y++) {   // each row says how it was written: as it is, or as the difference from its neighbors
    const how = px[y * (row + 1)], at = y * row;
    if (how > 4) return null;
    for (let i = 0; i < row; i++) {
      const left = i >= n ? out[at + i - n] : 0, up = y ? out[at + i - row] : 0;
      out[at + i] = px[at + y + 1 + i] + (how === 1 ? left : how === 2 ? up : how === 3 ? (left + up) >> 1 : how === 4 ? nearest(left, up, y && i >= n ? out[at + i - row - n] : 0) : 0);
    }
  }
  const rgb = new Uint8Array(w * h * 3), alpha = new Uint8Array(w * h).fill(255), color = n > 2 ? 3 : 1;
  for (let i = 0; i < w * h; i++) {
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = out[i * n + (color === 3 ? k : 0)];
    if (n > color) alpha[i] = out[i * n + color];
  }
  return { w, h, rgb, alpha };
}

const pictures = new Map();   // the last logo's, made once
export function logoPicture(src) {
  if (!pictures.has(src)) { pictures.clear(); pictures.set(src, pictureOf(src).catch(() => null)); }
  return pictures.get(src);
}
async function pictureOf(src) {
  const b = cleanLogo(src) && bytesOf(src);
  if (!b) return null;
  const jpeg = directJpeg(b);
  if (jpeg) return { kind: 'jpeg', bytes: b, w: jpeg.w, h: jpeg.h, comps: jpeg.comps };
  const px = await pngPixels(b), pack = (bytes) => through([bytes], new CompressionStream('deflate'));
  return px && { kind: 'flate', w: px.w, h: px.h, rgb: await pack(px.rgb), alpha: px.alpha.some((v) => v < 255) ? await pack(px.alpha) : null };
}
