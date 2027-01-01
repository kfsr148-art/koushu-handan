# w1264-yasumi：休みの置き場に在る紙の枠を、列から取れないようにする（紙 w1264-yasumi・枠 1264）

本人の言葉：「取るときに考えられる仕組みを作りゃいいだけの話だろ。」

## 元
- 列（koushu-state の枝 nidaime の narabi/narabi.json）の 1177・1178 は、紙 `w1177-saiki.md`・`w1178-saiki.md` が `shigoto/` に無く `shigoto-yasumi/` に在る。
- 枠 1261 の kakari.js は、紙が `shigoto/` に無い時 `kamiYomi` が `''`（道の書かれていない紙）を返し、「やれる」と読んで取っていた。列の記録：1177 を ichidai が toru で取り（at 1798767316）、84 秒後に kaesu。

## 変えた事（kakari.js）
- `kamiYomi`：紙が `shigoto/` に無い（置き場が 404）時は `false`（読めない `null` とは分ける）。
- `yareruMiru`：`shigoto/` に無い紙は見ない。その枠の見る紙が `shigoto/` に一枚も無ければ `{ ok:false, kamiNai:[名…] }`。
- `toru`：`kamiNai` の枠は印も控えも書かずに残して次の枠へ（答えに `kamiNai:[枠…]`）。
- `toru-na`：`kamiNai` の枠は `{ kamiNai:[名…] }` で断る（印を付けない）。
- 刻では見直さない：何分たっても、紙が `shigoto/` に戻らない限り取らない。紙が `shigoto/` に戻れば、次の取りで前と同じく取れる。
- 回し手 nidaime-shigoto.ps1 は変えていない（回し手は `shigoto/` に在る紙の名でしか toru-na を呼ばない。`kamiNai` の答えは最後の「dame: no」で取らない）。

## 置いた物
| ファイル | 中身 |
|---|---|
| `moto/kakari.js` | 前の字（二代目の本物・SHA256 `4d7e1457…`＝w1261 の後の字） |
| `ato/kakari.js` | 後の字（SHA256 `6dc01619…`）＝ `ireru1264.js --file moto/kakari.js --out ato/kakari.js` の出力 |
| `ireru1264.js` | 入れる台本（英字だけ）。7 か所の目印がそれぞれ一度だけ在る時だけ置き替える（一代目の字が二代目と違っても効く）。写し `<名>.w1264-mae`・node --check が落ちれば戻す・もう入っていれば何もしない |
| `tameshi1264.js` | 写しの列の試し（12 人同時を二回・0 分／30 分／1 時間／2 時間・新しい枠は取れる） |
| `kekka-tameshi1264.txt` | 後の字の出力（RESULT: ALL OK） |
| `kekka-tameshi1264-moto.txt` | 前の字で同じ試し（休みの紙の枠を毎回 2 つ取った） |

## 二代目（この台）に入れた
1-1、`node w1264-yasumi/ireru1264.js` で `~/.claude/kakari.js` を置き替えた（前 `4d7e1457…` → 後 `6dc01619…`・前の字は `kakari.js.w1264-mae`）。本物の列を読むだけで見た：1177・1178 は `kamiNai`、1263 は前と同じ `yarenai`。

## 一代目に入れる（本人が一代目の PowerShell で貼る一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1264-yasumi/ireru1264.js | Out-File -Encoding ascii $env:TEMP\ireru1264.js; node $env:TEMP\ireru1264.js
```
- 先に見るだけなら末尾に ` --dry`。`STOP:` で終われば何も変えていない。`PUT:` で入った。`ALREADY:` はもう入っている。
- 戻し方：`~/.claude/kakari.js.w1264-mae` を `~/.claude/kakari.js` に写し戻す。

## 次の日の数え（無駄）
`node w1261-toreru/kazoe1261.js ~/.claude/kakari.js 2027-01-01T12:00 2027-01-02T12:00`（取ってから返した数。読むだけ）。
