# 空きメモリが 1.5GB を切っている時に起きる働き手の数（枠 1340 の分け 20）

分け 1 の直し `w1340-sorou/ato.ps1` を、分け 10 の試しの台 `w1340-sorou/tameshi.ps1` で、にせの空きメモリ 1400 MB（1.5GB＝1500 MB を切る値）・取れる紙 2 枚で回した。

## 回し方
- 台は `tameshi.ps1 -Kami 2 -Byou 30 -Kagiri 60 -Aki 1400 -Shigoto <clone>/w1340-sorou/ato.ps1`。
- 台に `-Aki`（にせの空きメモリの MB・台の `free.txt` に書く・既定 20000 で今までと同じ）を足した。`-Aki` が 1500 未満の時の合格は「起こした働き手 0・kekka 0・同時に動いた手伝い 0」。出力の行に `空き <MB>` を足した。ほかの字は変えていない。
- 回り手の字の頭 `65301c41`（分け 16 と同じ ato.ps1）。
- 本物の列・gh・claude・倉には触っていない（台の決めのまま）。
- 回した刻：2027-01-03 02:07:13 に台を起こした（VAIO・local-run.ps1 で切り離して回した）。02:09:24 に終わった。

## 答え
- **起きた働き手：0 本**（回り手の記録に `pool: worker N started` の行が無い・にせの手伝いの記録 `kiroku.tsv` は 0 行）。
- 回りは 2 回起こされ、2 回とも同じ形で終わった：
  - 02:08:27 `pool: 2 paper(s) waiting, up to 12 at once (max 12, slot 1000 MB)`
  - 02:08:33 `pool: free 1400 MB under 1500: worker 1 waits`
  - 02:08:33 `pool: free 1400 MB under 1500 with none running: the round ends (2 waiting)`
  - 02:08:33 `pool: done, 0 worker(s), 0 good, 0 bad, next run 12 at once (same)`
  - 2 回目：02:09:10〜02:09:16 に同じ 4 行。
- 台の終わりの判定：**OK**（紙 2・済み 0・kekka 0・二重に取った紙 0・失った変更 0・同時に動いた手伝い 一番多い 0・起こした働き手 0・回りを起こした回数 2・空き 1400 MB・全部で 85.4 秒）。
- 紙が 2 枚待っていて上限が 12 のままでも、空きが床（1500 MB・`MEM_YUKA_MB`）を切っている間は一人目も起きない。分け 1 で MEM_NEXT_SEC の枝を外しても、床の縛りは残っている。

## 元（作法62：何を・いつ・どこから）
- 起きた数・刻・床の行：台の Root の `nidaime-shigoto.log`（%TEMP% の `tameshi1340-020722-13784`）。
- 手伝いの始めと終わり：同じ台の `kiroku.tsv`（0 行）。
- 判定の一行：台の出力（local-run の記録 `local-run-w1340-20.log`）。
- かかった分：見込み 10 分・かかったのは約 15 分（台を組む・回す・書く）。
