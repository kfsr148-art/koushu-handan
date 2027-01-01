# w1294-surechigai：再起動の直前に途中で返っても、残りの紙が消えないようにする（紙 w1294-surechigai・枠 1294）

本人の言葉（1-2 04:47〜04:49・声）：「うんと、それが起きないようにちょっと考えて直して」「他の仕組みと当たらない。」「だからそれを試した上でできるなら直して。」／訊いた事：手放す仕組みと1277と一緒に試して、当たらなければ直す形か → 「ニンニクで、」
決め：「余計なもん足すなよ」

## 元（なぜ消えたか・枠 1178 の記録）
列の kiroku（narabi.json）：21:44:42 二代目が `w1178-saiki-tsuzuki-2.md` を toru → 21:45:52 再起動の前の手放し（`nidaime-jibun-saiki.ps1` の node の行・`ji:'tebanasu'`）で `taken=null`・`hashiru=[]` → 21:46:12 その紙の返り（MARK: TOCHUU）が kekka/ に置かれる。
- 回し手の `Close-Waku`（`nidaime-shigoto.ps1`）は `kakari.js tochuu 1178 --kami <残りの紙> --moto w1178-saiki-tsuzuki-2.md` を呼ぶ。
- `tochuu` は頭で `!x0.taken || x0.taken.by !== who` なら「自分の取りかけではない」で断る（印は手放しで外れている）→ 残りの紙は shigoto/ に置かれず、`tsuzuki-2` は `kamiSumi` に入らない。続く `kaesu` も同じ訳で断られる（ログに一行だけ・列には何も残らない）。
- `tsuzuki-2` は kekka/ に返りが在るので、回し手はもう取らない（kekka の一覧）。→ 1-2 04:47 に `w1178-modori.md` が済んでも `nokori=[tsuzuki-2]` で枠は済まず、列に残った（04:49 にセンコが手で済み）。
- 同じすれ違いは返りが MARK: OWARI の時にも在る（`sumi --kami` が「自分の取った枠ではない」で断る）。一枚の枠なら誰も取り直さず、割った紙の枠なら残りが済んでも済まない（写しの試し S4・S7 で出した）。

## 変えた事（`kakari.js` だけ・`ireru1294.js` が入れる・目印 4 か所はどれも一度だけ見つかる事）
- `tochuuNushi(x, who, moto)` を足した：印が在れば今まで通り「自分の印か」。印が無い（手放された・走っている紙も無い）時は、`--moto` の紙がその枠の済んでいない紙なら、その返りを受ける。
- `tochuu` の二か所（頭と列を書く所）を `tochuuNushi` に替えた → 残りの紙が shigoto/ と `x.kami` に足され、`--moto` は `kamiSumi` に入る（w1277 の代わりの形のまま）。三回目は今まで通り temachi。
- `sumi --kami <紙>` の一か所を同じに替えた → 手放された後の OWARI も `kamiSumi` に入り、紙が全部済めば枠は済み。
- 変えていない物：手放す側（`tebanasu.js`・`nidaime-jibun-saiki.ps1`）・回し手（`nidaime-shigoto.ps1`）・`toru`／`toru-na`・`kaesu`・`job-sync.js`・パネル。
- 印の付いている枠（手放しの後にどちらかの台が取り直した枠）は、今まで通り断る（二重に進まない）。

## 入れた
- 二代目（取った台・この台）：`node ireru1294.js` で `~/.claude/kakari.js` に入れた（前 SHA256 `c0543ee4…` → 後 `477c0905…`＝`ato/kakari.js`・控え `kakari.js.w1294-mae`・node --check 通る・二度目は `ALREADY`）。
- 一代目：今の字（w1291 を入れた後＝`w1290-shirushi/ato/kakari.js` に `ireru1291.js` を当てた物・`ichidai-moto/kakari.js`）に `--out-dir` で当てて通した（`ichidai-ato/kakari.js`・4 か所とも一度だけ・node --check 通る）。

## 一代目に入れる（この一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1294-surechigai/ireru1294.js | Out-File -Encoding ascii $env:TEMP\ireru1294.js; node $env:TEMP\ireru1294.js
```
- 見るだけなら末尾に ` --dry`。出る字：`PUT:`＝入った／`ALREADY:`＝もう入っている／`STOP:`＝何も変えていない（w1277 が無い時も STOP）。
- 戻し方：`~/.claude/kakari.js.w1294-mae` を `kakari.js` に写し戻す。
- ireru1294.js は `build1294.js` が `src/ireru-tpl.js` と中の目印から作る（ASCII だけ）。

## 試し（写しの列・本物の列と gh と ntfy と本物の再起動には触らない）
`node tameshi1294.js <kakari.js> --part A|B`（置き場は kakari.js の dirStore・台ごとに別の家・刻は KAKARI_NOW・手放しは二つの形：再起動の道〔`nidaime-jibun-saiki.ps1` の node の行をそのまま〕と `tebanasu.js`〔`moto/tebanasu.js` を kakari.js の隣に写して回す〕）。返りが kekka/ に在る紙は取り直さない（回し手と同じ）。
- A（刻を 30 分・1 時間・2 時間ずつ進める）：S1 再起動の道で手放し→TOCHUU→残りの紙が列に在り、もう一台が取って OWARI→済み・済んだ後に取る物は残らない／S2 tebanasu.js で同じ（残りは同じ台）／S3 手放しの後にもう一台が取り直した枠へ遅れた TOCHUU→断る・何も置かない・印はもう一台のまま→もう一台の OWARI で済み／S4 割った紙（a・b）を手放し→a TOCHUU・b OWARI→まだ済まない→a の残り OWARI→済み／S5 三回目の TOCHUU が手放しの後→temachi（今まで通り）／S6 手放し無し（w1277 のまま）／S7 手放し→OWARI→済み。
  - 後の字：二代目の字 `kekka-tameshi1294-A.txt`・一代目の字 `kekka-tameshi1294-A-ichidai.txt` とも ALL OK（69）。
  - 前の字：`kekka-tameshi1294-A-moto.txt` FAIL 39（24 OK）：残りの紙が置かれない・紙が全部返っても済まない。
- B（同・12 人同時・一代目 6・二代目 6・二回・20 枠：すぐ済む・途中一回・二回・割った紙）：回している間に台を一つずつ「再起動」する（その台は新しく取らない・走っていた紙は返る・印を手放す・戻る）。一回目は二代目を再起動の道・一代目を tebanasu.js、二回目は逆。
  - 後の字（二代目 `kekka-tameshi1294-B.txt`・一代目 `kekka-tameshi1294-B-ichidai.txt`）：二回とも 20/20 済み・手放しの後に返った紙 5・5／7・7・消えた残りの紙 0・手放し無しの二重取り 0・枠は 20 のまま。
  - 前の字（`kekka-tameshi1294-B-moto.txt`）：一回目 済まない 2 枠（1704・1716）・二回目 3 枠（1709・1712・1720）・消えた残りの紙 1・2。
- 検（前の枠の試しを後の字で・ほかの仕組みと当たらないか）：`tameshi1277.js` ALL OK（MUDA 0）・`tameshi1290.js --part A` 19 OK・1 FAIL（A16：一代目の道 `C:\Users\user\…\panel-view.js` を決め打ちで読む所・前の字でも同じ 1 FAIL）・`--part B` ALL OK（4）・`tameshi1291.js --part A` ALL OK（17）・`--part B --kaisu 2 --byou 10` ALL OK（8・二重取り 0・止まった秒 0）。結果は `kekka-kensa1294-*.txt`。

## 無駄（紙が全部返り済みなのに済まずに列に残った仕事の数・同じ数え方：済んでいない・temachi でない・印が無い・`x.kami` の紙が全部 kekka/ に在る枠）
- 写しの列：A（三つの刻の和）前 15 → 後 0／B 前 2・3 → 後 0・0。
- 本物の列：直す前 1（1178・1-2 04:47〜04:49）→ 今（入れた後・読むだけ）0。
