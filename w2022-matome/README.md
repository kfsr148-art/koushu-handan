# 紙 2022：困り事の上から六つを、二代目に一回貼るだけで入る形にまとめる（w2022-matome・版は上げない・途中）

画面と本体は変えないので版は上げない。本物の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（本物は読んで写しただけ）。`sagyouba.ps1` は触らない（紙 2020 の物）。入れるのは本人の貼る一行（`ichigyou.txt`）だけ。

**まだ済んでいない所（`MARK: TOCHUU`）**：12 人同時の二回のうち、2016・2017・2018・2019 の試しが、この機械では一手 28 秒の内に終わらなかった（下の「同」）。

## 置いた物
| ファイル | 役 |
|---|---|
| `ireru33.ps1` | 入れる・戻す一本（ASCII だけ）。八つを GitHub から取り SHA256 を比べ、`ireru.js` を呼び、結果を koushu-state 枝 nidaime の `kekka/w2022-ireru33-<刻>.md` へ上げ、入れた時だけ 30 分目の数えを一度切り離して起こす。`-Modosu` で戻す |
| `ireru.js` | 本体：`miru`・`ireru`・`modosu`・`kazoe`（30 分目）・`put` |
| `kawari.json` | 五つの差し替え（前の sha256・後の sha256・前後の字ごとの置き替え）。`tsukuru.js` で作った |
| `tsukuru.js` | 前の字と後の字の組から `kawari.json` を作る（差し替えが前の字にちょうど一つだけ当たり、順に当てると後の字とちょうど同じになるのを確かめる） |
| `sha-ume.js` | `ireru33.ps1` の表の `ireru.js`・`kawari.json` の SHA256 を倉の字（LF）で埋める／`--check` |
| `sabun/2022-*.diff` | 五つの、前の字と後の字の差分（読む用） |
| `ichigyou.txt` | 本人が二代目の PowerShell の窓に貼る一行 |
| `tameshi/` | 試し（下） |

## 1. 入れる物（返りに書いた働きだけ）
前の字は 12-31 20:1x に本物の `~/.claude` から写して読んだ（改行は五つとも LF だけ）。五つとも、それぞれの返りが「元」と書いた字のままだった。

| 家の中の道 | 紙 | 前の sha256（頭 12） | 後の sha256（頭 12） | 足す・消す |
|---|---|---|---|---|
| `kensan.js` | 2015-b・2016・2017 を一本に | 93f1d020f73a | 24472211e4ee | +42・-5 |
| `nidaime-shigoto.ps1` | 2015-a（`Test-Okure`）と 2014（紙の始めの一行 `Test-JouHajime`） | 3fda1af592eb | 6cd36c467819 | +45・-0 |
| `push-mine.ps1` | 2018（`Show-OshimaeYomi`） | d783397e507c | 981320d24698 | +18・-0 |
| `job-sync.js` | 2019（`ban`・`frame-in --ban`） | 0fb81ac0eaec | 22a3c04e30e2 | +12・-0 |
| `itsutsu/nokori.js` | 2014（`info/sparse-checkout.lock`・五つまとめで入った本物へ） | 5c8569fa1325 | 8a274588c085 | +2・-1 |

- 2015-a と 2019 は、差分を本物の今の字に当てた後の字が、返りに書いた「後の sha256」（97cd070b…・22a3c04e…）とちょうど同じになった。2014 の nokori.js と 2018 の push-mine.ps1 は、返りの写し（CR を抜いた字）と一字も違わない。
- `kensan.js`：三つとも足すだけで、ぶつかる行は無かった（2015-b は `judge` の数の読み、2017 は `g`・`ban`・`maeOf` と記録の欄、2016 は `atariTasu` と記録の後の呼び。2016 と 2017 は同じ所の前に足すので、2017 の後に 2016 を足した）。`judge`・`allowed`・`extract`・`split`・`kazoe` の字は 2015-b の数の読みの他は変えていない。
- 2014 の「紙の始めの一行」：返りは `jou.js --hajime <作業場>` を「紙の始めの一行」と書き、呼ぶ所は書いていなかったので、2015-a の紙の始め（`Test-Okure $pick 'hajime'` の次）に、`Test-Okure` と同じ形の `Test-JouHajime` を足した（知らせるだけ・log に一行・30 秒で切る・錠を外さない）。
- 新しく置く物：`okure.js`（`nidaime-shigoto.ps1` が `$Root\okure.js` を呼ぶ）・`atari.js`（`kensan.js` の横）・`rokutsu\jou.js`（家に別の `jou.js`〔枠 1168〕が在るので `rokutsu` の中）・`rokutsu\kazoe-okure.js`・`kazoe-ban.js`・`kazoe-furui.js`（入れた後に数える読むだけの物・呼ぶ所は無い）。
- 足さない物：常駐・予定・hook。2019 の `--ban` は渡した時だけ働き、今の呼び方は一字も変わらない。

## 2. 入れ方・止まり方・戻し方
- `ireru33.ps1` が八つを `-Commit` の GitHub から `~/.claude/rokutsu/ireru-tmp` に取り、表の SHA256 と比べる（違えば終わり 5・何も変えない）。`node --check` の後、`ireru.js ireru` が五つと置く所を全部読み、**一つでも「前でも後でもない字」・置く所に違う字が在れば、何も変えずに止まる（終わり 4）**。
- 書く時：前の字を `rokutsu/mae/<名>.<前の頭 12 字>` に wx で控え、写しに書いてから名を替える。書く前にもう一度前の字かを見る。途中で止まっても一つずつ前か後なので、打ち直せば続きから。
- `-Modosu`：五つが全部「前か後」の時だけ、後の物を控えから戻す（一つでも違えば何も戻さない・終わり 4）。置いた新しいファイルは残す（呼ぶ所が無くなるので動かない）。消す物は無い。

## 3. 30 分目の数え（`ireru.js kazoe`・入れた時に一度だけ切り離して起こす子・数えたら終わる）
`kekka/w2022-kazoe30-<刻>.md` に、六つそれぞれの知らせと空振りを出す。

| 紙 | 知らせ | 空振り |
|---|---|---|
| 2014 | log の `w2014 jou … 古い錠` | 言った錠のどれかが、今 `jou.js --hajime` で見直すと無い（上の端） |
| 2015 | `iki/okure.jsonl` の `shirase:1` | 知らせた紙の確かめが「合う」 |
| 2016 | `iki/atari-hi.tsv` の行（知らせは出さない） | —（数えない） |
| 2017 | `iki/kensan.jsonl` の `mae` 在り | `mae` 在りで結果が「合う」 |
| 2018 | 返り `out.txt` の「ぶつかるファイル」 | ぶつかると言ったが `MARK: OWARI` |
| 2019 | `furui-kaki.jsonl` の「断った」 | 同じ引数で後に「通した」（断りすぎの見込み） |

## 7. 写しの家の試し（`tameshi/tameshi.js`・最後の形で打ち直した `kekka-b.tsv`）
写しの家＝本物の五つの今の字を写した `%TEMP%\w2022-ie-<札>`。上げる物は偽の送り手。どの手も本物の五つの sha256 が変わらないのを見た。

| 手 | 結果 |
|---|---|
| 入る | 合格：終わり 0・五つとも後の字・置いた物在り・控え 5・上げた 1・12.2 秒 |
| 二度 | 合格：家の字が同じ・「もう入っている」・11.8 秒 |
| 戻る | 合格：五つとも前の字（本物の今の字と同じ）・二度目の戻しも終わり 0 |
| 途中で止まる | 合格：7 書いた所で落とす → 一つ目だけ後の字（終わり 9）→ 打ち直しで五つとも後・写しの残り 0 |
| 字が違う | 合格：`job-sync.js` に一行足した家で終わり 4・家の字は同じ・控え 0 |
| SHA256 違い | 合格：取った `okure.js` に一字足すと終わり 5・家の字は同じ |
| 戻す前に替わった | 合格：入れた後に `push-mine.ps1` へ一行足すと戻しは終わり 4・何も戻さない |
| 切り離した数え | 合格：子が起き、偽の送り手に `kekka/w2022-kazoe30-*.md` |
| 数えの作り値（`kazoe-tameshi.js`） | 合格：六つとも知らせ 2・空振り 1（2016 は「—」）・入れた刻より前の行は数えない |

## 同：12 人同時で二回（六つを入れた写しの家 `%TEMP%\w2022-ie-doji` の字で、前の六つの試しを流し直した）
試しの物は写し（`%TEMP%\w2022-nagashi\…`）に置き、中の台本だけ入れた後の字に替えた。三組を同時に流した（機械が重かった）。詳しくは `tameshi/nagashi-*.md`。

| 紙 | 回 | 結果 |
|---|---|---|
| 2014 jou | 21・22 | 合格二回：生きた錠を古いと言った 0・見逃した古い錠 0・止めた後の数え 13／13（走りの一手は 27.9・28.0 秒で時間切れに当たったが返りは書けていた） |
| 2015 okure | 1・2 | 合格二回：遅れ在り 12／12・数え違い 0・知らせ漏れ 0・余計な知らせ 0・記録 12／12 行 |
| 2015-b（kensan の判定） | 12-31 の 48 行 | 合わない→合う 9・合う→合わない 0・ほか同じ（39） |
| 2006（kensan を使う側） | 一回 | 元と同じ一行（違いはミリ秒だけ） |
| 2016 atari | 1・2・3 | **28 秒で切れた**：切れた時まで増えた行 49／60・53／60・壊れた行 0。数え違いと表の欄は出ていない |
| 2017 shirushi | 1 | **28 秒で切れた**（12 の写しを作る所まで・kensan は打たれていない） |
| 2018 oshimae | 1・2 | **押しの段が 28 秒で切れた**：失われた変更 0・無いぶつかりを言った 0・読みの後に木か枝が変わった 0。本当にぶつかった人は読みが当てていた。ただし切れる間際の fetch 落ち 1 人を試しが「見逃し」に数えた |
| 2019 furui | 1・2 | **28 秒で切れた**：切れた時 通った 9／12・黙って消えた書き込み 0・frame-in の行 10（＝1＋9） |

切れた四つは、ここまでの数では失われた書き込み 0・壊れた記録 0 だが、12 人全員の数が取れていないので「合った」には数えない。

## 無駄（一枚で増える秒・`tameshi/hakari.tsv`・機械が重い時）
| 所 | 前 | 後 |
|---|---|---|
| 確かめ（`kensan.js`・一回） | 0.32〜0.51 秒（しかも `git grep -c` の確かめを「合わない」と出す） | 0.74〜2.73 秒（「合う」） |
| 紙の始めの古い錠（`jou.js --hajime`・錠の無い場） | 0 | 0.32〜0.47 秒（錠が在ると手の一覧を読むので、紙 2014 の 1.3〜2.8 秒） |
| 遅れ（`okure.js`・一回、一枚に二回） | 0 | 1.2〜3.5 秒（重い時に 5.2〜6.3 秒） |
| 押す前の読み（取り込みに行く時だけ） | 0 | 0.2〜0.7 秒（紙 2018） |
| `job-sync.js` | 0 | 0（`--ban` を渡す呼び手は無い） |

一枚で、およそ +3〜9 秒。

## 8. 貼る一行（`ichigyou.txt`）
`$c` の `2853bf7e8ca0a1036a5a14d7edd3f2985deb4af7` は `w2022-matome/ireru33.ps1` が在る main の commit（push-mine.ps1 が押した後に出した番号）。`$h` はその commit の `ireru33.ps1` の SHA256 `9f3d3184…a4b4`（`git show` の字と GitHub が出す字の両方で同じ）。違えば何も走らない。中で八つのファイルの SHA256 も一つずつ比べる。

```
$c='2853bf7e8ca0a1036a5a14d7edd3f2985deb4af7';$h='9f3d318429ab85d74a93abdea94187b673d53130ed8420b88938cee143e8a4b4';$f=Join-Path $env:TEMP ('ireru33-'+$c+'.ps1');[Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12;Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/'+$c+'/w2022-matome/ireru33.ps1') -OutFile $f -UseBasicParsing;if((Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -eq $h){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA256 ga chigau: nanimo kaete imasen'}
```

- 最後に `ireru33: exit 0 (done)` と出れば済み（30 秒ほど）。結果は枝 nidaime の `kekka/w2022-ireru33-<刻>.md`、30 分後に `kekka/w2022-kazoe30-<刻>.md`。
- 戻す時：`powershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\ireru33-2853bf7e8ca0a1036a5a14d7edd3f2985deb4af7.ps1" -Modosu`。
- 本物の五つが今と違う字になっていれば（ほかの貼りで替わっていれば）、何も変えずに `exit 4` で止まる。

### 一行を GitHub から写しの家で終わりまで通した（`tameshi/github-tameshi.js`・`kekka-github-g1.tsv`）
一行の字は変えず、環境の `W2022_UTSUSHI`（家）と `W2022_FAKE_PUT`（上げる先）だけで写しへ向けた。
- 入る：合格（SHA256 合う 8／8・五つとも後の字・上げた 1・30 分目の数えを切り離して起こした・本物は変わらない・27.0 秒）
- 二度：合格（「もう入っている」・数えを二度起こさない）
- SHA256 違い（`$h` を一字替えた一行）：合格（「SHA256 ga chigau」・家の字は同じ）
- 戻す：合格（五つとも本物の今の字と同じ）

**ただし 12 人同時の 2016〜2019 が済んでいないので、この紙は途中。**
