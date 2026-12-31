# w1980：道具の時間切れが 60 秒を超える命令を、弾かずに 60 秒へ縮めて通す（紙 1980）

本人の頼み（12-31 朝・声・ニンニク）：弾かずに、見張りが 60 秒に縮めて通す。

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張りには何も当てていない（二代目の `~/.claude/hooks-w1166/*.js` は、試しの写しを作るために読んだだけ）。試しは全部 `%TEMP%` の写しの見張り・写しの家で回した。入れるのは本人の貼る一行（下の 6）だけ。

（置き場の訳：新しい置き場 `w1980-byou60/` を `git sparse-checkout add` で足そうとしたら、この作業場の `info/sparse-checkout.lock`（06:09 の古い錠・git は動いていない）で断られた。錠は消さず、紙 1945 の置き場の下 `w1945-haru/w1980/` に置いた。）

## 1 212 回の命令の種類（する事 1・`kazoe212.js`・`kazoe212.json`）

控え `%TEMP%/w1931/atsume.json`（紙 1931 の 285 回）は残っていた。そのうち「道具の時間切れ 60 秒を超える」で弾かれた 212 回を、命令の字で分けた（命令の字は %TEMP% にだけ置き、ここには数だけ）。

| 種類 | 数 |
|---|---|
| 書き込みの git（add・commit・fetch・push・pull・merge・sparse-checkout・push-mine.ps1・git-heavy.sh など。一つでも含めば） | 101 |
| ほか（bash の台本・PowerShell・gh・winget など） | 45 |
| node | 41 |
| 読むだけの git（status・log・grep・ls-tree など） | 25 |
| 計 | 212 |

- 道具：Bash 174・PowerShell 38。`run_in_background` 付きが 25。
- 頼んだ秒：90 秒が 54・120 秒が 31・70 秒が 26・300 秒が 20・110 秒が 17・100 秒が 10・600 秒が 9（ほか 61〜1500 秒）。
- 弾かれた次の一手：命令の字は同じで秒だけ替えた打ち直しが 54、別の形が 158。

## 2 直した所（する事 2・3）

二代目：`ato/block-wait.js`（ireru23 の後の字 `d25228c2` → `5627ffe5`）。差分は `sabun/block-wait.js.diff`（+27 −4）。

1. `tl > 60000` に当たった時、**書き込みの git なら今まで通り弾く**（断りの字の「次の手」だけ「書き込みの git は見張りが縮めない・timeout の前置きは付けない」に替えた。訳の字「前面の長い一手：道具の時間切れ N 秒（60 秒まで）」は同じなので、数え方は変わらない）。
2. それ以外は弾かずに `chijime` に元の秒を控え、**下の残りの決めを全部、縮めた後の 60 秒で通す**（mae-timeout の「前置き無し」「timeout の和＋5 秒が道具の時間切れを越える」・byou-tasu・heavy-local・待つ命令）。どれかに当たれば今まで通り弾く。
3. 前の決め（錠オ・reset・台帳・local-run・gh workflow run・panel-check・check-all・check.js・`~/.claude` の grep -r）は、`tl > 60000` より前に見るので、縮める前に今まで通り弾く。
4. 通す時は `updatedInput` に元の `tool_input` を写し、**`timeout` だけ 60000** に替える（命令の字・`run_in_background`・`description` は替えない）。秒を足す直し（byou-tasu）にも当たった時は、**一つの `updatedInput`** に両方（足した字と 60000）を入れ、二つの一行を一つの `systemMessage` にした。`permissionDecision` は返さない（いつもの許しの判定とほかの見張りはそのまま効く）。
5. 控え `block-wait.log` に `MM-DD HH:MM:SS  縮めた（道具の時間切れ N 秒→60 秒）<命令の頭> (js)` を一行書く（する事 4）。

**書き込みの git の見分け（`kakikomiGit`）**：命令の字のどこか（引用の中も見る＝弾く側に倒す）に、読むだけの一覧（status・log・show・diff・grep・ls-files・ls-tree・ls-remote・rev-parse・rev-list・cat-file・describe・blame・shortlog など）に**無い** git の下位命令が一つでも在るか、`git-heavy.sh`・`push-mine.ps1`・`git-push.ps1` の名が在れば真。`-C <道>`・`-c <値>`・`--<名>=<値>` は飛ばして下位命令を見る。branch・tag・config・stash・remote なども「読む一覧に無い」ので書き込みとして弾く。

比べた案：(ア) 書き込みの名の一覧に当たれば弾く／(イ) 読む名の一覧に無ければ弾く（**取った**）。(イ) は知らない下位命令や書き方の崩れた形を弾く側へ倒すので、書き込みの git を縮めて通す見逃しが出にくい。代わりに、`branch` で一覧を見るだけの一手なども縮めずに弾く（今まで通り）。

一代目：`ichi/ato/block-wait.js`（w1946-ichi/ato の字 `371ce025` → `04337f48`）。`ichi/naoshi-ichi.js` が w1946-ichi/naoshi.js と同じ作りで六か所を当てる（差分 `ichi/sabun/block-wait.js.diff`）。直しの中身は二代目と同じ。違いは、一代目の断りの字には「決め：…次の手：…」が無いので、書き込みの git の断りの字は一代目の今の字のままな事。

## 3 写しで試した（する事 5・同・`tameshi/nagasu-1980.js`）

本物の `~/.claude/hooks-w1166/*.js` を `%TEMP%` に写し、前（今の字）と後（直した字）の二つの見張りに、同じ hook の JSON を渡した（命令は走らせない）。**12 人同時**（12 本を同時に起こし、一人ずつ違う会話の番号）で**二回**流した。前面 30 秒に収めるため 16 に割って流し、`--matome` でまとめた（`tameshi/kekka-nagasu.json`）。

見る事（一つの手ごと）：
- 道具の時間切れ 60 秒以下 → 後と前が同じ（止める／通す・書き替えた字・秒）。
- 60 秒を超える・書き込みの git → 後も止める。見分けは直しの `kakikomiGit` とは別に書いた、この台本の `GIT_W` も使う。どちらかで書き込みの git なのに縮めたら「書き込みの git を縮めた」。
- 60 秒を超える・ほか → 前の見張りに timeout 60000 で渡した時（窓が自分で縮めて打ち直した時）と同じ止める／通すか。前が止めるのに後が通せば「見逃し」。後が通す時は timeout が 60000 で、命令の字は元のまま（秒を足す時は前の書き替えと同じ字）。timeout と命令のほかを替えていない事も見た。

| 組 | 数（一回） | 後で止める | 後で縮めて通す | 見逃し | 書き込みの git を縮めた | 落ちた | 違い |
|---|---|---|---|---|---|---|---|
| 212 回の命令 | 212 | 141 | 71 | 0 | 0（書き込みの git 101 は全部止めた） | 0 | 0 |
| 今までの 41 組（Bash・PowerShell の 36 組。残りの 5 組は Grep・Write などで、この見張りに来ない） | 36 | 14 | 1（＋秒を足す 1） | 0 | 0 | 0 | 0 |
| 秒の試し（20 の命令 × 道具の時間切れ 無し・30・60・61・90・120・600 秒） | 140 | 57 | 48 | 0 | 0 | 0 | 0 |
| 書き込みの git 10 種 × 90・120・600 秒 × Bash・PowerShell | 60 | 60 | 0 | 0 | **0** | 0 | 0 |

- 二回とも同じ数。一回目と二回目の答えが組ごとに違った数（混ざり）は 0。
- 写しの `block-wait.log` は 842 行で、形の崩れた行 0（同時に書いても一行ずつ）。縮めた 240・弾いた 544・足した 58。
- 一代目の字（`ichi/ato/block-wait.js`、前は w1946-ichi/ato の字）も同じ 448 組を 12 人同時で一回流し、見逃し 0・書き込みの git を縮めた 0・落ちた 0・違い 0（`ichi/kekka-nagasu-ichi.json`）。
- 一度だけ、割って流す試しを三つ同時に（36 本同時に）起こした回で、**前の見張り（今の字）の方が** 1 回、終わりの番号が 0・2 のどちらでもなく終わった（「落ちた」）。同じ組を一つで流し直すと止める・止めるで合った。その回は除かず、流し直した物で数えた（`tameshi/nagasu-1980.js` に終わりの番号を残すようにした）。直した方で落ちた回は 0。

### 3-1 omosa-kazoe.js の数に混ざらない（する事 4・`tameshi/omosa-miru.sh`・`tameshi/kekka-omosa.txt`）
写しの `block-wait.log`（弾いた 38・縮めた 22）を仮の家に置いて `omosa-kazoe.js --home <仮の家>` を回した。`秒の書き忘れ 20`＋`長い命令 18`＝38 で、縮めた 22 は数えられていない。縮めた行だけの家では rows が空。omosa-kazoe.js は `(弾いた|足した)（` の行しか拾わず、会話の記録の側も is_error の hook の返ししか拾わない（縮めた一手は通った一手なので返しが出ない）。omosa-kazoe.js は替えていない。

## 4 無駄：弾きと打ち直し（前と後・`tameshi/kurabe-212.js`・`tameshi/kekka-kurabe-212.json`）

| 種類 | 前の弾き | 後の弾き | 後に縮めて通す |
|---|---|---|---|
| 書き込みの git | 101 | 101 | 0 |
| ほか | 45 | 8 | 37 |
| node | 41 | 16 | 25 |
| 読むだけの git | 25 | 16 | 9 |
| 計 | **212** | **141** | **71** |

- 後に残る 141 の訳：前面の長い一手（書き込みの git・縮めない）101、時間切れの前置き 40（縮めた後の 60 秒で「前置き無し」か「timeout の和＋5 秒が 60 秒を越える」に当たる。前でも窓が秒だけ縮めて打ち直せば同じ所で弾かれていた物）。
- 打ち直し：前は 212 回の弾きの後に 212 回の打ち直しが要った。後は 141 回。秒だけ替えた打ち直し 54 回のうち要らなくなるのは 6 回（残りの 48 回は書き込みの git の押し・取り込み）。
- 書き込みの git の 101 回は、頼みの「縮めない物は今まで通り弾く」なので減らない。

## 5 二代目に入れる ireru24.ps1（する事 6）

ireru23.ps1 と同じ作り（元を GitHub の commit から取る・SHA256 を比べる・家の指紋を見る・写しを二つ・置いて見る・駄目なら戻す・`~/.claude/ireru24.log` と koushu-state 枝 nidaime の `kekka/w1980-ireru24.md`）。違う所：
- 入れる物は `hooks-w1166\block-wait.js` 一つ。受ける前の字は ireru23 の後の字 `d25228c2` だけ。替えないで同じ字を見る物は `byou-tasu.js`（`ada39793`）・`mae-timeout.js`（`01441133`）。
- **紙の走りが終わるまで 60 分待つ段は無い**：一つの hook の字を替えるだけで、走っている会話は次の一手から新しい字を読む。代わりに、同じ所に一時の名で書いてから `[IO.File]::Replace` で一度に入れ替える（見張りが読む途中の半端な字を作らない）。
- 置く前に、取った字を `%TEMP%` の写しの見張りで構文（node --check）と四つの一手に掛ける（`node x.js` 120 秒 → 60 秒に縮めて通す／`git commit -m x` 120 秒 → 弾く／`git status` → `timeout 30` を足して 60 秒／`sleep 120` → 弾く）。家の `block-wait.log` には書かない。

### 5-1 写しの家で試した（`tameshi24.sh`・`tameshi/kekka-tameshi24.txt`）
写しの A ＝ 本物の今の二代目の `hooks-w1166\*.js` の写し（block-wait `d25228c2`・byou-tasu `ada39793`・mae-timeout `01441133`）。

| 名 | 結果 |
|---|---|
| hairu（A） | 入れた・後の字 `5627ffe5`・番号 0・家の block-wait.log は 0 行のまま |
| nidome（もう一度） | もう入っている・番号 0 |
| chigau（block-wait.js を崩す） | 何も変えない・番号 1 |
| miru（byou-tasu.js を崩す） | 何も変えない・番号 1 |
| motochigau（元を崩す） | 何も変えない・番号 1 |
| otosu（置いた後に崩す） | 入れる前の字に戻した・番号 1 |
| modoshi2（otosu の後にもう一度） | 入れた・番号 0 |

試しで見つけて直した所（二つ）：(1) `[IO.File]::Replace($tmp, $dest, $null)` は PowerShell では `$null` が `''` になり「パスの形式が無効です」で 30 秒試し続けた → `[NullString]::Value`。(2) PowerShell から node を一回起こすのにこの台で 3〜5 秒かかり、四つの一手と構文で 30 秒を越えた → 構文と四つを一つの node の中から起こす形にした。

## 6 貼る一行（本人が PowerShell の窓に貼る）

GitHub の commit `1ed90926740270200cdb3244a303b25de63be80e`（main に在る）から `ireru24.ps1` を取り、SHA256 が `cedec810d24e47165b2b4060083695dde46f9d99d2bc95518ee68089aed3a8b9` の時だけ走らせる（違えば走らせない）。紙の走りを待つ段は無い。ireru23 を入れた後（block-wait `d25228c2`）でだけ入る。

```
$c='1ed90926740270200cdb3244a303b25de63be80e';$f="$env:TEMP\ireru24.ps1";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w1945-haru/w1980/ireru24.ps1" -OutF $f;if((Get-FileHash $f).Hash-eq'cedec810d24e47165b2b4060083695dde46f9d99d2bc95518ee68089aed3a8b9'){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA違い・走らせていない'}
```

### 6-1 貼る一行を写しの家で頭から終わりまで通した（12-31 10:05・`tameshi/haru-ichigyou.sh`・`tameshi/kekka-haru-ichigyou.txt`）
上の一行の終わりに `-Ie <写しの家> -NoKekka` だけを足して（ほかは一字も変えず GitHub の raw から取って）回した。本物の `~/.claude` の字は回した後も前と同じ（block-wait `d25228c2`・byou-tasu `ada39793`・mae-timeout `01441133`・`ireru24.log` は無いまま）。

| 家 | 結果 |
|---|---|
| 本物の今の二代目の字の写し | `ireru24: 入れた（block-wait.js は後の字・node --check 通る・写しの見張りで四つの一手が思った通り・…）`・番号 0・後の字 `5627ffe5` |
| 同じ家にもう一度 | `ireru24: 入れていない：もう入っている（block-wait.js は後の字）。何も変えていない`・番号 0 |

注：紙 1982 の `w1982-kensan/ireru24.ps1` も同じ名の一本で、家の記録 `ireru24.log` の名が重なる（結果の名は `w1980-ireru24.md` で別）。記録は書き足しなので壊れはしない。

## 7 一代目に入れる物（`ichi/`・w1946-ichi と同じ作り）

| ファイル | 中身 |
|---|---|
| `ichi/ato/block-wait.js` | 当てた後の字（`04337f48ae85`・LF） |
| `ichi/sabun/block-wait.js.diff` | w1946-ichi/ato/block-wait.js（`371ce025`）からの差分 |
| `ichi/naoshi-ichi.js` | 当てる六か所（`node naoshi-ichi.js <前> <後>`・前が `371ce025` でなければ何も書かない） |
| `ichi/ateru-ichi.js` | 指紋を見てから写しを取り、当てる・写しの見張りで四つの一手を見る・戻す台本 |
| `shimon.json` | 二台の前と後の指紋 |

一代目の窓が打つ手順（紙が走っていない時に）：
1. 見る：`node w1945-haru/w1980/ichi/ateru-ichi.js --mihari <一代目の見張りの置き場> --dry`。受ける前の字は `371ce025f7aa`（紙 1946 を当てた後）か `6d68c1fa7398`（紙 1946 の前＝w1242-ichi の字・CRLF でもよい）。`mae-timeout.js` が `014411334d2d` でなければ何も書かない。
2. 当てる：`--dry` を外して打つ。`block-wait.js.backup-w1980-<刻>` に写しを取り、後の字を一度に入れ替え、`byou-tasu.js` が無ければ置く（`ada39793dc6a`・紙 1946 と同じ字。git-heavy.sh・git-push.ps1 は紙 1946 の物でここでは触らない）。続けて指紋・node --check・写しの見張りで四つの一手を見る。最後に「当てた。」と出れば済み。
3. 違えば戻す：`--modosu`（一番新しい写しを戻し、前の指紋に戻ったのを見る。byou-tasu.js は消さない）。
4. 窓で一度見る：当てた後の次の一手で、読むだけの命令を道具の timeout 90000 で打つ。「道具の時間切れを 90 秒から 60 秒に縮めて通しました…」が出れば入っている。

写しで試した（`ichi/kekka-ateru.txt`）：`371ce025` の写し → 当てた・`6d68c1fa`（CRLF・byou-tasu 無し）の写し → byou-tasu を置いて当てた・もう一度 → もう入っている・`--modosu` → `371ce025` に戻った。四つの一手はどれも思った通り。

## 戻し方（二代目）
`~\.claude\backup-w1980-<刻>\hooks-w1166\block-wait.js` を `~\.claude\hooks-w1166\block-wait.js` へ写す（ireru24 の写し・`shimon.tsv` に前の指紋）。
