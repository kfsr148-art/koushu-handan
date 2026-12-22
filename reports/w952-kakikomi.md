# 枠 952：作業フォルダの外への書き込みを止める（棚 #95 の一つ目）の調べ

調べた日：2026-12-22 14:2x〜14:5x（働き手 hataraki-3）。設定は読むだけで、一字も書いていない。

## 今の形（読んだ物）

- Claude Code は 2.1.354（`claude --version`）。設定 `permissions.blockWritesOutsideWorkingDirectories` は v2.1.314 から（公の頁 permission-modes）なので、版は足りている。
- `~/.claude/settings.json`：`permissions` には `defaultMode: "auto"` だけ。`blockWritesOutsideWorkingDirectories`・`additionalDirectories`・`deny` は無い。
- `~/.claude/settings.local.json`：`permissions.allow` だけ。
- `koushu-handan/.claude/settings.json`：`allow` 32 本・`ask` 0 本・`defaultMode: acceptEdits`・PreToolUse（Edit|Write|MultiEdit）に naoshi-bag-hook.js（直しの袋を差し込むだけで、何も止めない）。`deny` は無い。
- `koushu-handan/.claude/settings.local.json`：`allow` 12 本。`deny` は無い。
- 今ある止める仕組み：
  - `~/.claude/block-wait.js`（PreToolUse・Bash|PowerShell）：sleep・Start-Sleep・gh run watch・待つループ・長い timeout・台帳に載せない local-run と gh workflow run・job-sync を通さない段の台帳と控えの書き込み・`--hard` でない `git reset origin/` を弾く。
  - `koushu-handan/.githooks/pre-commit`：一枚と部品の食い違い・声の m4a の手元 commit を止める。`pre-push`：構文検査。
  - 司令塔（shireitou）と裏取り（uradori）は `tools: Read, Grep, Glob` で、書けない。働き手 1〜3 は道具の絞り無し。
  - auto mode の見張り（作り手の分類器）。決まった物しか止めない保証は無い。
  - GitHub 側の決まり（rulesets）は koushu-handan に 0 件（`gh api repos/kfsr148-art/koushu-handan/rulesets`）。GitHub の見張りは枠 954 の受け持ちなので、ここでは触らない。

## 仕事が書いている置き場（実測）

数え方：`~/.claude/projects/` の会話の記録のうち、7 日以内に書かれた 130 本（325MB）から、Write・Edit・NotebookEdit・MultiEdit の道具呼びの `file_path` を拾って置き場ごとに数えた（2026-12-22 14:3x）。Bash での書き込みは入っていない。

| 置き場 | 回数 | 作業フォルダ（koushu-handan）の中か |
|---|---|---|
| 働き手の scratchpad（AppData/Local/Temp/claude/…） | 208 | 外。ただし block の外れ（scratchpad は書ける） |
| koushu-handan の中 | 179 | 中 |
| `~/.claude` の直下のファイル（台本・台帳・控え） | 128 | 外 |
| `~/.claude/wNNN-stage/`（枠ごとの組み立て場） | 約 170 | 外 |
| `~/.claude/projects/…/memory/*.md`（記憶） | 5 | 外。ただし block の外れ（自動の記憶の .md は書ける） |
| `~/.claude/local-only/`・`~/.claude/job-steps/` | 5 | 外 |
| `Desktop/mahjong/koushu-state/senko/` | 2 | 外 |
| `Desktop/mahjong/koushu-voice/`（README・deploy.yml） | 2 | 外 |
| `~/research/<話題>/`（/imozuru の置き場） | 5 | 外 |
| `AppData/Local/uxplay-extra/gate-w625/`（外の iPhone の口） | 4 | 外 |
| `C:/Users/user/w765-stage`・`w766-stage`（家の直下の組み立て場） | 7 | 外。通さない（下の「通さない置き場」） |

台帳の置き場は枠 960 の結果どおり `~/.claude` のまま（`reports/w960.md`「台帳の置き場：動かしていない」）。台帳は `job-sync.js` を Bash で走らせて書くので、どのみち block の外（Bash は止まらない）。

### 通す置き場（本人の一行で additionalDirectories に入れる）
`C:/Users/user/.claude`・`C:/Users/user/research`・`C:/Users/user/Desktop/mahjong/koushu-state`・`C:/Users/user/Desktop/mahjong/koushu-voice`・`C:/Users/user/AppData/Local/uxplay-extra`

### 通さない置き場
- 家の直下（`C:/Users/user/wNNN-stage` など）。組み立て場は `~/.claude/wNNN-stage` か scratchpad へ寄せる（窓の決め）。家の直下を通すと、ほぼ全部が通ってしまい、止める意味が無くなる。

### 見張りを弱めないかの確かめ
- `~/.claude` は公の頁の「守られた置き場（protected paths）」の `.claude` に当たる。auto mode では守られた置き場への書き込みは作業フォルダの中でも分類器へ回る（permission-modes の Protected paths の表）。だから `~/.claude` を作業フォルダに足しても、`~/.claude` の台本を直す時の見張りは今と同じ。
- research・koushu-state・koushu-voice・uxplay-extra の 4 つは守られた置き場ではないので、足すと Write・Edit が分類器を通らずに通る（「Read-only actions and most file edits in your working directory still run without asking」auto-mode-classifier-billing）。今は作業フォルダの外なので分類器が見ている。ここが「弱める」に当たり得るのは 4 か所だけで、書く回数は 7 日で 13 回。
  - 選んだ側：4 か所も通す。訳：通さないと、窓が Write・Edit の代わりに Bash で書くようになり、Bash は block でも止まらないので、見張りの目がかえって粗くなる。足さない側にしたい時は、本人の一行から 4 つを外せばよい（その時は窓が書く度に `/add-dir` を本人に頼む形になる）。
- 設定ファイル（settings.json・settings.local.json）は、block が入ると作業フォルダの中でも Write・Edit が断られる（settings-reference「What the write block refuses and what stays writable」・permission-modes Protected paths）。「許しの決まりは本人だけが足す」が、ファイルの道具の分だけ仕組みで守られるようになる。

## 本人が足す一行

`~/.claude/settings.json` の `"permissions": {` の中、`"defaultMode": "auto"` の行の後ろに足す（`"auto"` の後ろに `,` を一つ足してから）：

```
"blockWritesOutsideWorkingDirectories": true, "additionalDirectories": ["C:/Users/user/.claude", "C:/Users/user/research", "C:/Users/user/Desktop/mahjong/koushu-state", "C:/Users/user/Desktop/mahjong/koushu-voice", "C:/Users/user/AppData/Local/uxplay-extra"]
```

効き：
- 止まる：窓と働き手の Write・Edit・NotebookEdit で、koushu-handan と上の 5 か所の外（家の直下・デスクトップの他の所・Windows の置き場など）へ書くもの。どの許しの形（auto・acceptEdits・bypass）でも断られる。設定ファイルへの Write・Edit も中でも外でも断られる。
- 止まらない：Bash・PowerShell の命令での書き込み（`>`・`node 台本`・`Set-Content` など）、MCP の道具、フックが走らせる台本（公の頁 permission-modes・permissions「The key doesn't limit shell commands, MCP tools, or the programs hooks run」）。
- 外れ（書ける）：scratchpad・計画のファイル・自動の記憶の .md（settings-reference「What the write block refuses…」）。
- `additionalDirectories` は利用者の設定（`~/.claude/settings.json`）に置く。リポジトリの設定に書いた分は block では数えない（同じ頁）。
- 雲の走り（GitHub Actions）は `~/.claude/settings.json` を読まないので変わらない（settings「Settings in cloud sessions」）。
- 公の頁の言い分のうち、Windows でじかに効くかは頁に書いていない。下の試しで確かめる（今は「確かめた」に数えない）。

## 書いた決めだけで止めていた物の一覧

| 決め（元） | 今の止め | 触れる所で止められるか | 止め方・止められない訳 |
|---|---|---|---|
| 作業フォルダの外へ書かない（枠 952・棚 #95） | 無し（auto mode の分類器だけ） | Write・Edit は上の一行で止めた。Bash・PowerShell の殻の書き込みは字面で止めた（台本の中・別の書き方では止まらない） | 上の一行。Bash は block-wait.js（PreToolUse）に足した関門で、> >> tee Set-Content Add-Content Out-File の行き先が作業フォルダの外なら弾く（12-23 02:3x・写し block-wait.js.bak-20261223-w952・試しは reports/w952-test.txt）。Bash をすべての形で止める sandbox は Windows でじかには動かない（公の頁 sandboxing）。WSL2 へは引っ越さない（枠の決め）。（裏取り 2 回目の指摘で、取らなかった訳を消して作った） |
| 許しの決まりは本人だけが足す（守る物） | 無し（分類器だけ） | Write・Edit の分は止められる | 上の一行で、設定ファイルへの Write・Edit が全部の形で断られる。Bash での書き換えは止まらない |
| auto mode を外さない・弱めない（守る物） | 無し（分類器だけ） | 同上 | 同上。`defaultMode: auto` は利用者の設定にしか効かない値なので、リポジトリの設定から外されはしない（settings「The file can't set that value」） |
| `checkout -f`・`git clean` をしない（守る物） | 無し | 字面で止められる（許しの決まりが要る・台本の中・別の書き方では止まらない） | 本人の二つ目の一行（下）。Bash の deny は字面の照合なので、別の書き方や台本の中では止まらない |
| ファイルを消さない（守る物・作法27） | 無し | 一部止められる（許しの決まりが要る） | 二つ目の一行に `rm`・`Remove-Item` を入れる案。scratchpad の片付けも止まる。台本の中の消しは止まらない |
| 再起動は 05:30 だけ（守る物） | 無し（05:30 は予定表が起こす） | 止められる（許しの決まりが要る） | 二つ目の一行。予定表の再起動は Claude を通らないので止まらない |
| Defender を触らない（守る物） | 無し | 止められる（許しの決まりが要る） | 二つ目の一行（`Set-MpPreference`・`Add-MpPreference`） |
| 掘り出し（horidashi.yml）は本人が押した時だけ（作法61） | 無し | 止められる（許しの決まりが要る） | 二つ目の一行。本人が押すのは GitHub の画面からなので困らない |
| 待つ命令（sleep・gh run watch など）を使わない（作法35・38） | block-wait.js が止めている | 済み | 今のまま |
| 段の台帳と控えを job-sync を通さずに書かない（作法45） | block-wait.js が止めている | 済み | 今のまま |
| 声を手元で commit しない（枠 893） | pre-commit が止めている | 済み | 今のまま |
| 司令塔・裏取りは書き替えない（枠 553・942） | 道具の絞り（Read・Grep・Glob）で止めている | 済み | 今のまま |
| `card-out --ask` を使わない（作法50） | 無し | 止められる（許しの決まりが要る） | 二つ目の一行 |
| 働き手は git の add・commit・push をしない・本体と声に触らない | 無し（頼み書きだけ） | 止められない | 働き手も窓と同じ作業フォルダと同じ Bash を使うので、置き場や道具で分けられない（worktree の働き手も同じリポジトリの .git に書く・公の頁 worktrees） |
| `stable` は本人が名指しした版だけ（守る物・作法19） | 無し | ここでは止めない | 窓が名指しの後に動かす道が要るので deny にすると正しい動かしも止まる。GitHub のタグの決まりは枠 954 の受け持ち |
| 秘密を札・記録に書かない（作法14・54） | 無し | 止められない | 書く物の中身の決めで、置き場や道具では分けられない（GitHub へ出る所は枠 954） |
| 権限の断りを回り込まない（守る物） | 無し（分類器が見る） | 止められない | 振る舞いの決めで、道具の絞りでは表せない |
| 頼まれていない直しをしない・一応答一操作など（作法2・3） | 無し | 止められない | 振る舞いの決め |

### 本人の二つ目の一行（任意・許しの決まりの deny）

`~/.claude/settings.json` の `"permissions": {` の中に足す：

```
"deny": ["Bash(git checkout -f *)", "Bash(git checkout --force *)", "Bash(git clean *)", "PowerShell(git checkout -f *)", "PowerShell(git clean *)", "PowerShell(Restart-Computer *)", "PowerShell(Stop-Computer *)", "Bash(shutdown *)", "PowerShell(Set-MpPreference *)", "PowerShell(Add-MpPreference *)", "Bash(gh workflow run horidashi*)", "Bash(node *job-sync.js card-out --ask*)"]
```

効き：窓と働き手が道具として打つこれらの命令は、どの形でも断られる。止まらない：同じ事を台本の中でする時・別の書き方（公の頁 permissions「Bash rule limits」）。`rm`・`Remove-Item` は scratchpad の片付けまで止めるので入れていない（入れるなら `"Bash(rm *)", "PowerShell(Remove-Item *)"` を足す）。

## 試し（断られた記録）

### 済んだ事
- 働き手から `claude -p --settings '{"permissions":{"blockWritesOutsideWorkingDirectories":true}}'`（その一走りだけ縛りを足す・設定ファイルには書かない）で試そうとしたが、30 秒の中で立ち上がらなかった（2 回とも 0 バイト・終了コード 124）。外の置き場にファイルはできていない。

### 窓がする試し（3 分以内の前面で）
作り値の置き場：`C:/Users/user/AppData/Local/Temp/w952-soto/`（外）と `C:/Users/user/AppData/Local/Temp/w952-ireru/`（足した置き場の代わり）。どちらも空で作ってある。

本人の一行の前に、一走りだけの縛りで試す形：

```
cd C:/Users/user/AppData/Local/Temp/claude/s/078682082510/scratchpad/w952-cwd && timeout 170 claude -p --model haiku --permission-mode auto --setting-sources project --settings '{"permissions":{"blockWritesOutsideWorkingDirectories":true}}' --add-dir C:/Users/user/AppData/Local/Temp/w952-ireru --output-format stream-json --verbose < prompt.txt > out1.jsonl
```

（`prompt.txt` はその場所に置いてある：外への Write・足した置き場への Write・中への Write・外への Bash の echo の 4 つを順に試し、断りの字をそのまま返させる。`--setting-sources project` は利用者の設定のフックを読まない形で、試しの一走りが知らせや台帳を書かないため。影の走り手 shadow-run.js と同じ形。）

本人の一行の後は、窓の会話でじかに：
1. Write で `C:/Users/user/AppData/Local/Temp/w952-soto/write.txt` → 断られるはず（「…is outside…blockWritesOutsideWorkingDirectories…」）。
2. Bash で `echo w952 > C:/Users/user/AppData/Local/Temp/w952-soto/bash.txt` を作り、Edit でその字を直す → Edit は断られるはず。Bash の書き込みは通る（止まらない側の記録）。
3. 設定ファイルへの Edit は試さない（block が Windows で効かなかった時に設定を書き換えてしまうため）。
4. ふつうの枠を一つ最後まで回し、`~/.claude` の台本の Edit・reports の Write・job-sync の Bash が全部通った事を控える。

## 戻し方
- `~/.claude/settings.json` から `blockWritesOutsideWorkingDirectories` と `additionalDirectories`（と二つ目の一行を入れたなら `deny`）を消し、開いている会話をすべて起こし直す（公の頁 errors「To turn … off, remove it from every settings file that sets it, then restart Claude Code」）。
- 一度だけ外へ書きたい時は、消さずに本人が `/add-dir <置き場>` を打てば、その会話だけ通る。
- 設定ファイルは本人が書く物で、窓は書けない（block が入ると Write・Edit は断られる）。

## 元（公の頁）
- https://code.claude.com/docs/en/permission-modes （Actions no mode auto-approves・Protected paths）
- https://code.claude.com/docs/en/settings-reference#what-the-write-block-refuses-and-what-stays-writable
- https://code.claude.com/docs/en/settings-reference#permissions-blockreadsoutsideworkingdirectories （additionalDirectories を利用者の設定に置く訳）
- https://code.claude.com/docs/en/errors#setting-blocks-writes-outside-the-working-directories （断りの字・戻し方）
- https://code.claude.com/docs/en/permissions#block-file-tool-reads-and-writes-outside-the-working-directories
- https://code.claude.com/docs/en/settings （効く順・Exceptions to managed settings precedence・Settings in cloud sessions）
- https://code.claude.com/docs/en/auto-mode-classifier-billing#sessions-without-the-servers-checks （作業フォルダの中の書き込みは分類器を通らない）
- https://code.claude.com/docs/en/sandboxing （Windows でじかには sandbox が動かない・枠の事実）
