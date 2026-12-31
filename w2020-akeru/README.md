# 紙 2020：使えない作業場を脇へよけて、12 か所とも使えるようにする（w2020-akeru・版は上げない）

画面と本体は変えていないので、版の番号は上げていない。本物の作業場・`~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（本物は読んだだけ）。試しは全部 `%TEMP%` の写しの倉・写しの家・写しの作業場で回した。入れるのは本人の貼る一行（下の 7）だけ。

## 置いた物
| ファイル | 役 |
|---|---|
| `ireru32.ps1` | 入れる・よける一本（本人の一行が GitHub から取って走らせる）。`-Yomu` で読むだけの一覧、`-Kazoe` で 30 分目の数え |
| `ato/sagyouba.ps1` | `~/.claude/sagyouba.ps1`（12-31 の字・sha256 5d89ea48…）の写しを直した物（後の字 49ff0a78…） |
| `mae/sagyouba.ps1` | 元の字そのまま |
| `sabun/2020-sagyouba.diff` | 元との差分（足した 109 行・替えた 2 行＝Get-Sagyouba の返しに Clone/Base を足した 1 行と Exit-Sagyouba） |
| `tameshi/tameshi32.ps1` | 試し（tsukuru・ireru1・ireru2・doji） |
| `tameshi/yomu-honmono.txt` | 本物の 12 か所の読むだけの一覧（18:37） |
| `tameshi/kekka-*.txt`・`yoke-tameshi.log`・`kazoe-doji3.md`・`kekka-ookisa.txt` | 試しの結果 |

## 1. 使えない 10 か所（読むだけ・`ireru32.ps1 -Yomu`・18:37）
動いている git は 0。どの枝も遠く（origin）には無い。

| 番号 | 書きかけ | 枝（main より先の commit） | 錠 | 紙 |
|---|---|---|---|---|
| 1 | 1：`?? Microsoft/Windows/PowerShell/ModuleAnalysisCache`（仕事の物でない覚え） | nidaime/w2012-matome-itsutsu（0） | 無し | 2012 |
| 2 | 15：`?? w1930-haru/…`（新しいファイル） | nidaime/w1930-matome-ireru22（0） | 無し | 1930 |
| 3 | 1：` M w1945-haru/kekka-futadai.txt` | nidaime/w1945-ireru23（1） | 無し | 1945 |
| 4 | 1：`?? w1974-mimi2/out/bamen-00000.json` | nidaime/w1974-mimi2-kumikomi（1） | 無し | 1974 |
| 5 | 18：`?? w1988-ichi/…` | nidaime/w1999-ichi-4nin-2（0） | 無し | 1999 |
| 6 | 2：` M reports/voice-m4a-out/advy-0c31816b.m4a`・` M voice-user-dict.json` | nidaime/w1947-mimi2-tsukiawase（0） | index.lock 12-31 00:23:32（持ち主の git は居ない） | 1947 |
| 8 | 1：` M w1983-asa/tameshi/kekka-tameshi25.txt` | nidaime/w1983-5ji-kesu（1） | 無し | 1983 |
| 9 | 20：`?? w1984-matsu/…` | nidaime/w1984-matsu-tsugi（0） | 無し | 1984 |
| 10 | 4：`?? w1985-kugiri/…` | nidaime/w1985-kugiri（0） | 無し | 1985 |
| 12 | 5：`?? w1989-tsunagi/…` | nidaime/w1989-touroku-tsunagi（0） | 無し | 1989 |

7 は 18:28 に空いてきれい（紙 2018 の後）、11 はこの紙が使っている（生きた印）。回し手の記録（`nidaime-shigoto.log`）では 18:17〜18:25 に二分おきに「no work place, no paper taken: no place of 12 is free and clean」が出ていて、訳はこの表と同じ。

## 2〜4. よける形（`ireru32.ps1`・`ato/sagyouba.ps1` の `Move-SgbYoke`）
- 一か所ずつ（1〜12）、作業場の錠（`Local\NidaimeSagyouba`・回し手が作業場を取る時と同じ錠）を持って見る。
  - 印の pid が生きている所（走っている）は触らず飛ばし、`running (<印>)` と名を書く。
  - git の作業場でない所・別の倉の所は「移せない」で飛ばす。錠が 10 分より新しく git が動いている所も飛ばす。`git worktree move` が断った所も、訳を書いて飛ばす。
  - それ以外の使えない所は `git worktree move` で `wt-yoke\<番号>-<刻>` へ丸ごと移す。書きかけ・枝・先の commit・git の所の錠（index.lock）は移した先にそのまま残る（git の所 `.git/worktrees/<名>` は移した作業場に付いたまま）。
  - 移す前と後で、指紋（枝・HEAD・git status の全部の行・作業場の全部のファイルとその SHA256・git の所に残った錠と index の SHA256）と、書きかけの数・ファイルの数を比べ、違えば `stop` でそこで止まる（それより先の番号は触らない）。
  - 合えば、空いた番号に今の origin/main の新しい作業場を前と同じ作り（`New-SgbPlace`）で作る。一か所ごとに `wt-yoke\yoke.log` に一行。
- 消す・戻す・錠を外す・commit する・`worktree remove`・`reset`・`clean`・force は使っていない。
- 空きの容量は先に見る：作り直す数 × 200 MB ＋ 1500 MB より少なければ何もしない（一か所ずつの所でも 1500 MB を見る）。移すのは同じドライブの中の名前替えなので、移す分の容量は要らない。
- 途中で止まっても、打ち直せば済んだ所は「使える（触らない）」で飛ばし、続きから行く（試し ireru1 で 3 か所目の後に落として確かめた）。移した後・作る前に落ちた所は、番号の所が無いので打ち直した時に作る。

## 5. これから溜まらない形（`ato/sagyouba.ps1`・差分 `sabun/2020-sagyouba.diff`）
- `Exit-Sagyouba`（紙が終わった時に回し手が呼ぶ・nidaime-shigoto.ps1 の 2338 行）で、印がまだ自分の物の間に作業場の錠を取り、作業場がきれいでなければ（書きかけ・新しいファイル・`ModuleAnalysisCache` のような仕事の物でない覚え・git の残した錠）、上と同じ `Move-SgbYoke` でよけて新しい作業場を作ってから、印を `free` にする。きれいなら今までと同じ（印を `free` にするだけ）。
- 錠が 120 秒で取れない時は、今までと同じに印を `free` にするだけ（その所は次に `ireru32.ps1` を打ち直すとよけられる）。
- `Get-Sagyouba` の返しに `Clone`・`Base` を足した（Exit-Sagyouba がよける所を知るため）。ほかの関数は一字も替えていない。
- 入れるのは同じ一行の中（ireru32 が sagyouba.ps1 を置き替える）。

## 6. 30 分目の数え（`ireru32.ps1 -Kazoe`・入れた時に切り離して起こす）
- 入れて 30 分の間、1 分おきに、同時に働く人数（生きた印の作業場の数と、生きた pid の `nidaime-slot-<n>.lock` の数）を見て一番多い数を取る。
- 30 分目に：使える作業場の数（印が生きていない・きれい）／走っている数／使えない数と訳・作業場が無くて帰った回数（`nidaime-shigoto.log` の、入れた刻より後の `w1905: no work place, no paper taken` の行）・同時に働いた一番の人数・待つ紙・空きメモリ。
- `kekka/w2020-kazoe30.md` へ出す。数えるだけで、人も紙も止めない。
- 試し：入れた刻より前の行を数えず、後の 2 行を 2 と数えた。12 人が同時に働いている間に回すと「同時に働いた一番の人数 12」（`tameshi/kazoe-doji3.md`）。

## 試し（`tameshi/`）
写しの倉に作業場 12 か所を前の sagyouba で作り、本物と同じ形の書きかけを 10 か所（1〜6・8〜10・12）に作った（1 の ModuleAnalysisCache・3/4/8 の先の commit・6 の中身が二進の直しと 18 時間前の index.lock・12 の日本語の名のファイルを含む）。7 はきれい、11 は書きかけ 4 ＋ 生きた印（眠るだけの powershell）。

| 段 | 結果 |
|---|---|
| ireru1（3 か所よけて落とす→打ち直す） | 1 回目は 3 か所よけて落ちた（終わり 1）。打ち直しで 1〜3 は触らず、残り 7 か所をよけた。11 は「running」で飛ばし、書きかけ 4 はそのまま。よけた先に前と同じ形 10／10・失われた書きかけ 0・枝の先の commit が無い 0・index.lock は移した先の git の所に残った |
| ireru2（眠りを止めて打ち直す） | 11 もよけた。よけた先に前と同じ形 11／11・失われた書きかけ 0・使える 12／12 |
| doji 1（12 人同時） | 取れた 12・**同時の一番 12**・枝を切れた 12・紙の終わりによけた 12・**失われた変更（commit）0・失われた書きかけ 0**・後で使える 12／12 |
| doji 2（12 人同時） | 取れた 12・**同時の一番 12**・枝を切れた 12・よけた 12・**失われた変更 0・失われた書きかけ 0**・後で使える 12／12 |
| doji 3（30 分目の数えと一緒に・窓の時間切れで試しの表が出ず、結果は後で読んだ） | 12 人とも返事・12 人ともよけた・後で 12 か所とも書きかけ 0・数えは「同時に働いた一番の人数 12」 |

- 「失われた書きかけ」＝前に在った書きかけのファイルが、よけた先のどこにも同じ中身で無い数（枝・HEAD・書きかけの数・全部のファイルの SHA256 で突き合わせた）。「失われた変更」＝働き手が commit した物が倉の枝に無い数と、働き手の書きかけがよけた先に同じ中身で無い数。
- 試していない所：移した後に指紋が違う形（`stop`）は、作りの上で起こせなかった（同じドライブの名前替えなので中身は変わらない）。作りの読みだけ（`Move-SgbYoke` の `stop` の分かれ道）。

## 無駄
- 作業場一つを作る秒：写しの小さい倉で 0.6〜1.1 秒（中央 0.8）。本物の大きさ（本物の倉を `--shared` で写した倉・91 MB・ファイル 379）で 10.7・12.4・14.6 秒（`tameshi/kekka-ookisa.txt`）。指紋は一回 1.9 秒（前と後で二回）。
- なので本物の一行では、10 か所よけて作るのに 2〜3 分の見込み。紙の終わりに書きかけが残った時だけ、その紙の終わりが 15〜18 秒延びる（その間は作業場の錠を持つので、ほかの人が作業場を取るのも待つ・待ちは 120 秒まで）。
- 入れた後の 30 分目の数え：`kekka/w2020-kazoe30.md` の「同時に働いた一番の人数」と「作業場が無くて帰った回数」。

## 7. 貼る一行（本人が二代目の PowerShell の窓に貼る・19:00〜19:30 ごろの見込み）

`$c` の `eec8a804883045747d6433dce0d5bb32a2608cd6` は `w2020-akeru/ireru32.ps1` が在る main の commit（push-mine.ps1 が押した後に出した番号）。`ireru32.ps1` の SHA256 は `9be8e5253d70641252ad9ce1b5e4285dfb44e66018938f6f8425793912f063b8`（GitHub の字で窓が見た）。ireru32 は中で `ato/sagyouba.ps1` を同じ commit から取り、その SHA256（CR を抜いた字で 49ff0a78…）も比べる。

```
$c='eec8a804883045747d6433dce0d5bb32a2608cd6';$f="$env:TEMP\ireru32-akeru.ps1";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w2020-akeru/ireru32.ps1" -OutF $f;if((Get-FileHash $f).Hash-eq'9be8e5253d70641252ad9ce1b5e4285dfb44e66018938f6f8425793912f063b8'){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA違い・走らせていない'}
```

- 最後に `ireru32: sagyouba.ps1 入れた（写し …）・よけた N・…・いま使える作業場 M／12（走っている K・使えない 0）・消した物 0・…・30 分目の数えを切り離して起こした（pid …）` と出れば済み（10 か所で 2〜3 分の見込み）。
- 結果は koushu-state 枝 nidaime の `kekka/w2020-ireru32.md`（一か所ずつの行つき）、30 分後に `kekka/w2020-kazoe30.md`（使える作業場・作業場が無くて帰った回数・同時に働いた一番の人数）。
- よけた所は `Desktop\mahjong\wt-yoke\<番号>-<刻>\` に丸ごと在る（一か所ずつ `wt-yoke\yoke.log`）。中の書きかけを使う時はそこで `git status`。sagyouba.ps1 の前の字は `~\.claude\backup-w2020-<刻>\`。
- 途中で止まった・飛ばした所が在れば、同じ一行をもう一度貼れば続きから（走っている所は、その紙が終わった後に打ち直すとよけられる）。

### 一行を写しで終わりまで通した（`tameshi/kekka-ichigyou.txt`・`kekka-ichigyou-ato.txt`）
上の一行に写しの道（`-Ie`・`-Clone`・`-Base`・試しの錠の名・`-FakeOut`・数えを 0.3 分）を足しただけの物を、新しい写し（tsukuru -Tag b・書きかけ 10 か所＋11 の書きかけ 4・眠りは止めた）で回した：GitHub から取った ireru32 と ato/sagyouba の SHA256 が合い、sagyouba.ps1 を入れ、11 か所よけ、1（7）は触らず、**いま使える作業場 12／12・消した物 0**。後で突き合わせて**よけた先に前と同じ形 11／11・失われた書きかけ 0・枝の先の commit が無い 0**。切り離した数えも `kekka/w2020-kazoe30.md` を（偽の送り手へ）書いた。
