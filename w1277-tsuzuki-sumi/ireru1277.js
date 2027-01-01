#!/usr/bin/env node
// ireru1277.js - paper w1277-tsuzuki-sumi (frame 1277), step 1-3: a frame that came back half done (MARK: TOCHUU) becomes
//   done when its rest paper comes back OWARI.
//   Words of the owner (1-1 14:30): "why is it broken like that?" / "both is both".
//   Before: kakari tochuu (frame 1175) adds the rest paper <name>-tsuzuki-N.md to x.kami; kakari sumi (frame 1226) makes the
//   frame done only when every paper of x.kami is in x.kamiSumi. The paper that came back half done never goes into
//   x.kamiSumi, so the frame stayed not done after its rest paper ended OWARI (1268, 1274).
//   After (one place in tochuu, kakari.js with or without w1271):
//     - the rest paper stands for the paper it continues (the paper named by --moto, when it is a not-done paper of x.kami;
//       with no --moto, the only not-done paper of x.kami): that paper goes into x.kamiSumi (it stays in x.kami, so ireru
//       does not add it again while it still lies in shigoto/) and x.tochuu.kawari names it.
//       When the rest paper ends OWARI, kakari sumi finds nothing left and the frame is done. Other papers of a split frame
//       that are not done keep the frame not done (unchanged).
//     - the paper that came back is taken off x.hashiru; the mark of the machine stays while another paper of the frame still
//       runs on it (as kaesu of frame 1226). Before, the mark was always taken off, so the sumi of that other paper was
//       refused ("not the frame you took") and the frame could never be done.
//     - the third time in a row (temachi) nothing is stood for (the rest paper goes to temachi/, not into x.kami).
//     - toru-na: a rest paper (-tsuzuki-N.md) that lies in shigoto/ but is not in x.kami yet is not taken yet (answer
//       {tsuzukiMada}: no waku, so the runner says no and looks again next run). tochuu puts the paper first and the queue
//       after; a machine that took the paper in between ran it before the queue knew it (12 at once: the rest paper was
//       done before its first paper was stood for, and the frame was left not done; or it was taken again and again).
//   Usage:
//     node ireru1277.js                          -> change ~/.claude/kakari.js
//     node ireru1277.js --file <kakari.js>       -> change that file
//     add --out-dir <dir> to write the changed letters into <dir> (the file is not touched); --dry to only look
//   The anchor must be found once (else "STOP:" and nothing is changed). A copy is kept as <name>.w1277-mae.
//   node --check on the changed letters before writing; if the written file fails node --check, the letters before go back.
//   ASCII only (PowerShell 5.1 can carry it without breaking the letters).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const file = path.resolve(arg('--file') || path.join(os.homedir(), '.claude', 'kakari.js'));
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const MARK = 'w1277';

const EDITS = [
  { // tochuu: the rest paper stands for the paper it continues; the mark stays while another paper of the frame runs
    old: "    x.taken = null;\n" +
         "    if (dir === KAMI_DIR) x.kami = (x.kami || []).concat([name]);\n",
    neu: "    // w1277: the rest paper stands for the paper it continues (--moto, or the only not-done paper): that one goes into\n" +
         "    //   kamiSumi, so the frame is done when the rest paper is. The mark stays while another paper of the frame runs.\n" +
         "    const km0 = x.kami || [], ks0 = x.kamiSumi || [], mi = km0.filter(k => !ks0.includes(k));\n" +
         "    const mt = String(moto || '').replace(/^.*[\\\\/]/, '');\n" +
         "    const kawari = dir !== KAMI_DIR ? '' : (mt ? (mi.includes(mt) ? mt : '') : (mi.length === 1 ? mi[0] : ''));\n" +
         "    x.hashiru = (x.hashiru || []).filter(h => h.kami !== mt && h.kami !== kawari);\n" +
         "    if (!x.hashiru.length) x.taken = null;\n" +
         "    if (dir === KAMI_DIR) x.kami = km0.concat([name]);\n" +
         "    if (kawari) { x.kamiSumi = ks0.filter(k => k !== kawari).concat([kawari]); x.tochuu.kawari = kawari; }\n",
  },
  { // toru-na: a rest paper that lies in shigoto/ but is not in the queue yet (tochuu puts the paper first) is not taken yet
    old: "    if (x.sumi) return Object.assign({ sunda: true }, base);\n",
    neu: "    if (x.sumi) return Object.assign({ sunda: true }, base);\n" +
         "    if (kami && /-tsuzuki-[0-9]+\\.md$/i.test(kami) && !(x.kami || []).includes(kami)) return Object.assign({ tsuzukiMada: kami }, base);   // w1277: tochuu has not put it in x.kami yet\n",
  },
];

function apply(src) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n', L = s => s.replace(/\n/g, eol);
  let t = src;
  for (const [i, e] of EDITS.entries()) {
    const old = L(e.old), n = t.split(old).length - 1;
    if (n !== 1) return { err: 'anchor ' + (i + 1) + ' found ' + n + ' times (must be 1): ' + e.old.trim().slice(0, 70) };
    t = t.split(old).join(L(e.neu));   // split/join: no $& expansion
  }
  return { t };
}
const check = t => {
  const tmp = path.join(os.tmpdir(), 'ireru1277-check.js');   // one fixed name, written over each time (not deleted)
  fs.writeFileSync(tmp, t);
  return cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
};

let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('kakari.js: ' + file + '  sha256 before: ' + sha(src));
if (src.includes('// w1277: the rest paper stands for')) { console.log('ALREADY: kakari.js has the ' + MARK + ' change (not changed)'); process.exit(0); }
if (!src.includes('function tochuu(') || !src.includes('function sumi(st, who, waku, kami)')) stop('kakari.js has no tochuu (frame 1175) or no sumi with kami (frame 1226)');
const r = apply(src); if (r.err) stop(r.err);
const c = check(r.t); if (c.status !== 0) stop('node --check failed on the changed kakari.js: ' + (c.stderr || '').trim().split('\n')[0]);
console.log('kakari.js sha256 after: ' + sha(r.t) + '  (' + EDITS.length + ' anchors, node --check ok)');
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const o = path.join(outDir, path.basename(file)); fs.writeFileSync(o, r.t); console.log('OUT: ' + o); process.exit(0);
}
const bak = file + '.' + MARK + '-mae';
fs.writeFileSync(bak, src);
fs.writeFileSync(file, r.t);
const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (c2.status !== 0) { fs.writeFileSync(file, src); stop('node --check failed on ' + file + ' after writing: the letters before are back'); }
console.log('PUT: ' + file + ' (copy ' + bak + ')');
