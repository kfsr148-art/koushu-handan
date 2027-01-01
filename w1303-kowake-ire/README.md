# w1303-kowake-ire：大きい仕事を小さい紙に分けて列に戻す直し（w1300）を、もう一台（二代目）にも入れた（紙 w1303-kowake-ire・枠 1303）

本人の言葉（1-2 07:46・声）：「ニンニクで。」／（1-1 12:54）「両方は両方だろうが。」　決め：「余計なもん足すなよ」「測らないとダメだ」

## 入れた（二代目・`~/.claude/nidaime-jibun-saiki.ps1` が在る台・machine-role second）
台本：main の `w1300-kowake/ireru1300.js`（703ee3d3c・origin/main と同じ字）を README の通りに当てた。`kekka-ireru.txt`
- `PUT: kakari.js (19 hunks, copy kakari.js.w1300-mae)`：二代目の前の字は w1300 の `mae/` と違った（枠 1182 の済みの枠へ紙を足す・枠 1226 の y 紙・枠 1255 の MEM_MIN が二代目に無い）が、19 の継ぎは全部一度ずつ当たった。後 sha256（CR を外して）`3ccd5389…`・node --check 通る。
- `PUT: tebanasu.js (1 hunks, copy tebanasu.js.w1300-mae)`：前は w1300 の `mae/` と同じ字。後 `7aec57d9…`＝w1300 の `ato/tebanasu.js` と同じ。node --check 通る。
- `STOP: idle-wake.js`（何も変えていない）：二代目の idle-wake.js には枠 1278 の列の見方（`retsuToreru`）がそもそも無い。w1300 の継ぎはその中の一行（分けた枠は誰も走らせていない紙が在る時だけ「取れる」に数える）なので、当てる所が無い。列の見方ごと足すのは紙の外（「余計なもん足すなよ」）なので足していない。二代目の取る・分ける・済み（kakari.js）と再起動の手放し（tebanasu.js）は入っている。
- 二度目の `--dry`：kakari.js・tebanasu.js とも `ALREADY`。
- 前の字の控え：`~/.claude/kakari.js.w1300-mae`（`62f0ecfd…`）・`~/.claude/tebanasu.js.w1300-mae`（`6965db43…`）。同じ字をここの `nidaime-mae/` にも置いた（idle-wake.js も）。後の字は `nidaime-ato/`。戻し方：控えを元の名へ写し戻す。
- 触っていない物：settings・hook・許し・門・署名・stable タグ・jibun-saiki.ps1・回し手・一代目のファイル。消したファイルは無い。

## 写しの列で回した（w1300 の `tameshi1300.js`・`worker1300.js` を、二代目に入れた `~/.claude/kakari.js`・`tebanasu.js` に当てた・本物の列と gh と ntfy と再起動には触らない）
### 後（刻を進めて）
- A 30分 ALL OK（29/29）・1時間 ALL OK（29/29）・2時間 ALL OK（29/29）。分けた紙は残らず取られ、枠は一つの仕事として済み、分け直し0。`kekka-A-30.txt`・`kekka-A-60.txt`・`kekka-A-120.txt`
### 同（12人同時・一代目 6・二代目 6・片方の台の6人を紙の途中で落として tebanasu.js で手放し、起こし直す）
| 走り | 結果 | 二重取りの数え | 同じファイルの同時 |
|---|---|---|---|
| 一回目（二代目を落とす）・1本目 `kekka-B-1-ikkaime.txt` | NG 6/7 | 1（下の訳） | 0 |
| 一回目・2本目 `kekka-B-1.txt` | ALL OK 7/7 | 0 | 0 |
| 一回目・3本目 `kekka-B-1-r3.txt`（二回目と同時に走らせてしまった） | NG 4/7 | 1（下の訳） | 0 |
| 一回目・4本目 `kekka-B-1-r4.txt`（二回目と同時に走らせてしまった） | ALL OK 7/7 | 0 | 0 |
| 二回目（一代目を落とす）・1本目 `kekka-B-2-ikkaime.txt` | NG 6/7 | 1（下の訳） | 0 |
| 二回目・2本目 `kekka-B-2.txt` | NG 4/7 | 1（下の訳） | 0 |
| 二回目・3本目 `kekka-B-2-r3.txt`（同時） | ALL OK 7/7 | 0 | 0 |
| 二回目・4本目 `kekka-B-2-r4.txt`（同時） | NG 5/7 | 0 | 0 |
| 比べ：一代目の後の字（w1300 `ato/`）を二代目で 一回目 `hikaku-ato-B-1-r1.txt` | NG 5/7 | 0 | 0 |

- 「二重取り」1 の4件は全部同じ形（`futae1303.js <tmp>` で並べた：`kekka-*-futae.txt`）：落とした台の人が持っていた紙（または枠）を tebanasu.js が外し（答えの `hanashita` にその枠が在る）、その後にもう一台の人が取った。試しの数え方が「手放しの刻」を tebanasu.js の子の終わりを待った後に取るので、その間（10〜22ms）に取られた分を二重と数えている。kakari.js の toru は誰かが走らせている紙を渡さない（`wakeAki`・kakari.js 418行）ので、本当の二重取りではない。同じファイルを二人が同時に触った数は全部の走りで0。
- 「済み 7/8」「分けたのが3枠」の NG は、働き手が試しの置き場（`dirStore`）の narabi.json を書きかけの所で読んで `SyntaxError: Unexpected end of JSON input` で落ちた物（worker1300.js 23行・kakari.js kawaru 171行・出た字は写しで stderr を拾って見た）。`dirStore` は試しの置き場だけの物（本物の列は ghStore）で、一代目の字と二代目の字で一字も違わない（w1300 で変えていない）。一代目の後の字をそのまま二代目で回しても同じく落ちた（上の比べ）。二代目の台の重さ（同時に走らせた回に多い）で当たる。直すのは紙の外なので直していない。

### 無駄（w1300 と同じ数え方 `--part M`・刻の一つ＝1分・一つの段＝10分・大きい枠3つ〔4段〕と小さい枠2つ・人は一台4人×二台＝8人）
- 前（二代目の前の字 `kakari.js.w1300-mae`・取った人が4段を順に）：終わるまで 40分・同時に動いた人 多くて5・平均3.50。`kekka-muda-mae.txt`
- 後（二代目に入れた字・最初の一手で4枚に分ける）：終わるまで 21分・同時に動いた人 多くて8・平均6.81。`kekka-muda-ato.txt`
- 一代目の数（w1300 の返り：前 40分・平均3.50→後 21分・平均6.81）と同じ。
