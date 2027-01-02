# 枠 1316 分け 1：結果（途中）

## 1. stash が残る訳と直し
- 訳：`~/.claude/push-mine.ps1` の Repair-Autostash は、全部戻せた時（常駐が書き換えたファイルは今の字・ほかは stash の字へ checkout）も stash@{0} を落とさずに返していた（戻せた道でも戻せなかった道でも stash が一つ残る）。
- 直し：全部戻せた時だけ、この取り込みで増えた stash@{0} を一つ落とす（`git stash drop -q stash@{0}`）。落とさずに残すのは：増えたのが一つでない／書き換えられたファイルが先に入った commit と重なる／stash@{0} が途中で入れ替わった／戻したファイルが stash の字と違う／戻せなかった（今まで通り 8 で止まり stash は残る）。
- 控え：`~/.claude/push-mine.ps1.w1316-mae`（直す前の字と同じ字なのを cmp で確かめた）。直した後の PowerShell の構文の誤り 0。

## 2. 測り（途中）
- nise1314.js の写し（%TEMP%/w1316-nise/{mae,ato}）：mae の回り 1 が台の 28 秒で切れた（code 143・最後の字「先を越された。0 秒待ってから取り込む」・rebase の途中 なし・stash 0）。手元の前面 30 秒に一回りが収まらないので、回り 1〜3 の数は雲へ（分け 3）。回り 1 は数に入れない。
- Repair-Autostash だけを取り出した試し `repair1316.ps1`（写しの倉・git push 無し）：mae（w1316-mae）の結果
  - 一（常駐が state.json を書き換え・b.txt は戻せる）：ok・stash 1 が残った ← 直す所
  - 二（書き換えたファイルが先に入った commit と重なる）：ok・stash 1
  - 三（戻せない）：ok でない・stash 1（残すのが正しい）
  - 四・ato の四つ：前面 30 秒を超えて背後へ回ったので止めた（数はまだ）。ato で一が stash 0、二・三・四が stash 残り、になるはず（未確かめ）
