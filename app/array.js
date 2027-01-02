/* SPDX-License-Identifier: Apache-2.0 */
/**
 * array.js — copies of a selection at equal steps, in one undo step. No DOM.
 *
 *   arrayXfs(n, step)        the n transforms of the copies: step { d: [dx, dy, dz] } (in a line, copy k moved k·d) or
 *                            { center: [cx, cy], deg } (turning in plan, copy k turned k·deg about the vertical through center)
 *   arrayInto(tx, clip, xfs) inside model.change: the clip pasted once per transform and sent through it (connections come
 *                            with their members, as with Copy and paste); returns { refs, members, footings, stairs, rc, hand, copies }
 *
 * The original stays where it is; it is not one of the n.
 */
import { moveXf, rotateXf, transformRefs } from './transform.js';
import { pasteInto } from './clipboard.js';

export const ARRAY_MAX = 100;        // copies in one array
export const ARRAY_MAX_PARTS = 5000; // copies × things in the selection

export function arrayXfs(n, step) {
  const k = Number(n);
  if (!Number.isInteger(k) || k < 1 || k > ARRAY_MAX) throw new Error('bad-count');
  const out = [];
  if (step && step.d) {
    const d = step.d.map(Number);
    if (d.length !== 3 || d.some((x) => !Number.isFinite(x)) || Math.hypot(...d) < 1) throw new Error('bad-step');
    for (let i = 1; i <= k; i++) out.push(moveXf(d[0] * i, d[1] * i, d[2] * i));
  } else if (step && step.center) {
    const deg = Number(step.deg);
    if (!Number.isFinite(deg) || Math.abs(deg) < 0.01 || Math.abs(deg * k) >= 360 - 1e-6) throw new Error('bad-angle');
    for (let i = 1; i <= k; i++) out.push(rotateXf(step.center, deg * i));
  } else throw new Error('bad-step');
  return out;
}

export function arrayInto(tx, clip, xfs) {
  const refs = [];
  let members = 0, footings = 0, stairs = 0, rc = 0, hand = 0;
  for (const xf of xfs) {
    const p = pasteInto(tx, clip, [0, 0, 0]);
    const x = transformRefs(tx, tx.s, p.refs, xf);
    refs.push(...p.refs);
    members += x.members; footings += x.footings; stairs += x.stairs || 0; rc += x.rc; hand += x.hand;
  }
  return { refs, members, footings, stairs, rc, hand, copies: xfs.length };
}
