// 雲で：枠 611 段3「説明と点の一覧」。6組の説明の字・点の一覧・最終の表 JSON（s6 入り）と要約の md を書く（読むだけ・数十秒）。中身は tools/w611-explain.js。
//   ＊置き場：scratchpad/jobs-w611/。段2の結果（cloud-out の reports/w611-search.json）が出てから scratchpad/jobs/ へ移して押す。
//   ＊内側の上限：数十秒の仕事（job.yml の外側 1500秒で切れる）。見込み＝1〜2分。
'use strict';
const dir = require('../../tools/w611-fetch.js')(['w611-table.json', 'w611-groups-a.json', 'w611-search.json', 'w611-table.md', 'w611-search.md']);
process.argv.push('--in', dir);
require('../../tools/w611-explain.js');
