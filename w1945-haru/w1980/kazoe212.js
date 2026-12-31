// 紙 1980 する事 1：%TEMP%/w1931/atsume.json の「道具の時間切れ 60 秒を超える」で弾かれた命令を種類で数える（読むだけ）
'use strict';
const fs = require('fs');
const a = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = process.argv[3];
const WGIT = /^(add|commit|fetch|merge|push|pull|rebase|reset|rm|mv|checkout|switch|restore|stash|cherry-pick|revert|tag|branch|sparse-checkout|worktree|clone|am|apply|gc|prune|init|config|update-ref|update-index|notes|submodule)$/;
function gitSubs(c) {
  const r = []; const re = /(^|[\s;&|(])git(\.exe)?((\s+-[Cc]\s+("[^"]*"|'[^']*'|\S+))|(\s+--[a-z-]+(=\S+)?))*\s+([a-z][a-z-]*)/g; let m;
  while ((m = re.exec(c))) r.push(m[8]);
  if (/git-heavy\.sh/.test(c)) r.push('heavy');
  if (/push-mine\.ps1|git-push\.ps1/.test(c)) r.push('push');
  return r;
}
function shu(c) {
  const subs = gitSubs(c);
  if (subs.some(s => s === 'heavy' || WGIT.test(s))) return '書き込みの git';
  if (subs.length) return '読むだけの git';
  if (/(^|[\s;&|(])node(\.exe)?\s/.test(c)) return 'node';
  return 'ほか';
}
const rows = a.filter(x => /^道具の時間切れ/.test(x.why || ''));
const cnt = {}, secs = {}, tools = {}, bg = { yes: 0, no: 0 }, ex = {};
const nxk = { '秒だけ縮めて打ち直し': 0, '別の形': 0, '次の一手無し': 0 };
for (const x of rows) {
  const c = String((x.input && x.input.command) || '');
  const k = shu(c); cnt[k] = (cnt[k] || 0) + 1; (ex[k] = ex[k] || []).push(c.slice(0, 100).replace(/\s+/g, ' '));
  const s = Math.round(Number(x.input.timeout || 0) / 1000); secs[s] = (secs[s] || 0) + 1;
  tools[x.name] = (tools[x.name] || 0) + 1;
  if (x.input.run_in_background) bg.yes++; else bg.no++;
  const n0 = (x.nx || [])[0];
  if (!n0) nxk['次の一手無し']++;
  else if (n0.input && n0.input.command === c) nxk['秒だけ縮めて打ち直し']++;
  else nxk['別の形']++;
}
const r = { all: a.length, n: rows.length, shu: cnt, byou: secs, tool: tools, run_in_background: bg, tsugi: nxk };   // 命令の字（ex）は出さない（%TEMP% にだけ置く・紙 1946 と同じ）
fs.writeFileSync(out, JSON.stringify(r, null, 1));
console.log(JSON.stringify(r, null, 1));
