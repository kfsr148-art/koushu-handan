---
paths:
  - "serifu.txt"
  - "serifu-adv.txt"
  - "serifu-extract.js"
  - "parts/koushu-handan/**"
---
# 台詞に触れる時の決め（写し）

元：`.claude/skills/koushu-handan-dev/SKILL.md` の節「CLAUDE.md から移した決め」の作法17。写した（枠 1119 で、元の行番号を節の名に直した）。元の字は消していない。CLAUDE.md の一行と食い違えば CLAUDE.md が勝つ。

### 作法17. 台詞に触れた納品は serifu.txt の再抽出まで
- 台詞を足した・変えた回は、`serifu.txt` の再抽出と口調の混入検査まで含めて納品。再抽出は `node serifu-extract.js`（手で書き換えない）。**版番号を上げてから**、**本体の編集が全部済んでから**回す。合っているかは `node serifu-extract.js --check`。
- `pre-push` で `--check` が落ちたら、まず本体の編集が終わっているか（行がずれただけか）を見る。経緯：docs/sahou-keii.md#作法17
