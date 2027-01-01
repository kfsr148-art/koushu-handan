# notes-hataraki-3（枠 1281・受け持ち 8本）

## ochita.js
- ぶつかり 2。解き方：
  1. 頭の注釈：一代目の「消え方：同じ種類…が後で成功した時」の行は #72 の決めなので消し、一代目の使い方の行（te を含む・枠 1037 の足し 4）を残した。
  2. rows() の雲の分：一代目の枠 1203（二回目の落ちだけ出す・RR/prevBad/twice）と枠 1037 の足し 4（wt＝機械が割り当たらない）を残し、二代目の一行ブロックは捨てた。seen と sort（一番新しい走りだけ見る＝後の成功で消える）は merge で既に消えている。
- 消した件：#72（落ちの異変は同じ種類の成功か24時間で消える）。一代目の mae には KEEP（24時間）が元から無かった。成功で消える分（seen・sort・'success' の通し・ok の run 無しで全部消す）を消した。
- 使い残し：seen・KEEP とも ato に 0 件。ok(home,key) を run 無しで呼ぶ所（todoke.js:22・home-backup-check.ps1:33・home-backup.ps1:509・kumo-wait.ps1:60・local-run.ps1:15）は落ちないが、もう何も消さない（二代目と同じ形＝#72 の消しの意図どおり）。
- 構文：node --check 通る。印（<<<< ==== >>>>）0 件。
- 写しで起こした：C:/Users/user/AppData/Local/Temp/koushu-w1281-ochita/.claude（ochita.json・ura-cloud.json を本物から写し・OCHITA_HOME を向けた）
  - 引数なし：前 rc=0／後 rc=0、出た字は同じ（【手元の走りが落ちた：07:16 YouTube の新着…】）
  - list --json：前 rc=0／後 rc=0、同じ
  - ok local-yt-shinchaku（run 無し）：前 rc=0 で行 0 件に／後 rc=0 で行 1 件のまま（＝#72 の分の違いだけ）
  - ok local-yt-shinchaku yt-2027-01-01：前後とも rc=0 で 0 件

## 残り 7 本の共通（枠 1281・2 回目の受け持ち）
- 写しの家：`C:/Users/user/AppData/Local/Temp/claude/s/470688598272/scratchpad/koushu-w1281-h3run/`（台本 h3.js・結果 kekka.tsv・家は `<名>-mae` と `<名>-ato`）。
  - 頼みの置き場 `C:/Users/user/AppData/Local/Temp/koushu-w1281-*` は、Write の道具が「blockWritesOutsideWorkingDirectories」で断った（`C:\Users\user\AppData\Local\Temp\koushu-w1281-h3run\h3.js is outside ... the permissions.blockWritesOutsideWorkingDirectories setting blocks writes outside the working directories.`）。同じ場所へ別の道具で書き直すのはやめ、会話の写し置き場（scratchpad）の下に `koushu-w1281-` の名で作った。
  - 元：本物の `~/.claude` の頭の段の .js/.json/.tsv/.txt/.jsonl/.log/.md/.ps1 を写した（1403 本・3MB 超は尻の 2MB だけ・名に topic/secret/token/key/pass/cred が入る物は写さない）。各家に `USERPROFILE`・`HOME`・`TEMP`・`TMP` を向け、台本ごとの作り値も家へ向けた。PATH の頭に偽の git/gh/curl/claude（.cmd）を置いた。偽の呼ばれは 14 回とも 0。
  - 本物の `~/.claude` は一字も書いていない（trouble.md・trouble-seen.json・tsumari-draft.txt の刻は 10:1x のまま）。`ato/` の 7 本も今回は書き替えていない（ぶつかりの印 0・二代目の消しは前の回で全部入っていた。下の突き合わせで確かめた）。
- 突き合わせ（ni-mae にあって ni-ato に無い行が ato に残っていないか）：push-plan 86 行→残り 0／snap-ring 13→0／tashikame-make 13→0／tsumari-ban 112→0／turn-mark 20→0／usage-ledger 29→0／yt-shinchaku 23→0。

## push-plan.ps1
- ぶつかり 0。消した件：#38・#39・#40（枠 558：窓の止まりの三つを預けて、起こし直し二度と5分で戻らない時だけ鳴らす・本人の手が要る物だけ即時・同じ訳の 🪟 は30分に一度）。
- 消した名：$PUSH_WINSTALL_RE・$PUSH_HUMAN_RE・$PUSH_DUP_SEC・$PUSH_REVIVE_GAP・Get-WinGatePath・Get-WinGateNow・Get-NoticeKey・Test-WinStallTitle・Test-WinDup30・Read-WinStallHold・Save-WinStallHold・Add-WinStallHold・Step-WinStallGate。ato の中の使い残し 0。
- 他の台本の使い残し（ato の外・窓が見る所）：
  1. `~/.claude/kumo-wait.ps1:937-945` が push-plan.ps1 を読み込んで `Step-WinStallGate` を呼ぶ。`win-stall-hold.json` がある時だけ入り、try で包んでいるので落ちない。いま本物に `win-stall-hold.json` は無く、ato はもう作らないので、この塊は通らない死んだ所になる（預けが残った時だけ「窓の止まりの関門で例外」が kumo の記録に毎回出る）。
  2. `~/.claude/ntfy-say.ps1:134` は `Get-Command Test-WinStallTitle` で有る時だけ呼ぶので落ちない（いつも $solo が偽になる）。本物の家で -NoProfile の Get-Command の空振りは 104ms。
- 構文：ParseFile の誤り 0。
- 写しで起こした：pp.ps1 で push-plan.ps1 を読み込み、Send-PushNtfy を「🪟 窓が止まっています（試し）」「🪟 試しの知らせ（1）」「🪟 試しの知らせ（2）」「😸 札だけ」の順に四通（PUSH_FAKE_SEND ほか作り値を全部家へ）。
  - 前：rc=0、返り `held,200,dup30,card`、偽の送り手 1 行、預け（win-stall-hold.json）あり。
  - 後：h3.js の中では三通送った後で 25 秒の時間切れ（rc=143・null）。訳は試しの台本の最後の `Get-Command Step-WinStallGate` の空振りで、家の USERPROFILE を替えた時だけ遅い（push-plan.ps1 の中ではない）。本物の家の向きで pp2.ps1 を起こし直すと rc=0、`load 13ms | a 200 | b 200 | c card`、偽の送り手に届いた、預け無し。
  - 違いは #38〜#40 の分だけ（預けない・30分の間引きをしない）。

## snap-ring.js
- ぶつかり 0。消した件：#11（5分おき・直近6枚だけ残す）のうち snap-ring の側（KEEP・LASTF・古い物を消す所）。idle-wake.js の側はこの受け持ちではない。
- 消した名：KEEP・LASTF・all・old。ato に使い残し 0。`snap-ring-last.txt` は idle-wake.js:291-292 が自分で読み書きするので、snap-ring が書かなくても回る。SR_KEEP を渡す台本は無い。
- 構文：node --check 通る。
- 写しで起こした：`node snap-ring.js`（SR_HOME・SR_STATE を家へ、SR_NOPUSH=1、SR_LOOK＝偽の look）。
  - 前：rc=0「置いた（押さない）：20261231-155320.md／消した 0」、snap-ring-last.txt を書いた。
  - 後：rc=0「置いた（押さない）：20261231-155320.md」、snap-ring-last.txt は書かない。
  - 古い物を消す所は起こしていない（試しの家にも7枚以上を置かなかった。ファイルを消さない決めのため）。

## tashikame-make.js
- ぶつかり 0。消した件：#84（鈴から5分受領が無ければ打つ一行を出す）。
- 消した名：junOf・typeLine・late（と exports の junOf・typeLine）。ato に使い残し 0。他の台本で junOf・typeLine を require して呼ぶ所は無い（bridge-pick.js の注釈に「tashikame-make.js の打つ一行が使う」と残るだけ。openHeads の lines は書き続けるが、もう読まれない）。
- 構文：node --check 通る。
- 写しで起こした：`node tashikame-make.js <家> --print`（TS_HOME・TS_OUT・UK_HOME を家へ）。
  - 前：rc=0、見出し「## 受領の無いまま 5 分を過ぎた枠…／## 未了の枠／## 直近一日に済んだ枠」、出す物 build,nosOf,nameOf,junOf,typeLine。
  - 後：rc=0、見出し「## 未了の枠／## 直近一日に済んだ枠」、出す物 build,nosOf,nameOf。
  - 違いは #84 の節一つだけ。

## tsumari-ban.js
- ぶつかり 0。消した件：#28（受け取り3分超で赤）・#44（急ぎで段が3分進まねば next/Esc）・#45（段10分進まず使用量増なら赤）・#46（受領3分超の鈴と開き直し）・#47（同じ詰まりが一日三度で直し枠の下書き）。
- 消した名：framesTail・frameText・taken（上の物）・pend・lastBridgeRead・curJob・UK_TOP・spinInfo・NAMES・FIX・draft・S.daily・S.drafted、②③④の手の塊。
- 使い残し 2 つ（前の回で直し済み・今回も確かめた）：
  1. `SN`（step-now.json）は ③ の塊の中で作っていたが、一代目だけにある枠 1037 の溜め（`const stepAt = SN ? ...`・ato:503）が読む。二代目の消しのままだと ReferenceError で落ちる形。ato:209 に `const SN = rj('step-now.json', null);` を一行だけ残した。
  2. `day` も S.daily の行で作っていたが、枠 1037・1047 の一日一回（ato:510・512 の `TH._tameDay !== day`）が読む。ato:329 に残した。
- 残した物：`UKETORI_OK`・`UK_DROP`（frame-in の落ちの行・ato:378）、①⑤⑥⑦、trouble-check.js の呼び（ato:542・別の決め）、枠 1037 の溜めの表（TAME_NEVER_K の tsumari2/tsumari4/tomarimoto はもう出ない k だが害は無い）。
- 構文：node --check 通る。
- 写しで起こした：`node tsumari-ban.js`（TB_HOME を家・TB_NOSEND=1・TB_NOBAND=1）。
  - 前：rc=0（7761ms）`{"items":[],"inc":[]}`、偽の送り 0 行。
  - 後：rc=0（8040ms）`{"items":[],"inc":[]}`、偽の送り 0 行。
  - いまの台帳には受けていない鈴も急ぎも無いので、②③④の違いは出なかった（消した所を通る組み立てはしていない）。控えの daily・drafted の鍵は写した本物の控えに残っていた物（後はもう書かない・読まない）。

## turn-mark.js
- ぶつかり 0。消した件：#35（一つの段が10分を超えたら割り直すよう一度見せる）。job-sync.js の側はこの受け持ちではない。
- 消した名：JS・SC・jsSig・jsMk・jsFull・c0（みな塊の中だけ）。statSig・seenList・seenSet・shortHash は他の塊（ua・inbox・gate）が使うので残る。ato に使い残し 0。`step-clock.json` を読む台本は turn-mark.js のほかに無い。
- 構文：node --check 通る。
- 写しで起こした：hook の JSON を標準入力へ。TM_KEY・TM_SJ・TM_NOTE・TM_UA・TM_HOOKLOG・TM_INLOG・TM_NOTESNAP・TM_GATE_DIR・RS_ROOT・TM_HOME・TM_REPLY・UK_HOME を家へ（TM_GATE_DIR があると kakari.js・heiretsu-check.js を切り離して起こさない）。job-steps.txt に「[ ] 段二」、step-clock.json に 700 秒前の刻。
  - 前：PostToolUse rc=0、出た字「【段が10分を超えた（枠 551）】段 2/2「段二」が 12分…」、step-clock.json の nudged に刻。PreToolUse rc=0・字なし。
  - 後：PostToolUse rc=0・字なし、nudged は 0 のまま。PreToolUse rc=0・字なし。
  - 違いは #35 の一行だけ。一回目の前は家の写しで 28 秒を越えて切れたので、家が出来てから起こし直した。

## usage-ledger.js
- ぶつかり 0。消した件：#53（生の行は7日で日ごとに畳む）・#54（読みは一回の時間の上限・10分おき〔注釈〕）。#55（外れ幅が3日続けて倍ならトラブル帳）は一代目の mae に元から無い。
- 消した名：budget（budgetEnd は Infinity で残す＝readFile の引数のまま）・cut・rows（roll の中）・keep・old・daily、返りの folded・kept・daily。ato に使い残し 0。tick の字は `r.skipped || r.minutes` に替わっている。返りの folded・kept を読む台本は無い（job-sync.js の report.kept は別の物）。
- 構文：node --check 通る。
- 写しで起こした：UL_HOME を家・UL_PROJECTS を空の所・UL_STATE_REPO を家。usage-ledger.tsv に 2026-12-01 の試しの一行を足してから `roll --force`・`tick`・`band`。
  - 前：roll rc=0 `{"folded":1,"kept":22314,"daily":1123,"minutes":14769}`、生の行 22316→22315（試しの行は usage-daily.tsv へ畳まれた）。tick rc=0・band rc=0。
  - 後：roll rc=0 `{"minutes":14769}`、生の行 22316→22316（畳まない）。tick rc=0 `"roll":"today"`・band rc=0。band の字は前後で同じ。
  - 窓が見る所：生の行がもう減らないので、本物の usage-ledger.tsv（いま 3.6MB）は伸び続ける。読みの上限も外したので、ingest の一回は長くなり得る（#53・#54 の消しの意図どおり）。

## yt-shinchaku.js
- ぶつかり 0。消した件：#76（始めた日より前の動画は拾わない）・#77（一日に起こす本数に上限）・#78（知らせは一日一通）。
- 消した名：MAX・MAX2・since・baseline・first・bl・d（st.days）・sentDays・cap・room・ue・saigoYoriUe。ato に使い残し 0。他の台本で saigoYoriUe を呼ぶ所は無い。yt-sagasu.js:236 の注釈に「上限も 958 の YT_DAILY_MAX 一つ」と残る（字だけ）。
- 一代目だけの字で一緒に消した物：枠 1190 の MAX2（列が空いている時は 50 本まで）と saigoYoriUe（nidaime の列を git show で読む）。どちらも #77 の上限の広げ方なので、上限と一緒に消した。残した物：枠 1240 の NG_MAX・落ちた物を後ろへ回す所、枠 1082・1114 の起こし直し。
- 構文：node --check 通る。
- 写しで起こした：`node yt-shinchaku-test.js`（本物の試しの台本を、ato か mae の yt-shinchaku.js の隣に置いて起こした・YT_SHIN_FAKE=1 で偽の送り手・YT_SHIN_SAGASU=0）。
  - 前：rc=1（合 3・否 6）。mae の時点で試しの台本が古く、二日目に 3 本拾って落ちていた（前からの食い違い）。
  - 後：rc=1。一日目に 2 本起こす（始めた日の前も拾う＝#76）、二日目に上限なしで 6 本起こして列は 0（#77）、二日目の知らせは一通。標準エラーは空で、例外は出ていない。否は試しの台本が #76〜#78 を前提にしているため。二回目の起こしは家の写しと合わせて 28 秒で切れた。
  - 窓が見る所：`~/.claude/yt-shinchaku-test.js` は上限・始めた日を前提にしているので、入れた後はいつも否になる。
- 掛かった分（7 本合わせて）：約 45 分。
