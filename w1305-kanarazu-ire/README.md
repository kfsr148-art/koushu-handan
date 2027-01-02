# w1305-kanarazu-ire：取ったら必ず分け、30分持ったら残りを分けて列に戻す直し（枠 1302）を、もう一台（一代目）にも入れる（紙 w1305-kanarazu-ire・枠 1305）

本人の言葉：「ニンニクで、」「両方は両方だろうが。」 決め：「余計なもん足すなよ」「測らないとダメだ」。

## 入れた所
- この台は一代目（`~/.claude/job-stack.json` 在り・`nidaime-shigoto.ps1` と `hataraki-dai.json` は無い。この台の回し手は `idle-wake.js` と窓）。
- `w1302-kanarazu/ireru1302.js --dry` はこの台で `STOP: nidaime-shigoto.ps1 not found` ／ `STOP: nothing written (both files or none)`（w1302 の `kekka-ireru.txt` の 4 と同じ・作りの通りの止まり）。
- そこで `ireru1305.js` を作った：同じ `ireru1302.js` を読み、同じ kakari.js の 14 継ぎだけを当てる（控え `kakari.js.w1302-mae`・node --check・CRLF を保つ・ALREADY／PUT／DRY／STOP／FAIL は同じ）。足した字は無い（読み込む回しの一行を `SPEC.filter(s => s.file === 'kakari.js')` にしただけ）。
- 写しの `~/.claude`（scratchpad）で DRY→PUT→控えは前の字→二度目 ALREADY（`kekka-ireru-utsushi.txt`）。後の字と `w1302-kanarazu/ato/kakari.js` の違いは 14 行で、前の字と `w1302-kanarazu/mae/kakari.js` の違い 14 行と一字も同じ（この台にだけ在る枠 1182・1226 の字）。
- 本物の `~/.claude/kakari.js`：DRY→PUT（控え `kakari.js.w1302-mae` は前の字と同じ）→node --check 通る→二度目 ALREADY（`kekka-ireru.txt`）。
- `nidaime-shigoto.ps1` はこの台に無いので書いていない。一代目の働き手への決まりの字（`idle-wake.js` の起こしの一行）は触ってよい書き物の外なので変えていない：この台の働き手が知るのは `toru`・`toru-na` の答えに出る `WAKERU_KOTOBA`（「仕事を取ったら必ず…・30分ごとに mite…」）だけ。
- 戻し方：`~/.claude/kakari.js.w1302-mae` を `~/.claude/kakari.js` へ写し戻す。

## 試し（写しの列だけ：`w1302-kanarazu/tameshi1302.js` を入れた kakari.js に当てた）
- A：30分 ALL OK（24/24）・1時間 ALL OK（24/24）・2時間 ALL OK（24/24）（`kekka-A-30.txt`・`kekka-A-60.txt`・`kekka-A-120.txt`）。
- S（同じ10の仕事・8人）：前（`kakari.js.w1302-mae`）ALL OK（4/4）・後 ALL OK（7/7）（`kekka-S-mae.txt`・`kekka-S-ato.txt`）。
- B（12人同時）：この台では二回とも NG（一回目 3/7・二回目 2/7：`kekka-B-1.txt`・`kekka-B-2.txt`）。
  見比べ：二代目の後の字（`w1302-kanarazu/ato/kakari.js`・二代目で ALL OK 7/7 だった物）をこの台で同じ B に当てても NG 3/7（`kekka-B-1-nidaime-ato.txt`）。
  二重取りは全部、持っている台の生きている印が仮の刻（60ms で1分）に遅れ、もう一台が `hazushita` で取り直した所（一回目の記録で `hazushita` 11）。入れた字の違いでなく、この台が重い時の試しの刻の速さの事。
  仮の刻を 120ms で1分にした写し（`make1305b.js` が作る `tameshi1305b.js`・`worker1305b.js`、変えたのは刻と待つ長さの二つだけ）でも NG 4/7（`kekka-B-1-mspm120.txt`・二重取り 2、どちらも `hazushita` の後）。B は二代目か雲で回す。

## 無駄（同じ数え方：w1302 の `tameshi1302.js` の S と `kazoe1302.js`）
- 写し S：前 30分を超えて持った 10 回（33 回のうち）・分けられない訳 0（数える口が無い）→ 後 2 回（53 回のうち・二つとも分けられない 50分・150分の仕事）・訳 7（取った時 2・30分の見直し 5）。二代目の w1302 の数と同じ。
- 本物の列（読むだけ・入れる前・記録の最後の 200 件＝1-1 13:20〜1-2 09:02）：30分を超えて持った 10 回（59 回のうち・一番長いのは枠 1281 の 217 分）＋今も持っている1件（枠 1178 の続きの紙・692 分）・訳 1・分けた枠 0（`kekka-kazoe-ima.txt`）。
  後の本物の数は、列が回ってから同じ `node w1302-kanarazu/kazoe1302.js` で数える。
