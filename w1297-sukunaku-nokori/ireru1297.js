#!/usr/bin/env node
// ireru1297.js - paper w1297-sukunaku-nokori (frame 1297): put the line-606 fix of frame 1295 into kakari.js.
//   kakari.js toru-bubun gave a frame's parts (bubun) only while that frame had the flag (saisaki); with no flag up it
//   refused every frame ("hata !== String(waku)" is true when hata is null). The owner's words are only about the time
//   the flag is up ("other frames, even if free, must not be put in"); "not even with no flag" had no source in them and
//   was taken out in frame 1295: with no flag, any frame's part is given. While the flag is up nothing changes.
//   The change: the comment line above it (two lines now) and "if (hata && hata !== String(waku))". Nothing else.
//   Usage:
//     node ireru1297.js                 -> change ~/.claude/kakari.js
//     node ireru1297.js --file <kakari.js>
//     --out-dir <dir> writes the changed letters into <dir> (the file is not touched); --dry only looks.
//   The anchor not found once -> "STOP:" and nothing is changed. The copy is kept as kakari.js.w1297-mae (not written
//   over). node --check on the new letters before writing; a written file that fails node --check is put back.
//   ASCII only (PowerShell 5.1 Out-File -Encoding ascii carries it).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const file = path.resolve(arg('--file') || path.join(os.homedir(), '.claude', 'kakari.js'));
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const EDITS = [
  { old: "    // \u67a0 1166 \u8db3\u3057 2\uff1a\u90e8\u306f\u65d7\u306e\u7acb\u3063\u3066\u3044\u308b\u67a0\u306e\u7269\u3060\u3051\u6e21\u3059\uff08\u307b\u304b\u306e\u67a0\u306e\u90e8\u306f\u3001\u65d7\u306e\u9593\u3082\u65d7\u306e\u7121\u3044\u6642\u3082\u6e21\u3055\u306a\u3044\uff09\n    const hata = hataOf(d);\n    if (hata !== String(waku)) { if (hata) kotowariKaku(String(waku), hata); return { kakanai: true, dame: true, tomare: !!hata, saisaki: hata, why: hata ? '\u6700\u512a\u5148\u306f ' + hata : '\u65d7\u306e\u7acb\u3063\u3066\u3044\u308b\u67a0\u3067\u306f\u306a\u3044' }; }\n",
    neu: "    // \u67a0 1166 \u8db3\u3057 2\uff1a\u65d7\u306e\u9593\u306f\u3001\u65d7\u306e\u7acb\u3063\u3066\u3044\u308b\u67a0\u306e\u90e8\u3060\u3051\u6e21\u3059\uff08\u672c\u4eba\u300c\u4ed6\u306e\u67a0\u304c\u7a7a\u3044\u3066\u3066\u3082\u5165\u308c\u3061\u3083\u30c0\u30e1\u300d\uff09\u3002\n    //   \u67a0 1295\uff1a\u300c\u65d7\u306e\u7121\u3044\u6642\u3082\u6e21\u3055\u306a\u3044\u300d\u306f\u672c\u4eba\u306e\u8a00\u8449\u306b\u5143\u304c\u7121\u3044\u306e\u3067\u5916\u3057\u305f\uff08\u65d7\u306e\u7121\u3044\u6642\u306f\u3001\u3069\u306e\u67a0\u306e\u90e8\u3082\u6e21\u3059\uff09\u3002\u524d\u306e\u5b57\u306f kakari.js.bak-w1295\n    const hata = hataOf(d);\n    if (hata && hata !== String(waku)) { if (hata) kotowariKaku(String(waku), hata); return { kakanai: true, dame: true, tomare: !!hata, saisaki: hata, why: hata ? '\u6700\u512a\u5148\u306f ' + hata : '\u65d7\u306e\u7acb\u3063\u3066\u3044\u308b\u67a0\u3067\u306f\u306a\u3044' }; }\n" }
];

function apply(src, edits) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n', L = s => s.replace(/\n/g, eol);
  let t = src;
  for (const [i, e] of edits.entries()) {
    const old = L(e.old), n = t.split(old).length - 1;
    if (n !== 1) return { err: 'anchor ' + (i + 1) + ' found ' + n + ' times (must be 1): ' + e.old.trim().slice(0, 70) };
    t = t.split(old).join(L(e.neu));   // split/join: no $& expansion
  }
  return { t };
}
let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('kakari.js: ' + file + '  sha256 before: ' + sha(src));
const eol0 = src.includes('\r\n') ? '\r\n' : '\n';
const inN = src.split(EDITS[0].neu.replace(/\n/g, eol0)).length - 1;
if (inN === 1) { console.log('ALREADY: w1297 (the line-606 fix of frame 1295) is in (not changed)'); process.exit(0); }
if (inN > 1) stop('the new letters are found ' + inN + ' times (must be 0 or 1)');
if (!src.includes('function toruBubun(st, who, waku) {')) stop('kakari.js has no toruBubun');
const r = apply(src, EDITS); if (r.err) stop('kakari.js ' + r.err);
const tmp = path.join(os.tmpdir(), 'ireru1297-check.js'); fs.writeFileSync(tmp, r.t);
const c = cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c.status !== 0) stop('node --check fails on the new kakari.js: ' + (c.stderr || '').slice(0, 300));
console.log('kakari.js sha256 after: ' + sha(r.t) + ' (' + EDITS.length + ' anchor, node --check ok)');
if (dry) { console.log('DRY: nothing written (PUT would be done)'); process.exit(0); }
if (outDir) { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, 'kakari.js'), r.t); console.log('OUT: written into ' + outDir + ' (the file is not touched)'); process.exit(0); }
const b = file + '.w1297-mae'; if (!fs.existsSync(b)) fs.copyFileSync(file, b); console.log('kept: ' + b);
fs.writeFileSync(file, r.t);
const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c2.status !== 0) { fs.writeFileSync(file, src); stop('the written kakari.js failed node --check: the letters before are back'); }
console.log('PUT: w1297 is in (kakari.js)');
