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

## まだ（紙 1992 の続き）

- 12-29〜31 の本物の止めの記録（block-wait.log の「弾いた」1,256 行）を前と後に流す所：一日分でも 30 秒を超えた。名の決めで止めた行だけに絞る足しを打つ一手が、直す前の見張りに弾かれた（下の止め）。
- 12 人同時 × 二回（`node nagasu-1992.js onaji 12 2`）と、打ち直しの数の前と後。
