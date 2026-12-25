# 枠 767 一回り目：返事パネルの下の仕組みの「前」の地図と実測

- 測った刻：2026-12-15 21:04〜21:10（VAIO）。記録の窓は直近9時間（inbox-watch.log は 2000 行で切られるので 12:08 から）。
- 測りの台本：`C:/Users/user/.claude/w767-stage/measure-mae.js`（前置き `mae-hook.js`）。作り直しの後も `node C:/Users/user/.claude/w767-stage/measure-mae.js --hours 9` で同じ数が出る（約10〜40秒・上限150秒）。
- 測り方の決め：元の台本は動かさない。panel-view.js・panel-core.js・ura.js は写しを一時置き場 `koushu-mae-*` に置いて走らせ、`node -r mae-hook.js` で読み・stat を数え、書きと子の起こしは止めて数えた。state-decide.js だけは元のまま前置きを付けた（中で起こす job-sync count も前置きで書きを止めた）。

## 1. 流れの地図（出来事 → 電話のパネル）

| 段 | 引き金 | 回る間隔（実測） | 読む／書く物 | 起こす子 | 押し |
|---|---|---|---|---|---|
| ① hook：turn-mark.js | PreToolUse・PostToolUse（全ツール）・UserPromptSubmit・Stop・Notification(idle)・StopFailure | 20時台の1時間で Pre 134・Post 128・Stop 23 など（hook.log） | busy.txt・state.json（ev/evAt を直に書く）・hook.log 追記・Stop で last-reply.txt・note-stop-snap.txt・stop-input.log | 一回ごとに node 1本（同期・上限10秒） | しない |
| ② hook：turn-push.ps1 | UserPromptSubmit・Stop・idle_prompt・StopFailure | 本日 git-push.log に `turn` 112行 | state.json（＋Stop は last-reply.txt）を koushu-state へ写す | powershell 1本（async）＋ git add/commit/push | 1回ずつ（koushu-state） |
| ③ hook：その他 | Stop に rewake.js・stop-gate.js/stop-steps.js・hook-notice.ps1、UserPromptSubmit に frame-in.ps1・hook-notice.ps1、Pre(Bash) に block-wait.js、Subagent に ura-sub.js | 出来事ごと | 各自の控え | Stop 1回で node 3・powershell 2 | hook-notice 経由で別に押す事あり |
| ④ job-sync.js | 窓が段の区切りで呼ぶ（frame-in・step-done・card-out・resume・hataraki 等） | 9時間で 252件（step-done 96・inbox-done 50・hataraki 38・frame-in 19・card-out 16） | job-steps.txt・work-note.txt・orders-open.tsv・inbox.txt・job-sync.log | node 1本（窓から） | しない（③の hook と⑤が運ぶ） |
| ⑤ 常駐 inbox-watch.ps1 の巡回 | 常駐の輪。輪の末尾で 15秒眠る（$WAIT_SEC=15） | 輪の中の Publish-Status が20秒を超えた回が9時間で142回（中央33秒・p90 65秒・最大620秒）。Tick-State が輪の途中で60秒ごとにもう一度 Publish-Status を呼ぶ（「段の間」18回・中央48秒） | Publish-Status 一回で ~/.claude と本体直下の約34ファイル（work-note・last-order・subj-seen・job-steps・usage・wait-oldest 等） | 一回で node 4〜5本（state-decide.js・panel-view.js・ura.js・foot-stats.js、時に turn-mark.js）＋ brief-make.ps1（同じプロセス内）＋ git 2〜6本 | 中身が変われば最短3分おき、変わり目は10秒／60秒、同じでも15分に1回 |
| ⑤a state-decide.js | Publish-Status | 毎回 | 前置きで数えて 2プロセスで読み26・stat 88・別々のファイル112 | job-sync.js count --all を1本 | — |
| ⑤b panel-view.js | Publish-Status（panel-view-in.json を書いて渡す） | 毎回 | 読み48回・別々のファイル37・書き2（job-week.json・frame-use-live.json。見せる物を組む所が控えを書き替えている） | cloud-queue.json が60秒より古いと cloud-queue.js（gh）を同期で起こす（上限45秒） | — |
| ⑤c ura.js | Publish-Status | 毎回 | 読み5・ファイル6 | 2分に一度 gh を切り離して起こす | — |
| ⑤d brief-make.ps1 | 押す回ごと | 押しごと | state.json を読み brief.txt を koushu-state へ | git add・commit（押しの前に別 commit） | ⑤e に相乗り |
| ⑤e Git-CommitPush（git-push.ps1） | ⑤・②・ほかの押し手 | koushu-state への押し（origin/main の reflog）9時間で553回＝61回/時。うち Publish-Status の「押した」251回＝28回/時 | state.json を本体直下から koushu-state の写しへ Copy → add → commit → push（20秒で切る）→弾かれたら pull --rebase で最大5回・120秒 | git 3〜12本 | 錠 `Local\ClaudeGitPushGateState` で押し手同士が一人ずつ |
| ⑥ ほかの押し手（同じ koushu-state） | watch-notify（毎分の予定表）・board・usage・notices・snap-ring・handover・card-relay・home-backup・beats・client-errors | 9時間の commit 753本：state.json 356・brief.txt 200・snap-ring 88・handover 33・beats 26・usage 20・status.md/notices.json 17・board.json 10 | 各自 | powershell 毎分1本（watch-notify。一回11秒・うち知らせの判定10.4秒＝watch-step.txt） | 各自 |
| ⑦ 配信（koushu-state の Actions「配信」） | koushu-state の main への push ごと | 直近100本が1.23時間に収まる＝約81本/時。success 83・cancelled 16 | リポジトリ丸ごと rsync して Pages へ（notices.json 91KB・status.md 81KB・notices-archive 81KB・ntfy-sent 46KB 等も毎回） | 雲 | — |
| ⑧ パネル panel.html | 電話のブラウザのタイマー | state.json・notices（latest-name＋notices）・seen.json・ntfy-latest を15秒ごと／札待ちの間は10秒ごとに追加で一巡／usage・board・beats・本体の版・pipe-warn は2分ごと／panel-ver は5分・site-size は10分／1秒と100ms の描き直し | すべて github.io（`?_t=` 付き・cache:'no-store'） | — | パネルからは ntfy へ POST（ヨシ釦・指差し等） |

## 2. 実測の数（どう測ったか）

| 何 | 数 | 測り方 |
|---|---|---|
| node の起動だけ | 中央 128ms（初回 1117ms＝HDD の冷え） | `node -e 0` を3回 |
| panel-view.js 一回 | 中央 268ms（244〜275）・初回は 1704ms の回あり | 写しを inbox-watch と同じ形（入力ファイル・出力ファイルの道）で3回 |
| panel-view.js が開く数 | 読み48・stat/exists 9・別々のファイル37・書き（止めた）2・子0（この時は cloud-queue の控えが新しかった） | mae-hook.js で数えた |
| ura.js 一回 | 中央 191ms・読み5・ファイル6 | 同上 |
| state-decide.js 一回 | 中央 418ms（初回 953ms）・2プロセス・読み26・stat 88・ファイル112 | 元のまま前置きつき |
| Publish-Status の node だけの合計 | 約 0.9〜1.2秒（上の三つ＋foot-stats）。HDD が冷えていると3〜4秒 | 足し算（foot-stats は測っていない） |
| Publish-Status 一回（押しを含む） | 20秒超えの回が142回／9時間・中央33秒・p90 65秒・最大620秒 | inbox-watch.log の「巡回の段が遅い」（Step-Mark が20秒超えだけ書く。20秒以下の回は記録に無い） |
| 状態の押しの間あき | 中央104秒・p90 203秒・最大766秒 | inbox-watch.log の「状態を書き出して押した」の刻の差 |
| 書いたが押さなかった回 | 324回（押した回 251回） | 同上「状態を書き出した（…押さない）」 |
| koushu-state への押し | 553回／9時間＝61回/時 | koushu-state の `git reflog refs/remotes/origin/main`（update by push の刻） |
| 押しの混み | 本日 git-push.log：「ほかの押しが続いているので見送る」100・時間切れ（20秒）55・index.lock で commit 落ち 37・pull --rebase 落ち 25・no rebase in progress 24 | git-push.log を種類で数えた |
| 出来事→最初の押し | 中央23秒・p90 47秒・最大232秒（139件） | job-sync.log の frame-in/step-done/card-out/yoshi/resume の刻 → その後の最初の koushu-state への push（reflog）。どの押し手の押しかは問うていない |
| 押し→公開 | 配信の走り：中央32秒・p90 47秒・最大66秒。16% は取り消し（後の押しに追い越された） | `gh run list -R …/koushu-state --limit 100` の created→updated |
| 今この時の公開の遅れ | 公開の state.json は手元より63秒古い（公開の年齢67秒・手元4秒）。前の回は 45秒・91秒 | github.io の state.json を取り、at を手元の state.json と比べた（3回） |
| 書き出す物の大きさ | state.json 15.6KB（鍵42個。panelView 4.9KB・ura 2.0KB・frames 1.4KB・steps 1.0KB）・notices.json 91KB・status.md 81KB・notices-archive 81KB・ntfy-sent 46KB・vaio-snap.md 18KB・usage.json 6.6KB・panel-view-in 5.3KB・panel-view-out 7.5KB | ファイルの大きさ |
| 出来事→電話の画面（見当） | ふつう約70秒（押しまで23＋配信32〜60＋パネルの15秒おきの平均7.5）。p90 で約2分、悪い時は4分超 | 上の三つの足し合わせ（一本通しでは測っていない） |

## 3. 時間と重さを食う所（大きい順）

1. **koushu-state への押しの数と混み**：61回/時の push を10を超える押し手が一つの錠で取り合い、見送り・20秒切り・index.lock・rebase の失敗が日に200件超。Publish-Status の遅さ（中央33秒・最大620秒）の大半はここ（node の分は合わせて約1秒）。
2. **配信が押しごとに丸ごと**：約81回/時、毎回リポジトリ全部（300KB 超）を rsync して Pages へ。concurrency で一本ずつなので、押しが続くと待ちと取り消しが出て、公開が45〜90秒遅れる。
3. **一回の押しに commit が二つ**（brief.txt を別 commit・200本/9時間）と、state.json の押し手が二つ（inbox-watch の `state`・hook の `turn`）。中身はほぼ同じ物を別々に押している。
4. **Publish-Status の組み立てが重い**：一回で約34ファイル＋子の node 4〜5本（state-decide だけで112ファイルに触る・panel-view は37）。輪の途中の Tick-State で60秒ごとにもう一度丸ごと組む。
5. **毎分の watch-notify**（予定表から powershell を毎分新しく起こす・一回11秒・知らせの判定10.4秒）。
6. **電話側の取りの多さ**：15秒ごとに4本＋札待ちは10秒ごとにもう一巡、2分ごとに5本。全部 github.io の別ファイル。
7. 小さいが毎回：inbox-watch の Say() は一行書くたびに 305KB の記録を丸ごと読み直して行数を数える（9時間で約2000行＝2000回の丸読み）。

## 4. 継ぎ足された決め（inbox-watch.ps1 に「枠」付きの注 62・panel-view.js に 56・watch-notify.ps1 に 43・kumo-wait.ps1 に 21）

### 押しの間合い（いちばん絡み合っている）
- 3分あける（$PUSH_EVERY_SEC=180）／作業中の始まり・終わりは10秒（y1115-49）／件名が変わったら10秒（2026-11-18）／senkoReadAt が変わったら10秒（枠 76）／合図が変わったら最長60秒（2026-11-18）／中身が同じでも15分に1回（枠 569 二・前は10分・その前は25分・2分）／パネル側は aliveSec＝900＋180 を引いて古さを数える（片方だけ変えるなの注あり）。
- **重なり**：同じ「早く出したい」を5本の別々の例外で書いている。turn-push が出来事ごとに押しているので、10秒・60秒の例外の多くは二度目の押しになる。

### 中身の指紋
- Get-StateFp が at・「あと N分」・「HH:MM 時点」・「直近N時間」・sub/cloud の分・frameMin を正規表現で消す。**重なり**：`$script:lastFp` と `$script:lastPushBody` は枠 569 二から同じ指紋（`$cmp = $fpNow`）を持つ二つの変数。

### state.json の書き手が三人・押し手が二人
- 全文の書き直し（inbox-watch）・orderAt/order の差し込み（inbox-feed.ps1・Mutex `Local\ClaudeStateJson`）・ev/evAt の直書き（turn-mark.js。Mutex の注は見当たらない）。押しは inbox-watch の `state` と turn-push の `turn`。
- state.json は本体リポジトリの直下に書き、押す時に koushu-state の写しへ Copy する（置き場が二つ）。

### 押しの失敗の手当て（git-push.ps1）
- 壊れた .git の直し（Repair-GitBroken）・koushu-handan 用の錠と koushu-state 用の別の錠（枠 76）・弾かれたら最大5回120秒の押し直し（枠 503）・載らなければ origin/main へ捨てて合わせる（枠 223）・雲の札を先に取り込む adopt-cloud.js（枠 223）・置き去りの git/gh を2分ごとに片付ける（Sweep-Orphans）。**どれも「押し手が多くてぶつかる」ことへの後付け**。

### 見せる字を VAIO と電話の二か所で組む
- panelView（頭の字・残り・nya・usageBand・model 等）を VAIO の panel-view.js が panel-core.js で組み、電話の panel.html も同じ panel-core.js で組む。ずれは panel-check ⑤の十六が384組で見張る。**同じ計算を二度**。panel-view.js は見せる物を組みながら job-week.json・frame-use-live.json を書き替え、cloud-queue.js（gh）を同期で起こす事もある（組む所に副作用）。

### brief.txt
- 枠 537 三で「一巡に二回の押し」を「別 commit・押しは一回」にしたが、commit は二つのまま（200本/9時間）。

### 巡回の中の二度呼び・残り物
- Check-SenkoBell を輪の頭と中ほどで二度（30秒おきの合図のため）。Tick-State が輪の途中で Publish-Status を最大6か所から呼ぶ。`$MAIL_EVERY` は枠 739 から使っていない残り。

## 5. 測れなかった物
- 電話の側の描き直しの時間と、電話の取りに github.io の配信網がどれだけ古い物を返すか（`?_t=` で避けている前提）。
- 一本通しの「出来事→電話の画面」の遅れ（三つの段を足した見当だけ）。
- Publish-Status の20秒以下の回の長さ（記録に出ない）と、その内訳（git と組み立ての割合は git-push.log の失敗の数からの見立て）。
- 各段のメモリと CPU（4GB 機で毎分の powershell・hook ごとの node がどれだけ食うか）。
- foot-stats.js・brief-make.ps1・cloud-queue.js 単体の時間（副作用を止めきれるか確かめていないので走らせなかった）。
- 手元の .git の大きさ（`du` が HDD で60秒を超えて切れた）。koushu-state の reflog は 34617 行・4.9MB あり、絞らずに読むと20秒を超えた。
