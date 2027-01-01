# w1292-shirushi-ire：枠 1290 の「取った」の印の直しを二代目（DESKTOP-RQ2RHD0）に入れた記録（紙 w1292-shirushi-ire・枠 1292）

本人の言葉（1-1 22:16）：「ニンニクで。」「いや、わかりにくいからさ、そういうのも例外なくつけちゃってよ。」（1-1 12:54）「両方は両方だろうが。」
決め：「余計なもん足すなよ」（台本は w1290-shirushi/ の物をそのまま使った・字は足していない）

## 入れた（1-1 23:45:35・README の一行のまま・PowerShell）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1290-shirushi/ireru1290.js | Out-File -Encoding ascii $env:TEMP\ireru1290.js; node $env:TEMP\ireru1290.js
```
出た字：
```
kakari.js: C:\Users\kokoa\.claude\kakari.js  sha256 before: a2580c9c7364b535b7ecd41a0a6883cc0e850aee95101877e6ffd10c3268af2c
job-sync.js: C:\Users\kokoa\.claude\job-sync.js  sha256 before: 5b80ce46a233ae00020e243cf4346d5f2996a457c939f78b31475c2a2deb14fb
kakari.js sha256 after: 292b2aa0b579549e7a55687a6f11602a33309ac03f687552276e460729f5cf50 (4 anchors, node --check ok)
job-sync.js sha256 after: 62b4217db186213e1be755c6078f9572d826b790a6445c4353c4feb69f131f7e (1 anchor, node --check ok)
kept: C:\Users\kokoa\.claude\kakari.js.w1290-mae
kept: C:\Users\kokoa\.claude\job-sync.js.w1290-mae
PUT: w1290 is in (kakari.js) (job-sync.js)
```
- 前に `--dry` で 4 か所・1 か所とも一度だけ見つかるのを見た。この台にも `job-sync.js` が在るので両方に入った（SKIP にはならない）。
- 控え：台の上の `~/.claude/kakari.js.w1290-mae`・`job-sync.js.w1290-mae`（上書きしない）と、ここの `moto/`（入れる前の字・`nidaime-shigoto.ps1` も見るだけで写した・触っていない）。`ato/` は同じ台本の `--out-dir` で作った後の字（本物と同じ SHA256）。
- 戻す時：`~/.claude/*.w1290-mae` を元の名に写し戻す。

## 試し（写しの列・本物の列と gh と ntfy には触らない）
`node w1290-shirushi/tameshi1290.js w1292-shirushi-ire/ato/kakari.js --home %TEMP%\t1292\… --part A|B|C --js w1292-shirushi-ire/ato/job-sync.js`
- A（後）：`kekka-A.txt` ALL OK 20/20（30 分・1 時間・2 時間と刻を進めてやっている間は印が付いたまま・済み・手放しの後は 30 分・1 時間・2 時間たっても残らない・箱→modosu の後の続きで戻る）。`--pv` はこのクローンの `panel-view.js`（既定の道は一代目の物で、この台では A16 が読めず落ちたため）。
- A（前の字）：`kekka-A-moto.txt` FAIL 15（OK 5）。
- B（12 人同時・一代目 6・二代目 6）：`kekka-B.txt`（1 回目）・`kekka-B2.txt`（2 回目 `--round 2`）とも ALL OK。台と印の食い違い 0・やる台の無い印 0・一つの枠を両方の台 0・二重取り 0・12 人とも終了 0。戻してから印まで 12 回ずつ、平均 1.94 秒・1.18 秒（最長 6.15・5.01 秒）。
- C（無駄・秒）：`kekka-C.txt` ALL OK。job-sync の始まりから 0.39 秒（終わってから 0.10 秒）で写しの列に 1281 の印。この台には `~/.claude/job-sync.log` が無く C が読む所で落ちたので、`--claude` には `~/.claude/*.js` を写した %TEMP% の置き場（空の job-sync.log つき）を渡した。本物の `~/.claude/job-sync.log` は後も無い。

## 本物の列（GitHub の列を読むだけ・印付けは `kakari.js shirushi` を一回）
- 23:46:24 `node kakari.js shirushi` → `{"kakanai":true,"yatteru":["1291","1292"],"tsuketa":[],"hoka":[],"nai":[]}`（この台がやっている 2 枠とも、もう印が在るので書かない）。
- 23:46:36 読んだ列：1291 `{"by":"nidaime","at":1798814583}`・1292 `{"by":"nidaime","at":1798814517}`。パネルの `retsuOf` でも 1291・1292 に nidaime（2）。やっている枠で印の無い物 0。
- 台が仕事を始めてから印が付くまで（回っている紙の印の刻 → 列の toru の刻）：1292 は 23:41:52 → 23:41:57（5 秒）、1291 は 23:42:57 → 23:43:03（6 秒）。この二つは直しを入れる前に回りの toru で付いた印。直しの後の続きで付くまでの秒は写しの C（0.39 秒）と B（平均 1.18〜1.94 秒）・二代目の回りは nobasu の間（300 秒）まで。
- 終わりの見：札を出す前にもう一度読んだ刻と字は、この紙の答え（kekka）に書く。
