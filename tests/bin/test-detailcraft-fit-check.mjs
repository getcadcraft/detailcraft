#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-fit-check.mjs — the shell's question about a drawing area that is too small (app-fit.js): when the check runs by itself
 * it measures twice, 600 ms apart, and asks only when both readings say so; a person who asks (check(true)) is answered at once (FX.882).
 * The shared file runs here on a stand-in page and a stand-in clock. No browser, light.
 *   node bin/test-detailcraft-fit-check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = [path.join(ROOT, 'public_html/assets/js/app-fit.js'), path.join(ROOT, '../devshell/site/assets/js/app-fit.js')].find((f) => fs.existsSync(f));
const shell = new Function('window', 'document', 'localStorage', 'sessionStorage', 'setTimeout', 'clearTimeout', 'getComputedStyle', 'requestAnimationFrame', 'Event', fs.readFileSync(SRC, 'utf8'));

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, m) => ok(a === b, m, a + ' instead of ' + b);

const LOW = 150, HIGH = 700;   // the drawing's height in a window of 1440 x 900: a canvas nobody has sized yet, and the drawing laid out

/** A page with one drawing, its clock, and the shell's fit check started on it. asked = the times (ms) at which the box opened. */
function page(height) {
  const p = { height, now: 0, timers: [], asked: [], box: null, other: false, phone: false };
  const on = {}, store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const element = () => ({ dataset: {}, style: {}, hidden: false, setAttribute() {}, appendChild() {}, focus() {}, on: {}, addEventListener(t, f) { this.on[t] = f; }, querySelector: () => element(), querySelectorAll: () => [] });
  const canvas = { closest: () => null, parentElement: null, getBoundingClientRect: () => ({ left: 0, top: 900 - p.height, width: 1440, height: p.height, right: 1440, bottom: 900 }) };
  p.local = store(); p.session = store();
  p.document = {
    readyState: 'complete', fullscreenElement: null, body: { dataset: {}, appendChild() {} }, head: { appendChild() {} },
    addEventListener() {}, getElementById: () => null, elementFromPoint: () => canvas,
    querySelectorAll: (q) => (q.includes('canvas') ? [canvas] : []),
    querySelector: (q) => (q === 'dialog[open]' && (p.other || p.box?.open) ? element() : null),
    createElement: (tag) => { const e = element(); if (tag === 'dialog') p.box = Object.assign(e, { open: false, showModal() { e.open = true; p.asked.push(p.now); }, close() { e.open = false; } }); return e; },
  };
  p.window = {
    innerWidth: 1440, innerHeight: 900, matchMedia: () => ({ matches: p.phone }), addEventListener: (t, f) => { (on[t] ||= []).push(f); },
  };
  let id = 0;
  const set = (fn, ms) => { p.timers.push({ id: ++id, at: p.now + ms, fn }); return id; };
  const clear = (n) => { p.timers = p.timers.filter((t) => t.id !== n); };
  /** Let the clock run to the given time. */
  p.until = (end) => {
    for (;;) {
      const next = p.timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      clear(next.id); p.now = next.at; next.fn();
    }
    p.now = end;
  };
  p.resize = (h) => { p.height = h; for (const f of on.resize || []) f(); };
  p.press = (what) => p.box.on.click({ target: { closest: () => ({ dataset: { fit: what } }) } });
  shell(p.window, p.document, p.local, p.session, set, clear, () => ({ visibility: 'visible' }), (f) => set(f, 16), Event);
  return p;
}

{ // a size that is gone a moment later
  const p = page(LOW);
  p.until(1800); same(p.asked.length, 0, 'one tight reading after the start asks nothing');
  p.height = HIGH; p.until(60000);
  same(p.asked.length, 0, 'a drawing laid out 600 ms later is not asked about');
  same(p.timers.length, 0, 'nothing is left waiting after the second reading');
}
{ // a window that stays too small
  const p = page(LOW);
  p.until(60000);
  same(p.asked.join(), '2400', 'a window that stays too small is asked about once, at the second reading');
  same(p.timers.length, 0, 'no timer is left after the question');
}
{ // a window that is fine
  const p = page(HIGH);
  p.until(60000); same(p.asked.length + p.timers.length, 0, 'a window with room is not asked about and not measured again');
}
{ // moved, restored or resized later on
  const p = page(HIGH);
  p.until(10000); p.resize(LOW); p.until(11300); p.height = HIGH; p.until(60000);
  same(p.asked.length, 0, 'a short size during a resize asks nothing');
  p.resize(LOW); p.until(61300); same(p.timers.length, 1, 'one timer waits for the second reading');
  p.resize(LOW); same(p.timers.length, 1, 'a resize between the two readings leaves one timer'); p.until(62400);
  same(p.asked.length, 0, 'a resize between the two readings starts again with the first');
  p.until(90000); same(p.asked.join(), '63100', 'then the window that stayed too small is asked about once');
}
// what stops the question is looked at again at the second reading
for (const [what, turn] of [
  ['a phone width', (p) => { p.phone = true; }],
  ['full screen', (p) => { p.document.fullscreenElement = {}; }],
  ['the full-screen layout', (p) => { p.document.body.dataset.shellScreen = 'full'; }],
  ['another open box', (p) => { p.other = true; }],
  ['"Don\'t ask again"', (p) => p.local.setItem('cc-fit', 'never')],
  ['"No" in this tab', (p) => p.session.setItem('cc-fit', 'no')],
]) {
  const p = page(LOW);
  p.until(2000); turn(p); p.until(60000);
  same(p.asked.length, 0, what + ' between the two readings: no question');
}
{ // the person asks
  const p = page(LOW);
  p.until(100); p.window.ccFit.check(true);
  same(p.asked.join(), '100', 'a person who asks is answered at once');
  p.press('settings'); p.until(60000);
  same(p.asked.length, 1, 'the check that was waiting does not ask the same again');
}
{ // the person asks between the two readings
  const p = page(LOW);
  p.until(2000); p.window.ccFit.check(true);
  same(p.asked.join(), '2000', 'a person who asks is answered at once, also between the two readings');
  p.press('settings'); p.until(60000);
  same(p.asked.length, 1, 'and the second reading does not ask again');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
