// 雲で：枠 618 段5「説明と点の一覧・まとめ」。段1〜3 の結果を集めて 6組の説明・入れ子の集計・点の一覧・本体に貼る表 JSON（w618-body.json）を作る（読むだけ）。中身は tools/w618-explain.js。
//   ＊置き場：scratchpad/jobs-w618/（押しでは走らない）。段1・2・3（束0〜9 の三本）が全部 cloud-out に出てから scratchpad/jobs/ へ移して押す。見込み＝約 1〜2分。
'use strict';
const dir = require('../../tools/w611-fetch.js')(['w618-table.json', 'w618-folds.json', 'w618-search.json', 'w618-table.md', 'w618-search.md',
  'w618-nested-0-3.json', 'w618-nested-4-7.json', 'w618-nested-8-9.json', 'w618-nested-0-3.md', 'w618-nested-4-7.md', 'w618-nested-8-9.md']);
process.argv.push('--in', dir);
require('../../tools/w618-explain.js');
