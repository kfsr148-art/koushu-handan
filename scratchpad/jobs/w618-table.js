// 雲で：枠 618 段1「表・束・分布」。A と B の 40000手を全部使い、局ごとに10束に分けた表と全部の表・100点の線（ランダム100万組の上位 1/50000）を作る（読むだけ・本体は書き替えない）。中身は tools/w618-table.js を呼ぶだけ。
//   ＊置き場：scratchpad/jobs-w618/（押しでは走らない）。窓が一段ずつ scratchpad/jobs/ へ移して押す。段の順：1 table → 2 search → 3 nested-0-3 → 4 nested-4-7 → 5 nested-8-9 → 6 explain（2〜5は段1の結果だけが要る＝順は入れ替えてよい）。
//   ＊出すもの：reports/w618-table.json・w618-folds.json・w618-table.md と標準出力（結果は専用の枝 cloud-out へ）。
//   ＊内側の上限（作法35）：当て直し 650秒・全体 1350秒（job.yml の外側は 1500秒）。見込み＝約 12〜17分（当て直し 40000手が大半）。
'use strict';
require('../../tools/w618-table.js');
