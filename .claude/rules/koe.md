---
paths:
  - "voice-*.txt"
  - "voice-*.json"
  - "voice-*.js"
  - "voice/**"
  - "pack-site.js"
  - "tools/voice-m4a.js"
  - ".github/workflows/voice-m4a.yml"
---
# 声を触る時の決め（写し）

元：`.claude/skills/koushu-handan-dev/SKILL.md` の節「CLAUDE.md から移した決め」の作法42。写した（枠 1119 で、元の行番号を節の名に直した）。元の字は消していない。CLAUDE.md の一行と食い違えば CLAUDE.md が勝つ。声の中身は枠に名指しされた時だけ触る。

### 作法42. 声は m4a・24kHz、公開するのは今使う声だけ、1GB の手前に保つ
- 助言の声は AAC（m4a・24kHz・mono・24kbps）で、雲（`voice-m4a.yml`・`tools/voice-m4a.js`・VOICEVOX ずんだもん）で作る。
- **公開するのは今使う声だけ。**台帳 `voice-used.txt` を `node pack-site.js --make-manifest` で作り直す（`pack-site.js` が台帳に無い声を外す）。声の台本（voice-advice-dial.json など）を変えた回は台帳も作り直して一緒に commit。
- 公開の荷は 1GB（目安 1,024MB）の手前に保つ。声を足す枠は足した後の大きさの見込みを先に出す。雲が返した声は、雲（`voice-m4a.yml`）が voicePath の道（`voice/` の下）へ移し、台帳と突き合わせて（台帳の欠け N本）押し戻す。経緯：docs/sahou-keii.md#作法42
