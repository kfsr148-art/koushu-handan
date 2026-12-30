# 紙 1907：作業場を分ける形の試しのやり直し（途中・二台目）

## 置いた物（`w1905-sagyouba/` から写した。元には書いていない）
- `sagyouba.ps1`・`ato/`・`moto/` … w1905 のまま写した。
- `tameshi/tsukuru.sh` … 写しの場所を `~/research/w1907-utsushi/<名>/`・錠の名を `w1907-tameshi-*` に替えた（本物の錠・w1905 の写しと取り合わない）。
- `tameshi/hito.ps1` … 直し二つと、途中の控え。
  - **字化けの元**：作業場からの押しで、push-mine の中で呼ぶ node（secret-gate）の UTF-8 の出力を PowerShell 5.1 が cp932 として読んでいた（w1905 の `hachi-2/kekka/p1.json` の `secret-gate: 1 窶ｦ 遘伜ｯ…`）。`[Console]::OutputEncoding` を UTF-8 にして読む。
  - **`Invalid revision range` の元**：もう一台の側（m2）は pull の後に m1 が先に押したため、遠くの新しい頭（f09aa2a）が手元に無い。pre-push の secret-gate が `git log <遠くの sha>..<手元の sha>` を打って `fatal: Invalid revision range` で落ち、push-mine はその `fatal:` を「ほかの訳」と見て押し直さずに止まった（`ato/push-mine.ps1:55` の `(?m)^fatal:`）。本物のもう一台は押す前に取り込むので、写しも押す直前に `fetch` する形に直した。本物の secret-gate も、遠くの sha が手元に無い時は同じく落ちる（本物の `~/.claude` は触らない約束なので直していない・見つけた事として書く）。
  - 段ごとに `kekka/<紙>.json` へ `stage`（eda／push-mine）と刻を書く。切られた紙も、どの命令の所で何秒だったかが残る。
- `tameshi/kakeru.js` … 打ち切りの既定を 600 秒に。切る時は `taskkill /T` で子の git ごと止める。切られた紙は `kirareta@<段>` と出す。
- `tameshi/kumi.json` … kiru2 に 9 枚目（q9：八つとも塞がった所へ来る紙）、butsukaru に 3 枚目（c3：同じファイルの別の行）を足した。
- `tameshi/junban.sh` … 組を一つずつ順に（hitotsu → hachi 二回 → kiru1 → kiru2 → butsukaru → mon）、組ごとに打ち切り 600 秒で回し、終わった組から `kekka.md` に `## done <名>` で足す。もう在る組は飛ばすので、切れても次の回は続きから。

## 回し方
`local-run.ps1 -Name w1907-tameshi -Script .../w1907-tameshi/tameshi/junban.sh` で裏に回し、`kumo-set.ps1`（印 w1907・終わりの印 `~/.claude/local-done-w1907-tameshi.txt`）で待ちを立てた。

## 数
まだ無い。この回（二台目の一回目）は道具の直しと裏の走りを起こした所まで。数は `kekka.md` に組ごとに出る。次の回はそれを読んで、押せた・止まった・失った変更・止まった枚の命令と秒をここに表で書く。
