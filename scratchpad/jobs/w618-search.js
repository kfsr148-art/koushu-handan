// 雲で：枠 618 段2「探し」。一番弱い束の差を登って最強1〜3・強い1〜3 を選ぶ（読むだけ）。中身は tools/w618-search.js。
//   ＊置き場：scratchpad/jobs-w618/（押しでは走らない）。段1の結果（cloud-out の reports/w618-table.json・w618-folds.json）が出てから scratchpad/jobs/ へ移して押す。
//   ＊内側の上限（作法35）：登り 2000本・上限 900秒（全体 1350秒）。見込み＝約 3〜8分。
'use strict';
const dir = require('../../tools/w611-fetch.js')(['w618-table.json', 'w618-folds.json']);
process.argv.push('--in', dir);
require('../../tools/w618-search.js');
