# 枠 972 の仕上げ（2026-12-24 06:2x〜06:5x・働き手 hataraki-1・opus）

結論：こちらの手でできる所は全部合格。残るのは「本物で番号の拾えない赤が自動で外れる所」の 1 つで、本物の bango が 12-22 09:07 より後に一度も立っていないので未実行（待つだけ）。今の台本（kumo-wait.ps1 12-23 12:48・kumo-set.ps1 12-23 20:21 の書き換えの後）で、w993 の作り値の試しを全部回し直し、答えは w993 と同じだった。台本は一つも直していない。食い違いが 1 つある：02:14 の札は「棚 #102 を 02:0x に閉じた」と書いているが、06:5x に gh で見ると OPEN で書き込みも 0 件。

## 条件ごと（条件の字は裏取り 8 回目の紙 reports/w972-ura8.md:4-7 から）
- 条件1：二つの走りの終わりの記録｜合格｜reports/w972.md:3-13（12-22 から変わっていない）
- 条件2（前半・作り値）：終わった雲の走りの赤が自動で外れる｜合格｜今の台本で回し直した。yMA・yMD・yMF・yMG（+2640 秒）・w549-reach・y1221-2037・w941-retry14・yPZ が外れ、yME は落ちた走りの赤 yt-yoyaku.yml:7202 に替わった（scratchpad/w972fin/out-g1.txt〜out-g5.txt）
- 条件2（前半・本物）：同上｜未実行｜~/.claude/kumo-wait.log の「runid が拾えない」は最後が 6476 行（12-22 09:07:13・w941-retry14）。その後 6946 行（12-24 06:28:40）まで「拾えない」「番号の拾えない赤」の行は 0。~/.claude/ochita.json は `[]`
- 条件2（後半）：本当に拾えない走りでは赤が出る｜合格｜nA〜nE の 5 件、yMB・yMC・yMH・w738-deploy・x1216-1500・2026-12-19 20:29:36・yPX・yPY の 8 件が、どちらの見回り（+1830・+2640 秒）でも赤のまま残り、ochita.js list に「【雲待ちの番号が拾えない：06:47 件名 nA（job.yml）・番号 nA】」の形で出た（out-N.txt・out-g*.txt）
- 条件3：946 が閉じた訳、または本人への一行｜合格｜reports/w972.md:21-24
- 条件4：三つがどうなったかが分かる state.json｜合格｜裏取り 8 回目（w972-ura8.md:7）のまま。ochita.json は今も `[]`
- 印が本物の起こし方で走りの題まで届く｜合格｜走り 51227929140「雲で回す（印 w993live1）」・51242130564「雲で回す（印 w972live2）」（どちらも workflow_dispatch・success。w972live2 は 2026-12-23T03:55:40Z に起きて 04:17:42Z に済んだ）。kumo-wait.log:6773 に waiting w972live2。どちらも kumo-set が印で番号を拾えたので bango は立たず、自動で外れる道は通っていない
- 印の拾い方（kumo-set.ps1 の Find-KumoMarkRun・今の字）｜合格｜scratchpad/w972fin/out-6.txt：kA→走り 1、kB・kC・kZ・kP・空→拾わない。w972-test.txt:378-380 と同じ
- 棚 #102 の済みの条件（作り値の試しで見せる）｜合格（作り値）｜上の条件2。ただし #102 は今も OPEN

## 数の食い違い（作法62）
- 02:14 の札（omoide.js 12457・972-1798046043.txt）：「棚 #102 は 02:0x に gh issue close で閉じた（訳を書き込んだ）」。
- gh issue view 102 --repo kfsr148-art/koushu-ops（2026-12-24 06:5x・この回）：state OPEN・closedAt なし・書き込み 0 件・札は「棚・棚-採用・棚-着手」。
- ずれ：閉じも書き込みも GitHub に届いていない。札の字の方が誤り。

## 試しの作り（作り値・本物の ochita.json・台帳・gh・ntfy・push・commit に触っていない）
- 置き場：C:/Users/user/AppData/Local/Temp/claude/s/348859911649/scratchpad/w972fin。w993 の common.ps1・part5.ps1・part6.ps1・partN.ps1 を写し、ochita.js は今の ~/.claude/ochita.js（12-23 10:00）の写し。kumo-wait.ps1 は本物を読み込むだけ（一覧を引く所 Get-BangoRuns と刻 Kumo-Now だけを作り値に替える）。
- 写しの common.ps1 に 1 行足した：`[Console]::OutputEncoding` を UTF-8 にする。訳：Git Bash から起こした powershell では、node の UTF-8 の出力が cp932 として読まれ、組 2 の yME で ochita.js list --json が壊れて「落ちた走りの赤が書けないので残す」になった（足す前の 1 回目）。本物の kumo-wait.ps1 は inbox-watch.ps1:24 の中で読み込まれ、その前の inbox-watch.ps1:17 で同じ設定をしているので、本物では起きない。足した後の答えは w993 と同じ。
- 回した刻：2026-12-24 06:33〜06:5x。どれも 1 本 1 分以内。

## 本物へ入れる手
- 台本の直しは無い（入れる物は無い）。
- 窓の手：棚 #102 を閉じる（`gh issue close 102 --repo kfsr148-art/koushu-ops` と訳の書き込み）。済みの条件は作り値で満ちている。
- 枠 972 の台帳の行（orders-open.tsv の 2026-12-22 18:03:13）は今も「未了：受領」。閉じるのは窓。

## 残り
1. 本物で番号の拾えない赤が立った時に、kumo-wait.log の「番号の拾えない赤を外した／残す」の行で外れ方を見る（起きるのを待つだけ・こちらの手は要らない）。
2. 棚 #102 を閉じる（窓・gh の書き込み）。
3. 枠 972 の台帳を閉じる（窓）。
