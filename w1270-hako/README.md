# w1270-hako：どの台も取れない仕事を列から箱へ落とし、返事パネルに箱の数を出す（紙 w1270-hako・枠 1270）

本人の言葉（1-1 13:26〜13:28）：「テーブルの他に、もう一つ、なんかさ、そういうなんだ、テーブルからこぼれたみたいななんか箱っていうのはどうかな。」「返事パネルに箱を置いて、」「その箱を見て、数字が増えてれば、箱箱を調べてっていうから、その時に調べ直して、言い方の問題を直して、列に戻させるっていうだけだから。」「じゃあもうさ、そこはもう手動にしよう。箱に落とした場合、テーブルとか、列から消えるわけじゃん。で、消えたら、取らないわけじゃん、その箱のものは。」「うん、ちゃんと返事パネルの方に表示してよね。」

## 元
- 枠 1263 の紙には、一代目にしか無い道と二代目にしか無い道が一緒に書いてあった。どちらの台も `yarenai` の控えを残して印を付けずに置いたので、10:49 から 13:13 まで列に残った（取る台が無いのに、列の上に居続けた）。
- 前の字では「どちらの台にも無い道だけ」（これから作る物＝`ikkaNai`）しか見分けていなかった。片方ずつ別の道が無い形は、ずっと `yarenai` のままだった。

## 変えた事（kakari.js・取った台が決める）
- `toru`・`toru-na`：この台でやれない枠で、もう一台の控え `yarenai[もう一台]` が在り、その控えの道を今の紙がまだ全部書いている時（＝もう一台もやれない・どちらにも無い道だけの形ではない）は、その項目を `items` から外して `narabi.json` の `hako` に移す（項目はそのまま・`hakoIri {at, by}` を足す）。最優先の段（3）は移さない。
  - 箱の物は `items` に無いので `toru` は取らない。`toru-na` は `{hako:true}` と答えて取らない（「列に無い」の `nashi` にしないので、回し手が紙の印 kami-in で取る事も無い）。
  - 箱の物に `ireru` しても足さない（`{hako:true}`・終了 7・「modosu を使う」と一行）。
  - 片方の台しか控えを残していない物（1266 の形）は箱に入れない（列に残る）。
- `modosu <枠> [--kami <紙の名>]`：箱から出して、元の段のまま（`tier`・`seq` はそのまま）列に戻す。紙は `shigoto/` を見直す（名指しが無ければその枠の紙全部・名指しがあればその一枚）。`yarenai` の控えは消すので、両方の台が見直す。箱に無い時・紙が無い時は終了 6。
- `hako`：箱の中を JSON で出す（枠・段・紙の名・台ごとに無い道・入った刻と台・日ごとの数 `kazu`）。
- `narabi.json` の `hakoKazu {"YYYY-MM-DD"(日本の日): {ochi, modoshi}}`：箱に落ちた数と列に戻した数（14 日残す）。

## 変えた事（nidaime-shigoto.ps1・回し手）
- Get-NoToru：箱の枠の紙は「今は取れない」に数える（回し手が待ちの紙と数えて空回りしない）。
- Invoke-Claim：`toru-na` の `{hako}` は「箱の中・取らない」と一行書いて no。

## 変えた事（返事パネル・v425）
- 釦の段の四段目に「箱 N件」（`#btnHako`・並べ直すで動かせる・`kh_btn_order` の段は四つ）。押すと箱（`#hakoBox`）が開き、一件ごとに 枠の番号・紙の名・取れなかった訳（「1台目に無い：道 ／ 2台目に無い：道」）。
- 材料は `state.json` の `panelView.nidaime.hako`（`panel-view.js` の `hakoOf` が枝 nidaime の `narabi/narabi.json` の `hako` から組む）。字は `panel-core.js` の `hakoView`。
- 二代目の直置きの数（`chokuN`）は箱の枠の紙を数えない（箱の紙は `shigoto/` に残るので）。
- panel-check.js：釦の並びを見ていた所（紙では 23 か所・数え直して 34 か所）を四段目の形に合わせ、検査「紙 w1270 箱」を一本足した。`--static` は手元で 2 分を超えるので見張りに弾かれ、手元では回していない（全部の panel-check は雲）。

## 使い方（センコ）
1. パネルの「箱 N件」の数が増えたら押して、枠の番号・紙の名・訳を見る。
2. 紙（枝 nidaime の `shigoto/<紙の名>`）の言い方を直す（片方の台にしか無い道を二枚に分ける・両方に在る道に書き替える など）。
3. 二代目か一代目で：
   ```
   node ~/.claude/kakari.js modosu <枠の番号>
   ```
   紙を新しい名で置き直した時は `node ~/.claude/kakari.js modosu <枠の番号> --kami <新しい紙の名>`（その一枚だけを見る）。
   `{"modoshita":"<枠>","dan":"…"}` が出れば列に戻った（パネルの数が減り、やれる台が取る）。
4. 箱の中を字で見るだけなら `node ~/.claude/kakari.js hako`。

## 置いた物
| ファイル | 中身 |
|---|---|
| `moto/kakari.js`・`moto/nidaime-shigoto.ps1` | 前の字（二代目の本物・SHA256 `6205c591…`・`232f4b8b…`＝w1265 の後の字） |
| `ato/kakari.js`・`ato/nidaime-shigoto.ps1` | 後の字（SHA256 `0da3e441…`・`4a11407b…`）＝ `ireru1270.js --file moto/kakari.js --ps1 moto/nidaime-shigoto.ps1 --out-dir ato` の出力 |
| `ireru1270.js` | 入れる台本（英字だけ）。目印がそれぞれ一度だけ在る時だけ置き替える（kakari.js 11 か所・ps1 3 か所）。写し `<名>.w1270-mae`・node --check が落ちれば戻す・もう入っていれば何もしない。w1265 の入っていない kakari.js では STOP |
| `tameshi1270.js` | 写しの列の試し（F 10:49 の 1263 の形を通しで：箱に落ちる→パネル 0→1→30 分・1 時間・2 時間どちらの台も取らない→Get-NoToru が取れないと数える→ireru は足さない→紙を直して modosu→パネル 1→0→台が取る／G 1266 の形は箱に入れない／H どちらにも無い道は取る／A 12 人同時を二回／M modosu の断り） |
| `kekka-tameshi1270.txt` | 後の字の出力（RESULT: ALL OK） |
| `kekka-tameshi1270-moto.txt` | 前の字で同じ試し（RESULT: FAIL 21：1263 の形は列に残り箱に落ちない・パネルは 0 のまま） |

## 二代目（この台）に入れた
1-1 13:39:44、`node w1270-hako/ireru1270.js` で `~/.claude/kakari.js`（`6205c591…` → `0da3e441…`）と `~/.claude/nidaime-shigoto.ps1`（`232f4b8b…` → `4a11407b…`）を置き替えた。前の字は `*.w1270-mae`。回し手の ps1 は、今走っている回しが終わって次に起きた時から新しい字になる。本物の列で `node ~/.claude/kakari.js hako` は `{"hako":[],"kazu":{}}`（13:40・今は箱は空）。

## 一代目に入れる（本人が一代目の PowerShell で貼る一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1270-hako/ireru1270.js | Out-File -Encoding ascii $env:TEMP\ireru1270.js; node $env:TEMP\ireru1270.js
```
- 先に見るだけなら末尾に ` --dry`。`STOP:` で終われば何も変えていない（`w1265` が無いと言われたら、先に w1264-yasumi・w1265-zenbu-miru の一行を貼る）。`PUT:` で入った。`ALREADY:` はもう入っている。一代目に ps1 が無ければ `SKIP ps1:`（kakari.js だけで箱は効く）。
- 戻し方：`~/.claude/kakari.js.w1270-mae`（と `nidaime-shigoto.ps1.w1270-mae`）を元の名に写し戻す。
- パネルの箱（panel-view.js・panel-core.js・panel.html）は一代目の koushu-handan が main を取り込めば効く（貼る物は無い）。

## 数える（無駄）
次の日に `node ~/.claude/kakari.js hako` の `kazu`（日ごとの `ochi`＝箱に落ちた数・`modoshi`＝列に戻した数）を読んで返りに書く。
| 日 | 箱に落ちた | 列に戻した |
|---|---|---|
| 1-1（入れた日・13:40 まで） | 0 | 0 |
| 1-2 | 次の日に数える：`node ~/.claude/kakari.js hako` の `kazu["2027-01-02"]` | |
