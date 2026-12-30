# w1945-haru：二台が同じ紙を取らない印（紙 1923）を、二代目の 12 人の形（紙 1930 の字）に重ね、一行で入る ireru23.ps1（紙 1945）

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（本物は読んだだけ）。試しは全部 `%TEMP%` の写しの家と写しの倉で回した。入れるのは本人の貼る一行（下の 6）だけ。**本人は ireru22 を貼らずに、これ一回で済む**（ireru22 の七つは全部この九つに入っている）。

## 1 当て直し（する事 1）

紙 1923 の直し（`w1923-ichi/ato/`）は ireru20 の後の字（shigoto `7d612090`・iki `ca917696`・sagyouba `37d2405b`）から作られていた。その差分（w1912 の字 → w1923 の字）を、紙 1930 の字（`w1930-haru/ato/`：shigoto `fb4e8025`・iki `1d8c94a3`・sagyouba `f55bd16c`）に当てた。

| 物 | 当たり方 |
|---|---|
| `nidaime-shigoto.ps1` | 15 の塊のうち 13 はそのまま当たった（行のずれだけ）。当たらなかった 2 つは手で：(1) `omosa.json` の送りは紙 1930 で `Push-Omosa` に出ていたので、そこで `'iki/omosa.json'` → `($DAI.ikiOki + '/omosa.json')`。(2) `Get-Sagyouba -N 8` → 紙 1930 の字では既に `-N $MaxSlots` で、`$MaxSlots` は設定の `n` から入る（191 行・引数が勝つ）ので、そのままにした。 |
| `nidaime-iki.ps1` | 2 つの塊とも当たった（`--dai` を設定の `daiNo`・無ければ 2）。 |
| `sagyouba.ps1` | 2 つの塊とも当たった（紙の枝の頭を `edaMae`・無ければ `nidaime/w`）。 |
| `hataraki-dai.ps1` | 紙 1923 の字の**人数の既定 8 → 12**、`n` に受ける値 `1..8` → `1..12`。ほかは同じ。**二代目は設定の紙（`hataraki-dai.json`）が無くても 12 人のまま**。 |
| `kami-in.js` | 紙 1923 の字そのまま（`29b3a627`）。 |
| `omosa-kazoe.js`・`kumo-set.ps1`・`hooks-w1166\byou-tasu.js`・`hooks-w1166\block-wait.js` | ireru22 の後の字そのまま。 |

**試し（4-3）で見つけて足した直し（`nidaime-shigoto.ps1` に二つ・ASCII）**
1. 番号（`w<4桁>-`）は在るが列に無い紙は、kakari.js が「列に無い」（`nashi`）と答え、**印無しで取っていた**。4-3 の一回目で、二代目と一代目が同じ `w9445-too-01.md` を両方取り、返りを二度書いた（`put overwrites existing kekka/w9445-too-01.md`）。→ `nashi` の時も番号の無い紙と同じ `kami-in toru` に通す（281 行）。
2. 二代目の 12 人が名の順に 12 枚を持つと、一代目の人は名の順に見て「相手の印」の紙で 6 回の取りを使い切り、何も取らずに終わった（`no paper could be claimed in 6 tries`・一回目の一代目は済み 0）。→ kami-in が「相手の台が持っている」（`hoka`）と答えた紙は、列の w1814 と同じく**見送り**として数えない（取りの数を減らさない・見送った紙は `lost` に入るので回りは必ず終わる）。

比べた案（1）：(ア) `nashi` も kami-in に通す／(イ) kakari.js の側で列に無い番号にも印を付ける／(ウ) そのまま。**(ア) を取った**：kakari.js は替えない物（紙の決め）で、kami-in の印は既に二台の間で一台だけが書ける形。(ウ) は二重取りが残る。
比べた案（2）：(a) `hoka` を数えない／(b) 6 回を 18 回に増やす／(c) 一代目だけ名の逆順に見る。**(a) を取った**：見送る紙は一度ずつしか見ないので終わりが決まり、人数が変わっても同じ。(b) は 12 枚より多く持たれた時にまた起きる。(c) は二代目の 12 人同士の順を変えない上、二台の取り合いを片寄せるだけ。

人数の数を書いた所（紙 1940 の一覧）は、動く字では `MaxSlots`（既定 12 のまま・設定の `n` で上書き）と `StartSlots`（設定の `n`）と、`sagyouba.ps1` の `N = 12`（呼び手が `MaxSlots` を渡す）だけ。印 `v=1922` の 2 行は替えていない（12 の形の印のまま・一代目の 4 は `Min($MaxSlots, …)` で 4 に収まる）。

ps1 は四つとも構文の誤り 0・ASCII・LF。`kami-in.js` は `node --check` が通る。

### 指紋（SHA256・LF の字。`.gitattributes` が `* -text` なので取り出しても同じ字）

| 家での道 | 入れる字（後） | 受ける前の字 |
|---|---|---|
| `hataraki-dai.ps1` | `0bed3128943a384c81c2810b344b4d2331c79cb533866c05a723839587907a15` | 無い |
| `kami-in.js` | `29b3a62736ddd52794bae546bfe01f2d6c2d6d13c9748eacb65426fe9604073c` | 無い |
| `nidaime-iki.ps1` | `2aefa3a72a9a04473b0e954fc37f51c6813321de455a04ea82df901055bb7963` | `ca917696`（20 の後・21 の後）・`1d8c94a3`（22 の後） |
| `nidaime-shigoto.ps1` | `19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642` | `7d612090`（20 の後）・`ecb19bb0`（21 の後）・`fb4e8025`（22 の後） |
| `sagyouba.ps1` | `5d89ea48732fb31480d3a67c8f11e266b0be657df4ddce209fcbd29fceab40e2` | `37d2405b`（20 の後）・`f55bd16c`（21・22 の後） |
| `omosa-kazoe.js` | `2f18de83…` | `4aaf50b7` |
| `kumo-set.ps1` | `b10b0ac8…` | `75ec45ff`・`037e65ed`（紙 1927 の一行の字） |
| `hooks-w1166\byou-tasu.js` | `ada39793…` | 無い |
| `hooks-w1166\block-wait.js` | `d25228c2…` | `215c4ea5`・`d0cf1563` |
| `push-mine.ps1`（替えない） | `d783397e…` のままである事 | |
| `hooks-w1166\mae-timeout.js`（替えない） | `01441133…` のままである事 | |
| `hataraki-dai.json`（替えない・二代目） | **無い**事（在れば何も変えない） | |
| `dai-ichidai.json`（一代目だけ・`~\.claude\hataraki-dai.json` として置く） | `df391238f2b25bb6c9c9db30215d4278de95b9999741f2460dbb5d9c790ee245`（紙 1923 と同じ字） | |

本物の二代目の今（12-31 01:2x に読んだ）は、九つとも左の「20 の後」の字・`hataraki-dai.ps1`・`kami-in.js`・`hataraki-dai.json` は無い（ireru21・22 はまだ入っていない）。

## 2 一代目も同じ字で 4 人（する事 2）と、一代目の入れ方

### 2-1 写しの家で見た事
- 下の 4-3 の試し（tameshi23-too）で、同じ九つの字の家に `dai-ichidai.json` だけを足した一代目の Root が、**4 人まで**（回りの頭 `up to 4 at once (max 4, …)`）・作業場 `wt\1..4`・枝 `ichidai/w<紙>`・返りの頭 `/ machine: first`・生きている札は `iki-ichidai/` で回った。二代目の Root（設定の紙なし）は同じ字のまま **12 人**（`max 12`）。

### 2-2 一代目の窓が入れる手順（紙 1923 の README 5 を新しい字に書き直した物）
紙が走っていない時に、一代目の窓が打つ。予定表の登録だけ、見張りに断られたら本人の手へ。

1. **前に見る**（一つでも違えば入れない）
   1. `~/.claude/machine-role.txt` の一語目が `second` でない（無くてよい）。
   2. `node`・`gh`（ログイン済み）・`git` が在る。`~/.claude/` に `kakari.js`・`jou.js`・`secret-gate.js`・`git-heavy.sh`・`run-hidden.vbs` が在る。
   3. `~/.claude/git-push.ps1` に `'Local\ClaudeGitPushGate'` の行が 1 行以上（窓と働き手が同じ押しの錠）。
   4. `~/.claude/push-mine.ps1` の SHA256（CR を抜いた字）が `d783397e…`。違えば替えずに止め、指紋を本人に出す。
   5. `~/Desktop/mahjong/koushu-handan` が clone で `core.hooksPath` が `.githooks`。`wt\1`〜`4` は無いか、この clone の worktree。
   6. 空きが 1500MB より多い時に。
2. **写し**：`~\.claude\backup-w1945-<yyyyMMddHHmm>\` に、在る物だけ上の表の九つと `hataraki-dai.json` を写し、`shimon.tsv`（名と SHA256・無かった物は「(無い)」）を書く。
3. **置く**：下の 6 の commit の `w1945-haru/ato/` の九つを GitHub の raw で取り、上の「入れる字」と全部合うのを見てから `~\.claude\`（hooks の二つは `~\.claude\hooks-w1166\`）に置く。`w1945-haru/dai-ichidai.json` を `~\.claude\hataraki-dai.json` として置く（`df391238…`）。一つでも合わなければ何も置かない。置いた後に十の SHA256 をもう一度見る。ps1 は `[System.Management.Automation.Language.Parser]::ParseFile` で誤り 0、js は `node --check`。
   - 一代目の `hooks-w1166\block-wait.js`・`byou-tasu.js` は一代目の見張りの字（作法の見張り）なので、**一代目の今の字が `215c4ea5`・`d0cf1563`・`d25228c2` のどれでもなければ、hooks の二つは置かない**（働き手の七つだけ置く。働き手の回りは hooks を読まない）。
4. **一度だけ回して見る**（待たない）：
   ```
   Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"' + $env:USERPROFILE + '\.claude\nidaime-shigoto.ps1"'))
   ```
   数分おいて `~\.claude\nidaime-shigoto.log` に `up to N at once (max 4, …)` と、紙があれば `w1905: work place …\wt\<1〜4>` が出る。
5. **予定表の登録**：紙 1923 の README 5-4 の四行と同じ（`ClaudeIchidaiHataraki`・3 分おき・`IgnoreNew`・1 時間 15 分・**Interactive**）。
6. **止め方・戻し方**：紙 1923 の README 5-5・5-6 と同じ（`Disable-ScheduledTask`／`sagyouba.txt` を `off`／`hataraki-dai.json` を `.off` に名替え（消さない）／`backup-w1945-<刻>\` から戻す）。

番号の無い紙の印（kami-in）は**二台とも新しい形になって初めて効く**。二代目は 6 の一行で入る。

## 3 ireru23.ps1 がする事（ireru22 と同じ作り）
1. `-Commit` の版から `w1945-haru/ato/` の九つを取り、SHA256 を決めた字と比べる。一つでも違えば何も変えない。
2. 家の今の指紋を一つずつ見る。どれも「受ける前の字」か「後の字」で（混ざっていてよい）、替えない三つ（push-mine・mae-timeout・`hataraki-dai.json` が無い事）が前提どおりでなければ何も変えない。九つとも後なら「もう入っている」。新しい二つは「無い」だけを受ける（紙 1923 の `hataraki-dai.ps1`（n 8）が置かれた家は受けない）。
3. 紙の走りが終わるまで 10 秒おきに **60 分まで**待つ（押しの錠・`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock`）。60 分で動いたままなら入れない。
4. もう一度指紋を見て、写しを二つ（`<家>\backup-w1945-<刻>\`・`%TEMP%\ireru23-<刻>\mae\`）。
5. 九つを置き替える（引かれる物が先：`hataraki-dai.ps1`・`kami-in.js`・`byou-tasu.js`）。
6. 字と構文を見て、駄目なら写しから戻す（前に無かった物は残す・戻った形は読まない）。
7. 結果は `~/.claude/ireru23.log` と、koushu-state 枝 nidaime の `kekka/w1945-ireru23.md`。settings.json・kakari.js・予定の仕事・Defender・`nidaime-heiretsu.txt`・`hataraki-dai.json` は触らない。ファイルは消さない。

## 4 試し

### 4-1 入る・戻る・指紋が違えば触らない（`tameshi23.sh`・`kekka-tameshi23.txt`）
写しの A（20 の後＝本物の今の字の写し）・B（21 の後＝A に `w1922-haru/ato` の五つ）・C（22 の後＝A に `w1930-haru/ato` の七つ）。14 通りとも思った通り：

| 名 | 結果 |
|---|---|
| hairu（A） | 入れた・九つとも後の字・番号 0 |
| nidome（もう一度） | もう入っている・番号 0 |
| ato21（B） | 入れた・番号 0 |
| ato22（C） | 入れた・番号 0 |
| chigau（push-mine を崩す） | 何も変えない・番号 1 |
| chigau2（sagyouba を崩す） | 何も変えない・番号 1 |
| motochigau（元の kami-in.js を崩す） | 何も変えない・番号 1 |
| json（`hataraki-dai.json` が在る） | 何も変えない・番号 1 |
| w1923（紙 1923 の `hataraki-dai.ps1`・`kami-in.js` が在る） | 何も変えない・番号 1 |
| matsu（作業場の錠 12 に生きた pid → 4 秒後に死ぬ） | 3 秒待って入れた・番号 0 |
| rokujuppun（回りの錠に生きた pid のまま・6 秒） | 入れずに終わる・字は A のまま・番号 1 |
| otosu（置いた後に崩す） | 前に在った七つを A に戻した・前に無かった三つは残る・番号 1 |
| naka（三つ目で落とす） | A に戻した・番号 1 |
| modoshi2（otosu の後にもう一度） | 入れた・番号 0 |

### 4-2 16 人で同じ紙を取り合う（`tameshi/toriai16.js`・`kekka-toriai16.txt`）
紙 1923 の toriai.js の人数を二代目 12・一代目 4 にし、同じ 40 枚を同時に取り合う（台の中の印 → kami-in.js toru・写しの置き場は kami-in.js の dirStore）。読んでから書くまでの間 0・80・150 ms の 3 回：**二重に取った数 0・誰も取らなかった紙 0・印の台と取った人が全部合う**。ぶつかり（書けなかった書き＝本物では 409・422）は 0・6・8 回＝取り合いが起きた上での 0。

### 4-3 入れた後に写しの紙が仕上がる・12 人＋4 人の 16 人同時で二回（`tameshi/tameshi23-too.ps1`・`tameshi23-too.sh`・`kekka-too23.txt`）
4-1 の hairu の家（ireru23 を入れた家）の字を二つの仮の Root（二代目・一代目）に写し、**同じ列（偽の枝）・同じ係の置き場（kakari.js の dirStore）・同じ仮の倉（bare）**で、二つの回りを同時に起こす。偽の claude（`tameshi23-claude.ps1`）は 20 秒眠ってから作業場に変更を一つ作って commit し、仮の倉の main へ押す（取り込み→押しを 30 回まで）。紙 24 枚。結果は下の 7。

## 5 入れた後の一時間に数える物（紙の「無駄」）
`~/.claude/nidaime-shigoto.log` で、入れた刻（`~/.claude/ireru23.log` の頭の刻）から一時間の間の
- 二重に取った紙：koushu-state 枝 nidaime の `kekka/` で、同じ紙の返りが二台（`/ machine: first` と `second`）から出た数。
- 書けなかった印（409・422）：`kami-in` の行のうち取れなかった行（`kami-in toru … no` の形）と、kakari.js の断りの行。
- 押しの錠の待ちの秒：`push-mine.ps1` の出の「待った」秒の和（`nidaime-shigoto.log` の push の行）。

## 6 貼る一行（本人が PowerShell の窓に貼る）
（下の 8 で、push の後の commit の字と ireru23.ps1 の SHA256 を書く。）

## 7 結果（試しの出）
（下に足す）
