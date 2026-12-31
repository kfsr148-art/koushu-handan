#!/usr/bin/env node
// 紙 2018（w2018-oshimae）：前に止まった 6 件（1874・1882・1893・1896・1897・1953）を、押す前の読みで流し直す。読むだけ。
//   node nagashi.js [<clone>]   （既定はこの台本の一つ上の clone）
//   止まった時の origin/main は、倉の refs/remotes/origin/main の reflog で、止まった刻より前の最後の値（下の om）。
//   HEAD は返り（nidaime-jobs/<紙>/out.txt）に書かれた自分の commit。merge-tree は木を倉に書くだけで、木・索引・枝は変えない。
'use strict';
const cp = require('child_process'), path = require('path');
const clone = process.argv[2] || path.join(__dirname, '..');
const KEN = [
  // 紙, 自分の commit, 止まった時の origin/main（reflog）, 本当に止まった訳（返りの字）
  ['1874', '09363de76', '81a714bab', '番号 7：作りかけ（ほかの手の書きかけ reports/voice-kana.tsv）が先の commit と同じファイル'],
  ['1882', 'ebbefb271', '7da22218a', '番号 124：先を越されて 30 秒待つ所で、自分の付けた timeout に切られた'],
  ['1893', 'ec78a3e1f', '0379f6643', '番号 7：作りかけ（ほかの手の書きかけ 5 本）が先の commit と同じファイル'],
  ['1896', '5ef63b0bc', '0379f6643', '番号 124：作りかけ 147 本のうち 121 本が先の commit と同じファイルで取り込めず、timeout に切られた'],
  ['1897', 'e4117c4d8', '2c8cf0251', '番号 7：作りかけ（ほかの手の書きかけ 5 本）が先の commit と同じファイル'],
  ['1953', '502ebbfaa', '4445c8378', '番号 8：取り込みが voice-user-dict.json でぶつかった'],
];
function git(args) { return cp.spawnSync('git', ['-C', clone, '-c', 'core.quotepath=false'].concat(args), { encoding: 'utf8', windowsHide: true, timeout: 20000 }); }
let atari = 0, iisugi = 0;
for (const [kami, head, om, wake] of KEN) {
  const ok = git(['cat-file', '-e', head + '^{commit}']).status === 0 && git(['cat-file', '-e', om + '^{commit}']).status === 0;
  if (!ok) { console.log([kami, head, om, 'commit が無い', '-', wake].join('\t')); continue; }
  const s = Date.now();
  const m = git(['merge-tree', '--write-tree', '--name-only', '--no-messages', head, om]);
  const ms = Date.now() - s;
  const names = m.status === 1 ? m.stdout.split(/\r?\n/).slice(1).filter(Boolean) : [];
  const commitButsukari = wake.startsWith('番号 8');
  if (m.status === 1 && commitButsukari) atari++;
  if (m.status === 1 && !commitButsukari) iisugi++;
  console.log([kami, head, om, 'rc=' + m.status, names.join(',') || 'ぶつかり無し', ms + 'ms', wake].join('\t'));
}
console.log('前もって当てた ' + atari + ' 件／6 件・無いぶつかりを言った ' + iisugi + ' 件');
