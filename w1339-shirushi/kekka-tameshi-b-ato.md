# 枠 1339 分け 20：分け 11 の試し（tameshi-b.js）を分け 17 の ato.js で回した

## 回し方
- tameshi-b.js の写しを台の外の一時の場所に置き、頭の SCRATCH の道だけをこの台の一時の場所に替えて回した（中身のほかの字は替えていない・本物の列と本物の kakari.js には書かない）。
- 一回ずつ、列は写しの置き場（KAKARI_STORE）。分けた枠に紙 k1・k2、k2 は k1 の後（ato）。k1 は済んでいない。
- 二代目（KAKARI_ME=nidaime）が、toru-na（見比べ）・道 1（taken 無しの付け直し）・道 2（k1 を付けた後で k2 へ付け直す＝二代目の付け直し）を 3 回ずつ。
- 同じ写しで、直す前の w1337-shirushi/mae-ichidai.js も回して見比べた。

## 数（3 回ずつ）
| kakari | toru-na で取れた | 道 1 で取れた | 道 2（付け直し）で取れた | 計 |
|---|---|---|---|---|
| mae-ichidai.js（直す前） | 0 | 3 | 3 | 6 |
| ato.js（分け 17） | 0 | 0 | 0 | 0 |

- ato.js では、道 1 の shirushi は何も付けず（tsuketa 空）、道 2 の二度目の shirushi も付けなかった（kakanai: true）。hashiru は k1 だけのまま。
- 直す前は、どちらの道でも k2 が hashiru に載った（前の紙 k1 が kamiSumi に無いまま）。

## 終わりの行（そのまま）
- ato.js：`{"matome":true,"kakari":"ato.js","kai":3,"toruNa_toreta":0,"michi1_toreta":0,"michi2_toreta":0,"toreta":0,"toretaKami":[],"maeKami":[]}`
- mae-ichidai.js：`{"matome":true,"kakari":"mae-ichidai.js","kai":3,"toruNa_toreta":0,"michi1_toreta":3,"michi2_toreta":3,"toreta":6,"toretaKami":["w1339-tameshi-wake-2.md"],"maeKami":["w1339-tameshi-wake-1.md"]}`

## 決め
- ato.js では、付け直すのが二代目の時に、前の紙が済むまで後の紙は取れない（3 回とも 0）。
- 量：見込み 5分・かかった分 およそ 10分（tameshi-b.js の道がこの台に無く、写しで道を替えた分）。
