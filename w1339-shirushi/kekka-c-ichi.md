# 枠 1339 分け 23：付け直すのが一代目の時、二代目がほかの紙を取れるか（測った数）

分け 12 の試し（tameshi-c.js）の役を入れ替えた tameshi-c-ichi.js で、分け 17 の ato.js と、見比べに直す前の w1337-shirushi/mae-ichidai.js を、写しの列で各 3回ずつ回した（2027-01-03・二代目の機）。
本物の列と ~/.claude/kakari.js には書いていない（作業の道はこの機の一時置き場の下だけ）。

一回の試し：分けた枠（wake・taken 無し）に紙 k1・k2（前後の縛り無し）→ 一代目が付け直す → 二代目が toru-na で k2 を取れるかを数える。

- 見比べ toru-na：一代目が toru-na で k1 を取る（付け直しではない）
- 型 R：一代目が shirushi・自分の仕事は nidaime-run/k1.txt（紙の名の有る付け直し）
- 型 J：一代目が shirushi・自分の仕事は job-steps.txt の「仕事: 枠 1339」（紙の名の無い付け直し）

| kakari | 回 | toru-na で二代目が取れなかった | 型 R で取れなかった | 型 J で取れなかった | 計 | 全体に付いた台の印 |
|---|---|---|---|---|---|---|
| ato.js（分け 17） | 3 | 0 | 0 | 0 | 0 | 無し |
| mae-ichidai.js（直す前） | 3 | 0 | 3 | 3 | 6 | ichidai |

見た事：
- ato.js では、一代目が付け直しても二代目は 3回とも（型 R・型 J とも）k2 を取れた。型 R では hashiru が `k1:ichidai`・`k2:nidaime`、型 J では一代目は何も付けず（tsuketa 空）`k2:nidaime` だけ。taken は 9回とも null のまま。
- 直す前の mae-ichidai.js では、型 R・型 J とも付け直しで全体に taken=ichidai が付き、二代目の toru-na は `{"hoka":"ichidai"}` で断られた（6回）。分け 12 の不具合は向きを替えても起き、ato.js で起きなくなった。

終わりの行（そのまま）：
- ato.js：`{"matome":true,"kakari":"ato.js","kai":3,"toruNa_torenai":0,"R_torenai":0,"J_torenai":0,"torenai":0,"takenBy":[],"kotae":[]}`
- mae-ichidai.js：`{"matome":true,"kakari":"mae-ichidai.js","kai":3,"toruNa_torenai":0,"R_torenai":3,"J_torenai":3,"torenai":6,"takenBy":["ichidai"],"kotae":[{"hoka":"ichidai"}]}`

回し方（clone の直下で）：

```
node w1339-shirushi/tameshi-c-ichi.js
node w1339-shirushi/tameshi-c-ichi.js --kakari w1337-shirushi/mae-ichidai.js --ba <一時置き場>/w1339-c-ichi-mae
```

量：見込み 5分・かかった分 およそ 8分（tameshi-c.js の道がこの機に無く、役を入れ替えた写しを作った分）。
