/* SPDX-License-Identifier: Apache-2.0 */
/**
 * elevdepth.js — how deep an elevation looks (0.12 DC.132). No DOM.
 *
 * An elevation looks at one grid line and shows what lies within a depth of it on each side. The depth is a setting of each
 * elevation (`grid.depth`, mm) with a project default (`state.elevDepth`, mm); a file made before it has neither and every
 * elevation keeps 1000 mm (1 m). The elevation drawings (drawings.js) and the elevation view in 3D (view3d.js, which winsel.js
 * reads the cut from) both ask here, so they always agree.
 *
 *   ELEV_DEPTH_DEFAULT 1000 · ELEV_DEPTH_MIN 50 · ELEV_DEPTH_MAX 100000      mm each side
 *   cleanElevDepth(v) → mm, or null when v is not a number in range (a blank or non-number)
 *   elevDepthOf(state, grid) → mm: the grid's own, else the project's, else 1000
 */
export const ELEV_DEPTH_DEFAULT = 1000;
export const ELEV_DEPTH_MIN = 50;
export const ELEV_DEPTH_MAX = 100000;

export function cleanElevDepth(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= ELEV_DEPTH_MIN && n <= ELEV_DEPTH_MAX ? n : null;
}

export function elevDepthOf(state, grid) {
  return cleanElevDepth(grid && grid.depth) ?? cleanElevDepth(state && state.elevDepth) ?? ELEV_DEPTH_DEFAULT;
}
