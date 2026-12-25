// 雲で：枠 611 段2「探しと証し」。段1の表の上で最強1〜3・強い1〜3を探し、最強1の証し（分枝限定法）を取りに行く（読むだけ）。中身は tools/w611-search.js。
//   ＊置き場：scratchpad/jobs-w611/（押しでは走らない）。段1の結果（cloud-out の reports/w611-table.json）が出てから scratchpad/jobs/ へ移して押す。
//   ＊前の段の結果は専用の枝 cloud-out から tools/w611-fetch.js が取ってくる。
//   ＊内側の上限（作法35）：登り 360秒＋分枝限定 540秒・全体 1350秒（job.yml の外側は 1500秒）。見込み＝約 16〜18分（時間いっぱい使う作り）。
'use strict';
const dir = require('../../tools/w611-fetch.js')(['w611-table.json']);
process.argv.push('--in', dir);
require('../../tools/w611-search.js');
