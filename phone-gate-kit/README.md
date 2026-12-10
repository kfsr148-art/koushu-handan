# phone-gate-kit（iPhone のボタンで配牌の助言を声で聞く受け口・公開版）

iPhone のショートカットが雀魂の画面を撮る → ntfy.sh の自分だけの題から今の番地を拾う → 自分のパソコンの受け口へ合言葉つきで送る → パソコンが攻守判断の本体で判定し、ずんだもんの声（m4a）か文で返す。手順は説明書に任せ、ここは各ファイルの役目だけ。アカウント登録は要りません（始めのファイル一つを開くだけ。足りない物は自分で揃えます）。

## ファイルの役目
| ファイル | 役目 |
|---|---|
| `phone-gate.js` | 受け口の本体。判定の窓（Edge／Chrome のヘッドレス）を開き、画面一枚から手牌とドラを切り抜いて判定し、助言を返す。cloudflared の使い捨ての抜け道を起こし、今の番地を ntfy.sh の自分だけの題へ書く。初めは QR と設定の字の控えの頁を出し、初めて起こした時に自動の始まり（y/n）を一度訊く。 |
| `start-gate.cmd` | Windows：始めのファイル一つ。開くだけで受け口と抜け道が立ち上がる（Node.js 22 と cloudflared が無ければ公式の配布から自分で取る）。動いている間はスリープさせない。iPhone が未設定の間は QR と控えの頁を出す。落ちたら20秒で起こし直す。窓を閉じれば止まる。 |
| `start-gate-setup.cmd` | Windows：旧い名。始めのファイルを --setup で呼ぶだけ（控えの頁と QR をもう一度出す）。 |
| `stop-gate.cmd` | Windows：受け口を止める（起こし直しの輪も止まる）。 |
| `start-gate.command` / `stop-gate.command` | Mac の同じ物（初めに `chmod +x`。控えの頁は `./start-gate.command --setup`）。Mac は雲の上では動かして確かめていない。 |
| `config.example.json` | 設定の見本。`config.json` に写して書き替える（無くても動く）。 |
| `lib/get-node.ps1` | Windows：公式の Node.js 22 を取り、SHASUMS256.txt で確かめて `node/` に置く。 |
| `lib/addr-ntfy.js` / `lib/qr-text.js` / `lib/qrcode.js` | 番地を置く ntfy.sh の題と設定の字を作る／黒い窓に QR を描く。 |
| `lib/keepawake.js` | 動いている間パソコンをスリープさせない。 |
| `lib/autostart.js` | 初めて起こした時に「つけたら自動で始めるか（y/n）」を一度訊き、答えを `data/autostart.txt` に控える（y なら Windows はスタートアップへ小さな .cmd、Mac はログイン項目へ）。やめる時は、Windows は `shell:startup` の `phone-gate-start.cmd` を消し、Mac はログイン項目から外す。 |
| `lib/m4a.js` | AAC の枠を m4a に包む（外の道具を使わない）。 |
| `lib/dora-reader.js` | 本体のドラ読みが読めない時だけ、見本を足して読み直す一片。 |
| `lib/pieces.js` | 判定の窓に置く小さな一片（無音の WAV）。 |
| `sets/<組名>/` | ゲームごとの組（切り抜く割合と見本）。`sets/jantama/` が雀魂の組で既定。下の「組」を参照。 |
| `tiles/templates-mirror.json` / `tiles/dora-templates.json` | 前の置き場の見本（`sets/jantama/` と同じ中身。受け口はもう読まない）。 |
| `data/`（初回に出来る） | 自分の合言葉 `key.txt`・番地を置く題の控え `ntfy-topic.txt`・記録 `gate.log`・本体と声の写し `site-cache/`・判定の窓の設定。**人に渡さない。** |

## 組（雀魂以外のゲームを読む）
`config.json` の `"set": "<組名>"`（既定 `jantama`）で選ぶ。受け口は `data/sets/<組名>/kumi.json` を先に、無ければ `sets/<組名>/kumi.json` を読む。自分で作った組は `data/sets/` の下に置く（一式を新しくしても上書きされない）。組の名は英数字と `-` `_` だけ。
```
sets/<組名>/kumi.json
{ "name": "表示名",
  "hand": { "x1": 0.18, "y1": 0.848, "x2": 0.80, "y2": 1.0, "n": 13 },
  "dora": { "x1": 0.078, "y1": 0.062, "x2": 0.108, "y2": 0.147 },
  "tiles": "templates.json", "dora_tiles": "dora-templates.json" }
```
- 割合は、画面の真ん中から縦横比 `frame.aspect`（既定 2.167＝19.5:9）で取った範囲の幅・高さに対する 0〜1。縦画面は横に回してから測る。
- `hand`＝手牌の帯を切り抜く範囲（13枚と少しの余白。自摸の14枚目が離れて入っていてもよい）。`n` は 13 だけ。`dora`＝ドラ表示牌の一枚目のまわり。
- `templates.json`＝牌の見本（鍵 m1〜m9・p1〜p9・s1〜s9・m5r・p5r・s5r・E S W N P F C → 本体の `ssTileFeature` の特徴＝24x32 の RGB を並べた 2304 個の数）。`dora-templates.json`＝ドラの見本（同じ形・無くてもよい）。
- 書かなくてよい欄：`frame`（`aspect`・`width`）と `check`（手牌が見えるかの関門。`white`＝白い割合を見る範囲と `lum`・`min`、`last`＝13枚目の淡さ）。`check` が無ければ `hand` の範囲の白い割合 0.3 以上で通す。雀魂の値は `sets/jantama/kumi.json`。
- 本体の読みは「白い面の牌が13枚、横一列」を前提にしている（面が白くない牌・13枚でない手は読めない）。

## 頼っている物
- Node.js 22 以上（無ければ始めのファイルが公式から取る）、Edge か Chrome、cloudflared（無料の使い捨ての抜け道・アカウント不要・無ければ始めのファイルが取る）。
- 番地の置き場は ntfy.sh の自分だけの題（アカウント不要）。
- 攻守判断の本体と声は公開の頁（`config.json` の `site`）から取って `data/site-cache/` に溜める。

## 口（このパソコンの中だけ）
18729＝本体の写し／18731＝受け口（抜け道はここだけをつなぐ）／18732＝控えの頁（家の網の中だけ）。`--ports=a,b,c` か `config.json` の `ports` で替えられる。

## ショートカットが送る物
`POST <ntfy.sh から拾った番地>`（後ろに `/advice` を足してもよい）・ヘッダ `X-Key: <合言葉>`・返りは声（文が欲しい時だけ `X-Voice: 0`。合言葉が違う・牌が読めない・雀魂の画面でない時は、その訳を声で言う。声はどれも同じ大きさにそろえて返す）・本文はスクリーンショットの JPEG。固定したい時だけ `X-Tone`（執事／軍師／ずんだ／お嬢様／マダム／一姫／先生）・`X-Dialect`（宮崎／博多／大阪／京都／青森／沖縄／武士／幼児／なし）・`X-Taunt`（デレデレ／ツンツン）。

## 気をつける所
- 画面は Cloudflare を通る。使い捨ての抜け道はいつも通じる約束の無い物。番地は起こすたびに変わるが、ショートカットは毎回 ntfy.sh から拾うので直さなくてよい。
- 設定の字（題と合言葉）は人に見せない。止めると置き場の中身は `off` になる。
