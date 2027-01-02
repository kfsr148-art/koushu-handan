# 枠 1339 の 22：分け 12 の試しを分け 17 の ato.js で回した

## 回し方
- 試し：`w1339-shirushi/tameshi-c.js`（分け 12）。中の作業の場所の決め（`SCRATCH`）だけが一代目の台の道なので、二代目の台の一時の場所に写し、その一行だけ二代目の台の一時の場所に替えた写しで回した（diff は 20 行目の一行だけ・元のファイルは触っていない）。
- 起こした kakari：見比べの `w1337-shirushi/mae-ichidai.js`（直す前）と `w1339-shirushi/ato.js`（分け 17・直した後）。どちらも写しの列で、本物の列と `~/.claude/kakari.js` には書いていない。
- 回数：`--kai 3`（どちらも 3回）。2027-01-03、二代目の台で。

## 数
| kakari | 見比べ toru-na で一代目が取れなかった | 道（二代目の付け直しの後）で一代目が取れなかった | 枠の行に付いた taken | 一代目への返り |
|---|---|---|---|---|
| mae-ichidai.js（直す前） | 0 | 3 | nidaime | `{"hoka":"nidaime"}` で断られた |
| ato.js（直した後） | 0 | 0 | 無し（null のまま） | 3回とも k1 を取れた |

- ato.js の道は 3回とも、二代目の `shirushi` が tsuketa `["1339"]` を返した後も枠の行は `wake: true・taken: null` のままで、続けて一代目が `toru-na 1339 --kami w1339-tameshi-wake-1.md` で紙を取れた（hashiru に `w1339-tameshi-wake-2.md:nidaime` と `w1339-tameshi-wake-1.md:ichidai` の二つ）。
- mae-ichidai.js は分け 12 の数（道で 3回とも取れない・taken nidaime・hoka nidaime）と同じに出た。

## 出た字（終わりの一行ずつ）
```
{"matome":true,"kakari":"mae-ichidai.js","kai":3,"toruNa_torenai":0,"michi_torenai":3,"torenai":3,"takenBy":["nidaime"],"kotae":[{"hoka":"nidaime"}]}
{"matome":true,"kakari":"ato.js","kai":3,"toruNa_torenai":0,"michi_torenai":0,"torenai":0,"takenBy":[],"kotae":[]}
```

元は写しの列で回したこの一回だけ（一つの元）。本物の列での確かめではない。
かかった分：約5分（見込み 5分）。
