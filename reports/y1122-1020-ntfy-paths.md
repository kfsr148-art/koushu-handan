# 枠 九十六・九十八（~/.claude 側）：押し通知の道を一つに・上限でもヨシ待ちだけは押す

状態：終わり（下請け・commit/push はしていない） — 10:23

## 結論（三行）
- **今日の「28件」は、ほぼ全部が見張り（watch-notify.ps1 の Push-Ntfy）一本の道から出ていた**。中身は 😸 走り出し 12・😽 終わった 11・🪟 使用量 80% 2・🙀 延び 2・😼 ヨシ 1。手が要らない物が 16件（走り出し 12・延び 2・使用量 2）。ntfy-say.ps1 から押された 5件は ntfy-count.txt に**数えられてもいなかった**（本当の合計は 09:48 時点で 33件）。
- **status.md の「押し送りは止めています（上限20件）」は字だけで、何も止めていなかった**（上限は 2026-08-26 に watch-notify.ps1 で外したまま。notify-record.ps1 が数を見て字を書いていただけ）。21〜31件目もそのまま押されていた。
- 直し：ntfy.sh へ送るのは **push-plan.ps1 の `Send-PushNtfy` 一つだけ**にした（`Get-PushPlan` で push／card／quiet を決める・一日20件の上限・数え・送った記録をここが持つ）。**ヨシ待ち（😼／🙋）は上限でも押す**。走り出し・延び・点検・「順調」は札だけで押さない。作り値で 31通りの題 × 数 0／20、それと四つの道の全部で決めどおりになった。

## 一、ntfy へ送る所の洗い出し（直す前 → 直した後）

| 道 | 台本:行（直す前） | 送り方（直す前） | push-plan を通っていたか | 直した後 |
|---|---|---|---|---|
| 見張りの押し送り（ヨシ・終わり・延び・異常・走り出し） | watch-notify.ps1:1218-1221（Push-Ntfy の curl） | curl POST | **通っていない**（Send-Ntfy から来る札の題は通るが、Push-Ntfy は直に呼ばれる・特に走り出し 3233行は札を通らない） | Send-PushNtfy（1223行）。頭（1097行）で押す題の決めを先に見る |
| 押しが通らない間の札の全文の続き | watch-notify.ps1:1242-1243 | curl POST | 通っていない | Send-PushNtfy（1247行） |
| 手からの報告・🪟 の知らせ | ntfy-say.ps1:153 | Invoke-WebRequest | 頭で quiet だけ見ていた（七十九） | card／上限を頭（73行）で見て、送りは Send-PushNtfy（160行） |
| 帯の中の走り出し | heavy-gate.ps1:143 | Invoke-WebRequest（直） | **通っていない** | Send-PushNtfy（142行）→ 😸 は card で押さない |
| 重い仕事の途中経過 | heavy-life.ps1:106 | Invoke-WebRequest（直） | **通っていない** | Send-PushNtfy（105行）→ 😸 は card で押さない |
| 定時の報せ（9時・21時） | daily-notice.ps1:321-322 | curl POST（直・本文ごと） | **通っていない** | Send-PushNtfy（318行）→「😺 現在も順調にゃ」は card、「🙀 異変発見だにゃ」は push。＊予定表に今は載っていない（最後は 11-19 21:00） |
| 再起動の後の点検 | after-reboot.ps1:220 → ntfy-say.ps1 | ntfy-say 経由 | 通っていた（ntfy-say の頭） | そのまま（ntfy-say が Send-PushNtfy を呼ぶ）。**140行の 'https://ntfy.sh/' は話題の無い根への GET（生きているかの確かめ）で、送りではない** |
| 連携の見張り | pipe-check.ps1:824（Pipe-Say）→ ntfy-say.ps1 | ntfy-say 経由 | 通っていた | そのまま。**386行の 'https://ntfy.sh/' も根への GET で送りではない** |
| 届いた先の食い違い | compare-dest.js:107 → ntfy-say.ps1 | ntfy-say 経由 | 通っていた | そのまま |
| Stop の hook の失敗・空回り | stop-gate.js:16・stop-steps.js:33 → ntfy-say.ps1 | ntfy-say 経由 | 通っていた | そのまま |
| inbox-watch.ps1・kumo-wait.ps1・revive-claude.ps1・cmd-watch.ps1・daily-reboot.ps1・frame-work.ps1・home-backup-check.ps1・kagi-watch.ps1・loop-guard.ps1・mem-orphan.ps1・mode-check.ps1・push-retry.ps1・quiet-band.ps1 | ntfy-say.ps1 を呼ぶ | ntfy-say 経由 | 通っていた | そのまま |
| settings.json の hooks | — | ntfy・curl の呼び無し | — | — |

＊直した後に ~/.claude 直下の *.ps1 で `ntfy.sh/' +`（送り先の組み立て）が残るのは **push-plan.ps1:109 の一か所だけ**（Select-String で確かめた）。unused/ の台本と *.bak-* は数えていない。
＊home-backup.ps1:32 と inbox-watch.ps1:107 は話題名の道を持つだけ（鍵の混入検査・使われていない変数）で送らない。panel 系の `ntfy.sh/…/sse` は購読（読む側）。

### 雲の流れ・リポジトリ側（読むだけ・直すのは書き換えの後の別の枠）
| 所 | 行 | 題 | push-plan |
|---|---|---|---|
| .github/workflows/check.yml「落ちたときだけ知らせる」 | 133-143 | 🚨 自動検査が落ちました（commit 短縮） | 通らない（雲の curl・secrets.NTFY_TOPIC・Priority 5） |
| .github/workflows/check.yml「公開の大きさを数える」 | 310-320 | ⚠ 公開の大きさが NMB（800MB 以上の時だけ） | 通らない |
| release-stable.ps1（リポジトリ直下） | 111 | 安定版を上げた時の知らせ | 通らない（手で回す台本。今は使われていない・作法の記憶では「release-stable.ps1 は無い」とされている） |
＊雲の二つは一日の数（ntfy-count.txt）にも入らない。直すなら、雲から koushu-state に一行置いて見張りが Send-PushNtfy で押す形か、雲の側で同じ上限を持つ形（別の枠）。

## 二、今日（11-22 00:00〜）の押しの内訳

元：watch-notify.log の「押し送りOK」と、その直前の行（走り出しを一発知らせる／単独で出す［…］／預かっていた押し送り）・push-trace.tsv・notify-sent.tsv・ntfy-sent.json（ntfy-say の送り）・notice-quiet.tsv。

### 数えられていた 28件（＝status.md の数・ntfy-count.txt。全部 watch-notify.ps1 Push-Ntfy の curl 1218行）
| 種類（Push-Ntfy の state） | 押した題 | 件数 | 刻 | 新しい決め |
|---|---|---|---|---|
| start（走り出し・3233行の直呼び） | 😸 終了予定は…ですにゃ／😸 走り出したにゃ | **12** | 00:48・01:22・03:18・04:28・05:04・06:08・06:18・07:50・08:32・09:22・09:24・09:46 | 押さない（card） |
| done（終わり） | 😽 終わったにゃ、写して | 11 | 00:22・00:58・01:04・01:46・02:24・03:10・05:34・06:14・06:34・09:04・09:42 | 押す |
| bad（使用量の札が bad を名乗った） | 🪟 異常です（手が要ります）＝札は「セッションの使用量が 80% を越えました」 | 2 | 01:58・04:24 | 押さない（quiet・七十九で済） |
| over（延び） | 🙀 延びています（異変発見だにゃ） | 2 | 06:09・06:19 | 押さない（card） |
| wait（ヨシ待ち） | 😼 ヨシ頼むにゃ（札は 🙋 ヨシしてください） | 1 | 09:48 | 押す（上限でも） |
＊その後も 10:00・10:02・10:16 に 😸 走り出しが押され、29〜31件目になった（上限を越えても止まっていない）。10:18:24 の走り出しから、直した道で押されなくなった（watch-notify.log「押し送りはしない（push-plan：card）」・notice-quiet.tsv に一行）。

### 数えられていなかった 5件（ntfy-say.ps1:153 の Invoke-WebRequest・ntfy-sent.json の記録）
| 刻 | 題 | 出し手 | 新しい決め |
|---|---|---|---|
| 02:22 | 🪟 自動の続きが止まった（起こした） | inbox-watch.ps1:2116 | quiet |
| 02:50 | ☁️ 雲の走りが落ちた（y1122-0215） | kumo-wait | quiet |
| 03:11 | ⏭ 定時の再起動は見送った（点検・返事不要） | daily-reboot | quiet |
| 05:09 | 🪟 止まっとるかも：枠 七十七の続き… | kumo-wait（Get-WarnLine） | 押す |
| 05:45 | 🪟 異常です（控えの預けが落ちました） | pipe-check.ps1:960 | 押す |
＊heavy-gate・heavy-life・daily-notice・after-reboot からの送りは今日は無い（heavy-skip.log は 09-27 が最後・daily-notice.log は 11-19 が最後）。
＊**新しい決めで今日をやり直すと、押されるのは 14件**（終わり 11・ヨシ 1・止まっとるかも 1・控えの預け 1）で、20件に届かない。

## 三、直した台本と行・写し

| 台本 | 写し | 直した所 |
|---|---|---|
| push-plan.ps1 | push-plan.ps1.bak-20261122n | 三分け（push／card／quiet）に。`$PUSH_CARD_ONLY_RE`（延びています・`^😸 `・`^✅ 再起動の後の点検`・点検（返事不要）・`^😺 現在も順調`）を足した。`Send-PushNtfy`（ntfy へ送るただ一つの口：決め→上限→curl→数え→push-sent.tsv）・`Test-PushYoshi`（`^(😼|🙋)`）・`Get-PushCount`・`Test-PushCapped` を足した。作り値の口は環境変数（PUSH_FAKE_SEND・PUSH_COUNT_PATH・PUSH_PLAN_LOG・PUSH_SENT_LOG） |
| watch-notify.ps1 | watch-notify.ps1.bak-20261122n | 909-910行 push-plan を読み込む／1097行 押す題の決めを割り当て（ntfy-budget）より先に見る（延び・走り出しは割り当ても数も使わない）／1145行 ヨシ待ちも束ねない（`^😼|^🙋` を単独に）／1220-1229行 curl を Send-PushNtfy に・card/quiet/capped は送り直しを立てずに返す／1232行 数えは Send-PushNtfy（Ntfy-Bump は呼ばない）／1247行 続きの curl も Send-PushNtfy |
| ntfy-say.ps1 | ntfy-say.ps1.bak-20261122n | 68-75行 札を立てた後、card なら押さず・上限ならヨシ待ちのほかは押さず記録へ／131行 ヨシ待ちも束ねない／157-162行 Invoke-WebRequest を Send-PushNtfy に |
| heavy-gate.ps1 | heavy-gate.ps1.bak-20261122n | 140-145行 Invoke-WebRequest を Send-PushNtfy に |
| heavy-life.ps1 | heavy-life.ps1.bak-20261122n | 103-106行 同上 |
| daily-notice.ps1 | daily-notice.ps1.bak-20261122n | 312-322行 curl を Send-PushNtfy に（Click・Actions はそのまま渡す） |
| notify-record.ps1 | notify-record.ps1.bak-20261122n | 335-339行 status.md の字を「ヨシ待ちのほかの押し送りは止めています（本日 N 件で上限20件に達しました）。ヨシ待ちは上限でも押します。」に（実際に止めるようになったので） |

構文：PSParser Tokenize 7本とも 0件。
戻し方：上の写しを元の名へ戻す（`cp -p X.bak-20261122n X`）。push-plan.ps1 だけ戻すと Send-PushNtfy が無くなり送れなくなるので、**七本を一緒に戻す**。

## 四、作り値（作法14：送りは全部偽物 PUSH_FAKE_SEND。本物の ntfy・札・押しは叩いていない）
置き場：C:\Users\user\AppData\Local\Temp\claude\d058071998e0c200\e8268780-881d-44a4-9c28-fb0658e7be07\scratchpad\pp（harness.ps1・root/）

- **A：Send-PushNtfy に題 31通り × 数 0／20（62回）→ 食い違い 0件。**
  - 数 0：push 16題は押した（😼・🙋・😽・✅ 終わりました・👀・🔎・🪟 異常です（手が要ります）・🪟 止まっとるかも・🪟 待ち手が居ません・🔗 新しい線・🪟 合図と受領・🪟 再起動の後の点検（異常）・🙀 異変発見・🪟 控えの預け・⏳ 命令が長く・🔔 まとめて）。card 7題（🙀 延び・🕒 延び・😸 終了予定・😸 走り出し・😸 まだ回っている・✅ 再起動の後の点検（返事不要）・😺 順調）と quiet 8題（使用量 95%・panel の版・自動の続き・起こし直し・戻りました・落とします・見送った・雲の落ち）は押さない。
  - 数 20：**😼 と 🙋 だけ押した**。ほかの push 14題は `capped`（押さず notice-quiet.tsv へ「上限 20/20」）。card・quiet は数 0 と同じ。
  - 送れた回の数え：5 → 6。
- **B：ntfy-say.ps1（写しの台本・札と記録は偽物）を 7題 × 数 0／20** → 数 0：止まっとるかも・🙋・控えの預け・🔗 は押し、🕒 延び・✅ 点検（返事不要）は札だけ立てて押さない、☁️ 雲の落ちは札も押しも無し。数 20：**🙋 だけ押した**、止まっとるかも・控えの預け・🔗 は「上限に達しているので押さない」（札は立っている）。
- **C：本物の watch-notify.ps1 から Push-Ntfy を取り出して 5つの状態 × 数 0／20** → 数 0：wait・done・bad は押し、over・start は push-plan：card で押さない。数 20：**wait だけ押した**、done・bad は capped。どれも送り直しの控え（ntfy-retry.txt）は立たない（上限で止めた知らせを毎分送り直さない）。
- **D：heavy-gate・heavy-life・daily-notice の題（台本の中の呼びと同じ形）** → heavy-gate（😸 走り出し）・heavy-life（😸 まだ回っている）・daily-notice（😺 順調）は数 0 でも押さない（card）。daily-notice の 🙀 異変発見は数 0 で押し、数 20 で capped。**直した後、五本（after-reboot・pipe-check は ntfy-say を通るので同じ決め）からは決めの外で押されない。**
- 本物で：10:18:24 の 😸 走り出しが「押し送りはしない（push-plan：card）」になり、notice-quiet.tsv に `watch-notify:start（card）` の一行が残った。

## 五、常駐
inbox-watch.ps1 は直していない（ntfy-say は子のプロセスで呼ぶので、直しは次の呼びから効く）が、枠に合わせて起こし直した：起動 10:23:02（pid 9696・一本）＞ push-plan.ps1 の更新 10:16:26・inbox-watch.ps1 の更新 08:02:54。watch-notify.ps1 は毎分呼び直されるので 10:18 の回から効いている。

## 気を付ける所
- **今日の数は既に 31件**（ntfy-count.txt）。直した道では上限が本当に効くので、**今日の残り（〜24:00）は 😽 終わった・🪟 異常 も押されず、ヨシ待ちだけが押される**（札は今までどおり立つ）。今日のぶんを戻したいなら、ntfy-count.txt の数を下げれば済む（例：`2026-11-22<TAB>14`。新しい決めで数え直した数）。
- 作法25（延びは ntfy で一発）・作法39（走り出しの知らせ）の字は CLAUDE.md に残ったまま（リポジトリは触らない枠のため）。本人の枠 九十六「延びています・点検は押さない」で上書きした形。走り出し（😸）も同じ「手が要らない」に入れた（今日の 28件のうち 12件で、いちばん大きい漏れ）。走り出しを押す形へ戻すなら push-plan.ps1 の `$PUSH_CARD_ONLY_RE` から `'^😸 '` の一行を外す。
- ntfy-budget.ps1（異常と延びは一日8件まで）は残っている。延びは push-plan が先に止めるので、もう割り当てを使わない。
- 送った記録は新しく ~/.claude/push-sent.tsv（刻・道・題・HTTP・その日の何件目）に溜まる。次から「道ごとの数」はここだけで数えられる。

## 残り
- 雲の流れの二つ（check.yml 133-143・310-320）と release-stable.ps1:111 は push-plan を通らない。直すのは書き換えの後の別の枠。
