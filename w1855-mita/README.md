# w1855-mita：二代目が、仕事中も一代目と三代目を見た刻（mita）を書き直す（紙 1855・写しを作って試すまで）

本物の `~/.claude`（nidaime-shigoto.ps1・nidaime-iki.ps1・kakari.js・見張り・settings.json）は**この紙では一字も触っていない**。
紙 1835 の ireru18 が 11:00〜11:30 に nidaime-shigoto.ps1 を ef206a0f… に入れ替えた後、別の紙で `ireru-1855.ps1 -Do` を走らせて入れる。

## 何が起きていたか
- 二代目の印（枝 nidaime の `iki/iki.json`）は、回りの頭（list の段）でしか書かれない。働き手が走る回りは 30〜65 分続くので、その間 `t` も `mita` も止まる。
  回りの中で 5 分おきに走るのは `kakari nobasu`（列の生きている刻）だけで、印は書かれない（元の 1309〜1314 行）。
- 画面の 2台目→1台目は「今 − mita.ichi」が 1200 秒を超えると黄、2400 秒を超えると赤（panel-core.js の lampBy）。だから二代目が働いている間ほど色が付く。

## 直した所（`ato/`・前と後の違いは `sa-*.diff`）
| ファイル | 元（moto/） | 後（ato/） | 行 |
|---|---|---|---|
| nidaime-shigoto.ps1 | ef206a0f…（w1824-ireru/moto と同じ字） | 9752fc0b1b7e91d2… | 足し 71（内 説明 13）・置き替え 7 |
| nidaime-iki.ps1 | ce41cd69…（今の本物の写し） | 962854a4a3c9b0d6… | 足し 9（内 説明 4）・置き替え 3 |

1. **回りの中の書き直し**：`kakari nobasu` を呼んだすぐ後（同じ 5 分おき・働き手が走っている間だけ）に、同じ台本を `-IkiNaka` で別の手として起こす（`Start-IkiNaka`）。
   その手は `nidaime-iki.ps1 -Stage naka` で印を書き（頭と同じ書き方・mita の読みは今と同じ 10 秒の切り・読めない時は前の値のまま）、
   枝へは **iki/iki.json だけを一回** 押す（`Push-Iki -JsonOnly`）。iki-log.tsv は回りの終わりの押しがいつもどおり最後の 500 行を運ぶ。
2. **見張りを遅らせない**：回りはその手を待たない。3 秒の一歩ごとに `Watch-IkiNaka` が覗き、終わっていれば掛かった秒を記録に一行、
   15 秒（`-NakaSec`）を超えていれば手とその子（gh・powershell）を切る（`Stop-Tree`）。枝の印は前に押した物のまま、次は 5 分後。
   前の手が残っている間は新しい手を起こさない（5 分に一回まで）。回りの終わりの押しの前に、残っていれば 15 秒まで待って切る（二つの押しがぶつからない）。
3. **欄が崩れない**：`matsu` は頭と同じ数え方（枝の紙のうち kekka に無い .md）、`rc`・`list_state`・`yasumi` は同じ所から読む（並べ直した後は list_state=ok）。
   `paper` は頭と同じ null のまま、`null_why.paper` は「lock is the pool (mid-round sheet, N worker(s) running)」で今の働き手の数。
   iki-log.tsv・iki-omosa.tsv の段は `naka`（floor の数え方は list の段だけを見るので変わらない）。三代目の見張り（nidaime-mihari.ps1）はこの段では起こさない（15 秒に収めるため・頭では今どおり）。
4. **今まで通りの所**：働き手 0・休みの印が立っている間は回りの中の一歩に来ないので書き直しは起きない。頭の書き方・kakari nobasu・働き手の始め方と終わりの拾い方は変えていない。
   gh の出力は `nidaime-gh-naka.out/.err`、押しの一時は `nidaime-put-naka.json`（回りの物とぶつからない）。dns+tcp の測りはしない。
   試しだけの口：`NIDAIME_FAKE_IKI_SEC`（5 分を縮める）・`-NakaSec`。BOM 無し・LF・ASCII だけは元と同じ。

## 試し（写しの家・偽の枝・偽の列・偽の claude・偽の gh。本物の枝と本物の台本には書いていない）
`tameshi-naka.ps1 -Case <名>`（5 分を 5 秒に縮める）の結果は `kekka-tameshi.txt`。全部 OK。
| 名 | 見た事 | 結果 |
|---|---|---|
| naga | 働き手が 30 秒走る（40 分を縮めた形） | 印が 6 回書き直され、t の間は 5・5・5・5・6 秒、mita.ichi は進んだ。paper・matsu・rc・list_state は頭と同じ、null_why.paper は 1 worker。書き直し 1.9〜2.5 秒 |
| osoi | mita の gh が 30 秒答えない | 10 秒の切りで前の値のまま、書き直しは 11.8・12.2 秒（15 秒の内）、働き手の終わりは 0 秒で拾った |
| kiri | 同じ偽で切りを 5 秒に | 回りが 3 回切った（CUT の行）、枝の印は頭の物のまま、働き手は済み |
| yomenai | mita の gh が番号 1 | 前の値のまま |
| owari | 働き手が 8 秒で終わる（書き直しの最中） | 書き直しが走っている間に 1 秒で拾った |
| zero | 取れる紙が無い | 書き直しは一度も起きない |
| 紙 1824 の回り（tameshi17-pool.ps1 -Daihon ato） | san・ichidai・yasumi と、san を書き直し 3 秒おきで | 出した 3・済み 3／0/2／0、書き直し 7 回・切り 0。紙 1824 の数と同じ |

紙 1814 の tameshi16-pool の 8 件は一件 110〜560 秒かかり前面（55 秒まで）に収まらないので、紙 1824 と同じく走らせていない。
構文：ato の二つ・試しの台本・ireru-1855.ps1 とも PowerShell の構文の誤り 0。

## 書き直しに掛かる秒
- 試し（偽の gh）：1.9〜3.2 秒。gh が答えない時：11.6〜12.2 秒（mita の 10 秒の切り）。15 秒を超えたら切る。
- 本物の重さ：ato の nidaime-iki.ps1 -Stage naka を仮の Root で、本物の gh で state.json を読んで（読むだけ）1.4〜1.8 秒。
  今日の二代目の記録の iki.json の押し（sha＋put）は 20 回で 1〜4 秒（真ん中 2 秒）。合わせて 3〜6 秒の見込み。

## 黄と赤の分（画面の決まりを本物の state.json の並びに当てた・`kazoe.js`・結果は `kekka-kazoe.json`）
12-30 02:00〜08:04（364 分）。並びは koushu-state main の state.json の 241 版（`narabi.js` → `narabi.tsv`）。
「後」は、二代目が書く刻＝並びに載った頭の刻＋本物の二代目の記録の `kakari nobasu` の刻（`kaki.tsv`・00:49〜08:54 の 82 回・数えた間の中は 63 回・刻だけ）とし、
書いた刻に main に載っていた state.json の at（三代目は panelView.sandaime.iki.at）を読み、画面の刻には一代目が二代目の枝を読んだ刻（fetchedAt）までに書いた最後の印が見えるとして数えた。
| ます | 前 黄 | 前 赤 | 後 黄 | 後 赤 |
|---|---|---|---|---|
| 2台目→1台目（1200・2400 秒） | 156 分 | 91 分 | 19 分 | 0 分 |
| 2台目→3台目（2700・4200 秒） | 154 分 | 62 分 | 66 分 | 0 分 |

- 紙の数（黄 159・赤 92）との差は数えた端の分（ここは 02:00 から 1 分おきに 364 点）。
- 作り方の確かめ：「後」の作り方を頭の刻だけで回すと 黄 160・赤 106（並びそのままの 156・91 より 15 分ほど悪く出る）。「後」の数は甘くない側。
- 後に残る 2台目→1台目の黄 19 分は、全部一代目の側の間：state.json が 04:39→04:51・06:31→06:48 の間載らなかった所と、一代目が二代目の枝を 1022 秒読まなかった 06:42 の所（二代目が読んだ state.json の at がもう 8〜20 分古かった）。二代目が止まった分ではないので、この紙では黄が 0 にはならない。
- 2台目→3台目の黄 66 分は、三代目の印が 30 分おきで、さらに一代目の写しを通して読むため。赤は 0。

## 入れる手順（ireru18 の後・別の紙で）
1. `powershell -NoProfile -ExecutionPolicy Bypass -File w1855-mita/ireru-1855.ps1` … 見るだけ。「入れられる」と出るのは、本物の nidaime-shigoto.ps1 が ef206a0f… で nidaime-iki.ps1 が ce41cd69… で、二代目の回りが走っていない（lock の pid が生きていない）時だけ。どれか違えば何もしない。
2. `… ireru-1855.ps1 -Do` … `~/.claude/backup-w1855-<yyyyMMddHHmm>\` に二つの控えを取り（控えの字を確かめてから）、ato の二つを置き、字（9752fc0b… / 962854a4…）と構文を確かめる。違えばその場で二つとも控えから戻す。
3. 戻す：`… ireru-1855.ps1 -Modosu <控えの所>` … 本物が入れた字の時だけ、控え（元の字の時だけ）から二つとも戻す。
- 仮の Root で 7 通りを確かめた：見る／入れる／二度目は「もう入っている」／戻す（元の字に戻った）／一つでも字が違えば何もしない／回りが走っていれば何もしない／本物の ~/.claude を見るだけ（今は d03b0518… なので「違う：何もしない」）。
- 入れた後に見る所：二代目の記録に `pool: iki naka ended in N s` が 5 分おきに出て、枝 nidaime の iki/iki.json の t と mita が回りの中でも進む事。
- 改行：このリポジトリは core.autocrlf=true で .gitattributes が無い。commit に入った字は LF（GitHub の raw も LF）。CRLF で取り出した ato/ は字が変わるので、ireru-1855.ps1 は「ato の字が決めた字と違う：何もしない」で止まる（入れない側に倒れる）。走らせるのは LF のまま（この clone の作業木か、commit を名指しした raw）。

## 置いた物
| ファイル | 中身 |
|---|---|
| `moto/` | 元の二つ（nidaime-shigoto.ps1＝w1824-ireru/moto と同じ字・nidaime-iki.ps1＝今の本物の写し） |
| `ato/` | 直した二つ |
| `sa-nidaime-shigoto.diff`・`sa-nidaime-iki.diff` | 前と後の違い |
| `tameshi-naka.ps1`・`tameshi-mita-gh.ps1` | 回りの中の書き直しの試し 6 件と偽の gh |
| `kekka-tameshi.txt` | 試しの出力（紙 1824 の回りの試しの当て直しも） |
| `narabi.js`・`narabi.tsv` | main:state.json の並びから mita などを抜く台本と、その数（刻と秒だけ） |
| `kaki.tsv` | 本物の二代目の記録の、回りの中の kakari nobasu の刻（秒だけ・00:49〜08:54 の 82 回） |
| `kazoe.js`・`kekka-kazoe.json` | 画面の決まりを当てて黄と赤の分を数える台本と、その結果 |
| `ireru-1855.ps1` | 入れる手順（見る・-Do・-Modosu） |
