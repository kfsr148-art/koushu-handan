# 起こす途中で空きが 1.5GB を切った時（枠 1340 の分け 21）

分け 1 の直し `w1340-sorou/ato.ps1`（Run-Pool の MEM_NEXT_SEC の枝を外した物）を、分け 10 の試しの台 `w1340-sorou/tameshi.ps1` で回し、働き手を続けて起こしている途中で空きメモリを 1400 MB（1.5GB 未満）に落とした。

## 回し方
- 台を起こす台本 `w1340-sorou/yuka-kiri.ps1`（この分けで足した）：`tameshi.ps1 -Kami 8 -Byou 45 -RunMax 150 -Kagiri 200 -Shigoto ato.ps1` を起こし、回り手の記録に `pool: worker N started` が 3 行出た所で、台のにせの空き（台の置き場の `free.txt`・回り手が読むたびに見る）を 20000 → 1400 に書き替えるだけ。台の字と ato.ps1 の字は変えていない（台の Root の字の頭 `65301c41`＝clone の ato.ps1）。
- 働き手の kakari.js の空き（取る時の 1.5GB の決め）は `KAKARI_FREE_MB=20000` で本物の空きから切り離した。見たのは回り手が働き手を起こすかどうかだけ。
- 本物の列・gh・claude・倉には触っていない（台の決めのまま）。
- 回した刻：2027-01-03 02:17:53 に台を起こした（VAIO・local-run.ps1 で切り離して回した）。

## 答え（回り手の記録の写し）
```
02:19:03 pool: 8 paper(s) waiting, up to 12 at once (max 12, slot 1000 MB)
02:19:12 pool: worker 1 started (pid …, 1 running, free 20000 MB, 8 waiting)
02:19:13 pool: worker 2 started (pid …, 2 running, free 20000 MB, 8 waiting)
02:19:14 pool: worker 3 started (pid …, 3 running, free 20000 MB, 8 waiting)
        （02:19:15.371 台本が空きを 1400 MB に落とした）
02:19:15 pool: free 1400 MB under 2500: worker 4 waits
        （この後 1 回り目の終わりまで worker の started は 1 行も出ない）
02:22:38 pool: 8 paper(s) waiting, up to 12 at once (max 12, slot 1000 MB)   ← 台が起こし直した 2 回り目
02:22:48 pool: free 1400 MB under 1500: worker 1 waits
02:22:48 pool: free 1400 MB under 1500 with none running: the round ends (8 waiting)
02:22:48 pool: done, 0 worker(s), 0 good, 0 bad, next run 12 at once (same)
```
- **空きを落とした後、残りの 5 枚に働き手は起きなかった**（`pool: worker N started` は全部で 3 行・落とす前の 3 本だけ）。落とした 0.6 秒後の見回りで「worker 4 waits」。
- 起こし直した 2 回り目も、空き 1400 MB が床 1500 MB の下なので 1 本目から起こさず、回りを閉じた。
- 走っていた 3 本は止めていない（ato.ps1 の決め「走っている働き手は空きのために止めない」のとおり）。
- 台の判定の一行は NG（紙 8・済み 0・kekka 0・二重に取った紙 0・失った変更 0〔main の kawari 2〕・同時に動いた手伝い 一番多い 3・起こした働き手 3・回りを起こした回数 2・全部で 259.9 秒）。NG は「全部済んでいない」ためで、この試しでは残りを起こさないのが見たい形なので、当たり前に出る形。済み 0 は、働き手が取るまでに 50〜80 秒かかり、一枚 45 秒の眠りと押しの後で働き手の一回りの限り（-RunMax 150 秒）に切られたため（run-cut が 4 行）。空きの決めとは別の所。

## 元（作法62：何を・いつ・どこから）
- 起きた数・刻：台の Root の `nidaime-shigoto.log`（%TEMP% の `tameshi1340-021753-5428`）の `pool:` の行。
- 空きを落とした刻：台本の出力（local-run の記録 `kiri 02:19:15.371 started=3 free->1400`）。
- 手伝いの始めと終わり：同じ台の `kiroku.tsv`（hajime 3 行・owari 1 行）。
- 判定の一行：台の出力（台本が受けた標準出力のファイル）。
- 付記（続きの紙）：前の作業場は HEAD の錠が残って commit できなかったので、この 2 本を新しい作業場へ写して commit した。写した後の台 tameshi.ps1 には分け 20 の -Aki（既定 20000＝前と同じにせの空き）が足されているだけで、yuka-kiri.ps1 の回し方は変わらない（ato.ps1 は一字も同じ）。
- 付記：台本の終わりで台の出力を読む所が、台の子がファイルを掴んだままで落ちた（local-run の印は FAIL rc=1）。読み方を共有読みに直した（回しの中身には関わらない）。判定の一行は同じファイルを後から読んだ。
