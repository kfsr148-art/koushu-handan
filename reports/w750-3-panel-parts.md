# 枠 750 段 1c：panel.html を役割ごとの部品に切る案

元は HEAD の blob（LF・4077 行・約 380KB）。以下の行番号はこの blob のもの。切るのは行の境目だけ。10 個の部品を順に繋ぐと元と一字も違わない（node で確かめた）。

## 1 構造の地図

- 1–541：head の meta と `<style>`（CSS 全部）
- 542–606：`khErr` 診断スクリプト。607：`</head>`。608〜：body
- 614〜777：body の骨組み（見出しの帯 `header`・各箱・釦 8 個・`shelfBox`・過去の札・`pointVeil`）
- 759：`<p id="verTag">panel v311</p>`（版の一箇所目）
- 778：`<script src="panel-core.js?_v=311">`（版の二箇所目）
- 780：メイン `<script>` 開始（IIFE）。788 `core()`。803：`var PANEL_VER = '311'; /* 巨大な版の履歴コメント */`（版の三箇所目。この 1 行だけで約 19.6KB）
- 804〜：版確認（checkPanelVer・checkCore）・終了予定・写した印／見た印・拍・待ちの種類・状態行の字（stateLineText・boardHtml）・copyInto
- 1433〜：進み箱（omoteRows・uraLines・boxSpec・ゲージ・ETA 行・statusText・vaioSignal）
- 1604〜：指さす（copyUrl・point*）・まとめて写す（copyWait〜copyBundle）・棚と雲の箱（paintShelf・cloudBox）
- 2122〜：状態の一行（paintStateLine）・札の数え・頭の行・猫（runCatTick）・showMain・tick・pull
- 2786〜：畳んだ札の件名・paintFacts／paintBar・stateWord・findFiles・sixLines・nowLine・copyAll・copyOne
- 3229〜：paintState・使用量・済み箱・過去の札・人手待ち・ヨシ釦（yb*）・サイズ釦・pipe 警告・tickSince
- 3798〜4077：pullState・押しの受け・起動（loadCopied／showMain）・`})();` と `</html>`

## 2 よく触られる所（直近 30 日）

- panel.html を触った commit：**170 本**。
- そのうち `var PANEL_VER` の行を書き替えた commit：**160 本（94%）**。ほぼ毎回の版上げで、版の行（約 19.6KB の履歴コメントつき）が衝突する。
- 版上げは **3 箇所同時**（作法 24）：759 verTag・778 `panel-core.js?_v=`・803 PANEL_VER。さらに `panel-ver.txt`（86 本が同時に動いた）。
- 版の直しの塊（hunk）は 30 日で 423 個。残りの hunk の部品ごとの数は下の表（hunk 数 1108 の内訳）。
- 数え方は近似：各 commit の hunk の中央の行を、その commit のときの総行数で今の 4077 行へ引き伸ばして部品に当てた。版の 3 箇所を触る hunk は部品 30 に入れた。

| 部品 | 行 | 役割 | 直し |
|---|---|---|---|
| 10-head-css.html | 1–541 | head と CSS | 99 |
| 20-body.html | 542–758 | khErr と body の骨組み | 76 |
| 30-ver.html.part | 759–803 | 版の三箇所 | 432（うち版の行 423） |
| 40-js-load-text.js.part | 804–1432 | 読み込み・版確認・待ち・状態行の字 | 40 |
| 50-js-progress.js.part | 1433–1603 | 進み箱・ゲージ・ETA | 76 |
| 60-js-point-copy-shelf.js.part | 1604–2121 | 指さす・まとめて写す・棚 | 41 |
| 70-js-stateline-head-tick.js.part | 2122–2785 | 状態行・猫・showMain・tick・pull | 174 |
| 80-js-facts-nowline.js.part | 2786–3228 | 足元の事実欄・六行・写しの本文 | 9 |
| 90-js-state-usage-yoshi.js.part | 3229–3797 | paintState・使用量・ヨシ釦・過去の札 | 94 |
| 95-js-pullstate-tail.js.part | 3798–4077 | pullState・配線・起動・閉じ | 67 |

一番熱いのは 70（状態行と tick。174）と 10（CSS。99）と 90（94）。

## 3 版を小さな部品に閉じ込める案

- 部品 30（759–803・45 行）に版の三箇所を全部入れた。版上げは 30 だけを書き替える。他の働き手は 30 を触らない。
- 間に挟まる 760–796（足元の印・script 開始・core()・honVer）は版上げでは動かない行で、ここは固定。20 の骨組みとは 759 で切れる。
- 一歩進めるなら（今回の枠には入れない・案だけ）：30 を「版の語（`{{VER}}`）の置き場」にして、組み立ての段で三箇所へ一度に差し込む形。履歴コメント（803 の 19.6KB）は別の部品 `31-ver-log.part` に出せる。これをやると、版上げの衝突が部品 30 の中でも 1 行になる。ただし `panel-check.js` ⑰ が版の三箇所の字面を見張っているので、組み立て後の本物を見る形に直す必要がある。
- 切り方の理由：版の行は 160/170 本が触るので、他の部品から離さないと、三人が別の部品を直しても版上げの一行で必ずぶつかる。

## 4 一緒に直される他のファイル（直近 30 日・panel.html を触った 170 本のうち）

- `panel-ver.txt`：86 本（版上げのたび。panel.html の版と同時）
- `panel-core.js`：102 本（60%。数え方と字の組み立て。`panel.html` の部品 40・50・60・70 の写しと対）
- `panel-check.js`：57 本（34%。検査の字面照合）
- `panel-view.js`：16 本（9%。`panel-core.js`／`panel.html` の写し。作法 44 十一）

つまり部品 30（版）を直す者は `panel-ver.txt` も必ず直す。部品 40〜70 を直す者は `panel-core.js`・`panel-view.js` も同時に直すことが多い。`panel-check.js` は誰かが一人で受け持つのが安全。

## 5 切り口の確かめ

- 全部で 4077 行が 1 行ずつ重ならず抜けなく並ぶ（`3-parts.json` を node で照合）。
- 順に繋ぐと HEAD の blob と一字も違わない（true）。
- 境目は全部、トップレベルの構成の間（部品 30 と 20 の間は 758 のコメント行と 759 の `<p>` の間）。関数・文字列の途中では切っていない。部品 50・70・80・90・95 の先頭は関数の頭のコメント行の頭で切ってあり、コメントは関数と同じ部品に付く。
- 注意：今の panel.html は作業の最中に動いている。この案は HEAD の blob の行番号で、実際に切る時は切る直前の HEAD で行番号を再計算する。

一行まとめ：panel.html を 10 部品（CSS・骨組み・版三箇所・JS を 7 役割）に切り、版上げは 30 の 45 行だけに閉じ込める。
