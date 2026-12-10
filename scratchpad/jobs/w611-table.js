// 雲で：枠 611 段1「表と分布」。審判の重みの採点の表（B の手全部＝まとめた表）と100点の線（ランダム100万組の上位 1/50000）を作る（読むだけ・本体は書き替えない）。中身は tools/w611-table.js を呼ぶだけ。
//   ＊出すもの：reports/w611-table.json・reports/w611-groups-a.json・reports/w611-table.md と標準出力（job.yml が reports/cloud-w611-table-<刻>.md に綴る。結果は専用の枝 cloud-out へ）。
//   ＊内側の上限（作法35）：tools/w611-table.js が当て直し 650秒・全体 1350秒で切る（job.yml の外側は 1500秒）。
//   ＊見込み（手元の小さな試しから割った見当）：当て直し（A・B 40000手＋analyze）350〜450秒＋突き合わせ 60秒＋100万組 100〜300秒＋確かめ 20万組 20〜60秒＝約 10〜15分。
//   次の段：段2 scratchpad/jobs-w611/w611-search.js → 段3 scratchpad/jobs-w611/w611-explain.js（段1の結果が出てから順に scratchpad/jobs/ へ移して押す）。
'use strict';
require('../../tools/w611-table.js');
