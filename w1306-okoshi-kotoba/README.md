# w1306-okoshi-kotoba：取ったら必ず分け、一人で30分持ったら残りを分ける決めを、手伝いを起こす一行にも書く（紙 w1306-okoshi-kotoba・枠 1306）

本人の言葉：「必ず分けるにした方がいいんじゃない？」「時間で30分以内とかそういうふうに決めらんない？」「両方は両方だろうが。」「ニンニクで、」 決め：「余計なもん足すなよ」。

## 入れた所（一代目の `~/.claude/idle-wake.js`）
- 控え：`~/.claude/idle-wake.js.w1306-mae`（入れる前の字・ここの `mae/idle-wake.js` と同じ）。入れた後の字はここの `ato/idle-wake.js`（本物と一字も同じ）。戻し方：控えを `~/.claude/idle-wake.js` へ写し戻す。
- 足した一文 `WAKE_KIMARI`（`const HELPERS` の次）：二代目の回し手 `nidaime-shigoto.ps1` の `$rulesWake`（枠 1302）と同じ決まり。最初の一手で `mite <枠> --kami <紙>`（nai ならそのまま）→ hajime なら二枚以上に分けて `wakeru <枠> --moto <紙> --kami <道>…`、それ以上はせず途中で終わる／本当に分けられない時だけ `wakenai … --wake "<訳>"` を書いて自分でする／働く間も合間に mite、sanjuppun（30分持った）なら残りを wakeru で分けて途中で終わる・分けられなければ wakenai（30分後にまた訊く）。
  一代目の手伝いは git を書かないので、`$rulesWake` の「commit and push what is done」だけ「済んだ所を返しに書き」にした（取り込みは窓）。ほかの決まりは足していない。
- 足した所は起こしの一行二つ（どちらも列の紙を手伝いに渡す一行）：
  1. `zeroStart` の「手伝い N 本（4 人に足りない）で起こす：…」の一行：列の紙（`p.retsu`）が在る時だけ「列の紙の」＋一文（台帳の段・見立てだけの回は今まで通り）。
  2. `main` の「…：node ~/.claude/kakari.js toru で取れるだけ取り、…手伝い（hataraki-1〜3）に渡して…」の一行（列の在る回）：「続けよ。」の後に一文、頭の番号に「枠 1306」。
- `node --check` 通る。入れた後に本物の常駐が 09:51・09:53 に回り、例外の記録は無い（`idle-wake.log`）。

## 試し（写しだけ：`tameshi1306.js`。一時の家 `IW_ROOT`・写しの列 `KAKARI_STORE`・刻 `IW_NOW`/`KAKARI_NOW`・偽の送り手 `IW_SAY`・`IW_NOSEND`・`IW_NORING`・`IW_NOUSAGE`・`IW_NOGH`・`IW_WORKER_LIVE=0`。本物の列・ntfy・push・claude -p には触らない）
- L（起こす一行）：写しの列に紙 9601 を一枚置き、写しの idle-wake.js を一度回して受信箱の一行を読む。前（`mae`）：一行は出る・分ける決まりは無い（kakari.js の命令は toru-na だけ）。後（`ato`）：一行に mite・wakeru・wakenai の三つが入る（`kekka-L-mae.txt`・`kekka-L-ato.txt`）。偽の送り手は何も言わない。
- A（一行から終わりまで通し）：手伝いは一行に書かれた命令だけを、一行の字から取り出して kakari.js の命令行として打つ（`<枠>`・`<紙>`・`<道>`・`<訳>` を差す）。
  30分・1時間・2時間 各 ALL OK（15/15）（`kekka-A-30.txt`・`kekka-A-60.txt`・`kekka-A-120.txt`）。
  分けた数：どの刻でも 2（取ってすぐ 1・30分持って残り 1）。訳を書いた数：30分 5・1時間 3・2時間 2（取った時 1＋見直しの数。刻の歩みが大きいほど見直しの回が減る）。9601（紙 5 枚）・9602 とも済み。
- B（12人同時・二回）：この台は刻の遅れで落ちるので回していない。雲で回す台本 `kumo1306.js`（`tameshi1306.js --part B --kai 1・2`＝L の後に `w1302-kanarazu/tameshi1302.js` の B を `kakari-ichidai.js` に当てる）。`node kumo1306.js --L` でこの台では台本が読めるのだけ見た（ALL OK）。
  回し方（窓）：このフォルダを押した後、`scratchpad/jobs/w1306-B.js` に `require('../../w1306-okoshi-kotoba/kumo1306.js');` の一行を置いて押し、`gh workflow run job.yml -f only=w1306-B.js`（結果は cloud-out の `reports/cloud-w1306-B-*.md`）。

## 無駄（同じ数え方：w1302 の `tameshi1302.js` の S と `kazoe1302.js`）
- 写し S（同じ10の仕事・8人）：形は一行が決める（一行に mite が無ければ mae＝見直さない／在れば ato）。
  前（`mae` の一行）：30分を超えて持った 10 回（33 回のうち）・分けられない訳 0（`kekka-S-mae.txt`）。
  後（`ato` の一行）：2 回（53 回のうち・二つとも分けられない 50分・150分の仕事）・訳 7（取った時 2・30分の見直し 5）（`kekka-S-ato.txt`）。
- 本物の列（読むだけ・入れる前・記録の最後の 200 件＝1-1 13:28〜1-2 09:46）：30分を超えて持った 11 回（60 回のうち・一番長いのは枠 1281 の 217 分・枠 1304 の 34 分を含む）＋今も持っている 2 件（うち 30分超え 1：枠 1178 の続きの紙 733 分）・訳 1・分けた枠 0（`kekka-kazoe-mae.txt`）。後の本物の数は、列が回ってから同じ `node w1302-kanarazu/kazoe1302.js` で数える。

## ここの物
- `mae/idle-wake.js`・`ato/idle-wake.js`：前と後の字。`heiretsu-check.js`・`kakari-ichidai.js`：試しに使う一代目の `~/.claude` の写し（枠 1305 の後の kakari.js）。
