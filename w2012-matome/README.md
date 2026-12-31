# w2012-matome：掘り出しの五つを、二代目に一回貼るだけで入る形にまとめる（紙 2012・版は上げない）

画面と本体は変えないので版は上げません。本物の `~/.claude`・settings.json・hook の並び・見張り・予定表には触っていません。入れるのは本人が貼る一行（`haru-ichigyou.txt`）だけです。
五つとも**知らせと記録だけ**です。待ち・仕事を止める・消す・許す物は足していません。2007 の書き足しは一つの止まりに一回までのままです。新しい常駐は足していません。

| ファイル | 何か |
|---|---|
| `ireru31.ps1` | 入れる台本（ASCII だけ）。九つのファイルを GitHub から取り SHA256 を比べ、`ireru.js` で三つの台本に行を足す。`-Modosu` で戻す。結果を koushu-state の枝 nidaime の `kekka/` に上げる |
| `ireru.js` | 三つの台本の今の字を、読んだ時の字（SHA256）と比べて足す／戻す。前の字は `~/.claude/itsutsu/mae/` に控える |
| `itsutsu.js` | 五つをつなぐ本体（`maeTe`＝PreToolUse・`tomari`＝Stop・`iki`＝10 分ごと・`kazoe`＝知らせと空振りの数・`put`） |
| `sha-ume.js` | `ireru31.ps1` の SHA256 の表を倉の今の字（LF）で埋める／`--check` |
| `ie.js` | 二代目の家の写しを `%TEMP%\w2012-*` に作る（試しの台） |
| `tameshi.js` | 写しの家で 入る・二度・戻る・途中で止まる・字が違う・SHA256 違い・五つが動く（42 件） |
| `onaji.js` | 12 人同時（junbi → hashiru → miru の三手） |
| `hayasa.js` | 一手番で増える秒を、入れる前と後で並べる |
| `nagasu.sh` | 上の試しを打った順に回す |
| `haru-ichigyou.txt` | 本人が二代目の PowerShell の窓に貼る一行 |
| `github-tameshi.js` | 貼る一行をそのまま写しの家で打つ（GitHub から取る・入る・二度・戻す・SHA256 違い） |

## 1 どこから呼ぶか（今の二代目の settings.json と台本を読んで決めた）

読んだ物：`~/.claude/settings.json` の hooks（PreToolUse 3・Stop 2・PostToolUse 1）、`hooks-w1166/tome-kiroku.js`（PreToolUse の matome）、`hooks-w1811/tome-issho.js`（Stop）、`hooks-w1166/sumi-gate.js`（Stop・最後の行が `MARK: TOCHUU` なら止めない）、`nidaime-iki.ps1`（`nidaime-shigoto.ps1` が頭で 10 分ごと・naka で 5 分ごとに呼ぶ）、`nidaime-shigoto.ps1`（読むだけ）。

| 五つ | 呼ぶ所（足す行） | 形 | 読んだ時の SHA256（頭 12 字） |
|---|---|---|---|
| w2010-kimari | `hooks-w1166/tome-kiroku.js` の終わりの一行を三行に（matome で butsukari が通した時だけ `itsutsu.js maeTe`） | 決まりの変わり目の知らせを `additionalContext` に足す。butsukari が何か決めを出した時は口を出さない。`permissionDecision` は出さない。見るファイル＝`~/.claude` の settings.json・CLAUDE.md・hooks-w1166／w1811 の .js・koushu-handan の CLAUDE.md・skills・agents | `6b275d9b6d2f` |
| w2007-akashi | `hooks-w1811/tome-issho.js` の issho の後に一行（issho が止めなかった時だけ `itsutsu.js tomari`） | 答えの最後の行が `MARK: TOCHUU` の時だけ五つの欄を見る。欠けていれば一回だけ `decision: block` で書き足しを頼む（窓の id ごとに `akashi/<id>.kai` を wx で一つ）。二回目は通す | `75fec3942c1d` |
| w2005-wa（輪と空回り）・w2006-saikaku・w2011-nokori | `nidaime-iki.ps1`：head と naka で `node itsutsu.js iki` を隠して起こし**待たない**（一行）。iki.json に `itsutsu` を載せる（一行） | 一回の見で、輪（koushu-state の origin/nidaime）・空回り（`~/.claude/projects` の近い 15 分の記録の尻 1 MB）・流し直し（koushu-handan の origin/main が進んだ時だけ・近い 1 日の kekka）・作業場の残り（増えた時だけ）を見る。自分の錠と 8.5 分の床を持つ | `0a3ff4ce5605` |

- 新しい常駐は無い：PreToolUse・Stop は今在る hook の中で require するだけ（node を増やさない）。iki は今在る 10 分ごとの道から一回起きて終わる子（omosa-kazoe.js と同じ形）。
- 知らせの置き場：`~/.claude/itsutsu/kiroku.tsv`（一行＝刻・種・事・鍵・字）と `itsutsu-iki.json`（数と終わりの五つ）。iki.json の `itsutsu` に載るので、今の Push-Iki で枝 nidaime の `iki/iki.json` に出る。家の道は `~` に替える。
- 2005 の `--deru`（nidaime-kami-matsu.json へ足す）は使わない：同じファイルを kami-matsu.js（nidaime-shigoto.ps1 から）が錠無しで書き直すので、書き合いで失われうる。輪は `itsutsu-iki.json` に出す。

### 入れなかった物（名と訳）

| 物 | 訳 |
|---|---|
| 2005 ウ：`kakari.js fuda-matsu` が待つ間に `narabi/machi/<名>.json` を書く | kakari.js は二台が同じ字で使う列と札の台本（push-mine.ps1 も呼ぶ）。片方だけ変えると二台がずれ、知らせだけでなく札の働きを変える。札の待ちの線は書く所が無いまま（輪は 続・触 の線だけで見る） |
| 2006：返りが来た時（`Test-Kensan` の後）に流す | `nidaime-shigoto.ps1` の中（枠 1250 が直している最中）。代わりに iki が origin/main の進みを見て、進んだ時だけ一回流す（2006 の「まとめて一回」と同じ） |
| 2011：紙が手を離す時（返りの後）に数える | `nidaime-shigoto.ps1` の終わりの所。代わりに 10 分ごとの iki で数え、増えた時だけ一行 |
| 2010：決まりを変えた側が控えに書く（`kimari.js kaku`） | 決まりを変える道（push-mine.ps1・枠の取り込み）は一つでなく、二台の台本も変わる。控え無しの変わりの見（ファイルの刻と大きさ）で受ける |
| 2007：out.txt の返りを nidaime-shigoto.ps1 が受けた所で見る | 同じく 1250 の中。Stop の hook（claude -p の終わりでも走る）で見る |

## 2 入れ方・戻し方（する事 4・6）

- `ireru31.ps1`：九つ（`itsutsu.js`・`ireru.js`・`machi-wa.js`・`saikaku.js`・`kime.json`・`kensan.js`・`akashi.js`・`kimari.js`・`nokori.js`）を `-Commit` の GitHub から `~/.claude/itsutsu/ireru-tmp` に取り、表の SHA256 と一つずつ比べる（違えば何も変えずに止まる・終わりの番号 5）。`node --check` を通し、`ireru.js miru` で三つの台本が読んだ時の字か入れた後の字かを見る（どちらでもなければ何も変えずに止まる・4）。そこで初めて `~/.claude/itsutsu/` に写して `ireru.js ireru`。
- `ireru.js`：三つとも「読んだ字（MAE）」か「入れた後の字（ATO＝MAE に決まった行を足した字）」の時だけ動く。前の字は `itsutsu/mae/<名>.<MAE の頭 12 字>` に wx で控える。一つずつ写しに書いてから名を替える。途中で止まっても一つずつ MAE か ATO なので、打ち直せば続きから。`-Modosu` は ATO の物だけを控えから戻す（入れた後にほかの手で変わった物があれば、何も戻さずに止まる）。itsutsu/ の台本と記録は残す（呼ぶ所が無いので動かない）。
- 結果：`~/.claude/itsutsu/ireru-kekka-<刻>.md` に書き、`kekka/itsutsu-2012-ireta-<刻>.md` として枝 nidaime に上げる（`itsutsu.js put`＝gh api の PUT・今の Put-Text と同じ形）。名を数字で始めないのは、kami-matsu.js・nokori.js が `kekka/<番号>-*.md` を紙の返りと読むため。
- 30 分目：入れてから 30 分を過ぎた最初の iki（30〜40 分目）で、五つそれぞれの知らせの数と空振りの数を数え、`kekka/itsutsu-2012-30fun-<刻>.md` に一度だけ上げる。空振りの見方：輪＝今の見でその輪が無い（解けたか空振り）／空回り＝記録を読み直すと同じ空回りが無い／崩れ＝今の main で覚え無しに流し直すと崩れでない／残り＝今数え直すと増えた分が無い／止まりの欄＝書き足しを頼んだ後も同じ欄が欠けたまま／決まりの変わり目＝同じ窓へ同じ行を二度渡した。

### 貼る一行（`haru-ichigyou.txt`・二代目の PowerShell の窓に一回・18:30〜19:30 ごろの見込み）

```
$c='acf7c9e2d21ef63724f27346dbe0c80ba1808b1f';$h='1c3bd534ed8cde3c259052a2e64ca4a5a9b5b6be0b5419377468fe49c16eb741';$f=Join-Path $env:TEMP ('ireru31-'+$c+'.ps1');[Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12;Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/'+$c+'/w2012-matome/ireru31.ps1') -OutFile $f -UseBasicParsing;if((Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -eq $h){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA256 ga chigau: nanimo kaete imasen'}
```

- `$c` は main に入った commit（押した後の番号）。`$h` はその commit の `w2012-matome/ireru31.ps1` の SHA256（`git show` の字と GitHub が出す字の両方で同じ `1c3bd534ed8c…` を見た）。違えば何も走らせない。ireru31.ps1 の中で、九つのファイルの SHA256 も一つずつ比べる。
- 戻す時：`powershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\ireru31-acf7c9e2d21ef63724f27346dbe0c80ba1808b1f.ps1" -Modosu`（貼った後なら同じ台本が在る）。
- **GitHub から取って写しの家で終わりまで**（`node w2012-matome/github-tameshi.js` → `nido <写し>` → `modosu <写し>`・一行の字は変えず、環境の `ITSUTSU_UTSUSHI` と `ITSUTSU_FAKE_PUT` だけで写しへ向けた）：合格 6／6。九つとも SHA256 が合う・終わりの番号 0・三つとも ato・結果を kekka/ に一枚（偽の送り手）／二度目は「もう入っている」で二枚目／`-Modosu` で三つとも前の字／`$h` を替えた一行は「SHA256 ga chigau」で何も走らない。上げた md に家の道は出ない（`~` に替える）。
- 本物の三つの台本は、押した後（17:35）も読んだ時の字（`0a3ff4ce5605`・`6b275d9b6d2f`・`75fec3942c1d`）のまま。本物の `~/.claude/itsutsu/` はまだ無い（入れるのは本人の一行だけ）。

## 3 写しの家の試し（する事 5・`node w2012-matome/tameshi.js <組>`）

写しは `%TEMP%\w2012-*`：`~/.claude` の settings.json・nidaime-iki.ps1・hooks-w1166 の .js・hooks-w1811（中の置き場ごと）を写し、子の USERPROFILE・HOME を写しに替える（hook の `os.homedir()` が写しを指す）。koushu-state（置き場の形・輪 3001⇄3002・済んだ紙 2 枚）・koushu-handan（小さな git・12-03 に hello が消える）・wt\1（返りの無い紙の書きかけ）・空回りの記録（同じ手 4 回）は作り値。上げる先は偽の送り手（`ITSUTSU_FAKE_PUT`）。

| 組 | 合格 | 見た物 |
|---|---|---|
| ireru | 9／9 | 入る（0・三つとも変わる・ato×3・九つ在る・前の字 3 つ控え・`node --check`・nidaime-iki.ps1 の構文の誤り 0・ASCII のまま・結果の md）／二度（0・「もう入っている」・字も入れた刻も変わらない） |
| modoru | 4／4 | 戻る（三つとも前の字）・戻る二度（「もう前の字」）・戻した刻・戻した後にまた入る |
| tochuu | 5／5 | 一つ書いた所で止める（9・ato,mae,mae）→ 打ち直して残り二つ／戻す途中で止める（mae,mae,ato）→ 打ち直して三つとも前の字 |
| chigau | 3／3 | tome-issho.js に一行足した家：4・三つとも変えない・九つも置かない／入れた後に nidaime-iki.ps1 が変わった家で `-Modosu`：4・何も戻さない |
| sha | 1／1 | akashi.js の字を変えた写し：5・何も変えない |
| ugoku | 15／15 | 2010（初めての窓には渡さない・まだ見ていない行を一度・添え書き・決めを出さない・二度渡さない・控え無しの settings.json）／2007（欠けに一回だけ書き足し・二回目は通す・揃いは止めない・OWARI は見ない）／2005 輪・空回り／2006 崩れ 1／2011 残り（はじめは知らせない・増えたら一度）／二度鳴らさない／8.5 分の床／itsutsu-iki.json |
| ugoku2 | 5／5 | 写しの nidaime-iki.ps1 が iki.json に itsutsu を載せ、itsutsu.js iki を隠して起こす（待たない）／数える（輪の空振り 0・書き足しても欠けたまま 1・二度渡し 0）／30 分目に一枚だけ上げる |

## 同（12 人同時・二回・五つを全部入れた写し）

`node onaji.js junbi <回>` → `hashiru <写し> 12` → `miru <写し>`。一人＝一つの窓（node の子）：PreToolUse を 7 回（間に控えへ 3 行書く）・Stop を二回（三人に一人は欄が揃った止まり）。同じ時に親が `itsutsu.js iki --force` を二回と `kazoe` を一回、同じ写しへ打つ。答えは作った時に分かっている（ほかの 11 人の 33 行が一度ずつ届く・欠けた 8 人にだけ一回書き足し・輪 1・空回り 1・崩れ 1・残り 0）。

| 回 | 人 | 控えの行 | 渡した行 | 書き足しを頼んだ | 書き込みの失われ | 間違った知らせ | 見逃し | 壊れた覚え | 見の知らせ | 見の落ち | 入れる・同時 | 答え |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 12 | 36 | 396 | 8 | 0 | 0 | 0 | 0 | 輪 1・空回り 1・崩れ 1・残り 0 | 0 | 16.4 秒・20.9 秒（iki 8.7／7.7 秒） | 合う |
| 2 | 12 | 36 | 396 | 8 | 0 | 0 | 0 | 0 | 輪 1・空回り 1・崩れ 1・残り 0 | 0 | 16.2 秒・21.1 秒（iki 7.7／9.3 秒） | 合う |

- 書き込みの失われ＝控えの番号の抜け・重なり・書いたのに無い行・記録（kiroku.tsv）の切れた行・書き足しの数と記録の数の違い。壊れた覚え＝itsutsu/ の中の JSON が一つでも読めない・書きかけ（.tmp）や錠が残る。
- 上は今の字（空回りの見を尻だけにした後）で取り直した二回。その前の字でも二回とも同じ数で合った。初めの形（一人 12 手・見を三回・一手で全部）は 60 秒の道具の時間で切れ、子が 3 人返らなかった（数えていない）。手を 7 に減らし三手に割ってから二回とも通した。

## 無駄

**一手番で増える秒**（`node hayasa.js 8`・写しで一人・混み合い無し。中の数・ms）

| 一手番 | 入れる前（一回目／二回目） | 入れた後（一回目／二回目） | 増えた（一回目／二回目） |
|---|---|---|---|
| PreToolUse（Write・Edit・Bash・PowerShell の一手ごと） | 261／315 | 268／264 | +7／−51 |
| Stop（手番の終わり・TOCHUU の時） | 154／193 | 171／169 | +18／−25 |
| nidaime-iki.ps1（10 分ごと・itsutsu.js は待たない） | 1938／1096 | 2709／1413 | +771／+317（3 回ずつ。Start-Process 一つ分） |
| itsutsu.js iki 一回（作り値・隠した子の側） | — | 2774／1948 | — |

- 二回目は今の字。PreToolUse と Stop は、入れた分（require 一つと小さなファイルの読み）より台の揺れの方が大きく、前後が入れ替わる。nidaime-iki.ps1 は 0.3〜0.8 秒増える（5 秒の目当ての内）。同じ台で 5 回ずつ測った時も、入れた後の方が速い・遅いが入れ替わった（PreToolUse −212・Stop +103）。この台では一手の秒の揺れの方が大きい。

**本物の倉と記録で itsutsu.js iki を一回**（写しの itsutsu/ にだけ書き、倉は読むだけ・12-31 17:17〜17:19・隠した子の中なので待たれない）

| 見 | 一回目（覚え無し） | 二回目（覚えあり） | 知らせ |
|---|---|---|---|
| 2005 輪（koushu-state origin/nidaime） | 0.6 秒・線 0 | 1.1 秒 | 0 |
| 2005 空回り（近い 15 分の記録） | 1.0 秒・記録 10 | 1.4 秒・記録 9 | 0 |
| 2006 流し直し（近い 1 日の kekka 141 枚・main `f0b10ea26`） | 24.4 秒 | 15.8 秒（`--force`。force でなければ main が進んでいないので流さない） | 崩れ 0 |
| 2011 作業場の残り | 8.9 秒・忘れ物 23 | 6.5 秒 | 0（はじめの一回は知らせない） |

- 尻だけを読む前は、空回りの見が本物の記録を丸ごと読んで一回 19 秒掛かった（直した）。
- 入れた後の 30 分目の数は、二代目が自分で数えて `kekka/itsutsu-2012-30fun-<刻>.md` に出す（上の 2）。
