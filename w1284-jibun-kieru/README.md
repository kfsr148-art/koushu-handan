# w1284-jibun-kieru：終わった仕事が、次から自分で済みになって列の表から消えるようにする（紙 w1284-jibun-kieru・枠 1284）

本人の言葉（1-1 19:55・声）：「わけも知られてさ、消すようにして。」（1-1 19:56）「ニンニクで。」

## 元（なぜ temachi に落ちたか）
- 形一（1262・1265・1269）：直しは入って押してあるのに、残りが「雲の run の終わりを見る」「次の日に数える」だけだった。決まりの一行が「全部済んだ時だけ MARK: OWARI」なので、働き手は MARK: TOCHUU で返した。回し手はそれを `kakari tochuu` に回し、続きの紙もまた待つだけで TOCHUU、三回目で temachi に落ちた。
- 形二（1271・1272）：残り（一代目に入れる分）は枠 1273 が片付けた。けれども、どの枠の残りを片付ける紙なのかを列が知る手だてが無かったので、1273 が済んでも 1271・1272 には sumi が付かなかった。

## 変えた事（`ireru1284.js` が入れる・目印はどれも一度だけ見つかる事）
1. **待つだけの残りは済みで返す**
   - 決まりの一行（nidaime-shigoto.ps1 の `$rulesOnaji`）に一文を足した。直しが入って押してあり、残りが「待つ（雲の run の終わり・頁が替わる）」か「後の日に数える」だけの時は、働き手が確かめの二行の前に **`残りの種：待つだけ`** の一行を書き、MARK: TOCHUU で終える。直し・押し・人の手が残っている時は書かない。
   - `kakari.js matsu-dake --answer-file <答え> --repo <作業場>`：次が全部揃った時だけ yes を返す。
     - 終わりの行が MARK: TOCHUU である。
     - その一行が在る。
     - 残り（「残り」「次の手」の見出しから後）に、まだ手の要る字が無い（`人手待ち`・`人の手が要`・`本人の手が要`・`本人の手（`・`直しがまだ`・`まだ入っていない`・`未着手`・`押していない`・`押せなかった`・`sute/w`・`exit 5`・`終了 5`）。
     - 作業場の `git status --porcelain` が空である。
   - 回し手の `Set-MatsuDake`（答えの道は二つとも・Test-Kensan の後で錠アの前）：yes なら終わりの行を MARK: OWARI に替え、訳を一行足す（「（残りは待つ・後で数えるだけなので済みで返した・枠 1284）」）。この後も錠ア（枠 1168）が見るので、名を挙げた commit が main に無い時は、今まで通り TOCHUU に戻る。no の時は答えをそのまま返す（今まで通り）。一行は書いたのに no だった時は、ログに訳を一行残す。
2. **別の仕事が残りを片付けたら、元にも済みの印を付ける**
   - **紙に書く行：`- 元の枠：1271・1272`**。書く所は「- 見：」「- 終：」と同じ頭の並び。番号は幾つでもよく、区切りは何でもよい（・、空白）。
   - `kakari sumi` でその枠が済み切った時（紙が全部済んだ時）、その枠の紙（shigoto/）を読んで、この行の番号の枠にも `sumi {at, katazuke:<片付けた枠>}` を付け、列の記録に一行足す。temachi に在る枠も対象。
   - 今だれかが取って走らせている枠には付けない（答えの `katazukeMada`）。自分の番号と、列に無い番号は見ない。続きの紙は元の紙を中に持つので、途中で返った後の続きが済んだ時にも効く。

## 入れた（二代目・1-1）
二代目の本物に入れた（`PUT:`）。控えは `kakari.js.w1284-mae` と `nidaime-shigoto.ps1.w1284-mae`。
- kakari.js：前の SHA256 `70451c4c…`、後 `a2580c9c…`（node --check 通る）
- nidaime-shigoto.ps1：前の SHA256 `4a11407b…`、後 `276d50fe…`（PowerShell の構文読み 通る）

## 入れる（一代目は一代目で・この一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1284-jibun-kieru/ireru1284.js | Out-File -Encoding ascii $env:TEMP\ireru1284.js; node $env:TEMP\ireru1284.js
```
- 見るだけなら末尾に ` --dry` を付ける。出る字の意味：`PUT:`＝入った／`ALREADY:`＝もう入っている／`STOP:`＝何も変えていない。
- nidaime-shigoto.ps1 が無い台では、kakari.js だけに入れる（`SKIP ps1`）。
- 戻す時は、`~/.claude/kakari.js.w1284-mae` と `nidaime-shigoto.ps1.w1284-mae` を元の名に写し戻す。

## 試し（写しの列・本物の列と gh には触らない）
- `node w1284-jibun-kieru/tameshi1284.js <kakari.js> [--rei <temachi の紙の所>]`：置き場は %TEMP% の写しで、刻は KAKARI_NOW で進める。結果は `kekka-tameshi1284.txt`（入れた本物の kakari.js で 60 件すべて OK）と `kekka-tameshi1284-mae.txt`（前の字で 33 件 FAIL）。
  - M：答えの見分け。雲を待つだけ・次の日に数えるだけ・掘りを待つだけ → 済み。人手待ち・本人の手が要る・直しがまだ・行が無い・OWARI で終わる・exit 5 → 途中。作業場がきれい → 済み、commit していない物が在る → 途中。口（CLI）も見る。
  - REI：本物の temachi の紙 5 枚の残りに、待つだけの一行を足して掛けた。1262・1265・1269 は済み、1271・1272 は途中のまま（人の手が要るため）。
  - 後（30 分・1 時間・2 時間ずつ刻を進める）：
    - 形一：1601 は一回で済み。1602（直しがまだ）は三回で temachi になり済みにならない。1603（一回目は本当に途中・続きは数えるだけ）は済み。
    - 形二：1613（元の枠 1611・1612）が済むと、temachi の二つも済み。1614 は途中の間は元の 1615 に付けず、続きが済んだら付けた。1616 は走っている 1617 には付けなかった。割った 1618 は両方済んで初めて 1619 に付けた。
    - 表（`kakari jun`）に残るのは 1602 だけ。
  - 同（12 人同時・一代目 6・二代目 6 を二回・10 枠＋temachi の元 4）：紙は続きも含めてどれも一度だけ取られた。断り 0。済むはずの 12 枠が済み、誰も取らない紙の残る 1708 とその元 1714 は済みにならない。新しく temachi に落ちた数 0。
- `powershell -NoProfile -ExecutionPolicy Bypass -File w1284-jibun-kieru/tameshi1284-ps.ps1`：入れた nidaime-shigoto.ps1 から `Set-MatsuDake` と `Invoke-Kakari` を抜き出して回す。6 件すべて OK（`kekka-tameshi1284-ps.txt`）。
