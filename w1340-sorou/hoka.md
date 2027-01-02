# もう一台が先に取った紙に当たった手伝いが、次の取れる紙を取るか（枠 1340 の分け 23）

分け 1 の直し `w1340-sorou/ato.ps1` を、分け 10 の試しの台 `w1340-sorou/tameshi.ps1` で回した。頭の1枚には、回す前にもう一台（ichidai）の紙の印を置いた。

## 回し方
- 台：`tameshi.ps1 -Kami 3 -Hoka 1 -Byou 30 -Kagiri 600 -Shigoto <clone>/w1340-sorou/ato.ps1`（VAIO・local-run.ps1 で切り離して回した・2027-01-03 02:28 に台を起こした）。
- 台に足した口 `-Hoka N`：頭から N 枚に、kami-in.js と同じ形の印 `{v:1, kami, dai:'ichidai', at:今, kire:5400}` を写しの置き場の `narabi/kami-in/<名>.json` に置く。台の終わりの判定は、その N 枚を取らないで、残りを全部済ませたら OK（hoka と読んだ行が1つも無ければ NG）。
- 紙 `w9340-sorou-01..03`。01 がもう一台の紙、02・03 が取れる紙。本物の列・gh・claude・倉には触っていない（台の決めのまま）。

## 答え：当たった手伝いは、次の取れる紙を取った
回り手の記録 `nidaime-shigoto.log`（台の Root・%TEMP% の `tameshi1340-022835-*`）から：
- 02:29:55 `pool: 3 paper(s) waiting` → 02:30:05〜07 に worker 1・2・3 を起こした。
- **s1**：02:31:07 `kami-in toru w9340-sorou-01.md {"hoka":"ichidai",...}` → `claim helper said no ... (try 1): given back` → 02:31:20 `kami-in toru w9340-sorou-02.md {"ok":true,...}` → `[s1] take w9340-sorou-02.md`。
- **s2**：02:31:24 01 で `hoka:ichidai` → 返した → 02:31:36 `[s2] take w9340-sorou-03.md`。
- **s3**：02:31:25 03 は `claim lost: another worker runs it` → 02:31:36 01 で `hoka:ichidai` → 返した → 取れる紙が残っていないので `worker 3 ended: none`。
- 02:33:48 `worker 1 ended: sumi w9340-sorou-02.md`、02:34:20 `worker 2 ended: sumi w9340-sorou-03.md`。
- にせの手伝いの記録 `kiroku.tsv`：始め 02・03 の2行、終わり 02・03 とも `ok`。01 の行は無い。
- 仮の倉の main の `kawari/`：`w9340-sorou-02.txt`・`w9340-sorou-03.txt` の2本（失った変更 0）。
- kekka：02・03 の2本。01 は取られていない。
- 二重に取った紙 0。hoka と読んだ行は 02:36 までで 6 行。どの手伝いも 01 を取らなかった。

## 台の終わりの判定（続き 1 で足した）
- 台は 02:40:35 に終わった（全部で 680.8 秒・台の -Kagiri 600 秒で回りを起こすのを止めた）。`local-done-w1340-23-hoka.txt` は `OK`。
- `local-run-w1340-23-hoka.log` の終わりの一行：`OK  紙 3 枚（一枚 30 秒）・済み 2・kekka 2・二重に取った紙 0・失った変更 0（main の kawari 2）・同時に動いた手伝い 一番多い 2・3人そろうまで そろわなかった・起きた間の秒 17.6・tsugi 1・一枚の秒 平均 78.7・一番長い 86.4・回りを起こした回数 1・回りの頭 3 paper(s) waiting, up to 12 at once (max 12, slot 1000 MB)・起こした働き手 13・no paper waiting 0・もう一台の紙 1（取った 0・hoka と読んだ 13・その後に取った取れる紙 2）`
- 起こした働き手 13 のうち 11 は、下の「ついでに見えた事」の 01 を数え続けた空回り（hoka と読んだ 13）。

## ついでに見えた事（直していない・作法3）
- 02・03 が済んだ後も、回り手は 01 を「1 waiting」と数え続け、一人起こしては `hoka` で返されて `ended: none` を繰り返した（02:33:49・02:35:20・02:36:05 …）。プールの待ち数（Get-NoToru）は列の枠の印を見るが、紙の印（kami-in）は見ていないため。回りの上限（-RunMax 1500 秒）まで続くので、台の最後の判定の一行はこの記録を書いた時点でまだ出ていない。

## 元（作法62：何を・いつ・どこから）
- 取った・返した・済んだ：台の Root の `nidaime-shigoto.log`（02:29:55〜02:36:09）。
- 手伝いの始めと終わり：同じ台の `kiroku.tsv`（4 行）。
- 失った変更：同じ台の `toi.git` の `git ls-tree main kawari/`（2 本）。
- 付記：同じ刻に別の紙の台（tameshi1340-*）も %TEMP% で走っていたので、置き場は `narabi/kami-in` に 01 の印だけがある物で決めた。
