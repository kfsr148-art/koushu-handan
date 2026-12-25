# 枠 993 の 2 本目：済んだ枠の名札が「今の仕事」に残る

書いた人：hataraki-1（opus）・2026-12-23。一回目は裏取りで不合格になったので、直し直した（下の「一回目の誤り」）。

## 元（名札がどこから来ていたか）

パネルの上の見出し（今の仕事の名）は、次の順に流れて出ていた。

1. 写し `~/.claude/job-steps.txt` の「仕事:」
2. state.json の `steps.job`（`~/.claude/inbox-watch.ps1` の 1081 行あたりで書く）
3. `koushu-handan/endat.js` の `curJob` が `omote.cur.job` に載せる（直す前の 348 行）
4. state.json の `panelView.omote`
5. `koushu-handan/panel-core.js:483` の `jobTitle` で名札になる

`jobTitle` の条件は `c.job && (left>0 || left===undefined || stat==='作業中')`。card-out は写しの「仕事:」を残す。そのため段が全部 [x]（left=0）になっても、窓がほかの事（受信箱・雲の結果・手伝いの結果拾い）で作業中である限り、次の frame-in まで済んだ枠 986 の名が出続けた（09:46 の札から 10:2x まで）。

`panel-core.js:484` の `subj` の道は、eta（panelView）が無い時の予備にすぎない。

## 直した所

写しを取ってから直した。

- `~/.claude/inbox-watch.ps1.bak-20261223-w993b`（直す前の元の形）
- `koushu-handan/endat.js.bak-20261223-w993c`（棚 #101 の直しが入った後の形）

1. `~/.claude/inbox-watch.ps1`
   - 480〜508 行：関数 `Get-DoneJobSubj` を足した。済んだ枠と見るのは、次の三つが全部揃った時だけ。
     - 写しの段が一つ以上あって、全部 [x]
     - 控えに「完了:」がある
     - `job-sync.log` の最後の枠の出来事（frame-in・resume・park・card-out）が card-out
   - 済んだ枠の時に返す字は、ほかに取りかかり中で段の残る枠（`job-sync.js count --all` の frames）があればその名、無ければ「待機中」。
   - 524 行：控えを読む所で「完了:」も拾うようにした。
   - 710〜733 行：済んだ枠の間は `$jobDone` に名札の字を入れ、件名 `$subj` も同じ字にする。job-sync.log は末尾 64KB だけ読む。count --all は済んだ枠の間だけ、60秒に一度呼ぶ。窓が落ちている時は替えない。
   - 1108 行：state.json に `"jobDone"` の欄を足した（空なら済んだ枠ではない）。panel-view-in.json も同じ中身なので、endat.js に届く。
   - 見込み・開始の時計・見張りの読む物は替えていない。
2. `koushu-handan/endat.js` 348〜349 行：`cur.job` だけを替える。`left===0` で `d.jobDone` がある時は、その字を出す（「待機中」の時は空にする。空なら jobTitle が「待機中」を出す）。束や見込みの元になる `J.job` は替えていない。棚 #101 の所（DEP_RE・depWait・349〜352 行あたりの wait.dep）は崩していない。

panel.html・panel-core.js・job-sync.js は触っていない。パネルの版は上げていない。

## 戻した所（一回目に見張りを弱めた所）

- `~/.claude/kumo-wait.ps1`：Get-WarnLine の `if ($script:JobDone) { }` を外し、写しと同じ形に戻した（`cmp` で一致を確かめた）。
- `~/.claude/tsumari-ban.js`：③ の `openStep` の条件を外し、写しと同じ形に戻した（`cmp` で一致）。
- `inbox-watch.ps1`：見込みを空にする所と `$script:JobDone` も外した。

止まっとるかも（kumo-wait）と詰まり番 ③ は、今まで通り鳴る。

## 選んだ形と訳

- 選んだ形：済んだ枠の間の名札は、取りかかり中の枠があればその名にし、無ければ「待機中」にする。
- 訳：「待機中」は、今の仕事が無い時にパネルが出す字（panel-core.js の `IDLE_TITLE`）そのものなので、新しい字を足さずに済む。
- 直す所を endat.js の `cur.job` にした訳：jobTitle（panel-core.js）を変えるとパネルの版を五箇所上げることになる。steps.job を替えると、段の箱・⑦・札の頭など読み手が多い。
- 字の候補（今は使っていない）：「手すき（前の枠 N は札済み）」「待ち（次の枠を待っている・前の仕事の札は済み）」。後の方は digest-make.js:238 で既に使っている字。

## 隙（裏取りの指摘 3）

frame-in --merge を --steps 無しで card-out 済みの仕事に足した時（job-sync.js:804-810）と、同じ枠を受け直した時（:811-820）は、「完了:」も全部 [x] も残る。どちらも job-sync.log に `frame-in` の行が残る（job-sync.js:1270 が出来事ごとに一行書く）。そこで、最後の枠の出来事が card-out でない時は済んだ枠と見ないことにして塞いだ。job-sync.js は触っていない（1255-1266 の錠も 300-303 もそのまま）。

## 試し（作り値・本物の ntfy・push・commit・gh の書き込みはしていない）

- 構文：`node --check endat.js` は通った。inbox-watch.ps1 は ParseFile で誤り 0、BOM（EF BB BF）付き。
- 名札を jobTitle まで通した試し（`scratchpad/w993c-nafuda-test.js`：endat.js の compute → panel-core.js の jobTitle。控えは全部 ENDAT_* の皿）は 6 件中 6 件合格。
  - jobDone が無い時（直す前の形）：済んだ枠で作業中なら「枠 986…」が出る。不具合を再現できた。
  - 済んだ枠でほかに走る枠が無い → 「待機中」
  - 取りかかり中の枠がある → 「枠 995…」
  - 手待ち → 「待機中」
  - 段が残る枠 → その枠の名
  - 段が残るのに jobDone が載っている → 今の枠の名（left>0 の時は替えない）
- `Get-DoneJobSubj`（`scratchpad/w993b-test.ps1`）は 11 件中 11 件合格。隙の二つ（card-out の後の frame-in --merge・最後が card-out でない）と、記録が読めない時は、どれも済んだ枠と見ない。
- 末尾 64KB の読み取りを本物の job-sync.log で試した：最後の枠の出来事は `2026-12-23 10:48:53 frame-in` と読めた。
- 試しの台本の置き場：`C:\Users\user\AppData\Local\Temp\claude\s\470999893568\scratchpad\`

## 一回目の誤り（直した）

- 一回目は `subj`（panel-core.js:484 の予備の道）だけを替えた。名札の本道（:483・endat.js の cur.job）には届いていなかった。試しも jobTitle を通していなかった。
- 一回目の kumo-wait.ps1 は、済んだ枠の間、「札が立たないまま裏で動いている仕事」の見分けまで飛ばしていた。一回目の札と注にあった「今まで通り」は、事実と違った。
- 一回目の tsumari-ban.js ③ は、card-out の前で段が全部 [x] の時と、段の無い枠でも止まっていた。
- 三つとも戻した。

## 残り

1. inbox-watch.ps1 の直しは、受け口を起こし直すまで効かない（作法55・窓の仕事）。endat.js は panel-view.js が毎回 require するので、受け口を起こし直した後の巡回から効く。
2. 止まっとるかも（kumo-wait）と詰まり番 ③ は、今まで通り鳴る（見張りは弱めない）。済んだ枠の後に窓が作業中のまま見込みを過ぎると、止まっとるかもの字には、今も work-started.txt の件名（済んだ枠の名）が出る。③ の字にも「段 N『札』」が出る。この二つの字の直しは、この直しに入れていない。推し：止まっとるかもの名前は state.json の jobDone があればそれを使い、③ は段が全部済んだ時に「段が全部済んだ後 N分」と書く。窓が別の段で決める。
3. 実機：次に card-out した後、次の frame-in までの間、パネルの上の見出しが済んだ枠の名でなく「待機中」（働き手の取りかかり中の枠があればその名）になっていれば合格。
4. panel-check --static は窓が後で切り離して回す。git の書き込みはしていない（取り込みは窓）。

## 3 回目の直し

- 直した所：`C:/Users/user/.claude/inbox-watch.ps1:729` の `if ($jobDone) { $subj = $jobDone }` の一行を外した（3452 行 → 3451 行）。state.json に jobDone を書く行（直す前の :1108・今は :1107）は残した。pipe-check.ps1 は触っていない（見張りは変えない）。
- 訳：済んだ枠の間、この行が state.json の subj を jobDone（済んだ枠のほかの取りかかり中の枠か「待機中」）に替えていた。そのため subj が控えの「件名:」と食い違い、pipe-check.ps1:300-343 の subj-gap が嘘で鳴っていた。名札は endat.js:353-354 で cur.job（state.json の jobDone）だけから替わるので、subj を替える要は無い。
- 写し：`C:/Users/user/.claude/inbox-watch.ps1.bak-20261223-w993c`
- 確かめ：
  - `diff` で、写しとの違いはこの一行の削除だけ。
  - `[System.Management.Automation.Language.Parser]::ParseFile` で誤り 0。
  - 頭の 3 バイトは `ef bb bf`（BOM が残った）。改行は前と同じ LF だけ（CR は 0 個）。
- 残り：
  1. 受け口を起こし直すまで効かない（作法55・窓の仕事）。
  2. :710 の注に「件名 subj」も替えると書いてあるのが、今の動きと合わない。頼まれた範囲の外なので、直していない。
