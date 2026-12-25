## そろえる時の手の案（読んだだけ・まだ入れていない）

### 今の整え方（tools/voice-m4a.js）
- 19行：`TARGET_RMS = 1700`。声の所（|振れ| > 500）の二乗平均を 1700 にそろえる。1700 は 32768 に対して約 -25.7 dBFS で、聞こえの大きさに直すと **おおよそ -24〜-26 LUFS** の見当。配信の声の並（-16 LUFS 前後）より 8〜10 dB 小さい。上の表の中央値がこの見当どおりなら、「小さい」はここが元。
- 27〜39行：`fix()`。33行で倍率 `g` を 0.5〜2.5 に縛り、35行で ±32000 に切る（割れの手当てはこの切りだけ）。
- 23〜26行：`toM4a()`。24行の ffmpeg が wav（標準入力）→ AAC（24kHz・mono・`BITRATE`）。音の大きさに触る濾しは入っていない。
- 116行：作る声（dial・parts）は `fix(ADPCM.decode(...))` を通す。117行：convert は `fix()` を通さず、そのまま `toM4a()` へ。

### -16 LUFS・-1 dBTP にするなら（loudnorm の二度通し）
- 足す所は **24行（`toM4a()` の中）一つ**。`fix()`（33行の RMS そろえ）はそのまま残し、前後の無音詰めと端のなめらかさは今のまま使う。
  1. 一度目（測り）：24行の前に
     `ffmpeg -hide_banner -nostats -f wav -i pipe:0 -af loudnorm=I=-16:TP=-1:LRA=11:print_format=json -f null -`
     を `execFileSync(..., { input: wavFromPcm(pcm) })` で回し、標準エラーの末尾の JSON から `input_i`・`input_tp`・`input_lra`・`input_thresh`・`target_offset` を取る。
  2. 二度目（かけて書く）：24行の引数の `'-i', 'pipe:0'` の後に
     `'-af', 'loudnorm=I=-16:TP=-1:LRA=11:measured_I=<input_i>:measured_TP=<input_tp>:measured_LRA=<input_lra>:measured_thresh=<input_thresh>:offset=<target_offset>:linear=true'`
     を足す。loudnorm は中で 192kHz に上げるが、24行にもう `-ar 24000` があるのでそのままでよい。
- 気を付ける所
  - 3 秒に満たない声は loudnorm が linear で効かず動的（dynamic）に落ちる。部品の声（短い）は大半がこれ。短い声もそろえたいなら、二度目を loudnorm でなく `volume=<-16 - input_i>dB,alimiter=limit=0.89:level=false`（0.89 ≒ -1 dBFS。真の山は少し上に出るので -1.5 dB 目安）に替える手が安い。
  - 0.4 秒より短い声は `input_i` が -70 に張り付く。その時は倍率を掛けない（今の `fix()` の結果のまま）。
  - 33行の縛り（2.5 倍まで）と 35行の切りは loudnorm の前なので、残しても害は無い。
  - 一本あたり ffmpeg が一回増える（短い声なので一本 0.1〜0.3 秒の見当）。雲（voice-m4a.yml）の区切り `MAX_SEC` に収まるか、作り直す本数で先に見る。
- もう作ってある声（voice/ の下の m4a）に掛けるだけなら、作り直さずに「m4a → 測り → loudnorm（または volume＋alimiter）→ m4a」の付け替えの台本を別に立てる手もある（AAC の二度焼きで少し劣る）。どちらも声の差し替えなので、公開の荷の大きさ（作法42）と台帳 voice-used.txt の作り直しを同じ回に。
