#!/usr/bin/env node
// ireru1265.js - paper w1265-zenbu-miru (frame 1265): when a machine takes work it looks at the whole queue.
//   Before: the last tier (saigo, tier -1) was not taken while ANY other frame was left (saigoMae counted every
//   frame that is not done), so a frame only the other machine can do (1263: its script is only on the first
//   machine) kept this machine from the last tier: 0 jobs taken and the hands idle.
//   After (kakari.js saigoMaeMiru): the frames that keep the last tier waiting are only those this machine could
//   still do or is doing. Not counted: a frame this machine cannot do (yarenai: a path of its paper is not on
//   this machine), a frame not taken whose paper is not in shigoto/ (kamiNai), a frame taken by the other machine
//   that this machine cannot do (or whose paper is not in shigoto/). Still counted: this machine's own work in progress, a frame it can do, a paper
//   that cannot be read now (yomenai). So toru / toru-na go down the tiers, skipping what this machine cannot do,
//   to the bottom tier; when nothing is left that it can do, they give 0 (nashi) until the next frame comes.
//   nidaime-shigoto.ps1 Get-NoToru (the pool's count of waiting papers) uses the same saigoMaeMiru.
//   The change is put in by anchored replacement (each anchor must be found exactly once).
//   Usage:
//     node ireru1265.js                                   -> change ~/.claude/kakari.js and ~/.claude/nidaime-shigoto.ps1
//     node ireru1265.js --file <kakari.js> [--ps1 <ps1>]   -> change those files
//     add --out-dir <dir> to write the changed letters into <dir> (the files are not touched); --dry to only look
//   kakari.js must take the change (else "STOP:" and nothing is changed). nidaime-shigoto.ps1 is changed only
//   when it is there and its anchors are found once each ("SKIP ps1:" otherwise; kakari.js alone is enough for toru).
//   Copies kept as <name>.w1265-mae. node --check on kakari.js; if it fails after writing, the letters before go back.
//   ASCII only (PowerShell 5.1 can carry it without breaking the letters).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const home = path.join(os.homedir(), '.claude');
const file = path.resolve(arg('--file') || path.join(home, 'kakari.js'));
const ps1 = arg('--ps1') ? path.resolve(arg('--ps1')) : arg('--file') ? '' : path.join(home, 'nidaime-shigoto.ps1');
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const MARK = 'w1265';

const K_EDITS = [
  { // toraNai takes the queue view (st, cache) so the last tier is judged by what this machine can do
    old: "const toraNai = (x, who, d) => !!x.temachi",
    neu: "const toraNai = (x, who, d, mi) => !!x.temachi   // w1265: mi = { st, cache } -> saigoMaeMiru (what this machine can do)",
  },
  {
    old: "  || (tierOf(x) === SAIGO && !!d && saigoMae(d, who, x).length > 0);",
    neu: "  || (tierOf(x) === SAIGO && !!d && (mi ? saigoMaeMiru(mi.st, mi.cache, d, who) : saigoMae(d, who, x)).length > 0);",
  },
  { // the new function (before kamiMiru)
    old: "function kamiMiru(st, waku, opt) {",
    neu: "// w1265 (paper w1265-zenbu-miru): look at the whole queue. The frames before the last tier that keep it waiting are only\n" +
         "//   those this machine could still do or is doing. Not counted: a frame this machine cannot do (yarenai), a frame\n" +
         "//   whose paper is not in shigoto/ (kamiNai), a frame taken by the other machine that this machine cannot do.\n" +
         "//   Counted: own work in progress, a frame this machine can do, a paper that cannot be read now (yomenai).\n" +
         "function saigoMaeMiru(st, cache, d, who) {\n" +
         "  const out = [];\n" +
         "  for (const y of d.items) {\n" +
         "    if (tierOf(y) === SAIGO || y.sumi || y.temachi) continue;\n" +
         "    if (y.taken && y.taken.by === who) { out.push(y.waku); continue; }   // own work in progress: the last tier waits (w1176)\n" +
         "    const v = yareruMiru(st, cache, y, who, '');\n" +
         "    if (!v.ok && v.nai) continue;                  // this machine cannot do it\n" +
         "    if (!v.ok && v.kamiNai) continue;              // its paper is not in shigoto/: not taken here\n" +
         "    out.push(y.waku);\n" +
         "  }\n" +
         "  return out;\n" +
         "}\n" +
         "function kamiMiru(st, waku, opt) {",
  },
  { // toru: every frame is looked at with the queue view
    old: "      if (x.taken || x.sumi || tierOf(x) >= 3 || toraNai(x, who, d)) continue;",
    neu: "      if (x.taken || x.sumi || tierOf(x) >= 3 || toraNai(x, who, d, { st, cache })) continue;   // w1265",
  },
  { // toru-na
    old: "if (tierOf(x) === SAIGO) { const mae = saigoMae(d, who, x); if (mae.length)",
    neu: "if (tierOf(x) === SAIGO) { const mae = saigoMaeMiru(st, cache, d, who); if (mae.length)",
  },
  {
    old: "module.exports = { ageru, saigoMae, ",
    neu: "module.exports = { ageru, saigoMae, saigoMaeMiru, ",
  },
];
const P_EDITS = [
  {
    old: "  $nt17 = \"const dd=",
    neu: "  # w1265: the last tier (t(x)===-1) waits only for what this machine can do (kakari.js saigoMaeMiru, maeN below)\n  $nt17 = \"const dd=",
  },
  {
    old: "\"const kire=nowS-ikiI>3600;\" +",
    neu: "\"const kire=nowS-ikiI>3600;\" +\n" +
         "    \"let maeC=null;const maeN=()=>{if(maeC===null)maeC=K.saigoMaeMiru?K.saigoMaeMiru(st,new Map(),dd,'nidaime').length:its.filter(y=>t(y)!==-1&&!y.sumi&&!y.temachi).length;return maeC;};\" +",
  },
  {
    old: "\"if(t(x)===-1&&its.filter(y=>t(y)!==-1&&!y.sumi&&!y.temachi).length>0)return true;\" +",
    neu: "\"if(t(x)===-1&&maeN()>0)return true;\" +",
  },
];

function apply(src, edits, what) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  let t = src;
  for (const [i, e] of edits.entries()) {
    const n = t.split(e.old).length - 1;
    if (n !== 1) return { err: what + ' anchor ' + (i + 1) + ' found ' + n + ' times (must be 1): ' + e.old.trim().slice(0, 70) };
    t = t.split(e.old).join(e.neu.replace(/\n/g, eol));   // split/join: no $& expansion
  }
  return { t };
}
const check = (t, ext) => {
  const tmp = path.join(os.tmpdir(), 'ireru1265-check' + ext);   // one fixed name, written over each time (not deleted)
  fs.writeFileSync(tmp, t);
  return cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: 20000, windowsHide: true });
};

let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('kakari.js: ' + file + '  sha256 before: ' + sha(src));
let kNew = null;
if (src.includes('function saigoMaeMiru(')) console.log('ALREADY: kakari.js has the w1265 change (not changed)');
else {
  const r = apply(src, K_EDITS, 'kakari.js'); if (r.err) stop(r.err);
  const c = check(r.t, '.js'); if (c.status !== 0) stop('node --check failed on the changed kakari.js: ' + (c.stderr || '').trim().split('\n')[0]);
  kNew = r.t; console.log('kakari.js sha256 after: ' + sha(kNew) + '  (' + K_EDITS.length + ' anchors, node --check ok)');
}
let pSrc = null, pNew = null;
if (ps1 && fs.existsSync(ps1)) {
  pSrc = fs.readFileSync(ps1, 'utf8');
  console.log('ps1: ' + ps1 + '  sha256 before: ' + sha(pSrc));
  if (pSrc.includes('maeN()')) console.log('ALREADY: ps1 has the w1265 change (not changed)');
  else { const r = apply(pSrc, P_EDITS, 'ps1'); if (r.err) console.log('SKIP ps1: ' + r.err); else { pNew = r.t; console.log('ps1 sha256 after: ' + sha(pNew) + '  (' + P_EDITS.length + ' anchors)'); } }
} else console.log('SKIP ps1: not there (' + ps1 + ')');
if (!kNew && !pNew) { console.log('ALREADY: nothing to change'); process.exit(0); }
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  if (kNew) { fs.writeFileSync(path.join(outDir, path.basename(file)), kNew); console.log('WROTE: ' + path.join(outDir, path.basename(file))); }
  if (pNew) { fs.writeFileSync(path.join(outDir, path.basename(ps1)), pNew); console.log('WROTE: ' + path.join(outDir, path.basename(ps1))); }
  process.exit(0);
}
const put = (f, before, after) => {
  const bak = f + '.' + MARK + '-mae';
  if (!fs.existsSync(bak)) fs.copyFileSync(f, bak);
  else if (sha(fs.readFileSync(bak, 'utf8')) !== sha(before)) stop(bak + ' is there already with other letters (not overwritten)');
  fs.writeFileSync(f, after); return bak;
};
if (kNew) {
  const bak = put(file, src, kNew);
  const c2 = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
  if (c2.status !== 0) { fs.copyFileSync(bak, file); stop('node --check failed after writing: put the letters before back'); }
  console.log('PUT: ' + file + ' (letters before kept in ' + bak + ')');
}
if (pNew) { const bak = put(ps1, pSrc, pNew); console.log('PUT: ' + ps1 + ' (letters before kept in ' + bak + ')'); }
