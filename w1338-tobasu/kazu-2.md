# w1338-tobasu 分け 2：取れる紙が一枚も無い時の帰り方（枠 1338）

直した ato.ps1（分け 14・mae.ps1 に a.diff と b.diff を当てた形）と、直す前の mae.ps1 を、同じ写しの列で一人ずつ（-Slot 1）回して比べた。回したのは 2027-01-03 01:36〜01:39。台本は `w1338-tobasu/tameshi.ps1`（足した口：`-Kaite mae|ato` と `-Retsu mae-to-toreru|jun-dake|kara`。前からの動きは既定のままで変えていない）。

## 列
- jun-dake：枠 1901 を分けた紙のうち、wake-2〜wake-7 の6枚だけを置いた。6枚とも「分け 1 が済んでから」（ato）で、wake-1 は一代目が走らせている（hashiru）。取れる紙は 0 枚。
- kara：紙が 0 枚で、列の items も空。

## 数
| 回し手 | 列 | 取りに行った回数 | 断りの字（toru-na） | 帰った訳（slot.out） | 帰った訳の log の行 | mae.ps1 の中の分 | 台本全体の秒 | 打ち切り |
|---|---|---|---|---|---|---|---|---|
| ato | jun-dake | 0 | —（toru-na は呼ばれていない） | none | 無い（log 0 行） | 0.18 | 13.30 | なし |
| ato | kara | 0 | — | none | 無い（log 0 行） | 0.01 | 4.07 | なし |
| mae | jun-dake | 6 | maeMada 6回（6回とも w1901-kami-wake-1.md） | none | `no paper could be claimed in 6 tries`（log 19 行・前に `kakari toru-na said dame` と `given back` が6回ずつ） | 0.35 | 22.72 | なし |
| mae | kara | 0 | — | none | 無い（log 0 行） | 0.04 | 4.24 | なし |

- ato の jun-dake：a.diff（Get-NoToru の mmN）が、順待ちの6枚を取れない紙として先に外す。そのため、紙を選ぶ所で選べる紙が無くなり、取りに行かずに `exit 0` で帰った（この道は log を書かない）。紙に印は付かず、返し（given back）も 0 回、取り直しの回数も使っていない。
- mae の jun-dake：6枚を名の順に一枚ずつ取りに行った。毎回 toru-na に maeMada で断られ、それを「said dame」として紙を返し、6回を使い切ってから帰った。
- kara では、mae も ato も同じ形で、すぐ帰った。

## 回した回数（六回まで）
5回。mae の jun-dake の一回目（写し `mae-jun`）は、手元が重く node 一本に5秒ほどかかって、27秒で打ち切られた（取りに行ったのは1回まで・2回目の答えも maeMada）。そこで、同じ形を `mae-jun-2` で回し直し、上の表はその数。

## 本物に触っていない事
- `~/.claude/kakari.js` の sha1 は、5回とも前後で 59c969114253。
- 本物の nidaime の木（3543 件・切れていない）に、w1901- と w1902-a の名は 0 件（回した後に gh api で読んだ）。
- log の gh・put・push の行は 0。kekka は写しの中にも書かれていない。

## 写し
`C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad/w1338-2/` の下の ato-jun・ato-kara・mae-jun・mae-kara・mae-jun-2。それぞれ `kekka.jsonl` が在る（mae-jun は打ち切られた回）。

## 見ていない事
- 見たのは働き手（-Slot 1）だけ。取りまとめ（Slot 0・pool）が、取れる紙の無い時に働き手を起こし直し続けるかは回していない。ato では、pool の数える所も同じ Get-NoToru を通るので、順待ちの紙は待ちの数に入らないはず。ただしこれは作りを読んだ見込みで、数えてはいない。
