# w1985-kugiri：見張りが命令を区切りごとに判じる直し（紙 1985 → 紙 1992）

本体・画面・パネルは変えていないので版は無い。本物の `~/.claude`・settings.json・hook・見張りには何も当てていない（読んで写しただけ）。試しは全部 `%TEMP%/w1992-*` の写しで流した。

## 置いた物

| 道 | 中身 |
|---|---|
| `ato/kugiri.js` | 紙 1985 の区切りの台本。紙 1992 で、外した前置き（while・until・do・`timeout:<値>`）を `mae` に返す所だけ足した |
| `mae/block-wait.js` → `ato/block-wait.js` | 元は origin/main の今の一番新しい字（紙 1980 の `w1945-haru/w1980/ato/block-wait.js`）。名の決め（sleep・Start-Sleep・gh run watch・見るループ・長い timeout・local-run・gh workflow run・panel-check・check-all・check.js）を、kugiri の「走らせる頭と台本」で見る。kugiri が読めない・分からない・コードが別の命令を起こす時は今まで通り字全体（その時の sleep は引用の後も拾う） |
| `mae/kai/lib/shouko.js` → `ato/kai/lib/shouko.js` | #150：「押しを打った」を、走らせる頭か台本が push-mine.ps1・git-push.ps1、git の下位命令が push、git-heavy.sh に push の時だけ取る |
| `mae/151/completion-hook.py` → `ato/151/completion-hook.py` | #151：`_TOOTTA_RE` の「合格」を `(?<!不)合格` に |
| `mae/butsukari.js` → `ato/butsukari.js` | #154：二代目の枠の番号が同じ札は自分の物と見る（窓どうしは今まで通り会話で見分ける） |
| `mae/block-wait.ima.js` | 二代目の今の `hooks-w1166/block-wait.js`（読んだ字・比べるためだけ） |
| `tameshi/nagasu-1992.js` | 前と後に同じ JSON を流す（kumi・kiroku・onaji） |
| `tameshi/kumi-41.json`・`kumi-1992.json` | 紙 1910 の 41 組（一字も変えていない）と、紙 1992 で足した 32 組 |
| `tameshi/tome-stop.js`・`tome-151.py` | Stop の見張り（#150・#151）の前と後 |

## 指紋（SHA256 の頭 12 字）

| 物 | 前 | 後 |
|---|---|---|
| block-wait.js | `5627ffe57928` | `08a52e336801` |
| kugiri.js | `e2c873b95f3e`（紙 1985） | `5495d13aa335` |
| shouko.js | `97c9f7144a00` | `f068fce6e03f` |
| completion-hook.py | `46d8579ee0e6` | `57895382ad1d` |
| butsukari.js | `2d04e8482efd` | `891d008e4abf` |

## 数（`kekka-kumi.md`）

- 41 組：前 合っている 37・止めすぎ 2・見逃し 2 → 後 合っている 39・止めすぎ 0・見逃し 2。残る 2（#19・#20）は前と後で同じ。紙 1980（道具の時間切れを 60 秒へ縮めて通す）と紙 1914（秒を足して通す）で、止めずに直して通す形に変えた物で、41 組の期待がその前に書かれている。
- 足した 32 組：前 合っている 18・止めすぎ 8・見逃し 4 → 後 合っている 30・止めすぎ 0・見逃し 0（すり抜けの二つの形は、前も後も block-wait は通す＝同じ。block-wait は鍵の読みを決めに持たない）。
- Stop：#150 前 合う 5・間違い止め 4・見逃し 1 → 後 合う 10・間違い止め 0・見逃し 0。#151 前 合う 3・間違い止め 2 → 後 合う 5・間違い止め 0・見逃し 0。
- 7 回（#150 の 3・#151 の 1・#154 の 3）：前は 7 とも止まる → 後は 7 とも通る。

## まだ（紙 1992 の続き）→ 紙 1996 で済ませた

- 12-29〜31 の本物の止めの記録（block-wait.log の「弾いた」1,256 行）を前と後に流す所：一日分でも 30 秒を超えた。名の決めで止めた行だけに絞る足しを打つ一手が、直す前の見張りに弾かれた（下の止め）。
- 12 人同時 × 二回（`node nagasu-1992.js onaji 12 2`）と、打ち直しの数の前と後。

## 紙 1996（紙 1992 の残り 2 件と、頭に代入の付いた命令）

### 直した所（`ato/kugiri.js` だけ・block-wait.js・shouko.js・completion-hook.py・butsukari.js は紙 1992 のまま）

- **頭の代入**：`NAME='a b' cmd`・`NAME="$x" cmd` のように値が引用だと、代入と見ずに `name=a b` を頭にしていた（紙 1994 の疑いのとおり）。語の頭の引用の外の字（`lead`）を覚え、`NAME=` が引用の外なら代入として外す。`'X=1' cmd`（名まで引用）は今まで通り頭。
  - 紙 1992 の kugiri（`mae/kugiri-1992.js`）を当てた後では、`kumi-1996.json` の 6 組のうち 3 組（#162 `KUMO_SUBJ='b c' timeout 25 gh workflow run`・#164 `A="x y" sleep 40`・#166 `B='1' env … node panel-check.js`）を見逃した（`kekka-kumi-1996-kugiri1992.md`）。直した後は 6 とも止まる。
- **`node --check`**：記録を流して見つけた後の間違い止め。`node --check panel-check.js` は構文を見るだけなのに、panel-check.js を走らせる台本に並べていた。`--check`／`-c` が在り、`-r`・`--require`・`--import`・`-e`・`-p` が無い時は台本に並べない。

### 置いた物

| 道 | 中身 |
|---|---|
| `mae/kugiri-1992.js` | 紙 1992 の kugiri（直す前・比べるためだけ） |
| `tameshi/kumi-1996.json` | 頭に代入の付いた 6 組（どれも止まるべき組） |
| `tameshi/dainyu-1996.js` | 6 組を kugiri に渡して頭を並べる |
| `tameshi/nagasu-1992.js` | `kumi [組…]`（組を選ぶ）・`kiroku --na --taba i/n`（名の決めの行だけ・束）・`onaji 12 2 --taba i/n`（束）・止めずに直して通した返り（`updatedInput`）を「直して通す」に数える・`W1996_KUGIRI_1992=1` で後の kugiri を紙 1992 の字にする |
| `tameshi/kiroku-kime-1996.js`・`kiroku-kazu-1996.js`・`kiroku-narabe-1996.js`・`kiroku-wake-1996.js` | 名の決めの訳・訳ごとの数・並べ・分け（命令の字は `%TEMP%/w1996-kiroku/` だけに置く） |
| `tameshi/kekka-kiroku-1996.md` | 記録を流した数・間違い止めと見逃し・打ち直しの数 |
| `tameshi/kekka-kumi-41_1996.md`・`kekka-kumi-1992.md`・`kekka-onaji-taba*of12.md` | 組と 12 人同時の数 |

### 数

- 41 組：前 合っている 37・止めすぎ 2・見逃し 0・直して通す 2 → 後 合っている 39・止めすぎ 0・見逃し 0・直して通す 2。紙 1992 で「見逃し 2」と数えた #19（道具の時間切れ 90 秒）・#20（前置きの無い `git status`）は、見張りが止めずに字を直して通していた（紙 1980・1914）。試しが `updatedInput` を読んでいなかった。期待（止まるべき組）は変えていない。
- 32 組：前 合っている 18・止めすぎ 8・見逃し 4 → 後 合っている 30・止めすぎ 0・見逃し 0（すり抜けの 2 は前と後で同じ）。
- 6 組（紙 1996）：前 合っている 6 → 後 合っている 6・見逃し 0（紙 1992 の kugiri なら見逃し 3）。
- `kugiri-tameshi.js`：42 組・合わない 0。
- Stop：#150 前 合う 6・間違い止め 4・見逃し 1 → 後 合う 11・間違い止め 0・見逃し 0（頭に引用の値の代入を付けた `git push` を 1 組足した）。#151 前 合う 3・間違い止め 2 → 後 合う 5・間違い止め 0・見逃し 0。
- 7 回（#150 の 3・#151 の 1・#154 の 3）：後は 7 とも通る。
- 記録（`kekka-kiroku-1996.md`）：名の決めの 245 行（違う字 237）。前で止まる 142 → 後で止まる 127。見逃し 0。打ち直し（間違い止め）前 22 → 後 7（うち 6 は記録が命令を 120 字で切ったせい）。
- 12 人同時 × 2 回：kumi-1992 と kumi-1996 の Bash／PowerShell 35 組 × 12 人 ＝ 一回 420 の判じを 12 束で（一束 6〜11 秒）。食い違い 0・落ちた 0（二回とも）。

### 指紋（SHA256 の頭 12 字・git に入る字＝改行 LF）

| 物 | 前（main の今の字） | 後 |
|---|---|---|
| block-wait.js | `5627ffe57928` | `08a52e336801` |
| kugiri.js | `5495d13aa335`（紙 1992） | `43ec967b55cf` |
| shouko.js | `6649b780bee4` | `8eb4154d60ab` |
| completion-hook.py | `46d8579ee0e6` | `57895382ad1d` |
| butsukari.js | `2d04e8482efd` | `891d008e4abf` |

shouko.js の上の表の `97c9f7144a00`・`f068fce6e03f` は、同じ字を改行 CRLF で取った値。
