# w1828：管の尻の番号を見間違える命令を、走らせる前に止める写し（紙 1828・案 #235）

本物の settings.json・hook・台本は変えていない。入れるのは後の一枚でまとめる。

## 置いた物
- `kan-no-shiri.js`：PreToolUse（Bash｜PowerShell）の写し。止める時は exit 2 で、日本語の訳と直し方を一つ書く。中で落ちた時は通し（exit 0）、記録（`KNS_LOG`、無ければ隣の `kan-no-shiri.log`）に一行残す。
  - 元：jefftanlearn-eng/claude-guard-hooks の `hooks/pre_pipe_exitcode.py`（MIT）。決まりだけを読んで node に写した。元の入れる台本は走らせていない。
- `tsukurine.json`：作り値 30 個（止めるべき 10・止めてはいけない 20・bash と PowerShell が半分ずつ）。本体を書く前に書いて控えた（sha1 `6fa60832`）。
- `tameshi.js`：作り値を、hook と同じ形（stdin に JSON・exit の番号）で一回ずつ当てる。
- `kiroku-ate.js`：会話の記録（読むだけ）から命令を拾って当てる。止めた物の中身は公開の置き場の外へ書く。

## 決まり
| 殻 | 止める形 | 通す形 |
|---|---|---|
| Bash | 管の尻が見せるだけの手（tail・head・tee・cat・sort・wc など）で、`&&`／`||` の後ろに先へ進む手（git commit・push・merge・rebase・reset・tag・cherry-pick、**push-mine.ps1・git-heavy.sh・gh workflow run・gh api -X PUT**、publish、rm -x、mv など）が在る | `pipefail`・`PIPESTATUS`、引用の中、ヒアドキュメントの中身、後ろが見せるだけの手（echo など）、尻が grep・jq・awk・sed |
| Bash | 管の尻が見せるだけの手で、次の文が `$?` を見る（`echo "rc=$?"` のように二重引用の中も見る：元はここを見落としていた） | 同上 |
| PowerShell | 管の尻が外の exe（more・more.com・sort.exe・tail.exe など）で、次の文が `$LASTEXITCODE` を見る | `| Select-Object`・`| Out-Host`・`| sort`（Sort-Object）・`| Tee-Object`、`$?`（どの形でも正しかった） |

記録に当てて誤りと分けた二つの形も通す：尻がファイルへ書く物（`| cat - f > /tmp/x && mv …`）と、管の頭が見るだけの手の物（`git diff --stat | tail -3 && git commit`・`git status -sb | head -1 && …`）。

直し方の字：Bash は「頭に `set -o pipefail; ` を付けて打ち直す」、PowerShell は「管を外して打ち直す」。

### PowerShell 5.1 で一回ずつ走らせて測った事（12-30）
前の命令は `cmd /c "… exit 3"`（3 で落ちる）。
| 尻 | 次の文の `$LASTEXITCODE` | 次の文の `$?` |
|---|---|---|
| `| Select-Object -Last 1` | 3（正しい） | False（正しい） |
| `| Out-Host` | 4（正しい・前は exit 4） | False（正しい） |
| `| sort`（Sort-Object の別名） | 3（正しい） | — |
| `| Tee-Object` | 3（正しい） | False（正しい） |
| `| sort.exe` | **0（見間違い）** | False（正しい） |
| `| more`（more.com を呼ぶ関数）・`| more.com` | **0（見間違い）** | — |
| `| …/Git/usr/bin/tail.exe -1` | **0（見間違い）** | — |

Git Bash（Bash の道具）は `pipefail` が切れていて、`false | tail -1 && echo` の echo が走り、`false | tail -1; echo $?` は 0 になった。

## 試しの数
- 作り値 30 個：一回目（本体を書いた直後・記録に当てる前）で合った 30・違った 0。記録に当てて決まりを二つ直した後にもう一回通して、30・0。
- 会話の記録：新しい順の 300 本（3 日の内）から、重なりを除いた命令 **5,766 個**（Bash 5,542・PowerShell 224）。
  - 止めた物 **18 個**。全部の中身と返りを読んだ。**誤り 0**（直す前は 23 個止めていて、そのうち 5 個が誤りだったので、上の二つの形を足して 0 にした）。
  - 18 個の内訳：この窓で測るためにわざと打った物 3 個、本当に見間違える形の物 15 個（尻が tail で次に `echo rc=$?` が 11 個：git-heavy.sh の rebase・merge、push-mine.ps1、checkout、検査の台本。尻が head が 4 個：git-heavy.sh の rebase --continue、grep -l）。
  - 本当に見間違えた事（前の命令が落ちていたのに rc=0 と出た事）：**0 回**。15 個のうち 5 個は今の block-wait.js が時間切れの訳で先に止めていて走っておらず、走った 10 個は返りを読むと前の命令がどれも通っていた。
  - 中で落ちた数：0。壊れた JSON を渡すと通し（exit 0）、記録に一行残るのを確かめた。
- 一回に掛かる秒：hook と同じに node を起こす所からで、中ほど 0.088 秒・最も遅い 0.378 秒（二回目は 0.131・0.334）。決まりの所だけなら一つの命令あたり 0.04〜0.08 ミリ秒。

## 今の見張りとの重なり（紙 1828 の 5）
- `grep-gate.js`：Grep の道具だけを見るので重ならない。
- `block-wait.js`：同じ命令を二人で断るのは、尻の後ろが `git push`（push-mine.ps1 を通らない押し）・kumo-set の無い `gh workflow run`・`--no-verify` の時。訳は別々（どちらの字も正しい）。記録の 18 個のうち 5 個は block-wait が時間切れの訳で断った物と同じで、二重の断りになる。
- 推し：入れる時はこのまま二本とも並べる（片方を外すと、もう片方が後で変わった時に穴が開く）。

## 入れ方（後の一枚で・本人が一回貼る）
`hooks-fragment.json` の `Bash|PowerShell` の手に、`node {{HOME}}/.claude/hooks-w1166/kan-no-shiri.js`（timeout 10）を一本足す。戻し方はその一本を消す。
