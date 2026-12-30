# w1912-haru：二代目に入れる直しを一つにまとめた形と、それを一度に入れる ireru20.ps1（紙 1912）

本物の `~/.claude`・settings.json・hook・見張り・`push-mine.ps1` は**この紙では一つも変えていない**（読んだのは五つの SHA256 と錠の名だけ・push-mine.ps1 は写しの家の元に写しただけ）。
本人に渡す貼る一行は作っていない（紙 1911 の数が出てから作る）。画面と本体は変えていないので、版の番号は上げていない。

## 置いた物
| ファイル | 中身 |
|---|---|
| `ato/` の五つ | 重ねた後の形（LF）。ireru20 が家に置く字そのもの |
| `sabun/nidaime-shigoto.ps1.diff`・`nidaime-iki.ps1.diff`・`push-mine.ps1.diff` | 今の二代目の形（A）から `ato/` への差分（`patch -p1`）。A の写しに当てて三つとも下の「後」の字になるのを見た。sagyouba.ps1・omosa-kazoe.js は新しいファイル（`ato/` をそのまま置く） |
| `ireru20.ps1` | 入れる一本（ireru19.ps1 と同じ作り） |
| `tameshi20.sh` | 写しの家の試し 10 通り |
| `tameshi20-too.ps1` | 入れた形の写しの家で偽の紙を一枚仕上げる（`-Tsuzuki` で同じ家の続きの回） |
| `kekka-tameshi20.txt` | 試しの出力（家の道は `~`） |

## 重ねた順と指紋（SHA256・LF の字）
重ねた順：1 `w1874-haru/ireru19.ps1` の中身（紙 1855・1863＝`w1863-karuku/ato/` の二つ）→ 2 `w1906-michi/sabun/` の三つ → 2' 紙 1911 の fetch の直し（`w1911-tameshi/ato/push-mine.ps1`・`w1911-tameshi/sagyouba.ps1`）→ 3 `w1909-tomari/sabun/nidaime-shigoto.ps1.diff` → 4 `w1896-omosa/shitagaki.md` の二。

| 家のファイル | 前（A＝今の二代目・12-30 19:3x に読んだ） | 1 の後 | 2 の後 | 2' の後 | 3 の後 | 4 の後＝`ato/`（入れる字） |
|---|---|---|---|---|---|---|
| nidaime-shigoto.ps1 | `ef206a0f…` | `1844fac5…` | `536432cc…` | 同じ | `daf73c36…` | `7d6120904c971e690a83629543cb098b93609fe70e4759af5bb083e49b9b1594` |
| nidaime-iki.ps1 | `ce41cd69…` | `962854a4…` | 同じ | 同じ | 同じ | `ca917696ccf465a2ab094790d2332c238063859182eb4b23b9ee9fefa1c313d5` |
| push-mine.ps1 | `c32870c2…` | 同じ | `79b9a693…` | `d783397e…` | 同じ | `d783397e507cb49f7a35a221fd9aa9136798b37443a6150e1b04d9f0db2eca4a` |
| sagyouba.ps1（新しい） | 無い | 無い | `b80aab68…` | `37d2405b…` | 同じ | `37d2405b91a7b45cf105a9d308c0b9fad4efaaffd169055fad7c9f7a5f9bb8e2` |
| omosa-kazoe.js（新しい） | 無い | 無い | 無い | 無い | 無い | `4aaf50b74d16e12a959be1c5c58f7dde181b6b805a03cebf4df7244f12b941c6`（`w1896-omosa/kazoe.js` と一字も違わない） |

- 差分の行の数（A から）：nidaime-shigoto.ps1 +234 −22・nidaime-iki.ps1 +44 −3・push-mine.ps1 +56 −8。二つの ps1 は ASCII・LF のまま（足した行も ASCII だけ）。五つとも PowerShell の構文の誤り 0（ps1）。
- この clone は `core.autocrlf=true` なので、取り出し直した `ato/` は CRLF になって指紋が違って見える。比べる時は GitHub の raw から取るか CR を抜いてから。

## 合わせた所（ぶつかり）
- **字のぶつかりは無かった**：3 の差分（A＝`ef206a0f` に向けて作られた）は、2 の後の形（`536432cc`）に `patch` でずれ（27・89・131 行）だけで当たった（fuzz 0）。1 と 2 は 2 が 1 の後の形に向けて作られているので、そのまま重なる。
- **働きが重なる所（読んで確かめた・字は替えていない）**：
  - 止まりの直しの「途中は切らない」（`Test-Tochuu`）は、git の跡を `Get-CloneGitDir $HandanDir`（`ato` の 2036 行あたり）で見る。`$HandanDir` は作業場を取った所（1835 行あたり）で作業場の道に替わってから読まれるので、作業場の git dir（`.git` のファイルが指す `worktrees\<n>`）の rebase・index.lock を見る。写しの紙で「claude wait: cut after … (2 x usual …)」の行が作業場の中で出た。
  - 止まりの直しの「残りが 2 倍＋240 秒に足りない紙は取らない」（no-time で exit 0）は、作業場を取った後・紙を取る前に抜ける。作業場の印は pid で見るので、抜けた後は空きに戻る（sagyouba.ps1 の決め）。
- **4（見張りの重さ）は下書きのままでは入らないので、形を替えた**：
  - 見つけた事：下書きは「nidaime-iki.ps1 が iki.json を押しているので、同じ commit に omosa.json を add する・数えるのを 30 秒待つ」と書いていたが、nidaime-iki.ps1 は書くだけで押さない（頭の 7 行「pushing them to branch nidaime is the caller's job」）。押すのは nidaime-shigoto.ps1 の `Push-Iki` で、gh でファイルごとに置く。また nidaime-iki.ps1 は 5 秒以内を目当てにしていて（9 行）、kazoe.js はこの台の本物の記録で 13.5 秒かかった（12-30 19:36・番号 0・9 行）。
  - 比べた案：(イ) 下書きどおり 30 秒まで待つ＝回りの頭が 10 分ごとに 14 秒ほど止まる／(ロ) 切り離して起こし、出来た物を次の回りで据える。**(ロ) を取った**（回りを待たせない側）。
  - 足した行（nidaime-iki.ps1 507〜541 行・頭の段だけ）：`iki/omosa.json` が無いか 10 分より古く、数えが走っていない（`iki/omosa.pid` の pid が node で 2 分以内）時だけ、`node <家>\omosa-kazoe.js --home <家> --dai 2 --out iki\omosa.json.tmp` を隠して起こす（待たない・kazoe は 25 秒で自分を切り、終わりに一度だけ書く）。次の頭の段で、出来た `.tmp`（JSON・v 1・rows が在る）を `iki/omosa.json` に据える。形の悪い `.tmp` は据えず、前の omosa.json を残す。落ちても回りは止めず、`iki/iki-err.txt` に一行。
  - 足した行（nidaime-shigoto.ps1 1037〜1043 行・`Push-Iki` の中）：`iki/omosa.json` が前に置けた時（`iki/omosa-put.txt`）より新しい時だけ、`Put-Text 'iki/omosa.json'` で一度置く（新しい押しの道は足さない・gh の道は iki.json と同じ）。置けなかった時は iki-pending.txt に数えず、次の回りでもう一度。
  - kazoe.js は `<家>\omosa-kazoe.js` として家に置く：作業場は sparse で `w1896-omosa/` を持たず、共通の clone は fetch で中身が動かないので、clone の道に頼らない。
- **`push-mine.ps1` の fetch の直し（紙 1911）は入れた**：12-30 19:3x に見た時の origin/main（`36afc53a3`）には無く、一度は紙 1906 の形のまま押した（`aa54d5277`）。その押しの時に紙 1911 の `e2c01ff49`（19:37）が main に載っていたのを見たので、紙の決まり「main に在れば入れ」に合わせて重ね直した（2'）。
  - 取った物：`w1911-tameshi/ato/push-mine.ps1`（`Invoke-FetchRetry` を足し、作業場の道の二か所の fetch＝押す直前と先を越された後を、cannot lock ref の時だけ 5 秒おいて 3 回まで取り直す）と `w1911-tameshi/sagyouba.ps1`（場所を作る時と枝を切る前の fetch を押しの錠 `Local\ClaudeGitPushGate` の中で打つ）。紙 1906 の形との違いはこの直しの行だけなのを見た（紙 1906 の形からの diff で push-mine は足す 14 行・消す 2 行＝関数 12 行と二か所の置き替え、sagyouba は足す 37 行・消す 10 行）。
  - 取らなかった物：`w1911-tameshi/ato/nidaime-shigoto.ps1` は紙 1907 の写しで、紙 1906 の一行の直し（押した後の名だけを書く）が無い古い形。紙 1911 の直しは nidaime-shigoto に無いので、こちらは 3・4 の形のまま。
  - 紙 1911 の README の「3. 直した形の八枚同時・二回」はまだ数が無い（19:4x に読んだ時）。数が出て直しが替われば、差し替えるのは `ato/push-mine.ps1` と `ato/sagyouba.ps1` の二つと、`ireru20.ps1` の `$ATO` の二つの字・`$MAE['sagyouba.ps1']` の後の字（ほかは替えない）。

## ireru20.ps1 がする事
1. `-Commit` の版から `w1912-haru/ato/` の五つを取り、SHA256 を上の「入れる字」と比べる。一つでも違えば何も変えずに終わる。
2. 家の今の指紋を見る。五つとも前の形（shigoto＝`ef206a0f`／`1844fac5`・iki＝`ce41cd69`／`962854a4`・push-mine＝`c32870c2`・sagyouba と omosa-kazoe＝無いか入れる字）なら進む。五つとも入れる字なら「もう入っている」。それ以外は何も変えずに終わる（番号 1）。ireru19 を先に貼った家もそのまま受ける。
3. 紙の走りが終わるまで 10 秒おきに 20 分まで待つ（ireru19 と同じ：押しの錠 `Local\ClaudeGitPushGate`・`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock` の pid）。待ち終えてから終わりまで押しの錠を持つ。
4. 待った後にもう一度指紋を見て、写しを二つ取る：`<家>\backup-w1912-<刻>\` と `%TEMP%\ireru20-<刻>\mae\`（どちらにも `shimon.tsv`＝五つの名と前の字・無かった物は「(無い)」）。
5. 五つを置き替える。
6. 五つの字と ps1 の構文を見る。違う・途中で落ちた時は、前から在った三つ（shigoto・iki・push-mine）を写しから字ごと戻す（掴まれていれば 1 秒おきに 30 秒まで）。前に無かった sagyouba.ps1・omosa-kazoe.js は消さずに残す（戻った shigoto・iki はどちらも読まない・次の ireru20 は「無い」と同じに受ける）。
7. 結果は `~/.claude/ireru20.log` と、`-Commit` の時は koushu-state 枝 nidaime の `kekka/w1912-ireru20.md`（家の道は `~`）。settings.json・hook・見張り・kakari.js・予定の仕事・Defender は触らない。`sagyouba.txt` は作らない（無い＝作業場は入）。

## 写しの家の試し（全部思った通り・出は `kekka-tameshi20.txt`）
元は GitHub の代わりに `-Src`（この倉の `w1912-haru/ato/`）。写しの家の A は HEAD の `w1855-mita/moto` の二つ＋本物の push-mine.ps1 の写し、ireru19 の後は HEAD の `w1863-karuku/ato` の二つ。字の並びは shigoto・iki・push-mine・sagyouba・omosa-kazoe。

| 名 | 見た事 | 結果 |
|---|---|---|
| hairu | A の家に入れる | 入れた・`7d612090 ca917696 d783397e 37d2405b 4aaf50b7`・番号 0 |
| nidome | 同じ家にもう一度 | 「もう入っている」・字は変わらない・番号 0 |
| b19 | ireru19 の後の家に入れる | 入れた・五つとも入れる字・番号 0 |
| chigau | 家の push-mine.ps1 を一字崩す（指紋が違う） | 「前の形でも後の形でもない（push-mine.ps1 8dc37939）」・何も変えない・番号 1 |
| motochigau | 元の ato/nidaime-iki.ps1 を一字崩す | 「元の SHA256 が違う」・何も変えない・番号 1 |
| matsu | `nidaime-slot-3.lock` に生きた pid（4 秒後に死んだ pid） | 3 秒待ってから入れた・番号 0 |
| nijuppun | `nidaime-shigoto.lock` に生きた pid のまま（上限 0.1 分） | 「0.1 分待っても動いたまま」・字は A のまま・番号 1 |
| otosu | 置いた後に iki を崩す（戻る） | 三つとも A に戻した（新しい二つは残した）・番号 1 |
| naka | 三つ目を置く所で落とす（戻る） | 三つとも A に戻した・番号 1 |
| modoshi2 | otosu で戻った家にもう一度 | 入れた・番号 0（残った新しい二つを前の形として受けた） |

入れた後に写しの紙が一枚仕上がるまで（`tameshi20-too.ps1 -Ireta <hairu の家>`・偽の claude・偽の枝・偽の列・作業場の元は仮の小さな clone と bare）：
- 1 回目（`-RunMax 45`）は紙を出さなかった（回りは残り 95 秒を切ると人を出さない）。既定を 130 にして回し直した。
- 2 回目：**紙 `w9420-too.md` が済んだ**（偽の枝の kekka に一つ・sumi の行 1・17.8 秒・紙 1911 を重ねた字で）。作業場 `wt\1` で枝 `nidaime/ww9420-too` が切られ（worktree 2）、止まりの直しの待ちの行（2 x usual）が 1 行。
- 続きの回：前の回の `iki/omosa.json.tmp` が `iki/omosa.json` に据えられ、偽の枝に `iki/omosa.json`（v 1・dai 2）が一度置かれた（put の行 1）。写しの家には見張りの記録が無いので rows は 0（本物の家の記録では 9 行出た・上の 13.5 秒の時）。
- この試しで回していない物：作業場からの押し（偽の claude は押さない）。押しの道は紙 1907・1911 の試しが見る。

## 戻し方
- 一番軽い（作業場だけ止める）：`~/.claude/sagyouba.txt` の一行目を `off` にする。次の起動から共通の clone で働く（止まりの直しと見張りの重さはそのまま）。
- 字を全部戻す：`~/.claude/backup-w1912-<刻>\` の `nidaime-shigoto.ps1`・`nidaime-iki.ps1`・`push-mine.ps1` を `~/.claude\` へ写す（紙が走っていない時に・`shimon.tsv` の字に戻ったかを見る）。`sagyouba.ps1`・`omosa-kazoe.js` は残してよい（前の形は読まない・消さない）。`iki/omosa.json` などの数の控えも残る。
- 作業場 `wt\1`〜`8` と枝 `nidaime/w*` は戻した後も残す（消す・reset・clean はしない）。

- 写しの家の sagyouba.ps1 は紙 1911 の形なので、仮の倉の fetch の間だけ本物の押しの錠の名（`Local\ClaudeGitPushGate`）を一瞬持つ（仮の bare への fetch・1 秒ほど）。家の字は替えていない。

## 残り
- 紙 1911 の八枚同時・二回の数が出てから、貼る一行を作る（この紙では作らない）。直しが替われば上の二つを差し替えて指紋を出し直す。
