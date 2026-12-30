# 紙 1897：止める物・知らせる物の目録（二台目・2026-12-30 に読んだ物）

決めを分ける時の物差し。ここに挙げた物が「機械」。挙げていない物を指す決めは、機械の名が書いてあっても台本・登録が見つからなければ「効いていない」か「分からない」。

## A. この台（二台目）で登録されている見張り（`~/.claude/settings.json` の hooks・読んだだけ）
| 名 | 合図 | 止める／知らせる | 何を見るか（台本の頭の字と中身から） |
|---|---|---|---|
| block-wait.js（`hooks-w1166/`） | PreToolUse Bash・PowerShell | 止める（exit 2） | sleep・Start-Sleep・gh run watch・終わりを見るループ・1000 秒以上の timeout／job-steps.txt・work-note.txt を job-sync を通さずに書く／`git reset`（--hard でない・origin/ を指す）／前面の長い一手（道具の timeout 60 秒超など）／遅くなりうる命令に `timeout N` の前置きが無い（mae-timeout.js）／重い物を手元で回す（heavy-local.js：check-all など）／錠オ：`--no-verify`・`commit -n`・`core.hooksPath` の書き換え（git config・-c）・force の押し・push-mine.ps1 を通らない `git push`。中で落ちたら止める（紙 1801） |
| grep-gate.js | PreToolUse Grep | 止める | Grep の道が家ごと・`~/.claude` ごと・`~/.claude/projects`（会話の記録） |
| butsukari.js（tome-kiroku.js の matome で包む） | PreToolUse Write・Edit・MultiEdit・NotebookEdit・Bash・PowerShell ＋ PostToolUse Bash・PowerShell | 止める（deny） | 同じ clone の同じファイルを別の働き手が持っている間に書く。中で落ちたら通す |
| kan-no-shiri.js（同じ包み） | PreToolUse Bash・PowerShell | 止める（exit 2） | 管（`|`）の尻の番号を見て先へ進む命令（`$?`・`$LASTEXITCODE` の見誤り）。中で落ちたら通す |
| tome-issho.js → issho.js（`hooks-w1811/`） | Stop | 止める（block・返しの言い直しを求める） | #150 書いた・押したと言うのに証が無い／#151 済んだと言う・任せたと言う／#172 見ずに「まだ」と言う。2 回まで。中で落ちたら通す |

この台で登録されていない物：`turn-mark.js`（Stop・道具の後。二台目では頭で `exit 0`＝何もしない）・`stop-guard.ps1`・`hook-notice.ps1`・`~/.claude/block-wait.js`（上の段の古い物）・`stop-gate.js`・`card-gate.js`・`frame-gate.js`。
この台の `permissions` は `defaultMode: auto` と `additionalDirectories` だけで、`deny`・`ask` は無い。

## B. リポジトリ koushu-handan に在る物（main・`core.hooksPath=.githooks` の時だけ働く）
| 名 | 止める／知らせる | 何を見るか |
|---|---|---|
| `.githooks/pre-commit` | 止める（exit 1） | 声の m4a が commit に入る（VOICE_COMMIT_OK=1 で通る）／改行の形だけ変わったファイル（`~/.claude/jou.js` の錠 e・二件止めたら外れる）／parts と一枚のずれ（absorb・build・check）／panel.html だけで panel-ver.txt 無し・koushu-handan.html だけで ver.txt 無し／版の字の食い違い（panel-ver・PANEL_VER・VER／ver.txt・data-ver） |
| 同上 | 知らせるだけ | パネルを変えたのに panel-check.js が変わっていない（作法43） |
| `.githooks/pre-push` | 止める | 大量に消える押し（200 超か 5% 超・数えられない force）／本体の `<script>` と直下の .js の構文／parts と一枚／台詞の二冊（serifu-extract.js --check）／声の読み込みと呼びうる名（w507-enumh・w549-reach）／秘密（secret-gate.js --hook） |
| `push-mine.ps1`（`~/.claude/`） | 止める（押さない） | 名前つきの錠・secret-gate.js・kakari.js oseru（列の印が自分の物か・5 なら押さない）・追い越しの時だけ取り込んで押し直す |
| `.claude/settings.json`（プロジェクト） | 効いていない | PreToolUse Edit・Write・MultiEdit に `node C:/Users/user/.claude/naoshi-bag-hook.js`（一台目の道）。二台目に `C:/Users/user` は無く、紙 1862 で 7 日 0 回。permissions は allow だけ（`Bash(rm *)`・`Bash(git push *)` などを許す側で、止める物ではない） |
| 雲 `check.yml` | 止める（配信を止める） | `check.js`・`adv-check.js`・panel-check など。落ちれば Pages の deploy が止まる（commit・push そのものは止めない） |
| 雲 `job.yml`（check-fast） | 知らせるだけ | 本体を押した回の `reports/cloud-check-fast-*.md` を cloud-out の枝に返す |

## C. 一台目（読めない）
main と札で分かる所だけ：
- `turn-mark.js` は一台目で Stop と道具の後に働く（hashi 十二・mawashi 第 48 節 三・四の3：段が 10 分を超えた時の知らせ・fable の下請けを断る門）。
- `grep-gate.js` の字に「一台目では turn-mark.js の中の同じ決め（枠 1045）」とある。
- block-wait・push-mine・pre-commit・pre-push は二台目と同じ物を置いた（w1166・紙 1835 の入れ）と札にあるが、一台目の settings.json そのものは読めない。
- プロジェクトの `.claude/settings.json` の naoshi-bag-hook.js は一台目の道を指すので、一台目では働きうる（分からない）。
上に無い一台目の見張りは「分からない」。
