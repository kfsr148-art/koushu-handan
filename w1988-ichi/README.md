# w1988-ichi：一代目の今の字に合わせて、四人で働く形の入れ物を作り直す（紙 1999・紙 1988 の続き）

本体・画面・パネルは変えていないので、版は上げていない。本物の二台の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（二代目の `~/.claude/push-mine.ps1` は、前の字を取るために読んだだけ）。試しは全部、この紙の置き場の写し（仮の倉・仮の家）で回した。

（置き場の訳：`git sparse-checkout add w1988-ichi` は、この作業場の `info/sparse-checkout.lock`（06:09 の古い錠・git は動いていない・紙 1980 と同じ）で断られた。錠は消さず、`git add --sparse` で `w1988-ichi/` に置いた。紙 2001 も同じ錠で断られ、同じ道で置いた。二代目の `~/.claude/push-mine.ps1` と `git-heavy.sh` は、紙 2001 の 16 人の試しで二代目の家の写しを作るためにも読んだだけ。）

## 1 元の五つの指紋（する事 1）

`moto/shimon.tsv` の五つと、`moto/` の五つの字（CR を抜いた字の SHA256）は**全部合った**：push-mine.ps1 `7979bf37…`・omosa-kazoe.js `86f69e61…`・kumo-set.ps1 `f779c5c2…`・block-wait.js `371ce025…`・git-push.ps1 `8e033e18…`（git-push.ps1 は変えない）。

## 2 作った字（する事 2・3・`ato/`・作る台本 `tameshi/tsukuru.js`）

`tsukuru.js` は、当てる所の字がちょうど一つ当たる時だけ当て、一つでも外れたら何も書かない。

| 物 | 一代目の今（前） | 入れた後 | 当てた物 |
|---|---|---|---|
| `push-mine.ps1` | `7979bf37f3eda52d3943d2811ba67f8354f4efcb37f15f8789b347ea9a9ff321` | `455c31bcf4152014c42483bac939a416d16bc2f9c2254e85d81fa693ad83084c` | 二代目の字（`d783397e`・作業場から押す道〔紙 1905〕と `Invoke-FetchRetry`〔紙 1911〕を持つ）に、一代目だけの直し（枠 1229 の三行・追い越しの付き物の二つの字を除く）を同じ所へ戻した。二代目の字からの差はその三行だけ。一代目の字からの差は、足した二つと、bash・git-heavy の道を作る五行を上へ移した所だけ |
| `omosa-kazoe.js` | `86f69e61092cdb7966cfd789844b3d6364447f35f6d89a2434575e3772e47043` | `97c697d1f06705263ad8d3fa0ad0dc302b51c856c82ffa50846c29e28f8db807` | 紙 1914 の「足した」を数える三か所（`w1912-haru` → `w1945-haru/ato` の差分そのもの）。一代目だけの四つ（block-wait の控えは家の頭・30 秒で切る・.tmp から名替え・大きな記録の途中で切る）は残した |
| `kumo-set.ps1` | `f779c5c28ade7fe66189bf36f1c317f18db5dd370383385064a3771e9408a43d` | `534e34bc57a8cd86c18173a251b4b63dfb21ebdab04a9c1215a920cc95d634ff` | 紙 1927 の `Get-MailToken` の中だけ `$ErrorActionPreference = 'Continue'`（頭書き一行＋一行）。一代目だけの錠ウ・退け・`C:\Users\user` の道・`KUMO_TEST_ROOT` は残した |
| `block-wait.js` | `371ce025f7aa2e163f6edd144cf3ff899411dbde1a270b3fb69184042ae1e244` | `176d35b95db9baf99cabfa03c2db7da8ad80c27db587e5f98f030a0dec497b89` | 紙 1926（紙 1910 の案 A・何も走らせない一手は名前の決めを見ない `hashiranai`）の七か所。置き場は一代目の今の置き場（家の頭・`D = __dirname`）のまま |
| `git-push.ps1` | `8e033e1863fbb0cb764d5f4d9286397762efb184cdb65ffbec788468f57e46bc` | 変えない | — |

**block-wait.js を足すか外すか（README 2-2 の受ける三つの字に 371ce025 は無い）**：`371ce025` は紙 1946 で作った一代目の字（`w1242-ichi` の字＋紙 1914 の秒を足す直し）。2-2 の三つ（`215c4ea5`・`d0cf1563`・`d25228c2`）は二代目の系の字（紙 1801・1804 の止めを持ち、置き場は `hooks-w1166`）。比べた案：(ア) 二代目の `d25228c2` をそのまま置く／(イ) 一代目の字に案 A だけを当てる／(ウ) 替えない。**(イ) を取った**：`w1945-haru/ato` の block-wait の直しのうち一代目に無いのは案 A だけ（秒を足す直しは 371ce025 に入っている）。(ア) は一代目の決め（落ちた時は通す・置き場）まで替え、頼みの外まで広がる。(ウ) は一代目だけ名前の止めすぎが残る。紙 1980 の縮める直し（`04337f48`）は `w1945-haru/ato` に無いので入れていない。

ps1 二つは `ParseFile` で誤り 0、js 二つは `node --check` が通る。

## 3 試し（する事 4・`tameshi/junbi.sh`・`osu.ps1`・`kekka.sh`）

写しの置き場に、仮の倉（bare）・一代目の clone（名 `koushu-handan`）と作業場 4 つ（枝 `ichidai/w9NN`）・二代目の clone と作業場 12・仮の家三つ（`home-ichi`＝後の push-mine・`home-ni`＝二代目の d783397e・`home-mae`＝一代目の今の 7979bf37。git-heavy.sh は一代目の `f50a6d18`）を作った。押しの錠の名は写しの中だけ `Local\ClaudeGitPushGate-w1999t` に替えた（本物の押しの錠に触らない）。`HOME`・`GH_RUN_D` は仮の家に向けた。

| 名 | 結果 |
|---|---|
| 今の形（一代目の今の push-mine で clone の main から一つ押す） | 押せた・錠待ち 0 秒 |
| 4 人（後の push-mine で作業場 4 つから同時に押す）＋窓の押し（同じ錠を 6 秒持つ手を先に起こす）＋作りかけ（wt/1 に commit していない変更と新しいファイル） | wt/1：窓の錠を 1.4 秒待ってから、fetch → 取り込み（rebase --autostash）→ `HEAD:main` へ押せた（`押した commit …（main へ）`）。作りかけは押した後も残った（`M a.txt`・`?? mada-r4.txt`）。wt/2：錠を 55.3 秒待って押せた。wt/3：112.1 秒待って押せた（仮の倉の main に 4 人の変更のうち 3 つ・二重の commit 0）。wt/4：試しの錠待ちの上限（`-WaitSec 120`・本物の既定は 600）を越えて押さずに 2 で終わった（commit は枝に残る＝失われていない） |

- 一人の取り込みに約 55 秒かかった。中身はほぼ一代目の git-heavy.sh の `handle64`（掴みを見る）で、git そのものは 1 秒かからない。4 人が同時に押すと、錠の中でこの 55 秒が順に重なる。

### 押しの錠の待ちの秒（無駄）

| 形 | 一人ずつの錠待ち | 和 |
|---|---|---|
| 今（一代目は窓だけ・一人） | 0 秒 | 0 秒 |
| 4 人が同時に押す（後の字） | 1.4・55.3・112.1・120 越え | 288.8 秒越え |

## 4 一代目の窓が打つ手順（紙 2001：台本一つを呼ぶだけ）

一代目の窓は、次の一行を打つだけ（`<commit>` は `w1988-ichi/ireru28.ps1` が在る main の commit。四つと人数の元はその commit の GitHub の raw から取り、字は台本の中の決めた指紋と比べるので、どの commit でも同じ字なら同じに入る）。台本を手元へ取る所から、PowerShell で一行：

```
$f = Join-Path $env:TEMP 'ireru28.ps1'; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/<commit>/w1988-ichi/ireru28.ps1' -OutFile $f; powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit <commit>
```

- 人数を減らす（落ちた時）：同じ一行の終わりに ` -Ninzuu 3`（2・1 も）。四つは「もう入っている」のまま、`~/.claude/hataraki-dai.json` の `n` だけが替わる（その前の字は `backup-w2001-<刻>\` に写す）。人数を持つのはこの `n` の一つだけ（働き手の台本 `hataraki-dai.ps1` が読む・紙 1923）。
- 戻す：終わりに ` -Modosu`。一番新しい `backup-w2001-<刻>\` の字へ戻す（後の字の物だけ・前に無かった `hataraki-dai.json` は消さずに残す）。
- 台本が中でする事（`ireru28.ps1` の頭書きに全部ある・`w1998-matome/ireru27.ps1` と同じ作り）：
  1. 元の五つ（`w1988-ichi/ato/` の四つと `w1923-ichi/dai-ichidai.json`）を取り、CR を抜いた SHA256 を決めた字と比べる。一つでも違えば何も変えない。
  2. 前に見る：家の五つが「前の字」か「後の字」（`hataraki-dai.json` は無いか、`n` だけ違う後の字）・`git-push.ps1` が `8e033e18…`（窓の押しの錠 `Local\ClaudeGitPushGate` の行を持つ字）・`git-heavy.sh` が `f50a6d18…`・`machine-role.txt` が `second` でない・`~/Desktop/mahjong/koushu-handan` の `core.hooksPath` が `.githooks`。一つでも違えば何も変えない。五つとも後なら「もう入っている」。
  3. 紙の走り（`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock` の pid）と押しの錠が空くのを 10 秒おきに 60 分まで待つ。空いた所から終わりまで押しの錠を持つ（置き替えの途中で窓も働き手も押さない）。
  4. 写しを二つ（`~\.claude\backup-w2001-<刻>\`＋`shimon.tsv`・`%TEMP%\ireru28-<刻>\mae\`）。
  5. 四つを一時の名で書いてから一度に入れ替え、字（指紋）と構文（ps1 は ParseFile・js は `node --check`）を見る。全部合った後にだけ `hataraki-dai.json`（`n`＝`-Ninzuu`）を置く。どこかで落ちた・合わない時は、写しから全部戻す（前に無かった `hataraki-dai.json` は、四つで落ちた時は作らない）。
  6. 結果は `~\.claude\ireru28.log` と、koushu-state 枝 nidaime の `kekka/w2001-ireru28.md`（家の道は `~`）。
- 台本が触らない物：settings.json・.claude.json・kakari.js・許し・予定の仕事・Defender・git-push.ps1・git-heavy.sh。ファイルは消さない。
- 試し：`tameshi/ireru28-tameshi.js`（`node ireru28-tameshi.js <置き場> <組 1〜7>`・一代目の今の字を CRLF にした写しの家・試しの錠の名・kekka は上げない）。出は `tameshi/kekka-ireru28.txt`（15 通り全部思った通り・下の 5）。

## 5 紙 2001 の試し（する事 2・3・同・無駄）

### 5-1 入れる台本を一代目の家の写しで（する事 2・`tameshi/kekka-ireru28.txt`）
家は `w1988-ichi/moto/` の四つと git-push.ps1 を CRLF にした写し（一代目の家の字）・git-heavy.sh は `f50a6d18`・machine-role.txt は `first`。元は wt の HEAD の LF の字（`-Src`）。押しの錠は試しの名。

| # | 形 | 結果 |
|---|---|---|
| 1 | 入る | rc 0・五つとも後の字（hataraki-dai.json は n=4）・置いた 5 |
| 2 | 二度入れる | rc 0「もう入っている」・何も変えない |
| 3 | 人数を 3 に減らす（`-Ninzuu 3`） | rc 0・置いた 1（hataraki-dai.json の n だけ 3） |
| 4 | 人数 5 | rc 1・受けない・何も変えない |
| 5・6 | 戻す・二度戻す | 一つ前（n=4）へ戻る・二度目は「もう戻っている」 |
| 7・8 | 入る→戻す | 四つが入れる前の字と**一バイトも違わない**（CRLF のまま）・前に無かった hataraki-dai.json は消さずに残る |
| 9 | 指紋違い（kumo-set.ps1 に一行） | rc 1・何も変えない |
| 10 | 替えない物の指紋違い（git-push.ps1） | rc 1・何も変えない |
| 11 | 二代目の台（machine-role.txt が second） | rc 1・何も変えない |
| 12 | 三つ目を置いた所で落ちる（`-Otosu naka`） | rc 1・全部戻った（一バイトも違わない・hataraki-dai.json は作らない） |
| 13 | 置いた後に block-wait.js の字が崩れる（`-Otosu ato`） | rc 1・全部戻った（同上） |
| 14 | 紙の走りが動いたまま（nidaime-shigoto.lock の pid が生きている） | rc 1・待ちの上限で何も変えずに終わる |
| 15 | 紙の走りが終わるのを待ってから入る | rc 0・3 秒待ってから入った |

- 13 の一回目は、四つが戻った後に hataraki-dai.json（n=4）が残った。直し：hataraki-dai.json は四つの字と構文が全部合った後にだけ置く（12・13 の二回目で残らないのを見た）。
- 15 通りは別の置き場でもう一度回し、同じ結果だった。
- `-Commit`（GitHub の raw から取る道）：紙 1999 の commit `1358d933c`（四つと dai-ichidai.json が在る）で写しの家に入れ、rc 0・五つとも後の字（`-NoKekka`）。

### 5-2 4 人が紙を一枚ずつ仕上げる・16 人同時で二回（する事 3・同・`tameshi/juuroku28.js`・`hito28.ps1`）
- 一人＝`hito28.ps1`：写しの列から紙を一枚取る（`toru\<紙>.lock` を CreateNew・同じ台の働き手は同じ並びを同じ順に取り合う）→ `Get-Sagyouba`（一代目 N=4・二代目 N=12）→ `Start-SagyoubaEda`（枝 `ichidai/w<紙>`・`nidaime/w<紙>`）→ 書いて commit → `push-mine.ps1 -WaitSec 600`（本物の既定）→ `Exit-Sagyouba`。claude の代わりは手順そのもの（紙 1923 の hito.ps1 と同じ）。
- 家の写し：一代目＝`w1988-ichi/ato/push-mine.ps1`（455c31bc）・`w1946-ichi/ato/git-heavy.sh`（f50a6d18・handle64 で掴みを見る）・`w1923-ichi/ato/sagyouba.ps1`。二代目＝この台の `~/.claude/push-mine.ps1`（d783397e）と `git-heavy.sh` の写し・同じ sagyouba.ps1。押しの錠は台ごとに別の試しの名（一代目 `…-w2001i`・二代目 `…-w2001n`・決まった形）、作業場の錠も台ごとに別。倉は一つ（二台が同じ main へ押す）。
- 長い走りは `local-run.ps1`（`tameshi/hashiru28.sh`）と `kumo-set.ps1 -State waiting`（`local:` の終わりの印）で切り離した。前面では待っていない。

| 回 | 人 | 結果 | 押しの錠の待ち（秒） |
|---|---|---|---|
| hitori（一代目 1 人） | 1 | 1 枚とも main・二重に取った紙 0・失われた変更 0・同じ紙の commit が二つ以上 0 | 0 |
| yonin（一代目 4 人＋窓の押し＋窓の clone の作りかけ） | 4＋窓 | 4 枚とも main・二重 0・失われた 0・二度 0。窓の押し（clone の main から同じ錠で）も main に在る。窓の clone の作りかけ（`M a.txt`・`?? mada-mado.txt`）は押した後も残った | 0・1.5・30.2・57.9（和 89.6）・窓 0 |

| juuroku1（一代目 4＋二代目 12 が同時・錠は台ごとに別・倉は一つ） | 16 | 16 枚とも main・二重 0・失われた 0・二度 0・終わりの番号 16 人とも 0・442 秒 | 一代目 0・2.9・140.4・168.3（和 311.6）／二代目 いちばん長い 364.2（和 2171.7） |
| juuroku2（同じ形の二回目） | 16 | 16 枚とも main・二重 0・失われた 0・二度 0・終わりの番号 16 人とも 0 | 一代目 0・17.3・3.1・59.3（和 79.7）／二代目 いちばん長い 389.1（和 2821.6） |

- 写しの倉の main の commit は 39＝始め 1＋1＋4＋窓 1＋16＋16（二度入った物 0）。出は `tameshi/kekka-juuroku28.txt`（置き場の道は `<T>`・`node juuroku28.js <T> yominaoshi` の出）。
- 錠の待ちは全部 600 秒（本物の既定）の内。いちばん長いのは二代目 12 人の最後で 389.1 秒。
- 16 人の時、一代目の押しは二代目の押しに追い越されて「押し直し」をした（例：juuroku1 の ichi-02 は 4 回押し直して入った）。押しの錠が台ごとに別なので、二台は同じ main へ同時に押し、遅い方（一代目は取り込みの handle64 で一回 30 秒ほど）が追い越される。5 回まで押し直すので、二回とも全部入った。
- 走りの最中の数え方の誤り（直した）：「錠を待った 30.2秒」の小数を読めず 0 と数えていた。直した数え方で走らせずに読み直した数が上の表（`yominaoshi`）。窓の押しの出（UTF-16）も読めるようにした。

### 5-3 無駄：押しの錠の待ちの秒（一代目）

| 形 | 一人ずつの錠待ち（秒） | 和 |
|---|---|---|
| 1 人（hitori） | 0 | 0 |
| 4 人（yonin・窓の押しと重ねて） | 0・1.5・30.2・57.9 | 89.6 |
| 4 人（16 人同時の一回目） | 0・2.9・140.4・168.3 | 311.6 |
| 4 人（16 人同時の二回目） | 0・17.3・3.1・59.3 | 79.7 |
| （紙 1999 の 4 人・試しの上限 120 秒） | 1.4・55.3・112.1・120 越え | 288.8 越え |

一人の取り込み（handle64）は紙 1999 の約 55 秒より短く、約 28 秒だった（4 人の押しの一手：3.7・32.2・59.5・87.5 秒）。

## 残り
1. 本物の一代目には入れていない（この台は二代目。入れるのは一代目の窓が 4 の一行を打つ時）。
2. `ireru28.ps1` が入れるのは紙 1999 の四つと人数（`hataraki-dai.json`）まで。働き手を起こす台本（紙 1923 の `nidaime-shigoto.ps1`・`hataraki-dai.ps1`・`sagyouba.ps1` ほか）と予定表 `ClaudeIchidaiHataraki` が一代目に在るかは、この台からは見られない。無ければ `hataraki-dai.json` は読まれず、一代目は今のまま窓だけで動く（壊れはしない）。
