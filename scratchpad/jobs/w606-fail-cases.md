# 枠 606：白枠の「済んだ」の落ち方（2026-12-10・hataraki-1）

道：パネル（panel.html の hopDone）→ ntfy の宛先（ヨシの釦と同じ・端末の localStorage `kh-yoshi-topic`）へ本文 `hop-done <key>`
→ VAIO の `~/.claude/yoshi-btn-recv.js`（inbox-watch.ps1 が30秒おきに起こす）→ `node human-op.js drop --key <key> --why "本人がパネルで済んだを押した・<押した刻>"`
→ `~/.claude/human-op-open.json` から落ち、`~/.claude/human-op-log.tsv` に drop の一行。
key は human-op.js の view と panel-view.js の humanOpView が state.json の panelView.humanOp に新しく載せる。

パネルの控え（端末の localStorage `kh-hop-pend`・判じは PanelCore.hopSettle）：sent＝隠して待つ／gone＝写しから消えた（10分は古い写しでも隠す）／ng＝戻して「送れていない」。

## パネル側（panel-check.js ⑰ の「白枠の『済んだ』『まだ』（枠 606）」・--static で回る・16通り）

| 落ち方 | 起こし方 | 結果 |
|---|---|---|
| 電波が無い | fetch が落ちる（reject） | 行が戻り「送れていない」・送りは1回 |
| （同類）ntfy が断る | fetch が ok:false | 行が戻り「送れていない」 |
| （同類）宛先が無い | ybTopic() が空 | 送らずに「送れていない」 |
| 郵便受けが詰まる（5分見に行けていない） | 送れた後、写しにその key が残ったまま 9分→10分 | 9分は隠したまま・10分で戻して「送れていない」 |
| VAIO が寝ている | 上と同じ（パネルからは見分けない。10分の決めで拾う） | 同上 |
| 同じ行を二度押す | 済んだの後に hopDone を重ねて呼ぶ | 送りは1回だけ（sent の間は送らない）。VAIO 側も下の表のとおり一度だけ落とす |
| 押した後に写しが古いまま届く | VAIO で落ちた写し（key 無し）→ 古い写し（key 在り）を続けて渡す | 控えは gone・古い写しでも隠したまま（10分） |
| （足し）読み直し直後 | 写しを読む前（hopReady=false・一覧が空） | 控えを消さない |
| （足し）key の無い古い写し | VAIO の台本がまだ古い時 | 送らずに「送れていない」 |
| （足し）写しから消えた ng の行 | 一覧が空 | 控えも消え、箱も作らない |

ほか：押すと一行目のすぐ下に「済んだ」「まだ」（二行目の前）・まだで元に戻る（送らない）・送れていないからもう一度済んだで送り直す。confirm・clipboard・fallback を使っていない事も見る。

## VAIO 側（作り値：YB_HOME＝scratchpad の koushu-w606home・YB_FAKE＝偽の ntfy 四行。本物の ntfy・本物の ~/.claude は叩いていない）

送り：`hop-done n:606`・同じのをもう一度・`hop-done h:2026-12-10 09:00:00`（空白入りの key）・`hop-done n:999`（無い名）

結果（`{"見た":4}`）：
1. 白枠を落とした（n:606）
2. 捨てた：白枠にもう無い（n:606・二度押しか、もう落ちた）← human-op.js drop は無い名なら `{"dropped":0}` で何も書かない
3. 白枠を落とした（h:2026-12-10 09:00:00）
4. 捨てた：白枠にもう無い（n:999）

human-op-log.tsv（二行だけ・二度押しの分は無い）：
```
2026-12-10 09:56:03	drop	n:606	本人がパネルで済んだを押した・2026-12-11 23:40:00：一行目
2026-12-10 09:56:04	drop	h:2026-12-10 09:00:00	本人がパネルで済んだを押した・2026-12-11 23:40:10：二行目
```
（押した刻は ntfy の time。試しの値は作り物）
human-op-open.json は `{"items":[]}`。本物の ~/.claude/human-op-log.tsv に試しの行は入っていない。
view の出力に key が載る：`[{"key":"n:606","frame":"枠606","line":"一行目",...}]`
