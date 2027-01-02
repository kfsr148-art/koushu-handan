# 枠 1314 分け 1 の続き 1：結果（途中・押しの要らない所だけ）

## 1. ato の一回りが 45 秒で返らなかった訳（写し %TEMP%/w1314-tameshi3/ato の記録）
- push-mine.ps1 の誤りではなく、試しの台の切れ（45 秒）が短かった。
- 刻（dai/koushu-handan の reflog・run/*.sh と *.done の刻・origin.git の commit の刻）：
  - 紙の commit 14:19:43 → 押しの最中の子が 14:19:49・14:19:53・14:19:58 に先に押した（hoka naka 1-1〜1-3）
  - 取り込み 1：sh 14:19:50.8 → done 14:19:53.0（その間に 1-2 が入り、押し直しが断られる）
  - 取り込み 2：sh 14:19:58.4 → done 14:20:02.8（その間に 1-3 が入り、また断られる）
  - 取り込み 3：sh 14:20:22.4 → done 14:20:26.9 → 押しが通り origin/main＝93eb9ad（commit の刻 14:20:26）
  - 45 秒の切れは 14:20:30 ごろ＝押しの直後の Set-PushedSumi の中で切られた（列の 2001 は hashiru のまま）。
- 一回りの長さ：git-heavy.sh 一回＝3.5 秒（作り値の handle64 で測った・status で 0m3.501s）、押し一回＝3.5 秒（前の手の 14:22:35→14:22:38.5）。先を越されるたびに 1 周 約 8〜20 秒足される。
- 直す所：試しの台の切れ（または押しの最中の子の回数）。push-mine.ps1 は変えない。

## 2. 偽の送り手での取り込みの数（作法14・git push を一度も打っていない）
台：w1314-okurinaosu/tameshi/nise1314.js。写し %TEMP%/w1314-nise/{mae,ato}。
- 送り先 ue は bare でない普通の倉。ほかの枠の commit は ue の中で commit する（押しではない）。
- push-mine.ps1 の写しの `$r = Invoke-GitLines @('-C', $Repo, 'push')` の一行だけを偽の送り手 Invoke-NisePush に替えた（ls-remote で ue の main を読み、HEAD が含めば「送れた扱い」で ue は動かさない、含まなければ「fetch first」の断り）。
- 一回り：紙を一枚 commit → 押す直前に ue に一つ commit → 押しの最中に ue に 2.5 秒おきに 2 つ commit、常駐の代わりに state.json と ntfy-latest.txt を 2.5 秒ごとに書き換える。-RetryWaitSec 0・切れ 28 秒。

| 数 | mae（push-mine.ps1.w1314-mae） | ato（今の push-mine.ps1） |
|---|---|---|
| 回り | 3（30 分ぶん） | 3（30 分ぶん） |
| 断られた押し（0 以外で終わった） | 3（3 回とも 8） | 0 |
| 切れで殺された | 0 | 0 |
| 取り込み直し | 0 | 6 |
| 「別の手が書き換えた」で進んだ | 0 | 13 |
| 一回りの長さ（最長） | 19.2 秒 | 25.8 秒 |
| 残った stash | 1 | 3 |
| rebase の途中 | なし | なし |
| 紙の commit が手元の HEAD に在る | 3/3 | 3/3 |

- mae の 8 の字：「作りかけのファイルの字が取り込みで変わった（state.json）」で止まったのが 2 回り（回り 1・3）、「autostash が戻せなかった（作りかけの変更は git stash に残っている）」で止まったのが 1 回り（回り 2）（1-2 12:09 の断りと同じ形を写しで起こせた）。
- ato は 3 回とも 2 回の取り込み直しの後で送れた扱い。Repair-Autostash の道（「autostash が戻せなかった（…state.json）。そのファイルは今の字のまま、ほか 1 本は stash の字へ戻した」）も通った。

## 3. 見つけた事（push-mine.ps1 は触っていない）
- ato は Repair-Autostash を通るたびに stash@{0} を消さずに残すので、stash が一つずつ増える（3 回りで 3）。本物でも常駐と重なるたびに増える。
- push-mine.ps1 の錠は `Local\ClaudeGitPushGate` で、写しで回しても本物の常駐と同じ錠を取る（一回り最長 25.8 秒その錠を持つ）。写しの試しは常駐の押しを最長その分待たせる。mae 2 と ato 2 は同時に回した（錠で並んだ）。

## 4. 測れていない所（人手待ち）
- origin に入った紙とほかの枠の数・列の済みの印・済んでから印までの分・押されずに残った commit：本物の押し（写しの倉の git push）が要る。前の手で錠オに断られた所で、本人の返事待ち（push-mine.ps1 -Repo <写し> に通すか・雲で回すか・測らないか）。jouA は origin/main を見るので、偽の送り手では済みの印は必ず sumi-no になる（ato の 3 回とも sumi-no）。
- 1 時間（6 回り）・2 時間（12 回り）：一回り 20〜26 秒×2 台×12 回り＝約 10 分で 3 分を超えるので、手元では回していない（雲へ。Windows の PowerShell と git-heavy.sh が要る）。
