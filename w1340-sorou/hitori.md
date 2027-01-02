# 取れる紙が1枚の時に起きる働き手の数（枠 1340 の分け 16）

分け 1 の直し `w1340-sorou/ato.ps1`（Run-Pool の MEM_NEXT_SEC の枝を外した物）を、分け 10 の試しの台 `w1340-sorou/tameshi.ps1` で、取れる紙 1 枚で回した。

## 回し方
- 台は `tameshi.ps1 -Kami 1 -Byou 30 -Kagiri 600 -Shigoto <clone>/w1340-sorou/ato.ps1`。台の字は変えていない（分け 13 で足した `-Shigoto` で回り手の字を ato.ps1 に替えた。台の Root の字の頭 `65301c41`＝clone の ato.ps1 と同じ）。
- 一枚は 30 秒（見たいのは起きる数なので短くした）。`tsugi=1`（台の既定）。
- 本物の列・gh・claude・倉には触っていない（台の決めのまま）。
- 回した刻：2027-01-03 01:42:07 に台を起こした（VAIO・local-run.ps1 で切り離して回した）。

## 答え
- **起きた働き手：1 本だけ**（回り手の記録の `pool: worker N started` の行が 1 行・`worker 1` だけ）。
- 回りの頭：01:42:53 `pool: 1 paper(s) waiting, up to 12 at once (max 12, slot 1000 MB)` — 上限は 12 のまま、起こしたのは 1 本。
- 01:42:55 `pool: worker 1 started (pid …, 1 running, free 20000 MB, 1 waiting)`
- 01:43:23 `[s1] take w9340-sorou-01.md`（その後は `pool: listed again, 0 waiting` が続き、2 本目は起きない）
- 01:44:36 `pool: worker 1 ended: sumi w9340-sorou-01.md (1.53 min, exit 0)`
- 01:44:44 `pool: done, 1 worker(s), 1 good, 0 bad, next run 12 at once (same)`
- 台の終わりの判定：**OK**（紙 1・済み 1・kekka 1・二重に取った紙 0・失った変更 0〔main の kawari 1〕・同時に動いた手伝い 一番多い 1・一枚の秒 43.7・回りを起こした回数 1・全部で 130.7 秒）。

## なぜ 1 本で止まるか（字から）
- ato.ps1 の Run-Pool は、起きたがまだ紙に印を付けていない働き手の数（`$unclaimed`）より待っている紙（`$wait`）が多い時だけ次を起こす（`if ($ws.Count -lt $N -and $wait -gt $unclaimed -and -not $noneHold)`）。紙 1 枚では worker 1 を起こした後 `1 -gt 1` が偽で、取った後は `wait` が 0 になる。MEM_NEXT_SEC の枝を外しても、この縛りは残っている。

## 元（作法62：何を・いつ・どこから）
- 起きた数・刻：台の Root の `nidaime-shigoto.log`（%TEMP% の `tameshi1340-014216-14244`）。
- 手伝いの始めと終わり：同じ台の `kiroku.tsv`（hajime・owari 各 1 行）。
- 判定の一行：台の出力（local-run の記録）。
- 付記：同じ刻に別の紙の台（tameshi1340-*）も %TEMP% で走っていたので、置き場は台の出した道で決めた（新しい順の頭は別の台の物だった）。
