# w1923-ichi：一代目にも、二代目と同じ働き手の形（一枚ごとの作業場・自分で押す）を 4 人で入れる物（紙 1923）

本物の二台の `~/.claude`・settings.json・hook・見張り・予定表は**この紙では一つも変えていない**（読んだだけ。試しは全部 `%TEMP%` の写しの家と写しの倉）。
画面と本体は変えていないので、版の番号は上げていない。

## 置いた物
| ファイル | 中身 |
|---|---|
| `ato/nidaime-shigoto.ps1` | `w1912-haru/ato/` の形に、台の決め打ちを一つの設定から読む直しと、番号の無い紙の印（kami-in）を足した物 |
| `ato/nidaime-iki.ps1` | 同じく `omosa-kazoe.js --dai` を設定から |
| `ato/sagyouba.ps1` | 同じく枝の頭（`nidaime/w`）を設定から |
| `ato/hataraki-dai.ps1`（新しい） | 設定 `~/.claude/hataraki-dai.json` を読む一本。**無ければ二代目の今の値**（二代目は置かなくても今のまま） |
| `ato/kami-in.js`（新しい） | 番号の無い紙を一台だけが取る印（する事 2） |
| `ato/push-mine.ps1`・`ato/omosa-kazoe.js` | `w1912-haru/ato/` と一字も違わない（入れる時に揃えるため並べただけ） |
| `dai-ichidai.json` | 一代目の設定（`~/.claude/hataraki-dai.json` として置く） |
| `tameshi/` | 試しの台本（toriai.js・kire.js・tsunagi.ps1・jou.ps1・hito.ps1・kawari.ps1） |
| `kekka-tameshi.txt` | 試しの出（家の道は `<W>`・`~`） |

### 指紋（SHA256・LF の字。この clone は `core.autocrlf=true` なので、取り出し直すと CRLF になって違って見える。GitHub の raw から取るか CR を抜いて比べる）
| ファイル | 入れる字 | 二代目の今（w1912 の後）から |
|---|---|---|
| nidaime-shigoto.ps1 | `6c14c5216145c78eef89f1f42f4006944b4e72e1d331af688b874d821553ae78` | `7d612090…` から替わる |
| nidaime-iki.ps1 | `4f23d2754c47a450d3b073695a2a550ee31ca7de86e5b8f99cff2ab2c58c41dc` | `ca917696…` から替わる |
| sagyouba.ps1 | `4c0a778d39cefee86d12a7995e177fbf64c6b0b23775fa0ec3cd7fca10e32084` | `37d2405b…` から替わる |
| hataraki-dai.ps1 | `dce87bd328c303dbd80781c0dd027b73294af56051ab19097a1544f84b99ccb6` | 新しい |
| kami-in.js | `29b3a62736ddd52794bae546bfe01f2d6c2d6d13c9748eacb65426fe9604073c` | 新しい |
| push-mine.ps1 | `d783397e507cb49f7a35a221fd9aa9136798b37443a6150e1b04d9f0db2eca4a` | 同じ |
| omosa-kazoe.js | `4aaf50b74d16e12a959be1c5c58f7dde181b6b805a03cebf4df7244f12b941c6` | 同じ |
| dai-ichidai.json | `df391238f2b25bb6c9c9db30215d4278de95b9999741f2460dbb5d9c790ee245` | 新しい（一代目だけ） |

ps1 は五つとも PowerShell の構文の誤り 0。`nidaime-shigoto.ps1`・`nidaime-iki.ps1`・`sagyouba.ps1`・`hataraki-dai.ps1` は ASCII・LF のまま（5.1 が BOM の無いファイルを ANSI で読むため）。`kami-in.js` は `node --check` 通る。

## 1. 二代目だけの決め打ちと、読み替え（する事 1）
読み替えは全部 `hataraki-dai.ps1` の一か所で、`~/.claude/hataraki-dai.json` から。キーが無い・値の形が違う時は二代目の今の値（試し tsunagi の 3・4 行目）。

| 決め打ち（ato の中の場所） | 二代目の今 | 読み替え（キー） | 一代目（dai-ichidai.json） |
|---|---|---|---|
| 台の役の止め（`Test-SecondMachine` でなければ exit・role の段） | second の台だけ走る | `dai` と machine-role.txt の組：nidaime↔second・ichidai↔second でない（role.ps1 が無くてよい） | ichidai |
| kakari.js の名乗り（machine-role.txt から nidaime／ichidai） | nidaime | env `KAKARI_ME`＝`dai`（kakari.js・kami-in.js とも） | ichidai |
| 人数（`MaxSlots 8`・`StartSlots 8`・`Get-Sagyouba -N 8`） | 8 | `n`（引数で渡した時は引数が勝つ） | 4 |
| 作業場の置き場（`~\Desktop\mahjong\wt`） | wt\1〜8 | `sgbBase`（家からの道か、まるごとの道） | wt\1〜4 |
| 紙の枝の頭（sagyouba.ps1 `'nidaime/w'`） | nidaime/w<紙> | `edaMae` | ichidai/w<紙> |
| 空きの床（`MEM_YUKA_MB = 1500`） | 1500 | `yukaMB`（nidaime-mem.txt の `yuka=` は今までどおり勝つ） | 1500 |
| 生きている札の置き先（`iki/iki.json`・`iki/iki-log.tsv`・`iki/omosa.json`） | 枝 nidaime の `iki/` | `ikiOki`（手元の `~/.claude/iki/` はそのまま） | 枝 nidaime の `iki-ichidai/`（パネルの読む `iki/` を上書きしない） |
| 見張りの重さ（nidaime-iki.ps1 `--dai 2`） | 2 | `daiNo` | 1 |
| 返りの頭（kekka の `/ machine: second`・4 か所） | second | `machine` | first |
| claude への決まりの頭（`this is the second machine, and it works the SAME as the first machine (w1166)`） | そのまま | `kotoba` | `this is the first machine, as one of its workers (…)` |
| 予定表の名（ClaudeNidaime・台本の中には無い） | ClaudeNidaime | `yotei`（台本は読むだけで登録しない） | ClaudeIchidaiHataraki（下の 5 で登録） |

**替えなかった物（訳）**
- 列：`$Repo`＝koushu-state・`$Branch`＝nidaime の `shigoto/`・`kekka/`。二台とも同じ一つの列から早い者勝ちで取る（紙の決め）。kekka は取った台だけが書く。
- 家の中の名（`nidaime-done.txt`・`nidaime-shigoto.log`・`nidaime-slot-<k>.lock`・`nidaime-run\` ほか）と錠の名（`Local\NidaimeShigotoBook`・`Local\NidaimeSagyouba`）：台ごとの家・台ごとの機械の中の物で、二台の間で重ならない。名を替えると戻し方が増えるだけなので替えない。
- 押しの錠 `Local\ClaudeGitPushGate`：一代目の窓（git-push.ps1）と働き手（push-mine.ps1）が**同じ名である事が要**（する事 3）。
- `$HandanDir`（`~\Desktop\mahjong\koushu-handan`）：二台とも同じ道。一代目ではこれが**窓の clone**なので、作業場が切られている時（`sagyouba.txt` が off・sagyouba.ps1 が無い）は**一代目の働き手は走らない**一行を足した（窓の clone で働き手が書かない）。
- push-mine.ps1 の台の止め：一代目は `Test-SecondMachine` が偽なのでそのまま通る。字は w1912 と同じ。
- kakari.js の「一代目だけ」（ichidaiDake）：一代目の働き手は今のまま取れる（二代目だけが断る）。

## 2. 同じ紙を二台が一緒に取らない形（する事 2）
- 枠の番号がある紙（`w<4桁>-…`）は今までどおり kakari.js（toru-na）の印。番号が無い紙は、今は `Invoke-Claim` が「印無しで取る」だった（二台が同じ紙を同時に取れた）。
- 直し：番号が無い紙は、取る前に `kami-in.js toru <紙の名>` で枝 nidaime の `narabi/kami-in/<紙の名>.json` に印を付ける。**取れたと言えるのは一台だけ**：
  - 無い所へ sha を付けずに PUT（もう在れば 422）・在る所は読んだ sha を付けて PUT（その間に書かれていれば 409）。どちらも GitHub の contents API が「書けたのは一つだけ」を持つ（kakari.js の ghStore と同じ前提）。書けた後にもう一度読み、自分の印（nonce）かを見てから「取れた」と言う。
  - 印の中身 `{v,kami,dai,at,kire,nonce}`。返した紙（Give-Back）は自分の印だけを `free` に書き替える（消さない）。
  - kami-in.js が答えない（gh が落ちた・切れた）時は**取らない**（次の回でもう一度）。kami-in.js が無い家は前と同じ（取る・記録に一行）。
- **印を付けた台が止まった時に戻る刻**：`at + 5400 秒`（90 分）。働き手の一回は 70 分で自分を切り、予定の仕事の上限は 75 分（ClaudeNidaime の PT1H15M）なので、生きている回が印を失う事は無い長さ。同じ台は刻に関わらず取り直せる（nidaime-done.txt の取り直しの道）。
- 試し（写しの置き場＝kakari.js の dirStore と同じ「書く時に錠の中で sha を比べる」）：
  - toriai.js：二台 × 4 人が同じ 20 枚を同時に取り合う（台の中は nidaime-run と同じ CreateNew の印、そのあと kami-in）。読んでから書くまでの間 0・0・30・80・150 ms の 5 回。**二重に取った数は 5 回とも 0**、誰も取らなかった紙 0、印の台と取った人が全部合う。ぶつかり（書けなかった PUT）は 0・0・4・7・7 回＝本当に取り合いが起きた上での 0。
  - kire.js：止まった台の印は 5399 秒では取れず、5401 秒で取れる・同じ台は取り直せる・人の印は返せない・返した印は取れる・印のファイルは残る（10 通り全部思った通り）。
  - tsunagi.ps1：直した `nidaime-shigoto.ps1` から `Invoke-KamiIn` を構文の木で取り出して回す（台本そのものは走らせない）。一代目が取る→二代目は断られる→一代目が返す→二代目が取れる・kami-in.js が無ければ前と同じ。設定の読み（無い・一代目・形の違う値・壊れた JSON）と台の止め（6 通り）も（12 通り全部思った通り）。
- 回していない物：本物の GitHub での取り合い（本物の枝に試しの commit を積むので、紙の「写しで」に合わせて回していない）。GitHub の側の一台だけは API の前提に頼っている。

## 3. 窓の押しと働き手の押しが同じ錠で重ならない（する事 3）
- 字で見た：`git-push.ps1`（Git-CommitPush・koushu-handan への押し）は `Local\ClaudeGitPushGate`、`push-mine.ps1` も `Local\ClaudeGitPushGate`、`sagyouba.ps1` の fetch も同じ名。koushu-state への押しだけ `Local\ClaudeGitPushGateState`（別の置き場・紙 76 の決め）。
- 試し jou.ps1：この台の `git-push.ps1` と `ato/push-mine.ps1` を写しの家に写し、錠の名を両方とも試しの名に替え（本物の錠は持たない）、家の道を写しの家に向け、子を `USERPROFILE`＝写しの家で走らせた（git-push.ps1 は `~\.claude\push-stuck.txt` を書くため）。写しの倉の受け手の pre-receive（`--no-verify` でも走る）が「入った・1 秒・出た」を書く。窓（main へ git-push.ps1）と働き手（別の枝へ push-mine.ps1）が同時に 4 回ずつ押す。
  - **一つの錠：窓 4・働き手 4 が受け手に入り、同時に入った数 0**（いちばん多い時で 1）。本物の `push-stuck.txt`・`git-push.log` は前後で同じ。
  - 見比べ（`-Kagami`：窓の写しの錠の名から `\` を落とした＝git-push.ps1 の注意書きの取り違え）：2 回ずつで**同時に入った数 1**（いちばん多い時で 2）。数え方が重なりを見つけられる事を見た。
- 気を付ける所（README の 5 に書いた）：`Local\` の錠は Windows のログオンの席ごと。窓（本人の席）と予定の仕事が同じ錠を分けるには、予定の仕事を **Interactive（ログオンしている時だけ）** で登録する。ClaudeNidaime も Interactive（読んで確かめた）。「ログオンしていなくても走る」で登録すると席 0 で走り、窓と別の錠になる。
- 一代目の `git-push.ps1` はこの台で読めないので、この台（二代目）の `git-push.ps1` で回した。錠の行（326 行あたり）が同じかを一代目の窓が 5 の手順で見る。

## 4. 4 枚同時を二回・途中で切られる・書きかけが残る（する事 4）
試し kawari.ps1 ＋ hito.ps1：写しの家（`sagyouba.ps1`・`push-mine.ps1` の錠の名を試しの名に・`git-heavy.sh`）と、写しの倉（bare の origin と、`koushu-handan` という名の clone）。一人＝`nidaime-shigoto.ps1` が作業場でする手順と同じ（`Get-Sagyouba -N 4` → `Start-SagyoubaEda`（枝 `ichidai/w<紙>`）→ `sparse-checkout add` → 書いて commit → `push-mine.ps1`（作業場：fetch・origin/main を取り込み・HEAD:main）→ `Exit-Sagyouba`）。claude の代わりは手順そのもの（偽の claude は使っていない）。

| 回 | 4 人 | 出来 |
|---|---|---|
| 1 | ふつう 4 枚同時 | 3 枚が main へ。4 枚目は錠を 60 秒（試しに付けた上限）待って取れず `exit 2`＝押さずに枝 `ichidai/wk1-d` に残った（本物の push-mine は 600 秒待つ。この後は試しも 300 秒にした） |
| 2 | ふつう 4 枚同時（場所 1〜4 を使い直し） | 4 枚とも main へ（rebase で取り込んで押した行が出た） |
| 3 | 切る（commit の後・押す前に落ちる）／押しの中で殺す（push-mine を 1.5 秒で子ごと taskkill）／書きかけ（書いて commit せずに落ちる）／ふつう | ふつうの 1 枚が main へ。切った 2 枚は commit が枝に残り、場所は clean なので次の回に使い直された。書きかけの場所（3）は `git status` に 1 行のまま**使われずに残った** |
| 4 | 3 回目の 3 枚の取り直し＋新しい 1 枚 | 取り直しの 3 枚は新しい枝（`…-<刻>`・前の枝は残る）で main へ。新しい 1 枚は「4 つの場所のどれも空いていない」（場所 3 が書きかけ）で何も変えずに終わった（本物では紙を返し、次の回で取る） |

**数え：変えた物 15・main に在る 11・枝にだけ在る 3・場所の書きかけ 1・失った物 0**（印の字を origin/main の記録・clone の全部の枝と reflog・場所のファイルから探した）。main の元のファイル 4 つも全部残った。場所 1・2・4 は印 `free`・status 0、場所 3 は書きかけのまま。
- 押しの中で殺した回は、殺した時に push-mine が錠を待っていた所だった（出の字が空）。rebase の途中で切れた形は、この回では起きていない（sagyouba.ps1 は rebase の跡の残る場所を使わない決めで、紙 1905・1911 の試しが見ている）。
- 回していない物：`nidaime-shigoto.ps1` の回し手（pool）ごと偽の claude で 4 枚を回す形。ここでは一人の手順（作業場・押し）を同じ台本の関数で回し、取る所（kami-in）は 2 の tsunagi で回した。

## 5. 一代目の窓が自分で入れる手順（する事 5）
すべて一代目の窓が、本人の手なしで打てる物（予定表の登録だけ、見張りに断られたら下の「本人の手」へ）。紙が走っていない時に。

### 5-0. 前に見る（一つでも違えば入れない）
1. `~/.claude/machine-role.txt` の一語目が `second` でない（無くてよい）。
2. `node`・`gh`（ログイン済み）・`git` が在る。`~/.claude/` に `kakari.js`・`jou.js`・`secret-gate.js`・`git-heavy.sh`・`run-hidden.vbs` が在る（git-heavy.sh は handle64 を使う）。
3. `~/.claude/git-push.ps1` の錠の行が `$gateName = 'Local\ClaudeGitPushGate'`（`Select-String -SimpleMatch "'Local\ClaudeGitPushGate'"` で 1 行以上）。
4. `~/.claude/push-mine.ps1` の SHA256（CR を抜いた字）が `d783397e…`（w1912 と同じ）か `c32870c2…`／`79b9a693…`（その前の形）。**それ以外なら push-mine.ps1 は替えずに止め**、指紋を本人に出す（一代目だけの直しが入っているかもしれないため）。
5. `~/Desktop/mahjong/koushu-handan` が clone で、`git -C … config core.hooksPath` が `.githooks`。`~/Desktop/mahjong/wt\1`〜`4` が無いか、在ればこの clone の worktree（sagyouba.ps1 が無い所は作る・在って違う物は使わない）。
6. 空きが 1500MB より多い時に。

### 5-1. 写し
`~\.claude\backup-w1923-<yyyyMMddHHmm>\` に、在る物だけ `nidaime-shigoto.ps1`・`nidaime-iki.ps1`・`sagyouba.ps1`・`push-mine.ps1`・`omosa-kazoe.js`・`hataraki-dai.ps1`・`kami-in.js`・`hataraki-dai.json` を写し、`shimon.tsv`（名と SHA256・無かった物は「(無い)」）を書く。

### 5-2. 置く物と指紋
この紙の commit の `w1923-ichi/ato/` の七つを GitHub の raw（LF）で取り、上の「入れる字」と全部合うのを見てから `~\.claude\` に置く。`w1923-ichi/dai-ichidai.json` を `~\.claude\hataraki-dai.json` として置く（`df391238…`）。一つでも合わなければ何も置かない。置いた後にもう一度七つと json の SHA256 を見る。ps1 は `[System.Management.Automation.Language.Parser]::ParseFile` で誤り 0、`node --check kami-in.js`。

### 5-3. 一度だけ回して見る（予定表の前・待たない）
```
Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"' + $env:USERPROFILE + '\.claude\nidaime-shigoto.ps1"'))
```
（一回は 70 分で自分を切る。残りが 480 秒を切ると紙を取らないので `-RunMaxSec` で短くしない。）数分おいて `~\.claude\nidaime-shigoto.log` の終わりに、紙があれば `w1905: work place …\wt\<n>`・`kami-in toru …`（番号の無い紙）か `claim helper: frame …`（番号の紙）が出る。待つ紙が無ければ人を出さずに終わる。`exit 0` で何も書かずに終わった時は 5-0 の 1（台の組）か、作業場が切られている（`sagyouba.txt`）。

### 5-4. 予定表の登録（ClaudeNidaime と同じ形）
```
$a = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\wscript.exe" -Argument ('//B //Nologo "' + $env:USERPROFILE + '\.claude\run-hidden.vbs" "' + $env:WINDIR + '\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "' + $env:USERPROFILE + '\.claude\nidaime-shigoto.ps1"')
$t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 3)
$s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1 -Minutes 15) -StartWhenAvailable
$p = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive
Register-ScheduledTask -TaskName 'ClaudeIchidaiHataraki' -Action $a -Trigger $t -Settings $s -Principal $p
```
- **Interactive で**（する事 3：窓と同じ席でないと `Local\ClaudeGitPushGate` が別の錠になる）。登録の後に `(Get-ScheduledTask ClaudeIchidaiHataraki).Principal.LogonType` が `Interactive`。
- claude の道が `~\.local\bin\claude.exe` でない台は、`-File …nidaime-shigoto.ps1` の後ろに `-ClaudeExe "<道>"` を足す。

### 5-5. 止め方（軽い順）
1. 新しい人を出さない：`Disable-ScheduledTask -TaskName ClaudeIchidaiHataraki`（走っている回は終わりまで行く）。
2. 作業場だけ止める：`~\.claude\sagyouba.txt` の一行目を `off` → **一代目では働き手は走らなくなる**（窓の clone で書かないため）。
3. 走っている回を止める：その回の `nidaime-shigoto.lock` の pid を止める（紙の名は nidaime-done.txt から外れ、次に取り直される）。

### 5-6. 戻し方
1. 5-5 の 1。`Unregister-ScheduledTask -TaskName ClaudeIchidaiHataraki -Confirm:$false`。
2. `~\.claude\hataraki-dai.json` を `hataraki-dai.json.off` に名を替える（消さない）。json が無いと設定は二代目の値になり、一代目では台の組が合わずに `exit 0`（何もしない）。
3. 字まで戻す時は `backup-w1923-<刻>\` の物を `~\.claude\` へ写す（`shimon.tsv` の字に戻ったかを見る）。前に無かった物（kami-in.js・hataraki-dai.ps1 ほか）は残してよい（窓の台本は読まない）。
4. 作業場 `wt\1`〜`4`・枝 `ichidai/w*`・枝 nidaime の `narabi/kami-in/`・`iki-ichidai/` は残す（消す・reset・clean はしない）。

### 本人の手が要る所
- 予定表の登録（5-4）が見張りの安全の断りに当たった時だけ：本人がその四行を貼る（Interactive・ClaudeNidaime と同じ形）。
- 5-0 の 4 で push-mine.ps1 の指紋が知らない形だった時：替えてよいかを本人が決める。
- gh がログインしていない時（本人のログイン）。

## 二代目に入れる時（この紙ではしない・メモ）
二代目は `hataraki-dai.json` を置かなくても今のまま（試し tsunagi の 1 行目）。入れるのは shigoto・iki・sagyouba の三つと新しい二つ（push-mine・omosa は同じ字）。番号の無い紙に印が付くのは、二台とも新しい形になってから効く（片方だけでは、古い側は印を見ない）。**二代目にも同じ時に入れる事**。

## 残り
1. 一代目に入れる（5 の手順・一代目の窓が打つ）。この紙では入れていない。
2. 二代目に同じ七つを入れる（別の紙で）。番号の無い紙の印は二台とも新しい形になって初めて効く。
3. 本物の GitHub での取り合いは回していない（2 の終わり）。
4. 回し手（pool）ごとの 4 枚の試し（4 の終わり）。
- 試しで見つけた事：作業場から押す時、取り込み（rebase）の前の git-heavy.sh（handle64 で掴みを見る）がこの台で 1 回 25〜30 秒かかり、4 人が続けて押すと最後の人は錠を 60 秒以上待った。push-mine.ps1 の待ちの上限 600 秒の中には収まる。
