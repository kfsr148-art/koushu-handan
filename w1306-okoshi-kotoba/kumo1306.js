#!/usr/bin/env node
// kumo1306.js - the cloud run of paper w1306-okoshi-kotoba: 12 workers at once, two rounds, on a copy queue
//   (tameshi1306.js --part B --kai 1 and 2: first the wake line of ato/idle-wake.js is read on a copy root,
//   then tameshi1302.js part B with kakari-ichidai.js: take / split / sumi by 12 worker processes, ichidai 6 / nidaime 6).
//   The first machine fails B by its slow clock (w1305 README), so this is run in the cloud (job.yml).
//   node kumo1306.js          the two rounds of B
//   node kumo1306.js --L      only the wake line (a quick look that the wrapper loads)
'use strict';
const path = require('path'), os = require('os'), cp = require('child_process');
const T = path.join(__dirname, 'tameshi1306.js'), IW = path.join(__dirname, 'ato', 'idle-wake.js');
const runs = process.argv.includes('--L') ? [['--part', 'L']] : [['--part', 'B', '--kai', '1'], ['--part', 'B', '--kai', '2']];
let bad = 0;
for (const a of runs) {
  const r = cp.spawnSync(process.execPath, [T, IW].concat(a, ['--work', os.tmpdir()]), { encoding: 'utf8', timeout: 700000 });
  process.stdout.write(String(r.stdout || '')); process.stderr.write(String(r.stderr || ''));
  const good = r.status === 0 && /^ALL OK/m.test(String(r.stdout || '').split(/\r?\n/).filter(Boolean).pop() || '');
  if (!good) bad++;
  console.log('== ' + a.join(' ') + ' -> ' + (good ? 'ALL OK' : 'NG') + ' (exit ' + r.status + (r.error ? ', ' + r.error.code : '') + ')');
}
console.log(bad ? 'NG (' + bad + '/' + runs.length + ')' : 'ALL OK (' + runs.length + '/' + runs.length + ')');
process.exitCode = bad ? 1 : 0;
