#!/usr/bin/env node
// ireru1290.js - paper w1290-shirushi (frame 1290): every frame a machine is doing carries its mark on the queue, with no
//   exception (also after modosu from the box). Owner 1-1 22:16: "mark those too, with no exception" / "with garlic".
//   Why there was no mark: job-sync.js resume (and resume --swap, park, frame-in, ...) never calls kakari.js, and
//   kakari.js modosu / the box / a let-go put taken = null while the work goes on. Frame 1281: modosu 21:35:03,
//   job-sync resume 21:35:38, no toru until 22:24:15 -> 49 minutes without "1" on the panel.
//   Changes (each anchor must be found once):
//     kakari.js (both machines, 4 places): jibunNoShigoto / shirushiTsukeru / shirushi before nobasu; nobasu also marks
//       the frames this machine is doing; the command "shirushi [<frame>|<paper>...]"; module.exports.
//     job-sync.js (the first machine; on a second machine it is left as it is too, it stops there at its head): after an
//       event that leaves the job going (not card-out), "kakari.js shirushi" is started cut loose.
//     nidaime-shigoto.ps1: not changed (it already calls kakari nobasu every 300 s while workers run; kakari reads
//       nidaime-run\ itself).
//   Usage:
//     node ireru1290.js                                    -> change ~/.claude/kakari.js and ~/.claude/job-sync.js
//     node ireru1290.js --file <kakari.js> --js <job-sync.js>
//     --out-dir <dir> writes the changed letters into <dir> (the files are not touched); --dry only looks.
//   No job-sync.js -> only kakari.js ("SKIP job-sync"). Anchors not found once -> "STOP:" and nothing is changed.
//   Copies are kept as <name>.w1290-mae (not written over). node --check on the new letters before writing; a written
//   file that fails node --check is put back. ASCII only (PowerShell 5.1 Out-File -Encoding ascii carries it).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const file = path.resolve(arg('--file') || path.join(os.homedir(), '.claude', 'kakari.js'));
const jsf = arg('--js') ? path.resolve(arg('--js')) : path.join(path.dirname(file), 'job-sync.js');
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const MARK_K = '// w1290 (paper w1290-shirushi', MARK_J = '// w1290 (paper w1290-shirushi)';
const EDITS_K = /*EDITS_K*/;
const EDITS_J = /*EDITS_J*/;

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
const tmpOf = n => path.join(os.tmpdir(), n);   // one fixed name each, written over each time (not deleted)
const checkJs = (t, n) => { const f = tmpOf(n); fs.writeFileSync(f, t); return cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8', timeout: 20000, windowsHide: true }); };
const keep = f => { const b = f + '.w1290-mae'; if (!fs.existsSync(b)) fs.copyFileSync(f, b); return b; };

let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('kakari.js: ' + file + '  sha256 before: ' + sha(src));
let js = null; try { js = fs.readFileSync(jsf, 'utf8'); } catch (e) { js = null; }
if (js != null) console.log('job-sync.js: ' + jsf + '  sha256 before: ' + sha(js)); else console.log('SKIP job-sync: ' + jsf + ' is not there (only kakari.js)');
const kHas = src.includes(MARK_K), jHas = js != null && js.includes(MARK_J);
if (kHas && (js == null || jHas)) { console.log('ALREADY: w1290 is in (not changed)'); process.exit(0); }
let kNew = null, jNew = null;
if (!kHas) {
  if (!src.includes('const hashiruTasu = ') || !src.includes('function kirokuKaku(') || !src.includes('const wakuOfKami = ')) stop('kakari.js has no hashiruTasu (frame 1226) / kirokuKaku / wakuOfKami');
  const r = apply(src, EDITS_K); if (r.err) stop('kakari.js ' + r.err);
  const c = checkJs(r.t, 'ireru1290-check-k.js'); if (c.status !== 0) stop('node --check fails on the new kakari.js: ' + (c.stderr || '').slice(0, 300));
  kNew = r.t;
}
if (js != null && !jHas) {
  if (!js.includes('const MUT = [')) stop('job-sync.js has no MUT list');
  const r = apply(js, EDITS_J); if (r.err) stop('job-sync.js ' + r.err);
  const c = checkJs(r.t, 'ireru1290-check-j.js'); if (c.status !== 0) stop('node --check fails on the new job-sync.js: ' + (c.stderr || '').slice(0, 300));
  jNew = r.t;
}
if (kNew) console.log('kakari.js sha256 after: ' + sha(kNew) + ' (4 anchors, node --check ok)');
if (jNew) console.log('job-sync.js sha256 after: ' + sha(jNew) + ' (1 anchor, node --check ok)');
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  if (kNew) fs.writeFileSync(path.join(outDir, 'kakari.js'), kNew);
  if (jNew) fs.writeFileSync(path.join(outDir, 'job-sync.js'), jNew);
  console.log('OUT: written into ' + outDir + ' (the files are not touched)'); process.exit(0);
}
const put = (f, o, n) => {
  console.log('kept: ' + keep(f));
  fs.writeFileSync(f, n);
  const c = cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8', timeout: 20000, windowsHide: true });
  if (c.status !== 0) { fs.writeFileSync(f, o); stop('the written ' + path.basename(f) + ' failed node --check: the letters before are back'); }
};
if (kNew) put(file, src, kNew);
if (jNew) put(jsf, js, jNew);
console.log('PUT: w1290 is in' + (kNew ? ' (kakari.js)' : '') + (jNew ? ' (job-sync.js)' : ''));
