# w1325-kimari-ichimai（枠 1325・分け一：決まりを一枚の紙に集める）

鍵の側（`kagi/`）はこの置き場の別の紙が受け持つ。ここでは鍵・見張りに触らない。

## 置いた物
- `kimari-nidaime.json` … 二代目の `~/.claude/kimari.json` と同じ字（43 の決まり。値・単位・使う台本・元・意味・食い違い）
- `kimari-ichidai.json` … 一代目に当てる形（`kakari.MEM_MIN_MB` だけ一代目の今の値 0。ほかは当てる前に一代目の台本の今の値と突き合わせる）
- `ato/kimari-yomu.js` … node の台本が紙を読む口（紙が無い・読めない・値の形が違う → 台本の中の今の値）
- `mae/`・`ato/` … 直す前と後の台本（kakari.js・nidaime-shigoto.ps1・hataraki-dai.ps1・turn-mark.js・idle-wake.js）
- `ateru/<台本>.diff` … 当てる差分（`mae/` → `ato/`）
- `tameshi1325.js` … 写しの列の試し（A 早回し・P PowerShell の値・B 12 人同時二回・S 一回の取りの秒）
- `kekka-AP.txt`・`kekka-B.txt`・`kekka-S.txt` … 試しの出力

## 読み方
- node：`kimari('kakari.WAKE_FUN', 30)` … 紙の `kimari["kakari.WAKE_FUN"].atai`、読めなければ 30
- PowerShell：`Get-Kimari <Root> 'shigoto.MEM_GATE_MB' 600 [min] [max]`（hataraki-dai.ps1 の中。nidaime-shigoto.ps1 は hataraki-dai.ps1 が無い時は今の値を返す口を自分で持つ）
- 先に勝つ物は前のまま：命令の引数（試しの走り）・`KAKARI_*` 等の作り値・`nidaime-mem.txt`・`hataraki-dai.json`。紙はその下、台本の字の上
- 紙の道は `KIMARI_JSON`（写しの試しだけ）で差し替える

## 元（本人の言葉か、元の言葉が見つからない物か）
本人の言葉が元の物：`kakari.WAKE_FUN`（枠 1302）・`kakari.MEM_MIN_MB`（二代目 1.5GB・一代目 0＝枠 1255）・`turnmark.FLOOR_MB`／`CAP_FRAME`／`CAP_RUN`（枠 995）。
ほかの 38 は台本の字と注に枠の番号しか無く、元の言葉が見つからない（紙に「元の言葉が見つからない」と書いた）。

## 変えずに並べた物（食い違い）
1. 空きメモリの床：一代目 kakari.js 0（枠 1255）／二代目 kakari.js 1536MB／二代目 nidaime-shigoto.ps1・hataraki-dai.ps1 の yukaMB 1500MB／turn-mark.js 0／作法48「空きメモリの床も無し」
2. 働き手の数：hataraki-dai.ps1 は 12、nidaime-shigoto.ps1 の hataraki-dai.ps1 が無い時の値は 8、作法48 は上限なし
3. kakari.js の注「job-sync.js の MEM_MIN と同じ値」：job-sync.js に MEM_MIN はもう無い
4. 紙に載せた値は全部、今の値のまま。新しい条件は足していない

## 直す前と後（同じ数え方）
- 決まりの値が決まる所：前 46 所（5 台本に散る：kakari.js 11・nidaime-shigoto.ps1 24・hataraki-dai.ps1 2・turn-mark.js 3・idle-wake.js 6。二代目の shigoto の既定の行の n・yukaMB と kakari.js の表示の 1536 を含む）→ 後 1 所（kimari.json）。台本の字は紙が読めない時の値として同じ数だけ残る
- 一回の取り（新しい node が kakari.js を読み toru-na 一回）：前 中央 0.137 秒／後 中央 0.139 秒（各 20 回・交互）
- 12 人同時の一枚の済み：前 95〜128 ミリ秒／後 115〜127 ミリ秒（kekka-B.txt）

## 試しの出た数
- A（早回し +0・30 分・1 時間・2 時間・空き 1000／1600／4000MB・一歩ごとに新しい process＝起こし直し）：ato+紙・ato+壊れた紙・ato+紙無し の三つとも mae との違い 0、35 歩全部終わる（止まったまま 0）。紙の値を変えた時（WAKE_FUN 10・床 0）は違いが出る（紙を本当に読んでいる）
- P：紙・壊れた紙・紙無し の三つとも、PowerShell が使う 24 の値が直す前の字と同じ
- B（12 人：一代目 6・二代目 6・24 枠・取る・戻す・途中・済み・二回）：ato・mae とも二重取り 0・済まない枠 0・断り 0、終わりの形の違い 0
- B は二代目の手元で回した（一回 4 秒ほど・刻の遅れの落ちは出なかった）。一代目で回す時は雲で回す

## 一代目に当てる
1. `ato/kimari-yomu.js` を `~/.claude/` へ、`kimari-ichidai.json` を一代目の今の値と突き合わせてから `~/.claude/kimari.json` へ
2. `ateru/*.diff` を当てる（一代目の台本が `mae/` と違えば、同じ所を同じ形で：字の値を `kimari('<鍵>', <今の値>)` で包むだけ）
3. 前の字は `<台本>.w1325-mae` に控える
4. `node tameshi1325.js --mae <控え> --ato <直した> --kimari <一代目の紙>` を回す
