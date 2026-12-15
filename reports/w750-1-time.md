# 枠 750 段 1a：時間の内訳（A）と外の決まり（B）

名：hataraki-1（sonnet）。読むだけ。書いたのはこのファイルと research/split-html-ci/sources/ の原文6本だけ。

## A. 今日（2026-12-15・JST）枠 728〜749 の時間の内訳

### 元の記録の状態（先に断る）
- job-times.tsv に行がある枠は 728・729・731・733・736・737〜745・748 だけ。730・732・734・735・746・747・749 は行が無い（732・734 は 733・736 の中、746・747 は 748 の中で働いた）。
- 「窓一人の書き」は記録に直の欄が無い。下の表は 総分（job-times の開始〜now）−雲待ち−働き手の分 の見積もり（推し量りの印 ≈）。働き手は並走なので壁の時計とは一致しない。
- 雲待ち＝その枠の commit に付いた「自動検査と配信」の走りの長さ（gh run list の updatedAt−createdAt）。窓は待たずに次へ行く事もあり、上限の見積もり。
- 働き手分＝shirei-ledger.tsv の 実測分の合計（枠 731 の台帳名にまとめられた 728・729・731 の働き手は 731 に載せた）。738 の働き手は行が途中で切れて数が取れず。
- merge・rebase の衝突：`git reflog` が 120 秒で止まり（裏に回り、数が取れず）、測れなかった。git log には merge commit は無い。衝突の分は「0 とは言えない・未計測」。

### 表（分）
| 枠 | 総分 | 窓一人の書き（≈） | 雲待ち | 働き手（並走・足し算） |
|---|---|---|---|---|
| 728・729・731（06:12〜07:29） | 77 | ≈33 | 19.2（12.6＋6.6） | 92（731 の7行） |
| 733（含 732・734）（07:47〜09:47） | 120 | ≈10 | 102.8（732 の6走）＋8.4（734） | 約30（736 の分と合わせ数が欠け） |
| 736（07:52〜08:28） | 36 | ≈15 | ［733 に含む］ | ≈30（断片） |
| 737 | 14 | ≈6 | 7.2 | 0 |
| 738 | 9 | ≈4 | 4.7 | 欠け |
| 739 | 10 | ≈5 | 0（push 無し） | 5 |
| 740 | 5 | ≈0 | 5.5 | 0 |
| 741 | 6 | ≈1 | 5.0 | 0 |
| 742・743 | 6 | ≈1 | 5.2 | 0 |
| 744 | 17.5 | ≈0 | 5.1 | 19 |
| 745 | 3 | 3 | 0 | 0 |
| 748（含 746・747）（13:03〜14:03） | 60 | ≈30 | 20.7（8.5＋12.2） | 8 |
| 749 | 進行中 | － | 89ea971 は走り中 | － |

数え方：総分と雲待ちが重なる枠（740・741）は窓が待たずに札を出したため「窓一人」が 0 近くに出る。

### 雲の落ち（衝突とは別に、手戻りになった分）
今日の「自動検査と配信」の失敗 6 本：d16ae1b・ebb278a・84ea3cd・085441f・833d414・1d3064a。走りの長さの合計 ≈89 分（8.5＋14.7＋8.4＋17.0＋17.5＋23.1）。ほとんどが枠 732（本体・声・パネルを同時に動かした枠）の連続 push。走り自体の長さは 5〜7 分（軽い版）〜12〜23 分（本体＋声）。

### 同時の書きがぶつかる元の行
- CLAUDE.md 206 行（作法50 六）「重い git（rebase・merge・abort・pull・switch）は git-heavy.sh を通す」
- CLAUDE.md 212 行（作法52 三）「…触るファイルが重ならなければ一枠ずつ手伝いに渡して同時に走らせる（三本まで）。**main への取り込みと CLAUDE.md を書く所だけは窓が一本ずつ**。ぶつかりは取り込みの時に窓が解く。」（grep「取り込み」は 206・212 の二行。212 が衝突の本体）
- C:/Users/user/.claude/git-heavy.sh 1〜4 行：「rebase・merge・abort・pull・switch・checkout を通す包み」「例：bash ~/.claude/git-heavy.sh -- rebase -q --autostash origin/main」。中で rebase を回すのはこの一例だけで、衝突の中身を解く手は無い（窓が手で解く）。
- 要点：koushu-handan.html が一枚なので「触るファイルが重ならない」を作法52 が満たせない。本体に触る枠は必ず窓が一本ずつ。

## B. 外の決まり（原文は C:/Users/user/research/split-html-ci/sources/ に保存済み・要約でなく引用）
検索役は使わず、一次資料（公式文書）の URL を直に fetch.py で6本落とした（検索0回・ページ6）。語は一般語のみ。

(1) 大きな一枚をビルドで束ねる（concatenation / include）
- esbuild：`esbuild app.jsx --bundle --outfile=out.js`「tell esbuild to bundle the file」。複数の源を一つの出力にする手が公式の入口。https://esbuild.github.io/getting-started/ （sources/esbuild-bundle.md）
- 注：これは「束ねる道具の存在」の根拠だけ。HTML の中に分けて置いた役割ファイルを一枚に直す定番の手順書は今回の6本には無く、「分けても動く」の確かめは別。

(2) paths / paths-ignore
- 「If you define both branches/branches-ignore and paths/paths-ignore, the workflow will only run when both filters are satisfied.」
- 「If a workflow is skipped due to … path filtering … then checks associated with that workflow will remain in a "Pending" state.」（必須の検査にすると PR が詰まる注意）。https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax （sources/gha-syntax.md）

(3) strategy.matrix で遅い検査を割る
- 「A matrix strategy lets you use variables in a single job definition to automatically create multiple job runs that are based on the combinations of the variables.」「To control how job failures are handled, use jobs.<job_id>.strategy.fail-fast and jobs.<job_id>.continue-on-error.」https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs （sources/gha-matrix.md）
- 割る側の例：「To shard the test suite, pass --shard=x/y to the command line.」（`npx playwright test --shard=1/4`）https://playwright.dev/docs/test-sharding （sources/playwright-shard.md）

(4) 変えた物に関わる検査だけ回す
- Jest：「--findRelatedTests … Find and run the tests that cover a space separated list of source files … Useful for pre-commit hook integration to run the minimal amount of tests necessary.」https://jestjs.io/docs/cli （sources/jest-cli.md）
- Vitest：「To run the tests affected by the files that git reports as changed, use vitest run --changed.」https://vitest.dev/guide/cli.html （sources/vitest-cli.md）
- 注：どちらも「依存の地図が取れる import 構造」が前提。HTML 一枚の中身の関数までの対応は道具が持たず、自前の対応表になる。

照合：上の引用は fetch 後の保存ファイルを grep して一致を見た（各ファイルに1件ずつ。二つ目の独立した元までは取れていない＝「確かめた」ではなく「公式文書に書いてある」の段）。

## 比較（Part A の数に基づく見積もり・1枠あたりの分）
今日の15枠前後で、雲待ち合計 ≈230 分（≈15 分/枠）、うち失敗の手戻り ≈89 分。

| 案 | 中身 | 効く所 | 見積もり（/枠の平均） | 気を付ける所 |
|---|---|---|---|---|
| 1 paths / paths-ignore で検査を絞る | panel・reports・台本だけの push では重い検査を飛ばす | 740〜745 のような本体に触らない枠の雲待ち5〜7分が消える | 約 3〜4 分 | 絞った検査が必須だと Pending で詰まる（原文）。本体を押した枠には効かない |
| 2 strategy.matrix で check の ⑦（9画面×21視野）を割る | 12〜23 分の走りを 3〜4 本並列に | 本体・声を押した枠（732・748 など。全体の約3割） | 約 3〜5 分（該当枠で 8〜12 分） | 割った走りの結果を一つにまとめる段が要る。VAIO でなく雲の料金・並列数の上限 |
| 3 本体を役割ファイルに分けビルドで一枚にする | 触るファイルが重ならない形にし、作法52 の同時書きを本体にも許す | 窓一人の書き（728〜731：≈33、748：≈30、733：≈10〜15）。衝突は未計測なので「一人ずつ」を外せる分だけ見る | 約 4〜8 分（該当枠で 10〜20 分）。衝突の分は未計測で足していない | 最も大きい工事。版の三箇所・check.js ⑫ ㉒ の字面指紋（作法5）・serifu 抽出が全部ビルド後の一枚に掛かる形に直す要。ビルド段が増え、配信の一枚は今のまま |
| 4 変えた所に関わる検査だけ回す | 変更の範囲から check の項を選ぶ | 速い版 5〜7 分を 2〜3 分へ | 約 2〜3 分 | 対応表を自前で持つ要（道具は import を見るが HTML 一枚は見ない）。選び漏れの怖さ。案 1 と重なる分は二重に数えない |
| 5（組み合わせ）1＋2 | 軽い枠は飛ばし、重い枠は割る | 雲待ちの全体 | 約 6〜8 分 | 案 3 を含まないので窓一人の書きは減らない |

## 窓への一言（推し）
- 手戻り（失敗6本＝89分）と窓一人の書きが二大の山。雲待ちは平均 ≈15 分/枠だが、窓が待たず進める枠が多く効きは見かけより小さい。
- 先に案 1＋2（設定だけ・本体に触らない・戻せる）、案 3 は別枠で下見（衝突の数を測り直してから）。衝突の実数が取れていないので、案 3 の効きは今は見当。
- 計測の穴：reflog の衝突数・738/736 の働き手分・728 の走りの割り当て。
