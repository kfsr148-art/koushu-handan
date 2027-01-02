#!/usr/bin/env node
// ireru1314.js - puts the w1314 change (split 1: a push that is refused because another push came first is
//   taken in again and sent again by the machine itself, and the queue gets its done mark) into
//   ~/.claude/push-mine.ps1 of THIS machine. Only the differences are put in, not the whole file:
//   the texts are read from the koushu-handan clone (origin/main):
//   w1314-okurinaosu/ireru/mae/push-mine.ps1 (before) and w1314-okurinaosu/ireru/ato/push-mine.ps1 (after).
//   Each changed piece (with 3 lines around it) of the before text must be found once, in order, in this
//   machine's file; if one is not, the file is not the before text there and nothing is changed (STOP).
//   node ireru1314.js [--dry] [--home <dir>] [--repo <koushu-handan clone>]
//     ALREADY: the file has the after text already.  DRY: every piece is found; nothing is written.
//     PUT: a copy <file>.w1314-mae (not overwritten if it is there), the pieces put in, the PowerShell parser passes.
//     STOP: the file is missing, or a piece is not found once (nothing is changed).
//     FAIL: the PowerShell parser finds an error (the before text is written back).
//   Exit: 0 ALREADY / DRY / PUT; 1 STOP / FAIL.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const home = path.resolve(argOf('--home') || os.homedir());
const repo = path.resolve(argOf('--repo') || path.join(os.homedir(), 'Desktop', 'mahjong', 'koushu-handan'));
const dry = argv.includes('--dry');
const CTX = 3;
const show = p => { const r = cp.spawnSync('git', ['-C', repo, 'show', 'origin/main:' + p], { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error('git show ' + p + ': ' + String(r.stderr || '').trim()); return r.stdout; };
const out = (w, m, code) => { console.log(w + ': ' + m); process.exitCode = code; };
const BOM = '\uFEFF';
const lines = t => t.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');

// pieces of the line difference mae -> ato: { a0, a1 (lines of mae, with context), b (lines of ato that take their place) }
function pieces(a, b) {
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ops = []; let i = 0, j = 0;   // [kind, ai, bj]  kind: '=' '-' '+'
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { ops.push(['=', i, j]); i++; j++; }
    else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { ops.push(['+', i, j]); j++; }
    else { ops.push(['-', i, j]); i++; }
  }
  const ch = []; ops.forEach((o, k) => { if (o[0] !== '=') ch.push(k); });
  const groups = [];
  for (const k of ch) { const g = groups[groups.length - 1]; if (g && k - g[1] <= 2 * CTX + 1) g[1] = k; else groups.push([k, k]); }
  return groups.map(([s, e]) => {
    const s2 = Math.max(0, s - CTX), e2 = Math.min(ops.length - 1, e + CTX), seg = ops.slice(s2, e2 + 1);
    const old = seg.filter(o => o[0] !== '+').map(o => a[o[1]]), neu = seg.filter(o => o[0] !== '-').map(o => b[o[2]]);
    return { old, neu, at: (seg.find(o => o[0] !== '+') || seg[0])[1] + 1 };
  });
}
const findAll = (hay, needle, from) => {
  const r = [];
  for (let i = from; i + needle.length <= hay.length; i++) { let ok = true; for (let k = 0; k < needle.length; k++) if (hay[i + k] !== needle[k]) { ok = false; break; } if (ok) r.push(i); }
  return r;
};
function psParse(file) {
  const cmd = '$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile($env:W1314_PS,[ref]$null,[ref]$e);if($e.Count){$e|ForEach-Object{$_.Extent.StartLineNumber.ToString()+\': \'+$_.Message};exit 1}';
  const r = cp.spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8', env: Object.assign({}, process.env, { W1314_PS: file }), timeout: 30000 });
  return { ok: r.status === 0, msg: String(r.stdout || '').trim() + String(r.stderr || '').trim() + (r.error ? String(r.error.message) : '') };
}

const f = path.join(home, '.claude', 'push-mine.ps1');
let mae, ato;
try { mae = show('w1314-okurinaosu/ireru/mae/push-mine.ps1'); ato = show('w1314-okurinaosu/ireru/ato/push-mine.ps1'); } catch (e) { out('STOP', e.message, 1); return; }
if (!fs.existsSync(f)) { out('STOP', f + ' is missing', 1); return; }
const curRaw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(curRaw), bom = curRaw.startsWith(BOM);
const cur = lines(curRaw), A = lines(mae), B = lines(ato);
if (cur.join('\n') === B.join('\n')) { out('ALREADY', f); return; }
const ps = pieces(A, B), res = cur.slice(); let from = 0, shift = 0;
{ let at = 0, done = true; for (const p of ps) { const h = findAll(cur, p.neu, at); if (h.length !== 1) { done = false; break; } at = h[0] + p.neu.length; }
  if (done) { out('ALREADY', f + ': the ' + ps.length + ' pieces of the after text are there'); return; } }
for (const p of ps) {
  const hit = findAll(cur, p.old, from);
  if (hit.length !== 1) { out('STOP', f + ': the before text around line ' + p.at + ' of mae is found ' + hit.length + ' times (must be once; nothing changed)', 1); return; }
  res.splice(hit[0] + shift, p.old.length, ...p.neu); shift += p.neu.length - p.old.length; from = hit[0] + p.old.length;
}
const text = (bom ? BOM : '') + res.join(crlf ? '\r\n' : '\n');
if (dry) { out('DRY', f + ': ' + ps.length + ' pieces found once each; would be put in'); return; }
const tmp = path.join(os.tmpdir(), 'push-mine-w1314-' + process.pid + '.ps1'); fs.writeFileSync(tmp, text);
const c1 = psParse(tmp);
if (!c1.ok) { out('FAIL', 'PowerShell parser of the new text: ' + c1.msg + ' (nothing changed)', 1); return; }
const bk = f + '.w1314-mae'; if (!fs.existsSync(bk)) fs.writeFileSync(bk, curRaw);
fs.writeFileSync(f, text);
const c2 = psParse(f);
if (!c2.ok) { fs.writeFileSync(f, curRaw); out('FAIL', 'PowerShell parser of ' + f + ': ' + c2.msg + ' (the before text is written back)', 1); return; }
out('PUT', f + ': ' + ps.length + ' pieces (copy ' + bk + ')');
