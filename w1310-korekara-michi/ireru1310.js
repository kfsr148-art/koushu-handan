#!/usr/bin/env node
// ireru1310.js - puts the w1310 change (split 1: a path of a file to make is not a reason for "yarenai") into
//   ~/.claude/kakari.js of THIS machine. The texts are read from the koushu-handan clone (origin/main):
//   w1310-korekara-michi/mae/kakari.js (before) and w1310-korekara-michi/ato/kakari.js (after).
//   node ireru1310.js [--dry] [--home <dir>] [--repo <koushu-handan clone>]
//     ALREADY: the file is the after text already.  DRY: it is the before text and would be written.
//     PUT: it was the before text; a copy <file>.w1310-mae (not overwritten if it is there), then the after text, node --check.
//     STOP: the file is missing or is neither text (nothing is changed).  FAIL: node --check failed (the before text is written back).
//   Exit: 0 ALREADY / DRY / PUT; 1 STOP / FAIL.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const home = path.resolve(argOf('--home') || os.homedir());
const repo = path.resolve(argOf('--repo') || path.join(os.homedir(), 'Desktop', 'mahjong', 'koushu-handan'));
const dry = argv.includes('--dry');
const show = p => { const r = cp.spawnSync('git', ['-C', repo, 'show', 'origin/main:' + p], { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error('git show ' + p + ': ' + String(r.stderr || '').trim()); return r.stdout; };
const out = (w, m, code) => { console.log(w + ': ' + m); process.exitCode = code; };
const f = path.join(home, '.claude', 'kakari.js');
let mae, ato;
try { mae = show('w1310-korekara-michi/mae/kakari.js'); ato = show('w1310-korekara-michi/ato/kakari.js'); } catch (e) { out('STOP', e.message, 1); return; }
if (!fs.existsSync(f)) { out('STOP', f + ' is missing', 1); return; }
const cur = fs.readFileSync(f, 'utf8');
if (cur === ato) { out('ALREADY', f); return; }
if (cur !== mae) { out('STOP', f + ' is neither the before text nor the after text (nothing changed)', 1); return; }
if (dry) { out('DRY', f + ' would get the after text'); return; }
const bk = f + '.w1310-mae'; if (!fs.existsSync(bk)) fs.writeFileSync(bk, cur);
const tmp = path.join(os.tmpdir(), 'kakari-w1310-' + process.pid + '.js'); fs.writeFileSync(tmp, ato);
const ck = cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8' });
if (ck.status !== 0) { out('FAIL', 'node --check of the after text: ' + String(ck.stderr || '').trim() + ' (nothing changed)', 1); return; }
fs.writeFileSync(f, ato);
const ck2 = cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
if (ck2.status !== 0) { fs.writeFileSync(f, cur); out('FAIL', 'node --check of ' + f + ' (the before text is written back)', 1); return; }
out('PUT', f + ' (copy ' + bk + ')');
