/* SPDX-License-Identifier: Apache-2.0 */
/**
 * viewports-detailcraft.js — the Multi-view interface style's four views of the model (0.12 FX.306, 2026-11-29; modelled on ModelCraft's
 * viewports-mc.js). The style (assets/workspaces/rhino.ccworkspace.json, block "viewports") calls the adapter's viewports.set('four') on
 * entering and set('single') on leaving (workspace-detailcraft.js).
 *
 * Four panes in a 2 x 2 grid: Top and Perspective over Front and Right. ONE is active and is the app's real view: the 3D canvas (.dc-canvas) is
 * moved into its quadrant, so picking, nodes, placing, the view cube and every key work as in a single view. The other three are plain 2D
 * canvases filled by View3D's own renderer: the scene is drawn into an off-screen render target through a camera of that pane (Top, Front and
 * Right are parallel views fitted to the model's box, Perspective = the camera the view had), read back and put on the pane's canvas. They
 * redraw when the view renders (View3D.onRender, chained), at most five times a second. A click or Enter on a pane makes it the active one:
 * the view's camera becomes that pane's (the parallel ones pan and zoom, they do not turn; the Perspective one orbits).
 *
 * The 3D view only: while the Plan or an Elevation is the view (View3D.mode), the area stays ONE view and splits again when 3D comes back (the
 * wish is kept; setMode is wrapped so the camera is given back first). set('single') gives back the camera the view had before and removes
 * every node, style and hook. While split, View3D.fitOrtho reads the canvas's own box (it normally reads its parent's).
 *
 * The panes themselves are the shared viewports-four.js (source lib/viewports/); this file is what is DetailCraft's own.
 *
 *   createViewports({ stage, getView, getCanvas, t })  -> { set, activate, get layout/views/active, names }
 *   window.detailcraftViewports = { layout: 'four'|'single', views: 4|1, active, activate(i) }   (tests)
 */
import * as THREE from 'three';
import { PANES, createPanes } from './viewports-four.js';

export { PANES };
const MM = 0.001;

export function createViewports({ stage, getView, getCanvas, t }) {
  // ---- the camera, as data: the view has a perspective camera (3D) and a parallel one (plan, elevation; here also Top, Front, Right) ----
  const snap = (v) => {
    const c = v.camera, o = c === v.ortho;
    return { kind: o ? 'ortho' : 'persp', pos: c.position.toArray(), up: c.up.toArray(), target: v.controls.target.toArray(), zoom: o ? c.zoom : 1, span: o && v.orthoSpan ? [...v.orthoSpan] : null, near: c.near, far: c.far, fov: v.persp.fov };
  };
  function apply(v, s) {
    const c = s.kind === 'ortho' ? v.ortho : v.persp;
    c.up.fromArray(s.up); c.position.fromArray(s.pos);
    if (s.kind === 'ortho') { v.orthoSpan = s.span; c.zoom = s.zoom; } else { c.near = s.near; c.far = s.far; c.updateProjectionMatrix(); }
    v.camera = c; v.makeControls(); v.controls.target.fromArray(s.target);
    if (s.kind === 'ortho') v.fitOrtho(false);
    c.lookAt(v.controls.target); v.controls.update(); v.render();
  }
  /** Top, Front, Right: parallel views of the model's box (mm to metres), looking along -z, +y and -x. */
  function fitted(v, key) {
    const b = v.box.isEmpty() ? new THREE.Box3(new THREE.Vector3(-5000, -5000, 0), new THREE.Vector3(5000, 5000, 3000)) : v.box.clone();
    b.min.multiplyScalar(MM); b.max.multiplyScalar(MM);
    const c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3());
    const D = { top: { d: [0, 0, 1], up: [0, 1, 0], span: [size.x, size.y] }, front: { d: [0, -1, 0], up: [0, 0, 1], span: [size.x, Math.max(size.z, 1)] }, right: { d: [1, 0, 0], up: [0, 0, 1], span: [size.y, Math.max(size.z, 1)] } }[key];
    return { kind: 'ortho', pos: [c.x + D.d[0] * 100, c.y + D.d[1] * 100, c.z + D.d[2] * 100], up: D.up, target: c.toArray(), zoom: 1, span: D.span, near: -1000, far: 1000, fov: v.persp.fov };
  }
  const orthoHalf = (span, aspect) => Math.max(span[0] / aspect, span[1]) / 2 * 1.15 + 0.5;   // View3D.fitOrtho's own rule
  function paneCamera(s, aspect) {
    let c;
    if (s.kind === 'ortho') {
      const half = orthoHalf(s.span || [1, 1], aspect);
      c = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, -1000, 1000); c.zoom = s.zoom; c.up.fromArray(s.up); c.position.fromArray(s.pos); c.updateProjectionMatrix();
    } else {
      c = new THREE.PerspectiveCamera(s.fov, aspect, s.near, s.far); c.up.fromArray(s.up); c.position.fromArray(s.pos);
    }
    c.lookAt(new THREE.Vector3().fromArray(s.target)); c.updateMatrixWorld(true);
    return c;
  }
  /** View3D.fitOrtho with the canvas's own box (the stock one reads its parent's, which is the whole stage while the canvas is one quadrant). */
  function fitOrthoHere(reset) {
    const v = this; if (!v.orthoSpan) return;
    const cv = v.canvas, aspect = Math.max(1, cv.clientWidth || cv.parentElement.clientWidth) / Math.max(1, cv.clientHeight || cv.parentElement.clientHeight);
    const half = orthoHalf(v.orthoSpan, aspect);
    v.ortho.left = -half * aspect; v.ortho.right = half * aspect; v.ortho.top = half; v.ortho.bottom = -half;
    if (reset) v.ortho.zoom = 1;
    v.ortho.near = -1000; v.ortho.far = 1000;
    v.ortho.updateProjectionMatrix();
  }

  // ---- is the 3D model view what is on screen? ----
  const is3d = (v) => { const cv = getCanvas(); return !!v && !!cv && !cv.hidden && v.mode === '3d'; };

  return createPanes({
    THREE, label: 'DetailCraft', stage, getView, getCanvas, t, snap, apply, fitted, paneCamera, is3d,
    wrap: 'setMode',
    onBegin: (v) => { v.fitOrtho = fitOrthoHere; }, onEnd: (v) => { delete v.fitOrtho; },
  });
}
