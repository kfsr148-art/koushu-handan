// 雲で：枠 618 段3「入れ子の確かめ」束 0〜3 を一つずつ抜く（読むだけ）。1束を抜いた9束で 段2 と同じ選び方をやり直し、抜いた束で全員5と比べる。中身は tools/w618-nested.js。
//   ＊置き場：scratchpad/jobs-w618/（押しでは走らない）。段1の結果が出てから scratchpad/jobs/ へ移して押す（段2とは独立＝順は問わない）。
//   ＊内側の上限（作法35）：登り 1回 2000本・上限 330秒・全体 1350秒の手前で残りはやめる。見込み＝1回 3〜5分。
'use strict';
const dir = require('../../tools/w611-fetch.js')(['w618-table.json', 'w618-folds.json']);
process.argv.push('--in', dir, '--from', '0', '--to', '3');
require('../../tools/w618-nested.js');
