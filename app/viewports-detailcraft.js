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
 *   createViewports({ stage, getView, getCanvas, t })  -> { set, activate, get layout/views/active, names }
 *   window.detailcraftViewports = { layout: 'four'|'single', views: 4|1, active, activate(i) }   (tests)
 */
import * as THREE from 'three';

export const PANES = ['top', 'persp', 'front', 'right'];
const GAP = 4, EVERY = 200;
const MM = 0.001;

export function createViewports({ stage, getView, getCanvas, t = (k) => k }) {
  const name = (k) => t('ui.vp.' + k);
  let wanted = 'single', shown = false, view = null, watched = null, hook = null, prevHook = null;
  let active = 1, home = null;
  const saved = new Array(4).fill(null);
  let panes = [], frame = null, labels = [], ro = null, obs = null, obsHidden = null, timer = 0, poll = 0;
  let rt = null, rtW = 0, rtH = 0, last = 0, trail = 0;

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

  // ---- the drawing area ----
  function area() {
    const cs = getComputedStyle(stage), px = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
    const l = px('--ws-sl'), r = px('--ws-sr'), tp = px('--ws-st') + px('--ws-vt'), b = px('--ws-sb') + px('--ws-vb');
    return { x: l, y: tp, w: Math.max(1, (stage.clientWidth || 1) - l - r), h: Math.max(1, (stage.clientHeight || 1) - tp - b) };
  }
  function rects() {
    const A = area(), w = Math.max(1, Math.floor((A.w - GAP) / 2)), h = Math.max(1, Math.floor((A.h - GAP) / 2));
    return PANES.map((_, i) => ({ x: A.x + (i % 2) * (w + GAP), y: A.y + Math.floor(i / 2) * (h + GAP), w, h }));
  }
  // !important: a layout pins the canvases with !important too (.ws-stage > .ws-fill)
  const place = (n, r) => { n.style.setProperty('inset', 'auto', 'important'); for (const [k, v] of [['left', r.x], ['top', r.y], ['width', r.w], ['height', r.h]]) n.style.setProperty(k, v + 'px', 'important'); };
  const unplace = (n) => { for (const k of ['left', 'top', 'width', 'height', 'right', 'bottom', 'inset']) n.style.removeProperty(k); };

  function layoutAll() {
    if (!shown) return;
    const R = rects(), gl = getCanvas();
    place(gl, R[active]);
    for (const p of panes) place(p.box, R[p.i]);
    place(frame, R[active]);
    labels.forEach((l, i) => { l.style.left = R[i].x + 8 + 'px'; l.style.top = R[i].y + 6 + 'px'; });
  }
  function build() {
    teardown();
    frame = document.createElement('div'); frame.className = 'vp3-frame'; stage.append(frame);
    for (let i = 0; i < 4; i++) { const l = document.createElement('div'); l.className = 'vp3-label'; l.textContent = name(PANES[i]); l.dataset.pane = PANES[i]; stage.append(l); labels.push(l); }
    for (let i = 0; i < 4; i++) {
      const box = document.createElement('div'); box.className = 'vp3-pane'; box.dataset.pane = PANES[i]; box.setAttribute('role', 'button'); box.tabIndex = 0;
      box.setAttribute('aria-label', t('ui.vp.activate', { view: name(PANES[i]) }));
      const canvas = document.createElement('canvas'); box.append(canvas);
      box.addEventListener('pointerdown', (e) => { e.preventDefault(); activate(i); });
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(i); } });
      stage.append(box);
      panes.push({ i, box, canvas, ctx: canvas.getContext('2d') });
    }
    syncActive();
  }
  function teardown() { for (const p of panes) p.box.remove(); for (const l of labels) l.remove(); frame?.remove(); frame = null; panes = []; labels = []; }
  function syncActive() {
    for (const p of panes) p.box.hidden = p.i === active;
    labels.forEach((l, i) => l.classList.toggle('is-active', i === active));
    layoutAll();
  }

  // ---- the three other panes ----
  function paint(p) {
    const w = Math.max(1, Math.round(p.box.clientWidth)), h = Math.max(1, Math.round(p.box.clientHeight)), r = view.renderer;
    if (!rt || rtW !== w || rtH !== h) {
      rt?.dispose(); rtW = w; rtH = h;
      rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthBuffer: true, stencilBuffer: true });
      rt.texture.colorSpace = THREE.SRGBColorSpace;
    }
    if (p.canvas.width !== w || p.canvas.height !== h) { p.canvas.width = w; p.canvas.height = h; }
    const buf = new Uint8Array(w * h * 4), was = r.getRenderTarget();
    r.setRenderTarget(rt); r.render(view.scene, paneCamera(saved[p.i], w / h)); r.readRenderTargetPixels(rt, 0, 0, w, h, buf); r.setRenderTarget(was);
    const img = p.ctx.createImageData(w, h), row = w * 4;
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);   // the target is upside down
    p.ctx.putImageData(img, 0, 0);
  }
  function drawOthers(force) {
    if (!shown || !view) return;
    const now = performance.now();
    if (!force && now - last < EVERY) { if (!trail) trail = setTimeout(() => { trail = 0; drawOthers(true); }, EVERY - (now - last) + 10); return; }
    last = now;
    for (const p of panes) { if (p.i === active || !saved[p.i]) continue; try { paint(p); } catch (e) { console.warn('DetailCraft views:', e?.message || e); } }
  }

  // ---- begin / end ----
  function begin(v) {
    view = v; home = snap(v); saved[1] = home;
    for (const i of [0, 2, 3]) saved[i] = fitted(v, PANES[i], home);
    active = 1; shown = true;
    stage.classList.add('vp3-four');
    build();
    ro = new ResizeObserver(() => { layoutAll(); view.resize(); }); ro.observe(stage);
    obs = new MutationObserver(layoutAll); obs.observe(stage, { attributes: true, attributeFilter: ['style', 'class'] });
    v.fitOrtho = fitOrthoHere;
    prevHook = v.onRender;
    hook = () => { prevHook?.(); if (shown && view === v) drawOthers(); };
    v.onRender = hook;
    v.resize(); v.render(); setTimeout(() => drawOthers(true), 0);
  }
  /** restore: give the view the camera it had before (a mode change does its own camera, so it passes false). */
  function end(restore = true) {
    if (!shown) return;
    shown = false;
    clearTimeout(trail); trail = 0;
    ro?.disconnect(); ro = null; obs?.disconnect(); obs = null;
    if (view && view.onRender === hook) view.onRender = prevHook;
    if (view) delete view.fitOrtho;
    teardown();
    stage.classList.remove('vp3-four');
    const gl = getCanvas(); if (gl) unplace(gl);
    rt?.dispose(); rt = null;
    if (restore && view && home && active !== 1) apply(view, home);
    active = 1;
    view?.resize(); view?.render();
  }
  function activate(i) {
    if (!shown || i === active || i < 0 || i > 3) return;
    saved[active] = snap(view);
    active = i; apply(view, saved[i]);
    syncActive(); view.resize(); view.render(); drawOthers(true);
  }

  // a sketch changes the camera itself: collapse first (camera back), let it work, then see if the model is on screen again
  function watch(v) {
    if (watched?.v === v) return;
    unwatch();
    const orig = v.setMode;
    v.setMode = function (...a) { end(true); const r = orig.apply(this, a); sync(); return r; };
    watched = { v, orig };
  }
  function unwatch() { if (watched?.v) delete watched.v.setMode; watched = null; }

  function sync() {
    if (wanted !== 'four') return;
    const v = getView();
    if (v && watched?.v !== v) watch(v);
    const want = !!v && is3d(v);
    if (shown && (!want || v !== view)) end(true);
    if (want && !shown) begin(v);
  }
  function set(next) {
    wanted = next === 'four' ? 'four' : 'single';
    if (wanted === 'four') {
      obsHidden ||= new MutationObserver(sync);
      obsHidden.observe(stage, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
      poll ||= setInterval(sync, 500);
      sync();
    } else {
      end(true); unwatch(); obsHidden?.disconnect(); clearInterval(poll); poll = 0;
    }
  }

  const api = { set, activate, sync, get layout() { return shown ? 'four' : 'single'; }, get wanted() { return wanted; }, get views() { return shown ? 4 : 1; }, get active() { return active; }, names: PANES };
  return api;
}
