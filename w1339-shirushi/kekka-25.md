# 枠 1339 の 25：途中で返って続きの紙に替わった時も、付け直しの後に順を守るかを分け 17 の ato.js で見た

## 回し方
- 試し：`w1339-shirushi/tameshi-d.js`（この分けで新しく書いた。立て方は分け 11 の `tameshi-b.js` と同じ写しの列・作業の道は一時の場所の下だけ）。
- どの回も、分けた枠（wake・taken 無し）に紙 k1・k2（k2 は k1 の後＝`ato: {k2: [k1]}`）。二代目が k1 を `toru-na` で取り、`tochuu 1339 --kami <残り> --moto k1` で途中で返す。
  - 3回×3道とも、k1 は kamiSumi へ入り、続きの紙 `w1339-tameshi-wake-1-tsuzuki-1.md` が kami に足され、`ato[k2]` に続きの紙も足された（kaesuDame 0）。続きの紙はまだ済んでいない。
- その後に：見比べ＝`toru-na 1339 --kami k2`／道 1＝taken 無しの枝で k2 に `shirushi`／道 2＝先に続きの紙へ `shirushi`、続けて k2 へ付け直す `shirushi`。
- 起こした kakari：見比べの `w1337-shirushi/mae-ichidai.js`（直す前）と `w1339-shirushi/ato.js`（分け 17・直した後）。どちらも写しで、本物の列と `~/.claude/kakari.js` には書いていない。
- 回数：`--kai 3`（どちらも 3回）。2027-01-03、二代目の台で。

## 数（続きの紙が済んでいないのに後の紙 k2 が取れた回）
| kakari | toru-na（見比べ） | 道 1（taken 無し） | 道 2（付け直しの後） | 取れた計 | 続きの紙に印が付いた |
|---|---|---|---|---|---|
| mae-ichidai.js（直す前） | 0 | 3 | 3 | 6 | 3 |
| ato.js（直した後） | 0 | 0 | 0 | 0 | 3 |

- ato.js の道 1 は 3回とも tsuketa が空・hashiru も空。
- ato.js の道 2 は 3回とも、続きの紙には二代目の印が付き（hashiru＝続き:nidaime）、続く k2 の付け直しは kakanai（書かない）で、hashiru は続きの紙だけ＝続きの紙が済むまで後の紙は取れなかった。
- mae-ichidai.js は 6回とも取れた（道 1 で hashiru＝k2:nidaime、道 2 で続き:nidaime の横に k2:nidaime が足された）。取れた時に済んでいなかった前の紙は続きの紙（maeKami）。
- toru-na はどちらの kakari でも 3回とも maeMada（続きの紙）で断った。

## 出た字（終わりの一行ずつ）
```
{"matome":true,"kakari":"mae-ichidai.js","kai":3,"kaesuDame":0,"toruNa_toreta":0,"michi1_toreta":3,"michi2_toreta":3,"toreta":6,"tsuzukiTsuketa":3,"maeKami":["w1339-tameshi-wake-1-tsuzuki-1.md"]}
{"matome":true,"kakari":"ato.js","kai":3,"kaesuDame":0,"toruNa_toreta":0,"michi1_toreta":0,"michi2_toreta":0,"toreta":0,"tsuzukiTsuketa":3,"maeKami":[]}
```

元は写しの列で回したこの一回だけ（一つの元）。本物の列での確かめではない。量の見込み 5分、かかった分 約 10分。
