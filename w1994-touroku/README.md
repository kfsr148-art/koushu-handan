# w1994-touroku：待ちの登録とつなぎ方を見張りが足して通す（紙 1994・紙 1997 で仕上げ）

## 紙 1997 の仕上げ（12-31）

- 元の字を合わせ直した：`mae/kugiri.js` を紙 1996 が main に置いた `w1985-kugiri/ato/kugiri.js` の写しに替え、`tameshi/nagasu-1994.js` は前も後も `w1985-kugiri/ato/kugiri.js` を直に写して使う。`mae/block-wait.js` は `w1985-kugiri/ato/block-wait.js` と一字も違わなかった（紙 1996 は block-wait.js を変えていない）。`ato/block-wait.js`・`ato/kan-no-shiri.js` は紙 1994 のまま（直す所は無かった）。
- T1・T2・T3：紙 1996 の kugiri で頭の代入（`KUMO_MARK=… KUMO_SUBJ='…' …`）を外して見るようになり、前は止める・後は `&& powershell … kumo-set.ps1 -State waiting …` を足して通す。足した後の字をもう一度流しても止まらない（二度目 toosu）。
- 作り値を直した：N1（頭が秒の前置きの無い `git log` → 見るだけの手なので当たりにならない → 重い物の名 `check.js` も避けて `node a.js`）、jikkou の J2（頭の `printf` は見るだけの手 → `true`）。期待の字（expect）はどの組も変えていない。
- 組 `1996`（`w1985-kugiri/tameshi/kumi-1996.json`）を `nagasu-1994.js kumi` で流せるようにした。

| 組 | 前 | 後 |
|---|---|---|
| kumi-1994（41 組） | 止め 36・直して通す 2・通す 3 | **合う 41・止めすぎ 0・見逃し 0**（止め 28・直して通す 10・通す 3）・意味が変わる作り値を足した数 0・食い違い 0・落ちた 0 |
| 41（kumi-41・32 組） | 止め 15・直して通す 2・通す 15 | 同じ（替わった 0） |
| 1992（26 組） | 止め 18・通す 8 | 同じ（替わった 0） |
| 1996（6 組） | 止め 6 | 同じ（替わった 0） |
| 1828（30 組） | 止め 11・直して通す 1・通す 18 | 止め 10・直して通す 2・通す 18（替わった 1＝B2 `npm test \| tail -5; echo "rc=$?"` に `set -o pipefail; ` を足して通す） |

- 秒の試し（kumi-1994 の S1〜S4）は前と後で同じに合う。
- jikkou（bash で `$?`）：J1〜J7 の 7 とも見込みと合う（`tameshi/kekka-jikkou.md`）。足す形は量りたい手の番号を持ち、足さない形は足すと番号が替わる形だけ。
- onaji：12 人同時 × 2 回（`onaji 12 2` を一度）を流し、二回とも 12 人とも自分の印で足して返し、kumo-set が二つ以上の字 0、控えに増えた「足した」12 行・別の印 12（失われた行 0・二重 0）（`tameshi/kekka-onaji.md`）。
- 無駄：kumi-1994 で前に弾いて後で直して通す物 8（その分の打ち直しが無くなる）。止まるべき組（M1〜M10・I1〜I10・K3・K4・W1〜W3・W5・W6・S3）は後も全部止まる。

## 紙 1994 の時の記し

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
