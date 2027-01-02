# w1327-juuroku-wake：もう一台へ当てる差分（枠 1327・分け 4／分け 6 で作り直し）

分け 1（kakari.js：wakeru を必ず決まった枚数・均一に）と分け 5（枚数を32に・nidaime-shigoto.ps1 の頼みの字）と分け 6（wakeru が32枚の紙と列の書き換えを一回の押しで置く）で変えた二つを、もう一台の `~/.claude` に当てる差分。

## 分け 6 で作り直した所（kakari.js.patch）

- 元は同じ `~/.claude/kakari.js.bak-w1327`（sha256 `ad24c126…eaa7bf`）。当てた後の `kakari.js` は sha256 `7c80468b…e5431f`（伏せた書き置きの一行のほかは、こちらの分け 6 の後の物と同じ）。
- 足した物：`ghStore.matome`（枝の先を読み→木を一つ作り→commit を一つ作り→枝の先を早送りだけで進める＝紙32枚と `narabi/narabi.json` が一つの commit で入る・途中で切れたら何も入らない・先が動いていたら読み直す・35 秒で切る）、`dirStore.matome`（写しの置き場の同じ口）、`kawaruMatome`。`wakeru` は紙を一枚ずつ押さず、これで置く。
- 前の `kakari.js.patch`（分け 4）をもう当てた機では、手順 2 の写し `kakari.js.bak-w1327` を `kakari.js` に戻してから、この差分を当てる（元は同じ写し）。

## 置いた物

| ファイル | 何の違いか |
|---|---|
| `kakari.js.patch` | `~/.claude/kakari.js.bak-w1327` → 分け 6 の後の `~/.claude/kakari.js`（`WAKE_MAI = 32`・`WAKE_HI = 3`・`WAKE_NAKAMI_MIN = 20`、`kinitsuMiru`・`sanjuUmare`、wakeru／wakenai／mite の断りと言葉、`matome`・`kawaruMatome`＝一回の押し） |
| `nidaime-shigoto.ps1.patch` | `~/.claude/nidaime-shigoto.ps1.bak-w1327` → 今の `~/.claude/nidaime-shigoto.ps1`（`$rulesWake` の一行：ちょうど32枚・量の行・取った時は wakenai 不可） |

- `git diff --no-index` で作った git の形（`a/kakari.js` → `b/kakari.js`）。`-p1` で当たる。
- 伏せた所：`kakari.js.patch` の足す行のうち、枠 1327 の頭の書き置き（501 行目・分け 6 の後は 566 行目）に在った本人の言葉そのものは公開の置き場なので伏せ、中身の言い換え〔必ず32枚に・量は均一に・余計な物は足さない〕に替えた。当てた後の `kakari.js` は、こちらの今の物とこの一行（書き置き）だけが違い、動きは同じ。ほかに秘密・会話の番号は無い。
- 元の写し（当てる前）の sha256：`kakari.js.bak-w1327` = `ad24c126…eaa7bf`、`nidaime-shigoto.ps1.bak-w1327` = `433ecc40…7844db`。当てた後の `nidaime-shigoto.ps1` は `8e641b79…faef1`（こちらの今の物と一字も同じ）。

## 当て方（もう一台で）

1. 差分のファイルは **LF のまま**取る（この機の git は `core.autocrlf=true` なので、作業の木から写すと CRLF になる事がある）。例：
   `git -C <koushu-handan> show origin/main:w1327-juuroku-wake/kakari.js.patch > ~/kakari.js.patch`
   `git -C <koushu-handan> show origin/main:w1327-juuroku-wake/nidaime-shigoto.ps1.patch > ~/nidaime-shigoto.ps1.patch`
2. 当てる前に写しを取る：`cp ~/.claude/kakari.js ~/.claude/kakari.js.bak-w1327`・`cp ~/.claude/nidaime-shigoto.ps1 ~/.claude/nidaime-shigoto.ps1.bak-w1327`（在れば上書きしない名に）。
3. `~/.claude` で、改行を変えずに当たるかだけ見る：
   `git -c core.autocrlf=false apply --check -v ~/kakari.js.patch ~/nidaime-shigoto.ps1.patch`
   （`core.autocrlf=false` を付けないと、git の外の場所では当てた二つが CRLF に書き替わる。）
4. 通れば当てる：`git -c core.autocrlf=false apply -v ~/kakari.js.patch ~/nidaime-shigoto.ps1.patch`
5. 当てた後：
   - `node --check ~/.claude/kakari.js`（通る事）
   - `nidaime-shigoto.ps1` は PowerShell の構文で見る：`powershell -NoProfile -Command "$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('<道>\nidaime-shigoto.ps1',[ref]$null,[ref]$e); $e.Count"`（0 の事）
   - `node ~/.claude/kakari.js mite <枠> --kami <紙>` が動く事。
6. `--check` で落ちたら（もう一台の元がこちらの写しと違う）当てずに止め、落ちた字を札に書く。写しへ戻す時は手順 2 の写しから `cp` で戻す。

## 当てて確かめた事（こちらの機・1-2）

写した所（`~/.claude/nidaime-jobs/w1327-juuroku-wake-wake-4/mk/t/`・元の写し `*.bak-w1327` を `kakari.js`・`nidaime-shigoto.ps1` の名で置いた所）で：

- `git -c core.autocrlf=false apply --check` → 二つとも通った／`apply -v` → `Applied patch kakari.js cleanly.`・`Applied patch nidaime-shigoto.ps1 cleanly.`
- `node --check kakari.js` → 通った（終わりの値 0）
- `nidaime-shigoto.ps1`：今の物と `cmp` で同じ・PowerShell の構文の誤り 0
- `kakari.js`：今の物との違いは伏せた書き置きの一行（501 行目）だけ（`diff` 1 か所）
- 付けずに当てた時（`core.autocrlf` 既定の true）：当たりはするが二つとも CRLF に替わった → 手順 3・4 で `-c core.autocrlf=false` を付ける訳

## 分け 6 で当てて確かめた事（こちらの機・1-2）

- `kakari.js.bak-w1327` の写しに `git -c core.autocrlf=false apply --check -v` → 通った／`apply -v` → `Applied patch kakari.js cleanly.`・`node --check` 通った・当てた物は上の sha256 と同じ（`cmp` 同じ）。
- 写しの列（手元の仮の置き場）で32枚を置いた（一回の押しの重さを作り値 `KAKARI_SLOW_MS` で置いた）：直す前 押し33回（紙32＋列1）・0.8 秒の重さで 27.6 秒（本物の一回 1.6 秒なら 50 秒を越える）／直した後 押し1回・0.9 秒（1.6 秒の重さで 1.7 秒）。
- 押しの途中で子を殺した：直す前 紙だけ6枚残った（列には0）／直した後 紙も列も0。
- 同時の試し 16 人（一代目4・二代目12）・二回：16 人が同じ刻にそれぞれの枠を32枚に分け（二回とも 512 枚・断り0・紙だけ残った0・二つの枠に載った名0）、続けて 16 人で取り合った：二重に取られた数 0（二回とも）・紙だけ残った数 0（二回とも）。
