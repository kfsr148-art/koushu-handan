# 紙 2028：貼る一行を GitHub から写しの家で通した結果（2026-12-31 22:56〜22:58）

一行は `ichigyou.txt`（commit d38b3652f の `w2028-ana/ireru.ps1`・SHA256 `d1a828eb5b82…`）。`tameshi/github-tameshi.ps1` で一行をそのまま Invoke-Expression し、`W2028_UTSUSHI`・`W2028_FAKE_PUT` で写しの家（`%TEMP%\w2028\ie-g*`）と偽の置き場に向けた。本物の `~/.claude` は使っていない。

| 手 | 家 | 中身 | 結果 | 合否 |
|---|---|---|---|---|
| G1 入る | g1（四つの見張りは前の字・settings.json は 12-31 の写し・紙 2025 の台本は今の二代目と同じ新しい字） | SHA256 8 つ ok・五つ NEW・deny 3 行・紙 2025 は already in | exit 0 / w2025 exit 0 | 合格 |
| G2 二度目 | g1 | 見張り already in・deny 3 行 already in・紙 2025 already in | exit 0 / w2025 exit 0 | 合格 |
| G3 一行の SHA256 違い | g1 | `SHA256 ga chigau: nanimo kaete imasen`・settings.json の SHA256 は前と同じ | 何も走らない | 合格 |
| G4 中の字が違う | g4（issho.js の終わりに一行足した） | issho.js が neither・何も変えず止まる（四つの見張りと settings.json の SHA256 が前と同じ・shimasu.js も置かない）・紙 2025 は走らせない | exit 4 | 合格 |
| G5 戻す（-Modosu） | g1 | 四つが前の字に戻り deny 3 行を抜いた・settings.json と四つは本物と一字も違わない・紙 2025 は戻さない | exit 0 | 合格 |
| G6 入れ直す | g1 | 四つ NEW・deny 3 行 | exit 0 / w2025 exit 0 | 合格 |
| G7 紙 2025 もまだの家 | g7（紙 2025 の台本は前の字 `451718467bb2`） | 見張り・deny に続けて紙 2025 も入った（前の字を控え・新しい字 `713d8e2263ae`） | exit 0 / w2025 exit 0 | 合格 |

G6 の後の g1 の家の見張りで 12 人同時を一回（`kekka-doji.tsv` の ireta-ie）：素通り 0・止めの記録 12 行・壊れた行 0・一番遅い 3.8 秒。
