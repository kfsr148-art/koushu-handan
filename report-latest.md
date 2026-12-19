# 枠 932：数が食い違った時は、片方を選ばず、元ごとに並べて出す

目的：都合のよい数を選ばせず、それぞれの元が何を数えているかを見えるようにする。
センコの見込み：採った（窓の決めに入れる）。

## 入れた所
1. `CLAUDE.md` 作法62（二行）。
2. `~/.claude/skills/deepdive/SKILL.md` 手順 5：形と書き方。札を書く直前に読む所。
3. `~/.claude/bridge-card.js`：札に「食い違」の字がある時、下の形が無ければ出さない門。

形：
- `数の元：<元の名>｜<数>｜<何を数えた>｜<いつの数>｜<どこから>` を二つ以上
- `ずれた所：<どこで分かれたか>`（分からない時は「まだ分からない：<次に見る所>」）
- 数の話でない時は `数の食い違い：無し（<訳>）`

## 比べた案
- 決めの文だけ：忘れると素通りする。
- 数を自動で読み比べる見張り：ふだんの使う量が増える（頼みに反する）。
- 文と、食い違いを書いた札だけに効く門（採った）。

## 確かめ
- 門の作り値7つ：食い違いの字が無い札・揃った札・数の話でない札は通る。片方を選んだ札・元が一つの札・「いつ」が無い札・「ずれた所」が無い札は止まる。
- 枠 929 の食い違い（右の数字 5/6 と 段 4/6）を、直す前の台本（v364）で起こした。札の写しは下。元が片方だけの札にすると止まった。

```
数の元：バーの右の数字｜5/6｜今やっている段の番号（済んだ段＋1）｜作り値の刻 12-19 18:20｜直す前の panel-core.js の stepLab（版 v364）
数の元：下の行の段｜4/6｜済んだ段の数｜作り値の刻 12-19 18:20｜同じ state の steps.rows で [x] の行
ずれた所：右の数字だけが「済んだ数」に1を足して「今の番号」にしていた。元の記録は同じ。
```

## 使う量
- ふだんの仕事に足したのは、毎回読む CLAUDE.md の二行だけ。門は手元の台本で、トークンを使わない。
- 橋にある過去の札270枚のうち、「食い違」の字があるのは24枚（約9%）。

## 限り
- 門は「食い違」の字で見分ける。別の言い方（「ずれ」「合わない」）で書いた札は止まらない。そこは作法62 と手順で守る。

## 戻し方
`CLAUDE.md` の作法62 を消し、`~/.claude/bridge-card.js.bak-20261220-w932` を戻す。

---

<!-- 控えの一覧 ここから -->

## 控えの一覧（reports/・新しい順に20件）

＊report-latest.md は毎回上書きするので、**印ごとの控えを `reports/` に残してある**。
　ここに出るのは新しい20件。全部で **1613件**ある。
　raw で読める（下の名を押すとその控えへ飛ぶ）。

| 控え | 書いた刻 | 題 |
|---|---|---|
| [`w932.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w932.md) | 12-20 02:52 | 枠 932：数が食い違った時は、片方を選ばず、元ごとに並べて出す |
| [`w930.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w930.md) | 12-20 02:34 | 枠 930：「この枠で使った分 …」の行を消す |
| [`w929.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w929.md) | 12-20 02:34 | 枠 929：「くわしく」の表の仕事と裏方のバーの表示 |
| [`w931.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w931.md) | 12-20 02:33 | 枠 931：置き場の tokenbuild を当てる |
| [`w927.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w927.md) | 12-20 02:03 | 状態：終わり（残り0件） — 02:03 |
| [`w928.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w928.md) | 12-20 01:41 | 状態：終わり（残り0件） — 01:41 |
| [`w926.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w926.md) | 12-20 01:17 | 状態：終わり（残り0件） — 01:17 |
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

<!-- 控えの一覧 ここまで -->
