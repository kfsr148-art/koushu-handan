#!/usr/bin/env node
// ireru1302.js - puts the w1302 change (paper w1302-kanarazu: every job taken is split in the first move, or the reason why
//   not is written and counted; after 30 minutes held the rest is split and goes back to the queue, or the reason again, looked
//   at every 30 minutes) into ~/.claude/kakari.js and ~/.claude/nidaime-shigoto.ps1 of THIS machine. Built by make1302.js (ASCII only).
//   node ireru1302.js [--dry] [--home <dir>]
//     For each file: ALREADY (it is the after text, or every hunk is in already) / PUT (written) / DRY (would write) /
//     STOP (a hunk is not found exactly once, or the file is missing). One STOP and NO file is changed (both or none).
//     Before writing: a copy <file>.w1302-mae (not overwritten if it is there). After writing: node --check (kakari.js) /
//     the PowerShell parser (nidaime-shigoto.ps1); if it fails, the before text is written back (FAIL). CRLF files keep CRLF.
//   Exit: 0 every file ALREADY / PUT / DRY; 1 a STOP or FAIL.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const SPEC = /*SPEC*/null;
const argv = process.argv.slice(2), dry = argv.includes('--dry');
const hi = argv.indexOf('--home'), home = hi >= 0 ? argv[hi + 1] : os.homedir();
const dir = path.join(home, '.claude');
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const count = (s, x) => { let n = 0, i = 0; for (;;) { i = s.indexOf(x, i); if (i < 0) return n; n++; i += 1; } };
const check = f => /\.js$/i.test(f)
  ? cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8', timeout: 30000, windowsHide: true }).status === 0
  : cp.spawnSync('powershell.exe', ['-NoProfile', '-Command', '$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile($env:IRERU1302_F,[ref]$null,[ref]$e);if($e.Count){exit 1}'], { encoding: 'utf8', timeout: 30000, windowsHide: true, env: Object.assign({}, process.env, { IRERU1302_F: f }) }).status === 0;
let bad = 0; const plan = [];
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
  plan.push({ sp, f, raw, out: crlf ? t.replace(/\n/g, '\r\n') : t, asBuilt: sha(t0) === sp.mae });
}
if (bad) { if (plan.length) console.log('STOP: nothing written (both files or none): ' + plan.map(p => p.sp.file).join(', ') + ' left as they are'); process.exitCode = 1; }
else {
  const tdir = plan.length && !dry ? fs.mkdtempSync(path.join(os.tmpdir(), 'ireru1302-')) : '';
  const ng = plan.filter(p => { if (dry) return false; const c = path.join(tdir, p.sp.file); fs.writeFileSync(c, p.out); return !check(c); });
  if (ng.length) { for (const p of ng) console.log('FAIL: ' + p.sp.file + ' the check of the new text failed'); console.log('STOP: nothing written (both files or none)'); bad++; plan.length = 0; }
  for (const p of plan) {
    if (dry) { console.log('DRY: ' + p.sp.file + ' ' + p.sp.hunks.length + ' hunks found once each' + (p.asBuilt ? ' (the before text as built)' : ' (not the before text as built, the hunks fit)')); continue; }
    const bak = p.f + '.w1302-mae';
    if (!fs.existsSync(bak)) fs.writeFileSync(bak, p.raw);
    fs.writeFileSync(p.f, p.out);
    if (!check(p.f)) { fs.writeFileSync(p.f, p.raw); console.log('FAIL: ' + p.sp.file + ' the check failed, the before text is back'); bad++; continue; }
    console.log('PUT: ' + p.sp.file + ' (' + p.sp.hunks.length + ' hunks, copy ' + path.basename(bak) + ')');
  }
  process.exitCode = bad ? 1 : 0;
}
