#!/usr/bin/env node
// ireru1300.js - puts the w1300 change (paper w1300-kowake: the machine that takes a big job splits it in the first move into
//   small papers put back on the queue; both machines take them one by one; the job is done when every paper is) into
//   ~/.claude/kakari.js, tebanasu.js and idle-wake.js of THIS machine. Built by make1300.js (ASCII only).
//   node ireru1300.js [--dry] [--home <dir>]
//     For each file: ALREADY (it is the after text, or every hunk is in already) / PUT (written) / DRY (would write) /
//     STOP (changed nothing: a hunk is not found exactly once, or the file is missing).
//     Before writing: a copy <file>.w1300-mae (not overwritten if it is there). After writing: node --check; if it fails,
//     the before text is written back (FAIL). CRLF files keep CRLF.
//   Exit: 0 every file ALREADY / PUT / DRY; 1 a STOP or FAIL.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const SPEC = /*SPEC*/null;
const argv = process.argv.slice(2), dry = argv.includes('--dry');
const hi = argv.indexOf('--home'), home = hi >= 0 ? argv[hi + 1] : os.homedir();
const dir = path.join(home, '.claude');
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const count = (s, x) => { let n = 0, i = 0; for (;;) { i = s.indexOf(x, i); if (i < 0) return n; n++; i += 1; } };
let bad = 0;
for (const sp of SPEC) {
  const f = path.join(dir, sp.file);
  let raw; try { raw = fs.readFileSync(f, 'utf8'); } catch (e) { console.log('STOP: ' + sp.file + ' not found'); bad++; continue; }
  const crlf = /\r\n/.test(raw), t0 = raw.replace(/\r\n/g, '\n');
  if (sha(t0) === sp.ato) { console.log('ALREADY: ' + sp.file); continue; }
  const miss = sp.hunks.filter(h => count(t0, h.old) !== 1);
  if (miss.length) {
    if (sp.hunks.every(h => count(t0, h.neu) === 1 && (h.neu.indexOf(h.old) >= 0 || count(t0, h.old) === 0))) { console.log('ALREADY: ' + sp.file + ' (every hunk is in)'); continue; }
    console.log('STOP: ' + sp.file + ' ' + miss.length + ' of ' + sp.hunks.length + ' hunks not found exactly once (nothing changed)'); bad++; continue;
  }
  let t = t0; for (const h of sp.hunks) t = t.split(h.old).join(h.neu);
  const out = crlf ? t.replace(/\n/g, '\r\n') : t;
  if (dry) { console.log('DRY: ' + sp.file + ' ' + sp.hunks.length + ' hunks found once each' + (sha(t0) === sp.mae ? ' (the before text as built)' : ' (not the before text as built, the hunks fit)')); continue; }
  const bak = f + '.w1300-mae';
  if (!fs.existsSync(bak)) fs.writeFileSync(bak, raw);
  fs.writeFileSync(f, out);
  const c = cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8', timeout: 30000, windowsHide: true });
  if (c.status !== 0) { fs.writeFileSync(f, raw); console.log('FAIL: ' + sp.file + ' node --check failed, the before text is back'); bad++; continue; }
  console.log('PUT: ' + sp.file + ' (' + sp.hunks.length + ' hunks, copy ' + path.basename(bak) + ')');
}
process.exitCode = bad ? 1 : 0;
