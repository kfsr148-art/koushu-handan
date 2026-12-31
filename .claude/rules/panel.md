---
paths:
  - "panel.html"
  - "panel-check.js"
  - "panel-core.js"
  - "panel-view.js"
  - "panel-ver.txt"
  - "parts/panel/**"
---
# パネルを触る時の決め（写し）

元：`.claude/skills/koushu-handan-dev/SKILL.md` の節「CLAUDE.md から移した決め」の作法24・43。写した（枠 1119 で、元の行番号を節の名に直し、合格の形に直した所がある・元と同じ字に揃えてある）。元の字は消していない。CLAUDE.md の一行と食い違えば CLAUDE.md が勝つ。

### 作法24. 画面に出るものを直した回は、実機で見る所を書く
- 外した（1-1 本人）：「控えの `実機:` に合格の形まで書く」。
- 版を上げる仕掛けも併せて確かめる。`panel.html` の版は五箇所（`PANEL_VER`／`verTag` の字／`panel-core.js?_v=`／`panel-core.js` の `VER`／`panel-ver.txt`）が同じ commit の中で同じ値なら合格（なぜ：版の仕掛けが `panel-ver.txt` を `cache:'no-store'` ＋ `?_chk=<時刻>` で見て、違えば `?_v=<新版>` で読み直す）。経緯：docs/sahou-keii.md#作法24

### 作法43. パネルを変えた回は、押す前に手元で panel-check の静かな部分を通す
- 外した（1-1 本人）：「押す前に `--static` を回して PASS を見てから commit・`実測:` に書く・静かな部分に置く」「ブラウザ込みの全部は手元で回さない・前へ直す」。
- panel に新しい表示・釦・送りを足す直しは、同じ commit で panel-check に検査を足す（本人のヨシ y1126-1529）。経緯：docs/sahou-keii.md#作法43
