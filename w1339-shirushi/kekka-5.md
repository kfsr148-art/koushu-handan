# w1339 分け 5：ireru.js を当てる所の字が違う写しに当てた測り（2027-01-03）

台本 `w1339-shirushi/tameshi-5.js`（一件ごとに新しい一時の家・`--home`・本物の ~/.claude/kakari.js には書かない）。
家 a＝二代目の ~/.claude/kakari.js の写し（LF）／家 b＝一代目の写し w1337-shirushi/mae-ichidai.js（CRLF）。
違えた所は当てる塊（OLD）の中の字で、ファイルごとに一か所だけ（nido は塊を二つにした）。当てる前に mtime を一時間前へ戻し、書かれたら分かるようにした。
見た物：出た字・終わりの番号・バイトの sha256 と mtime の前後・控え kakari.js.w1339-mae が出来たか・家の中のファイルの並びの前後。

| home | case | what differs | text differs from source | word | exit | sha256 before -> after | bytes+mtime | kakari.js.w1339-mae | as expected |
|---|---|---|---|---|---|---|---|---|---|
| a | moji | one letter in hunk line 2 (kamiSumi -> kamiSumu) | yes | STOP | 1 | b1bd477a -> b1bd477a | same | none | ok |
| a | atai | a value in the last line (nowS() -> nowS(1)) | yes | STOP | 1 | f76d64b9 -> f76d64b9 | same | none | ok |
| a | aki | one more space of indent in hunk line 2 | yes | STOP | 1 | 14a1b270 -> 14a1b270 | same | none | ok |
| a | gyou | an empty line put inside the hunk | yes | STOP | 1 | c288626a -> c288626a | same | none | ok |
| a | nido | the hunk is there twice (a copy in a comment at the end) | yes | STOP | 1 | 6908f5b8 -> 6908f5b8 | same | none | ok |
| a | sono | control: the text as it is (not changed) | no | PUT | 0 | ada030a7 -> 12fd1153 | changed | made | ok |
| b | moji | one letter in hunk line 2 (kamiSumi -> kamiSumu) | yes | STOP | 1 | bb847afd -> bb847afd | same | none | ok |
| b | atai | a value in the last line (nowS() -> nowS(1)) | yes | STOP | 1 | 0e5e8a98 -> 0e5e8a98 | same | none | ok |
| b | aki | one more space of indent in hunk line 2 | yes | STOP | 1 | fef6e07f -> fef6e07f | same | none | ok |
| b | gyou | an empty line put inside the hunk | yes | STOP | 1 | b15c3e6b -> b15c3e6b | same | none | ok |
| b | nido | the hunk is there twice (a copy in a comment at the end) | yes | STOP | 1 | 850d1a9d -> 850d1a9d | same | none | ok |
| b | sono | control: the text as it is (not changed) | no | PUT | 0 | 11ba1f70 -> 397e5cb4 | changed | made | ok |

NG: 0 of 12

- 字を違えた 10 件（a 5・b 5）はすべて STOP・exit 1・sha256 と mtime が前と同じ・控えは作られず、家のファイルの並びも変わらなかった。
- 違えない 2 件（対照）は PUT・exit 0・中身が変わり控えが出来た（a の後の sha 12fd1153 は SPEC の ato と同じ）。測りが書き込みを見分けられることの確かめ。
- 本物の ~/.claude/kakari.js は前後とも sha ada030a7…（当てていない）。
