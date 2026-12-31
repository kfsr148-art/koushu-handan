# w2002-ichi：一代目で四人の働き手を起こす台本を、今の二代目と同じ字で入れる物（紙 2002）

本体・画面・パネルは変えていないので、版は上げていない。本物の二台の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（この台＝二代目の `~/.claude` の字は、今の二代目の字を知るためと、試しの写しの家を作るために読んだだけ）。試しは全部 `%TEMP%` の写しの家・写しの倉・写しの列で回した。

（置き場の訳：`git sparse-checkout add` は、この作業場の `info/sparse-checkout.lock`（06:09 の古い錠・紙 1988・2001 と同じ）で断られた。錠は消さず、`git add --sparse` で `w2002-ichi/` に置いた。読むだけの `w1988-ichi`・`w1993-matome` は `git show HEAD:` で読んだ。）

## 1 働き手が要る台本（する事 1・`nidaime-shigoto.ps1` から辿った物）

二代目の今の字（この台の `~/.claude` の CR を抜いた SHA256）は、倉の `w1993-matome/ato`（shigoto `0cd24d69`・iki `0a3ff4ce`・kensan `93f1d020`・kami-matsu `eba81d5f`）と `w1945-haru/ato`（hataraki-dai.ps1 `0bed3128`・sagyouba `5d89ea48`・kami-in `29b3a627`・omosa-kazoe `2f18de83`）と一字も違わなかった。

| 物 | 誰が呼ぶ | 一代目へ | 入れる字 |
|---|---|---|---|
| `nidaime-shigoto.ps1` | 予定表（回し手・働き手とも同じ台本） | **置く** | `w2002-ichi/ato`・`aab9d16c…`（二代目の `0cd24d69` に Test-Yuzuri の 30 行を足しただけ・下の 3） |
| `hataraki-dai.ps1` | shigoto・iki（台の設定を読む一か所） | **置く** | `w2002-ichi/ato`・`67dd34c0…`（二代目の `0bed3128` に `yuzuruSec` の読み 3 行を足しただけ） |
| `sagyouba.ps1` | shigoto（一枚ごとの作業場） | **置く** | 二代目と同じ `5d89ea48…`（`w1945-haru/ato`） |
| `kami-in.js` | shigoto（番号の無い紙・列に無い紙の印） | **置く** | 二代目と同じ `29b3a627…`（`w1945-haru/ato`） |
| `kami-matsu.js` | shigoto（紙の頭の「触」「続」） | **置く** | 二代目と同じ `eba81d5f…`（`w1993-matome/ato`） |
| `kensan.js` | shigoto（返りの確かめの一行を走らせ直す） | **置く** | 二代目と同じ `93f1d020…`（`w1993-matome/ato`） |
| `nidaime-iki.ps1` | shigoto（生きている札・omosa-kazoe を起こす） | **置く** | 二代目と同じ `0a3ff4ce…`（`w1993-matome/ato`） |
| `hataraki-dai.json` | hataraki-dai.ps1 | **置く**（n は今の値のまま） | `w2002-ichi/dai-ichidai.json`・`e67ffa60…`（`w1923-ichi` の字に `"yuzuruSec": 600,` の一行を足した物）。**二台の違いはこの設定だけ**（二代目は置かない＝既定の 12 人・yuzuruSec 0） |
| `push-mine.ps1`・`omosa-kazoe.js`・`kumo-set.ps1`・`block-wait.js` | shigoto の決まりの行・iki・窓 | 替えない（ireru28 の後の字か見る） | `455c31bc`・`97c697d1`・`534e34bc`・`176d35b9`（一代目だけの直しを持つ字・紙 1999） |
| `git-push.ps1`・`git-heavy.sh` | 窓の押し・sagyouba と push-mine | 替えない（字を見る） | `8e033e18`・`f50a6d18` |
| `kakari.js` | shigoto（ima・toru-na・toru-bubun）・push-mine（oseru） | 替えない（在るのと、`toru-na`・`oseru`・`ima`・`KAKARI_ME` の字を見る） | 一代目の今の字 |
| `jou.js`・`secret-gate.js`・`run-hidden.vbs` | kakari の oshita・push-mine・予定表 | 替えない（在るのを見る） | 一代目の今の字 |
| `claude.exe`・node・gh・git | shigoto | 在るのを見る（claude は `-ClaudeExe` で道を替えられる） | — |
| `role.ps1`・`nidaime-mihari.ps1`・`sagyouba.txt`・`nidaime-heiretsu.txt`・`iki\IkiPar.dll` ほか | shigoto・iki | 要らない（無ければ一代目の形で動く・台本が作る） | — |

紙の取り方と印の形が二台で合う所：番号の紙は kakari.js の列の印（`toru-na`）、番号の無い紙と列に無い紙は kami-in.js の印（枝 nidaime の `narabi/kami-in/`）、触・続は kami-matsu.js の印。三つとも二台で同じ字（kakari.js は一代目の今の字を使う・KAKARI_ME＝`ichidai` は hataraki-dai.json の `dai` から）。

## 2 入れる台本 `ireru29.ps1`（する事 2・`w1988-ichi/ireru28.ps1` と同じ作り）

- **受ける家**：ireru28 の後の家だけ。push-mine・omosa-kazoe・kumo-set・block-wait が ireru28 の後の字、`hataraki-dai.json` が ireru28 の字（n=1〜4）かこの台本の後の字。働き手の台本七つは「無い」か、紙 1923・1945・1993 の知っている字か、後の字。どれか一つでも知らない字なら**何も変えない**（指紋を書いて rc 1）。
- 要る物（`kakari.js`・`jou.js`・`secret-gate.js`・`run-hidden.vbs`・claude・gh・git・node）が無ければ、**名を書いて止まる**。machine-role.txt が second・clone の hooksPath が .githooks でない時も止まる。
- 紙の走り（`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock` の生きた pid）と押しの錠が空くのを 10 秒おきに 60 分まで待ち、空いた所から終わりまで押しの錠を持つ。
- 写し二つ（`~\.claude\backup-w2002-<刻>\`＋`shimon.tsv`・`%TEMP%\ireru29-<刻>\mae\`）を取ってから、一時の名で書いて一度に入れ替える。台本七つの字と構文（ps1 は ParseFile・js は `node --check`）が全部合った後にだけ `hataraki-dai.json` を置く。
- **途中で落ちたら全部戻す**：前に在った物は写しの字へ、前に無かった物は**消さずに** `backup-w2002-<刻>\atokara\` へ移す（家の中に新しい回し手を残さない）。
- `-Modosu`：一番新しい `backup-w2002-<刻>\` の形へ戻す（前に無かった物は `backup-w2002-modosu-<刻>\atokara\` へ移す）。知らない字が在れば何も変えない。
- `-Ninzuu 1〜4`：渡さなければ今の json の n のまま（ireru28 で決めた人数を替えない）。
- settings.json・.claude.json・kakari.js・許し・予定表・Defender は触らない。ファイルは消さない。結果は `~\.claude\ireru29.log` と、`-Commit` の時は koushu-state 枝 nidaime の `kekka/w2002-ireru29.md`。

一代目の窓が打つ一行（`<commit>` は `w2002-ichi/ireru29.ps1` が在る main の commit）：

```
$f = Join-Path $env:TEMP 'ireru29.ps1'; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/80931bebdaf593a74ad12fb0c6401d6816ff82d2/w2002-ichi/ireru29.ps1' -OutFile $f; powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit 80931bebdaf593a74ad12fb0c6401d6816ff82d2
```

## 3 一代目が取りすぎない形（する事 3）

今の台本に「二代目に空きが在れば一代目は待つ」働きは**無かった**（kakari.js の `ichidaiDake` は逆向き＝一代目だけの枠、IKI_KIRE は止まった台の印を外す働き、kami-in の `hoka` は相手の印のある紙を飛ばすだけ）。なので足した。

- 分かれ道：(ア) 二代目の生きている札（`iki/iki.json`）から空きの数を読む／(イ) 紙が列に出てから一代目が見た刻を数え、`yuzuruSec` の間は二代目に譲る。**(イ) を取った**：二代目は空きが在れば次の回り（数分）で取るので、一代目の所まで残った紙は「二代目が止まっているか埋まっている」紙だけになる。札の形や GitHub の読みを一つも増やさず、二代目が止まっている時も同じ一つの決めで取れる。(ア) は札が 30 分古いと読めず、札の形が変わると止まる。
- 字（`nidaime-shigoto.ps1` の `Test-Yuzuri`・取りの手伝い `Invoke-Claim` の頭で呼ぶ）：`yuzuruSec`＞0 の台は、その紙を初めて見た刻を `~\.claude\nidaime-yuzuri.tsv` に一行書き、そこから `yuzuruSec` 秒たつまで取らない（`left to the other machine` の一行・取りの数は使わない＝相手の印の紙と同じ「見送り」）。過ぎたら取りに行く（その時はもう kakari・kami-in の印を通すので、二代目が先に取っていれば二重にはならない）。自分の取り直し（retake）は譲らない。刻が書けない時は取る（ずっと待たない）。
- 一代目の設定は `"yuzuruSec": 600`（10 分＝二代目の回り 3 分の三つ分より長い）。二代目は鍵を持たない＝0＝**前と同じ働き**。

## 4 試し（する事 4）

### 4-1 入れる台本を一代目の家の写しで（`tameshi/ireru29-tameshi.sh`・出は `tameshi/kekka-ireru29.txt`・**17 通り全部 OK**）
家の写し＝ireru28 の後の一代目の家（`w1988-ichi/ato` の四つ・`w1988-ichi/moto/git-push.ps1`・`w1923-ichi/dai-ichidai.json`（n=4）を CRLF にした字・`w1946-ichi/ato/git-heavy.sh`・kakari.js ほか四つは本物の字の写し・machine-role.txt は first）。働き手の台本が無い家（A）と、紙 1923 の五つが在る家（B）。元は倉の LF の字（`-Src`）・押しの錠は試しの名・kekka は上げない。

| 形 | 結果 |
|---|---|
| 入る（A）／入る（B） | rc 0・八つとも後の字（人数は json の 4 のまま）・A と B は同じ字になる |
| 二度入れる | rc 0「もう入っている」・家の頭のファイルが一バイトも変わらない |
| 人数 3（`-Ninzuu 3`） | rc 0・置いた 1（json の n だけ 3） |
| 入る→戻す・二度戻す | 家の頭のファイルが入れる前と一バイトも違わない（CRLF のまま）・前に無かった七つは `backup-w2002-modosu-<刻>\atokara\` へ移した（消していない）・二度目は「もう戻っている」 |
| 指紋違い（替える物 sagyouba.ps1 に一字）／替えない物の指紋違い（push-mine.ps1 が ireru28 の前の字）／元の指紋違い（kensan.js） | rc 1・何も変えない |
| 要る物が無い（kakari.js）／ireru28 の前の家（json が無い）／二代目の台（machine-role.txt が second） | rc 1・名を書いて止まる（「kakari.js が無い」ほか）・何も変えない |
| 途中で落ちる（三つ目・`-Otosu naka`）／置いた後に shigoto の字が崩れる（`-Otosu ato`）／json を置く所で落ちる（`-Otosu json`） | rc 1・家の頭のファイルが一バイトも違わない（前に無かった物は家に残らない） |
| 紙の走りが終わるのを待ってから入る | rc 0・2 秒待ってから入った |
| 戻す時に知らない字が在る（kensan.js に一字） | rc 1・何も変えない |

- 試しで見つけて直した物：PowerShell は名の大小を分けないので、台本の中の `$script:ninzuu` が引数の `-Ninzuu` を 4 で上書きしていた（人数 3 が「もう入っている」になった）。名を `$script:hitoN` に替えた。試しの台本の側の終わりの番号の読み違い（`$(…)` の中の PIPESTATUS）も直した。上の 17 通りは直した後の一回。

### 4-2 一枚を取って仕上げる・16 人同時で二回・二代目に空きが在る／止まっている（`tameshi/tameshi29-too.ps1`・出は `tameshi/kekka-too29.txt`）
- 形（`w1945-haru/tameshi/tameshi23-too.ps1` の形）：一代目の Root＝4-1 と同じ ireru28 の後の家に **ireru29.ps1 -Src で入れた家そのもの**（入った字 shigoto `aab9d16c`・hataraki-dai `67dd34c0`）。二代目の Root＝この台の `~/.claude` の今の字の写し（shigoto `0cd24d69`・hataraki-dai `0bed3128`・json 無し＝12 人）。同じ紙の列（写しの枝）・同じ係の置き場（kakari・kami-in の写しの置き場）・同じ仮の倉。回し手 `nidaime-shigoto.ps1` そのものを回し、偽の claude（`tameshi23-claude.ps1`）が眠ってから作業場に変更を一つ作って仮の倉の main へ押す。予定表の代わりに、回りが終わると 3 秒おいて同じ台の回りを起こし直す（本物は 3 分おき）。
- 試しの間だけ一代目の `yuzuruSec` を 600 から 20 に縮めた（入った json の一行だけ）。錠の名は全部試しの名。長い走りは `local-run.ps1`（`tameshi/hashiru29-too.sh`）と `kumo-set.ps1 -State waiting`（`local:` の終わりの印）で切り離した。

| 回 | 人 | 結果 |
|---|---|---|
| juuroku 一回目（紙 16 枚・NEMURU 90 秒） | 二代目 12＋一代目 4 | **OK**・16 枚とも済み・**二重に取った紙 0・失った変更 0**（仮の倉の main の kawari 16）・kekka の machine は first 4・second 12・枝 ichidai/w 4・nidaime/w 12・回りの頭は 12 人と 4 人・277 秒 |
| juuroku 二回目（同じ形） | 二代目 12＋一代目 4 | **OK**・同上（二重 0・失った 0・main の kawari 16・first 4・second 12）・271 秒。取った順は二代目の 12 枚目（14:46:12）の後に一代目の 1 枚目（14:46:25） |
| aki（紙 6 枚・NEMURU 30 秒・二代目に空きが在る） | 二代目 12＋一代目 4 | **OK**・6 枚とも二代目が取って済み・**一代目は 1 枚も取らずに待った**・二重 0・失った 0・137 秒 |
| tomari（紙 4 枚・二代目は起こさない＝止まっている） | 一代目 4 | **OK**・一代目が待った後（初めの 1 枚は見てから 22 秒）に 4 枚とも取って済み・二重 0・失った 0（main の kawari 4）・kekka の machine は first 4 |

- tomari・aki の一回目（14:36・14:39）は数が上と同じ形で合っていたのに NG と出た。訳は試しの台本の取り違え（$N と $n が同じ名＝PowerShell は名の大小を分けない・回りの頭の「max 12/4」を読めなかった）。名を替えて二回とも回し直した（上の表は回し直した方・一回目の出も kekka-too29.txt に残した）。

### 4-3 無駄（同）
| 回 | 一代目が待った回数（`left to the other machine` の行） | 一代目が初めに取るまで（その紙を初めに見てから） | 取り合いで書けなかった印 |
|---|---|---|---|
| juuroku 一回目 | 64 | 65 秒 | kami-in で相手（二代目）の印に当たって見送った 46・同じ台の中の CreateNew の取り合い（claim lost）2・書けなかった PUT（`"ok":false`）0・二代目は 0 |
| juuroku 二回目 | 64 | 62 秒 | 見送った 47・claim lost 1・書けなかった PUT 0・二代目は 0 |
| aki | 30（二代目が 6 枚とも持っていく間ずっと譲った） | 取らない | 見送った 59（譲りの 20 秒が過ぎた後、二代目が持っている紙に当たった）・claim lost 4・書けなかった PUT 0 |
| tomari | 24 | 22 秒 | 0・0・0 |

- 一代目が待った回数は、一代目の 4 人がそれぞれ紙を一枚ずつ見るたびの一行（4 人 × 紙の数 × 回り）なので多く見える。中身は「見送った」だけで、その紙では kakari・kami-in・claude を起こしていない（Test-Yuzuri は取りの手伝いの一番頭）。

## 5 予定表の登録（する事 5・登録はしていない）

本人が一代目の PowerShell に**一回だけ**貼る一行（`w1923-ichi/README.md` 5-4 と同じ形・Interactive＝窓と同じ席で押しの錠を分ける）。ireru29 が「入れた」か「もう入っている」と言った後に。見込みは 12-31 17:00〜18:00 ごろ。

```
$a = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\wscript.exe" -Argument ('//B //Nologo "' + $env:USERPROFILE + '\.claude\run-hidden.vbs" "' + $env:WINDIR + '\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "' + $env:USERPROFILE + '\.claude\nidaime-shigoto.ps1"'); $t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 3); $s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1 -Minutes 15) -StartWhenAvailable; $p = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive; Register-ScheduledTask -TaskName 'ClaudeIchidaiHataraki' -Action $a -Trigger $t -Settings $s -Principal $p
```

止める一行（新しい人を出さない・走っている回は終わりまで行く）：

```
Disable-ScheduledTask -TaskName 'ClaudeIchidaiHataraki'
```

- 見る所：`(Get-ScheduledTask ClaudeIchidaiHataraki).Principal.LogonType` が `Interactive`。数分後に `~\.claude\nidaime-shigoto.log` に `pool:` の行、紙があれば `w2002 yuzuri:` の行（二代目が動いていればほとんど `left to the other machine`）。
- claude が `~\.local\bin\claude.exe` でない台は、`-File …nidaime-shigoto.ps1"` の後ろに ` -ClaudeExe "<道>"` を足す（ireru29 も同じ `-ClaudeExe`）。
- 全部止めて戻す：止める一行 → `Unregister-ScheduledTask -TaskName ClaudeIchidaiHataraki -Confirm:$false` → ireru29 の一行の終わりに ` -Modosu`。

## 残り
1. 本物の一代目には入れていない（この台は二代目）。入れるのは一代目の窓が 2 の一行を打つ時、予定表は本人が 5 の一行を一回貼る時（17:00〜18:00 ごろの見込み）。
2. 二代目の今の字（shigoto `0cd24d69`・hataraki-dai `0bed3128`）と、この紙の字（`aab9d16c`・`67dd34c0`）の違いは `sabun/` の 2 つの差分（足した行だけ・消した行 0）。二代目では `yuzuruSec` が 0 なので働きは変わらない。二代目の `~/.claude` にも同じ字を入れるのは別の紙（この紙は本物の二代目の家を触らない）。
3. 本物の GitHub（枝 nidaime の kami-in・列）での取り合いと、`yuzuruSec` 600（10 分）のままの待ちは回していない（試しは写しの置き場・20 秒）。

---

# 紙 2003：一代目を四人にする物を、本人が一回貼るだけで全部入る形にまとめる（`ireru30.ps1`）

本体・画面・パネルは変えていないので、版は上げていない。本物の二台の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（試しは全部 `%TEMP%` の写しの家と、予定表の代わりの控えの置き場）。

## 7 まとめた台本 `ireru30.ps1`（する事 1・2）

- 順：-Commit の版から `w1988-ichi/ireru28.ps1`（`f1bc11fc…`）と `w2002-ichi/ireru29.ps1`（`dc08a867…`・紙 2008 で替えた字。紙 2003 の時は `47fa59fb…`）を取って CR を抜いた SHA256 を比べる（違えば何も呼ばない）→ **ireru28** → **ireru29** → 二つとも「入れた」か「もう入っている」（終わりの番号 0）の時だけ **予定表 `ClaudeIchidaiHataraki`** を登録（5 の一行と同じ形・3 分おき・Interactive・IgnoreNew・1 時間 15 分）。**もう在れば触らない**（状態だけ書く。止まっていれば Enable の一行を出す）。
- どこかで止まればそこで終わり、終わりの一行の［…］に「ireru28：入った／入っていない・ireru29：…・予定表：…」を全部出す。前に入った物は戻さない（ireru28 だけ入った家は、働き手の台本が無いので今の窓のまま動く）。
- 四つがもう ireru28 の後の字で hataraki-dai.json も在る家では ireru28 を呼ばない（ireru29 の後の json は ireru28 から見ると知らない字なので、呼ぶと二度目で止まる）。
- `-Modosu`：逆の順。予定表を**止める**（Disable・消さない）→ ireru29 -Modosu → ireru28 -Modosu。入れた時の写しが無い方は飛ばす。予定表を止められなければ何も戻さない。
- 終わりの番号：0 全部入った／1 ireru28・ireru29 か前の確かめで止まった／2 二つは入ったが予定表に登録できなかった。
- `-Ie` を既定の家から替えた時は `-YoteiMane`（予定表の代わりの控えの置き場）が無いと止まる（写しの試しで本物の予定表に登録しない）。
- 結果は `~\.claude\ireru30.log` と koushu-state 枝 nidaime の `kekka/w2003-ireru30.md`（ireru28・29 もそれぞれ `w2001-ireru28.md`・`w2002-ireru29.md` を上げる）。

## 8 試し（する事 3・`tameshi/ireru30-tameshi.sh`・出は `tameshi/kekka-ireru30.txt`・**11 通り全部 OK**）

家の写し＝ireru28 の前の一代目の家（`w1988-ichi/moto` の四つと git-push.ps1 を CRLF・git-heavy.sh `f50a6d18`・kakari.js ほか四つは本物の字の写し・machine-role.txt first）。元は倉の HEAD の LF の字（`-Src`）。押しの錠は試しの名。予定表は `-YoteiMane` の控え（本物の `New-ScheduledTask*` で組んだ物の中身を書く）。

| 形 | 結果 |
|---|---|
| 入る | rc 0・十二とも後の字（人数 4）・控えは LogonType Interactive・Interval PT3M・IgnoreNew |
| 二度 | rc 0・ireru28 は呼ばない・ireru29「もう入っている」・予定表「もう在る（触っていない）」・家の頭のファイルも控えも一バイトも変わらない |
| 予定表がもう在る | rc 0・二つは入る・控えは一バイトも変わらない |
| ireru28 で止まる（kumo-set.ps1 に一字） | rc 1・何も変わらない・予定表に登録しない・［ireru28：入っていない・ireru29：入っていない（呼んでいない）・予定表：登録していない］ |
| ireru29 で止まる（run-hidden.vbs が無い） | rc 1・ireru28 の五つは入ったまま・働き手の台本は無い・予定表に登録しない・［ireru28：入った・ireru29：入っていない・予定表：登録していない］ |
| 登録が断られる | rc 2・二つは入ったまま・控えは無い・「登録できなかった（アクセスが拒否されました…）」 |
| ireru29.ps1 の字が違う | rc 1・何も呼ばない |
| 写しの家で -YoteiMane が無い | rc 1・何も呼ばない |
| 戻す | rc 0・予定表 Disabled（消していない）・四つは前の字・前に無かった七つは `backup-w2002-modosu-<刻>\atokara\` へ移した（json は ireru28 の決めどおり残る） |
| 二度戻す | rc 0・「もう止まっている」「もう戻っている」・何も変わらない |
| 戻した後にもう一度入る | rc 0・十二とも後の字・予定表は止まったまま触らない（Enable の一行を出す） |

- 試しで直した物：控えの行を作る `@('a=' + $x, …)` で `,` が `+` より先に結ばれ一行になっていた（括弧で囲んだ）。試しの側の並びの読み違い一つ。前面の時間切れで二つ（kotowaru・modosu）が途中で切れたので、新しい置き場で回し直した（出に両方残した）。
- 16 人同時で二回は紙 2002 の数（4-2：二回とも 16 枚済み・二重 0・失った変更 0）を引く。ireru30 は ireru28・ireru29 の字を一字も替えず、決めた指紋の字をそのまま呼ぶだけなので、入る字は紙 2002 の試しの家と同じ（十二の指紋が 4-1 の「入る」と同じ）。

## 9 本人が一代目の PowerShell に貼る一行（する事 4）

一行の中で台本の SHA256（`9e46658c…`・紙 2008 で替えた字。紙 2003 の時は `a393c951…`）を比べ、合った時だけ走らせる。見込みは 12-31 17:00〜18:00 ごろ。

```
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072; $c = '80931bebdaf593a74ad12fb0c6401d6816ff82d2'; $h = '9e46658cc457178c9d55fa82ddb794e7f42f4d4920ebbab9b05c46e417673934'; $f = Join-Path $env:TEMP 'ireru30.ps1'; Invoke-WebRequest -UseBasicParsing -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $c + '/w2002-ichi/ireru30.ps1') -OutFile $f; if ((Get-FileHash -Algorithm SHA256 -LiteralPath $f).Hash -eq $h) { powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c } else { Write-Host 'ireru30: SHA256 mismatch - not run' }
```

- `80931bebda`（`80931bebdaf593a74ad12fb0c6401d6816ff82d2`）は直した `ireru30.ps1` が在る main の commit（紙 2003 の時は `41fa8db8b`）（ireru28・ireru29 とその元もこの commit から取る）。
- 今の一行（`9e46658c…`・commit `80931bebda`）は、GitHub から取って通していない。枠 1250 では、GitHub が返す `ireru30.ps1` の SHA256 が `9e46658c…` と合うのを curl で見たのと、手元の同じ字の `ireru30.ps1` を `tameshi/ireru30-ninzu.sh` で写しの家に入れ・入れ直したの（2 回とも入った）だけ。
- GitHub から取る通し（12-31 15:19・紙 2003 の字＝`a393c951…`・commit `41fa8db8b` で回した物。今の一行の字ではない）：この一行の `-Commit $c` の後ろに写しの家の引数（`-Ie`・`-Clone`・`-ClaudeExe`・`-LockName`・`-NoKekka`・`-YoteiMane`）だけ足して、ireru28 の前の家の写しで回した。rc 0・`ireru30: 入った（全部入った）［ireru28：入った・ireru29：入った・予定表 ClaudeIchidaiHataraki：登録した（3 分おき・Interactive）］`・十二とも後の字・控えは Interactive・PT3M・IgnoreNew。指紋をわざと違えた時は `ireru30: SHA256 mismatch - not run` で何も走らない（`tameshi/kekka-ireru30.txt` の終わり）。
- 戻す時は、同じ一行の `-Commit $c` の後ろに ` -Modosu`。人数を減らす時は ` -Ninzuu 3`。
- 見る所：終わりの一行が `ireru30: 入った（全部入った）［ireru28：入った・ireru29：入った・予定表 ClaudeIchidaiHataraki：登録した（3 分おき・Interactive）］`。結果は koushu-state 枝 nidaime の `kekka/w2003-ireru30.md`。

### 無駄：本人の貼る回数

| 形 | 貼る物 | 回数 |
|---|---|---|
| 分けた形（紙 2001・2002 のまま） | ireru28 の一行（窓は block-wait.js を替える手で断られる・枠 1249）＋ ireru29 の一行＋予定表の一行（README 5） | 3 |
| まとめた形（この紙） | 9 の一行 | 1 |

## 10 紙 2008（枠 1250 足し2）：二代目と同じ人数の直しを一代目の字にも当てた

- 9 の一行の `$c` は `80931bebdaf593a74ad12fb0c6401d6816ff82d2`（窓が取り込んで差した main の commit・GitHub の字の SHA256 が ireru30 `9e46658c`・ireru29 `dc08a867` で合うのを窓が見た）、`$h` は直した `ireru30.ps1` の SHA256（`9e46658c…`・LF の字のまま押した時の値。押す字が CRLF に替われば値も替わる）。
- 直した物（CR を抜いた SHA256・前 → 後）：
  - `ato/nidaime-shigoto.ps1`：`aab9d16c` → `2bcd6d02`（`w2008-ninzu/sabun/nidaime-shigoto.diff` と同じ足しを当てた。Test-Yuzuri ほか一代目の 29 行の足しはそのまま。差分は `sabun/nidaime-shigoto-w2008.diff`・足した 28 行・替えた 8 行）
  - `ireru29.ps1`：`47fa59fb` → `dc08a867`（後の字の指紋の `nidaime-shigoto.ps1` だけ `2bcd6d02…` に替えた。前の字の指紋＝無い・6c14c521・19e90426・0cd24d69 は替えていない＝一代目の家の今の字は無いまま受ける）
  - `ireru30.ps1`：`a393c951` → `9e46658c`（ireru29 の指紋を `dc08a867…` に替えた。入れて 30 分目の数え（`-Kazoe`）を足した）
- 直した形（二代目と同じ）：働き手は起きた時から自分の一回り（70 分）を持つ（回し手の残りに縛られない）／no-time は回し手を止めない／回の初めは台の n（一代目は 4）から・落ちたらその時に一人減らし、うまく済むごとに一人ずつ戻す／空きが門の下に落ちたら、今走っている数まで下げる（切らない）。床 1,500MB・休みの印・二代目に譲る 600 秒は替えていない。
- 30 分目の数え（足し1）：入った時だけ ireru30 が自分を `-Kazoe` で切り離して起こす（窓は待たない）。30 分目に一回だけ、待つ紙・働く人数・空きを数えて `kekka/w2008-kazoe30-ichidai.md` へ。紙が待ち、空きが起こす線（1,500＋1,000MB）より多いのに、働く人数が n（4）より少なければ `kekka/w2008-ninzu-ihen-ichidai.md` を一回だけ出す。二代目に譲っている間（初めて見てから 600 秒）の紙は待つ紙に数えない。
- 試し（`tameshi/ireru30-ninzu.sh`・一代目の写しの家は %TEMP% の下・本物の一代目の家には入れていない）：入る（shigoto `2bcd6d02`・予定表は写しの控え）OK／二度入れる「もう入っている」OK／数え（30 分を 0 分に縮めた）：一人に絞った時は異変が一回出る OK・四人で働く時は出ない（数えの行は「異変 無し」・異変の kekka は書かれていない。初めに回した時に pid の取り違えで残った 16:01 の異変の kekka が同じ所に在ったので台本の判じは NG と出た・数えの字は 16:04 の物で無し）・待つ紙が全部譲っている間なら出ない OK。
- 四人が続けて起きる回し（I1・I2）：ireru30 で入れた写しの家の字のまま、窓が 16:32〜16:38 に切り離して回した（`w2008-ninzu/tameshi/ninzu12-zenbu.ps1 -IchiIe <ireru30-ninzu.sh の「家：」>`・紙 12・譲る秒は 5 に縮めた）。二回とも **12 / 12 済み・同時の一番 4・二重に取った紙 0・失われた変更 0**・4 人に届くまで 5 秒／18 秒（数は `w2008-ninzu/tameshi/kekka-ninzu12.txt`・結果の行は写しの家の記録から `ninzu12-miru.ps1` で拾った）。
