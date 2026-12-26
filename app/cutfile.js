/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cutfile.js — DXF cutting files of plates (FX.852): the true outline at full size, one file per part mark. No DOM.
 *
 *   plateDxf(part) → DXF R12 text, millimeters, origin at the lower left corner of the plate's box (the same coordinates as
 *       its NC file). Layer OUTLINE: the outer contour as one closed POLYLINE (arcs as vertex bulges); layer CUTOUTS: inner
 *       contours the same way; layer HOLES: one CIRCLE per round hole; layer PREP (only when the plate has an edge preparation or a cone
 *       hole, FX.1153/1154): TEXT notes with the values, nothing to cut. Nothing else is in the file (no border), so a
 *       cutting program takes every entity as a cut.
 *   cutFiles(built, marks) → [{ name: '<mark> t<thickness> <material> x<count>.dxf', data }] for every plate mark but grating, which is bought.
 */
import { outlineOf } from './plate.js';
import { dxfNotes } from './prep.js';   // FX.1153/FX.1154: edge preparation and cone notes

const num = (v) => { const n = Math.round(v * 1e6) / 1e6 + 0; return Number.isInteger(n) ? n.toFixed(1) : String(n); };

export function plateDxf(part, mark = '') {
  const o = outlineOf(part), half = part.profile.b / 2;
  const out = [];
  const g = (code, v) => out.push(String(code).padStart(3, ' '), String(v));
  const notes = dxfNotes(part, mark);   // only when the plate has a preparation or a cone hole: the file stays as it was otherwise
  const layers = notes.length ? ['OUTLINE', 'CUTOUTS', 'HOLES', 'PREP'] : ['OUTLINE', 'CUTOUTS', 'HOLES'];
  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$INSUNITS'); g(70, 4);
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1);
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, '0.0');   // i18n-ignore (the DXF's own name)
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, layers.length);
  layers.forEach((name, i) => { g(0, 'LAYER'); g(2, name); g(70, 0); g(62, [7, 3, 1, 5][i]); g(6, 'CONTINUOUS'); });
  g(0, 'ENDTAB');
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  const poly = (layer, loop) => {
    g(0, 'POLYLINE'); g(8, layer); g(66, 1); g(10, '0.0'); g(20, '0.0'); g(30, '0.0'); g(70, 1);
    for (const p of loop) { g(0, 'VERTEX'); g(8, layer); g(10, num(p[0])); g(20, num(p[1] + half)); g(30, '0.0'); if (p[2]) g(42, String(p[2])); }
    g(0, 'SEQEND'); g(8, layer);
  };
  poly('OUTLINE', o.pts);
  for (const l of o.inner || []) poly('CUTOUTS', l);
  for (const h of part.holes) { g(0, 'CIRCLE'); g(8, 'HOLES'); g(10, num(h.x)); g(20, num(h.y + half)); g(30, '0.0'); g(40, num(h.d / 2)); }
  // FX.1153: layer PREP holds TEXT notes only (nothing to cut): a cutting program skips the layer
  for (const n of notes) { g(0, 'TEXT'); g(8, 'PREP'); g(10, num(n.x)); g(20, num(n.y)); g(30, '0.0'); g(40, '3.0'); g(1, n.text.replace(/[^\x20-\x7e]/g, '?')); }
  g(0, 'ENDSEC');
  g(0, 'EOF');
  return out.join('\r\n') + '\r\n';
}

const safe = (s) => String(s).replace(/[^\w.+-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);

export function cutFiles(built, marks) {
  const files = [];
  for (const row of marks.parts) {
    const part = built.byId.get(row.ids[0]);
    if (!part || part.profile.kind !== 'PL' || part.type !== 'plate' || part.bought) continue;
    const name = [safe(row.mark), 't' + safe(part.profile.t), safe(part.material), 'x' + row.count].filter(Boolean).join(' ') + '.dxf';
    files.push({ name, data: plateDxf(part, row.mark) });
  }
  return files;
}
