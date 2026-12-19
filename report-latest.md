状態：終わり（残り0件・雲の検査は結果待ち） — 00:30

# 枠 925：札の見込みの外れと、使った分の数え違い

## 目的
札の「見込み→実測」と「使った分」を、信じてよい数にする。

## 元
1. 見込みの外れは、違う物どうしを比べていた。
   - 「見込み 5分」は、まとめた仕事を分け直した時と、預けから戻した時に窓が手で書いた「残りの分」（`job-sync.js` の resume が控えの見込みを上書きしていた）。
   - 「実測 44〜53分」は、枠を受けた刻から札まで（`bridge-card.js`）。ほかの枠を待った時間が入る。
   - 記録（`frame-flow.tsv`）で、手を付けていた分は 915＝10分・919＝1分・922＝10分・923＝13分・924＝29分。
2. 手で書く見込みは、手を付けていた分と比べると逆に大きすぎた（81枠の合計で、見込み 3,269分・実測 1,435分）。
3. 使った分の 57%：`4 − 47 + 100 = 57`（922 の始まり47%・札の時4%）。`job-sync.js` と `bridge-card.js` が、戻りのたびに100%を足していた。
   - パネルの数え方（`panel-view.js`）へ替えるだけでは直らない。預けている間は値を見ていないので「戻りの前は100%まで使った」と見なし、同じ 57% になる（写しで起こした）。
   - 使った分が空の札が多かったのは、最後の段を済ませると控えが消えるため。
4. 終了予定の延び：22:14〜22:26 に窓が見込みを 40→90→100→30分と書き替えていた（公開された state.json の移り）。枠を足すたびに手で書き、その刻から数え直していた。

## 直し
- `~/.claude/frame-measure.js`（新しい）：手を付けていた分・使った分・見込みの直しを数える一か所。札・台帳・パネルが読む。
- 使った分：5時間枠の%の移りを `use-samples.tsv` に控え、手を付けていた間に増えた分だけを足す。戻りの後は0%から。見えていない所があれば「約」を付ける。
- 見込み：受けた時に機械が出す。段から出した式×実績の比と、同じ種類（公開の検査を待つ枠か）の直近15枠の真ん中を混ぜる。`frame-est.json` に控え、後で替えない。
- 預けから戻した時の見込みは、受けた時の見込みの残りの段の分。枠を足した時は、残り＋足した段の分。
- 手で書いた数は使わず、見当として出力に残す。声づくりのように記録に無い長さの仕事は `--mikomi N --mikomi-why "訳"` で使える。
- `shirei-calls.tsv` の「実測分」は、2026-12-20 00:20 ごろから手を付けていた分になった（前は受けてから札まで）。

## 比べた案（後の記録を見せずに当て直した・81枠。外れは何倍ずれたかの真ん中）
| 案 | 公開なし 43枠 | 公開あり 38枠 |
|---|---|---|
| 手で書く（前） | 4.75倍 | 2.90倍 |
| 段から出す式のまま | 2.30倍 | 1.94倍 |
| 種類を分けずに混ぜる | 1.90倍 | 1.70倍（小さく出る・真ん中 0.74倍） |
| 種類に分けて混ぜる（採った・入れた台本で） | 1.87倍 | 1.79倍 |

- 終わりの刻の外れの真ん中：公開なし 20分→4分、公開あり 27分→10分。
- 「手で書く」は札の時の最後の数。受けた時の数は残っていない。

## 確かめ
- 作り値：47→48→戻り→4 は 5%（前 57%）。預けて戻した枠は 4%、その間の枠は 23%。
- 本物の移りに当て直し：922 は 0%、923 は 3%、924 は 2%。
- パネルの行：前「約57%（始まり47%→リセット→今4%・リセット前は100%と見た）」→後「1%（始まり47%→リセット→今4%）」。
- 写しの台帳で、受ける→別の枠→戻す→札を通した。
- 静かな検査：手元で292項目が全て PASS（「測れなかった項目あり」の添え書き付き）。雲の検査は押した後に走る。

## 限り
- 重い枠はまだ小さく出る（912：見込み12分・実測33分／913：8分・41分／924：15分・29分）。真ん中に合わせた見込みなので、半分ほどの枠は見込みを過ぎる。
- 使った分は1%刻み。短い枠は0%か「1%未満」になる。

## 戻し方
`job-sync.js`・`bridge-card.js` の `.bak-20261220-w925` を戻し、`panel-view.js` はこの commit を revert する。

## 残り
残り0件

---

---

<!-- 控えの一覧 ここから -->

## 控えの一覧（reports/・新しい順に20件）

＊report-latest.md は毎回上書きするので、**印ごとの控えを `reports/` に残してある**。
　ここに出るのは新しい20件。全部で **1606件**ある。
　raw で読める（下の名を押すとその控えへ飛ぶ）。

| 控え | 書いた刻 | 題 |
|---|---|---|
| [`w925.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w925.md) | 12-20 00:30 | 状態：終わり（残り0件・雲の検査は結果待ち） — 00:30 |
| [`yarikata.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/yarikata.md) | 12-20 00:22 | やり方帳（仕事の種類ごとの決まった手順）— 元は 2026-12-15 の枠 728〜761 |
| [`w914-924.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w914-924.md) | 12-20 00:00 | 状態：終わり（残り0件） — 00:00 |
| [`w907-913.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w907-913.md) | 12-19 21:06 | 状態：終わり — 21:06 |
| [`w901-906.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w901-906.md) | 12-19 19:07 | 枠 901〜906：棚と置き場（2026-12-19） |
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

<!-- 控えの一覧 ここまで -->
