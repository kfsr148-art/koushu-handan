# 枠 702 の 1：Tailscale Funnel は無料のまま使えるか（hataraki-1・/imozuru Gear 1）

使い方：受け口 1 つ・常時・一人・一日数十回。決め：無料で使えなければダメ。
登録・ログインはしていない。受け口・本体・ショートカットは触っていない。調べた日：2026-12-14。

## 表

| 項目 | 答え | 元1 | 元2 | 確か・未確か |
|---|---|---|---|---|
| Funnel は無料の Personal の枠に入っているか | 入っている。料金の頁の比べ表の Funnel の行は personal「Y」。文書は「Tailscale Funnel is available for all plans」 | https://tailscale.com/pricing （頁の中の比べ表の data に `"label":"Funnel"},"personal":"Y"`） | https://tailscale.com/kb/1223/funnel （と同じ文の https://tailscale.com/docs/features/tailscale-funnel.md 7 行目）。独立した記事 https://www.ssdnodes.com/learn/tailscale-funnel-limits-and-ports （2026-11-23）も「available on every plan」 | 確か |
| 無料の Personal の枠そのもの | $0・6 人まで・機械の数は無制限。「free forever」 | https://tailscale.com/pricing （「$0 for up to 6 users」「Unlimited user devices」） | 同じ頁の問いと答え「free tier plan for non-commercial use, which will be free forever」／ssdnodes の上の記事 | 確か（料金の頁が主。問いと答えの節も同じ頁） |
| 使い道の縛り | 商いでない使い方だけ（家で一人で使う今の形は当たる見当） | https://tailscale.com/pricing の問いと答え「only suitable for non-commercial use」 | 検索役のまとめにも同じ（独立の原文は取っていない） | 未確か（元1つ） |
| iPhone 側に Tailscale を入れずに公開の URL で呼べる | 呼べる（*.ts.net の https の番地を、何も入れていない端末から開ける） | https://tailscale.com/kb/1223/funnel 「for anyone to access—even if they don't use Tailscale」 | https://community.home-assistant.io/t/how-to-set-up-tailscale-funnel-to-securely-access-home-assistant-from-anywhere-for-free/950072 「without installing an app or connecting to a VPN」 | 確か |
| 常時（いつでも呼べる・再起動の後も） | `--bg` で裏に置けば消すまで続き、再起動や down/up の後も自動で戻る。機械が点いて Tailscale に繋がっている間だけ | https://tailscale.com/kb/1311/tailscale-funnel （「runs persistently in the background until you turn it off」「Funnel will automatically resume sharing」） | 上の Home Assistant の記事のコメント「accessible to anyone at all times」／698 の調べでも二つの元 | 確か（常時に縛りや時間の上限を書いた元は見つからない） |
| 帯域の上限 | 「変えられない帯域の上限」がある。数値は出ていない。料金の枠で変わる記述も無い | https://tailscale.com/docs/features/tailscale-funnel.md 86 行目 | https://www.ssdnodes.com/learn/tailscale-funnel-limits-and-ports 「Tailscale publishes no figure」 | 確か（上限があり数値は非公開、まで） |
| 本数（呼ぶ回数）の上限 | 回数の上限を書いた元は見つからない。一日数十回の小さな要求なら帯域の縛りに当たらない見当 | — | — | 未確か（元0。見当） |
| 使える口 | 外は 443・8443・10000 だけ。中の受け口は 127.0.0.1 の別の口でよい | https://tailscale.com/kb/1223/funnel | https://tailscale.com/kb/1311/tailscale-funnel （と ssdnodes） | 確か |
| 実の速さの例 | 動画で 1Mbps ほどという利用者の話が一つ | https://forum.tailscale.com/t/bandwidth-for-free-users/5242 （検索役の要約のみ・原文未読） | — | 未確か（元1つ） |

## 結論

無料のまま使える（確か）。
- Funnel は無料の Personal の枠に入っている。元は料金の頁の比べ表（personal「Y」）と Funnel の公式の文書（「all plans」）で、独立した記事も同じ。
- iPhone に Tailscale を入れなくても公開の番地で呼べる。元は公式の文書と、独立した Home Assistant の手引き。
- `--bg` を付ければ常時になり、再起動の後も戻る。常時の使用を縛る記述は無い。
- 縛りは二つ。帯域の上限はあるが数値は出ておらず、一日数十回の小さな要求なら当たらない見当（未確か）。無料の枠は商いでない使い方だけ（元1つ）。
- 選び直しは要らない（2 は行わなかった）。
