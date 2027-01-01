#!/usr/bin/env node
// ireru1294.js - paper w1294-surechigai (frame 1294): a rest paper is not lost when a frame is let go just before a restart.
//   kakari.js tochuu refused "not my frame" when the mark had been let go (tebanasu / the restart path) while the worker
//   ran: the rest paper was never put and the paper that came back half done never went into kamiSumi (its answer lies in
//   kekka/, so no runner takes it again) -> the frame stayed in the queue for good (frame 1178, 1-1 21:45:52 / 21:46:12).
//   Now tochuu also takes the answer when the frame has no mark and nothing running and --moto is a not-done paper of it;
//   sumi --kami <paper> (MARK: OWARI) the same, so the frame is done when every paper has come back.
//   A frame taken again since (by either machine) is refused as before. Nothing else changes.
//   Owner 1-2 04:47-04:49: "make it not happen", "try it with the other parts and fix it when they do not clash".
//   Usage:
//     node ireru1294.js                 -> change ~/.claude/kakari.js
//     node ireru1294.js --file <kakari.js>
//     --out-dir <dir> writes the changed letters into <dir> (the file is not touched); --dry only looks.
//   Anchors not found once -> "STOP:" and nothing is changed. The copy is kept as kakari.js.w1294-mae (not written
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
const MARK = '// w1294: a frame let go';
const EDITS = [
  { old: "function tochuu(st, who, waku, kamiPath, moto) {\n",
    neu: "// w1294: a frame let go (tebanasu / the restart: no mark, nothing running) while a worker ran its paper --moto: that worker's\n//   rest paper is still put and --moto goes into kamiSumi (the paper has its answer in kekka/ and is not taken again);\n//   sumi <frame> --kami <paper> (MARK: OWARI) the same. The frame is done when all its papers are (w1226).\n//   A frame taken since (by either machine) is not this worker's: refused as before.\nconst tochuuNushi = (x, who, moto) => { if (x.taken) return x.taken.by === who; const mt = String(moto || '').replace(/^.*[\\\\/]/, ''); return !!mt && (x.kami || []).includes(mt) && !(x.kamiSumi || []).includes(mt) && !(x.hashiru || []).length; };\nfunction tochuu(st, who, waku, kamiPath, moto) {\n" },
  { old: "  if (!x0 || x0.sumi || !x0.taken || x0.taken.by !== who) return { dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044' };\n",
    neu: "  if (!x0 || x0.sumi || !tochuuNushi(x0, who, moto)) return { dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044' };   // w1294\n" },
  { old: "    if (!x || x.sumi || !x.taken || x.taken.by !== who) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044\uff08\u7d19\u306f ' + dir",
    neu: "    if (!x || x.sumi || !tochuuNushi(x, who, moto)) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044\uff08\u7d19\u306f ' + dir" },
  { old: "    if (!x || !x.taken || x.taken.by !== who) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u3063\u305f\u67a0\u3067\u306f\u306a\u3044' };\n",
    neu: "    if (!x || !(x.taken ? x.taken.by === who : kami && tochuuNushi(x, who, kami))) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u3063\u305f\u67a0\u3067\u306f\u306a\u3044' };   // w1294: also a paper of a frame let go while it ran\n" }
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
if (src.includes(MARK)) { console.log('ALREADY: w1294 is in (not changed)'); process.exit(0); }
if (!src.includes('// w1277: the rest paper stands for the paper it continues')) stop('kakari.js has no w1277 (tochuu kawari): put w1277-tsuzuki-sumi/ireru1277.js in first');
const r = apply(src, EDITS); if (r.err) stop('kakari.js ' + r.err);
const tmp = path.join(os.tmpdir(), 'ireru1294-check.js'); fs.writeFileSync(tmp, r.t);
const c = cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c.status !== 0) stop('node --check fails on the new kakari.js: ' + (c.stderr || '').slice(0, 300));
console.log('kakari.js sha256 after: ' + sha(r.t) + ' (' + EDITS.length + ' anchors, node --check ok)');
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, 'kakari.js'), r.t); console.log('OUT: written into ' + outDir + ' (the file is not touched)'); process.exit(0); }
const b = file + '.w1294-mae'; if (!fs.existsSync(b)) fs.copyFileSync(file, b); console.log('kept: ' + b);
fs.writeFileSync(file, r.t);
const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c2.status !== 0) { fs.writeFileSync(file, src); stop('the written kakari.js failed node --check: the letters before are back'); }
console.log('PUT: w1294 is in (kakari.js)');
