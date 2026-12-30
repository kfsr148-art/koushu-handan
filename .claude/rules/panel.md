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
- 画面に出るもの（見た目・字・並び・押した時の動き）を直した回は、検査を通しただけで済ませず、控えの `実機:` に**どの画面のどこが、どう変わっていれば合格か**まで書く（止まりはしない・作法29）。
- 版を上げる仕掛けも併せて確かめる。`panel.html` の版は五箇所（`PANEL_VER`／`verTag` の字／`panel-core.js?_v=`／`panel-core.js` の `VER`／`panel-ver.txt`）が同じ commit の中で同じ値なら合格（なぜ：版の仕掛けが `panel-ver.txt` を `cache:'no-store'` ＋ `?_chk=<時刻>` で見て、違えば `?_v=<新版>` で読み直す）。経緯：docs/sahou-keii.md#作法24

### 作法43. パネルを変えた回は、押す前に手元で panel-check の静かな部分を通す
- `panel.html`・`panel-check.js` を変えた回は、押す前に `node panel-check.js --static`（ブラウザを立てない・手元で 2 分を超えるので `local-run.ps1` ＋ `kumo-set.ps1` で切り離して回す）を回し、全て PASS を見てから commit。結果（PASS 件数・所要）を `実測:` に。新しい項目はできるだけ静かな部分（`staticParts()` か ⑰）に置く。
- ブラウザ込みの全部（`node panel-check.js`）は手元で回さない（雲の `check.yml` が回す）。雲が落ちたら戻さず前へ直す。
- panel に新しい表示・釦・送りを足す直しは、同じ commit で panel-check に検査を足す。経緯：docs/sahou-keii.md#作法43
