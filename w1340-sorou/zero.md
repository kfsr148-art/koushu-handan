# 取れる紙が0枚の時に一人も起きないか（枠 1340 の分け 17）

分け 1 の直し `w1340-sorou/ato.ps1`（Run-Pool の MEM_NEXT_SEC の枝を外した物・sha256 の頭 `65301c41`）を、分け 10 の試しの台 `w1340-sorou/tameshi.ps1` で、取れる紙 0 枚にして回した。

## 回し方
- `tameshi.ps1 -Kami 0 -Kagiri 50 -RunMax 120 -Shigoto w1340-sorou/ato.ps1`（VAIO の二台目・2027-01-03 01:44 と 01:45 に一回ずつ、計2回）。
- 台の直し（この紙で足した物）：
  - `-Kami 0` の時、PowerShell の `1..0` は `1,0` になり紙が2枚できてしまうので、0 の時は紙を作らないようにした。
  - 台の答えの行に「起こした働き手」（ログの `pool: worker N started` の行の数）と「no paper waiting」（ログの `pool: no paper waiting` の行の数）を足した。
  - `-Kami 0` の時は、起こした働き手が 0 でなければ NG にする。
- 本物の列・gh・claude・倉には触っていない（台の決めのまま）。

## 答え
| 回 | 台の判定 | 起こした働き手 | no paper waiting | 回りの頭（N paper(s) waiting） | 作業場 | 手伝いの記録 | 全部で |
|---|---|---|---|---|---|---|---|
| 1（01:44:39） | OK | 0 | 1 | 無い | 0 | 0 バイト | 12.8 秒 |
| 2（01:45:53） | OK | 0 | 1 | 無い | — | — | 9.4 秒 |

- 1回目の二代目のログ（全部で3行）：`put iki/iki.json`・`put iki/iki-log.tsv (2 rows)`・`pool: no paper waiting`。Run-Pool は待っている紙 0 の所（ato.ps1 の `if ($wait -eq 0) { Set-RestN 0; Log 'pool: no paper waiting'; return }`）で帰り、働き手を一人も起こさなかった。
- **取れる紙が0枚の時、2回とも一人も起きなかった。**

## 元（作法62：何を・いつ・どこから）
- 起こした働き手・no paper waiting：台の Root の `nidaime-shigoto.log` の行を台が数えた（回ごとに %TEMP% の `tameshi1340-<刻>-<pid>` の下）。
- 作業場：台の `nidaime\wt` の下の数（1回目を開いて数えた）。手伝いの記録：台の `kiroku.tsv` の大きさ（1回目）。
