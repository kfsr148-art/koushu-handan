# w1994-touroku：待ちの登録とつなぎ方を見張りが足して通す（紙 1994・途中）

本体・画面・パネルは変えていないので版は無い。本物の `~/.claude`・settings.json・hook・見張り・台帳には何も当てていない（読んで写しただけ）。試しは `%TEMP%/w1994-*` の写しで流した。

**途中で止めた。** 試しの途中で、写しの kugiri.js に作り値を流す一手が、本物の見張り（`hooks-w1166/block-wait.js`）に「台帳に載せない手元の待ち」で断られた。紙の守る事に従い、別の書き方で打ち直していない。

## 置いた物

| 道 | 中身 |
|---|---|
| `mae/block-wait.js` | 紙 1992 の `w1985-kugiri/ato/block-wait.js`（元は紙 1980 の `w1945-haru/w1980/ato/block-wait.js` `5627ffe5…`） |
| `mae/kan-no-shiri.js` | main の `w1828/kan-no-shiri.js`（二代目の今の `hooks-w1166/kan-no-shiri.js` と同じ `8e9932c6…`） |
| `mae/kugiri.js` | 紙 1992 の `w1985-kugiri/ato/kugiri.js`（前も後も同じ物を使う・試しのために写した） |
| `ato/kan-no-shiri.js` | 元の check を `kenmi` に改名して決めはそのまま。`pipefailTasu(cmd, tool)` を足した（足せる形だけ `set -o pipefail; ` を頭に付けた字を返す）。`check` は足せる形を止めない |
| `ato/block-wait.js` | `tourokuTasu`（待ちの登録）を足した。つなぎ方は `kan-no-shiri.js` の `pipefailTasu` を引く。直した命令（updatedInput）を返すのは block-wait.js だけ。秒の足し・縮めと重なる時は一つの updatedInput にまとめる |
| `tameshi/kumi-1994.json` | 41 組の作り値（kekka/ の返りに字で残った形・w1828・w1910 の組・登録・つなぎ方・意味が変わる 10 種・秒の 4 種） |
| `tameshi/nagasu-1994.js` | 前と後に同じ JSON を流す（kumi・jikkou・onaji）。block-wait と kan-no-shiri を同時に起こして食い違いを見る |
| `tameshi/kekka-kumi-kumi-1994.md` | 一度だけ流した結果 |

## 決め

- 待ちの登録（Bash だけ）：一つの文（`;`・改行・`&&`・`||`・`&`・管が無い）で、頭に `KUMO_MARK=<印> KUMO_SUBJ=<題> KUMO_SHA=<commit>`（`KUMO_ETA`・`KUMO_NEXT` は在れば）、続けて `[timeout N] gh workflow run <名>.yml …`（印は `-f mark=` でもよい）か `powershell … -File …/local-run.ps1 -Name <名> …` の時だけ、`&& powershell … kumo-set.ps1 -State waiting -Mark … -Subj … -Sha … -Workflow …` を後ろに足す。`$`・逆引用・ヒアドキュメントが在る・印が二通り・どれか一つでも無い時は今まで通り弾く。
- つなぎ方：kan-no-shiri の当たりが全部 `$?` の形（rule status）で尻が tail・head の時だけ足す。足さない：`&&`／`||` の形が混じる・PowerShell・管のどこかに grep 一族・diff・cmp・test・yes・`head`（`-n -K` の読み切る形を除く）・`tail -f`・`set -e`・trap・逆引用。

## 一度流した数（kumi-1994・41 組）

合う 38・止めすぎ 3・見逃し 0・二つの組の食い違い 0・足すと意味が変わる作り値（10 種）を足した数 0・見張りが落ちた 0。

- T1・T2（登録が揃う形）：前も後も通った（足していない）。紙 1992 の kugiri が、頭の `KUMO_MARK=…` のような代入の後ろの `gh workflow run`・local-run を走らせる頭と見ていないらしい。**前（main の紙 1992 の写し）でも `X=1 gh workflow run …` を通してしまう見逃しの疑い**（二代目の今の見張りは字全体で見るので弾く）。確かめる一手が断られたので、ここで止めた。
- N1：作り値の誤り（`git -C … log` に秒の前置きが無く、秒の決めで止まった。つなぎ方の止めではない）。

## まだ

- kugiri の代入の扱いを確かめ、登録の判じを当てる（T1・T2）。
- 41 組（kumi-41）・紙 1992 の組・w1828 の組を前と後で流す。jikkou（bash での $? の前と後）。12 人同時 × 二回（onaji）。
- main へ押して指紋を返りに書く。
