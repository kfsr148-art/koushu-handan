# w1924-mimi2-koe：耳打ちの続き八方言の声 6,594 本を雲で作る（紙 1924・2026-12-30・二代目）

元の台本は `w1870-yomi/daihon.txt`（全部カタカナ・6,594 行）。本体・画面・表・`voice-used.txt` には触らない（版は上げない）。

## 前の声づくりで落ちた所と、今度の形
- 紙 1825・1826・1836：集めの段の読みの関門（`tools/voice-yomi-gate.js`）が 1 本でも違いを出すと、その走りの声が一本も入らなかった（1,739 本作って 1 本の「ボシユ」で全部捨てた）。
- 今度：`.github/workflows/voice-m4a.yml` の集めの段で、関門が違いを出した声だけを collected から外し（声とそのカナの行）、残りを押す。外した声の表は `reports/voice-m4a-out/yomi-gate.tsv` に載せて同じ押しに入れる。外した本は `voice/` に無いので、その行の読みだけ直して同じ命令を起こせば、その本だけ作り直す。走りは外した本がある時は失敗で終わる（気づけるように）。関門の物差しそのものは変えていない。
- 紙 1875：`kumo-run.ps1` が走りを拾えず雲待ちに載らなかった事がある。その時は走りが見えてから `kumo-set.ps1` を同じ印で当てる。

## 割り方（wari.js）
| 片 | 台本 | 本数 |
|---|---|---:|
| 1 | `voice-plan/w1924-1.txt` | 1,649 |
| 2 | `voice-plan/w1924-2.txt` | 1,649 |
| 3 | `voice-plan/w1924-3.txt` | 1,649 |
| 4 | `voice-plan/w1924-4.txt` | 1,647 |

- 前の一回（1,739 本）が約 16 分なので、それに入る数で四つに割った。`voice-plan/redo.txt` の 127 本は毎回いっしょに作り直される（紙 1875 の物・触っていない）。
- 一つの片の声が `voice/` に入ったのを見てから、次の片を `node w1924-mimi2-koe/wari.js --add <番>` で `voice-plan/dial.txt` に足して押し、`voice-m4a.yml`（kind=dial）を起こす。
- `node w1924-mimi2-koe/wari.js --check`：四つを合わせると台本と同じなら終了 0。

## 読み違いの数え
入った分から `node w1853-mimi/tsukiawase.js --daihon w1870-yomi/daihon.txt --kana reports/voice-kana.tsv --out <置き場>/chigai.tsv --wake <置き場>/wake.tsv`。
