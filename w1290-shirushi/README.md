# w1290-shirushi：台がやっている仕事には、共通の列に例外なく「取った」の印を付ける（紙 w1290-shirushi・枠 1290）

本人の言葉（1-1 22:16・声）：「うん。共通の列のところに1っていう数字が出てないんだけど。」「いや、わかりにくいからさ、そういうのも例外なくつけちゃってよ。」「ニンニクで。」
決め：「余計なもん足すなよ」

## 元（なぜ 1281 に印が無かったか）
- 本物の列（枝 nidaime の `narabi/narabi.json` の `kiroku`・1281 の分）：`toru` 19:52:31（ichidai）→ `hako` 21:30:58（ichidai・止まりの一覧で箱へ）→ `modosu` 21:35:03（ichidai）→ 次の `toru` は 22:24:15（ichidai）。その間の 49 分は `taken` が空。
- 一代目の `~/.claude/job-sync.log` 7623 行：21:35:38 `resume`（枠 1281 の続き・段 1/4）。その後 21:37〜22:10 に hataraki が 1281 を回している（7625〜7637 行）。一代目は 1281 をやっていたのに、列には印が無かった。
- `~/.claude/kakari.log` は 1-1 22:46 まで無かった（この台では印を外した記録が一つも無い）。
- 訳は三つが重なっている：
  1. `~/.claude/job-sync.js` の resume（1117〜1151 行・resume --swap・park も同じ枝）と frame-in は `kakari.js` を一度も呼ばない。`job-sync.js` の中に `kakari` の字が無い。一代目が列に印を付けるのは、窓が手で打つ `kakari.js toru`・`toru-na` だけ（起こしの一言 `~/.claude/idle-wake.js` 284・581 行）。控え（`job-stack.json`）から続きを始めても、誰も印を付けない。
  2. `~/.claude/kakari.js` の `modosu`（379 行 `h.taken = null`）は、箱から戻す時に印を空にする。箱へ落とす `hakoIreru`（332 行 `x.taken = null`）と、止まりの一覧で落とす `tomariOtosu`（358〜366 行・持っている台が自分で手放す）も同じ。仕事はそのまま続いている。
  3. `kakari.js` の `nobasu`（769〜779 行）は生きている刻と札を伸ばすだけで、今やっている仕事の印を見ない。一代目は `turn-mark.js` 87 行が 5 分おきに、二代目は `nidaime-shigoto.ps1` の回りが 300 秒おきに（w1270-hako/ato の 1702・1718〜1721 行）呼んでいるのに、消えた印は戻らない。

## 変えた事（`ireru1290.js` が入れる・目印はどれも一度だけ見つかる事）
- `kakari.js`（両方の台・4 か所）
  - `jibunNoShigoto`：この台が今やっている仕事を、置き場の字から読む（読むだけ）。
    - 一代目：`job-steps.txt` の「仕事: 枠 N」（[x] でない段が残っている間だけ）と、「働き: …｜走｜…」の行の「枠 N」（始めてから 3 時間以内）。
    - 二代目：`nidaime-run\<紙>.txt`（回っている紙の印）で、pid が生きている紙の枠と紙。
  - `shirushiTsukeru`：その枠が列（items）に在り、済んでいない・段 3（両方の台の段）でない・もう一台の印でない時だけ、`taken {by: この台}` を付け、`kiroku` に `{ji:'toru', tsuzuki:1}` を一行。二代目の紙は `hashiru` に足す。もう一台の印は決して上書きしない（二重取りしない・書く時は今まで通り sha の前提）。
  - `nobasu`：今までの事に加えて、上の印付けを同じ一回の書き込みでする（付ける物が無ければ前と同じ）。
  - 口 `node kakari.js shirushi [<枠>|<紙>…]`：上の印付けだけ（付ける物が無ければ何も書かない）。引数が無ければ `jibunNoShigoto` で読む。
- `job-sync.js`（一代目・1 か所）：印を閉じない出来事（resume・resume --swap・park・frame-in・hataraki・step-done・next ほか。card-out は除く）の後、`kakari.js shirushi` を切り離して起こす（待たない）。写しの根（`JS_ROOT`）で `KAKARI_STORE` が無い時は起こさない（試しが本物の列に届かない）。`JS_NO_SHIRUSHI=1` で止まる。
- 入れていない物：`nidaime-shigoto.ps1`（直しは要らない：回りが 300 秒おきに `nobasu` を呼び、`kakari.js` が同じ置き場の `nidaime-run\` を読む）・`turn-mark.js`（鉤・触らない：前から 5 分おきに `nobasu` を呼んでいる）・パネル（材料は `taken.by` のまま・直しは要らない）。
- 箱（`hako`）に在る間は列に無いので印は付けない（箱の決まりは枠 1270・1271 のまま）。`modosu` で列に戻ったら、やっている台の次の出来事か `nobasu` で付く。

## 入れる（どちらの台もこの一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1290-shirushi/ireru1290.js | Out-File -Encoding ascii $env:TEMP\ireru1290.js; node $env:TEMP\ireru1290.js
```
- 見るだけなら末尾に ` --dry`。出る字：`PUT:`＝入った／`ALREADY:`＝もう入っている／`STOP:`＝何も変えていない。`job-sync.js` が無い台では `SKIP job-sync` で `kakari.js` だけ。
- 一代目の今の `kakari.js`（前の SHA256 `c7a101b8…`）と `job-sync.js`（`a0bd5ba9…`）で `--out-dir` を通した（後 `2e397e6b…`・`b7cd991f…`・node --check 通る）。二代目の字は手元に無いので、w1272 の後の `kakari.js`（`ba0e69a3…`）で `--dry` を通した（4 か所とも一度だけ見つかる）。
- 控えは `*.w1290-mae`（上書きしない）。戻す時は元の名に写し戻す。
- ireru1290.js は `build1290.js` が `src/` の字から作る（ASCII だけ）。

## 試し（写しの列・本物の列と gh と ntfy には触らない）
`node tameshi1290.js <kakari.js> --home <写しの家> --part A|B|C`（置き場は kakari.js の dirStore・刻は KAKARI_NOW・kakari.log の置き場は KAKARI_SAIYUSEN_DIR で写しの家）。結果は `kekka-tameshi1290.txt`（後の字）と `kekka-tameshi1290-moto.txt`（前の字）。
- A（後・1281 の形）：取る→止まりの一覧で箱→modosu で印が空→続きを始める（job-sync が起こす shirushi）で一代目の印が戻る。二代目は回っている紙の印（生きた pid）で、箱→modosu の後の次の nobasu で戻る。30 分・1 時間・2 時間と刻を進め、やっている間は印が付いたまま。済み（sumi）・手放し（kaesu・台帳を動かした再起動の手放し）の後は 30 分・1 時間・2 時間たっても印は戻らない。段 3 ともう一台の印には付けない。二時間黙った台の印がもう一台に外された後も、続きを始めれば戻る。パネルの `retsuOf` で 1281 は出ず、やっている枠に台が出る。後の字 20/20 OK、前の字 15 FAIL。
- B（同・12 人同時・一代目 6・二代目 6・二回）：一人 5 手（取る・箱に落とす〔列で印の付いている枠〕・箱から戻す・続きを始める・済みにするか手放す）。終わりに全員が次の出来事を一回ずつして、台と印を突き合わせる。全部の書き込みを控え（journal）から順に辿り、一つの書き込みで印が一台からもう一台へ替わった数（二重取り）を数える。
  - 後の字：二回とも、台と印の食い違い 0・やる台の無い印 0・一つの枠を両方の台がやっている 0・一つの書き込みで印が替わった（二重取り）0・12 人とも終了 0。箱に落とした 12・12、戻した 11・10、続きで印が戻った 9・9（kiroku の toru+tsuzuki）。戻してから印が付くまで 8 回ずつ、平均 2.18 秒・1.66 秒（最長 13.79・6.95 秒：12 人が同じ列を取り合う写しの待ちを含む）。もう一台に先に取られて手を引いた 1・0。
  - 前の字（一回）：食い違い 9（やっているのに印が無い）・一つの枠を両方の台がやっている 1。
- C（無駄・秒）：写しの根で `job-sync.js resume` を回し、写しの列に 1281 の印が付くまでの秒。後の字 0.51 秒（job-sync の始まりから・終わってから 0.12 秒）。前の字は 15 秒待っても付かない。本物の列（GitHub）では kakari.js の読み書き一回分の往復が足される（ここでは測っていない）。二代目は回りの `nobasu` の間（300 秒）まで。
- 検：共通の列を見ている試し（紙 w1272 の `tameshi1272.js`・紙 w1288 の `tameshi1288.js`）を後の `kakari.js` で回した（`kekka-kensa1290.txt`）：1272 は ALL OK（26）、1288 は ALL OK（14）。panel-check.js の w1272 の二本（紙 w1289 が台の番号を足した物）は材料の `taken.by` だけを見ていて、この直しで形は変わらない（読んだだけ・panel-check は雲）。
