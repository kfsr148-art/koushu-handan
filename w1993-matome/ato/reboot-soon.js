// reboot-soon.js — 定時の再起動（05:30）の前に手元の長い仕事を始めてよいかを答える（2026-12-22・枠 968）。
//   訳：12-22 05:30 は手元の待ちが残って3回見送り、再起動できなかった。05:30 に向けて長い仕事をその前に始めない。
//   使い方：node reboot-soon.js [--minutes N]
//     → 始めてよければ何も書かず終了コード 0。
//     → 始めない方がよければ訳を一行書いて終了コード 3。
//   始めない帯：無い（紙 1983・2026-12-31：毎日の再起動は止めた（枠 1227）ので、前の三つの帯は外した。いつも終了コード 0）。
//   作り値：RS_NOW・RS_ROOT は前と同じく受けるが、答えは変わらない。
//   枠 1005（2026-12-23）：turn-mark.js が node をもう一本起こさずに済むよう、同じ決めを check(minutes) で require から呼べるようにした。単独で走らせた時の答え・終了コードは前と同じ（写し reboot-soon.js.bak-20261223-w1005）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
// 返し：始めない訳（始めてよければ ''）。作り値 RS_NOW・RS_ROOT は呼ぶたびに読む
function check(minutes) {
  // 紙 1983（2026-12-31）：朝の再起動は無い（枠 1227・ClaudeDailyReboot と ClaudeNidaimeReboot は無効）ので、
  //   ①05:00〜05:30 ②05:30〜07:00 ③05:20 越えの三つの帯を外した。どの刻でも始めてよい（いつも ''・終了コード 0）。
  //   呼ぶ側（local-run.ps1・turn-mark.js）はそのまま。前の字は reboot-soon.js.bak（ireru24 の写し）に在る。
  void minutes;
  return '';
}
module.exports = { check };
if (require.main === module) {
  const i = process.argv.indexOf('--minutes'), why = check(i >= 0 ? Number(process.argv[i + 1]) || 0 : 0);
  if (why) { process.stdout.write(why + '\n'); process.exit(3); }
  process.exit(0);
}
