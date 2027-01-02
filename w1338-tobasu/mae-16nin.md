# w1338-tobasu 分け 5：直す前の写し（mae.ps1）で順待ちを混ぜた16人同時（枠 1338）

**まだ数えていない（一回目・二回目とも回していない）。試しの台本 `juuroku-mae.js` は作った。一人ずつ回すと本物に触らずに動く所までは確かめたが、16本を同時に回すと前面の30秒に収まらない。雲（job.yml は ubuntu-latest）でも回せないので、窓の決めを待つ。**

## 作った物（2027-01-03）
- `w1338-tobasu/juuroku-mae.js`：`w1326-juurokunin/juurokunin.js` を手本にした（juurokunin.js 自体は書き替えていない）。`mae.ps1` を16本（一代目 4・二代目 12）、それぞれ `-Slot k` の働き手として同時に起こす。回数は `--kai 1|2` で一回ずつ回す。一回は25秒で打ち切り、止めるのはこの台本が起こした子だけ。
- 写しの列：枠 1901 は分けた枠で、紙は12枚。そのうち wake-2〜wake-9 の8枚は「分け 1 が済んでから」（紙の字と列の `ato` の両方に書いた）。wake-1・10・11・12 は待たない。枠 1902〜1921 は一枚ずつの紙で、20枚とも待たない。初めに取れる紙は24枚で、16本より多い。
- 数え方：
  - 手ぶら：何も取らずに帰った働き手のうち、帰った時に写しの列にまだ取れる紙があった本数。
  - 二重取り：log の `take <名>` で同じ紙を取った本数から1を引いた数の和。

## 本物に触らない形（作り値の口）
- 列と紙は `-FakeBranch` と `KAKARI_STORE` で、どちらも同じ写しの枝を指す。`-Root` も写しで、中の `kakari.js` は `~/.claude/kakari.js` の写し。`push-mine.ps1`・`sumi-akashi.js`・`jou.js`・`tebanasu.js`・`kami-in.js`・`kami-matsu.js`・`nidaime-iki.ps1`・`role.ps1` は置いていない。
- claude は `-FakeClaude` で、少し待ってから `MARK: OWARI` を出すだけの ps1 に替えた。gh は `NIDAIME_FAKE_GH` で、いつも exit 1 の ps1 に替えた。ほかに次の口を使った。
  - git を写しの空の所へ向けた：`NIDAIME_SGB_CLONE`・`NIDAIME_SGB_BASE`・`KAKARI_REPO`、`KAKARI_NOFETCH=1`。
  - process を一つも止めない：`NIDAIME_FAKE_PROCS`（空の一覧）。
  - 本物の mutex と交わらない：`NIDAIME_MUTEX` を回ごとの名にした。
- 一代目は作業場（sagyouba）が無いと走らない（mae.ps1 の 221 行）。そこで写しの Root に、git を呼ばない形だけの `sagyouba.ps1` と、`dai=ichidai` を返す `hataraki-dai.ps1` を置いた。
- `mae.ps1` の中で ntfy の字は0件。
- 一人ずつ試した2回（写しは `scratchpad/w1338-16/tameshi1/kai-1/`）の log では gh・put・push の行が0件だった。kekka は写しの枝にだけ書かれた（2枚）。
- USERPROFILE は替えない。替えると PowerShell が組の控えを作り直し、`Get-Command` 一回に9.3秒かかった。mae.ps1 で USERPROFILE を使う道は、上の口で全部写しへ向けてある。

## 回せなかった訳
- 一人だけで回しても、一本に16秒（DLL を初めて作る時）か12秒（作った後）かかる。16本を同時に回すと30秒を超える見込み。試しに `timeout 29 node juuroku-mae.js --kai 1` を打つと、29秒で切れた（rc=124）。
  - この時は USERPROFILE を替えていたので、一本ごとに9秒の遅れが重なっていた。直した後の16本同時は回していない。
- 雲の job.yml は `runs-on: ubuntu-latest` なので、Windows PowerShell 5.1 の `mae.ps1` は回せない。中で `powershell.exe` を名指しで起こし、Windows の process・ファイルの錠の振る舞いにも頼っている。Linux で数えても、手ぶらと二重取りの数は本物の台と同じにならない。そのため、jobs/ には置いていない。
- 手元で長く回す道（`local-run.ps1`）の使い方を見ようとして `head -30 local-run.ps1` を打ったら、見張りに断られた。打ち直していない。出た字は「弾きました（待つための命令：台帳に載せない手元の待ち（local-run は kumo-set と同じ命令で））。作法38：窓の中で待たない。」。

## 分かった事（回す前に、作りを読んで）
- `mae.ps1` の `Invoke-Claim`（289〜332 行）は、kakari の `toru-na` が返す `{maeMada}`（前の紙が済んでいない）を見る枝を持たない。そのため最後の「kakari toru-na said dame: no」に落ち、紙を返して取り直しの6回を一回使う。
- `Get-NoToru` の nt17（1584 行〜）も、分けた枠の `ato` を見ない。順待ちの紙は「取れない」として飛ばされず、名の順（wake-1・10・11・12・2・3…）で手前に来る。
- このため、順待ちの紙が6枚以上手前に並ぶと、取れる紙が列に残っていても6回を使い切り、「no paper could be claimed in 6 tries」で手ぶらになる見込み。これは作りから読んだ見込みで、数えてはいない。
- 一人ずつ試した2回では、wake-1 と wake-10 を取って済ませた。ただ写しの Root に `sumi-akashi.js` が無いので、kakari の sumi は「sumi-akashi.js が無い（証拠を見られないので済みにしない）」で断り、wake-1 は kamiSumi に入らない。写しのままでは wake-2〜9 の順待ちは最後まで解けない。手ぶらと二重取りは取る時の数なので、これは数えに効かない。

## 数
| 回 | 手ぶら | 二重取り | 回した刻 | かかった秒 |
|---|---|---|---|---|
| 1 | 回していない | 回していない | — | — |
| 2 | 回していない | 回していない | — | — |

- かかった分：約35分（見込み 10 分）。

## 窓に決めてほしい事
- 30秒の縛りの外で、手元で `node w1338-tobasu/juuroku-mae.js --kai 1 --oki <写しの所>` と `--kai 2` を一回ずつ回す。一回は台本の中で25秒で打ち切る。台本に足すなら、50〜60秒に延ばすとよい。手元の長い仕事の道（local-run.ps1 と kumo-set.ps1）で回すかどうかは窓が決める。
- 結果は `<写しの所>/kekka.tsv` に一行ずつ足され、`kai-N/matome.json` にも書かれる。欄は tebura・niju・sec・toki。
