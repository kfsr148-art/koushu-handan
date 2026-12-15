# 枠 767 二回り目：koushu-state の押し手の棚卸しと「押し手一人」の下書き

- 調べた刻：2026-12-15 21:10〜21:22（VAIO）。働き手 hataraki-1。元の台本には触っていない（写しは `C:/Users/user/.claude/w767-stage/`）。git の書き込み・押し・常駐の止め起こしはしていない。
- 数の元：① koushu-state の `git log --since="2026-12-15 00:00"`（commit の題ごと・00:00〜21:16・全1827本）② `~/.claude/git-push.log` の本日の行を押し手（Who）ごと。git-push.log は**しくじりと押し直しだけ**を書く（通った押しは書かない）ので、②は「混みの当たり方」の数で、押しの数ではない。
- 起こし手：予定表は `Get-ScheduledTask` で見た（ClaudeWatchNotify は PT2M・ClaudeBoard は PT10M）。node の押し手は呼ぶ側を grep で辿った。

## 1. 押し手の一覧

| # | 押し手（台本・行） | 起こし手と間隔 | 運ぶ物（koushu-state での道） | 本日の commit（題） | git-push.log 本日（Who） | 書くだけにして一人の押しに載せられるか | 危うさ |
|---|---|---|---|---|---|---|---|
| 1 | `inbox-watch.ps1` L1158〜1176（Publish-Status・`Git-CommitPush … -Who 'state'`）＋ L1163 の brief.txt の別 commit | 常駐の輪（押しは前の押しから10秒・静か10秒・最長60秒・枠 767 の新しい決め L430） | state.json・last-reply.txt（写しと刻が違う時）・senko/digest.md・genjou.md・trouble.md（git-push.ps1 L203〜207 が足す）・brief.txt（別 commit） | 「いまの様子を更新」562・「brief.txt」479 | state 103（見送り34・index.lock 21・時間切れ8・押し直し等） | **これが一人の押し手**。brief.txt を別 commit にせず、下の `Git-StatePushAll` 一回に畳む | 低い。commit が一回あたり二つ→一つ（brief の479本が消える） |
| 2 | `turn-push.ps1` L10（`-Who 'turn'`） | hook（settings.json L93・143・213・318：UserPromptSubmit・Stop・idle_prompt・StopFailure）。出来事ごと | state.json・Stop の時 last-reply.txt | 「合図 UserPromptSubmit」140・「Stop」111・「idle_prompt」43＝294 | turn 114（見送り34・時間切れ14・押し直し多数・commit 落ち4） | **できる**（下書き済み：push-now.txt に印を置くだけ） | 中。常駐が止まると公開が止まる→下書きに「印が120秒残っていたら自分で押す」逃げ道を入れた |
| 3 | `snap-ring.js` L47〜48（`-Who 'snap-ring'`） | `idle-wake.js` L238：300秒おき | senko/snap-ring/*（足した物と消した物）・senko/advice-sample/<版>-vaio-snap.md（版が変わった時）・senko/beats.json（脈） | 201 | snap-ring 16（見送り14） | **できる**（`SR_NOPUSH` の道が既にある：置くだけで返る）。消した撮りためも、一人の押しが道 `senko/snap-ring/` ごと拾って運ぶ | 低い。脈の猶予は10分、一人の押しは最長60秒 |
| 4 | `handover-make.js` L96〜97（`-Who 'handover'`） | `job-sync.js` L1111〜1112：札・枠が動くたび（20秒以内の二度目は見送り） | senko/handover.md | 67 | handover 7 | **できる**（`HM_NOPUSH` の道がある）。書いた後に push-now.txt を置けば早く出る | 低い。センコが読む一枚。60秒以内の遅れは今の押しの混みより短い |
| 5 | `beats-check.js` L41・59・72・111（`-Who 'beats…'`） | `idle-wake.js` L245：120秒おき | senko/beats.json（脈・relay の数・試し） | 「橋の札と notices の差」66・ほか3 | （本日の記録に目立つ行なし） | **できる**。L111 は「知らせの道の試し」なので、試しの意味を保つなら印（push-now.txt）を置いて一人の押しに頼む形にする | 中。beats.json は雲（advice-sample-bot）も書く。ぶつかりは今も同じ（pull --rebase で解く） |
| 6 | `yoshi-btn-recv.js` L53（試しが押された） | 本人がパネルで試しを押した時（月一） | senko/beats.json | 0 | — | **できる**（印も置く） | 低い。まれ |
| 7 | `client-errors.js` L73（`-Who 'client-errors'`） | beats-check から2分おき（数が変わった時だけ押す） | senko/client-errors.md | 2 | — | **できる**（`CE_NOPUSH` の道がある） | 低い |
| 8 | `watch-notify.ps1` L4116（`-Who 'usage'`） | 予定表 ClaudeWatchNotify（PT2M）。値か状態が動いた時だけ | usage.json（本体の直下→写す） | 43 | usage 33（時間切れ5・見送り4・押し直し多数） | **できる**。書くだけにし、一人の押しが写して運ぶ | 低い。パネルは usage を2分ごとに取る |
| 9 | `board-emit.ps1` L97（`-Who 'board'`） | 予定表 ClaudeBoard（PT10M） | board.json（本体の直下→写す） | 28 | board 65（**時間切れ22**・押し直し多数） | **できる**。押し残しの印（board の Pending）は要らなくなる | 低い。10分おきの板 |
| 10 | `pipe-check.ps1` L802（`-Who 'pipe'`） | watch-notify・inbox-watch・daily-notice ほかから | pipe-warn.json（本体の直下→写す） | 0 | — | **できる**。訴えなので書いた後に印を置く | 中。訴えは早く出したい→印で即押し |
| 11 | `vaio-look.js` L147（`-Who 'vaio-snap'`） | センコの覗き（senko-peek・yoshi-btn-recv から） | vaio-snap.md・senko/vaio-snap.md | 6 | — | **できる**（覗きの答えなので印も置く） | 中。センコが待っている一枚なので印で即押し |
| 12 | `notify-record.ps1` L472（`-Who 'notices'`）。呼び手：`card-relay.js` L48・ntfy-say・watch-notify・stop-card・daily-notice・pipe-check・client-errors・hotspots-card・vaio-look | 札・知らせのたび | status.md・notices.json・notices-archive.json・archive-count.txt・消した notices-*.json | 72 | notices 18・card-relay 12 | **今は載せない**（下書きでも外した） | **高い**。札は公開に出るのを待って知らせる（作法44 十の2 Push-WhenVisible・ntfy-say は45秒待つ）。消した写しの道（pathspec の事故・git-push.ps1 L358〜392）も持つ。次の段で「書く＋印」に替える候補 |
| 13 | `ntfy-record-sent.ps1` L56・L91（`-Who 'ntfy-sent'`） | ntfy-say・watch-notify | ntfy-latest.txt・ntfy-sent.json | 1 | — | 載せない（まれ・二つ一組の決めがある） | 低い |
| 14 | `push-retry.ps1` L88 | watch-notify L591（毎回） | push-pending.tsv に積まれた押しの出し直し（どの Who でも） | （元の Who の題で出る） | — | そのまま。押し手が減れば空回りになる | 低い |
| 15 | `git-push.ps1` L203〜207（adopt-cloud.js・digest-make.js） | state.json か notices.json を押すたび | senko/digest.md・genjou.md・trouble.md（雲の札を notices.json へ取り込み） | （#1・#2・#12 の commit に相乗り） | — | 下書きの `Git-StatePushAll` が同じ順で呼ぶ | 低い |
| 16 | 雲の走り（advice-sample-bot・hotspots・senko-watch・order-in） | 雲 | senko/advice-sample.md・senko/beats.json ほか | 3（bot 名の commit） | — | **載せられない**（外の押し手）。これがある限り pull --rebase の押し直しは要る | — |
| 外 | `home-backup.ps1` L148・155（`-Who 'home-backup'`） | 予定表 ClaudeHomeBackup（日に一度＋やり直し） | **~/.claude のリポジトリ（master）**。koushu-state ではない | — | home-backup 13（index.lock 5 は ~/.claude 側） | 対象外 | — |
| 外 | `weekly-reboot-after.ps1` L54（`-Who 'reboot'`） | 週の再起動の後 | koushu-handan の reports/ | — | reboot 2 | 対象外（本体の置き場） | — |

- 本日（21:16 まで）の koushu-state の commit 1827本のうち、#1〜#11 で一人の押しに畳める物は **1743本**（state 562・brief 479・turn 294・snap-ring 201・handover 67・beats 69・usage 43・board 28・vaio-snap 6・client-errors 2・試し等）。残るのは知らせ（#12）72本・ntfy 1本・雲 3本ほど。
- 混みの数（本日の git-push.log・#1・#2・#8・#9 の押し手で全体の大半）：「ほかの押しが続いているので見送る」100・時間切れ55・index.lock 37・pull --rebase 落ち25（w767-mae.md の数と同じ記録）。押し手が「常駐＋知らせ」の二人になれば、錠を取り合う相手がほぼ居なくなる。

## 2. git-push.ps1 の下書き（`C:/Users/user/.claude/w767-stage/git-push.ps1`）

- **元からの差は足しただけ（74行足す・消す行0）**。既にある関数（Git-CommitPush・Git-Run・Git-Note・Git-Q・Repair-GitBroken・Set-PushStuck）の引数と中身は一字も変えていない。`diff -u git-push.ps1 w767-stage/git-push.ps1` の塊は二つ：
  1. L15 に使い方の一行：`#   $ec = Git-StatePushAll -Who 'state'     # 枠 767：…`
  2. 末尾（元の L506 の後）に、変数三つと関数一つ：
     - `$StateRepoDir`・`$StateHandanDir`
     - `$StateCarryCopy`（本体の直下→koushu-state へ写す物）：state.json・last-reply.txt・board.json・usage.json・pipe-warn.json・vaio-snap.md・senko-vaio-snap.md→senko/vaio-snap.md・senko-digest.md→senko/digest.md・senko-genjou.md→senko/genjou.md・senko-trouble.md→senko/trouble.md
     - `$StateCarryInPlace`（初めから koushu-state に書かれる物）：brief.txt・senko/handover.md・senko/beats.json・senko/client-errors.md・senko/snap-ring/・senko/advice-sample/
     - `function Git-StatePushAll { param([string]$Message = 'state：まとめて押す', [string]$Who = 'state', [string[]]$Also = @()) … }`
- `Git-StatePushAll` の流れ：
  1. adopt-cloud.js → digest-make.js（元の Git-CommitPush の koushu-handan の枝 L203〜205 と同じ順。こけても止めない）
  2. `$StateCarryCopy` を写す。**元が写しより新しい時だけ**（reset --hard や雲が書いた新しい物を古い元で上書きしない。元の L207 は毎回写していた）。Copy-Item は元の刻を持って行くので、次の回の比べにもそのまま使える。
  3. 変わった道を `git -c core.quotePath=false --no-optional-locks status --porcelain --untracked-files=all -- <知っている道>` で拾う。`--no-optional-locks` で index.lock を取らない（錠の外で走るので、ほかの押し手の commit を落とさない）。手元で読むだけ走らせて **201ms**・8行。
  4. 変わった物も押していない commit も無ければ 0 で返る（錠も取らない）。押していない commit だけある回は `state.json` を渡し、Git-CommitPush の「commit するものは無いが押す」の道（元の L424〜432）へ乗せる。
  5. `Git-CommitPush -Repo koushu-state -Paths <変わった道> -Message '<Message>（state.json・brief.txt・…）'` を**一回**呼ぶ。錠（`Local\ClaudeGitPushGateState`・15秒）・push の20秒・pull --rebase の5回120秒・最後の reset --hard の逃げ道・digest.md の -F の本文はすべて元のまま効く。運んだ道は `$script:StatePushAllLast`。
- 知らせ（notices.json・status.md・notices-archive・ntfy-*）は**入れていない**（#12・#13 の訳）。
- 窓が inbox-watch.ps1 に繋ぐ時の形（見当）：L1155〜1176 の「brief.txt を koushu-state に commit」と `Git-CommitPush -Repo $Repo -Paths $imPaths` を、「brief.txt を書く（commit しない）→ `$ec = Git-StatePushAll -Message 'state.json：いまの様子を更新' -Who 'state'`」に替える。brief-pushed.txt の控えは `$ec -eq 0` の時に今のまま。last-reply.txt の刻比べ（L1171〜1172）も要らなくなる（写す所が刻で比べる）。

## 3. turn-push.ps1 の下書き（`C:/Users/user/.claude/w767-stage/turn-push.ps1`）

- Stop の時の「last-reply.txt が20秒以内に書かれるのを最大3秒待つ」は元のまま（印より**先**に待つ。先に印を置くと常駐が古い返事のまま押す）。
- 押さずに `C:/Users/user/.claude/push-now.txt` へ `出来事<TAB>yyyy-MM-dd HH:mm:ss` の一行を書く（UTF-8・BOM なし・一時の名 `push-now.txt.<PID>.tmp` で書いて Move-Item で置き換え）。
- 印が既にあれば書かない（押しは頼んである。上書きすると刻が若返り、下の逃げ道に入れなくなる）。
- 逃げ道：印が **120秒を過ぎても残っている**＝常駐が拾っていない時だけ、git-push.ps1 を読み込んで今までどおり `Git-CommitPush … -Who 'turn'` で押し、git-push.log に一行残す（印は消さない・常駐が戻れば拾う）。
- git-push.ps1 は逃げ道の時だけ読み込む（ふだんは powershell 一本で印を書くだけ）。

## 4. 構文の確かめ

- `[System.Management.Automation.PSParser]::Tokenize` で二本とも **誤り 0**。git-push.ps1（581行・BOM あり）・turn-push.ps1（36行・BOM あり）。
- 走らせての確かめは**していない**（押してしまうため）。読むだけの `git status` の一行だけ走らせた（上の 201ms）。

## 5. 窓へ渡すこと（気づき）

- **印の取りこぼし**：inbox-watch.ps1 L1135 で `Test-Path`、L1144 で `Remove-Item` している。この間に来た hook は「印がある」と見て何もせず抜けるので、その出来事の分は次の静か10秒／最長60秒の押しまで遅れる。`Move-Item push-now.txt push-now.taken` を一手で取る（取れた時だけ印あり）形にすれば隙が無くなる。
- **初回に運ばれる物**：手元の koushu-state に追跡されていない `senko/advice-sample/<版>-vaio-snap.md` が7本ある（1547・1555・1563・1579・1607・1626・1627）。snap-ring の押しが見送られて残った物と見える。`senko/advice-sample/` を一人の押しの道に入れたので、最初の押しでこれが公開へ出る。出したくなければ `$StateCarryInPlace` から `senko/advice-sample/` を外す。
- adopt-cloud.js と digest-make.js は `Git-StatePushAll` を呼ぶたび走る（元は state.json を押す回ごと）。押す回だけ呼ぶ（$pushDue の後）なら今と同じ重さ。
- 書くだけに替える側（#3〜#11）は、今ある「押さない」道（`SR_NOPUSH`・`HM_NOPUSH`・`CE_NOPUSH`）を使えば台本の書き替えが少ない。早く出したい物（#5 の試し・#10 の訴え・#11 の覗きの答え・#4 の引き継ぎ）は書いた後に push-now.txt を置く。
- 雲の押し手（#16）が残るので、pull --rebase の押し直しは一人になっても外せない。
