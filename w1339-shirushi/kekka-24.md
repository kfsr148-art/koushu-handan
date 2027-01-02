# 枠 1339 の 24：分け 17 の ato.js で、前の紙が済んだら後の紙がすぐ取れるのを見た

## 回し方
- 試し：`w1339-shirushi/tameshi-d24.js`（この紙で足した。初めは tameshi-d.js の名で置いたが main へ届く前に分け 25 が同じ名で別の試しを入れたので、上書きせずこの名で置き直した。中身は初めの commit 60b8c66cb の tameshi-d.js と一字も違わない）。`ato.js` と `~/.claude/sumi-akashi.js` を一時の場所（`%TEMP%/w1339-tameshi/d`）へ写し、写しの列で回した。本物の列と `~/.claude/kakari.js` には書いていない。
- どの回も：分けた枠に紙 k1・k2、k2 は k1 の後（`ato: {k2: [k1]}`）。
  1. 一代目が `toru-na 1339 --kami k1` で k1 を取る。
  2. 二代目が `toru-na 1339 --kami k2` → maeMada で断られるのを見る。
  3. 一代目が `sumi 1339 --kami k1`（写しの証拠の表：見た数一つ）で k1 を済みにする。
  4. 済んだ直後に、二代目が道ごとに k2 を取れるか見る：道 A＝`toru-na --kami k2`（名指し）／道 B＝`toru`（名指し無し）／道 C＝`shirushi`（付け直しの枝・nidaime-run/k2.txt）。
- 取れた＝k2 が二代目の hashiru に載り、k2 の前の紙が全部 kamiSumi に在る。
- 回数：`--kai 3`（道ごとに 3回・計 9回）。2027-01-03、二代目の台で。

## 数
| 見た所 | 回 | 数 |
|---|---|---|
| 済む前の toru-na k2 が maeMada で断られた | 9 | 9 |
| 済んだ後 道 A（toru-na 名指し）で取れた | 3 | 3 |
| 済んだ後 道 B（toru）で取れた | 3 | 3 |
| 済んだ後 道 C（shirushi）で取れた | 3 | 3 |
| 済んでから取れるまで（一手の ms の一番長い物） | 9 | 445 |

- 9回とも、sumi の返りは `kamiSumi: k1・nokori: [k2]`、その次の一手で hashiru＝`k2:nidaime`。待ちも二手目も要らなかった。
- 一回目は写しの横に sumi-akashi.js が無く、sumi が「証拠を見られないので済みにしない」で断り 9回とも取れなかった（試しの立て方の抜け）。写しを足して回し直したのが上の数。

## 出た字（終わりの一行）
```
{"matome":true,"kakari":"ato.js","kai":3,"mae_kotowari":9,"A_toreta":3,"B_toreta":3,"C_toreta":3,"msMax":445}
```

元は写しの列で回したこの一回だけ（一つの元）。本物の列での確かめではない。量の見込み 5分、かかった分 約 15分。

## 続きの紙で回し直した分（2027-01-03）
- 置き直した tameshi-d24.js を `--kai 1` で回し直した（道ごとに 1回・計 3回・20秒）。済む前は 3回とも maeMada で断り、済んだ後は道 A・B・C とも 1回ずつ取れた（3/3・一手の一番長い物 1762ms）。
```
{"matome":true,"kakari":"ato.js","kai":1,"mae_kotowari":3,"A_toreta":1,"B_toreta":1,"C_toreta":1,"msMax":1762}
```
