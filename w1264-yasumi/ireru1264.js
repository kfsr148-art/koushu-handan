#!/usr/bin/env node
// ireru1264.js - paper w1264-yasumi (frame 1264): a frame whose paper is not in shigoto/ (for example it was moved to
//   shigoto-yasumi/) is not taken by toru / toru-na; it is left in the queue with no mark.
//   The change is put in by anchored replacement (each anchor must be found exactly once), so it works on both
//   machines' kakari.js even when their letters differ elsewhere (the first machine has 1182 / 1226 / 1255 too).
//   Usage:
//     node ireru1264.js                      -> change ~/.claude/kakari.js (copy kept as kakari.js.w1264-mae)
//     node ireru1264.js --file <path>        -> change that file
//     node ireru1264.js --file <a> --out <b> -> read a, write the changed letters to b (a is not touched)
//     add --dry to only look (nothing written)
//   Stops with "STOP:" and changes nothing when an anchor is missing or found twice, or node --check fails.
//   ASCII only (PowerShell 5.1 can carry it without breaking the letters).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const file = path.resolve(arg('--file') || path.join(os.homedir(), '.claude', 'kakari.js'));
const out = arg('--out') ? path.resolve(arg('--out')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };

const MARK = '// w1264:';
const EDITS = [
  { // kamiYomi: a paper that is not in shigoto/ reads as false (no longer as '' = a paper with no paths)
    old: "  let t; try { const g = st.get(KAMI_DIR + '/' + k); t = g ? g.text : ''; } catch (e) { t = null; }",
    neu: "  let t; try { const g = st.get(KAMI_DIR + '/' + k); t = g ? g.text : false; } catch (e) { t = null; }   // w1264: not in shigoto/ -> false (not taken)",
  },
  { // yareruMiru: papers not in shigoto/ are put aside; when no paper of the frame is in shigoto/, it is not taken
    old: "  for (const k of ks) { const t = kamiYomi(st, cache, k); if (t == null) return { ok: false, yomenai: k }; texts.push(t); }",
    neu: "  const kamiNai = [];   // w1264: papers of this frame that are not in shigoto/ (moved to shigoto-yasumi/ and so on)\n" +
         "  for (const k of ks) { const t = kamiYomi(st, cache, k); if (t == null) return { ok: false, yomenai: k }; if (t === false) { kamiNai.push(k); continue; } texts.push(t); }\n" +
         "  if (!texts.length) return { ok: false, kamiNai };   // w1264: no paper in shigoto/ -> left in the queue with no mark",
  },
  { // toru: keep the list of frames left because their paper is not in shigoto/
    old: "let top = null, ikka = null; const yarenai = [], yomenai = [];",
    neu: "let top = null, ikka = null; const yarenai = [], yomenai = [], kamiNai = [];   // w1264: kamiNai",
  },
  {
    old: "      if (y.yomenai) { yomenai.push(x.waku); continue; }",
    neu: "      if (y.kamiNai) { kamiNai.push(x.waku); continue; }   // w1264: the paper is not in shigoto/: no mark, no note, next frame\n" +
         "      if (y.yomenai) { yomenai.push(x.waku); continue; }",
  },
  {
    old: "    if (yomenai.length) base.yomenai = yomenai;",
    neu: "    if (yomenai.length) base.yomenai = yomenai;\n    if (kamiNai.length) base.kamiNai = kamiNai;   // w1264",
  },
  { // toru-na, a second paper of a frame this machine holds
    old: "      if (y1.yomenai) return Object.assign({ yomenai: kami }, base);",
    neu: "      if (y1.yomenai) return Object.assign({ yomenai: kami }, base);\n      if (y1.kamiNai) return Object.assign({ kamiNai: y1.kamiNai }, base);   // w1264",
  },
  { // toru-na, a frame with no mark
    old: "    if (y.yomenai) return Object.assign({ yomenai: y.yomenai }, base);",
    neu: "    if (y.yomenai) return Object.assign({ yomenai: y.yomenai }, base);\n    if (y.kamiNai) return Object.assign({ kamiNai: y.kamiNai }, base);   // w1264: the paper is not in shigoto/: not taken",
  },
];

let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('file: ' + file + '  sha256 before: ' + sha(src));
if (src.includes(MARK)) { console.log('ALREADY: the w1264 change is in already (nothing changed)'); process.exit(0); }
const eol = src.includes('\r\n') ? '\r\n' : '\n';
let t = src;
for (const [i, e] of EDITS.entries()) {
  const n = t.split(e.old).length - 1;
  if (n !== 1) stop('anchor ' + (i + 1) + ' found ' + n + ' times (must be 1): ' + e.old.trim().slice(0, 70));
  t = t.split(e.old).join(e.neu.replace(/\n/g, eol));   // split/join: no $& expansion
}
// check the letters before writing them
const tmp = path.join(os.tmpdir(), 'ireru1264-check.js');   // one fixed name, written over each time (not deleted)
fs.writeFileSync(tmp, t);
const c = cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c.status !== 0) stop('node --check failed on the changed letters: ' + (c.stderr || '').trim().split('\n')[0]);
console.log('sha256 after:  ' + sha(t) + '  (7 anchors changed, node --check ok)');
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (out) { fs.writeFileSync(out, t); console.log('WROTE: ' + out); process.exit(0); }
const bak = file + '.w1264-mae';
if (!fs.existsSync(bak)) fs.copyFileSync(file, bak);
else if (sha(fs.readFileSync(bak, 'utf8')) !== sha(src)) stop(bak + ' is there already with other letters (not overwritten)');
fs.writeFileSync(file, t);
const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c2.status !== 0) { fs.copyFileSync(bak, file); stop('node --check failed after writing: put the letters before back'); }
console.log('PUT: ' + file + ' (letters before kept in ' + bak + ')');
