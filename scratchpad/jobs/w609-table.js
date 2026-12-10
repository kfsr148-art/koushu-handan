// 雲で：枠 609。審判の重みの採点の表を作る（読むだけ・本体は書き替えない）。中身は tools/w609-table.js を呼ぶだけ。
//   ＊皿・当て直し・半分け（局ごと・種 607）は w607-weights.js と同じ。確かめる半分 B から 2000手（足りなければ 3000・4000）を選ぶ。
//   ＊出すもの：reports/w609-table.json（本体に貼る表）・reports/w609-table.md（要約）と標準出力（job.yml が reports/cloud-w609-table-<刻>.md に綴る）。
//   ＊内側の上限（作法35）：tools/w609-table.js が 800秒で当て直しを切る（job.yml の外側は 1500秒）。見込み：当て直しの下ごしらえ 100〜150秒＋採点 60秒前後＝約3〜4分。
//   使い方：node scratchpad/jobs/w609-table.js
'use strict';
require('../../tools/w609-table.js');
