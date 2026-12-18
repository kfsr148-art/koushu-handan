状態：終わり — 06:32

# パネルが「作業中」のまま残った件（詰まり番・枠 891 の知らせ・12-19 06:24）

結論：裏の仕事の数え違いではなく、常駐の受信箱の見張りが状態の書き出しの途中で 633秒止まっていた。止まる元と見た所を直し、常駐を起こし直した。

## 何が起きたか
- 窓が止まったのは 06:14:41。その時の裏の仕事は 0件（stop-input.log・busy.txt）。
- 常駐は 06:14:12 に書き出しを始め、06:24:45 に終わった（inbox-watch.log「Publish-Status 633秒」）。その回は止まる前の「作業中」を持ったまま押し、次の回（06:25:23）で「待機中」に直った。
- 止まっていた場所：使用量を読む所と panel-view.js（06:24:28）より前で、状態を決めた後。そこで上限なしに外を待つのは kumo-wait.ps1 の Get-WarnLine の中。

## 元と見た所
- Get-WorkKind が「仕事の種類」を決めるのに、作業場の全部へ git diff HEAD --name-only を上限なしで掛けていた。まだ commit していない古い声（枠 894 で残した 35,662本）があるので、機械が空いている時でも 14.8秒・35,674行かかる。
- 633秒の回が確かにこの git で待っていたかは、その時の足跡が無いので直には確かめていない。場所と、掛かる物がほかに無い事からの見立て。12-18 の 821秒・641秒・424秒・311秒も同じ形かは見ていない。

## 直した所（~/.claude/kumo-wait.ps1）
1. 種類を決めるのに要る 8つのファイルの名だけを git に見させる。答えの決め方は前と同じ。
2. 10秒で切る（切れたら「報告」の扱い）。錠は取らせない。

## 試し
- 14.8秒 → 0.3〜0.6秒。パネルを直した時間帯は「パネル」、commit の無い時間帯は「報告」と答えた。
- 上限を 1ミリ秒にすると、切って先へ進んだ。構文の誤り 0。
- 常駐は 06:31 に起こし直した。

## 残り
- 10分を超える書き出しがもう出ないかは、これから昼の間の記録で見る。出たら見立てが外れている。
- 同じ所を辿る間に、koushu-handan の git に 06:10:56 からの置き去りの錠を見つけた。この錠で 06:16 の再起動の報告の commit が落ちている。錠は押しの台本が自分で外す決め（5分より古く、走る git が無い時）なので手では消していない。
- 戻し方：kumo-wait.ps1.bak-20261219-statmis を元の名へ写し、常駐を起こし直す。

---

<!-- 控えの一覧 ここから -->

## 控えの一覧（reports/・新しい順に20件）

＊report-latest.md は毎回上書きするので、**印ごとの控えを `reports/` に残してある**。
　ここに出るのは新しい20件。全部で **1601件**ある。
　raw で読める（下の名を押すとその控えへ飛ぶ）。

| 控え | 書いた刻 | 題 |
|---|---|---|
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
| [`yarikata.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/yarikata.md) | 12-17 11:07 | やり方帳（仕事の種類ごとの決まった手順）— 元は 2026-12-15 の枠 728〜761 |
| [`use-where-20261217.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/use-where-20261217.md) | 12-17 11:06 | 使用量の食われ所（2026-12-17 02:06 UTC・直近 7 日） |
| [`w869-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w869-research.md) | 12-17 10:57 | w869 調べ：枠の「最初の振り分け」の作りは筋がよいか（/imozuru Gear 1→2・2026-12-17） |
| [`w867-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w867-research.md) | 12-17 10:52 | w867 調べ：Claude Code の足し物 10 点を入れるか（2026-12-17） |
| [`w853-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w853-research.md) | 12-17 10:33 | w853 調べ：iPhone Safari で 12 個のボタンを並べ替える一番確かな形 |
| [`w861-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w861-research.md) | 12-17 10:09 | w861 調べ：長い手番の最中に、外から窓へ字を届ける道（Claude Code・2026-12-17） |
| [`w857-research.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/w857-research.md) | 12-17 09:52 | w857 調べ：訊いただけなのに「作らせます」と進めてしまう（センコ） |
| [`r1217-0626-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1217-0626-2.md) | 12-17 06:26 | 再起動-2（r1217-0626・後の測り） |
| [`r1217-0616-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1217-0616-2.md) | 12-17 06:16 | 再起動-2（r1217-0616・後の測り） |
| [`r1217-0604-2.md`](https://raw.githubusercontent.com/kfsr148-art/koushu-handan/main/reports/r1217-0604-2.md) | 12-17 06:04 | 再起動-2（r1217-0604・後の測り） |

<!-- 控えの一覧 ここまで -->
