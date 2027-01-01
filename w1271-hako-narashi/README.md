# w1271-hako-narashi：箱に落ちた止まった枠を、抱えている台が手放して列から外す（紙 w1271-hako-narashi 続き1・枠 1271 する事 3）

本人の言葉（1-1 13:27・声）：「箱に落とした場合、テーブルとか、列から消えるわけじゃん。で、消えたら、取らないわけじゃん、その箱のものは。」

## 元
- パネルの釦「箱 N件」（v426）は三つを出す：止まった枠（`main:state.json` の `panelView.stall.rows`・一代目が書く）・貼り待ち・枠 1270 のどの台も取れない仕事（`narabi.json` の `hako`）。
- 三つ目は w1270 の kakari.js が列から外している。一つ目の止まった枠は列（`narabi.json` の `items`）に残り、抱えている台の印もそのままだった（1-1：1247 が箱に出ているのに一代目が抱えたまま）。
- もう一つ：`oseru`（押す前の関門）は列に無い枠を見ないので、箱に移した枠でも、手放した台がそのまま押せてしまう。

## 変えた事（kakari.js・`ireru1271.js` が入れる・w1270 の後の字に 9 か所）
- 置き場に `getMain(p)`：gh は `repos/…/contents/<p>?ref=main`、試しの手元の置き場は `<store>/_main/<p>`。読めない時は null。
- `tomariNo(st)`：`state.json` の `panelView.stall.rows` の枠の番号（一回の呼びで一度だけ読む）。読めない時は null＝何も落とさない（列は前のまま動く）。
- `tomariOtosu(d, who, st)`：列の枠で止まった枠の一覧に在る物を、w1270 の `hakoIreru` で箱へ移す（`hakoIri.tomari = 1`・項目に `tomariOchi = 1`・日ごとの数 `hakoKazu.ochi` に足す）。
  - 印がこの台の物と、印の無い物だけ。もう一台の印の物はその台に任せる（その台の次の呼びで同じ事をする）。最優先の段（3）は移さない。
  - `modosu` で戻した枠（`tomariOchi` が残る）は、同じ止まりではもう落とさない。
- `toru`・`toru-na`・`ima` が、列を書く同じ一回の中（sha の前提）で `tomariOtosu` を呼ぶ。出力に `tomari: [枠]`（その呼びで落とした物）。
  - 箱の物は w1270 のまま：`toru` は見ない・`toru-na` は `{hako:true}`・`ireru` は終了 7・`modosu` で列へ戻す。
- `oseru`：箱に在る止まった枠は、名指しされた時か、この台が落とした時に断る（push-mine の終了 5＝押さずに捨てる）。

パネルは変えない：箱の中身で、止まった枠と同じ番号の箱の物は二重に出さない（v426 の `hakoNaka`）。

## 試し（写しの列・`tameshi1271.js`）
`node w1271-hako-narashi/tameshi1271.js [<kakari.js>]`（置き場は %TEMP% の写し・本物の列と gh は触らない）
- T（1-1 の 1247 の形）：二代目の `ima` で自分の止まった枠が箱へ・一代目の印の 1247 は一代目に任せる → 一代目の `ima` で 1247 を手放して箱へ・`oseru` が断る → 印の無い止まった枠も `toru` が取らず箱へ・最優先は残る・列に無い番号は何も足さない
- 後：30分・1時間・2時間たって両方の台が `ima`・`toru`・紙の名ごとの `toru-na` をしても、箱の物はどの台も取らず箱に在る。`ireru` は終了 7
- 戻す：`modosu 1247` で列へ。止まりの行が残っていても落とし直さず、台が取る。日の数 ochi 3・modoshi 1
- 無し：`state.json` が無い時は何も落とさず、今まで通り取る
- 同：12 人同時（一代目 6・二代目 6）を二回。止まった枠 3 つは一度ずつ箱に入り取られない・ほかは一度ずつ取られる・なくなる枠 0・ochi 3

| ファイル | 中身 |
|---|---|
| `moto/kakari.js` | 前の字（二代目の本物＝w1270 と w1272 の後・SHA256 `ba0e69a3…`） |
| `ato/kakari.js` | 後の字（SHA256 `cf87928d…`）＝ `node ireru1271.js --file moto/kakari.js --out-dir ato` の出力 |
| `ireru1271.js` | 入れる台本（英字だけ）。目印がそれぞれ一度だけ在る時だけ置き替える（9 か所）。写し `kakari.js.w1271-mae`・node --check が落ちれば戻す・もう入っていれば `ALREADY:`・w1270 が無ければ `STOP:` |
| `kekka-tameshi1271.txt` | 後の字の出力（RESULT: ALL OK） |
| `kekka-tameshi1271-moto.txt` | 前の字で同じ試し（RESULT: FAIL 21：止まった枠は列に残り、取られ、oseru も通した） |

本物の `~/.claude/kakari.js`（二代目）へは `--dry` だけ回した（1-1・9 か所とも一度だけ在り node --check 通る・何も書いていない）。

続き2（1-1 14:10）：二代目の本物に枠 1272 が `dan` を足し、`module.exports = { dan, ageru, …` になったので、9 か所目の目印を `module.exports = { ` だけにした。`moto/` を今の本物（w1272 の後）の写しに替え、`ato/` を作り直して試しを回し直した（後の字 ALL OK・前の字 FAIL 21）。本物へは `--dry` だけ（9 か所とも一度・node --check 通る）。本物の `state.json` を `tomariNo` で読めるのも見た（読むだけ・その時の止まった枠は 1247 の一件で、列には無い）。

## 入れる（二代目・一代目とも同じ一行）
この紙の作業場の決まりでは `~/.claude` を書けないので、まだ入れていない。

入れた（枠 1274・紙 w1274-tebanasu-ireru・1-1 14:23）：二代目の本物 `~/.claude/kakari.js` に入れた（`PUT:`・前 SHA256 `ba0e69a3…`＝`moto/`・後 `cf87928d…`＝`ato/`・写し `kakari.js.w1271-mae`・node --check 通る・枠 1272 の `dan` は残る）。その時の本物の列：`hako` は `{"hako":[],"kazu":{}}`、止まった枠は 1247 の一件で列に無いので落とした物は0。一代目の分は枠 1273。
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1271-hako-narashi/ireru1271.js | Out-File -Encoding ascii $env:TEMP\ireru1271.js; node $env:TEMP\ireru1271.js
```
- 先に見るだけなら末尾に ` --dry`。`PUT:` で入った・`ALREADY:` はもう入っている・`STOP:` は何も変えていない（w1270 が無いと言われたら先に w1270-hako の一行）。
- 戻し方：`~/.claude/kakari.js.w1271-mae` を `kakari.js` に写し戻す。

## 数える（無駄）
次の日に `node ~/.claude/kakari.js hako` の `kazu`（日ごとの `ochi`＝箱に落ちた数・`modoshi`＝列に戻した数）と、パネルの箱の「消す」を送った数を読んで返りに書く。
