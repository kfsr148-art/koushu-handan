# 枠 1339 の 21：分け 11 の試しを分け 17 の ato.js で、付け直すのが一代目の時に回した

## 回し方
- 試し：`w1339-shirushi/tameshi-b.js`（分け 11）。元のファイルは触らず、二代目の台の一時の場所へ写し、次の所だけ替えた写しで回した。
  - 18行目 `SCRATCH`：一代目の台の道 → 二代目の台の一時の場所（分け 19 と同じ替え方）。
  - 21行目 `MOTO` の既定：使っていない（毎回 `--kakari` で渡した）。
  - 52行目 `runDir`：`jibun-nidaime` → `jibun-ichidai`（走りの紙を一代目の「自分の仕事」の場所に置く）。
  - 68・75・82・85行目：`kakari(…, 'nidaime', …)` → `kakari(…, 'ichidai', …)`（toru-na と shirushi＝付け直しを一代目が打つ）。
- 一代目の「自分の仕事」は、`jibunNoShigoto` が `KAKARI_JIBUN_DIR/nidaime-run/<紙>.txt`（生きている pid）を台を問わず読むので、その形で紙の名を渡した（job-steps.txt からは枠の番号だけで紙の名が出ず、分けた枠には印が付かない形なので使わなかった）。
- 起こした kakari：見比べの `w1337-shirushi/mae-ichidai.js`（直す前）と `w1339-shirushi/ato.js`（分け 17・直した後）。どちらも写しの列で、本物の列と `~/.claude/kakari.js` には書いていない。
- 回数：`--kai 3`（どちらも 3回）。2027-01-03、二代目の台で。

## 数（前の紙 k1 が済んでいないのに後の紙 k2 が取れた回）
| kakari | toru-na（見比べ） | 道 1（taken 無し） | 道 2（付け直しの後） | 取れた計 |
|---|---|---|---|---|
| mae-ichidai.js（直す前） | 0 | 3 | 3 | 6 |
| ato.js（直した後） | 0 | 0 | 0 | 0 |

- ato.js の道 1 は 3回とも tsuketa が空・hashiru も空＝一代目は k2 に印を付けなかった。
- ato.js の道 2 は 3回とも、先の k1 には一代目の印が付き（taken は null のまま・hashiru＝k1:ichidai）、続く k2 の付け直しは kakanai（書かない）で、hashiru は k1:ichidai だけ＝前の紙が済むまで後の紙は取れなかった。
- mae-ichidai.js は 6回とも取れた（道 1 で hashiru＝k2:ichidai、道 2 で taken＝ichidai のまま k2:ichidai が足された）。分け 11（二代目が付け直した時）の 6回と同じ数。
- toru-na はどちらの kakari でも 3回とも maeMada（k1）で断った。

## 出た字（終わりの一行ずつ）
```
{"matome":true,"kakari":"mae-ichidai.js","kai":3,"toruNa_toreta":0,"michi1_toreta":3,"michi2_toreta":3,"toreta":6,"toretaKami":["w1339-tameshi-wake-2.md"],"maeKami":["w1339-tameshi-wake-1.md"]}
{"matome":true,"kakari":"ato.js","kai":3,"toruNa_toreta":0,"michi1_toreta":0,"michi2_toreta":0,"toreta":0,"toretaKami":[],"maeKami":[]}
```

元は写しの列で回したこの一回だけ（一つの元）。本物の列での確かめではない。量の見込み 5分、かかった分 約 10分。
