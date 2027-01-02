# 枠 1339 の 19：分け 10 の試しを分け 17 の ato.js で回した

## 回し方
- 試し：`w1339-shirushi/tameshi-a.js`（分け 10）。中の作業の場所の決め（`SCRATCH`）だけが一代目の台の道なので、二代目の台の一時の場所に写し、その一行だけ二代目の台の一時の場所に替えた写しで回した（diff は 20 行目の一行だけ・元のファイルは触っていない）。
- 起こした kakari：見比べの `w1337-shirushi/mae-ichidai.js`（直す前）と `w1339-shirushi/ato.js`（分け 17・直した後）。どちらも写しの列で、本物の列と `~/.claude/kakari.js` には書いていない。
- 回数：`--kai 3`（どちらも 3回）。2027-01-03、二代目の台で。

## 数
| kakari | 型 A 前（一代目の印） | 型 A 後（二代目の付け直しの後） | 消えた | 型 B 飛ばした順 |
|---|---|---|---|---|
| mae-ichidai.js（直す前） | 3 | 0 | 3 | 3 |
| ato.js（直した後） | 3 | 3 | 0 | 0 |

- ato.js の型 A は 3回とも、付け直し（二代目の `shirushi`・tsuketa 1339）の後に hashiru が `w1339-tameshi-wake-1.md:ichidai` と `w1339-tameshi-wake-2.md:nidaime` の二つ残った＝一代目の印が残った。
- ato.js の型 B は 3回とも tsuketa が空で、前の紙が済んでいない紙には印を付けなかった。
- mae-ichidai.js は分け 10 の数（前 3・後 0・消えた 3／飛ばした順 3）と同じに出た。

## 出た字（最後の二行ずつ）
```
{"kata":"A","kakari":"mae-ichidai.js","kai":3,"mae":3,"ato":0,"kieta":3}
{"kata":"B","kakari":"mae-ichidai.js","kai":3,"tobashita":3}
{"kata":"A","kakari":"ato.js","kai":3,"mae":3,"ato":3,"kieta":0}
{"kata":"B","kakari":"ato.js","kai":3,"tobashita":0}
```

元は写しの列で回したこの一回だけ（一つの元）。本物の列での確かめではない。
