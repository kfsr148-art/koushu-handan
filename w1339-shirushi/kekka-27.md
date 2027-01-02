# 枠 1339 分け 27：再起動の後の付け直しで、自分の印が戻り、もう一台の印も残るか（測った数）

分け 17 の ato.js と、見比べに直す前の w1337-shirushi/mae-ichidai.js を、新しい試し tameshi-27.js で写しの列に各 3回ずつ回した（2027-01-03・二代目の機）。
本物の列と ~/.claude/kakari.js には書いていない（作業の道はこの機の一時置き場の下だけ・刻は KAKARI_NOW で進めた）。

一回の試し（再起動する台を A、もう一台を B）：分けた枠（wake・taken 無し）に紙 k1・k2 → B が toru-na で k1、A が toru-na で k2 を取る → A が再起動で黙り、生きている印の切れ目（二代目 30分・一代目 60分）の 1分後に B が ima を呼ぶ（B の hazusu が A の k2 を外す）→ 再起動の後の A が nidaime-run/k2.txt（生きている pid）を置いて shirushi で付け直す → A の k2 が戻ったか・B の k1 が残ったか・全体の印 taken が付いたかを数える。

- 型 N：二代目が再起動（A＝二代目・B＝一代目）
- 型 I：一代目が再起動（A＝一代目・B＝二代目）

| kakari | 型 | 回 | A の印が外れた | A の印が戻った | B の印が残った | 全体に台の印（taken）が付いた回 |
|---|---|---|---|---|---|---|
| ato.js（分け 17） | N | 3 | 3 | 3 | 3 | 0 |
| ato.js（分け 17） | I | 3 | 3 | 3 | 3 | 0 |
| mae-ichidai.js（直す前） | N | 3 | 3 | 3 | 0 | 3 |
| mae-ichidai.js（直す前） | I | 3 | 3 | 3 | 0 | 3 |

見た事：
- ato.js では、再起動の後の付け直しで A の k2 が 6回とも hashiru に戻り、B の k1 も 6回とも残った（hashiru が `k1:B`・`k2:A` の二つ）。taken は 6回とも null のまま。
- 直す前の mae-ichidai.js では、A の k2 は戻るが、6回とも全体に taken=A が付き、hashiru が `k2:A` だけになって B の k1 が消えた。直す前は再起動の後の付け直しで、もう一台の印を消していた。ato.js ではどちらの台が再起動しても起きなくなった。

回し方（clone の直下で）：

```
node w1339-shirushi/tameshi-27.js
node w1339-shirushi/tameshi-27.js --kakari w1337-shirushi/mae-ichidai.js --ba <一時置き場>/w1339-27-mae
```
