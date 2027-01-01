# w1277-tsuzuki-sumi：途中で返った仕事が、続きが終わったら済みになるように直す（紙 w1277-tsuzuki-sumi・枠 1277）

本人の言葉（1-1 14:30・声）：「ニンニク増しで、なんでそんな風に壊れてんの？」「両方は両方だろうが。」

## 元（なぜ壊れていたか）
- 枠 1175 の `tochuu` は続きの紙 `<元>-tsuzuki-N.md` を `x.kami` に足すだけで、途中で返った元の紙はそのまま `x.kami` に残った。
- 枠 1226 の `sumi` は `x.kami` が全部 `x.kamiSumi` に入るまで枠を済みにしない。元の紙は誰も `sumi` しない（OWARI で返るのは続きの紙）ので、続きが OWARI でも枠は済みにならなかった（1268・1274）。
- 一緒に見つかった物（割った紙・12 人同時の試しで出た）：
  - 割った紙の一枚が途中で返ると、同じ台でほかの紙が走っていても `tochuu` が台の印を外していた → 走っていた紙の `sumi` が「自分の取った枠ではない」で断られ、枠は済まない。
  - `tochuu` は続きの紙を先に shigoto/ に置き、列はその後に書く。その間に続きの紙を取った台は、列が知らないまま回していた（続きが先に済んで元の紙の代わりが付かない・同じ続きを何度も取る）。

## 変えた事（kakari.js・`ireru1277.js` が入れる・2 か所・1271 の直しが有っても無くても同じ目印）
1. `tochuu`：続きの紙を、元の紙（`--moto` の紙が `x.kami` の済んでいない紙なら それ・`--moto` が無ければ済んでいない紙が一枚だけの時のその紙）の代わりにする。元の紙は `x.kamiSumi` に入る（`x.kami` には残すので、shigoto/ に元の紙が残っていても `ireru` で足し直されない）。`x.tochuu.kawari` に元の名。
   - 返った紙は `x.hashiru` から外す。同じ枠のほかの紙がまだ走っていれば台の印は残す（枠 1226 の `kaesu` と同じ）。
   - 三回目（temachi）は代わりにしない（続きは temachi/ へ・今まで通り）。
2. `toru-na`：`-tsuzuki-N.md` の紙が shigoto/ に在っても `x.kami` にまだ無ければ取らない（答え `{tsuzukiMada}`・waku が無いので回し手は「取らない」で次の回りにまた見る）。

これで続きが OWARI で返ると `sumi` の残りが無くなり枠に sumi の刻が入る。割った紙のほかの紙が残っている間は、今まで通り済みにしない。

## 試し（写しの列・`tameshi1277.js`）
`node w1277-tsuzuki-sumi/tameshi1277.js [<kakari.js>]`（置き場は %TEMP% の写し・刻は KAKARI_NOW・本物の列と gh は触らない）
- 後：30 分・1 時間・2 時間ずつ刻を進めて、途中で返る一回（K1）・二回（K2）→ 続きが OWARI で済み／三回（K3）→ temachi で済みにならない／二代目で途中・一代目が続きを OWARI（KH）→ 済み／途中の後に `ireru` し直し（KI）→ 済み／割った紙の一枚だけ途中（W1：もう一枚が先に OWARI・W2：続きが先に OWARI → どちらも両方済んで初めて済み／W3：もう一枚を返したまま → 済みにならない）
- 同：12 人同時（一代目 6・二代目 6）を二回。10 枠（すぐ済む・途中一回・二回・割った紙の一枚が途中・誰も取らない紙が残る枠）。紙は続きも含めて一度ずつ取られ、全部 OWARI の 9 枠は済み、残る紙の在る 1509 は済みにならない。

| ファイル | 中身 |
|---|---|
| `moto-a/kakari.js` | 1271 の直しの無い字（SHA256 `ba0e69a3…`＝w1271-hako-narashi/moto） |
| `moto-b/kakari.js` | 1271 の直しの有る字（SHA256 `cf87928d…`＝二代目の本物の入れる前） |
| `ato-a/kakari.js`・`ato-b/kakari.js` | `node ireru1277.js --file moto-X/kakari.js --out-dir ato-X` の出力（`e39d9a78…`・`70451c4c…`） |
| `kekka-ato-a.txt`・`kekka-ato-b.txt` | 後の字：RESULT: ALL OK（ato-b は 5 回続けて回して 5 回とも ALL OK） |
| `kekka-moto-a.txt`・`kekka-moto-b.txt` | 前の字：RESULT: FAIL 27 |
| `ireru1277.js` | 入れる台本（英字だけ）。目印がそれぞれ一度だけ在る時だけ置き替える。写し `kakari.js.w1277-mae`・node --check が落ちれば戻す・もう入っていれば `ALREADY:` |
| `sumi-in1277.js` | 列の「終わったのに済みが無い枠」を数える（`--dry`）・`--waku N` でその枠に済みを付ける（続きの kekka が MARK: OWARI で終わる時だけ） |

## 無駄（終わったのに済みが付いていない枠の数）
- 写しの列（tameshi1277.js の MUDA）：前の字 32 → 後の字 0。
- 本物の列（`sumi-in1277.js --dry`・1-1）：直す前 1（1274）→ 1274 に済みを付けた後 0。

## 入れた（二代目・1-1）
二代目の本物 `~/.claude/kakari.js` に入れた（`PUT:`・前 SHA256 `cf87928d…`・後 `70451c4c…`＝`ato-b/`・控え `kakari.js.w1277-mae`・node --check 通る）。
本物の列で 1274 に済みを付けた（`sumi-in1277.js --waku 1274`・`kamiSumi` に `w1274-tebanasu-ireru.md`・`tochuu.kawari`・sumi の刻）。

## 入れる（一代目は一代目が自分で・同じ一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1277-tsuzuki-sumi/ireru1277.js | Out-File -Encoding ascii $env:TEMP\ireru1277.js; node $env:TEMP\ireru1277.js
```
- 先に見るだけなら末尾に ` --dry`。`PUT:` で入った・`ALREADY:` はもう入っている・`STOP:` は何も変えていない。
- 戻し方：`~/.claude/kakari.js.w1277-mae` を `kakari.js` に写し戻す。
