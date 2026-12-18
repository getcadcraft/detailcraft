#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-devshell.mjs — the dev shell's request mapping: a pathname with malformed percent-encoding comes back
 * as null (the server answers 400) instead of throwing URIError and stopping the server; valid URLs still resolve.
 *
 *   node bin/test-detailcraft-devshell.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let mod;
try { mod = await import(pathToFileURL(path.join(ROOT, 'devshell/serve.mjs')).href); }
catch { mod = await import(pathToFileURL(path.join(ROOT, '..', 'devshell/serve.mjs')).href); }
const { decodePathname, mapUrl } = mod;

let pass = 0, fail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; console.log('  FAIL ' + name); } };

const good = '/assets/apps/detailcraft/dev/manifest.json';
ok(decodePathname(good) === good, 'a plain asset path decodes to itself');
ok(decodePathname('/assets/apps/detailcraft/dev/a%20b.js') === '/assets/apps/detailcraft/dev/a b.js', 'valid percent-encoding is decoded');
ok(decodePathname('/assets/%E0%A4%A') === null, 'malformed percent-encoding gives null, not an exception');
ok(decodePathname('/assets/%') === null, 'a trailing percent sign gives null');
ok(decodePathname('/assets/%ZZ') === null, 'non-hex percent-encoding gives null');

const hit = mapUrl(good);
ok(hit && typeof hit.file === 'string' && hit.file.endsWith(path.join('app', 'manifest.json')), 'a valid app asset maps to the app folder');
ok(mapUrl('/assets/apps/detailcraft/dev/../../package.json') === null || !String(mapUrl('/assets/apps/detailcraft/dev/../../package.json')?.file).includes('..'), 'a path trying to leave the app folder stays inside it or is refused');
ok(mapUrl('/not-in-the-dev-shell') === null, 'an unknown path is not mapped');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
