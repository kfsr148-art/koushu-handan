# w1930-haru：見張りの重さの数が止まるのを直し、ireru21・案 A（紙 1926）・台帳の直し（紙 1927）と一緒に一行で入れる ireru22.ps1（紙 1930）

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張り・`push-mine.ps1` には何も当てていない（本物は読んだだけ）。試しは全部 `%TEMP%` の写しの家で回した。入れるのは本人の貼る一行（下の 7）だけ。

## 1 止まっている訳（確かめた）

紙に書かれた訳は合っていた。二代目の記録（読むだけ）で確かめた事：

- `iki/iki-omosa.tsv`：12-30 21:32:24 の `head` の後、次の `head` は 22:41:24（`gap_s` 4140 ＝ 69 分）。その間の段は `naka`（21:37〜22:38 に 12 回）と `end` だけ。
- `iki/omosa.json` の刻は 21:29:35（21:29 の head で始めた数）、`omosa-put.txt` は 21:32:41。22:41 の head で数え直しが始まり、`omosa.json.tmp` が 22:41:33 に出来た（次の段で `omosa.json` になる）。
- `nidaime-iki.ps1`（`ca917696`）は数え直しを `if ($Stage -eq 'head')` の中でだけ起こす。`nidaime-shigoto.ps1` の `Push-Iki -JsonOnly`（naka の送り）は `-not $JsonOnly` の時しか `omosa.json` を送らない。回りが紙を取り続けて終わらないと、head が来ず、数も送りも止まる。
- 別に見つけた事：`omosa.json` の刻は数えの**終わり**の刻なので、「10 分より古い」で数え直すと、10 分おきの段では一つおき（20 分おき）にしか数え直さない（5 分おきの naka なら 15 分おき）。

naka の段の今の重さ（`nidaime-shigoto.log`・21:23〜22:38 の 12 回）：段の中の字 2.9〜5.9 秒＋iki.json の送り 3.0〜7.1 秒、回りから見て 9〜18.3 秒で終わり、21:59 に一度 20.3 秒で切られた（15 秒の切り）。

## 2 直し（`ato/` と `sabun/`）

| 物 | 直し |
|---|---|
| `nidaime-iki.ps1` | 数え直しを `head` と `naka` の段で起こす（待たない・前と同じ `Start-Process -WindowStyle Hidden`）。新しく始めるのは `omosa.pid` が 10 分より古い時だけ（＝10 分に一度まで・前の数が駄目でも同じ）。`omosa.json` の「古い」は 10 分→9 分（数えの終わりの刻なので、10 分おきに出るように）。ASCII だけ。 |
| `nidaime-shigoto.ps1` | （ireru21 の後の字 `ecb19bb0` に当てた）`omosa.json` の送りを `Push-Omosa` に出し（字は同じ）、`Push-Iki` はそれを呼ぶ。回りは naka の段が番号 0 で終わった時、`omosa.json` が前の送りより新しい時だけ、`-IkiNaka -IkiOmosa`（`omosa.json` だけを一回送る別の手）を起こす。この手も naka と同じ 15 秒で切る。終わりの送りの前の見張り（`Watch-IkiNaka -Last`）では起こさない（二つの送りが同じ所で会わない）。 |
| `kumo-set.ps1` | 紙 1927 の一行（`Get-MailToken` の中だけ `Continue`）。倉の `w1927-daicho/kumo-set.ps1` の字（LF・`b10b0ac8`）と同じ。 |
| `hooks-w1166/block-wait.js` | 紙 1926 の秒＋案 A の字（`d25228c2`）。案 B は入れない。 |
| `sagyouba.ps1`・`omosa-kazoe.js`・`hooks-w1166/byou-tasu.js` | ireru21 の後の字そのまま。 |

比べた案（naka の送り）：(ア) naka の手の中で iki.json の後に続けて送る／(イ) naka が済んでから別の短い手で送る／(ウ) 今のまま（head と終わりでだけ）。**(イ) を取った**：naka は今でも 9〜18 秒かかり 15 秒の切りすれすれなので、(ア) は gh の送り（sha と PUT の二つ・3〜7 秒）を足すと切られる回が増える。(イ) は naka の 15 秒を使わず、別の手にも 15 秒の切りが付く。(ウ) が今の止まりの元。

比べた案（数え直し）：(a) `nidaime-iki.ps1` の naka の段でも起こす（紙のとおり）／(b) 回りの手から直に起こす。**(a) を取った**：head と同じ字・同じ置き場・同じ印（`omosa.pid`）のままで済む。naka の手が 15 秒で切られた時は、その子の数えも切られ、`.tmp` は出来ず前の `omosa.json` が残る（10 分後にまた起こす）。

## 3 試し

### 3-1 head の来ない 30 分（`tameshi/naka30.ps1`・`kekka-naka30.txt`）

写しの家で naka の段だけを 5 分おきに 7 回（時計は進めず、段の間に `omosa.json`・`.tmp`・`omosa.pid` の刻を 5 分ずつ昔へずらす）。数えは偽の `kazoe-nise.js`、mita の読みは偽の gh。始めの形は 21:32 の head の後と同じ（`omosa.json` も `omosa.pid` も 3 分前）。

| 形 | 数えの始め | omosa.json が新しくなった |
|---|---|---|
| 前（本物の今の `ca917696` の写し） | **0 回** | 0 回 |
| 後（`ato/nidaime-iki.ps1`） | **3 回（t=10・20・30 分＝10 分おき）** | 2 回（t=15・25 分） |

段の重さは後の形で 683〜1714 ms（前 633〜3784 ms）で、数えを起こしても段は延びていない（待たないため）。

### 3-2 写しの家で入る・戻る・指紋違い（`tameshi22.sh`・`kekka-tameshi22.txt`）

写しの A ＝ 本物の今の九つの写し（ireru21 の前）、B ＝ A に ireru21 の五つを置いた物（ireru21 の後）。12 通りとも思った通り（最後の字 shigoto `fb4e8025` で 23:00〜23:02 に回し直した 12 通りも同じ結果・`kekka-tameshi22.txt` の頭。matsu の待ちは 2〜3 秒）：

| 名 | 結果 |
|---|---|
| hairu（A に入れる） | 入れた・七つとも後の字・番号 0 |
| nidome（もう一度） | もう入っている・番号 0 |
| ato21（B に入れる） | 入れた・番号 0 |
| k1927（kumo-set を紙 1927 の一行の字 `037e65ed` にした A） | 入れた・番号 0 |
| chigau（替えない push-mine を崩す） | 何も変えない・番号 1 |
| chigau2（替える sagyouba を崩す） | 何も変えない・番号 1 |
| motochigau（元の block-wait を崩す） | 何も変えない・番号 1 |
| matsu（作業場の錠に生きた pid → 4 秒後に死ぬ） | 2 秒待って入れた・番号 0 |
| rokujuppun（回りの錠に生きた pid のまま・6 秒） | 入れずに終わる・字は A のまま・番号 1 |
| otosu（置いた後に崩す） | 前に在った六つを A に戻した・byou-tasu は残る・番号 1 |
| naka（三つ目で落とす） | A に戻した・番号 1 |
| modoshi2（otosu の後にもう一度） | 入れた・番号 0 |

### 3-3 入れた後に写しの紙が仕上がる・12 人同時で二回（`tameshi22-too.ps1`・`tameshi22-too.sh`・`kekka-too22.txt`）

ireru22 を入れた写しの家で、偽の紙 12 枚を同時に渡して回りを一つまわすのを二回（どちらも新しい仮の所）。naka の 5 分を 5 秒に縮め、偽の claude は 25 秒眠るだけ。枝は偽のフォルダなので gh の送りは 0.1〜0.2 秒（本物は 3〜7 秒）。

| 回 | 紙 | naka の段 | naka の切り | omosa の手 | omosa の手の切り | 回りの途中の omosa.json の送り |
|---|---|---|---|---|---|---|
| 一回目（`-RunMax 170`） | 12 枚済み | 9 回・一番長い 9.2 秒 | 0 | 1 回・3.5 秒 | 0 | 1 |
| 二回目（`-RunMax 170`） | **8 枚**（NG） | 9 回・13.2 秒 | 0 | 1 回・5.9 秒 | 0 | 1 |
| 回し直し（`-RunMax 300`） | 12 枚済み | 8 回・7.9 秒 | 0 | 1 回・5.6 秒 | 0 | 1 |
| 最後の字の一回目（貼る一行で入れた家） | 12 枚済み | 10 回・8.7 秒 | 0 | 1 回・3.4 秒 | 0 | 1 |
| 最後の字の二回目（同じ家） | 12 枚済み | 8 回・9.5 秒 | 0 | 1 回・4.5 秒 | 0 | 1 |

- 二回目の NG は試しの回りの長さが短かったため：作業場を初めて作る s9〜s12 の始まりが遅れ、一枚目が 40 秒で済んだ直後に「残り 67〜69 秒 < 2 x usual 40 秒 + 3 秒」（w1909 の no-time の決め・直していない所）で 4 枚を取らなかった。`-RunMax` を 300 にした。
- 上の三回は shigoto の字 `4cfaa5b4`（`NakaSec` の行の空白が一つ少なかった・ほかは同じ）。最後の字 `fb4e8025` の二回は、7 の貼る一行で GitHub から入れた写しの家で回した（`kekka-too22.txt` の終わり・下の 8）。
- omosa の手の重さ：手の中の送りは 0.2 秒で、手の始まり（powershell の起動と字の読み）が 3.3〜5.7 秒。本物の送り（sha と PUT・3〜7 秒）を足すと 6.5〜13 秒の見込みで、15 秒の切りの内。naka の段の方は送りが一つのまま（変えていない）。

## 4 ireru22.ps1 がする事（ireru21 と同じ作り）

1. `-Commit` の版から `w1930-haru/ato/` の七つを取り、SHA256 を決めた字と比べる。一つでも違えば何も変えない。
2. 家の今の指紋を一つずつ見る。どれも「ireru21 の前の字」「ireru21 の後の字」「もう後の字」のどれか（kumo-set は今の字か紙 1927 の一行の字）で、替えない二つ（`push-mine.ps1 d783397e`・`hooks-w1166/mae-timeout.js 01441133`）が同じ字でなければ何も変えない。七つとも後なら「もう入っている」。
3. 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠・`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock`）。60 分で動いたままなら入れない。
4. もう一度指紋を見て、写しを二つ取る（`<家>\backup-w1930-<刻>\` と `%TEMP%\ireru22-<刻>\mae\`）。
5. 七つを置き替える（byou-tasu.js を block-wait.js より先に）。
6. 字と構文（ps1 の構文・`node --check`）を見て、駄目なら写しから戻す（前に無かった byou-tasu.js は残す）。
7. 結果は `~/.claude/ireru22.log` と、`-Commit` の時は koushu-state 枝 nidaime の `kekka/w1930-ireru22.md`。settings.json・kakari.js・予定の仕事・Defender・`nidaime-heiretsu.txt` は触らない。ファイルは消さない。

## 5 入れた後の一時間に数える物（紙の「無駄」）

`~/.claude/nidaime-shigoto.log` で、入れた刻から一時間の間の
- `omosa.json` が出た回数：`put iki/omosa.json` の行（`[naka]` の付いた行が回りの途中の送り）
- naka の段が 15 秒で切られた回数：`pool: iki naka CUT` の行（omosa の手は `pool: iki naka omosa CUT`）

を数える。

## 7 貼る一行（本人が PowerShell の窓に貼る）

GitHub の commit `d7208afe84f9f1f30a0164503edaf516d5aa1232`（main に在る）から `ireru22.ps1` を取り、SHA256 が `c322e56b49e2b35444f3858f3fa5119f68ef3d3cdf5eb8e22e827f7425c44190` の時だけ走らせる（違えば走らせない）。別の powershell で走るので窓は閉じない。紙が走っていれば 60 分まで待つ（待つ間「ireru22: 待っている（…・あと N 分）」が出る）。ireru21 を先に入れる要は無い（入れた後でも同じ一行）。

```
$c='d7208afe84f9f1f30a0164503edaf516d5aa1232';$f="$env:TEMP\ireru22.ps1";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w1930-haru/ireru22.ps1" -OutF $f;if((Get-FileHash $f).Hash-eq'c322e56b49e2b35444f3858f3fa5119f68ef3d3cdf5eb8e22e827f7425c44190'){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA違い・走らせていない'}
```

## 8 貼る一行を写しの家で頭から終わりまで通した（12-30 23:04〜）

上の一行の終わりに `-Ie <写しの家> -NoKekka` だけを足して（ほかは一字も変えず GitHub の raw から取って）回した。本物の `~/.claude` の九つの字は回した後も前と同じ（`ca917696 7d612090 37d2405b 4aaf50b7 75ec45ff 無い 215c4ea5 d783397e 01441133`・`ireru22.log` も無い）。

| 家 | 結果 |
|---|---|
| ireru21 の前の写し（本物の今の九つ） | `ireru22: 入れた（七つとも後の字・ps1 と js の構文の誤り 0・…）`・番号 0 |
| 同じ家にもう一度 | `ireru22: 入れていない：もう入っている（七つとも後の字）。何も変えていない`・番号 0 |
| ireru21 の後の写し（倉の w1922-haru/ato の五つを置いた物） | `ireru22: 入れた（七つとも後の字・…）`・番号 0 |

一つ目の家で 12 枚同時の回りを二回まわした結果は `kekka-too22.txt` の終わり。

## 指紋（sha256 の頭）

| 物 | 前（受ける字） | 後 |
|---|---|---|
| `nidaime-iki.ps1` | `ca917696` | `1d8c94a3` |
| `nidaime-shigoto.ps1` | `7d612090`（21 の前）・`ecb19bb0`（21 の後） | `fb4e8025` |
| `sagyouba.ps1` | `37d2405b` | `f55bd16c` |
| `omosa-kazoe.js` | `4aaf50b7` | `2f18de83` |
| `kumo-set.ps1` | `75ec45ff`・`037e65ed`（紙 1927 の一行の字） | `b10b0ac8` |
| `hooks-w1166/byou-tasu.js` | 無い | `ada39793` |
| `hooks-w1166/block-wait.js` | `215c4ea5`・`d0cf1563` | `d25228c2` |
| `push-mine.ps1`（替えない） | `d783397e` | 同じ |
| `hooks-w1166/mae-timeout.js`（替えない） | `01441133` | 同じ |

本物の二代目の今（12-30 22:4x に読んだ）は九つとも左の一つ目の字＝ireru21 も紙 1927 の一行もまだ入っていない。

## 6 回し方・置いた物

| ファイル | 中身 |
|---|---|
| `ato/` | 入れる七つ（LF のまま・`.gitattributes` の `* -text`） |
| `sabun/` | 直した四つの差分（iki・kumo-set は本物の今の字から・shigoto・block-wait は ireru21 の後の字から） |
| `ireru22.ps1` | 入れる台本 |
| `umeru.js` | `ireru22.ps1` の `$ATO` の iki・shigoto の字を `ato/` から埋め直す |
| `tameshi/naka30.ps1`・`tameshi/kazoe-nise.js`・`kekka-naka30.txt` | 3-1 |
| `tameshi22.sh`・`kekka-tameshi22.txt` | 3-2（`TAMESHI22_T=<仮の所> bash tameshi22.sh <名…>`・30 秒に収まるよう名を割って回した） |
| `tameshi22-too.ps1`・`tameshi22-too.sh`・`kekka-too22.txt` | 3-3（sh は切り離して起こす用） |
