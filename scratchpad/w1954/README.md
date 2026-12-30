# scratchpad/w1954：紙 1954（紙 1944 の続き）長い助言の声 606 本の確かめと、読みの関門の外れの直し（2026-12-31・二代目）

## 1. 606 本のうち voice/ に入った数（main の 50acaea2a・声の bot の commit）
- 台本 `w1944-koe/daihon.txt` の 611 名（606＋保管の 5 名）を `git ls-tree HEAD voice/advy` と突き合わせた。
- 声が在る 556 本・無い 55 本。無い 55 本 ＝ 読みの関門で外れた 50 本（`hazure50.txt`）＋保管の 5 名（関門の表に名が無い・voice-m4a が作らない名）。
- 関門の表は `yomi-gate-50acaea2a.tsv`（`reports/voice-m4a-out/yomi-gate.tsv` の写し・116 行のうち 50 行がこの台本の名）。

## 外れた 50 本の読み（`sa.js`）
- 関門は一行につき最初に外れた語しか出さないので、`sa.js` で字（台本のカナ）と声のカナを全部突き合わせ、違う所を全部出した（二か所違う行が 4 本）。
- 違いは二つの形だけ：
  - 小さい ャュョ を大きく読んだ：ダキャ 18・ナギャ 3・ホウジュウ 6・サジョウ 2・マチュト 2・オオイジョ・シュクジョ・マッシャロ・イイマシュ・ドキョウ・シュリョク 各 1。
  - ツ が促音に寄った：キズツク 6・カツトコ 4・マツト 3・ハクハツ・バツトメル・スツモリ 各 1。
- 直し：紙 1932・1939 と同じく、この 17 語を声の辞書 `voice-user-dict.json` に priority 10 で足した（字と読みは同じカナ・前の声は作り直さないので変わらない）。台本の行は変えていない。
- 作り直し：同じ `voice-m4a kind=dial` をもう一度起こす（出来た声は作らない）。起こす前に、ほかの声の走り（紙 1953・印 w1953）が回っていないのを見る。

## 2. 保管の 5 名（advy-0d18893e・50641b95・b8df5d29・bda7e9cc・c62ff6b2）：今ある道では戻せない
- `voice-m4a.yml`・`tools/voice-m4a.js`：`voice-archived.txt` の名は作らない（169〜171 行）。redo.txt に書いても同じ所で外れる。枝 voice-archive から読む段は無い。
- `job.yml`：結果は枝 cloud-out にだけ置く（main には書かない・枠 327 の本人の決め）。声を main へ入れられない。
- ほかの workflow（state-deploy・check・voice-24k・voice-asr・safari-m4a）にも voice-archive の枝を読む段は無い（`git grep voice-archive` は check.js・pack-site.js・計画の道具だけで、どれも表を読むだけ）。
- 手元からの commit は pre-commit が止める（枠 893・紙 1944 で一度止まった）。`VOICE_COMMIT_OK` は使わない。
- 表から 5 名を先に外すと、check.js（325 行）が json の名に声を求めて配信が止まる。

### 要る直し（書くだけ・この紙では作らない）
`tools/voice-m4a.js` と `voice-m4a.yml` の collect に、名の一覧（例 `voice-plan/unarchive.txt`）を足す：
1. make：一覧の名は voice-archived.txt に在っても作る名簿に残す（作り直し）。または collect で `git fetch origin voice-archive` から `voice/advy/<頭>/<名>.m4a` を取り出す（声を作り直さずに戻す）。
2. collect：声を直下へ置くのと同じ commit で、その名を `voice-archived.txt` から外し、`voice-used.txt` に足す（表から外すのと声が入るのを一つの commit にする・check.js が間で落ちない）。
3. 一覧に在って声が出来なかった名は表から外さない。
