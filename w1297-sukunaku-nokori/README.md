# w1297-sukunaku-nokori：枠 1295 の試しの残りを終わりまで回し、kakari.js 606行の直しをもう一台にも入れる（紙 w1297-sukunaku-nokori・枠 1297）

本人の言葉（1-2 05:03〜05:04・声）：「そういう、なんか勝手な判断でさ、うん、少なく進めるっていうのが、治ってないからさ、それ、2と同様に洗い出して直しちゃって、」「ニンニクで、」／（1-1 12:54）「両方は両方だろうが。」
決め：「余計なもん足すなよ」

## 変えた事（`kakari.js` の toruBubun だけ・枠 1295 で二代目に入れた物を、もう一台に入れる形にした）
- 前：`if (hata !== String(waku))` … 旗（saisaki）が無い時も `null !== '9001'` が真になり、どの枠の部（bubun）も渡さなかった。
- 後：`if (hata && hata !== String(waku))` … 旗の間は今まで通り旗の枠の部だけ。旗の無い時は、どの枠の部も渡す。上の注を二行にした（本人「他の枠が空いてても入れちゃダメ」は旗の間の言葉・「旗の無い時も渡さない」は本人の言葉に元が無い）。
- 変えていない物：旗の間の断り・toru・toru-na・tochuu・sumi・kaesu・tebanasu.js・回し手・パネル。
- 目印は一つ（三行をまとめて・一度だけ見つかる事）。`mae/kakari.js`（＝二代目の `kakari.js.bak-w1295`・SHA256 `6396eefb…`）→ `ima/kakari.js`（＝今の二代目の `kakari.js`・`7e3c3bc9…`）。

## もう一台に入れる（この一行）
```
git -C $HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C $HOME\Desktop\mahjong\koushu-handan show origin/main:w1297-sukunaku-nokori/ireru1297.js | Out-File -Encoding ascii $env:TEMP\ireru1297.js; node $env:TEMP\ireru1297.js
```
- 見るだけなら末尾に ` --dry`。出る字：`PUT:`＝入った／`ALREADY:`＝もう入っている／`STOP:`＝何も変えていない（目印が一度でない・toruBubun が無い）。
- 控え：`~/.claude/kakari.js.w1297-mae`（在れば上書きしない）。書いた後に node --check が落ちたら前の字へ戻す。
- 戻し方：`~/.claude/kakari.js.w1297-mae` を `kakari.js` に写し戻す。
- ireru1297.js は ASCII だけ（字は `\u` で書いた・改行が CRLF の kakari.js にも当たる）。

## 入れる台本の確かめ（この台・二代目）
- 今の `~/.claude/kakari.js` に `--dry`：`ALREADY`（何も変えていない）。
- `mae/kakari.js` の写しに当てる：`--dry` で `DRY`・本当に当てて `PUT`・後の字は `ima/kakari.js` と一字も違わない（SHA256 `7e3c3bc9…`）・控え `.w1297-mae` は前の字と同じ・二度目は `ALREADY`。
- 改行を CRLF にした写しに `--out-dir`：CR を外すと `ima/kakari.js` と同じ。
- toruBubun の無いファイル：`STOP`（rc 1・何も書かない）。
- 一代目の字の見込み（`w1294-surechigai/ichidai-ato/kakari.js`）に `--dry`：目印が一度だけ見つかり `DRY`（書いていない）。

## 試し（写しの列・本物の列と gh と ntfy と本物の再起動には触らない）
`tameshi1297.js` は `w1294-surechigai/tameshi1294.js` の写しに `--step 30|60|120`（A の刻を一つだけ）と `--kai 1|2`（B の一回だけ）を足しただけ（前面の30秒に収めるため）。当てたのは今の二代目の `kakari.js` の写し（`ima/`）と `tebanasu.js` の写し。
- A（S1〜S7・手放しの後の途中返り・割った紙・三回目 temachi）：30分 ALL OK（23）・1時間 ALL OK（23）・2時間 ALL OK（23）＝69/69・MUDA 0。`kekka-A-30.txt`・`kekka-A-60.txt`・`kekka-A-120.txt`。
- B（12 人同時・一代目 6・二代目 6・20 枠）：一回目 ALL OK（6）・20/20 済み・手放しの後に返った紙 3・消えた残りの紙 0・二重取り 0（手放しの後の取り直し 1）／二回目 ALL OK（6）・20/20 済み・返った紙 2・消えた残り 0・二重取り 0。`kekka-B-1.txt`・`kekka-B-2.txt`。

## 無駄（取れるのに取られなかった部の数・同じ数え方：`muda1297.js`）
写しの列に部を二つずつ持つ枠を三つ（9001〜9003）置き、二台が列の順に toru-bubun→bubun-sumi を、誰も部を取れなくなるまで回す。刻は 30分・1時間・2時間。旗の無い時に残った空きの部＝無駄。
- 前（`mae/kakari.js`）：旗なし 30分 6・1時間 6・2時間 6（渡った部 0/6）＝18。
- 後（`ima/kakari.js`）：旗なし 0・0・0（渡った部 6/6）＝0。
- 旗を 9002 に立てた時は前も後も同じ：9002 の部 2/2 済み・ほかの枠の部 4 は断る（本人の言葉どおり・無駄に数えない）。
- 全部済んだ後に toru-bubun をもう一回ずつ：前も後も渡った部 0（列が空になった後に手伝いを起こさない）。
- 結果：`kekka-muda-mae.txt`・`kekka-muda-ima.txt`。
