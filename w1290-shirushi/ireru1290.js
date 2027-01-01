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
const EDITS_K = [
  { old: "function nobasu(st, who) {\n",
    neu: "// w1290 (paper w1290-shirushi, owner 1-1 22:16 \"mark those too, with no exception\"): every frame a machine is doing\n//   carries its mark (taken {by: that machine}) on the queue, also after modosu / the box / a mark taken off while the\n//   work goes on. (Frame 1281: modosu 21:35:03 put taken = null; the first machine went on at 21:35:38 with job-sync\n//   resume, which never calls kakari -> no mark and no \"1\" on the panel until a hand-typed toru at 22:24:15.)\n//   What this machine is doing (jibunNoShigoto, read only, in KAKARI_JIBUN_DIR or the folder of kakari.js):\n//     job-steps.txt (the window of the first machine): the frame of the line \"\\u4ed5\\u4e8b: \\u67a0 N\" while a step row not [x]\n//       is left, and the frames (\"\\u67a0 N\") of the helper rows \"\\u50cd\\u304d: ...|\\u8d70|...\" started within 3 hours.\n//     nidaime-run/<paper>.txt (the runs of the second machine): a paper whose pid is alive -> its frame (w<4>-) and the paper.\n//   shirushiTsukeru marks those frames that are in the queue (items), not done, not on tier 3 (the tier of both machines)\n//   and not taken by the other machine (never two marks; the sha of kawaru keeps two writers apart): one kiroku row\n//   {ji: 'toru', tsuzuki: 1}. A paper of the second machine goes into hashiru. Nothing else changes.\n//   Called by nobasu (both machines renew their alive stamp with it while they work) and by the command shirushi\n//   (job-sync.js starts it cut loose after its events: resume, resume --swap, park, frame-in, hataraki, step-done ...).\nconst JIBUN_HASHIRU_S = 3 * 3600;\nfunction jibunNoShigoto(dir) {\n  const D = dir || process.env.KAKARI_JIBUN_DIR || __dirname, o = [], t = nowS();\n  let js = null; try { js = fs.readFileSync(path.join(D, 'job-steps.txt'), 'utf8'); } catch (e) { js = null; }\n  if (js) {\n    const ls = js.split(/\\r?\\n/), m = /^\\uFEFF?\\u4ed5\\u4e8b:[ \\t]*\\u67a0[ \\u3000]*([0-9]{1,5})(?![0-9])/.exec(ls[0] || '') || /^\\u4ed5\\u4e8b:[ \\t]*\\u67a0[ \\u3000]*([0-9]{1,5})(?![0-9])/m.exec(js);\n    if (m && ls.some(l => /^\\[([^\\]]*)\\]/.test(l) && !/^\\[x\\]/.test(l))) o.push({ waku: String(Number(m[1])), from: 'job' });\n    for (const l of ls) {\n      if (!/^\\u50cd\\u304d:/.test(l)) continue;\n      const f = l.replace(/^\\u50cd\\u304d:[ \\t]*/, '').split('\\uff5c');\n      if (f[5] !== '\\u8d70') continue;\n      const s = Date.parse(String(f[7] || '').trim().replace(' ', 'T'));\n      if (!(s > 0) || t - Math.floor(s / 1000) > JIBUN_HASHIRU_S) continue;\n      const w = /\\u67a0[ \\u3000]*([0-9]{1,5})(?![0-9])/.exec(String(f[2] || ''));\n      if (w) o.push({ waku: String(Number(w[1])), from: 'hataraki' });\n    }\n  }\n  let rn = []; try { rn = fs.readdirSync(path.join(D, 'nidaime-run')).filter(n => /\\.txt$/i.test(n)); } catch (e) { rn = []; }\n  for (const n of rn) {\n    const kami = n.replace(/\\.txt$/i, ''), w = wakuOfKami(kami); if (!w) continue;\n    let pid = 0; try { pid = Number(String(fs.readFileSync(path.join(D, 'nidaime-run', n), 'utf8')).replace(/\\0/g, '').trim().split('|')[0]) || 0; } catch (e) { pid = 0; }\n    if (!(pid > 0)) continue;\n    let iki = false; try { process.kill(pid, 0); iki = true; } catch (e) { iki = e && e.code === 'EPERM'; }\n    if (iki) o.push({ waku: String(Number(w)), kami, from: 'run' });\n  }\n  return o;\n}\nfunction shirushiTsukeru(d, who, list) {\n  const tsuketa = [], hoka = [], nai = []; let kaku = false;\n  for (const j of list || []) {\n    const w = String((j && j.waku) || ''); if (!/^[0-9]{1,5}$/.test(w)) continue;\n    const x = d.items.find(y => y.waku === w);\n    if (!x) { if (!nai.includes(w)) nai.push(w); continue; }   // not in the queue (in the box, or never put in)\n    if (x.sumi || tierOf(x) >= 3) continue;\n    const kami = j.kami ? String(j.kami).replace(/^.*[\\\\/]/, '') : '';\n    if (kami && (x.kamiSumi || []).includes(kami)) continue;\n    if (x.taken && x.taken.by && x.taken.by !== who) { if (!hoka.some(h => h.waku === w)) hoka.push({ waku: w, by: x.taken.by }); continue; }\n    if (!x.taken) {\n      x.taken = { by: who, at: nowS() };\n      if (kami) { x.hashiru = []; hashiruTasu(x, who, kami); }\n      kirokuKaku(d, Object.assign({ ji: 'toru', waku: w, by: who, tsuzuki: 1 }, kami ? { kami } : {}));\n      tsuketa.push(w); kaku = true;\n    } else if (kami && !(x.hashiru || []).some(h => h.kami === kami)) { hashiruTasu(x, who, kami); kaku = true; }\n  }\n  return { tsuketa, hoka, nai, kaku };\n}\nfunction shirushi(st, who, list) {\n  const ls = list || jibunNoShigoto();\n  return kawaru(st, P_NARABI, EMPTY_N, d => {\n    const s = shirushiTsukeru(d, who, ls);   // nothing to mark -> nothing written (job-sync calls this on every event)\n    if (s.kaku) ikiTsukeru(d, who, true);\n    return { kakanai: !s.kaku, yatteru: ls.map(j => j.waku), tsuketa: s.tsuketa, hoka: s.hoka, nai: s.nai };\n  });\n}\nfunction nobasu(st, who) {\n" },
  { old: "  const k = kawaru(st, P_NARABI, EMPTY_N, d => ({ kakanai: !ikiTsukeru(d, who), iki: d.iki[who].at }));\n  return Object.assign({}, r, { kakanai: undefined, iki: k.dame ? null : k.iki });\n",
    neu: "  const k = kawaru(st, P_NARABI, EMPTY_N, d => { const ik = ikiTsukeru(d, who), s = shirushiTsukeru(d, who, jibunNoShigoto()); return { kakanai: !(ik || s.kaku), iki: d.iki[who].at, tsuketa: s.tsuketa, hoka: s.hoka }; });   // w1290: the frames this machine is doing get their mark\n  return Object.assign({}, r, { kakanai: undefined, iki: k.dame ? null : k.iki }, k.tsuketa && k.tsuketa.length ? { tsuketa: k.tsuketa } : {}, k.hoka && k.hoka.length ? { hoka: k.hoka } : {});\n" },
  { old: "    else if (a[0] === 'nobasu') out(nobasu(st, who));\n",
    neu: "    else if (a[0] === 'nobasu') out(nobasu(st, who));\n    else if (a[0] === 'shirushi') { const ls = a.slice(1).filter(x => !/^--/.test(x)); out(shirushi(st, who, ls.length ? ls.map(t => /^[0-9]{1,5}$/.test(t) ? { waku: t } : { waku: String(Number(wakuOfKami(t.replace(/^.*[\\\\/]/, ''))) || ''), kami: t.replace(/^.*[\\\\/]/, '') }) : null)); }   // w1290\n" },
  { old: "module.exports = { ",
    neu: "module.exports = { jibunNoShigoto, shirushiTsukeru, shirushi, " }
];
const EDITS_J = [
  { old: "process.stdout.write((DRY ?'",
    neu: "// w1290 (paper w1290-shirushi): after every event that leaves this window's job going (resume, resume --swap, park, frame-in,\n//   hataraki, step-done, next ... but not card-out), the frames this machine is doing get their mark on the queue: kakari.js shirushi\n//   reads job-steps.txt itself (KAKARI_JIBUN_DIR). Cut loose, never waited on. A test root (JS_ROOT) with no KAKARI_STORE never\n//   reaches the real queue. JS_NO_SHIRUSHI=1 turns it off.\nif (!DRY && (MUT.indexOf(ev) >= 0 || ev === 'next') && ev !== 'card-out' && process.env.JS_NO_SHIRUSHI !== '1' && (!process.env.JS_ROOT || process.env.KAKARI_STORE)) {\n  try { const kk = ROOT + '/kakari.js'; if (fs.existsSync(kk)) { cp.spawn(process.execPath, [kk, 'shirushi'], { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { KAKARI_JIBUN_DIR: ROOT }) }).unref(); } } catch (e) { }\n}\nprocess.stdout.write((DRY ?'" }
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
