# w1310-korekara-michi 分け 2：二台の ~/.claude/kakari.js に同じ直しを入れ、写しの列で通しで回した数（枠 1310）

本人の言葉（1-2 11:43・字）：「数えないでいい」／（1-1 12:54）：「両方は両方だろうが。」／決め：「余計なもん足すなよ」「測らないとダメだ」

## 入れた直し
- 直しの形は分け 1（`ato/kakari.js`）と一字も同じにした。これから作る道と見る形は二つある。道のすぐ後ろに作る・書く・足す・置くが在る物と、すぐ前に新しい・新たなが在る物。そのうち親の入れ物がこの台に在る道は、無くても「やれない」の理由に数えない。
- 分け 1 の `mae/kakari.js` は、二代目の直す前の `~/.claude/kakari.js` と同じだった（md5 `33065bab…`）。
- 二代目（この台）：`~/.claude/kakari.js.w1310-mae` に控えてから `ato/kakari.js` を写した。node --check は通り、md5 は `95d96e6d…` で `ato/kakari.js` と同じ。
- 一代目：ここからは触れない。下の一行を一代目の PowerShell に貼る。

## 一代目に入れる（この一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1310-korekara-michi/ireru1310.js | Out-File -Encoding ascii $env:TEMP\ireru1310.js; node $env:TEMP\ireru1310.js
```
- 見るだけなら末尾に ` --dry`。
- 出る字の意味：
  - `PUT:`＝入った（控えは `~/.claude/kakari.js.w1310-mae`）
  - `ALREADY:`＝もう入っている
  - `STOP:`＝何も変えていない（今の字が直す前の字とも後の字とも違う）。先に 1264・1270・1272 などの一代目の一行がまだなら、それが訳になる。
  - `FAIL:`＝node --check が落ちて、前の字へ戻した
- ireru1310.js は写しの家で試した：直す前の字で DRY→PUT→ALREADY、違う字で STOP、ファイルが無い時も STOP。二代目の本物は `--dry` で ALREADY だった。

## 写しの列の試し（kumo1310.js・worker1310.js）
- 置き場・家・刻はどれも作り物：`KAKARI_STORE`・`KAKARI_HOME`・`KAKARI_NOW`。本物の列・gh・ntfy には触らない。
- 紙は、一つの枠を二枚に分ける。一枚は道の無い紙、もう一枚は下の六種のどれか。
  - 書く（親在り）
  - 新しく作る（親在り）
  - 書く（親の入れ物も無い）
  - 在る道を読む
  - 無い道を直す
  - 道無し
- 数え方は直す前と後で同じ：終わった時に、分けた紙で誰も取らなかった枚数を種ごとに数える。

### 後（早回し）：12 枠＝24 枚・4 人（一代目 2・二代目 2）・10 刻
手元で回した数：

| 刻の幅 | 直す前：残り | 直した後：残り | 二重取り |
|---|---|---|---|
| 30分 | 8（書く2・新しく2・親無し2・無い道2） | 4（親無し2・無い道2） | 0 |
| 1時間 | 8（同じ） | 4（同じ） | 0 |
| 2時間 | 8（同じ） | 4（同じ） | 0 |

→ これから作るファイルの道の紙（親在り）で残った枚数は、直す前 4 枚、直した後 0 枚（どの刻の幅でも同じ）。
- 無い道を読む紙は、今までどおり「やれない」で残る。
- 親の入れ物も無い書く道（枠 1307 の一枚目の `~/.claude/w1307/shirabe-kekka.md` の形）も、分け 1 の形では残る（下の「残る物」）。

### 同（12人同時・二回）：24 枠＝48 枚・12 人（一代目 6・二代目 6）
- 手元（二代目）で、直した後を一回ずつ回した：
  - 1回目：残り 8（親無し4・無い道4）・二重取り 0・落ち 0
  - 2回目：残り 8（同じ）・二重取り 0・落ち 0・sumi の断り 0
  - 1回目だけ sumi の断りが 1 回出た。訳は置き場の書き込みの取り合いで、その紙を持ったまま実の5秒止まった事。
- 四つ全部（直す前と後・二回ずつ）は 50 秒かかるので雲で回す（作法35）：`scratchpad/jobs/w1310-kumo.js` を押すと job.yml が回し、`reports/cloud-w1310-kumo-*.md` に返る。
- 始めに刻を 1分＝40ms で回した時は、直す前の1回目で二重取り 2 が出た。持っている紙が実の1秒で25分進み、生きている印の TTL（40分）を越えたので、もう一台が外して取り直していた。直しとは関わらないので、刻を 1分＝200ms に遅くした。

## 無駄（直す前と後・同じ数え方）
- 写しの列で、これから作るファイルの道（親在り）の分けた紙が取られずに残った枚数：
  - 早回し：4→0（どの刻でも）
  - 12人同時：8→0（雲で確かめた・下の「雲の数」）
- 本物の列で前に起きた事：枠 1307 の一枚目は、10:23 に列に戻ってから 11:19 まで誰も取らなかった（nidaime:narabi/narabi.json・紙の「見」より）。

## 雲の数（続き 1 で読んだ）
- 走り 53238973876（d0997fd5a の押しで回った・成功・18秒）。結果は main ではなく枝 cloud-out の `reports/cloud-w1310-kumo-20270102-025955.md` に置かれていた。
- 出た字（そのまま）：

```
A mae step 30: pieces 24 taken 16 left 8 {"tsukuru-kaku":2,"tsukuru-atarashii":2,"tsukuru-oya-nai":2,"yomu-nai":2} double 0
A ato step 30: pieces 24 taken 20 left 4 {"tsukuru-oya-nai":2,"yomu-nai":2} double 0
A mae step 60: pieces 24 taken 16 left 8 {"tsukuru-kaku":2,"tsukuru-atarashii":2,"tsukuru-oya-nai":2,"yomu-nai":2} double 0
A ato step 60: pieces 24 taken 20 left 4 {"tsukuru-oya-nai":2,"yomu-nai":2} double 0
A mae step 120: pieces 24 taken 16 left 8 {"tsukuru-kaku":2,"tsukuru-atarashii":2,"tsukuru-oya-nai":2,"yomu-nai":2} double 0
A ato step 120: pieces 24 taken 20 left 4 {"tsukuru-oya-nai":2,"yomu-nai":2} double 0
B mae kai 1: workers 12 pieces 48 taken 32 left 16 {"tsukuru-kaku":4,"tsukuru-atarashii":4,"tsukuru-oya-nai":4,"yomu-nai":4} double 0 crash 0 sumiDame 0
B ato kai 1: workers 12 pieces 48 taken 40 left 8 {"tsukuru-oya-nai":4,"yomu-nai":4} double 0 crash 0 sumiDame 0
B mae kai 2: workers 12 pieces 48 taken 32 left 16 {"tsukuru-kaku":4,"tsukuru-atarashii":4,"tsukuru-oya-nai":4,"yomu-nai":4} double 0 crash 0 sumiDame 0
B ato kai 2: workers 12 pieces 48 taken 40 left 8 {"tsukuru-oya-nai":4,"yomu-nai":4} double 0 crash 0 sumiDame 0
ALL OK (10/10)
```

- 読み：12人同時の二回とも、これから作るファイルの道（親在り）の紙（書く4・新しく4）の残りは、直す前 8 枚→直した後 0 枚。二重取り 0・落ち 0・sumi の断り 0（前と後・二回とも）。早回しも手元と同じ数（4→0）。
- 後も残る物（親無し4・無い道4）は、前と後で同じ数。直しの外の物。

## 残る物
- 一代目の kakari.js にはまだ入っていない（本人の手待ち・上の「一代目に入れる」の一行・`~/.claude/oita-ichiran.md` に一行在り）。
- 分け 1 の形は「親の入れ物がこの台に在る」を条件にしている。なので、新しい入れ物の下に作るファイルの道（例 `~/.claude/w1307/shirabe-kekka.md`）は、まだ「やれない」で残る。
- 二台で字を揃えるため、この紙では分け 1 の形をそのまま入れた。
- 推し：親を一つ上まで見る（`~/.claude/w1307/` が無くても `~/.claude/` が在れば数えない）。これを入れるなら、分け 1 の写しと二台を一緒に直す。
