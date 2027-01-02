/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-look.js — how steel and concrete are drawn: filled, X-ray (see-through) or wireframe (edges only). DOM-free.
 *   LOOKS, cleanLook(v)
 *   applyLook(mats, { steel, concrete })   sets the view's shared materials (view3d.js mats); 'fill' gives back what they were made with
 * The faces change, never the geometry, so it costs one frame. In wireframe a breath of them is left:
 * a tube has round corners and so hardly an edge line, and would be gone. Edge lines, the color of what is
 * selected, bars, grids and other trades' models stay. Bolts have no edge lines: they go faint, not away.
 */
export const LOOKS = ['fill', 'xray', 'wire'];
export const cleanLook = (v) => (LOOKS.includes(v) ? v : 'fill');

const GLASS = { transparent: true, depthWrite: false, forceSinglePass: true }, NONE = { visible: false };
const STEEL = { xray: { ...GLASS, opacity: 0.24 }, wire: { ...GLASS, opacity: 0.07 } }, SMALL = { xray: { ...GLASS, opacity: 0.35 }, wire: { ...GLASS, opacity: 0.35 } };
const HOLE = { xray: NONE, wire: NONE }, CONCRETE = { xray: { ...GLASS, opacity: 0.08 }, wire: { ...GLASS, opacity: 0.03 } };
const rule = (k) => (k === 'concrete' ? CONCRETE : k === 'hole' ? HOLE : k === 'bolt' ? SMALL : ['column', 'beam', 'brace', 'plate'].includes(k) ? STEEL : null);

export function applyLook(mats, { steel = 'fill', concrete = 'fill' } = {}) {
  for (const [k, m] of Object.entries(mats)) {
    const r = rule(k); if (!r) continue;
    const made = m.userData.made ||= { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, visible: m.visible, forceSinglePass: m.forceSinglePass };
    const to = { ...made, ...r[k === 'concrete' ? concrete : steel] }; if (Object.keys(to).every((q) => m[q] === to[q])) continue;
    Object.assign(m, to, { needsUpdate: true });
  }
}
