#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-corbel-dapped.mjs — runs the hand-worked checks of corbels and dapped beam ends, tools/detailcraft-test/test-corbel.mjs and
 * test-dapped.mjs, with `npm test`, which starts only the files of this folder. Each ends the process itself, so each runs in its own.
 *   node bin/test-detailcraft-corbel-dapped.mjs
 */
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
for (const f of ['test-corbel.mjs', 'test-dapped.mjs']) {
  const r = spawnSync(process.execPath, [...process.execArgv, path.join(ROOT, 'tools/detailcraft-test', f)], { stdio: 'inherit', timeout: 120000 });
  if (r.status !== 0) { fail++; console.log(`FAIL ${f}: ${r.error?.message || 'exit ' + (r.status ?? r.signal)}`); }
}
console.log(`corbel and dapped end: ${2 - fail} of 2 files passed`);
process.exit(fail ? 1 : 0);
