# 枠 939 の報告

状態：終わり — 20:46

- 目的：YouTube の要点の知らせに混ざる字化けを無くす
- センコの見込み：無し
- 字化けの元：字化けしていたのは要点ではなく、要点の後に付けている動画の題だった。VAIO の取り手（~/.claude/yt-fetch.js）が Windows の python で yt-dlp を起こし、題を標準出力から UTF-8 として読んでいた。Windows の python は管へ cp932 で書くので、日本語の題が化けた。段の頭の「�y」は「【」の cp932（81 79）を UTF-8 で読んだ形
- 元の行：yt-fetch.js の 22 行目 cp.spawnSync('python', ['-m','yt_dlp', … '--print','%(title)s|||%(duration)s'] , { encoding:'utf8' })。雲の走りの記録は荷を鍵つきで受けるので題が出ず、雲の側には元が無かった
- 英語の題（06:42）が化けなかった訳：英字だけなら cp932 と UTF-8 が同じ字になる
- 直し：python の標準出力だけを UTF-8 にした（PYTHONIOENCODING=utf-8）。比べた案の PYTHONUTF8=1 は python のファイルの読み書きの既定まで変えるので採らなかった
- 見渡した物：X の要点・訳す・全訳は雲（Linux）で題を取るので同じ元は無い。VAIO で python の出力を読む所は yt-fetch.js の一か所だけだった
- 試し：字化けした 4 本と同じ動画の題を、知らせも雲も起こさずに同じ呼び方で取り直した
- 条件：字化けした 4 本のどれかを、知らせを送らない試しで起こし直し、本文に字化けが無い写し｜合格｜4 本とも直す前は字化けあり（例「�y�_��I�z…」）・直した後は字化け無し（例「【神回！】『Claude Code』完全入門マニュアル！…」）。題が本文に入る所だけが化けていたので、題の取り直しで見た
- 条件：字化けの元の行が札にある｜合格｜上の「元の行」
- 条件：仕上げの commit に Closes kfsr148-art/koushu-ops#94｜合格｜報告 reports/w939.md の commit に入れた
- 見た：yt-fetch.js の取り方の所・取り直した 4 本の題（直す前と後）・yt-fetch.log の 06:37〜06:39 の 5 行
- 見ていない：届いた知らせの本文そのもの（雲の要点まで通して起こし直してはいない）
- 自分で足した：「�y」が「【」の cp932 だという読み（手元で同じ字を起こして一致を確かめた）

---

<!-- 控えの一覧 ここから -->

## 控えの一覧（reports/・新しい順に20件）

＊report-latest.md は毎回上書きするので、**印ごとの控えを `reports/` に残してある**。
　ここに出るのは新しい20件。全部で **1623件**ある。
　raw で読める（下の名を押すとその控えへ飛ぶ）。

| 控え | 書いた刻 | 題 |
|---|---|---|
| [`w939.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w939.md) | 12-21 20:46 | 枠 939 の報告 |
| [`r1221-0614-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1221-0614-2.md) | 12-21 06:14 | 再起動-2（r1221-0614・後の測り） |
| [`r1221-0610-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1221-0610-2.md) | 12-21 06:10 | 再起動-2（r1221-0610・後の測り） |
| [`r1221-0601-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1221-0601-2.md) | 12-21 06:02 | 再起動-2（r1221-0601・後の測り） |
| [`r1220-0601-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1220-0601-2.md) | 12-20 06:02 | 再起動-2（r1220-0601・後の測り） |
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

<!-- 控えの一覧 ここまで -->
