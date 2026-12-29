# w1825-mimi：耳打ちの通った行の表と声（紙 1825・2026-12-30・二代目）

本体・画面の字は一つも変えていない（組み込みは次の紙）。言葉は一字も変えていない。

## 1. 通った行の表（tooru.tsv・tooru-tsukuru.js）
- 元：`w1813-mimi/shiage-gyou.tsv`（1,134 行）から、九枚の返り（紙 1815〜1823）の表で「落ちる」になった行（`ochi.txt`・`ochi-hiroi.js` が返りの表から拾った 45 行）を抜いた **1,089 行**。
- 数の突き合わせ：返りの本文の「落ちた数」std 9・osaka 8・kyoto 3・hakata 7・miyazaki 3・aomori 3・okinawa 3・bushi 4・yoji 5 ＝ **45** ＝ 表から抜けた数 45（方言ごとにも一致・表に無い印 0）。
- 63 人×六場面＝378 組で 0 行の組は **0**（替の行だけで数えても 0）。
- 欄：persona・dial・scene・no・kae（替／固）・text（字）・kana（声に渡すかな・w1813 のまま）・**pai**（固の行だけ：焼き込みの牌の符号。その場面の切る牌＝エは残す牌がこれと同じ時だけ使う）・tmpl（［牌］を {cut}／エは {keep} にした字）。
- 通った固の行は 5 行（osaka イ sensei＝p1・osaka エ sensei＝C・bushi エ butler＝C・bushi エ ichihime＝N・yoji エ butler＝N）。
- 迷って外した行：0（落ちた 45 行のほかは全部入れた）。
- 確かめ：`node w1825-mimi/tooru-tsukuru.js --check`

## 2. 声の台本（../voice-advice-mimi.js）
- tmpl を本体の advWSegs（40:2435）と同じ切り方で割る：字の片＝`advy-<advHash(片)>`、句読点だけの片＝声なし、牌＝今の `advt-<符号>`（作らない）。
- 読み＝kana を牌の所で割った片を `voice-advice-persona.js` の `say()` に通した物（萬の「ワン」読みも割れる）。割れない行 0・つなぎ直して字に戻らない行 0・同じ字に二つの読み 0。
- 声の名 **1,752 本**（前半 670・後半 1,082）・27,739 字。もう在る声 9 本 → 新しく作るのは **1,743 本**。見込み約 18.3MB（w1813 の式）。公開の荷は今 815.3MB → 約 834MB（1GB の内）。
- 出す物：`voice-plan/w1825-add.json`（名→字）・`voice-plan/w1825-add.txt`（名.wav.wav<TAB>読み）。確かめ：`node voice-advice-mimi.js --check`

## 3. 先に作る 20 本（tameshi20.tsv）
- 文の途中で終わる前半（232 本）から、方言ごとに名の順で 20 本。読みは今の「書いた文」の前半（w492 の切れ端）と同じ作り方＝`say(片)` をそのまま（句点を足さない・声づくりは同じ voice-m4a.js）。
- `voice-plan/dial.txt` の末尾に 20 行だけ足し、雲（voice-m4a.yml kind=dial）で作る。残りの 1,723 本は 20 本を確かめてから足す。
