# w2006-saikaku：済んだ紙の「確かめ」を、一番新しい main でもう一回流す（紙 2006・版は上げない）

| ファイル | 役 |
|---|---|
| `saikaku.js` | 流し直しの本体。読むだけ（git の読むだけの命令と `node --check` だけ）。直し・取り消し・押し・知らせの送りはしない |
| `kime.json` | 読み替える名（`HEAD`・`origin/main` など）と、崩れと数えない「当たり前に替わる字」の決め |
| `kensan.js` | `~/.claude/kensan.js`（紙 1890・1982）の写し。中身は同じ。雲には `~/.claude` が無いので置く。手元では `~/.claude` の物を先に使う |
| `kami-1231.json` | 12-31 の済んだ紙 82 枚（koushu-state の nidaime 枝の `kekka/`）から抜いた 名・済んだ刻・確かめ・出るはず |
| `tameshi.js` | 作り値の試し（一時の置き場に小さな git を作る・17 枚） |
| `onaji.js` | 12 人同時（作り値 12 本と今日の紙 12 本を一度に起こす） |
| `../scratchpad/jobs/w2006-onaji.js` | 雲（job.yml）で、上の試しと 12 人同時の二回を回す台本 |

## 1. 今、返りの「確かめ／出るはず」を見ている所（読んだ物）

- `~/.claude/nidaime-shigoto.ps1`
  - 453〜481 行目の `Test-Kensan`：返り一つにつき一度だけ、返りの字を `nidaime-kensan-<slot>.txt` に書き、`node kensan.js <それ> --dir $HandanDir --json --kiroku <Root>\iki --na <紙の名>` を起こす（45 秒で切る）。**記録だけ**：結果で返り・MARK・枠は変えず、もう一度は流さない。
  - 呼ばれる所は二つ：2052 行目（out.txt から返りを取った時）と 2303 行目（いつもの終わり）。どちらも「錠 A（Test-JouA）」が字を足す前。
  - 1163〜1170 行目の `Push-Kensan`：`iki/kensan-hi.json`（日ごとの数）が前に置いた時より新しければ、nidaime 枝へ置く。1195 行目から呼ぶ。
  - 2127〜2144 行目：働き手への決まり（確かめ／出るはずの二行を書け・下請けにも書かせよ）を組む所。
- `~/.claude/kensan.js`
  - 返りの中の最後の「確かめ：」「出るはず：」の行を拾い、命令をシェルを通さず引数に割る。許すのは git の読むだけの物（show・log・ls-tree・grep・rev-parse・cat-file・ls-files・diff・status・blame・rev-list・describe・shortlog）と `node --check <ファイル>` だけ。
  - 走らせる所は**その時の写し（$HandanDir）**。照らし方は 通る／落ちる＝終わりの番号、数だけ＝出た数、ほか＝字がそのまま在るか。
  - `--kiroku` で `iki/kensan.jsonl` に一行（日・刻・名・結果・ミリ秒）を足し、`kensan-hi.json` を数え直す。
- だから今は：**返りが来たその一度だけ**、**その紙の写しの中で**見ている。後で誰かの仕事が main に入って前の紙の行を消しても、誰も見直さない。手元の `iki/kensan.jsonl` は 14 行（12-31 だけ）で、合う 12・合わない 2（w1246-kami-handoff-1・-2。出るはずが「439」「500」の数だけで、git grep -c の出た字は「<道>:439」の一行なので、数え方の違いで初めから合わない）。

## 2・3. saikaku.js の見方

1. 形が無い（二行が無い）・走らせない（kensan.js の一覧に無い）・読み替えられない（作業の木しか見ない `git status` など）は流さず、数だけ数える。
2. 命令の中の commit を、見る main の commit に読み替える。
   - `HEAD`・`origin/main`・`main` など（kime.json の `yomikae.ugoku`）と、写しで commit に解ける 7〜40 字の番号（固定で崩れようのない確かめ）は、`git grep <字> <番号> -- <道>`・`git show <番号>:<道>`・`git ls-tree <番号> <道>` のように**中身を見る**時は、見る main の commit に読み替える。
   - commit の番号を書かずに作業の木を見る `git grep`・`git ls-files` は、見る main の commit を足す（`ls-files` は `ls-tree -r --name-only` に）。`node --check <ファイル>` は、その commit のファイルを一時の置き場に出して見る。
   - **commit そのもの**を見る `git show <番号>`・`git log <番号>` は読み替えず、その commit がまだ main の先祖に在るかを見る。
   - 出た字の頭の「<読み替えた commit>:」は元の書き方に戻してから照らす（`git grep -c` の頭の字で崩れと数えない）。照らし方は kensan.js と同じ。
3. 「前」＝済んだ刻（返りの頭の刻・日本の刻）より前の main の頭（命令の固定の番号の方が後なら、そちら）。「今」＝一番新しい main。両方で流す。
   - 前で合わず今合う：合う（済んだ刻の main には無く、後から入った）。前も今も合わない：前から合わない（崩れには数えない）。
   - 前は合って今は合わない：kime.json の `atarimae` に当たれば**当たり前に替わった**（main の頭で替わる命令〔`git log`・`git rev-parse HEAD` など〕・版の置き場〔ver.txt・panel-ver.txt・latest-name.txt〕・版の字〔data-ver・verTag・PANEL_VER〕・出るはずが `v1234` の形・数が増えた〔消えた行は無い〕）。当たらなければ**崩れ**。
   - 崩れは、前から今までの main の一筋（first-parent）を二つに割って辿り、最初に合わなくなった commit を出し、一行で知らせる：
     `崩れ：<紙>（<済んだ刻> 済み）の確かめ「<命令>」が <commit>「<題>」から合わない（<訳>）`
   - 知らせは画面と `--shirase <ファイル>` だけ。外へは送らない。直し・取り消しはしない。
4. まとめて一回：`--jotai <ファイル>` は前に見た main の commit を覚え、進んでいなければ流さない。同じ時に何枚済んでも、錠（`<jotai>.lock`）を取れた一人だけが流す。`--kioku <ファイル>` は前の結果（前の main での結果・解けた番号）を覚えて、流し直しを減らす（写しに書いてから名を替える）。

## 4. 結果

（雲の結果を読んでから書く。下の 4-1〜4-4）
