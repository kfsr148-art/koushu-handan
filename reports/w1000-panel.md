# 枠 1000（と 996 の 1）：パネルの「走っている枠／並んで待つ枠」と頭の本数・空きメモリ（panel v371）

書いた者：hataraki-2（Opus 5.5・medium）／2026-12-23

## 直した所

- `panel-core.js:275-301`（framesOf）：今走っている枠を見分ける。拠り所は state.json にある三つだけ。
  - 窓：`stat` が「作業中」の間の `subj` の頭（「枠 N・M（…）：」の N と M）
  - 手伝い：`ura.sub.items[].frame`（本数を数える）
  - 雲：その枠に雲の段（`kumo`>0）があり、`ura.cloud.running` に走りがある
  - 走っている枠は、状態の字を「走り中」（手伝いがあれば「・手伝い N本」）、雲だけの時は「雲で走り中」にして、行を頭へ寄せる。待っているだけの枠は前と同じ字（「並び」など）。
  - 拠り所が無い時（`subj`・`ura` が無い作り値や、配列を渡した時）は前と同じ字・同じ並び。panel-check の framesOf の作り値（枠 728・746・754・975）は字も並びも変わらない（手元で同じ作り値を回して確かめた）。
- `panel-core.js:304-320`（honLine・新しい関数）・`:623`（書き出し）：頭の一行「手元 N本・雲 N本・空き N.NGB（HH:MM）」。手元＝`ura.sub.running`（無ければ items の数）・雲＝`ura.cloud.running` の数・空き＝`freeMem`。測った刻が 300 秒より前なら「（HH:MM・古い）」と `old`。
- `C:/Users/user/.claude/inbox-watch.ps1:1124`：state.json に `"freeMem":{"at":秒,"mb":MB}` を一欄足した（free-mem.txt を写すだけ・読めなければ null）。足したのは書く所の一か所だけ。写しは `inbox-watch.ps1.bak-20261223-w1000p`。ParseFile のエラー 0・BOM（EF BB BF）はそのまま・改行は前後の行と同じ LF。
- `panel.html:690-691`：見出しの帯の中、使用量の三本（#usageTag）のすぐ上に `<p class="hon-line" id="honLine" hidden>`。
- `panel.html:365-368`：`.hon-line`（使用量の下の断りと同じ 11px の灰色・中央・一行）、`.hon-line.old`（黄＝--ask）、`.m.split.frun`（青＝--wait の太字）、`.m.split.fwait`（薄く opacity .6）。
- `panel.html:1558-1559`（omoteRowsOf）：枠の行に、走り中の行は `frun`、並んで待つ行は `fwait` の class を足す。急ぎの一行（「枠 N：急ぎで割り込んだ…」）は同じ枠の色にそろえる。「オヌシの一手」と刻待ちの行は今のまま。
- `panel.html:3947`：state.json を読んだ所で honLine を塗る（無ければ畳む）。
- 版：v370→v371 を五箇所（`PANEL_VER`・`#verTag` の字・`panel-ver.txt`・`panel-core.js` の `VER`・`panel-core.js?_v=371`）。
- 釦の並びと働きには触っていない。panel-view.js には触っていない（同じ `PC.framesOf(d)` を呼ぶので写しの組は崩れない）。`node --check`：panel-core.js・panel-view.js・panel.html の中の二つの script とも通った。

## v372（裏取りの不合格を受けた直し）

- `panel-core.js:275-294`（framesOf）：「雲で走り中」になるのは、雲待ちの台帳（`kumoWait`）が waiting で、その subj（無ければ mark の wN）の枠が合い、runid が `ura.cloud.running` の id に在る時だけにした。結べない枠は前の字（「雲待ち N」）のままで、青へ寄せない。
- `panel-core.js:307-332`（kumoWaitOf・honLine）：
  - 「雲 N本」は台帳の待ちの数にした（gh run list の全部ではない）。台帳の local: の待ちは「手元」に足す。
  - ura も kumoWait も無い時も行を出し、「?」を黄で出す。
  - mb が null なら「空き ?」。
- `C:/Users/user/.claude/inbox-watch.ps1:461-462`（Get-StateFp）：指紋には `freeMem.mb` を 0.1GB に丸めた値を入れる。
- `C:/Users/user/.claude/inbox-watch.ps1:1126`：MB が欠けたら null にした。
- `C:/Users/user/.claude/inbox-watch.ps1:1127`：`"kumoWait":{state,mark,subj,runid,local}` を一欄足した（道は出さない）。写しは `.bak-20261223-w1000q`。
- `panel-check.js:3011-3018`：作り値を一つ足した。「自動検査と配信」「YouTube の要点」が走っていても、順番待ちの枠と結べない枠は前の字のまま。runid が合った時だけ「雲で走り中」になる。
- `panel.html:690`：注の中の「</header>」の字を「見出しの帯の閉じ」に替えた（static の「使用量の置き場が違う」はこれが元。v371 のせい）。
- 版：v372 を五箇所。

ParseFile と先頭 3 バイト（走らせて出た字）：
```
ParseFile errors: 0
head3: 239 187 191
```
node --check：panel-core.js・panel-view.js・panel-check.js・panel.html の中の script 2 つとも通った。

static の FAIL 2 件：
1. 「✗ 使用量の置き場が違う（48901・48218・48269・52633・53097・"x"）」：v371 のせい。注に「</header>」の字を書いたので、`H.indexOf('</header>')` が本物より手前（使用量より前）を拾い、間を取る所が 'x' になった。v372 で直した（`</header>` は panel.html に 1 つだけ）。
2. 「✗ 過ぎた時の赤が出ない」（panel-check.js:1190）：まだ決まっていない。v367 の写しで static を回そうとしたら、見張りに弾かれた。弾かれた命令は `timeout 28 node panel-check.js --static panel.html.bak-20261222-w974`、出た字は「弾きました（前面の長い一手：panel-check（--static も手元で 2 分を超える））…」。v371・v372 で触った関数は omoteRowsOf の枠の行の class だけで、箱の頭（headEta・boxSpec）には触っていない。見込みの一つとして、static が 2 分を超える間に Date.now が nS から進み、「10分」の字がずれる刻のずれを疑っている（確かめていない）。

## 選んだ所（推しで作った）と他の候補

- 置き場：使用量の三本のすぐ上（見出しの帯の中なので画面を動かしても残る）。panel-check の「使用量と </header> の間に何も無い」「使用量から釦までの器の並び」の二つを崩さない場所がここ。他の候補：使用量の下（この二つの見張りを直す必要がある）、`#headWait` の中（ヨシ待ちの字と取り合う）。
- 走っている枠の見せ方：字を「走り中」に変える＋青の太字＋頭へ寄せる。待つ枠は薄く。他の候補：行の頭に印（▶）を付ける（棚の残りを付ける所の正規表現と揃え直しが要る）、待つ枠を「ほか N枠」に畳む（枠 975 で全部一行ずつと決まっているので取らない）。
- 古さの印：5分（300 秒）で黄と「古い」。他の候補：赤（赤は本人の手が要る物だけ・枠 875 なので取らない）。
- 雲で走っているかは、雲の走りが枠の名を持たないので「その枠に雲の段がある、かつ雲に走りがある」で決めた。走りが二つの枠の雲の段に重なると、両方とも「雲で走り中」になる。

## 合格の見え方（実機：返事パネル）

1. 頭：使用量の三本のすぐ上に、灰色の小さい一行「手元 5本・雲 1本・空き 2.8GB（12:36）」が出る。数は「くわしく」の裏方の本数と同じ。
2. その刻が今より 5 分を超えて古い時は、同じ行が黄色になり「（12:36・古い）」になる。
3. 表の仕事の箱の枠の行：手伝いや窓が今やっている枠（例「枠 1000（窓）：走り中・手伝い 1本・段 2/11」）が並びの頭に青の太字で並び、その下に並んで待つだけの枠（「枠 963（窓）：並び・段 5/6」）が薄く並ぶ。急ぎの一行は上の枠と同じ青。
4. 今ある釦・使用量の三本・ゲージの箱の場所は変わらない。

## iPhone 幅の写しの撮り方

- 手元のブラウザで panel.html を開き、開発者の道具の端末の型を iPhone（幅 390）にして、見出しの帯（題・終了予定・新しい一行・使用量の三本）と表の仕事の箱の枠の行が入る所で写す。古い印は、state.json の写しで `freeMem.at` を 10 分前の秒にした物を読ませて写す（本物の state.json は書き換えない）。
- 雲で撮る時は panel-check の幅ごとの写し（窓が切り離して回す `node panel-check.js` の全部）の 390 幅の絵を見る。

## 残り

1. `node panel-check.js --static` は手元で回していない（2 分を超えて断られるため）。窓が切り離して回す。
2. panelView（センコが読む `panelView.omote.panel.frames`）は、inbox-watch.ps1 が ura を足す前に作るので、走り中の見分けは窓の今の仕事（subj）だけが効き、手伝いの本数は入らない。パネルの画面は ura を持つので全部効く。揃えるなら ura を足した後に panelView を作る順に直す（inbox-watch.ps1 の別の所に触るので、この段ではしていない）。
3. 新しい `freeMem` の欄は、inbox-watch.ps1 が次に起き直されてから state.json に出る。それまでは頭の一行が「空き ?（刻なし）」の黄で出る。

## 追記：v372 を押す前の static の落ち 1 件（「運ぶ手の字面が違う」）

書いた者：hataraki-3（Opus 5.5・medium）／2026-12-23

- 見ている物：panel-check.js ⑤の二十七の「五、運ぶ手」（:1551-1556）。`~/.claude` の inbox-watch.ps1・compare-dest.js・turn-mark.js の字面を六つ比べる（steps の行・pubVer の行・compare-dest-state.json の道・段の行の読み方 `-cmatch '^\[( |x|雲|決)\]'`・compare-dest.js の `mem.pub = { ver: String(r.pubPanel), since: NOW`・turn-mark.js に `s.sNow = d.sNow` が無い事）。
- ずれた所：六つのうち落ちたのは inbox-watch.ps1 の段の行の読み方の一つだけ。今の inbox-watch.ps1:1090 は `-cmatch '^\[( |x|雲|決|下)\]`（枠 1002 で `[下]`＝下請けが作っている段を足した）。写し .bak-20261223-w1000q（:1088）と .bak-20261223-w1001（:1090）はどちらも `|決)` のままなので、ずれは枠 1001 の写しの後の枠 1002 の直しのせい。枠 1000（:461-462・:1126-1127）と枠 1001（:3338-3343）の直しのせいではない。compare-dest.js（:124）と turn-mark.js は六つの字面どおりで、ずれていない。
- 直した所：panel-check.js :1555 の一箇所。見張りの期待の字を、決まった字の indexOf から正規表現 `/-cmatch '\^\\\[\( \|x\|雲\|決(\|下)?\)\\\]/` に替え、`[下]` が有っても無くても通す。四つの印（空・x・雲・決）は今までどおり全部要り、ほかの字が足された時や印が欠けた時は落ちる（試し：今の inbox-watch.ps1・w1001・w1000q の写しは通る／`|雲)` だけの形と `|決|上)` の形は落ちる）。ok の一行に「枠 1002 の [下] も段に読む」を足した。写しは panel-check.js.bak-20261223-w1000s。`node --check panel-check.js` は通った。
- 訳：枠 1002 の `[下]` は意図した直しで、運ぶ手の側を戻すのは他の枠の仕事を壊すので、見張りの期待の字の側を、見る物を減らさずに合わせた。
- 残り：
  1. static の回し直しは窓（この段では回していない）。
  2. 見張りの ok の字は「readSteps と同じ読み方」と言うが、state-decide.js:16 の readSteps と endat.js:94・:304 は今も `( |x|雲|決)` だけで `[下]` の行を段に数えない。inbox-watch.ps1 が state.json に足す steps とは段の数がずれうる（panel-core.js は 'x' 以外を未済に数えるので画面の段の済みは崩れない）。揃えるのは枠 1002 の側の仕事で、この段では触っていない。
