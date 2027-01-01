# 紙 w1275-hako-kesu（枠 1275）：済んだ 1247 を箱から消した

取った刻：2027-01-01 17:27:37（一代目の窓・kakari.js toru）。

## した事
1. 枠 1247 を閉じた。
   - 段の台帳（`~/.claude/orders-open.tsv`）：1247 の行のうち、まだ開いていたのは見張りの急ぎの一行（2026-12-31 22:00:48「未了：受領」）だけ。ほかの 1247 の行（12-31 09:16:49 ほか）は前から済。残りの一行を `job-sync.js frame-in --merge` で今の仕事（枠 1279）に結び、1279 の終わりの札で `ledger-close.js` の道で済にする（台帳を手で書かない・作法25）。
   - `~/.claude/job-stack.json` の預け：1247 の預けは無かった（預けは枠 1179・1171 の二つだけ）。
   - 人手待ちの一覧 `~/.claude/oita-ichiran.md`：1247 の行は無かった。
2. 箱：閉じる前 1 件（紙の「見」：main:state.json の panelView.stall に 1247）→ 今 0 件。この台の `state.json` の `panelView.stall.rows` は `[]`（at 1798792132＝2027-01-01 17:28:52）。main:state.json には今 panelView が無い（stall の行は 0）。`kakari.js hako` も `{"hako":[],"kazu":{}}`（17:20）。

## 無駄
箱の件数：前 1 → 後 0。

stable タグ（v1668・84492f6bf）には触っていない。settings・hook・許し・門・署名にも触っていない。ファイルは消していない。版は上げない。
