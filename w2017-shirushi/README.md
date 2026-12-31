# 紙 2017：確かめた時の版を、記録に残す（w2017-shirushi・版は上げない）

入れていません（六つがそろってから一回にまとめる）。本物の `~/.claude`・settings・hook・見張り・予定表・`w2008-ninzu`・`w2012-matome` は触っていません。

## 置いた物
| ファイル | 役 |
|---|---|
| `kensan.js` | `~/.claude/kensan.js`（sha256 93f1d020…・紙 2015-b は入っていない元）を写して直した物 |
| `kensan.moto.js` | 元の字そのまま（試しで「元と同じ数か」を見るため） |
| `sabun/2017-kensan.diff` | 元との差分（頭に紙の番号の印・元と後の sha256）。足した 27 行・替えた 3 行（差分の + 30・- 3） |
| `kazoe-ban.js` | 入れた後に数える物：その日の「合わない」を「欄無し・前の版・版は同じ・書きかけ在り」で分ける（読むだけ） |
| `tameshi/tameshi.js` | 12 人同時の試し（一時の置き場に偽の origin と 12 の写し） |
| `tameshi/kai1.json`・`kai2.json` | 二回の結果 |
| `tameshi/mae-kensan-1231.jsonl` | 12-31 の本物の `iki/kensan.jsonl` の写し（40 行・欄が無い前の行）。試しの前の記録に使う |

## 1. 記録の一行に足した欄
`--kiroku` の行に、確かめを走らせた所（`--dir`）の
- `head`：走らせる前の HEAD（40 字）
- `om`：走らせる前の `refs/remotes/origin/main`（40 字。fetch しない・手元の物）
- `kaki`：書きかけの数（`git status --porcelain --untracked-files=normal` の行の数。0＝書きかけ無し）
- `mae`：下の 2 に当たった時だけ（訳の並び）

読めない欄は `null`（git の外・git が無い）。`--json` の返りにも `ban`（head・om・kaki）と `mae` を足した。git は `GIT_OPTIONAL_LOCKS=0` で、錠も ref も書かない。
`judge`・`allowed`・`extract`・`split`・`kazoe` は一字も変えていない。結果（合う・合わない…）と終わりの番号も変えない。

## 2. 前の版で確かめた（止めない・取り消さない）
確かめの後に origin/main を読み直し、次のどれかなら `mae` に訳を並べ、字の返りでは行の終わりに「前の版で確かめた（…）」を出す。
- `om-susunda:<前>..<後>`：確かめている間に origin/main が替わった
- `head-nashi:<HEAD>`：走らせた HEAD が origin/main の先祖に無い（押していない・押しの rebase で番号が替わった）
- `mei-nashi:<番号>`：確かめの命令が名指した commit が origin/main の先祖に無い（rebase の前の番号を書いた形）

nidaime-shigoto.ps1 の Test-Kensan の log の一行は `kekka why ms kiroku` だけを拾うので、`mae` は log には出ず、`iki/kensan.jsonl` の行と `--json` の返りに出る（ps1 は触っていない）。

## 3. 前の記録（欄が無い行）
書き足していない。元の `kazoe` は知らない欄を見ないので、欄が在っても無くても日ごとの数は同じ（下の試しで、前の 40 行＋新しい 12・24 行を元と後の `kazoe` で数えて同じ）。`kazoe-ban.js` は欄の無い行を「欄無し」に数える：12-31 の合わない 9 件は 9 件とも欄無し。

## 前からの読み手
- 日ごとの数（`kazoe`・`kensan-hi.json`）：試しの二回とも元と同じ（`kazoe_chigai 0`・`hi_json_zure 0`）。
- `w2006-saikaku`：`split`・`allowed`・`extract` だけを使う。`KENSAN_JS` に直した写しを渡して `tameshi.js` を流すと「作り値 17 枚・崩れ 4・当たり前 3・流せない 2・見逃した崩れ 0・間違った知らせ 0・ほかの見立て違い 0・状態の覚え 合う・流した命令 50/33」で、元の写しと同じ（違うのはミリ秒だけ）。

## 12 人同時で二回（`node tameshi/tameshi.js --kai 1 --moto tameshi/mae-kensan-1231.jsonl`、二回目は一回目の jsonl を前の記録にして `--kai 2`）
写しは四つの形を三つずつ：いつも・書きかけ（替えた 1 と新しい 1＝2）・押していない commit（head-nashi）・名指しの commit が main に無い（mei-nashi）。

| 回 | 前の行 | 後の行 | 失われた行 | 混ざった行 | 違う番号 | 判定が元と違う | 日ごとの数の違い | 秒 |
|---|---|---|---|---|---|---|---|---|
| 1 | 40 | 52 | 0 | 0 | 0 | 0 | 0 | 4.7 |
| 2 | 52 | 64 | 0 | 0 | 0 | 0 | 0 | 4.3 |

「違う番号」は、写しごとに試しが先に控えた head・om・kaki・mae と、記録の行を比べた数。om-susunda は 12 人の中では起こせないので、`maeOf` に前の om を別の値で渡して `om-susunda:000000000..<今>` が出るのを見た。

## 無駄（一枚で増える秒）
wt\11 で元と後を 5 回ずつ交互に（`tameshi/hakari-kaeri.txt`）：元 93〜121 ms、後 403〜1032 ms。一枚に **+0.3〜0.9 秒**（git が 3〜4 回増える：rev-parse 2・status 1・先祖を見る時だけ merge-base）。同じ機械で他の紙が走っていて揺れが大きい。Test-Kensan の 45 秒の切りには遠い。

## 入れた後に数える物（1 日後）
`node kazoe-ban.js <Root>/iki/kensan.jsonl <日>` の `mae_no_ban`（合わないのうち版が違っていた数）と `wake`（訳ごと）。入れる前の行は `ran_nashi`。
