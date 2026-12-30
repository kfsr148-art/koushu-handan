// 紙 1893 の 2：この 3 日（12-28 00:00 〜 JST）の返り（koushu-state 枝 nidaime の kekka/）から、
// 紙どうしのぶつかりで止まった・待った・やり直した回を拾い、種類で分ける。読むだけ。
// 使い方：node kazoe.js <koushu-state の道> [since=2026-12-27T15:00Z]
'use strict';
const cp = require('child_process');
const repo = process.argv[2];
const since = process.argv[3] || '2026-12-27T15:00:00Z';
const git = (a) => cp.execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 20000 });

const names = [...new Set(git(['log', 'origin/nidaime', '--since=' + since, '--name-only', '--format=', '--', 'kekka/'])
  .split('\n').filter((s) => /^kekka\/.+\.md$/.test(s)))].sort();

// 種類：同じファイルの書きかけ／索引の錠／先を越された押し／取り込みの重なり
const kinds = {
  kakikake: /同じファイルに在る|書きかけ|作りかけの変更|uncommitted|would be overwritten|local changes/i,
  jou: /index\.lock|\.lock'?: File exists|錠が(在る|ある|残)|Unable to create .*lock|押しの錠/i,
  sakini: /non-fast-forward|先を越され|fetch first|\[rejected\]/i,
  torikomi: /CONFLICT|rebase.*(止|失敗|衝突)|取り込み.*(重な|ぶつか|衝突)|merge conflict|could not apply/i,
};
// 一つずつ git show すると遅いので cat-file --batch で一度に読む
const buf = cp.execFileSync('git', ['-C', repo, 'cat-file', '--batch'], {
  input: names.map((n) => 'origin/nidaime:' + n).join('\n') + '\n', maxBuffer: 256 << 20, timeout: 30000,
});
const texts = {};
{
  let p = 0, i = 0;
  while (p < buf.length && i < names.length) {
    const nl = buf.indexOf(10, p);
    const hdr = buf.slice(p, nl).toString();
    p = nl + 1;
    const m = hdr.match(/ blob (\d+)$/);
    if (m) { const len = Number(m[1]); texts[names[i]] = buf.slice(p, p + len).toString('utf8'); p += len + 1; }
    i++;
  }
}
const rows = [];
for (const n of names) {
  const t = texts[n];
  if (t === undefined) continue;
  const hit = {};
  for (const [k, re] of Object.entries(kinds)) {
    const lines = t.split('\n').filter((l) => re.test(l));
    if (lines.length) hit[k] = lines.slice(0, 2).map((l) => l.trim().slice(0, 140));
  }
  if (!Object.keys(hit).length) continue;
  const head = (t.match(/^20\d\d-\d\d-\d\d \d\d:\d\d/m) || [''])[0];
  const mark = (t.match(/MARK: (OWARI|TOCHUU)\s*$/) || [, '?'])[1];
  // 待った秒：「N 秒待って」「N 分待って」
  let waitSec = 0;
  for (const m of t.matchAll(/(\d+(?:\.\d+)?) ?(秒|分)(?:まで)?待/g)) waitSec += Number(m[1]) * (m[2] === '分' ? 60 : 1);
  rows.push({ n, head, mark, kinds: Object.keys(hit), waitSec, hit });
}
const out = { since, files: names.length, hitFiles: rows.length, byKind: {}, rows };
for (const k of Object.keys(kinds)) out.byKind[k] = rows.filter((r) => r.kinds.includes(k)).length;
process.stdout.write(JSON.stringify(out, null, 1) + '\n');
