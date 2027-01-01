# w1265-zenbu-miru：取る時に列を全部見て、その台でやれる物を段の高い順に、一番下の段まで取る（紙 w1265-zenbu-miru・枠 1265）

本人の言葉：「上から一つじゃなくてさ、全部見て取れるものみたいなのできないの？」「取るときに考えられる仕組みを作りゃいいだけの話だろ」

## 元
- `kakari.js` の `saigoMae`（最後の段より先に済ませる物）は、済んでいない枠を台を問わず全部数えていた。二代目にはやれない 1263（`~/.claude/jibun-saiki.ps1` が一代目にしか無い）・1266（`~/.claude/job-stack.json`）と、紙が `shigoto/` に無い枠も数えるので、最後の段の 9194 を二代目は取らなかった（`toru` は `toraNai`、`toru-na` は `saigoMatsu`、回し手の Get-NoToru は「not takeable」）。
- 本物の列を 11:31 に読んだ数え：前の字の `saigoMae` は `1263 1265 1266`、後の字の `saigoMaeMiru` は `1265`（この台が今持っている枠）だけ。

## 変えた事
- `kakari.js` に `saigoMaeMiru(st, cache, d, who)`：最後の段を待たせるのは、この台がやれる物・やっている物だけ。
  - 数えない：この台でやれない枠（紙に書かれた道がこの台に無い＝`yarenai`）・紙が `shigoto/` に無い枠（`kamiNai`）・もう一台が持っていてこの台ではやれない枠。
  - 数える：この台の取りかけ（枠 1176 の「最後は最後」の決めはそのまま）・この台がやれる枠・今読めない紙（`yomenai`）。
  - `toru`：列を上から全部見て、やれない物は飛ばし（印を付けない）、やれる物を段の高い順に一番下の段まで取る。やれる物が一つも無ければ `nashi`（0 件）。
  - `toru-na`：最後の段の断り（`saigoMatsu`）も同じ数え。
- `nidaime-shigoto.ps1` の Get-NoToru（待ちの数え）：最後の段の数えを `K.saigoMaeMiru` に（無い kakari.js では前と同じ数え）。
- 刻では見直さない：やれない物が上に 30 分・1 時間・2 時間残っても、その台はやれる物を取り続ける。

## 置いた物
| ファイル | 中身 |
|---|---|
| `moto/kakari.js`・`moto/nidaime-shigoto.ps1` | 前の字（二代目の本物・SHA256 `6dc01619…`・`ddd63c25…`） |
| `ato/kakari.js`・`ato/nidaime-shigoto.ps1` | 後の字（SHA256 `6205c591…`・`232f4b8b…`）＝ `ireru1265.js --file moto/kakari.js --ps1 moto/nidaime-shigoto.ps1 --out-dir ato` の出力 |
| `ireru1265.js` | 入れる台本（英字だけ）。目印がそれぞれ一度だけ在る時だけ置き替える。写し `<名>.w1265-mae`・node --check が落ちれば戻す・もう入っていれば何もしない。ps1 は在って目印が合う時だけ（無ければ `SKIP ps1:`・kakari.js だけで toru は効く） |
| `tameshi1265.js` | 写しの列の試し（A 12 人同時を二回・B 1-1 11:00 の形を 0 分／30 分／1 時間／2 時間・B2 上のやれない物が一代目の取りかけのまま 2 時間・C 自分の取りかけは最後を待たせる・D 回し手の Get-NoToru の字・E 本物の列の形） |
| `kekka-tameshi1265.txt` | 後の字の出力（RESULT: ALL OK） |
| `kekka-tameshi1265-moto.txt` | 前の字で同じ試し（RESULT: FAIL 9：紙の無い枠が一つ残るだけで最後の段は二回とも一度も取られず、B では二代目が 3111 を取った後 2 時間 0 件） |
| `kazoe1265.js` | 手が空いた分の数え（nidaime-shigoto.log を読むだけ） |

試しの置き場（手元のファイル）は書いている途中の字を読むことがある（本物の GitHub では起きない）。その読みは働き手が数えて読み直した（A1・A2 とも 4 回・取りには数えない）。

## 二代目（この台）に入れた
1-1 11:31:08、`node w1265-zenbu-miru/ireru1265.js` で `~/.claude/kakari.js`（`6dc01619…` → `6205c591…`）と `~/.claude/nidaime-shigoto.ps1`（`ddd63c25…` → `232f4b8b…`）を置き替えた。前の字は `*.w1265-mae`。回し手の ps1 は、今走っている回しが終わって次に起きた時から新しい字になる。

## 一代目に入れる（本人が一代目の PowerShell で貼る一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1265-zenbu-miru/ireru1265.js | Out-File -Encoding ascii $env:TEMP\ireru1265.js; node $env:TEMP\ireru1265.js
```
- 先に見るだけなら末尾に ` --dry`。`STOP:` で終われば何も変えていない。`PUT:` で入った。`ALREADY:` はもう入っている。
- 戻し方：`~/.claude/kakari.js.w1265-mae`（と `nidaime-shigoto.ps1.w1265-mae`）を元の名に写し戻す。

## 手が空いた分（無駄）
`node w1265-zenbu-miru/kazoe1265.js ~/.claude/nidaime-shigoto.log <から> <まで>`。blocked＝紙は待っているのにこの台が一つも取らなかった分の数（下限）。
| 日 | blocked（分） | 最後の段の断り | 働き手を起こした数 |
|---|---|---|---|
| 12-30（入れる前） | 102 | 254 | 263 |
| 12-31（入れる前） | 0 | 0 | 236 |
| 1-1 0:00〜11:31（入れる前） | 9 | 0 | 57 |
| 1-2（入れた次の日） | 次の日に数える：`node w1265-zenbu-miru/kazoe1265.js ~/.claude/nidaime-shigoto.log 2027-01-02T00:00 2027-01-03T00:00` | | |
