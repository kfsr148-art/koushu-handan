# 枠 937 の報告

状態：終わり — 05:00

- 目的：落ちた X の要点 2 本を届け、次に落ちた時は訳がすぐ分かるようにする
- センコの見込み：無し
- 結果：2 本とも 04:59 に本人へ届けた（記事の本文 8,276 字と 15,870 字から要点と声）
- 落ちた元：2 本とも X の「記事」だけの投稿だった。台本（tools/x-text.js）が記事の中身を読まず、訳す段にはリンク一つだけが渡った。claude がそれを道具で見に行こうとし、一往復の上限で落ちた
- 元のエラーの行：error_max_turns・Reached maximum number of turns (1)・stop_reason は tool_use（run 50532272280）。元の 2 本の記録には訳が残っていなかったので、後の方の投稿（04:31 の分）を、知らせを送らない試しの枝で起こし直して読んだ。週の使用量 98% のせいではない
- 直し：1 記事の本文を読む 2 訳す段に道具を持たせない 3 リンクだけで中身が読めない投稿は、訳す段へ渡さず止める 4 落ちた訳を、走りの記録・知らせ・様子の③・「届けられなかった」の行に出す
- 選んだ訳：往復の上限を増やす案は、X の中のページが読めるとは限らず落ち方も残るので採らず、同じ API に入っている記事の本文を渡す方にした
- 見渡して直した物：YouTube の要点と全訳も同じ作りだったので、2 と 4 を入れた（YouTube は走らせていない）
- 条件：落ちた元と直しが札にある｜合格｜上の行と commit bdd5b00415
- 条件：2 本の要点が「届けた」になった記録｜合格｜yoshi-btn.log の 04:59:16 に 2 行・走り 50532685132 と 50532690748 が成功・知らせの応えは添付つき 200
- 条件：落ちた訳が③と届けられなかった行に出る｜合格｜作り値で両方に「error_max_turns・Reached maximum number of turns (1)」が出た。本物の落ちではまだ出ていない
- 残り：試しの枝 w937-tameshi は消さずに残した（main には入っていない）
- 見た：落ちた走り 2 本の記録・試しの走りの返し・x-honyaku.yml と x-text.js の全部・起こし直した 2 本の記録の要の行
- 見ていない：届いた要点の文の中身・YouTube の走り・橋の古い札の頁（864 段）
- 自分で足した：使用量のせいではないという判断（エラーの行と、直した後に同じ使用量のまま通った事から）
- 残り0件

---

<!-- 控えの一覧 ここから -->

## 控えの一覧（reports/・新しい順に20件）

＊report-latest.md は毎回上書きするので、**印ごとの控えを `reports/` に残してある**。
　ここに出るのは新しい20件。全部で **1618件**ある。
　raw で読める（下の名を押すとその控えへ飛ぶ）。

| 控え | 書いた刻 | 題 |
|---|---|---|
| [`w937.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w937.md) | 12-20 05:00 | 枠 937 の報告 |
| [`w936.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w936.md) | 12-20 04:25 | 枠 936 の報告 |
| [`w935.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w935.md) | 12-20 04:05 | 枠 935 の報告 |
| [`w933.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w933.md) | 12-20 03:41 | 枠 933 の報告 |
| [`w934.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w934.md) | 12-20 03:40 | 枠 934 の報告 |
| [`yarikata.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/yarikata.md) | 12-20 03:11 | やり方帳（仕事の種類ごとの決まった手順）— 元は 2026-12-15 の枠 728〜761 |
| [`w932.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w932.md) | 12-20 02:52 | 枠 932：数が食い違った時は、片方を選ばず、元ごとに並べて出す |
| [`w930.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w930.md) | 12-20 02:34 | 枠 930：「この枠で使った分 …」の行を消す |
| [`w929.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w929.md) | 12-20 02:34 | 枠 929：「くわしく」の表の仕事と裏方のバーの表示 |
| [`w931.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w931.md) | 12-20 02:33 | 枠 931：置き場の tokenbuild を当てる |
| [`w927.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w927.md) | 12-20 02:03 | 状態：終わり（残り0件） — 02:03 |
| [`w928.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w928.md) | 12-20 01:41 | 状態：終わり（残り0件） — 01:41 |
| [`w926.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w926.md) | 12-20 01:17 | 状態：終わり（残り0件） — 01:17 |
| [`w925.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w925.md) | 12-20 00:30 | 状態：終わり（残り0件・雲の検査は結果待ち） — 00:30 |
| [`w914-924.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w914-924.md) | 12-20 00:00 | 状態：終わり（残り0件） — 00:00 |
| [`w907-913.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w907-913.md) | 12-19 21:06 | 状態：終わり — 21:06 |
| [`w901-906.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w901-906.md) | 12-19 19:07 | 枠 901〜906：棚と置き場（2026-12-19） |
| [`w900.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w900.md) | 12-19 18:44 | 枠 900：YouTube の訳す・要点が通らない元と直し（2026-12-19） |
| [`statmis-20261219.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/statmis-20261219.md) | 12-19 06:32 | 状態：終わり — 06:32 |
| [`r1219-0616-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1219-0616-2.md) | 12-19 06:16 | 再起動-2（r1219-0616・後の測り） |

<!-- 控えの一覧 ここまで -->
