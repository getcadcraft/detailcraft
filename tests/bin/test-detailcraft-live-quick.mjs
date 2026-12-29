#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-live-quick.mjs — an edit of many things in a live session: live-state.js finds items by a map, with the results of reading each list from the start
 * (lib/live-state-plain.mjs), for sound steps and for ones nobody should send; and the work grows with the edit, not with its square. Invented models only.
 *   node bin/test-detailcraft-live-quick.mjs [--build dev]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stateCore as plainCore } from '../lib/live-state-plain.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const { stateCore } = await import(pathToFileURL(path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev', 'live-state.js')).href);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const J = JSON.stringify, copy = (v) => JSON.parse(J(v));

// ---- the same results, on random models; the same numbers every time
let seed = 20261225;
const rnd = (n) => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return Math.floor(((x ^ (x >>> 14)) >>> 0) / 4294967296 * n); }, one = (l) => l[rnd(l.length)];
const cfg = { lists: { members: 'id', 'members/*/holes': 'id', connections: 'id', profiles: 'name', nums: 'no' }, atomic: { 'members/*': { line: ['start', 'end'], odd: ['id', 'w'] } }, personal: ['seq', 'members/*/mine'],
  refs: (op) => (op.path[0] === 'connections' && op.v?.on ? [].concat(op.v.on).map((id) => 'e:members/#' + id) : []) };
const quick = stateCore(cfg), plain = plainCore(cfg);
/** What a call gives, what it leaves of its arguments, and the kind of error if it throws. */
const run = (C, f, args) => { const x = copy(args); let r, e = ''; try { r = f(C, ...x); } catch (y) { e = y.constructor.name; } return J([r ?? null, e, x]); };
let ran = 0, odd = 0, first = '';
const same = (what, f, ...args) => { ran++; const a = run(quick, f, args), b = run(plain, f, args); if (a !== b) { odd++; first ||= `${what}: ${a.slice(0, 300)} vs ${b.slice(0, 300)}`; } };
const member = (id) => ({ id, name: 'B' + rnd(4), w: rnd(9), start: [rnd(9), 0], end: [rnd(9), 1], mine: rnd(5), holes: Array.from({ length: one([0, 0, 3, 14]) }, (_, i) => ({ id: 'h' + i, d: rnd(30) })), deep: { a: rnd(4) } });
function model(n, unsound) {
  const m = { seq: rnd(99), name: 'x', members: Array.from({ length: n }, (_, i) => member('m' + i)), connections: Array.from({ length: n >> 1 }, (_, i) => ({ id: 'c' + i, on: ['m' + rnd(n + 2), 'm' + rnd(n + 2)] })), profiles: Array.from({ length: 12 }, (_, i) => ({ name: 'P' + i, d: i })), nums: Array.from({ length: 20 }, (_, i) => ({ no: i, v: rnd(5) })) };
  if (unsound) for (let i = 0; i < 3; i++) {      // an id twice, none, as a number and as text, no object at all
    const l = one([m.members, m.connections, m.nums]);
    one([() => l[0] && l.splice(rnd(l.length), 0, copy(one(l))), () => l.push({ v: 1 }), () => l.push(null), () => m.nums.push({ no: String(rnd(20)), v: 'text' }), () => l.splice(rnd(l.length + 1), 0, 'x', { id: null })])();
  }
  return m;
}
/** A step as the app makes them. */
function sound(n) {
  const id = 'm' + rnd(n + 6), at = ['members', '#' + id];
  return one([() => ({ o: 'add', path: ['members'], id, v: member(id), at: rnd(n + 3) }), () => ({ o: 'del', path: ['members'], id }), () => ({ o: 'put', path: [...at, 'w'], v: rnd(9) }), () => ({ o: 'put', path: [...at, 'name'], v: 'B' + rnd(4) }), () => ({ o: 'atom', path: [...at, 'line'], v: { start: [rnd(9), 2], end: [rnd(9), 3] } }), () => ({ o: 'put', path: [...at, 'holes'], v: [{ id: 'h1', d: rnd(9) }] })])();
}
/** Any other: things that are not there, ids changed or used twice, orders that name one twice, places by number. */
function odder(n) {
  const list = one([['members'], ['members'], ['connections'], ['profiles'], ['nums'], ['members', '#m' + rnd(n + 2), 'holes'], ['none']]);
  const anyId = () => one([() => 'm' + rnd(n + 6), () => 'c' + rnd(n), () => rnd(24), () => String(rnd(24)), () => 'P' + rnd(14), () => 'h' + rnd(16)])(), id = list[0] === 'members' && list.length === 1 && rnd(9) ? 'm' + rnd(n + 6) : anyId(), at = [...list, '#' + id];
  const value = () => one([() => rnd(9), () => anyId(), () => null, () => ({ b: rnd(3) }), () => [{ id: 'h' + rnd(5) }, { id: 'h' + rnd(20), d: 3 }]])();
  switch (rnd(11)) {
    case 0: case 1: return { o: 'add', path: list, id, v: one([{ ...member(id) }, { id, no: id, name: id }, rnd(5) ? { id, w: 1 } : one([null, 3, { id: anyId() }, {}])]), at: one([undefined, rnd(n + 3), 0, 1e6]) };
    case 2: case 3: return { o: 'del', path: list, id };
    case 4: case 5: case 6: { const p = [...at, one(['w', 'start', 'holes', 'id', 'no', 'name', 'd', 'v', 'on', 'deep'])]; return rnd(6) ? { o: 'put', path: p, v: value() } : { o: 'put', path: p, x: 1 }; }
    case 7: return { o: 'atom', path: [...at, one(['line', 'line', 'odd', 'none'])], v: one([{ start: [1, 2], end: [rnd(9)] }, { start: [3] }, { id: anyId(), w: 2 }, {}]) };
    case 8: return { o: 'ord', path: list, v: Array.from({ length: rnd(n + 4) }, anyId) };
    case 9: return one([{ o: 'put', path: list, v: [{ id: 'm1' }, { id: 'm2', w: 4 }, { id: 'm1', w: 5 }] }, { o: 'put', path: ['members', String(rnd(n)), 'id'], v: anyId() }, { o: 'put', path: ['members', String(rnd(n + 2))], v: member(anyId()) }, { o: 'put', path: ['members', 'length'], v: rnd(n) }, { o: 'put', path: ['members'], x: 1 }, { o: 'put', path: ['name'], v: 'y' }]);
    default: return { o: 'g', texts: [] };
  }
}
for (let k = 0; k < 1500; k++) {
  const n = one([0, 3, 7, 9, 12, 40]), a = model(n, k % 3 === 0), b = model(n, k % 5 === 0), odds = one([1, 8, 30, 1e9]), ops = Array.from({ length: one([1, 5, 30, 90]) }, () => (rnd(odds) ? sound(n) : odder(n)));
  same('apply', (C, m, o) => C.apply(m, o), a, ops); same('invert', (C, m, o) => C.invert(m, o), a, ops); same('touched', (C, o) => C.touched(o), ops); same('diff', (C, x, y) => C.diff(x, y), a, b);
  same('there and back', (C, x, y) => { const d = C.diff(x, y), i = C.invert(x, d); C.apply(x, d); const s = J(x); C.apply(x, i); return [s, x]; }, a, b);
  for (const p of [['members', '#m1'], ['nums', '#3', 'v'], []]) same('get', (C, m, q) => [C.get(m, q) ?? null, C.idsOf(m, q)], a, p);
}
ok(!odd, `${odd} of ${ran} results differ; ${first}`);
{ // one by one, once the map is made: what each does to the ids, and then a step that would find the wrong one
  const m = { members: Array.from({ length: 12 }, (_, i) => ({ id: 'm' + i, w: 0 })) }, ids = m.members.map((x) => x.id), list = ['members'], w = (id, v) => ({ o: 'put', path: ['members', '#' + id, 'w'], v }), del = (id) => ({ o: 'del', path: list, id });
  for (const [what, ...ops] of [
    ['an order that names one twice puts it in twice, and one is taken out', { o: 'ord', path: list, v: ['m3', ...ids] }, del('m3'), del('m3')],
    ['an id changed', { o: 'put', path: ['members', '#m3', 'id'], v: 'x' }, w('m3', 7), w('x', 8)],
    ['an id changed with a group of fields', { o: 'atom', path: ['members', '#m3', 'odd'], v: { id: 'x', w: 1 } }, w('m3', 7), w('x', 8)],
    ['one put in with the id of another', { o: 'add', path: list, id: 'm3', v: { id: 'm5', w: 3 } }, w('m5', 7), del('m5'), w('m5', 8)],
    ['one put in the place of another', { o: 'put', path: ['members', '3'], v: { id: 'x' } }, w('m3', 7), w('x', 8)],
    ['a list cut short', { o: 'put', path: ['members', 'length'], v: 4 }, { o: 'add', path: list, id: 'm9', v: { id: 'm9', w: 5 } }, w('m9', 6)],
    ['one taken out and put back', del('m3'), { o: 'add', path: list, id: 'm3', v: { id: 'm3', w: 5 }, at: 0 }, w('m3', 6), del('m3')],
  ]) { const [a, b] = [quick, plain].map((C) => run(C, (c, x, o) => c.apply(x, o), [m, [...ids.map((id) => w(id, 1)), ...ops]])); ok(a === b, `${what}: ${a.slice(0, 400)} vs ${b.slice(0, 400)}`); }
}

// ---- how often an id is read: with the square of the model it would be some 2,000,000 times here
const N = 2000, bare = stateCore({ lists: { members: 'id' } });
for (const field of ['w', 'name']) {
  let reads = 0;
  const big = (v) => ({ members: Array.from({ length: N }, (_, i) => Object.defineProperty({ w: 0, name: 'B', ...(v ? { [field]: v } : {}) }, 'id', { enumerable: true, get() { reads++; return 'm' + i; } })) });
  const a = big(), ops = bare.diff(a, big(1)), count = (f) => { reads = 0; f(); return reads; };
  const inv = count(() => bare.invert(a, ops)), app = count(() => bare.apply(a, ops));
  ok(ops.length === N && inv < 10 * N && app < 10 * N, `${N} members, one new ${field} in each: ids read ${inv} times to turn it back, ${app} to apply it`);
}
{ // touched has no ids to read: its time next to the earlier way's, on the same computer
  const ops = Array.from({ length: 8000 }, (_, i) => ({ o: 'put', path: ['members', '#m' + i, 'w'], v: 1 })), time = (C) => { const t = performance.now(); C.touched(ops); return performance.now() - t; };
  const now = Math.min(time(quick), time(quick), time(quick)), before = time(plain);
  ok(now < before / 3, `what ${ops.length} steps touch: ${now.toFixed(0)} ms, ${before.toFixed(0)} ms the earlier way`);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
