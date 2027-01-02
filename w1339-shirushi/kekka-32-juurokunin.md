# 枠 1339 の 32：直す前の mae-ichidai.js の写しで、付け直しを混ぜた16人同時（juurokunin.js で測り直し）

## 訳
- 前の回（commit 3be9cb740・`juuroku-mae.js`・`juuroku-mae.md`）は自分で作った試しで数えていた。同時の試しは `w1326-juurokunin/juurokunin.js` で回す決まり（w1326）なので、juurokunin.js を書き替えずに、その `--ippo`（紙を持つ間の一手）で付け直しを混ぜて測り直した。
- 一手：`w1339-shirushi/ippo-32.js`。持っている紙について、付け直しの前に自分の台の印を見る → `shirushi [{waku, kami}]` で付け直す → もう一度見る。半分の確率で、持っていない済んでいない紙を一枚選び toru をせず shirushi だけで始める（resume の形）。走りの控え hashiru に {その紙, 自分の台} が新しく載ったら「shirushi で取れた」として答えを書いて sumi まで回す。
- 数え：`w1339-shirushi/kazoe-32.js`（控えを読むだけ）。

## 回し方
- `node w1326-juurokunin/juurokunin.js --kakari <写し>/mae-ichidai.js --ippo w1339-shirushi/ippo-32.js --kata doji --na w1339w32[b]`（人数 16・回数 2 は道具の固定）。写しは `%TEMP%/w1339-32-utsushi/`。本物の列・~/.claude/kakari.js・ntfy・push には触っていない。
- 回 A（`kekka-w1339w32-20270102-154613`）：写しの横に sumi-akashi.js が無く、済みが全部「sumi-akashi.js が無い」で断られた（shirushi で取った 12 の sumi も 12 とも断られた）。数には入れるが、済みが通らない形。
- 回 B（`kekka-w1339w32b-20270102-154913`）：前の回と同じ「いつも済み」の作り値 sumi-akashi.js を写しの横に置いて回し直した。

## 数（ippo の控えから。持つ間は一手の始め〜終わりで数えたので、二重取りは少なめの数）
| 回 | 回り | 一手（付け直し） | 消えた印（前・後） | resume の形を試した | shirushi で取れた | 断られた（他の台） | 二重取り（台をまたぐ） | 組 |
|---|---|---|---|---|---|---|---|---|
| A | doji-1 | 27 | 0・0 | 13 | 11 | 1 | 2（0） | shirushi→toru 1・shirushi→shirushi 1 |
| A | doji-2 | 12 | 0・0 | 4 | 1 | 1 | 0（0） | |
| B | doji-1 | 39 | 0・0 | 20 | 9 | 6 | 2（0） | shirushi→toru 2 |
| B | doji-2 | 33 | 0・0 | 13 | 8 | 3 | 1（0） | shirushi→toru 1 |
| 計 | | 111 | 0・0 | 50 | 29 | 11 | 5（0） | shirushi→toru 4・shirushi→shirushi 1 |

- 二重取り 5 はどれも同じ台（二代目）の中。shirushi は taken.by が自分の台なら断らずに hashiru へ足すので、同じ台の別の人が持っている紙を resume の形で重ねて取れる。他の台が持っている紙は hoka で断られた（11）。
- shirushi で取れた 29 のうち 28 は枠の印が無い紙（toru をせずに印を付けて取った）、1 は同じ台が持っていた紙。
- 消えた印は 0。juurokunin.js の列は分けた枠（wake）ではなく一枚ずつの枠なので、前の回で消えた印を出した shirushiTsukeru の「taken 無しの枝が hashiru を空にする」形（分けた枠で別の台の紙が消える）は起きない。
- 飛ばした順は測れない。juurokunin.js の列には順（ato）が無いので、飛ばしようが無い（0 は数ではないので表に入れない）。順を飛ばした数は前の回の 24（自作の試し・元一つ）だけ。
- juurokunin.js 自身の表は使えない：4 回りとも 16 人が子の 30 秒の切りで答えずに終わった（一手の中央 455〜807ms・長い物 17〜18 秒＝錠の待ち）。表の「取れた 0・重さで落ちた 16」はそのため。B の「残り 7・14／印残り 7・13」は切られた時に持っていた物。

## かかった分
- 紙の量 10 分の見込みに対し、かかった分は約 18 分（sumi-akashi.js が無くて回し直した分を含む）。手元で回したのは一回あたり 50〜58 秒（道具の timeout の内）。

## 元
- `%TEMP%/ippo32-log/juurokunin-ZLBVVi/`（回 A）・`%TEMP%/ippo32-log/juurokunin-QUhM0c/`（回 B）の jsonl。juurokunin.js の表は `w1326-juurokunin/kekka-w1339w32-20270102-154613.*`・`kekka-w1339w32b-20270102-154913.*`。どの数もこの道具の一つの元だけ。
