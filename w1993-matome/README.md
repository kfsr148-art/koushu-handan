# w1993-matome：12-31 朝の五つの直し（紙 1980・1981・1982・1983・1984）を一つにまとめ、本人が貼るのを一回で済ませる（紙 1993）

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（本物は読んだだけ・回した後も前と同じ字なのを見た）。試しは全部 `%TEMP%` の写しの家で回した。入れるのは本人の貼る一行（下の 6）だけ。

## 1 五つの前と後（する事 1・2）

二代目の本物の今の字（12-31 10:2x に読んだ・読むだけ）は、五つの「前の字」と全部合った（settings.json の `hooks.Stop` も前からの一組だけ＝`mae`）。

| 紙 | 家での道 | 前（本物の今の字） | 後 |
|---|---|---|---|
| 1980 | `hooks-w1166\block-wait.js` | `d25228c2` | `5627ffe5` |
| 1981 | `hooks-w1166\sumi-gate.js` | 無い | `688e8c92` |
| 1981 | `settings.json`（`hooks.Stop` の後ろに一組） | `3b2596a8`（Stop 1 組） | 家の道で決まる字（Stop 2 組） |
| 1982 | `kensan.js` | 無い | `93f1d020` |
| 1982＋1984 | `nidaime-shigoto.ps1` | `19e90426` | **`0cd24d69`（二つを重ねた字）** |
| 1983 | `reboot-soon.js` ほか十三 | 紙 1983 の README の「受ける前の字」（十三とも本物と同じ） | 紙 1983 の「入れる字」 |
| 1984 | `kami-matsu.js` | 無い | `eba81d5f` |
| 1984 | `nidaime-iki.ps1` | `2aefa3a7` | `0a3ff4ce` |

**重なるのは `nidaime-shigoto.ps1` だけ**（紙 1982 `7dba2b46` と紙 1984 `7d8a5157`。どちらも ireru23 の後の字 `19e90426` から）。ほかの道は五つの間で一つも重ならない。

### 重ね方（`ato/nidaime-shigoto.ps1`・差分は `sabun/`）
`git merge-file`（三方：紙 1982 の字・元 `19e90426`・紙 1984 の字）で重ね、ぶつかり 0。片方の直しが消えていないのを差分で一つずつ見た：
- 「元 → 紙 1984」の差分の行（59 行）と「紙 1982 → 重ねた字」の差分の行が**一字も違わない**（＝紙 1984 の直しが全部乗った）。
- 「元 → 紙 1982」の差分の行（47 行）と「紙 1984 → 重ねた字」の差分の行が**一字も違わない**（＝紙 1982 の直しが全部乗った）。
- 「元 → 重ねた字」は 104 行足し（紙 1982 の 57＋紙 1984 の 47）。二つが近くを触る所は、kekka を置いた二か所（紙 1984 が `Add-KeptKekka $pick; Hanasu-Matsu $pick; Close-Waku …` に替えた行）の数行前に紙 1982 の `Test-Kensan` が一行入る形で、どちらの行も残っている。
- ASCII だけ・LF・PowerShell の構文の誤り 0。

### どれか一つだけ先に貼られていても入る
ireru26 はファイルごとに「前の字か後の字」なら受ける（混ざってよい）。`nidaime-shigoto.ps1` は `19e90426` に加えて、紙 1982 だけ先に貼った字 `7dba2b46`・紙 1984 だけ先に貼った字 `7d8a5157` も受け、どれでも重ねた字 `0cd24d69` に置き替える。settings.json は `mae`（一組）でも `ato`（sumi-gate の一組が在る）でも受け、`ato` なら替えない。

紙 1992（区切り）：12-31 10:22 の commit `5cc2c8730` が main に在るが、返り `kekka/1992-kugiri-2.md` の終わりが **`MARK: TOCHUU`**（貼る一行も作っていない）なので、する事 6 の決めどおり重ねず、五つで仕上げた（`w1985-kugiri/ato/block-wait.js` `08a52e33` は紙 1980 の後の字 `5627ffe5` から作られているので、後で入れる時は ireru26 の後の家に当てられる）。

## 2 置いた物

| 道 | 中身 |
|---|---|
| `ato/` | 入れる十九の字（家での道と同じ並び・`.gitattributes` は `* -text`＝取り出しても同じ字） |
| `settings-tasu.js` | 紙 1981 の `w1981-sumi/settings-tasu.js` と同じ字（`36494c1a`）。settings.json に一組を字で足す／抜く |
| `ireru26.ps1` | 一行で入れる台本（下の 3） |
| `sabun/` | `nidaime-shigoto.ps1` の差分三つ（元→重ねた字・紙 1982→重ねた字・紙 1984→重ねた字） |
| `tameshi/tameshi26.sh`・`kekka-tameshi26.txt` | する事 4 の試し |
| `tameshi/ichimai.sh`・`kekka-ichimai.txt` | する事 5（入れた後の家で五つの働き） |
| `tameshi/doji.sh`・`kekka-doji.txt` | 同（12 人同時で二回） |

## 3 ireru26.ps1（ireru23 と同じ作り）

1. `-Commit` の版から `w1993-matome/ato/` の十九と `settings-tasu.js` を取り、SHA256 を決めた字と比べる。一つでも違えば何も変えない。
2. 家の指紋（十九・settings.json の形）と替えない六つ（push-mine `d783397e`・mae-timeout `01441133`・byou-tasu `ada39793`・kami-in `29b3a627`・hataraki-dai.ps1 `0bed3128`・hataraki-dai.json が無い事）を見る。違えば何も変えない。全部後なら「もう入っている」。block-wait.js を替える時は、置く前に `%TEMP%` の写しの見張りで構文と四つの一手（紙 1980 の ireru24 と同じ）を見る。
3. 紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 `Local\ClaudeGitPushGate`・`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock` の生きた pid）。待ち終わった所から終わりまで押しの錠を持つ。
4. もう一度指紋を見て、写しを二つ（`~\.claude\backup-w1993-<刻>\`（`shimon.tsv` に前の指紋）・`%TEMP%\ireru26-<刻>\mae\`）。
5. 置き替える：同じ所に一時の名で書いてから一度に入れ替える（`[IO.File]::Replace`・無かった物は Move）。引かれる物（kensan.js・kami-matsu.js・sumi-gate.js）が先、settings.json が最後。
6. 字・構文（ps1 は Parser・js は一つの node から `node --check`）・settings.json の形を見て、駄目・途中で落ちた時は写しから全部戻す（前に無かった物は消さずに残す＝戻った形は引かない）。

`-Modosu`：一番新しい `backup-w1993-<刻>` の字へ戻す（後の字の物だけ・settings.json は足した一組だけを字で抜く・前に無かった三つは残す）。入れた形でも写しの形でもない物が一つでも在れば何も変えない。紙の走りは入れる時と同じく待つ（`nidaime-shigoto.ps1` を走っている紙の下で替えないため）。

結果は `~\.claude\ireru26.log` と koushu-state 枝 nidaime の `kekka/w1993-ireru26.md`。紙 1984 の ireru26 も同じ名の記録 `ireru26.log` を使うが、紙 1984 の一行は貼らずにこの一行で済ませるので重ならない（書き足しなので重なっても壊れない）。

試しで見つけて直した所：PowerShell の名は大小を見分けないので、元の置き場の名 `$MOTO` と取り置きの所 `$script:moto` が同じ物になり、一回目の「入る」が「元が無い」で止まった（`kekka-tameshi26.txt` の一行目の NG・何も変えていない）→ `$SrcMei` に替えた。前の写しの所 `$mae` も前の字の表 `$MAE` と同じ名なので `$maeDir` に替えた。

## 4 写しの家で通した（する事 4・`tameshi/kekka-tameshi26.txt`）

写しの家＝本物の今の二代目の字の写し（十九・settings.json・替えない六つ・heavy-local.js）。押しの錠は試しだけの名。

| 場合 | 結果 |
|---|---|
| 入る | 入れた・十九とも後の字・settings `ato`（Stop 2 組）・置いた 20 |
| 二度貼る | もう入っている・何も変えていない |
| 戻る（-Modosu） | 戻した・十六と settings.json が前の字（settings `3b2596a8` に一字も違わず戻った）・前に無かった三つは残る |
| 戻るを二度 | もう戻っている・何も変えていない |
| 戻した後にまた入る | 入れた（置いた 17） |
| 紙 1982 だけ先に貼った家 | 入れた（shigoto `7dba2b46` → `0cd24d69`） |
| 紙 1984 だけ先に貼った家 | 入れた（shigoto `7d8a5157` → `0cd24d69`） |
| 紙 1980・1981 を先に貼った家 | 入れた・settings.json は替えない |
| 指紋違い（shigoto が受けない字） | 何も変えていない |
| 替えない物の違い（kami-in.js） | 何も変えていない |
| 元の字違い | 何も変えていない |
| 置いた後に崩れる | 前の字に戻した |
| 途中で落ちる（三つ目） | 前の字に戻した |
| 紙が走っている（slot の錠に生きた pid） | 待ち切って何も変えていない |
| 紙が走っている間は待ち、終わったら入る | 5 秒待って入れた |

## 5 入れた後の写しの家で五つの働き（する事 5・`tameshi/kekka-ichimai.txt`）

ireru26 で入れた後の写しの家の字だけを使い、一枚の紙の流れの順（取る → 始める → 一手 → 返り → 終わる）に、前の紙の試しの台本を入った字へ向けて回した。`nidaime-shigoto.ps1` の関数は入った字（`0cd24d69`）から字の木で取り出した。`claude -p` を起こす全体の走り（本物の紙）は写しの家では回していない。

| 働き | 見た物 | 結果 |
|---|---|---|
| 同じ道の紙が待つ（紙 1984） | 入った shigoto の `Invoke-Matsu` と入った kami-matsu.js | A が持つ間 B は見送り・A を放した後に B が取る・続き C は 7001 が OWARI の後に取る。7 件 ok |
| 05:35 と 06:22 の時計で仕事が始まる（紙 1983） | 入った reboot-soon.js（RS_NOW） | 05:35・06:22 とも答え 0（始める）。前の字（本物を読んだだけ）は 3（始めない） |
| 60 秒に縮む（紙 1980） | 入った block-wait.js に道具の時間切れ 120 秒の一手 | `node tools/kazoe.js` は timeout 60000 で通す・`git commit -m x` は今まで通り弾く。写しの家の block-wait.log に「縮めた（道具の時間切れ 120 秒→60 秒）」の一行 |
| 証拠の一行が記録に出る（紙 1982） | 入った shigoto の `Test-Kensan` と入った kensan.js | 合う・合わない・形が無いが kensan.jsonl に 3 行・kensan-hi.json の日ごとの数 3 |
| 検査に落ちると終われない（紙 1981） | 写しの家の settings.json の Stop の二つ目の組が引く sumi-gate.js | 通る時は通す・落ちる .js は止める・2 回目も止める・3 回目は「人へ」で通す。4 件 OK |

## 6 同・無駄（`tameshi/kekka-doji.txt`）

入れた後の写しの家の字を、前の紙の同時の試しに掛けた。

| 物 | 12 人同時 × 二回 |
|---|---|
| kami-matsu.js（紙 1984 の tameshi26.js） | 二回とも 紙 24 枚が一度ずつ・**二重に取った紙 0**・同じ道が重なって動いた 0（三回目に 16 人でも同じ） |
| kensan.js --kiroku（紙 1982 の doji12.js） | 24 行・壊れた行 0・**失われた行 0**・日ごとの数 24（合う 12・合わない 12） |
| sumi-gate.js（紙 1981 の doji12.js） | 二回とも **間違って止めた 0**・止まり切り 0・見落とし 0 |

無駄（今＝入れる前の家と並べる）：
| 物 | 今 | 入れた後 |
|---|---|---|
| 一手番で増える秒 | 0 | 終わる時の sumi-gate：12 人同時の混んだ機で、何も変えていない手番 1.6〜1.7 秒（中央）・.js を変えた手番 3.7 秒・落ちる手番 5.7 秒。block-wait の縮めは 0（同じ一本の中）。kensan は返り一つで 0.3〜0.6 秒。kami-matsu は行の無い紙 0（js を起こさない）・行の在る紙 0.13〜0.34 秒 |
| 押しの錠の待ち | — | ireru26 が錠を持つのは待ち終わりから終わりまで。一回の入れ全体で 10 秒ほど（写しの家・`backup` の刻 10:40:42 → 記録の刻 10:40:51） |
| 見張りの時間切れの数 | 紙 1980 の 212 回の命令で 212 回弾く | 141 回（71 回は 60 秒に縮めて通す・書き込みの git 101 回は今まで通り弾く。紙 1980 の数） |

## 7 貼る一行（本人が PowerShell の窓に貼る）

GitHub の commit `b93c1f4af43b46fb97ae6720b10165da42fddc49`（main に在る番号）から `ireru26.ps1` を取り、SHA256 が `cc9d031c1f93dcbe2381b0cbf77ea64597e1d31e121926c784d71cfe292deb7e` の時だけ走らせる（違えば走らせない）。中で紙の走りが終わるまで 10 秒おきに 60 分まで待つ。**紙 1980・1981・1982・1983・1984 の一行はどれも貼らず、これ一つだけを貼る**（どれかを先に貼ってあっても入る）。

```
$c='b93c1f4af43b46fb97ae6720b10165da42fddc49';$f="$env:TEMP\ireru26-matome.ps1";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w1993-matome/ireru26.ps1" -OutF $f;if((Get-FileHash $f).Hash-eq'cc9d031c1f93dcbe2381b0cbf77ea64597e1d31e121926c784d71cfe292deb7e'){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA違い・走らせていない'}
```

最後に `ireru26: 入れた（十九とも後の字・…）` と出れば済み。`待っている（…）` の行が出ている間は紙の走りを待っている（60 分まで）。

### 7-1 貼る一行を写しの家で頭から終わりまで通した（12-31 10:44・`tameshi/ichigyou.sh`・`tameshi/kekka-ichigyou.txt`）
上の一行の終わりに `-Ie <写しの家> -NoKekka` だけを足して（ほかは一字も変えず GitHub の raw から取って）回した。本物の `~/.claude` の字は回した後も前と同じ（十九・settings `3b2596a8`・`ireru26.log` と `backup-w1993-*` は無いまま）。

| 家 | 結果 |
|---|---|
| 本物の今の二代目の字の写し | `ireru26: 入れた（十九とも後の字・settings.json の hooks.Stop の後ろに一組・ps1 と js の構文の誤り 0・置いた 20・…）`・block-wait `5627ffe5`・shigoto `0cd24d69`・iki `0a3ff4ce`・reboot-soon `789a2fc6`・settings の形 `ato` |
| 同じ家にもう一度 | `ireru26: 入れていない：もう入っている（十九とも後の字・settings.json の一組も在る）。何も変えていない` |
| 同じ家で戻し方（`-Modosu` を足す） | `ireru26: 戻した（16 のファイルを入れる前の字に戻した・settings.json は sumi-gate の一組だけ抜いた・…）`・block-wait `d25228c2`・shigoto `19e90426`・settings `3b2596a8`（前と一字も違わない）・形 `mae` |

## 戻し方（二代目）
上の一行の `-Commit $c` の後ろに ` -Modosu` を足して貼る（一番新しい `~\.claude\backup-w1993-<刻>\` の字へ戻す・settings.json は足した一組だけ抜く・前に無かった kensan.js・kami-matsu.js・sumi-gate.js は消さずに残し、戻った字からは引かれない）。
