#!/usr/bin/env node
// ireru1272.js - paper w1272-retsu-botan (frame 1272): put two pieces into ~/.claude of a machine.
//   (1) kakari.js: the command "dan <frame> --tier N" (N = 3 / 2 / 0 / -1, the four tiers of the panel's button).
//       It changes the tier like "ageru", but raises the top flag (saisaki) only when the frame has an unfinished part (bubun),
//       and hands the flag on (or lowers it) when the flagged frame leaves tier 3. A flag over a frame with no part stopped
//       both machines (1268, 1-1 12:53-13:01); with dan, a tier-3 frame with no part just stays and the others go on.
//   (2) yoshi-btn-recv.js (the receiver of the panel's sends, the same road as "keshi"): the line "dan <frame> <3|2|0|-1>"
//       runs "node kakari.js dan <frame> --tier <N>" in the same folder. Other shapes are dropped.
//   Usage: node ireru1272.js [--dry] [--no-recv] [--file <kakari.js>] [--recv <yoshi-btn-recv.js>] [--out-dir <dir>]
//     default files: ~/.claude/kakari.js and ~/.claude/yoshi-btn-recv.js. --out-dir writes the results there (the real files are not touched).
//     --no-recv: kakari.js only (a machine that does not receive the panel's sends).
//   Each mark must be found exactly once, or nothing is changed (STOP). A copy <name>.w1272-mae is kept; if node --check fails the
//   copy is put back. A file that already has the piece is left as it is (ALREADY).
//   KEEP THIS FILE ASCII-ONLY (it is fetched with Out-File -Encoding ascii).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const DRY = a.includes('--dry'), NORECV = a.includes('--no-recv'), OUT = opt('--out-dir');
const HOME = path.join(os.homedir(), '.claude');
const KJ = path.resolve(opt('--file') || path.join(HOME, 'kakari.js'));
const RJ = path.resolve(opt('--recv') || path.join(HOME, 'yoshi-btn-recv.js'));

const DAN_FN = [
  "// w1272 (paper w1272-retsu-botan): dan <frame> --tier N, from the panel's button (3 / 2 / 0 / -1 only). The tier changes like ageru,",
  "//   but the top flag (saisaki) is raised only when the frame has an unfinished part (bubun): a flag over a frame with no part stops",
  "//   both machines and nobody can take it (1268, 1-1 12:53-13:01). A tier-3 frame with no part just stays; the others go on.",
  "//   When the flagged frame leaves tier 3, the flag goes to the next tier-3 frame that has an unfinished part, or is lowered.",
  "function dan(st, waku, tier) {",
  "  const t = Number(tier);",
  "  if (String(tier == null ? '' : tier).trim() === '' || !(t === 3 || t === 2 || t === 0 || t === SAIGO)) return { dame: true, why: '--tier \u306f 3\u30fb2\u30fb0\u30fb-1' };",
  "  const aki = y => (y.bubun || []).some(b => b && !b.sumi);",
  "  return kawaru(st, P_NARABI, EMPTY_N, d => {",
  "    const x = d.items.find(y => y.waku === String(waku));",
  "    if (!x) return { kakanai: true, nashi: true };",
  "    const mae = tierOf(x), hata = hataOf(d);",
  "    let ato = hata;",
  "    if (t === 3 && !hata && !x.sumi && aki(x)) ato = x.waku;",
  "    if (hata === x.waku && t !== 3) { const n = juni(d.items).find(y => y !== x && tierOf(y) === 3 && !y.sumi && aki(y)); ato = n ? n.waku : null; }",
  "    if (mae === t && ato === hata) return { kakanai: true, waku: x.waku, tier: t, dan: danNa(t), onaji: true };",
  "    if (mae !== t) { x.tier = t; x.sys = 0; }",
  "    if (ato !== hata) d.saisaki = ato ? { waku: ato, at: nowS() } : null;",
  "    kirokuKaku(d, { ji: 'dan', waku: x.waku, kara: mae, made: t });",
  "    return { waku: x.waku, kara: danNa(mae), tier: t, dan: danNa(t), hata: ato };",
  "  });",
  "}",
  ""].join('\n');
const DAN_CLI = "    else if (a[0] === 'dan') { const r = dan(st, a[1], argOf('--tier')); out(r); if (r.dame) process.exitCode = 2; else if (r.nashi) process.exitCode = 6; }   // w1272\n";
const RECV = [
  "  // w1272 (paper w1272-retsu-botan): 'dan <frame> <3|2|0|-1>' from the panel's button = change the tier of that frame in the shared",
  "  //   queue with kakari.js dan (same folder). Only the number and the tier pass; any other shape is dropped.",
  "  const dn = /^dan[ ]+([0-9]{1,5})[ ]+(3|2|0|-1)$/.exec(String(text || '').trim());",
  "  if (dn) {",
  "    let r = null; try { r = cp.spawnSync(process.execPath, [path.join(__dirname, 'kakari.js'), 'dan', dn[1], '--tier', dn[2]], { encoding: 'utf8', timeout: 45000, windowsHide: true }); } catch (e) { r = null; }",
  "    if (!r || r.status !== 0) { return '\u6368\u3066\u305f\uff1a\u6bb5\u3092\u66ff\u3048\u3089\u308c\u306a\u3044\uff08\u67a0 ' + dn[1] + '\u30fb' + (r ? 'kakari ' + r.status : '\u8d77\u3053\u305b\u306a\u3044') + '\uff09'; }",
  "    return '\u6bb5\u3092\u66ff\u3048\u305f\uff1a\u67a0 ' + dn[1] + ' \u3092 ' + dn[2];",
  "  }",
  "  if (/^dan[ ]/.test(String(text || '').trim())) { return '\u6368\u3066\u305f\uff1a\u6bb5\u306e\u5f62\u304c\u9055\u3046\uff08dan <\u67a0> <3|2|0|-1> \u3060\u3051\uff09'; }",
  ""].join('\n');

const once = (s, m) => { const i = s.indexOf(m); return i >= 0 && s.indexOf(m, i + 1) < 0; };
function patch(file, marks, fixes, doneMark) {
  let s; try { s = fs.readFileSync(file, 'utf8'); } catch (e) { return { st: 'STOP', why: 'cannot read ' + file }; }
  if (s.indexOf(doneMark) >= 0) return { st: 'ALREADY', s };
  for (const m of marks) if (!once(s, m)) return { st: 'STOP', why: 'mark not found exactly once in ' + path.basename(file) + ': ' + m.slice(0, 60) };
  for (const f of fixes) { const i = s.indexOf(f[0]); s = s.slice(0, i) + f[1] + s.slice(i); }
  return { st: 'PUT', s };
}
function put(file, res) {
  const dst = OUT ? path.join(path.resolve(OUT), path.basename(file)) : file;
  if (DRY) { console.log('DRY: would write ' + dst); return true; }
  if (OUT) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, res.s); }
  else { fs.copyFileSync(file, file + '.w1272-mae'); fs.writeFileSync(file, res.s); }
  const c = cp.spawnSync(process.execPath, ['--check', dst], { encoding: 'utf8' });
  if (c.status !== 0) { if (!OUT) fs.copyFileSync(file + '.w1272-mae', file); console.log('STOP: node --check failed, put back: ' + dst + '\n' + (c.stderr || '')); return false; }
  console.log('PUT: ' + dst); return true;
}

const MK = ['module.exports = { ageru, ', "    else if (a[0] === 'ageru') {"];
const k = patch(KJ, MK, [[MK[0], DAN_FN], [MK[1], DAN_CLI]], 'function dan(st, waku, tier)');
if (k.st === 'STOP') { console.log('STOP: ' + k.why); process.exit(1); }
if (k.st === 'PUT') { k.s = k.s.replace('module.exports = { ageru, ', () => 'module.exports = { dan, ageru, '); }
let r = null;
if (!NORECV) {
  const MR = "  const m = /^yoshi[ ]+(\\S+)$/.exec(String(text || '').trim());";
  r = patch(RJ, [MR], [[MR, RECV]], "/^dan[ ]+([0-9]{1,5})");
  if (r.st === 'STOP') { console.log('STOP: ' + r.why); process.exit(1); }
}
if (k.st === 'ALREADY') console.log('ALREADY: ' + KJ); else if (!put(KJ, k)) process.exit(1);
if (r) { if (r.st === 'ALREADY') console.log('ALREADY: ' + RJ); else if (!put(RJ, r)) process.exit(1); }
