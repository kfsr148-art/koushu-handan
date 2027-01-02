# w1341-hyou 分け 2（枠 1341）：main に入っていない番号の答え

回した刻：2027-01-03 00:56:49〜00:56:55（1 回・ato・-Kotae commit・Close-Waku 1748 ms）

## 台に足した所（tameshi.ps1）

- 引数 -Sha を足した（中の名は $KotaeSha。PowerShell は大文字と小文字を分けず、$sha と混ざるため）。中身は 7〜40 字の 16 進で、それ以外は NG で止まる。
- -Sha が無い時の commit の答えは今のまま、にせの倉の origin/main の番号。
- 構文の誤り 0・ASCII でない字 0。

## 結果：済みにならなかった

| 渡した番号 | 係の返り | 断りの字 | 済みか |
|---|---|---|---|
| 0123456789ab（実在しない 16 進） | 断り（nokori） | 「証拠が欠けた事：1」（kaketa [1]） | ならない（narabi の sumi false・kamiSumi false） |

- 回し手が出したのは sumi（証拠の表は書いた・shou 1 件）だが、係は nokori で返した（sumi false）。
- 並びの方は nokori true・akashiModoshi 1・taken false。紙は戻された。
- main に無い本物の番号：無し。koushu-handan の origin/main..HEAD は 0 本（fetch せず、手元の ref で数えた）。渡したのは 1 本。

## 本物が変わらなかったか

| 物 | 前 | 後 |
|---|---|---|
| ~/.claude/kakari.js の sha1（頭 12 字） | 59c969114253 | 59c969114253 |
| koushu-state refs/heads/nidaime | f83b288c6340 | f83b288c6340 |
| koushu-state refs/remotes/origin/nidaime | f6d1465b9d73 | f6d1465b9d73 |

- kawaranai true・終わりの値 0。
- 結果の写し：C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad/w1341-2/oki1/kekka.jsonl

## 読んで分かった事

- kakari.js の 1085〜1086 行：commitOk は 3 つの倉を見る（KAKARI_REPO の origin/main・koushu-state の origin/main・koushu-state の origin/nidaime）。
- sumi-akashi.js の 71 行：cat-file -e で番号が無いと、merge-base を見ずに null（読めない）になる。39 行は `=== true` の時だけ通すので、欠けに数えられた。
