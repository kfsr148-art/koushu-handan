# 紙 1982：下請けの返事の終わりに証拠を一つ付けさせ、機械が走らせ直して照らす（案 #307・紙 1890 の続き）

本人の頼み（12-31 08:53）：下請けの返事に証拠を付けさせる。画面と本体は変えていない（版は上げない）。本物の `~/.claude` は読んだだけ。

## 置いた物
| 道 | 何 |
|---|---|
| `moto-w1890/` | 元の作業木に残っていた紙 1890 の書き物の写し（kensan.js・tameshi.js・erabu.js・kekka.md・hyou.md・tsukurine/・shitagaki.md）。`kata/`（返りから取り出した言い切り）と `kekka.jsonl`（命令の出た字）は返りの中身を含むので写していない。元は消していない・戻していない。 |
| `moto-w1890/shitagaki.md` | 紙 1982 の三つを足した：その clone の物だけ・`git grep` は `-- <道>`・いつも合ってしまう確かめは書かない。 |
| `ato/kensan.js` | 紙 1890 の字＋`--kiroku <置き場> --na <名>`（`kensan.jsonl` に一行・`kensan-hi.json` に日ごとの 合う au／合わない awanai／走らせない hashiranai／形が無い katanashi／計 kei）。引数の読み違い（`--na` の値を返りのファイルと取る）も直した。 |
| `ato/nidaime-shigoto.ps1` | ireru23 の後の字（19e90426）＋三つ：紙の決まりに `$rulesKensan`（確かめの二行・三つの注意・下請けにも同じ二行）／`Test-Kensan`（返りが来た時に lock A の前で一回だけ・記録だけ・45 秒で切る）／`Push-Kensan`（`iki/kensan-hi.json` を新しい時だけ枝 nidaime へ）。台本は ASCII だけのまま（日本語は `J '\u…'`）。 |
| `ireru24.ps1` | 上の二つを一行で入れる（ireru23 と同じ作り：元の SHA256・家の指紋・60 分の待ち・写し二つ・置いた後の字と構文・駄目なら戻す）。 |
| `tameshi/` | 試しの台本と結果。 |

下請けへの頼み書きのひな型には、`.claude/skills/mawashi/SKILL.md` の四の2の2の2 と `.claude/agents/hataraki-1〜3.md` の孫の行に同じ二行を置いた。

## 字（SHA256・LF のまま・`.gitattributes` は `* -text`）
- `ato/kensan.js` 93f1d020f73ae40f6fe1d1c306d22576f4af63ada1625ff9c9f3cbc818b7b4b5（前は無い）
- `ato/nidaime-shigoto.ps1` 7dba2b465a0254360087babd71cc7ece3351c83e697123e64765271c9de57c3b（前は 19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642）
- `ireru24.ps1` c108f47d00158da5fb264454514a563e86487b62c2052317758e05e991f87003

## 試し（写しだけ）
- 下請け 4 本（Agent・sonnet・読むだけ）：正しい 2・わざと数を違えた 2 → 合う 2・合わない 2（`tameshi/kekka-shitauke4.txt`・返りは `tameshi/kaeri/`）。
- 同：kensan.js `--kiroku` を 12 人同時で二回 → 24 行・壊れた行 0・失った行 0・日ごとの数 24（合う 12・合わない 12）（`tameshi/kekka-doji12.txt`）。
- Test-Kensan を台本から取り出して写しの Root で（`tameshi/tameshi-shigoto.ps1`）：合う・合わない・形が無い を記録、kensan.js が無い Root では何もしない、Push-Kensan は新しい時の一回だけ。
- ireru24 を写しの家で 8 通り（`tameshi/kekka-tameshi24-*.txt`）：入る／もう入っている／指紋違い 2 通り／置いた後に崩れる→戻る／途中で落ちる→戻る／紙が走っている→待って入れない／元が無い。
- 無駄：一枚で増える秒は 0.2〜1.0 秒（node の起こし＋git 一つ）。書き方が悪くて合わなかった数は、紙 1890 の 30 枚で 3（場所を絞らない git grep 2・別のリポジトリの commit 1）、今回の 4 本で 0。
