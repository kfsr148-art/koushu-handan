# 枠 605：読み終わる前にタイトルの釦を押す試し

- 時刻：2026-12-10T00:28:32.058Z
- 視野：844x390（mobile・倍率 3）・網：遅れ 150ms・下り 500KB/s

## 直した後（版 1587）

| 釦 | 押した時（開いてから・釦の数・本体を読み終えていたか・薄い印） | 読み終わり | 押した先が開いた | 例外 | 赤帯 |
|---|---|---|---|---|---|
| 配牌攻守判定 | 427ms・6・まだ・t-loading | 25562ms | 開いた | 0 | 無し |
| 船長の見張り台 | 435ms・6・まだ・t-loading | 25559ms | 開いた | 0 | 無し |
| ミシシッピー現場猫事件 | 426ms・6・まだ・t-loading | 25561ms | 開いた | 0 | 無し |
| 一索の鳥 | 428ms・6・まだ・t-loading | 25766ms | 開いた | 0 | 無し |
| 設定 | 419ms・6・まだ・t-loading | 25617ms | 開いた | 0 | 無し |
| 説明欄 | 417ms・6・まだ・t-loading | 25549ms | 開いた | 0 | 無し |

## 直す前（HEAD~1）（版 1586）

| 釦 | 押した時（開いてから・釦の数・本体を読み終えていたか・薄い印） | 読み終わり | 押した先が開いた | 例外 | 赤帯 |
|---|---|---|---|---|---|
| 配牌攻守判定 | 421ms・6・まだ・（無し） | 44254ms | 開かない | 1件：TypeError: window.closeTitleScreen is not a function | 無し |
| 船長の見張り台 | 423ms・6・まだ・（無し） | 44256ms | 開かない | 1件：TypeError: window.closeTitleScreen is not a function | 無し |
| ミシシッピー現場猫事件 | 422ms・6・まだ・（無し） | 44248ms | 開かない | 1件：TypeError: window.closeTitleScreen is not a function | 無し |
| 一索の鳥 | 426ms・6・まだ・（無し） | 44248ms | 開かない | 1件：TypeError: window.closeTitleScreen is not a function | 無し |
| 設定 | 418ms・6・まだ・（無し） | 44241ms | 開かない | 1件：TypeError: window.closeTitleScreen is not a function | 無し |
| 説明欄 | 419ms・6・まだ・（無し） | 44249ms | 開かない | 1件：TypeError: window.openInfoList is not a function | 無し |

- 結果：PASS（直した後の6つの釦とも、読み終わる前に押して例外 0・読み終わった後に押した先が開いた）
