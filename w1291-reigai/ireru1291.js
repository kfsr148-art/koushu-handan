#!/usr/bin/env node
// ireru1291.js - paper w1291-reigai (frame 1291): two exceptions out of kakari.js (the shared queue), on both machines.
//   1. A stalled frame goes into the box on every tier (tomariOtosu kept tier 3 out; toru-na kept tier 3 out of the
//      box when neither machine can do it). The top-tier flag does not stay on a frame in the box (it goes to the next
//      top-tier frame, or down); modosu of a top-tier frame raises it again when none is up (the same as ireru).
//   2. A frame whose paper names a path neither machine has is not taken as "a thing to make" (yareruOf ikkaNai):
//      it is not taken and goes into the box (hakoE); yarenaiIma has no such exception either.
//   Owner 1-1: "it is not only mashimashi ... leave it in the box and go on with the others" / "no exceptions".
//   Usage:
//     node ireru1291.js                 -> change ~/.claude/kakari.js
//     node ireru1291.js --file <kakari.js>
//     --out-dir <dir> writes the changed letters into <dir> (the file is not touched); --dry only looks.
//   Anchors not found once -> "STOP:" and nothing is changed. The copy is kept as kakari.js.w1291-mae (not written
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
const MARK = '// w1291: every tier goes into the box';
const EDITS = [
  { old: "    if (x.sumi || x.tomariOchi || tierOf(x) >= 3 || !tn[String(Number(x.waku))]) continue;\n",
    neu: "    if (x.sumi || x.tomariOchi || !tn[String(Number(x.waku))]) continue;   // w1291: every tier goes into the box (no tier kept out)\n" },
  { old: "//   A frame the other machine holds is left to that machine. Tier 3 stays. A frame put back by modosu (tomariOchi) is not dropped again.\n",
    neu: "//   A frame the other machine holds is left to that machine. Every tier goes (w1291). A frame put back by modosu (tomariOchi) is not dropped again.\n" },
  { old: "    if (!y.ok && y.hakoE && tierOf(x) < 3) {",
    neu: "    if (!y.ok && y.hakoE) {   /* w1291: every tier */" },
  { old: "  x.taken = null; x.hakoIri = { at: nowS(), by: who };\n",
    neu: "  x.taken = null; x.hakoIri = { at: nowS(), by: who };\n  if (hataOf(d) === String(x.waku)) d.saisaki = tsugiSaisaki(d);   // w1291: the flag goes to the next top-tier frame (or down)\n" },
  { old: "    d.items.push(h);\n    hakoKazu(d, 'modoshi');\n",
    neu: "    d.items.push(h);\n    if (tierOf(h) === 3 && !d.saisaki) d.saisaki = { waku: w, at: nowS() };   // w1291: the same as ireru\n    hakoKazu(d, 'modoshi');\n" },
  { old: "  if (h && Array.isArray(h.nai) && naiA.every(p => h.nai.includes(p))) return { ok: true, ikkaNai: naiA };\n",
    neu: "  if (h && Array.isArray(h.nai) && naiA.every(p => h.nai.includes(p))) return { ok: false, nai: naiA, hakoE: true };   // w1291: neither machine has it -> not taken, into the box\n" },
  { old: "  if (h && Array.isArray(h.nai) && (c.nai || []).every(p => h.nai.includes(p))) return false;\n",
    neu: "  // w1291: no exception when the other machine lacks the same paths (that frame goes into the box, it is not taken)\n" },
  { old: "//        \u3069\u3061\u3089\u306e\u53f0\u306b\u3082\u7121\u3044\uff1d\u3053\u308c\u304b\u3089\u4f5c\u308b\u7269\u306a\u306e\u3067\u3001\u3084\u308c\u308b\u4ed5\u4e8b\u3068\u3057\u3066\u53d6\u308b\u3002\u7d19\u304c\u8aad\u3081\u306a\u3044\u6642\u306f\u53d6\u3089\u306a\u3044\uff08\u6b21\u306e\u56de\u308a\u3067\u898b\u76f4\u3059\uff09\u3002\n",
    neu: "//        \u3069\u3061\u3089\u306e\u53f0\u306b\u3082\u7121\u3044\u4ed5\u4e8b\u3082\u53d6\u3089\u306a\u3044\uff08w1291\uff1a\u4f8b\u5916\u306f\u7121\u3057\u30fb\u7bb1\u306b\u79fb\u3059\uff09\u3002\u7d19\u304c\u8aad\u3081\u306a\u3044\u6642\u306f\u53d6\u3089\u306a\u3044\uff08\u6b21\u306e\u56de\u308a\u3067\u898b\u76f4\u3059\uff09\u3002\n" },
  { old: "//   \u3082\u3046\u4e00\u53f0\u306e\u63a7\u3048\uff08x.yarenai[\u3082\u3046\u4e00\u53f0].nai\uff09\u306b\u3001\u3053\u306e\u53f0\u306e\u7121\u3044\u9053\u304c\u5168\u90e8\u5165\u3063\u3066\u3044\u308c\u3070\u3001\u3069\u3061\u3089\u306e\u53f0\u306b\u3082\u7121\u3044\uff1d\u3053\u308c\u304b\u3089\u4f5c\u308b\u7269\u306a\u306e\u3067 ok\uff08ikkaNai\uff09\u3002\n",
    neu: "//   \u3082\u3046\u4e00\u53f0\u306e\u63a7\u3048\uff08x.yarenai[\u3082\u3046\u4e00\u53f0].nai\uff09\u306b\u3001\u3053\u306e\u53f0\u306e\u7121\u3044\u9053\u304c\u5168\u90e8\u5165\u3063\u3066\u3044\u308c\u3070\u3001\u3069\u3061\u3089\u306e\u53f0\u306b\u3082\u7121\u3044\u306e\u3067\u53d6\u3089\u305a\u7bb1\u3078\uff08hakoE\u30fbw1291\uff09\u3002\n" }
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
if (src.includes(MARK)) { console.log('ALREADY: w1291 is in (not changed)'); process.exit(0); }
if (!src.includes('function tomariOtosu(') || !src.includes('function hakoIreru(') || !src.includes('const tsugiSaisaki = ')) stop('kakari.js has no tomariOtosu (w1271) / hakoIreru (w1270) / tsugiSaisaki');
const r = apply(src, EDITS); if (r.err) stop('kakari.js ' + r.err);
const tmp = path.join(os.tmpdir(), 'ireru1291-check.js'); fs.writeFileSync(tmp, r.t);
const c = cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c.status !== 0) stop('node --check fails on the new kakari.js: ' + (c.stderr || '').slice(0, 300));
console.log('kakari.js sha256 after: ' + sha(r.t) + ' (' + EDITS.length + ' anchors, node --check ok)');
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, 'kakari.js'), r.t); console.log('OUT: written into ' + outDir + ' (the file is not touched)'); process.exit(0); }
const b = file + '.w1291-mae'; if (!fs.existsSync(b)) fs.copyFileSync(file, b); console.log('kept: ' + b);
fs.writeFileSync(file, r.t);
const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c2.status !== 0) { fs.writeFileSync(file, src); stop('the written kakari.js failed node --check: the letters before are back'); }
console.log('PUT: w1291 is in (kakari.js)');
