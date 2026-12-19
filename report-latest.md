状態：終わり — 21:06

# 枠 907〜913 と、パネルの「送れなかった」の異変

## 枠 907・908・909（置き場の道具を当てる）・911（掘り出しの掘り先）
札に書いた通り。909 は omoide.js で前の枠を探す形（丸ごと読み 24,037字 → 3,434字）。911 は掘り出しを二つの軸に絞った（掘り出しは走らせていない）。

## 枠 910（棚 85・82）：判定の頼みが届いたら、すぐ「受付中」
- 元：Safari は生の動画の端から約3秒手前を映す。受け口がすぐ替えても3秒遅れて見えていた。
- 直し：頼みが届いた合図で頁が動画を読み直し、手前の切れも「受付中」で返す（phone-gate-kit/lib/mascot.js）。本体 v1645 は前に通った番地へ先に送る。
- 測り（雲の Safari・3回ずつ・走り 50480265471）：今まで 3.4・3.0・3.0秒、直した後 0.13・0.16・1.1秒。「最新の所へ飛ぶ」形は 3.1秒で効かず、外した（走り 50479053481）。
- 受け口 gate-w625 は 20:23 に起こし直した。戻し方：backup-w910 の lib/mascot.js と mascot/ を元へ写し、起こし直す。
- 未確認：本人の iPhone の浮いた小窓。

## 枠 912・913：返事パネルの「くわしく」
- 912（v359）：今の枠と残りの枠を、通し番号・枠の番号・件名つきで全部並べた。
- 913（v360）：くわしくで開く欄を、釦の並びの下から記録の箱のすぐ下へ移した。
- 比べ（tools/panel-diff.js。釦を押した後の比べ --click を足した）：閉じた顔は、どちらも見えている箱39個で動いた物0。

## 異変：訳す・要点が 18:21 に送れなかった
- 元は枠 900 で 18:27 に直した物と同じ。端末に残っていた控えが、20:34 に送りが通った時に届いた。
- 同じ知らせが7回入った：ntfy の since=番号 は、同じ秒に届いた別の送りを返し続ける。三件が同じ秒に届き、互いを新しいと見て回っていた。
- 直し：~/.claude/yoshi-btn-recv.js で、扱った番号を最後の200件だけ覚え、二度は扱わない。作り値で、前は毎回2件、後は2回目から0件。戻し方：.bak-20261219-sendfail。
- 棚 86 は、本人の端末から要点が届いた記録（20:34:57）で閉じた。

## 残り
- panel-check --static は手元で10分以上掛かる（912 の回は11分）。panel-view.js が、呼ばれるたびに済んだ台帳（job-steps/done/）を全部読み直し、一回に約1秒。頭の字の総当たりがそれを324回呼ぶ。直していない。
- 続けて押すと、前の回の配信は「先端でない」で飛ばされ、後の回がまとめて配る（v1645 は 912 の回が配った）。

---

<!-- 控えの一覧 ここから -->

## 控えの一覧（reports/・新しい順に20件）

＊report-latest.md は毎回上書きするので、**印ごとの控えを `reports/` に残してある**。
　ここに出るのは新しい20件。全部で **1604件**ある。
　raw で読める（下の名を押すとその控えへ飛ぶ）。

| 控え | 書いた刻 | 題 |
|---|---|---|
| [`w907-913.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w907-913.md) | 12-19 21:06 | 状態：終わり — 21:06 |
| [`w901-906.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w901-906.md) | 12-19 19:07 | 枠 901〜906：棚と置き場（2026-12-19） |
| [`yarikata.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/yarikata.md) | 12-19 18:57 | やり方帳（仕事の種類ごとの決まった手順）— 元は 2026-12-15 の枠 728〜761 |
| [`w900.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w900.md) | 12-19 18:44 | 枠 900：YouTube の訳す・要点が通らない元と直し（2026-12-19） |
| [`statmis-20261219.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/statmis-20261219.md) | 12-19 06:32 | 状態：終わり — 06:32 |
| [`r1219-0616-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1219-0616-2.md) | 12-19 06:16 | 再起動-2（r1219-0616・後の測り） |
| [`r1219-0610-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1219-0610-2.md) | 12-19 06:10 | 再起動-2（r1219-0610・後の測り） |
| [`r1219-0600-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1219-0600-2.md) | 12-19 06:01 | 再起動-2（r1219-0600・後の測り） |
| [`r1218-0634-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1218-0634-2.md) | 12-18 06:34 | 再起動-2（r1218-0634・後の測り） |
| [`r1218-0632-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1218-0632-2.md) | 12-18 06:32 | 再起動-2（r1218-0632・後の測り） |
| [`r1218-0625-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1218-0625-2.md) | 12-18 06:25 | 再起動-2（r1218-0625・後の測り） |
| [`r1218-0613-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1218-0613-2.md) | 12-18 06:13 | 再起動-2（r1218-0613・後の測り） |
| [`w884-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w884-research.md) | 12-17 14:45 | w884 調べ：「掘り出し」釦の最初の掘り方 |
| [`w870-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w870-research.md) | 12-17 11:25 | w870 調べ：github.io のページから家の Node（quick tunnel 越し）へ送る口 |
| [`use-where-20261217.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/use-where-20261217.md) | 12-17 11:06 | 使用量の食われ所（2026-12-17 02:06 UTC・直近 7 日） |
| [`w869-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w869-research.md) | 12-17 10:57 | w869 調べ：枠の「最初の振り分け」の作りは筋がよいか（/imozuru Gear 1→2・2026-12-17） |
| [`w867-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w867-research.md) | 12-17 10:52 | w867 調べ：Claude Code の足し物 10 点を入れるか（2026-12-17） |
| [`w853-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w853-research.md) | 12-17 10:33 | w853 調べ：iPhone Safari で 12 個のボタンを並べ替える一番確かな形 |
| [`w861-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w861-research.md) | 12-17 10:09 | w861 調べ：長い手番の最中に、外から窓へ字を届ける道（Claude Code・2026-12-17） |
| [`w857-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w857-research.md) | 12-17 09:52 | w857 調べ：訊いただけなのに「作らせます」と進めてしまう（センコ） |

<!-- 控えの一覧 ここまで -->
