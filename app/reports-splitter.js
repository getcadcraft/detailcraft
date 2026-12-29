/* SPDX-License-Identifier: Apache-2.0 */
/**
 * reports-splitter.js: 0.15 FX.1115. The bottom panel (Problems, Bill of materials, Erection, ...) had a fixed height; a long table showed a few rows.
 * The handle on its top edge makes it taller or shorter: drag it, or focus it and press Up / Down (Shift = bigger steps), Home to go back to the
 * normal height. The height is kept on this computer. It sets --dc-rep-h on the page grid (detailcraft.css rows); a narrow window has its own layout.
 */
const KEY = 'detailcraft.reportsHeight';
const MIN = 64;   // px: the tab strip and a row
/** Pure: the height to keep for a requested one, `room` being the height of the drawing and the panel together (the drawing keeps 220 px). */
export const clampHeight = (px, room) => Math.round(Math.max(MIN, Math.min(Number(px) || 0, room - 220)));

export function mountReportsSplitter(root, { label }) {
  const page = root.closest('.dc') || root.parentElement, bar = root.querySelector('[data-reports-split]');
  if (!bar || !page) return;
  bar.setAttribute('aria-label', label);
  bar.setAttribute('aria-valuemin', String(MIN));
  const say = () => bar.setAttribute('aria-valuenow', String(Math.max(MIN, Math.round(root.getBoundingClientRect().height))));   // AX.1: a focusable separator must carry its value
  const set = (px, keep = true) => {
    const stage = page.querySelector('.dc-stage'), h = clampHeight(px, (stage ? stage.getBoundingClientRect().height : page.clientHeight) + root.getBoundingClientRect().height);
    page.style.setProperty('--dc-rep-h', h + 'px');
    bar.setAttribute('aria-valuenow', String(h));
    if (keep) { try { localStorage.setItem(KEY, String(h)); } catch { /* none */ } }
    return h;
  };
  const reset = () => { page.style.removeProperty('--dc-rep-h'); say(); try { localStorage.removeItem(KEY); } catch { /* none */ } };
  try { const v = Number(localStorage.getItem(KEY)); if (v > 0) set(v, false); } catch { /* none */ }
  if (!bar.hasAttribute('aria-valuenow')) say();
  const now = () => root.getBoundingClientRect().height;
  let drag = null;
  bar.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { y: e.clientY, h: now() }; bar.setPointerCapture(e.pointerId); e.preventDefault(); });
  bar.addEventListener('pointermove', (e) => { if (drag) set(drag.h + (drag.y - e.clientY), false); });
  const end = (e) => { if (!drag) return; drag = null; try { bar.releasePointerCapture(e.pointerId); } catch { /* none */ } set(now()); };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', reset);
  bar.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 160 : 40;
    if (e.key === 'ArrowUp') { set(now() + step); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { set(now() - step); e.preventDefault(); }
    else if (e.key === 'Home') { reset(); e.preventDefault(); }
  });
}
