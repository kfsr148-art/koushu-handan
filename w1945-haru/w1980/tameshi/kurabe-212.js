// kurabe-212.js — 紙 1980「無駄」：212 回の弾きの、前（今の見張り）と後（直した見張り）を種類ごとに並べる（読むだけ）
//   使い方：node kurabe-212.js <atsume.json> <nagasu の出…>
'use strict';
const fs = require('fs');
const [atsumeF, ...outs] = process.argv.slice(2);
const a = JSON.parse(fs.readFileSync(atsumeF, 'utf8')).filter(x => /^道具の時間切れ/.test(x.why || ''));
const WGIT = /^(add|commit|fetch|merge|push|pull|rebase|reset|rm|mv|checkout|switch|restore|stash|cherry-pick|revert|tag|branch|sparse-checkout|worktree|clone|am|apply|gc|prune|init|config|update-ref|update-index|notes|submodule)$/;
function shu(c) {   // kazoe212.js と同じ見分け
  const r = []; const re = /(^|[\s;&|(])git(\.exe)?((\s+-[Cc]\s+("[^"]*"|'[^']*'|\S+))|(\s+--[a-z-]+(=\S+)?))*\s+([a-z][a-z-]*)/g; let m;
  while ((m = re.exec(c))) r.push(m[8]);
  if (/git-heavy\.sh|push-mine\.ps1|git-push\.ps1/.test(c)) return '書き込みの git';
  if (r.some(s => WGIT.test(s))) return '書き込みの git';
  if (r.length) return '読むだけの git';
  if (/(^|[\s;&|(])node(\.exe)?\s/.test(c)) return 'node';
  return 'ほか';
}
const res = {};
for (const f of outs) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); const k1 = j.kais[0]; for (const r of k1.rs) if (r.g === '212') res[r.i] = r; }
const t = {}, uchi = { 秒だけ縮めて打ち直し: [0, 0], 別の形: [0, 0] }, why = {};
a.forEach((x, i) => {
  const c = String(x.input.command || ''), k = shu(c), r = res[i];
  const row = t[k] = t[k] || { 前の弾き: 0, 後の弾き: 0, 後に縮めて通す: 0, 見ていない: 0 };
  row.前の弾き++;
  if (!r) { row.見ていない++; return; }
  if (r.ato === '止め') { row.後の弾き++; const w = (/^弾きました（([^：）]*)/.exec(r.ji) || [])[1] || '?'; why[w] = (why[w] || 0) + 1; } else row.後に縮めて通す++;
  const n0 = (x.nx || [])[0]; const kind = n0 && n0.input && n0.input.command === c ? '秒だけ縮めて打ち直し' : '別の形';
  uchi[kind][0]++; if (r.ato !== '止め') uchi[kind][1]++;
});
console.log(JSON.stringify({ n: a.length, shu: t, 後の弾きの訳: why, 打ち直し_前と後で要らなくなる: uchi }, null, 1));
