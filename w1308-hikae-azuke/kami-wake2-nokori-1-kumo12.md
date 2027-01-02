# 分け 2 の残り 1：12人同時二回を雲で回し、直した控えの預けが終わりまで通るのを見る（枠 1308）

- 元の紙：shigoto/w1308-hikae-azuke-wake-2.md（する事の 3）。本人の言葉（1-2 10:22・声）：「ニンニクで。」／決め：「余計なもん足すなよ」
- ここまで（hataraki-2・1-2 11:05）：~/.claude/home-backup.ps1 を直した（写し home-backup.ps1.w1308-mae）。直しは三つ：
  1. 門（secret-gate.js --unpushed）に掛かった綴りだけ預けから外し、まだ遠くに無い「控え: 」の commit を --soft で戻して一つに作り直し、門に掛け直す（三度まで・門は弱めない）。
  2. 関門を越えたらすぐ、押す前に打ち直しの予定表を一つ立てておく（再起動で切られても後で起きる）。一日の回を home-backup-try.txt で数え、6 回目では立てない。鍵・門で止まった日はその日の回を上限にする。
  3. 前の回が commit の後・押しの前に切られて残った「控え: 」の commit は、次の回の頭で --soft で戻し、拾い・鍵の検査・commit・門を今日の分と一緒に通す。
- 手元の写しの試し（~/.claude/w1308/t/ の setup.ps1・run1.ps1・kill1.ps1・家 s0〜s4）は済み。12人同時はこの台の刻の遅れで落ちるので雲で回す。

## する事
1. 雲の台本を koushu-handan の w1308-hikae-azuke/ に作る（job.yml は ubuntu で node を回す。pwsh は ubuntu の走り手に入っている）。台本の中で：
   - 写しの家（git init・押す先は手元の裸の倉＝偽の送り手）を作り、直した home-backup.ps1 を写して `$Root` と `$today`（`$env:HB_TODAY`）だけ差し替え、`git.exe`→`git`・`node.exe`→`node` に直す。予定表の口（New-ScheduledTaskAction・Trigger・SettingsSet・Register-ScheduledTask）は作り物の関数で置き換えて、立てた事をファイルに書くだけにする。git-push.ps1 と secret-gate.js も写す（SECRET_GATE_LOG は写しの中へ）。
   - 12 人の手伝い（node の子 12 本）が、預けの走る間その家の中の綴りを書き続ける（書き続けの綴り・新しい綴り）。その間に預けを一回起こし、終わりまで通る（「押した」の行が出て、偽の倉に一つ commit が増え、日付が刻まれる）のを見る。これを二回（二日分）。
   - 門に掛かる綴り（再生リストのリンクの形の作り物）を一つ置き、外されて押されるのも見る。
2. 雲で走らせるのは窓（回し方は scratchpad/jobs/ に写して `gh workflow run job.yml -f only=<名> -f mark=w1308-kumo12`）。本物の控えの置き場へは押さない作り。
3. 返りに二回の ALL OK / NG と、預けの始まり（「備え」の行）から「押した」の行までの秒を書く。

## 守る事
- 預ける前の鍵の検査を外さない・緩めない。中身・鍵の字・置き場の名は返りに書かない。ファイルを消さない。git の add・commit・push をしない。許しを足さない。予定表の登録・再起動の台本・settings・hook に触らない。
