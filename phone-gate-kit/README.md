# phone-gate-kit（iPhone のボタンで配牌の助言を声で聞く受け口・公開版）

iPhone のショートカットが雀魂の画面を撮る → 自分の秘密の gist から今の番地を拾う → 自分のパソコンの受け口へ合言葉つきで送る → パソコンが攻守判断の本体で判定し、ずんだもんの声（m4a）か文で返す。手順は説明書に任せ、ここは各ファイルの役目だけ。

## ファイルの役目
| ファイル | 役目 |
|---|---|
| `phone-gate.js` | 受け口の本体。判定の窓（Edge／Chrome のヘッドレス）を開き、画面一枚から手牌とドラを切り抜いて判定し、助言を返す。cloudflared の使い捨ての抜け道を起こし、今の番地を自分の秘密の gist に書く。 |
| `start-gate.cmd` | Windows：開くだけで受け口と抜け道が立ち上がる（cloudflared が無ければ公式の配布から取る）。落ちたら20秒で起こし直す。窓を閉じれば止まる。 |
| `start-gate-setup.cmd` | Windows：上に加え、家の Wi-Fi の中だけに控えの頁（番地を拾う先と合言葉・30分）を出す。ショートカットを作る時に一度だけ使う。 |
| `stop-gate.cmd` | Windows：受け口を止める（起こし直しの輪も止まる）。 |
| `start-gate.command` / `stop-gate.command` | Mac の同じ物（初めに `chmod +x`。控えの頁は `./start-gate.command --setup`）。 |
| `config.example.json` | 設定の見本。`config.json` に写して書き替える（無くても動く）。 |
| `lib/m4a.js` | AAC の枠を m4a に包む（外の道具を使わない）。 |
| `lib/dora-reader.js` | 本体のドラ読みが読めない時だけ、見本を足して読み直す一片。 |
| `lib/pieces.js` | 判定の窓に置く小さな一片（無音の WAV）。 |
| `tiles/templates-mirror.json` / `tiles/dora-templates.json` | 牌とドラ表示牌の見本。 |
| `data/`（初回に出来る） | 自分の合言葉 `key.txt`・gist の控え `gist.json`・記録 `gate.log`・本体と声の写し `site-cache/`・判定の窓の設定。**人に渡さない。** |

## 頼っている物
- Node.js 22 以上、Edge か Chrome、cloudflared（無料の使い捨ての抜け道・アカウント不要）。
- 自分の GitHub アカウント（秘密の gist に番地を置く。トークンは gist の権限だけ、または `gh auth login`）。
- 攻守判断の本体と声は公開の頁（`config.json` の `site`）から取って `data/site-cache/` に溜める。

## 口（このパソコンの中だけ）
18729＝本体の写し／18731＝受け口（抜け道はここだけをつなぐ）／18732＝控えの頁（家の網の中だけ）。`--ports=a,b,c` か `config.json` の `ports` で替えられる。

## ショートカットが送る物
`POST <gist から拾った番地>`（後ろに `/advice` を足してもよい）・ヘッダ `X-Key: <合言葉>`・`X-Voice: 1`（声。無ければ文）・本文はスクリーンショットの JPEG。固定したい時だけ `X-Tone`（執事／軍師／ずんだ／お嬢様／マダム／一姫／先生）・`X-Dialect`（宮崎／博多／大阪／京都／青森／沖縄／武士／幼児／なし）・`X-Taunt`（デレデレ／ツンツン）。

## 気をつける所
- 画面は Cloudflare を通る。使い捨ての抜け道はいつも通じる約束の無い物。番地は起こすたびに変わるが、ショートカットは毎回 gist から拾うので直さなくてよい（gist の raw は数分遅れる事がある）。
- 合言葉と gist の拾う先は人に見せない。止めると gist の中身は `off` になる。
