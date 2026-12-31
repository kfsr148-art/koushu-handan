# w1998-matome：間違い止めを減らす直し（紙 1985・1992・1996）と、待ちの登録・つなぎ方の直し（紙 1994・1997）を一つにまとめ、本人が貼るのを一回で済ませる（紙 1998）

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（本物は読んだだけ・回した後も前と同じ字なのを見た）。試しは全部 `%TEMP%` の写しの家で回した。入れるのは本人の貼る一行（下の 6）だけ。

## 1 六つの前と後（する事 1）

二代目の本物の今の字（12-31 11:4x に読んだ・読むだけ）は、六つの「前の字」と全部合った。block-wait.js は 10:51 に ireru26 で入った `5627ffe57928`。

| 家での道 | 前（本物の今の字） | 後 | 元 |
|---|---|---|---|
| `hooks-w1166\kugiri.js` | 無い | `43ec967b55cf` | `w1985-kugiri/ato/kugiri.js`（紙 1996） |
| `hooks-w1811\kai\lib\shouko.js` | `97c9f7144a00`（CRLF。LF にすると `6649b780bee4`＝紙 1996 の「前」） | `8eb4154d60ab` | `w1985-kugiri/ato/kai/lib/shouko.js` |
| `hooks-w1811\151\completion-hook.py` | `46d8579ee0e6` | `57895382ad1d` | `w1985-kugiri/ato/151/completion-hook.py` |
| `hooks-w1166\butsukari.js` | `2d04e8482efd` | `891d008e4abf` | `w1985-kugiri/ato/butsukari.js` |
| `hooks-w1166\block-wait.js` | `5627ffe57928` | `536954b5ff3d` | `w1994-touroku/ato/block-wait.js`（紙 1992 の `08a52e336801` に紙 1994 の足しを重ねた字＝紙 1996 の直しも含む） |
| `hooks-w1166\kan-no-shiri.js` | `8e9932c63743` | `a8ffea26cd46` | `w1994-touroku/ato/kan-no-shiri.js` |

- 合わない物は無かったので、重ねた字は作っていない。block-wait.js の二つの直しは、紙 1997 の時点で `w1994-touroku/mae/block-wait.js` が `w1985-kugiri/ato/block-wait.js` と一字も違わない（＝紙 1994 は紙 1992 の後の字の上に足した）ので、`536954b5` に両方が乗っている。紙 1996 が直したのは kugiri.js だけ。
- **settings.json を変えないと効かない物は無い**。六つとも今の hook から引かれている：block-wait.js は PreToolUse の一つ目、butsukari.js と kan-no-shiri.js は PreToolUse の三つ目（`tome-kiroku.js matome`）、butsukari.js は PostToolUse も、shouko.js と completion-hook.py は Stop の一つ目（`hooks-w1811\issho.js` → `kai\hooks\stop`・`151`）。kugiri.js は新しい物だが、block-wait.js（同じ所）と shouko.js（`..\..\..\hooks-w1166\kugiri.js`）が引く。

## 2 ireru27.ps1（する事 2・ireru26 と同じ作り）

1. `-Commit` の版から `w1998-matome/ato/` の六つを取り、SHA256 を決めた字と比べる。一つでも違えば何も変えない。
2. 家の指紋（六つ）と替えない五つ（mae-timeout `01441133`・byou-tasu `ada39793`・heavy-local `0793989c`・tome-kiroku `6b275d9b`・`hooks-w1811\issho.js` `9e50bba2`）を見る。違えば何も変えない。全部後なら「もう入っている」。ファイルごとに前か後なら受ける（混ざってよい）。
3. block-wait.js か kan-no-shiri.js を替える時は、置く前に `%TEMP%` の写しの見張りで構文と八つの一手を見る（120 秒の node は 60 秒に縮める・120 秒の commit は弾く・`git status` は秒を足す・sleep は弾く・頭に代入の付いた `gh workflow run` は登録を足す・`node --check panel-check.js` は通す・`npm test | tail -5; echo "rc=$?"` は pipefail を足す・`A='x y' sleep 40` は弾く）。
4. 紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 `Local\ClaudeGitPushGate`・`nidaime-shigoto.lock`・`nidaime-slot-<n>.lock` の生きた pid）。待ち終わった所から終わりまで押しの錠を持つ。
5. もう一度指紋を見て、写しを二つ（`~\.claude\backup-w1998-<刻>\`（`shimon.tsv` に前の指紋）・`%TEMP%\ireru27-<刻>\mae\`）。
6. 置き替える（同じ所に一時の名で書いてから `[IO.File]::Replace`・無かった物は Move）。kugiri.js が先、block-wait.js の次に kan-no-shiri.js（入れ替えの間は止める側に倒れる並び：新しい block-wait が古い kan-no-shiri の `pipefailTasu` を引けない時は足さず、古い kan-no-shiri が止める）。
7. 字・構文（js は一つの node から `node --check`）を見て、駄目・途中で落ちた時は写しから全部戻す（前に無かった kugiri.js は消さずに残す＝戻った字は引かない）。

`-Modosu`：一番新しい `backup-w1998-<刻>` の字へ戻す。入れた形でも写しの形でもない物が一つでも在れば何も変えない。紙の走りは入れる時と同じく待つ。結果は `~\.claude\ireru27.log` と koushu-state 枝 nidaime の `kekka/w1998-ireru27.md`。settings.json・.claude.json・kakari.js・許し・予定の仕事・Defender は触らない。ファイルは消さない。

## 3 写しの家で通した（する事 3・`tameshi/tameshi27.sh`・`tameshi/kekka-tameshi27.txt`）

写しの家＝本物の今の二代目の字の写し（六つ・替えない五つ・settings.json）。押しの錠は試しだけの名。

| 場合 | 結果 |
|---|---|
| 入る | 入れた・六つとも後の字・置いた 6・settings.json は前と同じ字 |
| 二度貼る | もう入っている・何も変えていない |
| 戻る（-Modosu） | 戻した（5 つを前の字に・shouko は CRLF の `97c9f714` に一字も違わず戻った）・前に無かった kugiri.js は残る |
| 戻るを二度 | もう戻っている・何も変えていない |
| 戻した後にまた入る | 入れた（置いた 5） |
| 指紋違い（butsukari.js） | 何も変えていない |
| 替えない物の違い（heavy-local.js） | 何も変えていない |
| 元の字違い（kugiri.js） | 何も変えていない |
| 置いた後に崩れる（kan-no-shiri.js） | 前の字に戻した |
| 途中で落ちる（三つ目） | 前の字に戻した |
| 紙が走っている（slot の錠に生きた pid） | 待ち切って何も変えていない |
| 紙が走っている間は待ち、終わったら入る | 4 秒待って入れた |

12 とも ok。

## 4 入れた後の写しの家で組と働き（する事 4・`tameshi/ichimai27.sh`・`tameshi/kekka-ichimai27.txt`）

ireru27 で入れた後の写しの家（本物の hooks-w1166・hooks-w1811 の写しに入れた）の字だけを使った。前の紙の試しの台本は字を変えずに一時の木へ写し、その木の `ato/` を入った字に替え、`os.homedir()` を写しの家の上に向けて回した。

| 組 | 前 | 後（入った字） |
|---|---|---|
| 7 回（#150 の 3・#151 の 1・#154 の 3） | 止まる | **7 とも通る**（#150 合う 11・間違い止め 0・見逃し 0／#151 合う 5・0・0／#154 #141〜#143 合う） |
| 41 組（nagasu-1992・前＝本物の今の block-wait `5627ffe5`） | 合う 37・止めすぎ 2・直して通す 2 | 合う 39・**止めすぎ 0・見逃し 0**・直して通す 2 |
| 32 組（kumi-1992） | 合う 18・止めすぎ 8・見逃し 4 | 合う 30・**止めすぎ 0・見逃し 0**（残る 2 はすり抜けの組・前も後も通す＝同じ） |
| 紙 1996 の 6 組 | 合う 6 | 合う 6・見逃し 0 |
| 紙 1997 の 41 組（kumi-1994・4 束） | 止め 36・直して通す 2・通す 3 | **合う 41・止めすぎ 0・見逃し 0**（止め 28・直して通す 10・通す 3）・食い違い 0・二度目 0・意味が変わる足し 0・落ちた 0 |
| 紙 1994 の決めで 41（32 組）・1992（26 組）・1996（6 組） | — | 替わった 0・食い違い 0・落ちた 0 |
| w1828（30 組） | 止め 11・直して通す 1 | 止め 10・直して通す 2（替わった 1＝B2 に pipefail を足す・紙 1997 と同じ） |
| jikkou（bash の `$?`） | — | J1〜J7 とも見込みと合う |

働き（10:51 に入った物が入れた後も出る）：
| 働き | 結果 |
|---|---|
| 60 秒に縮める（紙 1980） | 入った block-wait `536954b5` に 120 秒の `node tools/kazoe.js` → timeout 60000 で通す・`git commit -m x` は弾く・写しの家の block-wait.log に「縮めた」の一行 |
| sumi-gate（紙 1981） | 通る時は通す・落ちる .js は止める・2 回目も止める・3 回目は「人へ」で通す（4 件 OK） |
| kensan（紙 1982） | 合う・合わない・形が無いが kensan.jsonl に 3 行・日ごとの数 3 |
| kami-matsu（紙 1984） | A が持つ間 B は見送り・A を放した後に B・C は 7001 の OWARI の後（all ok） |

## 5 同・無駄

12 人同時で二回（入った字）：
| 物 | 結果 |
|---|---|
| block-wait の待ちの登録（nagasu-1994 onaji 12 2） | 二回とも 12 人とも自分の印で足して返す・kumo-set が二つ以上 0・控えに増えた「足した」12 行・別の印 12（**失われた変更 0・二重 0**） |
| block-wait と kugiri の判じ（nagasu-1992 onaji 12 2・束 1/12 と 12/12） | 一人で流した時と食い違い 0・落ちた 0（二回とも） |
| kami-matsu.js（紙 1984 の tameshi26.js） | 二回とも紙 24 枚が一度ずつ・**二重に取った紙 0**・同じ道が重なって動いた 0（三回目に 16 人でも同じ） |
| kensan.js（紙 1982 の doji12.js） | 24 行・壊れた行 0・失われた行 0 |
| sumi-gate.js（紙 1981 の doji12.js） | **流し切れていない**：この機が混んでいて（見張り一つを起こすのに 5 秒ほど）、一回目が 55 秒の切りに収まらなかった。sumi-gate.js はこの紙で替えない字（`688e8c92`・紙 1993 で二回とも間違って止めた 0）なので、打ち直さずにここに書いた |

束 2/12〜11/12 の判じの同時も、同じ訳で流していない（紙 1996 が kugiri の後の字で 12 束とも食い違い 0 を見ている。この紙の block-wait で足した所は onaji の登録の組で見た）。

無駄（今＝本物の今の字と並べる）：
| 物 | 今 | 入れた後 |
|---|---|---|
| 弾き（41 組＋32 組の止めすぎ） | 10 | 0 |
| 弾いて打ち直し→直して通す（kumi-1994） | 弾く 36 | 弾く 28（8 つは足して通す＝打ち直しが要らない） |
| Stop の間違い止め（#150・#151） | 6 | 0 |
| 記録の打ち直し（紙 1996 の数・12-29〜31 の名の決め 245 行） | 22 | 7 |
| 一手番で増える秒（`tameshi/hayasa27.js`・6 組・交互・混んだ機） | 中央 2.26 秒 | 中央 1.93 秒（増えない・この 6 組で弾いた数 2 → 0） |

## 6 貼る一行（本人が PowerShell の窓に貼る）

GitHub の commit `b7a5e250a98a389208cc25dfb605916dc7c739f1`（main に在る番号）から `ireru27.ps1` を取り、SHA256 が `bcbaa724e57ab0391c9446e8b4af0e08ec85c11a2a13b5cc8c750b04f2ef875b` の時だけ走らせる（違えば走らせない）。中で紙の走りが終わるまで 10 秒おきに 60 分まで待つ。

```
$c='b7a5e250a98a389208cc25dfb605916dc7c739f1';$f="$env:TEMP\ireru27-matome.ps1";iwr -UseB "https://raw.githubusercontent.com/kfsr148-art/koushu-handan/$c/w1998-matome/ireru27.ps1" -OutF $f;if((Get-FileHash $f).Hash-eq'bcbaa724e57ab0391c9446e8b4af0e08ec85c11a2a13b5cc8c750b04f2ef875b'){powershell -NoProfile -ExecutionPolicy Bypass -File $f -Commit $c}else{'SHA違い・走らせていない'}
```

最後に `ireru27: 入れた（六つとも後の字・…）` と出れば済み。`待っている（…）` の行が出ている間は紙の走りを待っている（60 分まで）。

### 6-1 貼る一行を写しの家で頭から終わりまで通した（12-31 12:23・`tameshi/ichigyou27.sh`・`tameshi/kekka-ichigyou27.txt`）
上の一行の終わりに `-Ie <写しの家> -NoKekka` だけを足して（ほかは一字も変えず GitHub の raw から取って）回した。本物の `~/.claude` の字は回した後も前と同じ（六つ・settings.json・`ireru27.log` と `backup-w1998-*` は無いまま）。

| 家 | 結果 |
|---|---|
| 本物の今の二代目の字の写し | `ireru27: 入れた（六つとも後の字・js の構文の誤り 0・置いた 6・settings.json は触っていない・…）`・kugiri `43ec967b`・shouko `8eb4154d`・completion-hook `57895382`・butsukari `891d008e`・block-wait `536954b5`・kan-no-shiri `a8ffea26`・settings.json `5edd2afa`（本物と同じ） |
| 同じ家にもう一度 | `ireru27: 入れていない：もう入っている（六つとも後の字）。何も変えていない` |
| 同じ家で戻し方（`-Modosu` を足す） | `ireru27: 戻した（5 のファイルを入れる前の字に戻した・前に無かった kugiri.js は消さずに残した・…）`・五つと settings.json が本物の今の字と一字も違わない |

## 戻し方（二代目）
上の一行の `-Commit $c` の後ろに ` -Modosu` を足して貼る（一番新しい `~\.claude\backup-w1998-<刻>\` の字へ戻す・前に無かった kugiri.js は消さずに残し、戻った字からは引かれない）。
