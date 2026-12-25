# 枠 734 の段6：読むだけの枠を雲へ逃がす口（案・作っていない）

状態：案だけ（hataraki-1）。新しい workflow は作っていない。`.github/workflows/` には触っていない。

## 1. 今ある雲の口で足りるか
- **足りない。** 今の雲の口は全部「決まった node／pwsh の台本を回して reports/ に返す」形。
  - `job.yml`：`scratchpad/jobs/*.js|*.ps1` の押し、か `workflow_dispatch`（`only`＝台本の名）。中で claude を走らせない。
  - ほかの 36 本（`check.yml`・`voice-m4a.yml`・`w7xx.yml` …）も同じで、`claude` を呼ぶ物は 0 本（`grep -l claude .github/workflows/*.yml` で 0）。
- 読むだけの枠（「調べて報告」）は、中身が枠ごとに違うので、台本一本に落とせない。雲で回すには雲の上で claude（Claude Code）を走らせる口が要る。
- ただし枠が「この台本を回して数えて」の形（測り・総なめ）なら、今の `job.yml` で足りる（窓が台本を `scratchpad/jobs/` に置いて押す・作法41）。job-sync の判じが「雲へ」の時、まずこの形に落とせるかを窓が見る。

## 2. 作るなら（案）
### 案 A：`order-in.yml`（GitHub Actions の上で Claude Code を走らせる）
- 引き金：`workflow_dispatch`（入力＝枠の印・枠の文のファイルの道）。押しの引き金は付けない（輪にならないように）。
- 中身：`anthropics/claude-code-action`（または `npx @anthropic-ai/claude-code -p`）で枠の文を渡し、書いてよい所を `reports/` の新しいファイルだけに絞る（`--allowedTools` で Read・Grep・Glob と reports/ への Write だけ）。結果は `reports/order-in-<印>.md` として押し戻す。
- 書いてよい所：y1124 の 3 のまま（reports/・tools/ の新しい物・senko/ の札）。本体・声・panel・workflows は書かせない。
- **要る物：** リポジトリの秘密（`ANTHROPIC_API_KEY` か `CLAUDE_CODE_OAUTH_TOKEN`）。→ **鍵とお金に触る**ので、作法50 五の「本体を壊す物・元に戻せない物・お金と鍵に触る物」に当たる。窓・働き手では作らず、本人の一行を待つ。
- サブスクの枠を雲からも食う（w716 の分かれ道・段6）。センコの決め（718）で「流してよい」は出ているが、鍵を置く事そのものは別の決め。

### 案 B：Claude Code の遠隔の器（新しい workflow なし）
- 窓の Agent の道具には `isolation: "remote"`（雲の器で走らせる）がある。働き手が三本埋まっている時、読むだけの枠をこの道で出せば、workflow も鍵の置き場も足さずに済む。
- 気を付ける所：遠隔の器には台帳（`~/.claude/orders-open.tsv`）が無い＝作法30.5 で「枠を実装しない」側に倒れる。読むだけ・答えるだけはこの限りでないので、読むだけの枠には使える。結果は窓が拾って reports/ に置く。
- 使えるか（その環境で gated かどうか）は窓が一度試して確かめる。

### 推し
- **案 B を先に試す**（足す物が無い・元に戻せる）。案 A は鍵を置く事になるので本人の一行が出てから。

## 3. job-sync 側の今（w734-stage の写し）
- frame-in が `cloud-route.js` を呼び、読むだけ・reports/ の枠で、走っている働き手（`ura-out.json` の `sub.running`）が 3 本以上なら「雲へ」と判じ、段の台帳の `回し:` と出力に出す。**起こしはしない**（口がまだ無いので、今は窓の列に残す）。
- 空きメモリが 1.5GB 未満なら「待つ」（雲へは回さない・枠の決め）。作法52 三は「1.5GB を切ったら残りは雲へ」なので、雲の口ができたら「待つ」を「雲へ」に寄せるかを決め直す。
