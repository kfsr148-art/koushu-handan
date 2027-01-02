#!/usr/bin/env node
// kumo1307.js - the cloud run of paper w1307-saiki-wake-wake-2: 12 runs at once, two rounds, on a copy home
//   (doji-1307.ps1 -Kai 1 and 2 -Hito 12 with the after text jibun-saiki.ps1: restart / take / sumi on top of each
//   other, fake shutdown, want restarts 2 and extra 0), then the fast-forward count hayamawashi-1307.ps1 for the
//   before text (mae/) and the after text, scenarios H O N I (idle 30/60/120/180 min).
//   The first machine fails 12-at-once by its slow clock (w1305 README), so this is run in the cloud (job.yml, pwsh).
//   node kumo1307.js          the two rounds and the count
//   node kumo1307.js --B      only the two rounds
'use strict';
const path = require('path'), cp = require('child_process');
const D = __dirname, S = path.join(D, 'jibun-saiki.ps1'), M = path.join(D, 'mae', 'jibun-saiki.ps1');
const ps = process.platform === 'win32' ? 'powershell' : 'pwsh';
const runs = [];
for (const k of ['1', '2']) runs.push({ name: 'B kai ' + k, args: [path.join(D, 'doji-1307.ps1'), '-Kai', k, '-Hito', '12', '-Script', S], need: true });
if (!process.argv.includes('--B')) {
  for (const [lb, sc] of [['mae', M], ['ato', S]]) for (const s of ['H', 'O', 'N', 'I'])
    runs.push({ name: 'count ' + lb + ' ' + s, args: [path.join(D, 'hayamawashi-1307.ps1'), '-Sc', s, '-Script', sc, '-Label', lb], need: false });
}
let bad = 0;
for (const r0 of runs) {
  const r = cp.spawnSync(ps, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'].concat(r0.args), { encoding: 'utf8', timeout: 600000 });
  process.stdout.write(String(r.stdout || '')); process.stderr.write(String(r.stderr || ''));
  const good = r.status === 0 && String(r.stdout || '').trim().length > 0;
  if (r0.need && !good) bad++;
  console.log('== ' + r0.name + ' -> ' + (good ? 'ok' : 'NG') + ' (exit ' + r.status + (r.error ? ', ' + r.error.code : '') + ')');
}
console.log(bad ? 'NG (' + bad + ' of the 2 rounds)' : 'ALL OK (2/2 rounds)');
process.exitCode = bad ? 1 : 0;
