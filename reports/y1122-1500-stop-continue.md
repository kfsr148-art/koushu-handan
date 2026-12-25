# 枠 百二十三：順番待ちがある間は Stop フックで窓を止めずに続けさせる

状態：終わり（~/.claude/stop-steps.js を直した・commit はしない） — 14:48

## 今の Stop の block の表（直す前）

| 鉤 | 何が block するか | block しない時 |
|---|---|---|
| stop-gate.js → stop-steps.js（同期） | job-steps.txt の最初の待ち（[雲]・[決]）より前に `[ ]` がある →「次の段：…」 | stop_hook_active が真（門番と中の両方）／段の残りなし・待ちが先／雲待ち（waiting・ack）／裏の手伝いが走る／空回り（台帳の字も toolAt も前の block から同じ） |
| rewake.js（async＋asyncRewake・exit 2 で起こす） | 止まった**後**に受信箱へ新しく入った `[ ]` の行（手番中に入った行を含む）／雲待ちが ready・failed に変わった／裏の手伝いが1本以上→0本 | 止まる前から有った受信箱の行（base に入れる）・台帳（orders-open.tsv）は見ない・claude -p・指示が来たら降りる |
| inbox-feed.ps1 -Kind stop | （exit 2 で差し戻す作りはあるが、settings.json の Stop に**繋がっていない**。SessionStart の -Kind read だけ） | — |
| turn-mark.js・turn-push.ps1・hook-notice.ps1 | block しない（記録・押し・知らせ） | — |

## 穴の場所

段の台帳が空（全部 `[x]`）で、順番待ち（orders-open.tsv の未了）だけが残る形では、stop-steps.js は「残りの段なし」で通し、rewake.js は**止まった後に入った**行しか見ず台帳を読まないので、誰も起こさない。kumo-wait.ps1 の next は「待ち手が0本」の時だけなので、rewake が1本待っていると送られない。11-22 10:48・12:20・14:05 の三度とも、この形。

## 直した所（一つ）

`C:/Users/user/.claude/stop-steps.js`（45行 → 86行）
- 15〜18行：段の台帳が無くても return しない／最初の待ちが [雲]・[決] のどちらかを `waitFirst` に控える／「残りの段なし・または待ちが先」の所で `ordersBlock(waitFirst)` を呼ぶ。
- 43〜84行（関数は50行から）：`ordersBlock()` を足した。順番待ち（`orders-count.js` の `waitList`＝今の枠（控えの `枠:`）を除く・1日以内の未了・枠の印の後。止まる所なので ev=Stop で数える）から「橋（合図 HH:MM）」だけの行を除いた数と、受信箱の `[ ]`（合図の行を除く）の数のどちらかが1以上なら `{"decision":"block","reason":"順番待ちの次を読む：〈いちばん古い枠の刻と頭〉（順番待ち N件・受信箱の未処理 M件 …）"}`。
- block しない：stop_hook_active が真（門番が先に通す）／claude -p／ヨシ待ち（段の先頭が [決]・控えの種類がヨシ待ち・控えの印が yoshi-open.tsv にあり待ちが有る）／段の先頭が [雲]／雲待ち（waiting・ack）／裏の手伝いが走る／再起動の帯（02:55〜04:45・kumo-wait.ps1 の next と同じ）／使用量の止まり（`reboot-hold.js --usage-only`・next と同じ）／同じ台帳と受信箱の字で一度 block した後（`stop-orders-state.json`。台帳か受信箱が変われば、また一度 block できる）。
- settings.json・inbox-watch.ps1・rewake.js は触っていない（常駐の起こし直しは不要）。StopFailure は決定制御が無いので block は足していない（今の turn-mark.js・turn-push.ps1 の記録と押しのまま）。

## 作り値（一時の置き場 koushu-so-*・偽の stdin・SS_NOSEND/SG_NOSEND で本物の札なし）

全部 PASS（13件）：待ちあり→block／続けて二度目（同じ字）→通す／stop_hook_active=true→通す／ヨシ待ち [決]→通す／ヨシ待ち（印が yoshi-open）→通す／使用量 97%→通す／順番待ち0（合図だけ・済だけ）→通す／雲待ち→通す／再起動の帯 03:30→通す／claude -p→通す／今の枠だけ→通す／受信箱の未処理だけ→block／段に残り→従来の「次の段」block。
今の実物の写し（段を全部 [x] にした写し）では「順番待ちの次を読む：11-22 13:14 枠 百十九 …（順番待ち 4件・受信箱の未処理 1件）」と出た。

## 写しと戻し方

写し：`C:/Users/user/.claude/stop-steps.js.bak-20261122`
戻す：`cp -p ~/.claude/stop-steps.js.bak-20261122 ~/.claude/stop-steps.js`（設定の変更は無いので、戻すのはこれだけ）。
