# 紙 1996：12-29〜31 の block-wait.log の「弾いた」を、名の決めの行だけに絞って前と後に流した数

- 流し方：`node nagasu-1992.js kiroku --na --taba i/4`（i＝1〜4・一束 11〜12 秒）→ `node kiroku-wake-1996.js kazu`。束の結果は命令の字を含むので倉には置かず `%TEMP%/w1996-kiroku/` に残した（ここには数と形だけ）。
- 前＝main の今の block-wait.js（紙 1980）・後＝kugiri を当てた block-wait.js（紙 1992）＋ 紙 1996 の kugiri.js。
- 名の決め（`kiroku-kime-1996.js`）：sleep・Start-Sleep・gh run watch・見るループ・timeout で包んだループ・手元の待ち（local-run）・雲の走り（gh workflow run）・panel-check・check-all・check.js。「道具の時間切れ N 秒」「~/.claude を丸ごと探す grep -r」「時間切れの前置き」「錠」は名の決めではないので入れない。

## 数

| | 行 | 違う字 |
|---|---|---|
| 12-29〜31 の「弾いた」 | 1,263 | |
| そのうち名の決め | 245 | 237 |
| 前で止まる | 142 | |
| 後で止まる | 127 | |
| 前で止め・後で通す | 15 | 15 |
| 前で通し・後で止める | 0 | 0 |
| 前も後も通す | 103 | 102 |
| 落ちた見張り（前・後） | 0・0 | |

## 間違い止めと見逃し（窓が字を目で見て分けた）

| 分け | 行 | 中身 |
|---|---|---|
| 前で止め・後で通す（直った間違い止め） | 15 | どれも読むだけ（`sed -n`・`grep -n`・`cat`・`head`・`ls` で local-run.ps1・kumo-run.ps1・check.yml・voice-m4a.yml を読む、`node --check` の後に読む）。本当に名を走らせる物は 0 |
| 後で止める・名を走らせる（正しい止め） | 99 | `sleep N`・`Start-Sleep N`・`node panel-check.js`・`powershell -File …local-run.ps1 -Name`・`gh workflow run`・`gh run watch`・`while/until … gh run view` |
| 後で止める・記録の字が切れて分からない | 25 | 記録が命令を 120 字で切ったので引用が閉じず、kugiri が「分からない」→字全体で見た。19 は本当に待つ（`sleep 20; cat …` など）。6 は読む・書くだけ（`grep -n "…Start-Sleep…"`・`grep -nE "check-all\|…"`・`grep -E "弾いた（(sleep\|…"`・`head local-run.ps1; grep -nE "Start-Process\|…"`・`sed -i 's/( sleep 4; …'`・`F1=check-all.js; F2=panel-check.js; …`）。本物の字は引用が閉じているので、後の kugiri なら区切って見る |
| 後で止める・分からない（切れではない） | 3 | 2 は本当に待つ（`…; Start-Sleep -Milliseconds 500`・`sleep 20; B=$(…)`）。1 は PowerShell の変数が頭（`$f='…local-run.ps1'; ReadAllBytes`）で、読むだけなのに止める（間違い止めのまま） |
| 見逃し（後で通すのに本当に名を走らせる・前は止めた） | **0** | |

- 前も後も通す 103 行は、前と後で判じが同じ。中には、記録の字が 120 字で切れて待つ所（sleep）が見えない形（`for i in $(seq …); do … gh run view`・`until grep -q …`・`while true; do for f in …`）が在る。記録の字からは前も後も名が見えない（直しのせいではない）。

## 間違い止めで打ち直した数（無駄）

| | 前 | 後 |
|---|---|---|
| 間違い止め（止めるたびに一回打ち直す） | 22 | 7 |
| そのうち記録の字の切れによる物 | 6 | 6 |
| 切れを除いた数 | 16 | 1 |

前の 22＝直った 15＋切れ 6＋PowerShell の変数の頭 1。後の 7＝切れ 6＋PowerShell の変数の頭 1。
