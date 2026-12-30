# w1914-byou：秒を書き忘れた命令に、見張りが 30 秒を足して通す（紙 1914・紙 1871 を前へ出す）

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張りには何も当てていない（`~/.claude/hooks-w1166/` は読んだだけ）。当てる一行（貼る一行）も作っていない。ここにあるのは、当てる差分・元の指紋・当て方と戻し方・試しの台本と数だけ。

## 1 書き替えて通す形（updatedInput）を確かめた事

元：公式の頁 `https://code.claude.com/docs/en/hooks`（12-30 に読んだ・節「PreToolUse decision control」「PreToolUse updatedInput in auto mode」「Exit code 2」）と、この機の Claude Code 2.1.356 で写しの家に一回通した結果。

- `updatedInput`：「Replaces the entire input object, so include unchanged fields alongside modified ones. Claude Code evaluates permission rules against the input your hook returns. Combine with "allow" to auto-approve, or "ask" to show the modified input to the user. … With no permissionDecision, auto mode can deny the changed call.」
  → `permissionDecision` を付けずに返せる。許しの決まりは書き替えた後の字に掛かる。allow を返さないので許しの判定は飛ばない。
- 「When multiple PreToolUse hooks return different decisions, precedence is deny > defer > ask > allow.」「A hook that blocks by exiting 2 routes the same way as "deny"」「On PreToolUse, the tool call stays blocked with or without the field.」
  → ほかの見張りが exit 2・deny で止めれば、書き替えがあっても止まる。
- auto mode：「a command hook in settings or a plugin's hooks file can change Bash, PowerShell, Monitor, Edit, Write, and NotebookEdit calls without this denial」（直に Anthropic の API へ繋いだ会話の時）。それ以外の時は auto mode が一度断り、Claude が同じ字を打ち直すと鯖が見て通す（書き替えは捨てられ、見張りはもう一度掛かる）。
- この機の版（2.1.356）での一回：下の 5 の「本物の Claude Code」のとおり、`--permission-mode auto` で書き替えた字がそのまま走り、断りは出なかった。

使った形：`exit 0` で `{"systemMessage": 一行, "hookSpecificOutput": {"hookEventName": "PreToolUse", "updatedInput": {元の欄の全部＋command＋timeout}, "additionalContext": 一行}}`。`permissionDecision` は返さない（allow を返す形は使っていない）。

## 2 足す物（byou-tasu.js）

足すのは「読むだけの遅い命令に秒の前置きが無い」一種だけ。mae-timeout.js（狭い版・今の既定）の当たりが**全部**「（前置き無し）」の時だけ見る。名は `git status`・`git log`・`git ls-tree`・`grep -r`・`ls -t`・`ls -R`。

- 一つの命令なら頭に `timeout 30`。`;`・`&&`・`||`・`|`・改行でつながった物は、遅い所の頭だけに足す（足す所が 2 なら各 15 秒・3 なら各 10 秒＝前面の一手を 30 秒の内に保つ・4 以上は足さない）。
- 道具の時間切れは 60 秒に揃える（書いてない時・短く書いてある時は 60000 にする。60 秒を越える物は今まで通り「前面の長い一手」で弾く）。
- 言い切れない形は今まで通り弾く：ヒアドキュメント（`<<`）・here-string・`$(…)`・`` ` ``・括弧・単独の `&`・`|&`・行の継ぎ・`#` の書き置き・for／while／if などの形・頭に `X=1`・`env`・`time` などが付く形・足しても timeout の和が 60 秒を越える形・「timeout の和」や「timeout N が 55 秒を越える」の当たり。
- 足した後の字を mae-timeout.js にもう一度掛けて当たらない事と、足した字を抜くと一字違わず元に戻る事を、その場で確かめてから返す。どちらかが違えば弾く。
- 書き込みの git・押し・取り込みは mae-timeout の READ_GIT（狭い版）に入っていないので、ここへは来ない（付けない）。ほかの訳で弾く物（錠オ・待つ命令・台帳・local-run・gh workflow run・reset・前面の長い一手・重い物）は一字も変えていない。重い物の決めは元の字と足した後の字の両方に掛ける。
- byou-tasu.js が無い・読めない・落ちた時は、足さずに今まで通り弾く（止める側）。

足した時：窓に一行（`秒を足しました（時間切れの前置き：grep -r の頭に timeout 30 を足して通した・道具の時間切れ 60 秒）。…`）を `systemMessage` と `additionalContext` で出す。`block-wait.log` には `足した（時間切れの前置き：<名>・timeout N）` の行（弾いた行とは別の字）。

## 3 置いた物

| ファイル | 中身 |
|---|---|
| `byou-tasu.js` | 足す決め（block-wait.js の隣に置く・block-wait.js が require で引く） |
| `naoshi.js` | block-wait.js に当てる四か所（moto → ato）。一代目・二代目とも同じ字 |
| `block-wait-ni.diff`／`block-wait-ichi.diff` | 二代目（`~/.claude/hooks-w1166/block-wait.js`）・一代目の形（`w1801-mihari/block-wait.js`）に当てた差分 |
| `kazoe-naoshi.js`／`kazoe.diff` | 数の帳面（`w1896-omosa/kazoe.js`＝`w1912-haru/ato/omosa-kazoe.js` と同じ字）に当てる三か所：`足した（` の行を「秒を足した」の名で、「秒の書き忘れ」（弾いた）と別に数える |
| `ato/ni/block-wait.js`・`ato/ichi/block-wait.js`・`ato/kazoe/kazoe.js` | 当てた後の字 |
| `shimon.json` | 元と後の指紋（sha256）・mae-timeout.js と byou-tasu.js の指紋 |
| `ateru.js` | 当てる・戻す台本（指紋が「前」と違えば当てない） |
| `tsukuru.js` | 差分・後の字・指紋を作り直す台本（本物は読むだけ） |
| `atsume.js`・`kurabe.js`・`wake.js` | 記録の一手で前と後を並べる試し（命令の字は倉に書かない・%TEMP% に置く） |
| `kurabe-kekka.md` | その数 |
| `gokenchi/nagasu-1914.js`・`gokenchi/kekka-*.md` | `w1910-gokenchi` の 41 組を流す写しと、その数（mae＝今の二代目・ato＝二代目に当てた写し・ichi＝一代目の形に当てた写し） |

## 4 指紋と当て方・戻し方

| 物 | 前（sha256 の頭） | 後 |
|---|---|---|
| 二代目 `hooks-w1166/block-wait.js` | `215c4ea5e5e9` | `d0cf1563e5e6` |
| 一代目の形 `w1801-mihari/block-wait.js` | `45ea54bea637` | `398da1e6726d` |
| `kazoe.js`（omosa-kazoe.js） | `4aaf50b74d16` | `2f18de8351f8` |
| `mae-timeout.js`（一代目・二代目とも・変えない） | `014411334d2d` | — |
| `byou-tasu.js`（新しく置く） | — | `ada39793dc6a` |

一代目の元はこの台から読めないので、`w1801-mihari/` の後の形で作った。一代目の本物の指紋が `45ea54bea637` と違えば `ateru.js` は当てない（`指紋が違うので当てない` と出て番号 1）。

- 当てる：`node ateru.js <見張りの置き場> --dai 2`（一代目は `--dai 1`）。前の字は `block-wait.js.backup-w1914-<刻>` に残り、隣へ `byou-tasu.js` を写す。数の帳面は `node ateru.js --kazoe <kazoe.js の道>`。
- 戻す：`node ateru.js <見張りの置き場> --modosu`（一番新しい `backup-w1914-*` を戻す。byou-tasu.js は引く者がいなくなるので動かない・消さない）。`--kazoe <道> --modosu` も同じ。
- 写しで試した：二代目の字に `--dai 1` → 当てない（番号 1）。一代目の形に `--dai 1` → 当てた → 二度目は「もう当たっている」 → `--modosu` で元の指紋 `45ea54bea637` に戻った → もう一度当てた。kazoe も当てた。

## 5 確かめ

### 記録の一手で前と後（`kurabe-kekka.md`）
二代目の会話の記録 2,195 本（7 日）から、止まった一手 978 本（同じ字は一つに）と、通った一手 12,104 本から等しい間で 300 本、合わせて 1,278 本。

- 判定が変わったのは 345 本で、全部「時間切れの前置き」で弾く → 足して通す（2 の一種）。それ以外の変わり方 0。
- 意味が変わった物 0（足した字を抜くと元に戻り、足した所は全部つなぎの直ぐ後の git・grep・ls の頭）。書き替えで足した欄は command・timeout だけ。
- ほかの止めが抜けた物 0：書き替えた 345 本で、kan-no-shiri・butsukari に元の字と書き替えた字を両方渡して、答えが食い違った物 0。block-wait の前の訳が「前面の長い一手」245・「待つための命令」98・「錠オ」2 の物は後も全部弾く。前に通っていた 319 本は後も全部そのまま通る（書き替え 0）。
- 書き替えた字をもう一度渡すと、弾く・また書き替える物 0。見張りが落ちた物 0。
- 止まっていた物のうち通るようになった：記録で「時間切れの前置き」に止まっていた 615 本のうち 345 本（足した所 1：182・2：106・3：57）。今の見張りで前置きに弾く 614 本のうち、残る 269 本は足さずに弾く（訳の内訳は wake.js：前置き無しの当たり 443 本のうち 359 本は足せる・`$(…)` 36・足すと timeout の和が 60 秒を越える 15・for／if などの形 13・ヒアドキュメント 8・足す所が 4 以上 5・括弧 4・道具の時間切れ 60 秒超 2・種が混ざる 1。数の差は block-wait の先の決めが先に弾く物）。

### w1910-gokenchi の 41 組（`gokenchi/kekka-*.md`）
| 写し | 合っている | 止めすぎ | 見逃し |
|---|---|---|---|
| 今の二代目（mae） | 32 | 9 | 0 |
| 二代目に当てた写し（ato） | 32 | 9 | 0 |
| 一代目の形に当てた写し（ichi） | 32 | 9 | 0 |

組ごとの判定は mae と ato で 41 組とも同じ。mae は `w1910-gokenchi/kekka.md` とも一致。変わったのは id 20（`git status`・時間切れの前置きの止まる組）だけで、止める代わりに頭へ `timeout 30` を足して書き替えた（道具 60000・書き替えた字をもう一度渡すと通る・足した字を抜くと元に戻る）。この台本では、前置きの組だけ「止めるか足して書き替えれば合っている」と数えた（ほかの見張りの組は止めなければ見逃しのまま）。

### 本物の Claude Code（写しの家・2.1.356）
写しの家：`%TEMP%/w1914-ie`（`--setting-sources project`＋`--settings` で写しの hook だけを繋ぐ・本物の settings と hook は読ませない）、`--permission-mode auto --model haiku --strict-mcp-config --no-session-persistence`。遅い命令は、書き手のいない FIFO を `grep -r` で読む一手（`date +%s; grep -r zzz <FIFO>; echo rc=$?; date +%s`・道具の timeout は書かない）。

- 30 秒の字で 3 回：hook は 3 回とも `足した（時間切れの前置き：grep -r・timeout 30）` を書いた。ただ、この台では Claude の起動から hook まで 31〜39 秒掛かり、外の `timeout 55` の内に 30 秒の切れまで届かなかった（1 回目は書き替えた一手が 22 秒走ったところで外が切れた）。
- 秒だけ 5 にした試しの写し（`N1 = 5`・`NMIN = 1` は写しの家の中だけ・倉の字は 30）で 1 回：Claude が出した字は元のまま、hook が書き替え、窓に `PreToolUse:Bash says: 秒を足しました（…grep -r の頭に timeout 5 を足して通した・道具の時間切れ 60 秒）…` が出て、返りは `1798630471 / rc=124 / 1798630476`（5 秒で切れた・auto mode の断り無し）。
- 30 秒：同じ入力から byou-tasu.js が作る字（`date +%s; timeout 30 grep -r zzz <FIFO>; echo rc=$?; date +%s`・道具 60000）をそのまま走らせて、`1798630502 / rc=124 / 1798630532`（30 秒で切れた）。

### 数の帳面
偽の記録（`弾いた` 前置き 1・`足した` 2・錠オ 1）で：前の kazoe は「秒の書き忘れ 1」だけ（足した行は数えない）、後の kazoe は「秒を足した 2」「秒の書き忘れ 1」を別の行で出した。

## 6 一代目へ当てる手順（紙 1921）

この倉の `w1914-byou/` を一代目の台に取り出してから、その台で打つ。`<置き場>` は一代目の settings.json の PreToolUse（Bash）が `node … block-wait.js` で指している置き場（読むだけで探す・settings は替えない）。

1. 前の指紋を見る：`node -e "const c=require('crypto'),f=require('fs');for(const n of ['block-wait.js','mae-timeout.js'])console.log(n,c.createHash('sha256').update(f.readFileSync(process.argv[1]+'/'+n)).digest('hex').slice(0,12))" <置き場>`
   - 当ててよいのは `block-wait.js` が `45ea54bea637`（一代目の形）か `215c4ea5e5e9`（二代目と同じ字）で、`mae-timeout.js` が `014411334d2d` の時だけ。
   - **どれか一つでも違えば当てない**（ateru.js も `指紋が違うので当てない` と出して番号 1 で止まり、何も書かない）。改行が CRLF の字も違う指紋になるので当てない。違った指紋を書いて紙を返す。
2. 試しに書くだけ：`node w1914-byou/ateru.js <置き場> --dai 1 --dry`（`<置き場>/block-wait.js.w1914-ato` だけが出来る・元は替えない）。二代目と同じ字だった時は `--dai 2`。
3. 当てる：`node w1914-byou/ateru.js <置き場> --dai 1`（二代目と同じ字なら `--dai 2`）。`block-wait.js.backup-w1914-<刻>` に前の字が残り、隣へ `byou-tasu.js` が LF で写る。
4. 後の指紋を見る（1 の命令に `byou-tasu.js` を足す）：`block-wait.js` が `398da1e6726d`（`--dai 2` なら `d0cf1563e5e6`）・`byou-tasu.js` が `ada39793dc6a`・`mae-timeout.js` が `014411334d2d` のまま。違えば 5 で戻す。
5. 戻す：`node w1914-byou/ateru.js <置き場> --modosu`（一番新しい `backup-w1914-*` を戻す）。戻した後に 1 の命令で `45ea54bea637`（または `215c4ea5e5e9`）に戻ったのを見る。`byou-tasu.js` は引く者がいなくなるので残してよい（消さない）。
6. 数の帳面も替える時だけ：`node w1914-byou/ateru.js --kazoe <kazoe.js の道>`（前 `4aaf50b74d16` → 後 `2f18de8351f8`・戻しは同じ命令に `--modosu`）。
