# 休みの合図が入っている時に起きる働き手の数（枠 1340 の分け 26）

分け 1 の直し `w1340-sorou/ato.ps1` を、分け 10 の試しの台 `w1340-sorou/tameshi.ps1` で、休みの合図（仮の枝の `iki/yasumi-ni.json` に `{"on":true}`）を入れ、取れる紙 2 枚・空きメモリはにせの 20000 MB（床の縛りが効かない値）で回した。

## 回し方
- 台は `tameshi.ps1 -Kami 2 -Byou 30 -Kagiri 60 -Yasumi -Shigoto <clone>/w1340-sorou/ato.ps1`。
- 台に `-Yasumi`（台の仮の枝 `branch\iki\yasumi-ni.json` に `{"on":true,"at":<秒>}` を書く・既定は書かないので今までと同じ）を足した。`-Yasumi` の時の合格は「起こした働き手 0・kekka 0・同時に動いた手伝い 0・回り手の記録に `pool: yasumi` の行が一つ以上」。出力の行に `休み on（pool: yasumi N 回）／off` を足した。ほかの字は変えていない。
- 回り手の字の頭 `65301c41`（分け 16・20・22 と同じ ato.ps1）。台の Root の字：kakari.js `aad2ed13`・kami-in.js `29b3a627`・sagyouba.ps1 `8aa4a3fb`。
- 回り手は -FakeBranch の時 `<FakeBranch>\iki\yasumi-ni.json` を読む（ato.ps1 の Read-Yasumi・w1794 の段）。本物の列・gh・claude・倉には触っていない（台の決めのまま）。
- 回した刻：2027-01-03 02:55:27 に台を起こした（VAIO・local-run.ps1 で切り離して回した）。02:57:32 に終わった。

## 答え
- **起きた働き手：0 本**（回り手の記録に `pool: worker N started` の行が 0・にせの手伝いの記録 `kiroku.tsv` は 0 バイト・kekka 0 枚）。
- 回りは 2 回起こされ、2 回とも紙を取らずに終わった：
  - 02:56:27 `yasumi: sign on: no new paper is taken (a paper running goes to its end) (yonda)`
  - 02:56:50 `pool: yasumi (iki/yasumi-ni.json on): 2 paper(s) waiting, none taken this run`
  - 02:57:27 `pool: yasumi (iki/yasumi-ni.json on): 2 paper(s) waiting, none taken this run`
- 紙が 2 枚待っていて、空きメモリも足りている（20000 MB）のに、`pool: N paper(s) waiting, up to …` の行（働き手を出す段）まで一度も進まなかった（台の「回りの頭 無い」）。
- 台の終わりの判定：**OK**（紙 2・済み 0・kekka 0・二重に取った紙 0・失った変更 0・同時に動いた手伝い 一番多い 0・起こした働き手 0・回りを起こした回数 2・休み on（pool: yasumi 2 回）・全部で 84.9 秒）。

## 元（作法62：何を・いつ・どこから）
- 起きた数・刻・休みの行：台の Root の `nidaime-shigoto.log`（%TEMP% の `tameshi1340-025536-5300`）。
- 手伝いの始めと終わり：同じ台の `kiroku.tsv`（0 バイト）。
- 判定の一行：台の出力（local-run の記録 `local-run-w1340-26.log`）。
- かかった分：見込み 10 分・かかったのは約 12 分（台に口を足す・回す・書く）。
