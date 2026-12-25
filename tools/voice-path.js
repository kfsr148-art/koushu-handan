'use strict';
// 声のファイル名 → 新しい置き場（枠 586）。決め（本体のブラウザ側へも同じに写す）：
// 1 advy-<16進>….m4a（と .wav.wav）→ voice/advy/<advy- の次の1字>/名
// 2 advx-<人格>-….m4a → voice/advx/<人格>/名（人格は advx- の次の - までの語）
// 3 それ以外の .m4a → voice/<名の最初の - より前の語>/名
// 4 上に当たらない .wav.wav → voice/wav/名
// 5 声でない物は null（移さない）
// 6 あるフォルダが PLAN_MAX(3000) を超えたら、その段だけ一段深く：advy は名の2字目まで、
//   advx・他・wav は「次の - までの語」（無ければ _）。数えの結果で決まるので planPaths に名の全部を渡す。
const PLAN_MAX = 3000;
const isVoice = n => !/\//.test(n) && /\.(m4a|wav\.wav)$/.test(n);
const stem = n => n.replace(/\.(m4a|wav\.wav)$/, '');
function baseDir(name) {
  if (!isVoice(name)) return null;
  let m;
  if ((m = /^advy-([0-9a-f])/.exec(name))) return 'voice/advy/' + m[1];
  if ((m = /^advx-([^-]+)-/.exec(name)) && /\.m4a$/.test(name)) return 'voice/advx/' + m[1];
  if (/\.m4a$/.test(name)) return 'voice/' + stem(name).split('-')[0];
  return 'voice/wav';
}
// 一段深い置き場（baseDir が 3000 超の時）
function deepDir(name, base) {
  const p = stem(name).split('-');
  let m;
  if ((m = /^advy-[0-9a-f]([0-9a-f])/.exec(name))) return base + '/' + m[1];
  if (/^voice\/advx\//.test(base)) return base + '/' + (p[2] || '_');
  if (base === 'voice/wav') return base + '/' + (p[0] || '_');
  return base + '/' + (p[1] || '_');
}
function countByDir(names) {
  const c = {};
  for (const n of names) { const d = baseDir(n); if (d) c[d] = (c[d] || 0) + 1; }
  return c;
}
function planPaths(names) {
  const c = countByDir(names), out = new Map();
  for (const n of names) {
    let d = baseDir(n);
    if (!d) continue;
    if (c[d] > PLAN_MAX) d = deepDir(n, d);
    out.set(n, d + '/' + n);
  }
  return out;
}
function voicePath(name, names) { return names ? (planPaths(names).get(name) || null) : (baseDir(name) ? baseDir(name) + '/' + name : null); }
// 枠 586：古い台本の手当て。声のファイル名（拡張子つき）が根の下にあるか（voicePath の道か、古い直下）。
function voiceExists(root, file) { const fs = require('fs'), path = require('path'); const p = voicePath(file); return (!!p && fs.existsSync(path.join(root, p))) || fs.existsSync(path.join(root, file)); }
// 根の直下と voice/ の下を奥まで見て、声のファイル名 → 道 の Map を返す（直下を先に・同じ名は voice/ の方で上書き）。
function listVoices(root) { const fs = require('fs'), path = require('path'); const m = new Map();
  for (const f of fs.readdirSync(root)) { if (/.(m4a|wav.wav)$/.test(f)) m.set(f, path.join(root, f)); }
  (function walk(d) { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/.(m4a|wav.wav)$/.test(e.name)) m.set(e.name, p); } })(path.join(root, 'voice'));
  return m; }
module.exports = { PLAN_MAX, isVoice, baseDir, countByDir, planPaths, voicePath, voiceExists, listVoices };
