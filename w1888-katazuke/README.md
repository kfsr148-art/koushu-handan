# w1888-katazuke：働いていない物の片付けを、月に二回、自分で回る形にする（紙 1888・二代目）

## 置いた物
| 物 | 何か |
|---|---|
| `katazuke.js` | kazoe（記録を区切って数える）・matome（日ごとの数を表へ足す）・kime（30 日揃えば 0 回の物だけを `~/.claude/hazushi/<日>/` へ移す）・modosu（一行で戻す） |
| `teiki/katazuke.md` | 紙のひな型（`{{HI}}` が日付に変わる）。koushu-state の nidaime の `teiki/katazuke.md` に置く物 |
| `katazuke-oki.yml` | koushu-state の main の `.github/workflows/` に置く cron（毎月 1 日・15 日 09:30 日本）。nidaime の `shigoto/katazuke-<日>.md` を置く。同じ日付の紙が在れば置かない |
| `teiki/hataraki.tsv` | 日ごとの回数だけ（日・名・回数。会話の中身は無い）。2026-12-23〜12-30 の 8 日分 |
| `tameshi.js` | 作り値の試し（偽の家で 18 通り） |
| `../w1862-subtract/hataraki.js` | 日ごとの数（`D`）と記録の在る日（`days`）を足した。前からの出力（表）は変えていない |

## 決まり（katazuke.js の中）
- 窓は、回す日の前の 30 日（UTC の日）。30 日すべてに記録の行が在る時だけ外す。一日でも欠ければ数だけ出して何も動かさない。
- 移すのは `~/.claude/agents/*.md` と `~/.claude/skills/<名>`（synced を除く）だけ。0 回で、守る物でない物。
- 守る物（名で見る）：secret-gate・rules・uradori・deepdive・kiji-wake・yume・取り戻し用の写し（backup・bak・before-・写し）。
- 並べるだけ（移さない）：koushu-handan の中の下請け・技能（一代目と同じ置き場）／synced の技能（claude.ai の側）／settings.json の見張り／~/.claude.json・claude.ai の MCP。
- 表は日ごと名ごとに大きい方を残す（記録が 30 日で消されても、前に数えた日は減らない）。

## 記録の残る日数（する事 3）
- `~/.claude/settings.json` に `cleanupPeriodDays` は無い。既定の 30 日で、30 日より古い会話の記録は消される。今この機に在るのは 2026-12-23 からの 2028 本。
- 30 日ちょうどでは窓の頭が消されうるので足りない。settings.json は変えず、日ごとの回数だけを `teiki/hataraki.tsv` に足す形にした（月に二回の回しの中で足すので、新しい常駐・予定は無い）。

## 入れ方（一代目の窓・koushu-state に書ける方）
1. koushu-state の main に `.github/workflows/katazuke-oki.yml` として、この `katazuke-oki.yml` を一字も変えずに置く。
2. koushu-state の nidaime に `teiki/katazuke.md` として、この `teiki/katazuke.md` を一字も変えずに置く。
3. `gh workflow run katazuke-oki.yml -R kfsr148-art/koushu-state -f hi=<今日>` で一回起こし、nidaime の `shigoto/katazuke-<今日>.md` ができ、二代目が取って `kekka/katazuke-<今日>.md` に「足りない・外した物：無し」と数が返るのを見る。
