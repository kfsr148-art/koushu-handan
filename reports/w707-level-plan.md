# 枠 707：声の大きさを -16 LUFS・-1 dBTP にそろえる（手の段・まだ雲で回していない）

測り（雲・4,251 本＝8 本に一本）：LUFS 中央値 -27.6（10%点 -28.2・90%点 -26.9）、-18 より小さい物 4,251 本（全部）、dBTP 中央値 -8.6・最大 -3.3、-1 dBTP 超 0。
決め：全部の声を -16 LUFS・-1 dBTP に。声の中身と文は変えない。音割れさせない。作り直しは 706 の「声は一度」にまとめる。

## 変えた所

### tools/voice-m4a.js
- 8〜9 行：説明に kind=level と「作る声は toM4a で整える」を足した。
- 22 行：`OUT` の mkdir を `require.main === module` の時だけに（試しが読み込むだけで reports/ に空の箱を作らないため）。
- 25〜77 行：整えの手（新しく足した）
  - 32 行：定数。狙い -16 LUFS、loudnorm の TP は -1.5（AAC で山が少し上がる分の余り 0.5 dB）、合格の山 -1 dBTP、境 3 秒、測りの繰り返し 6 秒、alimiter の天井 0.841（-1.5 dBFS）、「もう揃っている」は ±1 LU。
  - 33〜39 行 `ffAsync`：ffmpeg を一本（一本の上限 60 秒・SIGKILL）。
  - 40 行 `loopPcm`：6 秒に満たない PCM を繰り返して 6 秒以上に。
  - 41〜43 行：`measureArgs`（loudnorm の一度目・print_format=json）／`parseLoudnorm`／`measurePcm`（3 秒未満は繰り返した PCM で測る）。
  - 44〜51 行 `levelFilter(dur, m)`：長さで道を分ける所。測れない（-60 より小・-inf・nan）→ 掛けない／-16±1 LUFS かつ山 -1 dBTP 以下 → 掛けない／3 秒以上 → loudnorm の二度目（measured_* と offset・linear=true）／3 秒未満 → `volume=<-16 との差>dB,alimiter=limit=0.841:attack=1:release=50:level=false`。
  - 52 行 `encodeArgs`：焼きの引数は前と同じ（aac_low・`BITRATE`・24000・mono・faststart）に `-af` を挟むだけ。
  - 53〜57 行 `toM4a`：測ってから整えて焼く（async に）。
  - 58〜68 行 `decodeArgs`・`levelOne`：今ある m4a を s16le・24kHz・mono で読み、測り、整える時だけ `$OUT_DIR/<根からの道>` に焼く。
  - 69〜76 行 `levelList`：名簿は tools/w707-loud.js の listVoices と同じ範囲（voice-used.txt の名＋ voice/ の下の advy・advx 以外）。voice/ の下の物だけ（直下の m4a は今 0 本）。
  - 77 行：試しのために関数を exports。
- 128 行：本筋を `require.main === module` の時だけ走らせる。
- 140 行：`KIND === 'level'` の名簿。147 行：level は「もう在るか」で外さない。150 行：level は VOICEVOX を立てない。
- 164〜180 行：level の本筋。CPU の数だけ並べる（`LEVEL_JOBS`）。区切り `MAX_SEC`（既定 1380 秒）で切れたら、もう一度起こせば揃った物は「もう揃っている」で飛ぶ。終わりに「整えて書いた／書かない／失敗／内訳」を一行。
- 185 行：dial・parts・convert の焼きは `await toM4a(...)`（＝作る声は最初から -16）。

### .github/workflows/voice-m4a.yml
- 3〜4 行・13 行：kind に level を足した（説明）。
- 74 行：collect の上限 20 → 40 分（level は書き戻しが 3 万本の見当・測り直しも回す）。
- 89〜90 行：collect の取り出しに voice-advice-dial.json（測りの組分けに読む）。
- 91〜95 行：collect で level の時だけ ffmpeg を入れる。
- 127〜132 行：level の時は collected/voice/… を根からの道のまま、**もう在る声にだけ**上書き（新しい名は足さない）。他の kind は前のまま voiceRel の道へ。
- 143〜147 行：level の時、書き戻した後に `node tools/w707-loud.js --every 8 --out w707-loud-after`（区切り 900 秒・外の timeout 1000 秒）で reports/w707-loud-after.md・.tsv を書き、同じ押しに載せる（走り切れなくても声は押す）。
- 149 行：押す前の見張りに reports/w707-loud-after.md・.tsv を許す（ほかは前のまま voice/ の下の m4a と voice-kana.tsv だけ）。
- 161 行：公開の荷の台帳に無い新しい声の数え（NOTIN）で、collected の直下に m4a が無い時に glob の字を数えないように（level は名を足さないので 0 になり、押した後に check.yml を起こす）。
- 分担・押し戻し・配り（check.yml）を起こす道は dial／convert と同じ（10 分割・各分担の out を artifact → collect が集めて一度で押す）。

## 選んだ整え方と訳
- 3 秒以上：loudnorm の二度通し（linear）。一度目で測った値を二度目に渡すと、全体に一つの倍率を掛けるだけで声の抑揚を崩さない。山が収まらない時は loudnorm が自分で dynamic（山を抑える）に落ちるので割れない。
- 3 秒未満：loudnorm は 3 秒未満だと linear にならず dynamic に落ちて揺れるので、`volume`（-16 との差）＋ `alimiter` に代えた。
- 案より良くした所：**短い声の測り方**。案では 0.4 秒未満は倍率を掛けない（小さいまま残る）としていたが、PCM を繰り返して 6 秒以上にしてから測ると、0.4 秒未満でも声そのものの大きさが取れる（積分は 400ms の区切りなので、短いまま測ると揺れるか -70 に張り付く）。これで短い部品の声も -16 にそろう。
- 山の余り：今の声は山と大きさの差が約 19 dB（-8.6 と -27.6）。-16 にすると山は +3 dBTP の見当になるので、短い声は alimiter が山を 4.5 dB ほど抑え、長い声は loudnorm が dynamic で抑える。天井は -1.5（alimiter 0.841・loudnorm TP -1.5）にして、AAC に焼いた後も -1 dBTP を越えないようにした。越えたかは整えた後の測り（reports/w707-loud-after.md の「-1 dBTP 超」）で見る。
- 二度通しても崩れない：-16±1 LUFS で山が -1 dBTP 以下なら掛けない（level では書き戻しもしない）。
- AAC の二度焼き：level は今の AAC を読み直して焼くので少しだけ劣る。706 で作り直す声は toM4a が最初から整えるので二度焼きにならない。706 の一度で全部作り直すなら level は要らない（その時は回さない）。

## 試し（手元・ffmpeg は無いので偽の ffmpeg）
- `node tools/w707-level-test.js`：20 PASS／0 FAIL。5 秒・3.00 秒は loudnorm、2.99・1・0.2 秒は繰り返して 6 秒以上で測り volume＋alimiter、焼くのは元の長さ、-16.4・-2 は掛けない、-16.2・-0.5（山が高い）は掛ける、-inf は掛けない、焼きの引数は aac_low・24000・mono・24k のまま、levelOne は揃った物を書かず整えた物だけ OUT/voice/… に書く。
- `node --check`：tools/voice-m4a.js・tools/w707-level-test.js・tools/w707-loud.js 全部通る。
- ffmpeg を本当に回す確かめ（loudnorm の JSON の形・alimiter の引数が通るか）は雲の一回目で見る。

## 雲での起こし方
- `gh workflow run voice-m4a.yml -f kind=level`
- 切れた分担があれば同じ命令をもう一度（揃った物は飛ぶ）。
- 706 の声の一度（dial／parts）は、何もしなくても新しい声が -16 で出来る。

## 見込みの時間
- 測りは 4,251 本で 73 秒（4 並べ）＝一本 0.07 秒（一核）の見当。
- 整えは一本に ffmpeg 3 回（読み・測り・焼き）で、短い声は 6 秒に伸ばして測るので、一本 0.25〜0.3 秒（一核）＝測りの 4 倍ほど。
- 声は 34,004 本（voice-used の 33,450 本＋ voice/ の下の台帳で絞らない声）。10 分担・各 4 並べで、一分担 3,400 本 × 0.3 ÷ 4 ≒ 255 秒（4〜5 分）。取り出し（voice/ 約 672MB）に各 1〜2 分。
- collect：artifact の集め（約 670MB）と書き戻し 3〜5 分、測り直し 1〜2 分、押し 2〜4 分。
- 合わせて 15〜20 分の見当（区切り 1380 秒には十分収まる）。

## 公開の荷の大きさが変わらない訳
- 焼きの引数（AAC-LC・24kHz・mono・`BITRATE`）は前と同じで、長さも変えない（無音の詰めは今の声のまま・loudnorm と alimiter は長さを変えない）。AAC は一定の速さで焼くので、大きさが同じ長さ×同じ速さなら荷はほぼ同じ（今の voice/ は 34,004 本・671.9MB）。
- 名を足さない（もう在る声にだけ上書き）ので、voice-used.txt の作り直しも要らない。
- ただし git の歴史には声の一揃い（約 670MB）がもう一つ増える（公開の荷ではなく、リポジトリの重さ）。
- 頼み書きには「48kbps のまま」とあったが、今の焼きの速さは `BITRATE` の既定 24k（2026-11-25 枠 296 の本人の決め）なので、そのまま 24k で焼く。
