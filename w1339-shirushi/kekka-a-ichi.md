# 枠 1339 分け 2：付け直すのが一代目の時、二代目の印が残るか（測った数）

分け 10 の試し（tameshi-a.js の型 A）の役を入れ替えた tameshi-a-ichi.js で、分け 17 の ato.js と、見比べに直す前の w1337-shirushi/mae-ichidai.js を、写しの列で各 3回ずつ回した（2027-01-03・二代目の機）。
本物の列と ~/.claude/kakari.js には書いていない（作業の道はこの機の一時置き場の下だけ）。

一回の試し：分けた枠（wake・taken 無し）に紙 k1・k2 → 二代目が toru-na で k2 を取る → 一代目が shirushi で付け直す → 二代目の hashiru（前・後）と全体の印 taken を数える。

- 型 R：一代目の自分の仕事が nidaime-run/k1.txt（紙の名の有る付け直し）
- 型 J：一代目の自分の仕事が job-steps.txt の「仕事: 枠 1339」（紙の名の無い付け直し）

| kakari | 型 | 回 | 二代目の印 前 | 後 | 消えた | 全体に台の印（taken）が付いた回 |
|---|---|---|---|---|---|---|
| ato.js（分け 17） | R | 3 | 3 | 3 | 0 | 0 |
| ato.js（分け 17） | J | 3 | 3 | 3 | 0 | 0 |
| mae-ichidai.js（直す前） | R | 3 | 3 | 0 | 3 | 3 |
| mae-ichidai.js（直す前） | J | 3 | 3 | 3 | 0 | 3 |

見た事：
- ato.js では、一代目が付け直しても二代目の印は 3回とも残った。型 R では一代目の k1 だけが hashiru に足され（`k2:nidaime`・`k1:ichidai`）、型 J では何も付けなかった（紙の名が無いので分けた枠には付けない）。taken は 6回とも null のまま。
- 直す前の mae-ichidai.js では、型 R で 3回とも二代目の印が消え（hashiru が `k1:ichidai` だけになる）、型 J でも 3回とも全体に taken=ichidai が付いた。直す前は一代目の付け直しでも同じ不具合が起きていて、ato.js で起きなくなった事を両方の向きで数えた。

回し方（clone の直下で）：

```
node w1339-shirushi/tameshi-a-ichi.js
node w1339-shirushi/tameshi-a-ichi.js --kakari w1337-shirushi/mae-ichidai.js --ba <一時置き場>/w1339-ichi-mae
```
