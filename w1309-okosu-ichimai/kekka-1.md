# 枠 1309 分け 1 の結果（紙 w1309-okosu-ichimai-wake-1・二代目の台・2027-01-02）

## 直した所
- `ato/idle-wake.js` の retsuToreru：分けた枠（x.wake）だけ、`K.wakeAki(x)`（誰も走らせていない紙）を一枚ずつ `K.yareruMiru(st, cache, x, who, <紙の名>)` で見て、一枚でも ok なら取れる枠に数える。分けていない枠は今のまま（名を渡さずに見る）。ほかは足していない（「余計なもん足すなよ」）。
- 控え（直す前）：`mae/idle-wake.js`（元は main の `w1306-okoshi-kotoba/ato/idle-wake.js`、一字も変えていない）。`diff mae/idle-wake.js ato/idle-wake.js` は retsuToreru の2行が3行（注1行＋直し2行）になっただけ。
- `node --check ato/idle-wake.js` は通った。

## 常駐の ~/.claude/idle-wake.js について
- この台（二代目）の `~/.claude/idle-wake.js` は窓の頃の295行の物で、retsuToreru が無い（列を見る常駐は一代目の台の物）。なので、この台の `~/.claude/idle-wake.js` には手を入れず、控えの写し（idle-wake.js.w1309-mae）も作っていない。直しは repo の `w1309-okosu-ichimai/ato/idle-wake.js` に置いた（分け 2 の雲の台本 kumo1309.js が読む所・一代目の常駐へ入れる時の元）。

## 試し（tameshi1309-1.js・写しの列）
- 写しだけ：KAKARI_STORE／KAKARI_HOME は一時の置き場、IW_RETSU は使わない。本物の列・gh・ntfy・push・claude -p は叩かない。retsuToreru() だけを kumo1309/retsu.js で切り出して走らせる。
- 列：枠 9801 を3枚に分ける（1枚目はこの台に無い道 ~/.claude/nai-w1309/koko.js＝やれない紙）、枠 9802 を2枚に分ける（1枚目がやれない紙）、分けない枠 9803。手の空いた台2つ（ichidai・nidaime）が毎分 retsuToreru() の名指した枠だけ toru-na で取り、紙の分だけ持って sumi。刻は KAKARI_NOW を一分ずつ進めて0〜120分。
- 数え方（前と後で同じ）：
  - 残り＝その刻に、この台でやれるのに済んでいない・誰も走らせていない紙の数
  - 取り逃し＝毎分・手の空いた台ごとに、誰も走らせていないやれる紙が在るのに retsuToreru() がその枠を名指さなかった数（紙×台×分の和）

| 刻 | 直す前 残り | 直す前 取り逃し | 直した後 残り | 直した後 取り逃し |
|---|---|---|---|---|
| 30分 | 3 | 144 | 0（走り2） | 0 |
| 1時間 | 3 | 324 | 0 | 0 |
| 2時間 | 3 | 684 | 0 | 0 |

- 前も後も：二重取り 0・やれない紙を取った 0・やれない紙は済みにならずに残る。
- 直す前は、やれない紙が一枚まざった 9801・9802 が2時間ずっと名指されず、やれる3枚（9801 a・b、9802 a）が残ったまま。9803 だけが済んだ。
- kakari.js を一代目の写し（w1306-okoshi-kotoba/kakari-ichidai.js）に替えても同じ数（`node tameshi1309-1.js --kakari ../w1306-okoshi-kotoba/kakari-ichidai.js`）。
- 分け 2 の軽い回し `node kumo1309.js --kai 1 --karui`（直した後を読む）：ALL OK (10/10)。直す前は同じ列で retsuToreru() が [] を返した。12人同時二回の本回しは分け 2 のとおり雲で回す。
