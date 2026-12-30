# 紙 1906：作業場を分ける件の、道の一覧・当てる差分・戻し方（紙 1905 の残り 4・5）

本人の頼み（12-30 18:20）：二代目の作業場を分ける。紙 1905 の下書き（`w1905-sagyouba/`）は読んだだけで、書いていない。
試しは紙 1907 でやる。ここでは回していない（差分が当たるかと構文を、捨て場の写しで見ただけ）。

## 置いた物
- `ato/nidaime-shigoto.ps1` … 1844fac5 の形（ireru19 を通した後）＋ 紙 1905 の差分 47 行＋ 下の「直した所」1 行。LF・ASCII だけ。
- `ato/push-mine.ps1` … `w1905-sagyouba/ato/push-mine.ps1` の写し（一字も変えていない）。
- `ato/sagyouba.ps1` … `w1905-sagyouba/sagyouba.ps1` の写し（一字も変えていない）。w1905 は commit されていないので、当てる物を main に置くために写した。
- `sabun/nidaime-shigoto.diff`・`sabun/push-mine.diff`・`sabun/sagyouba.diff`（新しいファイル）… 当てる差分（`patch -p1`）。

## 1. clone の道を字で書いている所の一覧

| どこ | 字 | 決め | 訳 |
|---|---|---|---|
| nidaime-shigoto.ps1 170 行 | `$HandanDir = Join-Path $env:USERPROFILE 'Desktop\mahjong\koushu-handan'` | そのまま | 共通の clone（作業場の元）の道として残す。紙 1905 の差分で `$CloneDir` に写し、作業場を取った後で `$HandanDir` を作業場に替える |
| 同 346 行（ato の番号）kakari oshita `--repo $HandanDir` | 作業場の道が渡る | そのまま | worktree は ref を共有するので `fetch origin main`・`origin/main..HEAD` は作業場で同じに読める。`$HandanDir` は script の範囲の try の中で替わるので、ここにも届く |
| 同 1880・1885 行 紙の決まり（Edit ONLY in … ／ push ONLY with … -Repo） | `$HandanDir` を埋める | そのまま | 作業場を取った後に組まれるので、作業場の道が入る |
| 同 1893〜1901 行 紙の決まりの置き替え（exit 5 で switch しない・sparse-checkout add） | `$CloneDir` | **直した（1 行）** | 下の「直した所」 |
| 同 1917 行 `--add-dir $HandanDir` | 作業場 | そのまま | 作業場だけを足す。共通の clone は足さない（紙が共通の clone を書かないように） |
| 同 `$SgbBase`（`Desktop\mahjong\wt`） | 作業場の置き場 | そのまま | 八つの決まった場所。試しの時だけ `NIDAIME_SGB_BASE` で替える |
| nidaime-iki.ps1（962854a4） | clone の道は無い（`koushu-state` を gh で読むだけ） | そのまま | 道を持たない |
| push-mine.ps1 19 行 既定の `-Repo 'C:\Users\user\Desktop\mahjong\koushu-handan'` | 一台目の道 | そのまま | 二代目は必ず `-Repo` を渡す（紙の決まり (4)）。既定は使われない |
| push-mine.ps1 88 行 `$isKH`（葉の名が koushu-handan か） | 作業場は葉が `1`〜`8` | 直してある（紙 1905） | ato で「git dir と共通の git dir が違い、共通の git dir の親が koushu-handan」なら作業場と見て `$isKH` も立てる |
| push-mine.ps1 `push`（引数なし） | 作業場の枝には上流が無い | 直してある（紙 1905） | 作業場では `push origin HEAD:main` |
| push-mine.ps1 secret-gate `--unpushed $Repo` | `HEAD --not --remotes` | そのまま | ref は共有なので作業場でも同じに数える |
| kakari.js 609 行 oshita の既定の倉 `~/Desktop/mahjong/koushu-handan` | 既定 | そのまま | 二代目は `--repo` を渡すので既定は使われない |
| kakari.js 578 行 oseru `git -C repo log HEAD --not --remotes` | push-mine の `$Repo` | そのまま | 作業場の HEAD（枝 nidaime/w<紙>）の題を読む。ref は共有 |
| git-heavy.sh 13 行 `REPO='C:/Users/kokoa/Desktop/mahjong/koushu-handan'` | 既定 | そのまま | push-mine は作業場で `--repo` を渡す。見る道の既定 `$REPO/voice` は sparse の作業場に無いので掴みは出ず、そのまま git に進む |
| 見張り hooks-w1166（block-wait.js 155 行ほか）・hooks-w1811 | 道は字で持たない（`cwd` を受けて読む）・block-wait は「koushu-handan」の字を説明に使うだけ | そのまま | 作業場でも同じに効く |
| .githooks/pre-commit・pre-push | `cd "$(dirname "$0")/.."` | そのまま | `core.hooksPath=.githooks` は作業場の頭から読まれ、`.githooks` は sparse の cone に在る。pre-push が読む `koushu-handan.html`・`panel.html`（頭のファイル）・`parts/` も cone に在る |
| 紙の決まり (1) `git -C <clone> config core.hooksPath` | 作業場 | そのまま | config は共通なので `.githooks` と出る |
| 紙の決まり exit 5 の `switch -C main origin/main` | 共通の clone では main が出ている | 直してある（紙 1905） | 作業場では switch させない（main は共通の clone に出ているので作業場では取れない） |

## 直した所（1 行・`ato/nidaime-shigoto.ps1` 1900 行）
- 見つけた事：作業場の push-mine は origin/main が進んでいると rebase してから押す。rebase で commit の名が替わる。kakari の錠ア（oshita）は答えに出た 16 進のうち倉で commit と読める物を全部見るので、元の名（rebase の前）を答えに書くと「origin/main に無い」で止める。前の commit は reflog に残るので、倉で commit と読めてしまう。錠アは二回止めると外れたままになる（kakari.js 606 行）ので、空の止めが二回で錠が無くなる。
- 比べた案：(ア) 紙の決まりで「押した後に出た名だけを書き、前の名は書かない」と言う。(イ) push-mine の取り込みを rebase でなく merge にして元の名を main に残す。(ウ) kakari の oshita で patch-id を見る。
- 選んだのは (ア)：一行で、元に戻せて、紙 1905 で通った rebase の道と kakari（本物の `~/.claude`）を変えない。(イ) は merge の commit を secret-gate がどう数えるかを見ていない、(ウ) は kakari を変える。紙 1907 の試しで、rebase の後の答えが錠アを通るかを見る。
- 字（前→後）：`so name the commit hash it prints after the push (it can differ from the one you made).` → `so in your answer name ONLY the commit hash it prints after the push (it can differ from the one you made); never write the hash you made before the push, because after the rebase that one is not in origin/main and the frame would be stopped as not pushed.`

## 2. 当てる差分
当ててよいのは、家の三つが下の「前の指紋」の時だけ（ireru19 を貼った後）。今の家（12-30 に読んだ）は `nidaime-shigoto.ps1` ef206a0f…・`nidaime-iki.ps1` ce41cd69… で、まだ ireru19 の前の形（紙 1902 の A）。その時は当てない。

| ファイル（`~/.claude`） | 前の指紋（SHA256・LF） | 差分 | 後の指紋（SHA256・LF） |
|---|---|---|---|
| nidaime-shigoto.ps1 | `1844fac5865bb3d61d05858078f48ee336a5b7ad8cff724aebdf8f4b4f172c19` | `sabun/nidaime-shigoto.diff`（足す 47 行・消す 0 行） | `536432cc5fc29151533e0fb5a2738ccd67cb4c80520b055fd00ef0679c7d7b7d` |
| push-mine.ps1 | `c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a` | `sabun/push-mine.diff` | `79b9a693c5de872da6043d5c5fd1568ec27922fab6628e81f10cd75d376bc158` |
| sagyouba.ps1（新しい） | 無い | `sabun/sagyouba.diff` | `b80aab68053532125e2b8246e8b4f28ecccb8df162e819901651c4a9425dd3f8` |
| nidaime-iki.ps1 | `962854a4a3c9b0d6b3a5941286b8994d2375586da279bf8c9e1369af49bed027` | 当てない | 同じ |

- 指紋は LF の字（家の物と GitHub の raw）。この clone は `core.autocrlf=true` なので、取り出した `ato/` は CRLF になり指紋が違って見える。比べる時は raw から取るか CR を抜いてから。
- 確かめ（捨て場の写しで）：1844fac5 の写しと c32870c2 の写しに三つの差分を `patch -p1` で当てて、三つとも上の「後の指紋」になった。`ato/` の三つは PowerShell の構文の誤り 0。
- 当てた後の姿：`~/.claude/sagyouba.txt` が無いか一行目が `off` でなければ、二代目は紙ごとに `Desktop\mahjong\wt\1`〜`8` の作業場を取り、枝 `nidaime/w<紙>` で書き、push-mine が rebase してから `HEAD:main` へ押す。共通の clone を `-Repo` にした押しは今と同じ道。
- 当てる手（貼る一行）は紙の決まりでここでは作らない。

## 3. 戻し方
- 一番軽い：`~/.claude/sagyouba.txt` の一行目を `off` にする。次の起動から二代目は前と同じ共通の clone で働く（ファイルは替えない・push-mine の作業場の道は作業場を `-Repo` にした時しか走らない）。
- 字を戻す：当てる前に `nidaime-shigoto.ps1`・`push-mine.ps1` の写し（`*.backup-w1906`）を取っておき、戻す時はその写しを上に写す。戻った指紋は上の「前の指紋」。`sagyouba.ps1` は在っても `off` か、nidaime-shigoto が前の形なら読まれない（消さない）。
- 作業場 `wt\1`〜`8` と枝 `nidaime/w*` は戻した後も残す（消す・reset・clean はしない）。押せなかった commit はその枝に在る。片付けるかは本人の消すの決め。

## 残り（紙 1907 へ）
- 試し：hachi を打ち切り 300 秒以上・kiru1・kiru2・butsukaru・mon、と rebase の後の答えが錠アを通るか。
- 紙 1905 の m2（もう一台の側の pre-push `Invalid revision range`）の元。
- 作業場に紙が書き残した物（追われていないファイル）が在るとその場所は使われなくなる（消さない決めのため）。八つとも塞がると紙を取らない（記録に一行）。どれだけ塞がるかは試しで数える。
