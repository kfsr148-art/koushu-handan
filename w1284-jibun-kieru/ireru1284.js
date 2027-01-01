#!/usr/bin/env node
// ireru1284.js - paper w1284-jibun-kieru (frame 1284): a job that is over leaves the queue table by itself.
//   Words of the owner (1-1 19:55 / 19:56): "let it know why, and make it go away." / "with garlic."
//   (1) An answer that ends MARK: TOCHUU, but whose rest is only to wait (a cloud run to end, a page to change) or to count
//       on a later day, comes back as done. The worker writes the line "\u6b8b\u308a\u306e\u7a2e\uff1a\u5f85\u3064\u3060\u3051" (the rules line now says so).
//       kakari.js matsu-dake --answer-file <f> [--repo <clone>] looks: last line MARK: TOCHUU, that line is there, no word of
//       a job still needing work in the rest (\u4eba\u624b\u5f85\u3061 / \u672c\u4eba\u306e\u624b\u304c\u8981 / \u76f4\u3057\u304c\u307e\u3060 / \u307e\u3060\u5165\u3063\u3066\u3044\u306a\u3044 / \u672a\u7740\u624b / \u62bc\u3057\u3066\u3044\u306a\u3044 /
//       sute/w / exit 5 ...), and git status --porcelain of the clone prints nothing. Only then nidaime-shigoto.ps1
//       (Set-MatsuDake) ends the answer with MARK: OWARI, before lock A (w1168), so a fix not pushed still goes back (TOCHUU).
//   (2) When a frame becomes done (kakari sumi, every paper of it done), its papers are read for the line
//       "- \u5143\u306e\u67a0\uff1aNNNN\u30fbNNNN" (the frames whose rest this paper does). Those frames (in the queue, not done, not taken now,
//       temachi too) get sumi { at, katazuke: <this frame> } and one kiroku row each. A frame taken now is left (answer
//       katazukeMada) so a running job is not cut.
//   Changes (kakari.js 3 places, nidaime-shigoto.ps1 5 places; each anchor must be found once):
//     kakari.js : matsuDake / motoWakuOf / katazuke before sumi; katazuke in sumi; the matsu-dake command; module.exports.
//     nidaime-shigoto.ps1 : Set-MatsuDake; called after Test-Kensan in both answer paths; one sentence added to the rules line.
//   Usage:
//     node ireru1284.js                                  -> change ~/.claude/kakari.js and ~/.claude/nidaime-shigoto.ps1
//     node ireru1284.js --file <kakari.js> --ps1 <ps1>   -> change those files
//     --out-dir <dir> writes the changed letters into <dir> (the files are not touched); --dry only looks.
//   A file with no ps1 (a machine without nidaime-shigoto.ps1) gets only the kakari.js part ("SKIP ps1").
//   Anchors not found once -> "STOP:" and nothing is changed. Copies are kept as <name>.w1284-mae (not written over).
//   node --check on the new kakari.js letters before writing; a written kakari.js that fails node --check is put back.
//   The ps1 is parsed by PowerShell ([Parser]::ParseInput) before writing; errors -> STOP.
//   ASCII only (PowerShell 5.1 Out-File -Encoding ascii carries it).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const dry = a.includes('--dry');
const file = path.resolve(arg('--file') || path.join(os.homedir(), '.claude', 'kakari.js'));
const ps1 = arg('--ps1') ? path.resolve(arg('--ps1')) : path.join(path.dirname(file), 'nidaime-shigoto.ps1');
const outDir = arg('--out-dir') ? path.resolve(arg('--out-dir')) : '';
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const stop = s => { console.log('STOP: ' + s); process.exit(1); };
const MARK_K = '// w1284 (1): matsu-dake', MARK_P = '# w1284 (1): Set-MatsuDake';

const EDITS_K = [
  { old: "function sumi(st, who, waku, kami) {\n",
    neu: MARK_K + " = an answer that ends MARK: TOCHUU, but whose rest is only to wait or to count later (the line\n" +
         "//   \u6b8b\u308a\u306e\u7a2e\uff1a\u5f85\u3064\u3060\u3051). Only when no word of a job still needing work is in the rest and the clone has nothing uncommitted.\n" +
         "const MATSU_GYOU = /^\\s*(?:[-*]\\s*)?\u6b8b\u308a\u306e\u7a2e[\uff1a:]\\s*\u5f85\u3064\u3060\u3051\\s*$/m;\n" +
         "const MATSU_NG = ['\u4eba\u624b\u5f85\u3061', '\u4eba\u306e\u624b\u304c\u8981', '\u672c\u4eba\u306e\u624b\u304c\u8981', '\u672c\u4eba\u306e\u624b\uff08', '\u76f4\u3057\u304c\u307e\u3060', '\u307e\u3060\u5165\u3063\u3066\u3044\u306a\u3044', '\u672a\u7740\u624b', '\u62bc\u3057\u3066\u3044\u306a\u3044', '\u62bc\u305b\u306a\u304b\u3063\u305f', 'sute/w', 'exit 5', '\u7d42\u4e86 5'];\n" +
         "function matsuDake(text, opt) {\n" +
         "  const t = String(text || ''), ls = t.split(/\\r?\\n/), ne = ls.filter(l => l.trim());\n" +
         "  if ((ne[ne.length - 1] || '').trim() !== 'MARK: TOCHUU') return { matsuDake: false, why: 'MARK: TOCHUU \u3067\u7d42\u308f\u3063\u3066\u3044\u306a\u3044' };\n" +
         "  if (!MATSU_GYOU.test(t)) return { matsuDake: false, why: '\u300c\u6b8b\u308a\u306e\u7a2e\uff1a\u5f85\u3064\u3060\u3051\u300d\u306e\u884c\u304c\u7121\u3044' };\n" +
         "  let k = ls.findIndex(l => !new RegExp(MATSU_GYOU.source).test(l) && /^\\s*(#+\\s*|[-*]\\s*|\\*\\*)?(\u6b8b\u308a|\u6b21\u306e\u624b)/.test(l)); if (k < 0) k = 0;   // the rest, read as New-TsuzukiPaper does\n" +
         "  const nokori = ls.slice(k).join('\\n'), ng = MATSU_NG.filter(w => nokori.includes(w));\n" +
         "  if (ng.length) return { matsuDake: false, gyou: true, why: '\u307e\u3060\u624b\u306e\u8981\u308b\u5b57\u304c\u6b8b\u308a\u306b\u5728\u308b\uff1a' + ng.join('\u30fb'), ng };\n" +
         "  const repo = (opt && opt.repo) || '';\n" +
         "  if (repo) {\n" +
         "    const g = cp.spawnSync('git', ['-C', repo, 'status', '--porcelain'], { encoding: 'utf8', timeout: 20000, windowsHide: true });\n" +
         "    if (g.status !== 0) return { matsuDake: false, gyou: true, why: 'git status \u304c\u8aad\u3081\u306a\u3044' };\n" +
         "    if (g.stdout.trim()) return { matsuDake: false, gyou: true, why: '\u4f5c\u696d\u5834\u306b commit \u3057\u3066\u3044\u306a\u3044\u7269\u304c\u5728\u308b\uff1a' + g.stdout.trim().split(/\\r?\\n/).length + ' \u4ef6' };\n" +
         "  }\n" +
         "  return { matsuDake: true, gyou: true, why: '\u6b8b\u308a\u306f\u5f85\u3064\u30fb\u5f8c\u3067\u6570\u3048\u308b\u3060\u3051' };\n" +
         "}\n" +
         "// w1284 (2): a paper names the frames whose rest it does with the line \"- \u5143\u306e\u67a0\uff1aNNNN\u30fbNNNN\". When its frame is done,\n" +
         "//   those frames (not done, not taken now; temachi too) are done as well: sumi { at, katazuke }.\n" +
         "const MOTO_GYOU = /^\\s*(?:[-*]\\s*)?\u5143\u306e\u67a0[\uff1a:]\\s*(.+)$/gm;\n" +
         "function motoWakuOf(text) { const o = []; const re = new RegExp(MOTO_GYOU.source, 'gm'); let m; while ((m = re.exec(String(text || '')))) for (const n of (m[1].match(/[0-9]{3,5}/g) || [])) if (!o.includes(n)) o.push(n); return o; }\n" +
         "function katazuke(st, cache, d, x, who) {\n" +
         "  const moto = [], done = [], mada = [];\n" +
         "  for (const k of (x.kami || [])) { const t = kamiYomi(st, cache, k); if (typeof t === 'string') for (const n of motoWakuOf(t)) if (!moto.includes(n)) moto.push(n); }\n" +
         "  for (const n of moto) {\n" +
         "    if (n === x.waku) continue;\n" +
         "    const y = d.items.find(z => z.waku === n);\n" +
         "    if (!y || y.sumi) continue;\n" +
         "    if (y.taken) { mada.push(n); continue; }   // running now: left to its own end\n" +
         "    y.sumi = { at: nowS(), katazuke: x.waku };\n" +
         "    if (y.tochuu && Number(y.tochuu.n)) y.tochuu.n = 0;\n" +
         "    kirokuKaku(d, { ji: 'sumi', waku: y.waku, by: who, katazuke: x.waku });\n" +
         "    done.push(n);\n" +
         "  }\n" +
         "  return { done, mada };\n" +
         "}\n" +
         "function sumi(st, who, waku, kami) {\n" },
  { old: "    if (x.tochuu && Number(x.tochuu.n)) x.tochuu.n = 0;   // \u67a0 1175\uff1a\u6e08\u3081\u3070\u7d9a\u3051\u3066\u9014\u4e2d\u3067\u8fd4\u3063\u305f\u6570\u306f 0\n" +
         "    return { sumi: true };\n",
    neu: "    if (x.tochuu && Number(x.tochuu.n)) x.tochuu.n = 0;   // \u67a0 1175\uff1a\u6e08\u3081\u3070\u7d9a\u3051\u3066\u9014\u4e2d\u3067\u8fd4\u3063\u305f\u6570\u306f 0\n" +
         "    const kz = katazuke(st, new Map(), d, x, who);   // w1284 (2)\n" +
         "    return Object.assign({ sumi: true }, kz.done.length ? { katazuketa: kz.done } : {}, kz.mada.length ? { katazukeMada: kz.mada } : {});\n" },
  { old: "    else if (a[0] === 'oshita') {",
    neu: "    else if (a[0] === 'matsu-dake') { let t = null; try { t = fs.readFileSync(argOf('--answer-file') || '', 'utf8'); } catch (e) { t = null; } out(t == null ? { matsuDake: false, why: '\u7b54\u3048\u304c\u8aad\u3081\u306a\u3044' } : matsuDake(t, { repo: argOf('--repo') || '' })); }   // w1284 (1)\n" +
         "    else if (a[0] === 'oshita') {" },
  { old: "module.exports = { tomariNo,",
    neu: "module.exports = { matsuDake, motoWakuOf, katazuke, tomariNo," },
];

// ps1: ASCII only; the Japanese words go through J '\uXXXX' as in the rest of the script
const RULES_MATSU = "  $rulesMatsu = 'When the fix the paper asks for is in and pushed and all that is left is only to wait (a cloud run to end, a page to change) or to count on a later day, write the line \"' + (J '\\u6b8b\\u308a\\u306e\\u7a2e\\uff1a\\u5f85\\u3064\\u3060\\u3051') + '\" just before the two check lines and end with MARK: TOCHUU: the script then returns the paper as done (w1284). Never write that line while a fix, a push or a person''s hand is still left.'\n";
const EDITS_P = [
  { old: "# w1982 (w1890 shitagaki 2): once per answer that came back",
    neu: MARK_P + " (frame 1284, owner 1-1 19:56 \"with garlic\"): an answer that ends MARK: TOCHUU but whose rest is\n" +
         "#   only to wait or to count later (the worker wrote the line of the rules) comes back as done: kakari.js matsu-dake\n" +
         "#   looks (the line is there, no word of work still left in the rest, nothing uncommitted in the clone); yes -> the last\n" +
         "#   line becomes MARK: OWARI with one line of why. Called before lock A, so a fix that is not pushed still goes back.\n" +
         "#   No answer from kakari / no -> the answer as it is (TOCHUU, as before).\n" +
         "function Set-MatsuDake([string]$name, [string]$answer) {\n" +
         "  if (-not $Onaji) { return $answer }\n" +
         "  $last = [string](@($answer -split \"`r?`n\" | Where-Object { $_.Trim() }) | Select-Object -Last 1)\n" +
         "  if ($last.Trim() -cne 'MARK: TOCHUU') { return $answer }\n" +
         "  $mf = Join-Path $Root ('nidaime-matsu-' + $Slot + '.txt')\n" +
         "  try { [IO.File]::WriteAllText($mf, $answer, $U8) } catch { Log ('w1284: answer file not written: ' + $_.Exception.Message); return $answer }\n" +
         "  $r = Invoke-Kakari @('matsu-dake', '--answer-file', $mf, '--repo', $HandanDir)\n" +
         "  if ($null -eq $r) { Log ('w1284: kakari matsu-dake gave nothing for ' + $name + ' (TOCHUU as before)'); return $answer }\n" +
         "  if (-not $r.matsuDake) { if ($r.gyou) { Log ('w1284: ' + $name + ' wrote the wait-only line but stays TOCHUU: ' + [string]$r.why) }; return $answer }\n" +
         "  Log ('w1284: ' + $name + ' rest is only to wait / count later: returned as done (MARK: OWARI, lock A still looks)')\n" +
         "  $body = [regex]::Replace($answer.TrimEnd(), 'MARK: TOCHUU\\s*$', '')\n" +
         "  return ($body.TrimEnd() + \"`n`n\" + (J '\\uff08\\u6b8b\\u308a\\u306f\\u5f85\\u3064\\u30fb\\u5f8c\\u3067\\u6570\\u3048\\u308b\\u3060\\u3051\\u306a\\u306e\\u3067\\u6e08\\u307f\\u3067\\u8fd4\\u3057\\u305f\\u30fb\\u67a0 1284\\uff09') + \"`nMARK: OWARI\")\n" +
         "}\n" +
         "# w1982 (w1890 shitagaki 2): once per answer that came back" },
  { old: "      Test-Kensan $pick $o6           # w1982: record only (before lock A adds its words)\n",
    neu: "      Test-Kensan $pick $o6           # w1982: record only (before lock A adds its words)\n" +
         "      $o6 = Set-MatsuDake $pick $o6   # w1284 (1): the rest is only to wait -> done (lock A below still looks)\n" },
  { old: "    Test-Kensan $pick $ans           # w1982: record only (before lock A adds its words)\n",
    neu: "    Test-Kensan $pick $ans           # w1982: record only (before lock A adds its words)\n" +
         "    $ans = Set-MatsuDake $pick $ans  # w1284 (1): the rest is only to wait -> done (lock A below still looks)\n" },
  { old: "  $rulesOnaji = 'Rules: ' + $DAI.kotoba",
    neu: RULES_MATSU + "  $rulesOnaji = 'Rules: ' + $DAI.kotoba" },
  { old: "in every other case it is exactly MARK: TOCHUU.'",
    neu: "in every other case it is exactly MARK: TOCHUU. ' + $rulesMatsu" },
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
const checkJs = t => { const f = tmpOf('ireru1284-check.js'); fs.writeFileSync(f, t); return cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8', timeout: 20000, windowsHide: true }); };
const checkPs = t => {
  const f = tmpOf('ireru1284-check.ps1'); fs.writeFileSync(f, t);
  const c = "$e=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('" + f.replace(/'/g, "''") + "',[ref]$t,[ref]$e);if($e.Count){$e|%{$_.Message};exit 1}";
  return cp.spawnSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8', timeout: 30000, windowsHide: true });
};
const keep = f => { const b = f + '.w1284-mae'; if (!fs.existsSync(b)) fs.copyFileSync(f, b); return b; };

let src; try { src = fs.readFileSync(file, 'utf8'); } catch (e) { stop('cannot read ' + file); }
console.log('kakari.js: ' + file + '  sha256 before: ' + sha(src));
let ps = null; try { ps = fs.readFileSync(ps1, 'utf8'); } catch (e) { ps = null; }
if (ps != null) console.log('ps1: ' + ps1 + '  sha256 before: ' + sha(ps)); else console.log('SKIP ps1: ' + ps1 + ' is not there (only kakari.js)');
const kHas = src.includes(MARK_K), pHas = ps != null && ps.includes(MARK_P);
if (kHas && (ps == null || pHas)) { console.log('ALREADY: w1284 is in (not changed)'); process.exit(0); }
let kNew = null, pNew = null;
if (!kHas) {
  if (!src.includes('function sumi(st, who, waku, kami)') || !src.includes('function kamiYomi(')) stop('kakari.js has no sumi with kami (frame 1226) or no kamiYomi (frame 1261)');
  const r = apply(src, EDITS_K); if (r.err) stop('kakari.js ' + r.err);
  const c = checkJs(r.t); if (c.status !== 0) stop('node --check fails on the new kakari.js: ' + (c.stderr || '').slice(0, 300));
  kNew = r.t;
}
if (ps != null && !pHas) {
  const r = apply(ps, EDITS_P); if (r.err) stop('ps1 ' + r.err);
  if (/[^\x00-\x7f]/.test(r.t) && !/[^\x00-\x7f]/.test(ps)) stop('ps1 would not be ASCII');
  const c = checkPs(r.t); if (c.status !== 0) stop('PowerShell parse fails on the new ps1: ' + ((c.stdout || '') + (c.stderr || '')).slice(0, 300));
  pNew = r.t;
}
if (kNew) console.log('kakari.js sha256 after: ' + sha(kNew) + ' (4 anchors, node --check ok)');
if (pNew) console.log('ps1 sha256 after: ' + sha(pNew) + ' (5 anchors, PowerShell parse ok)');
if (dry) { console.log('DRY: nothing written'); process.exit(0); }
if (outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  if (kNew) fs.writeFileSync(path.join(outDir, 'kakari.js'), kNew);
  if (pNew) fs.writeFileSync(path.join(outDir, 'nidaime-shigoto.ps1'), pNew);
  console.log('OUT: written into ' + outDir + ' (the files are not touched)'); process.exit(0);
}
if (kNew) {
  console.log('kept: ' + keep(file));
  fs.writeFileSync(file, kNew);
  const c = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8', timeout: 20000, windowsHide: true });
  if (c.status !== 0) { fs.writeFileSync(file, src); stop('the written kakari.js failed node --check: the letters before are back'); }
}
if (pNew) { console.log('kept: ' + keep(ps1)); fs.writeFileSync(ps1, pNew); }
console.log('PUT: w1284 is in' + (kNew ? ' (kakari.js)' : '') + (pNew ? ' (nidaime-shigoto.ps1)' : ''));
