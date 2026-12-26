---
paths:
  - "*_src.png"
  - "kishi_*.png"
  - "hoshi_*.png"
  - "char_export.js"
  - "asset-proof.js"
  - "head-proof.js"
---
# 素材を触る時の決め（写し）

元：`.claude/skills/koushu-handan-dev/SKILL.md` の節「CLAUDE.md から移した決め」の作法21。写した（枠 1119 で強調語を外し、合格の形に直した所がある・元と同じ字に揃えてある）。元の字は消していない。CLAUDE.md の一行と食い違えば CLAUDE.md が勝つ。ファイルを消すのは「守る物」のとおり窓が決める。

### 作法21. 素材の作法（剣士 `EDA_WHIP` / `EDA_NAGE` まわり）
- 元絵はリポジトリ直下に `*_src.png`（704x1524 の白背景）で置き、原版として消さない（`kishi_*`／`hoshi_*` と同じ扱い）。**同名での作り直しを禁じる**（差し替えるなら元絵の名を変える）。
- 透過素材は**暗背景と白地の両方で目視**する：`node asset-proof.js` → `asset-proof-dark.png`（本番と同じ `#0d1b16`）／`asset-proof-light.png`（白地）。素材を差し替えたらこの二枚を見るまでが検収。
- 焼き付けの四枚（`asset-proof-dark.png`／`asset-proof-light.png`／`head-proof-dark.png`／`head-proof-light.png`。`node head-proof.js` で焼く）はリポジトリに置き続けず消してよい。**消してよいのはこの四枚だけ**（`usagi-proof-dark.png`／`usagi-proof-light.png`／`sizing-review.png` は焼いた道具が無いので消さない）。
- **白抜きに明るさを使わない。**`char_export.js` は画像の縁から繋がっている白だけを背景とし、縁2画素だけ半透明にしてアンマットを掛ける。元絵の縁の一周（219〜235 の薄い枠）は色を問わず背景の種にする。
- 斬撃の弧は旧法で薄く焼いてある。弧を持つコマ（`airSlash*` と `u/ur/r/dr/d/dl/l/ul`）を焼き直した回は、暗背景で新旧を並べて見比べてあれば合格（なぜ：弧は旧法で薄く焼いてある・記憶 arc-baked-with-old-method）。
- 内側の白い袋（腕と胴の間・脚の間・弧の内側）は黒で塗らず透過にし、袋に番号を振った図を出して人が目視で指定する。この判定は `char_export.js` に入れない（人が目視で決める）。
- `EDA_FOOT`（足元の行）と体軸（`EDA_WHIP_AXIS` / `EDA_AXIS`）は、機械の測定が迷走したら目視読みが最終（角度の自動判定は止めてある）。`char_export.js` が書き出す目盛りつきの確認画像で読む。経緯：docs/sahou-keii.md#作法21
