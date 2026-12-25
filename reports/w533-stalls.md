# 枠 533：今日（2026-12-07）止まった・詰まった所の洗い出しと、塞がった穴・残る穴

状態：読むだけの調べ（下請け）。どのファイルも書き替えていない（この報告だけ新しく書いた）。

読んだ物：hook.log・rewake.log・idle-wake.log・window-unstick.log・budget-watch.log・kumo-wait.log・inbox-watch.log・watch-status.log・git-push.log・pipe-warn.log・pages-watch.log・stop-gate.log・notify-sent.tsv（札の本文は base64 を戻して読んだ）・orders-open.tsv・job-steps.txt・job-stack.json・yoshi-open.tsv・work-note.txt・senko/client-errors.md・git reflog／stash list・gh run list（check.yml）。

## 一、止まった・詰まった所（時刻は JST）

| # | 時刻 | 長さ | 何が起きたか | 証拠の行 |
|---|---|---|---|---|
| 1 | 03:00–03:34 | 34分 | 夜の再起動。見張りは止まっていた（予定どおり）。03:40 に報告の commit が時間切れで落ちた | watch-status 03:00:04→03:34:12 の空き／git-push `03:40:32 reboot commit が落ちた（-1）` |
| 2 | 13:08–13:11 | 3分 | koushu-handan の rebase が途中で止まり、`checkout … to main` で抜けた。autostash が一つ残った | reflog `13:08:16 rebase (start)` → `13:11:21 checkout`／`stash@{12-07 13:11}: autostash` |
| 3 | 13:05・15:21・16:07 | 一回およそ15〜20分の走り×3 | 雲の速い版が三回とも同じ ④ で落ちた。本体を、声が公開の荷の台帳（voice-used）に載る前に押していた | run 47746742950／47763060866／47769314131 `FAIL ④ 音声ファイルの突き合わせ … 4068本／281本／2566本` |
| 4 | 13:29:55–13:49 | およそ20分 | 枠 516（★急ぎ）が受信箱に残ったまま。窓は 13:36:59 に止まっていたが、下請け（Shelf 45）の PreToolUse を「窓が作業中」と取り違え、誰も起こさなかった | rewake `13:40:47 窓が作業中（PreToolUse・2秒前）なので起こさない`／idle-wake `13:39–13:52 下請けが走っている間は起こさない`／window-unstick `13:42–13:50 生きた待ち手が 1 本`→`13:54:05 打った（一番古い 13:29:55・経過 1450秒）` |
| 5 | 13:10・13:31・17:59・18:05・18:39 | 一回 90秒＋押し直し | koushu-state の `pull --rebase --autostash` が90秒の時間切れ。切った後は `fatal: no rebase in progress`。git が置き去りになった | git-push `時間切れで切った（90秒）… --autostash`／pipe-warn `13:34・18:00・18:05 置き去りの gh／git を落とした` |
| 6 | 14:27–15:12 | 45分 | ヨシ待ち（印 y1207-1423・札で訊いた）。本人の返事が来るまで止まっていた（本人の手の待ちで、正しい止まり） | notify-sent `14:26:35 🙋 ヨシしてください 印: y1207-1423`／rewake `15:12:31 起こした` |
| 7 | 15:23–15:24 | 1分 | koushu-handan の rebase が途中で止まった。autostash が残った | reflog `15:23:43 rebase (start)`→`15:24:19 checkout`／`stash@{12-07 15:24}` |
| 8 | 16:00:54 | — | 雲待ちを登録できなかった（`repo=` が空・sha 36b16ed23 の走りが拾えない） | kumo-wait `runid が拾えない：w517-voice（…repo=・…）`／札 16:01:02 |
| 9 | 16:02:00 | — | budget-watch が「財布を越えた」で Esc を送った（枠 517） | budget-watch `16:02:00 止めた：財布：枠の財布を越えた` |
| 10 | 16:13–16:50 | 37分 | 5時間枠が 97% で止まり、リセットを待った。16:50 に idle-wake が起こした（正しく働いた） | idle-wake `16:03:06 リセット待ちを控えた`→`16:50:32 起こした` |
| 11 | 17:00:36–17:01 | およそ1分（赤い行は 17:00:54〜17:01:31） | 「公開が止まっています（rebase が途中）」が鳴った。autostash が一つ残り、中に**本体（koushu-handan.html）の作りかけ**が入っていた | 札 17:00:40／reflog `17:00:36 rebase`／`stash@{12-07 17:01}`（koushu-handan.html と見張りの書く11本） |
| 12 | 17:07 | — | 公開（deploy）が取り消された。check は通っていたが、pages のまとまりで後から来た配りに置き換えられた | run 47777488329 `deploy（種類:honta） cancelled`／check.yml `concurrency: group: pages`／札 14:43 `公開の配りが1時間に 9回` |
| 13 | 17:38:36–17:44:41 | 6分 | 窓の Bash 一本が 6分走った（作法40 の3分を越えた） | hook.log PreToolUse→PostToolUse `toolu_0179tghG…` |
| 14 | 17:48・17:56 | — | autostash がまた二つ残った。17:48 の分には声の台本 +1605行（voice-advice-dial.txt・voice-plan/dial.txt）が入ったまま。あとの commit 0c2575ae1 で作り直されている | `stash@{12-07 17:48}`／`stash@{12-07 17:56}` |
| 15 | 18:03:11–18:10:22 | 7分 | budget-watch の Esc（枠 523 の財布）で、Docs の update 二本が PostToolUse の無いまま切れた。Stop の hook が出ないので rewake は始まらない。kumo-wait は「入力欄に字がある」で二回とも手を引き、window-unstick は古い `run:17:58` を見て打たなかった | hook `18:02:57／18:03:06 PreToolUse Docs update`（Post 無し）／kumo-wait `18:05:48・18:09:01 起こしの一言は送らない（入力欄に字がある）`／window-unstick `18:08:04・18:11:10 打たない：窓が手番の最中（run:2026-12-07 17:58）`／札 18:09:03 `待ち手が居ません（未処理 6件）`／inbox-watch `18:03–18:08 Interrupted を書く → 下請けの Pre/Post で上書き、を繰り返す` |
| 16 | 18:37:23–18:42:37 | 5分 | budget-watch の「空回り」の Esc。窓は 18:20–18:37 に 115 回道具を使い、18:37:18 には下請けを起こしたところで、取り違えだった。kumo-wait はまた「入力欄に字」で手を引いた | budget-watch `18:37:23 止めた：空回り`／hook `18:37:18 PreToolUse Agent`／kumo-wait `18:42:15 起こしの一言は送らない（入力欄に字がある）` |
| 17 | 18:59:42–19:13:50 | 14分 | 枠 528 の `[決]` の段で止まった。ヨシの札（card-out --ask）が出ておらず、yoshi-open.tsv は空。パネルは「ヨシ待ち」と出すが、答える印も問いも無い。本人が打って動いた（19:13）。そのあと枠 532 で「待っている決めは全部ヨシ」 | job-steps `[決] 528…` ×3／yoshi-open.tsv 空／notify-sent の最後の 🙋 は 16:07／inbox-watch `19:21:28 ヨシ待ち / 枠 528〜531`／rewake `19:13:48 指示を受けた` |
| 18 | 18:08–18:25・19:18–19:36 | 17〜18分 | 生存の脈（heartbeat）が空いた。watch-status は 19:25→19:32 で7分空いた | hook.log heartbeat の空き／watch-status `19:25:02→19:32:07` |

＊client-errors.md：今日の窓の止まりと結び付くものは無い（パネルの絵 cat0-w.png 18:13・genba-taiki-80 15:08 が一件ずつ。枠 523 の調べの範囲）。

## 二、今日の直し（枠 528〜531）で塞がった物

| 止まり | 塞いだ直し | 残り |
|---|---|---|
| 15・16 の「入力欄に字がある」で手を引く | kumo-wait.ps1 `Send-WakeNudge`（558行〜）と idle-wake.js（144行）が残った字に Enter を押す | 塞がった |
| 9・15・16 の Esc で窓が切れる（Docs の書きかけも含む） | budget-watch.js（49行）が Esc を送らない | 塞がった |
| 18 の watch-notify の空き | kumo-wait.ps1 `Check-WatchNotifyAlive`（572行）が watch-status.log の6分超の古さで起こし直す。予定表の8本に「落ちたら再起動」 | 19:25→19:32 の7分の形は塞がった。heartbeat（hook-notice など）の空きは、別の書き手なので見ていない |
| 写しが古いかどうか見えない | snapshot／digest に「写した刻」と「古い」の印 | 塞がった（見える所まで） |

## 三、残る穴と直しの案

1. **下請けの hook を窓の動きと取り違える**（4・15。今日いちばん大きい：急ぎの枠が20分残った）。
   turn-mark.js が下請けの PreToolUse／PostToolUse も窓の合図（`turn-signal`）に書く。そのせいで rewake.js（46・67行の「180秒以内の PreToolUse なら作業中」）、idle-wake、inbox-watch の `Check-Interrupted` が「作業中」と見る（Interrupted と PreToolUse が行ったり来たりする）。
   → **turn-mark.js**：hook の入力に `agent_id`（下請けの時に付く）があるか、`transcript_path` が `subagents/` の下なら、窓の合図は書かず `sub-beat.txt` へ分けて書く。rewake.js・idle-wake.js・window-unstick.js は窓の合図だけで作業中を決める。
   → **idle-wake.js**：受信箱に ★急ぎ の行がある時は、「下請けが走っている間は起こさない」を当てない（窓は下請けが走っていても入力を受けられる）。
2. **Esc（や本人の中断）で Stop の hook が出ず、rewake が始まらない**（15）。
   Esc を送るのは budget-watch だけではない。send-esc.ps1（作法38②）と本人の手が残っている。kumo-wait が拾う道は「待ち手が居ない」が二巡続いてから（およそ3〜6分）。
   → **inbox-watch.ps1 `Check-Interrupted`**：会話の記録の最後の行で止まりを見たら、その場で `rewake.js` を一本起こす（Stop の hook の代わり。worker.pid と同じ二重止め）。
3. **window-unstick が古い `run:` を読む**（15：`run:17:58` を見て18:08・18:11 に打たなかった）。
   → **window-unstick.js（51〜70行）**：`watch-state.txt` が `run:` でも、turn-signal が `Interrupted`、または窓の合図（下請けを除く）が3分以上動いていなければ、止まっている扱いにする。`run:` の刻が今の turn-signal より古ければ信じない。
4. **見張りが書く追跡下のファイルで autostash がぶつかる**（2・7・11・14・5）。
   koushu-handan では board.json・notices.json・notices-archive.json・state.json・usage.json・status.md・ntfy-*.json・latest-name.txt・report-latest.md を見張りが書き続ける。そのため rebase のたびに autostash が本体の作りかけまで抱き込み、戻せない時に stash に置き去る（今日5本・合わせて46本たまっている。17:01 の分には koushu-handan.html、17:48 の分には声の台本 1605行）。
   → **push-mine.ps1／post-publish の pull**：`--autostash` をやめる。見張りの書く物だけを先に `git stash push -- <名簿>` してから rebase し、その後 `git checkout origin/main -- <名簿>` で捨てる（どれも次の巡回で作り直す物）。窓の作りかけは stash に触れさせない。
   → 根本は、これらを koushu-handan の追跡から外して koushu-state だけに置くこと（`.gitignore`＋`git rm --cached`）。ただし追跡下のファイルを消すことになり作法29④・46②ロに当たるので、本人のヨシが要る。
   → **git-push.ps1（koushu-state）**：90秒の時間切れの後に `rebase --abort` を打つと 128 が返る。切る前に `.git/rebase-merge` があるかを見て、有る時だけ abort する。時間切れは120秒に延ばすか、`fetch` と `rebase` に分ける（覚え書き「git pull は止まる事がある」の手と同じ）。
5. **ヨシをチャットで訊き、card-out --ask を通らない**（17：14分止まり、パネルは問いの無い「ヨシ待ち」）。
   → **stop-steps.js（Stop の関門）**：job-steps の先頭の残りが `[決]` なのに yoshi-open.tsv に今の仕事の印が無ければ、止まりを差し戻す（block）。理由に「card-out --ask で問い・推しを出してから止まる」と書く。
   → **state-decide.js**：印が無い `[決]` は「ヨシ待ち」ではなく「訊き忘れ（札なし）」と赤く出す。
6. **pages の配りが取り消される**（12：17:07 の deploy が cancelled。1時間に9回配った）。
   check.yml の `concurrency: group: pages, cancel-in-progress: false` では、待っている配りは一つしか持てず、後から来た配りが前の待ちを取り消す。
   → **check.yml の deploy の段**：配る前に `git fetch` して、自分の sha が origin/main の頭でなければ配らずに抜ける（新しい方が配る）。取り消されたのが頭の sha だった時は、post-publish.yml で `gh workflow run check.yml` を一度だけ起こし直す。
   → 押しをまとめて回数を減らす（pages-watch の知らせのとおり）。
7. **本体を声より先に押して ④ で落ちる**（3：今日三回、雲の走り三本ぶん無駄になった）。
   pre-push は構文検査しかしない。
   → **.githooks/pre-push**：koushu-handan.html か voice-advice-*.json が変わった押しでは、④ と同じ突き合わせ（本体が使う声が `voice-used.txt` にあり、その m4a が直下にあるか）をブラウザ無しで回す。足りなければ止めて「声を先に（雲で作って台帳を作り直してから）」と出す。
8. **雲待ちを登録できない**（8：`repo=` が空）。
   → **kumo-set.ps1**：`-Repo` が空なら `kfsr148-art/koushu-handan` を入れる。sha は押した後の `git rev-parse origin/main` から取る。
9. **窓の Bash が3分を超える**（13：6分）。
   → **turn-mark.js の PreToolUse**：Bash の `timeout` が 180000 を越える物には注意を返す。あるいは window-unstick の「3分」は Bash の PreToolUse が開いたままの間は数えない（固まりと見誤らないため）。
10. **heartbeat の書き手は生死を見られていない**（18：18:08–18:25・19:18–19:36）。
    → **kumo-wait.ps1**：`Check-WatchNotifyAlive` と同じ形で `heavy-beat.ps1`／`heavy-life.ps1` の脈の古さも見る（15分超で起こし直す）。

並べ方：読む所が重ならないので、ログごとに一度ずつ読んだ。書き替えは一つもしていない。
