# 枠 1281 段3：98件の判・刻を進めた写し・12人同時2回（hataraki-1・opus・2027-01-01 22:1x〜22:5x）

置き場：`ichidai/tameshi-ichidai/`（台本と結果）。写しの家は `C:/Users/user/AppData/Local/Temp/claude/s/470688598272/scratchpad/w1281-d3/` の下。本物の `~/.claude` は読んで写しただけで、一字も書いていない（後で24本とも `ato/`（idle-wake.js は `m1285/idle-wake.js`）と同じ字のままなのを確かめた：24/24）。

## 0. 入れた字の確かめ
- 本物の24本と `ato/` を、改行を揃えて比べた：23本が同じ。idle-wake.js だけが違い、それは `m1285/idle-wake.js`（枠 1285 の直しに合わせた字）と同じ（sha1 の頭 3f097f78）。
- 構文：24本のうち .js 20本は `node --check` で落ち 0（写しの家で毎回）。.ps1 3本（git-push・kumo-set・push-plan）は本物を `ParseFile` で読んで誤り 0。

## 1. 98件の判（`tameshi-ichidai/han-ichidai.js` → `han-ichidai.tsv`）
やり方：
- 消した46件：件ごとに、その決めの字の印（二代目の ni-mae→ni-ato で消えた字から取った印の正規表現）を、一代目の消す前（`ichidai/mae`）と本物（`~/.claude`）で grep した。前にあって今 0＝消えた／前にも 0＝元から無い／今もある＝残る。
- この台に無い49件：CLAUDE の件＝`~/.claude/CLAUDE.md` が在るか（無い）。外の道の件＝その名の台本が `~/.claude` に在るか。不明の件＝印の字を `~/.claude` の .js・.ps1・.md 全部で grep。
- 守りの3件：本物に残っているか。
- 別に行の単位でも見た（`tameshi-ichidai/nokori-gyo.js`）：二代目で消した行 532 のうち、一代目の本物に同じ行が残るのは 26。残りは全部、二代目の ni-ato にも残っている枠組みの行（`return null;`・`} catch (e) { }`・frame-owner の promote／clash の呼び・git-push の一度だけの押し直し・idle-wake の脈の見張りの頭・job-sync の shirei-calls.tsv の行）で、消した決めの行ではなかった。

数：**消えた 34・元から無い 50・残る 11（うち11件とも別の字か判の通り）・守りで残る 3（計 98）**
- 消した46件の内訳：消えた 34／元から無い 4（#18・19・41・55：一代目の mae にも字が無かった）／印が今も当たる 8（下・どれも消した決めとは別の字）
- この台に無い49件：元から無い 46／印が当たる 3（下・別の字）
- 守り3件：block-wait.js・stop-continue.js・denial-scan.js に残る（判の通り）

印が今も当たった11件（どれも消すべき字ではない）：
| # | 当たった所 | 見極め |
|---|---|---|
| 2 | shadow-run.js:16「ゲージ」 | 影の仕事の箱のゲージ N/M の数の注釈。「段一覧が無い時はゲージ行ごと出さない」の決めではない。判の通り（この台に無い） |
| 11 | snap-ring.js:36「5分おき・猶予10分」 | 脈（beats.json）に撮りためが動いた刻を書く注釈。二代目の ni-ato にも同じ行が残る。撮りためを呼ぶ所（idle-wake）は消えている（idle-wake.js に snap-ring の字 0）。判の通り |
| 33 | job-sync.js:470 | 枠 1255（1-1 本人）の「3 本で雲へ・空き 1.5GB 未満で待つ、の二つの止めを外した」の訳の注釈。SLOTS・MEM_MIN の字は 0。残してよい（消した事の訳） |
| 34 | job-sync.js:850・1058 の `die(7` | 850＝見込みが出せない枠の割りの門、1058＝--ask の問いの形の門。「20分超は割る形が要る」の門（`Number(wm0[1]) > 20`）は消えている。850 は二代目の ni-ato にも残る。判の通り |
| 42 | job-sync.js:1066「司令塔：返しが2分を過ぎたので窓が割った」 | shirei の頭の表示の字（who＝窓の時）だけ。2分を過ぎた返しを使わない道は一代目の mae にも無かった。二代目の ni-ato にも同じ表示が残る。判の通り（表示の字だけ・動きは無い） |
| 53 | usage-ledger.js:207・259 の `7 * 864e5` | 週の切れ目と合わせ直しの直近7日。生の行を7日で畳む roll の塊は消えている。判の通り |
| 71 | kumo-set.ps1:221「枠 918：異変にも出す」 | 走りの番号が拾えない時の ochita add。消したのは runid が空の時に名を入れる塊（消えている）。二代目の ni-ato・一代目の mae とも同じ行がある。判の通り |
| 79 | bridge-ledger.js:198・232・236 | 枠 946・969・983 の鈴の数え（足しの鈴・二度目の鈴を「鈴だけで枠なし」にしない）。消した枠 966 の isTashi・--tashi は 0。二代目の ni-ato にも同じ行。判の通り |
| 80 | bridge-ledger.js の「書かずに止めた」7か所 | 名の門（枠 960・966 の badName）・状態の門。消した「中身が取れない行は止まる（splitHeads の err）」は消えている。二代目の ni-ato にも同じ7か所。判の通り |
| 92 | mode-check.ps1:5「同じ記録で二度鳴らさない」 | 2026-09-23 の本人の指示（commit a58e95af・r0923-2212）で作った見るだけの台本の注釈。表の行は枠 815（12月）なので、この字は表の決めではない。判の通り（この台に無い）。入れる前に窓が一度見てよい所 |
| 95 | claude-update.ps1・daily-reboot.ps1・edge-sweep.ps1・trouble.md の「03:00」 | 再起動・片付けの時刻。「03:00〜03:15 は鳴らさない」の決めではない（`03:15` は .js・.ps1 に 0）。判の通り |

## 2. 刻を進めた写し（`tameshi-ichidai/koku-susume.js` → `kekka-koku.tsv`）
- 家：`ie.js` で作る（入れた24本の .js とそこから呼ぶ台本 50本余りを写し・控えは本物の末尾 400KB だけ写し・.ps1 は写さない）。置き場の作り値は全部その家へ（JS_ROOT・OCHITA_HOME・HUMAN_OP_HOME・FRAME_OWNER_TSV・HW_HOME・TS_HOME・TB_HOME＋TB_NOSEND・IW_ROOT＋IW_NOSEND・IW_NOGH・IW_NOUSAGE・URA_*・CG_* など）。
- 刻の作り値：OCHITA_NOW・HUMAN_OP_NOW・FRAME_OWNER_NOW・TS_NOW・HW_NOW・TB_NOW・IW_NOW・URA_NOW・JS_NOW。刻 0 で仕込み（ochita add→走りの番号なしの ok／human-op put k1 --from 刻0＋1時間・put k2／frame-owner add 枠 9001・9002 を同じ a.js で）、刻 0・30分・1時間・2時間で見た。
- 見た物：ochita に r1 が残る（#72）／human-op の view() に k1 が出る（#56）／frame-owner で 9002 が「取りかかり」（#81）／tashikame の「5 分を過ぎた」が出ない（#84）／helper-watch が helper-redo を作らない（#27・29・30）／tsumari-ban が draft を作らず受領3分・急ぎ・空回りの字を出さない（#28・44〜47）／idle-wake が snap-ring-last を書かない（#11）。併せて落ち（終わりの番号・例外の字・時間切れ）。
- 結果（ato＝本物の今の字）：**+0分 ok・+30分 ok・+60分 ok・+120分 ok（落ち 0・消した決めが効いた 0）**。二度回した（一度目は下の gh の件があったので、PATH を塞いで二度目）。どちらも同じ。
- 比べ（mae＝一代目の消す前の24本を重ねた写し）：+0分で 5 つ、+60分で 4 つ効いた（ochita の r1 が消える・human-op の k1 を隠す〔+60分で出る〕・9002 が並び・tashikame の 5 分の一行・helper-redo を作る）。試しが消した決めを拾えている事の確かめ。
- 見ていない物：yt-shinchaku（一日の上限・一通・始めた日）・usage-ledger（7日の畳み）・digest-make（15分）・naoshi-bag-hook（30分）は刻の作り値が無いか仕込みが重いので、刻を進めては見ていない（字が消えたのは 1 で確かめた）。24時間の ochita の消え（#72 の片方）は 2時間までなので見ていない。

## 3. 12人同時2回（`tameshi-ichidai/doji-ichidai.js` → `kekka-doji-ichidai.tsv`）
- doji-1256.js の形（家一軒に一本・`node -e` の子が台本を順に spawnSync・20秒の打ち切り・24秒で時間切れ）。一本ごとに別の家（本物 ~/.claude の今の字の写し）。
- 走らせた物：組 a＝card-gate.js「✅ 終わりました」・ochita.js list・frame-owner.js list（doji-1256.js と同じ三つ）／組 b＝human-op.js show・tashikame-make.js --print・helper-watch.js・tsumari-ban.js／組 idle＝idle-wake.js。各組の後に .js 20本を node --check。
- 25秒に収まらないので、家は先に作り置き（`tsukuru`）、組ごとに一手で回した。
- PATH を塞いだ後の二回（家は回ごとに新しく作った doji1s・doji2s）：
  - 回 1s：idle ok（6.7秒）・a ok（5.3秒）・b1 ok（6.2秒）・b2 ok（9.9秒）
  - 回 2s：idle ok（3.8秒）・a ok（5.2秒）・b1 ok（16.8秒）・b2 ok（17.7秒）
  - **合格：時間切れ 0・構文の落ち 0・走らせた物の落ち 0（二回とも）**
- 塞ぐ前の二回（doji1・doji2）も a・b・idle とも ok（時間切れ 0・落ち 0）。ただし下の gh の件があった回なので、合否は塞いだ後の二回で見る。
- 25秒に収まらなかった手（台本の落ちではなく、外の timeout 27秒が先に切った物・出た字は `exit 124` だけ）：家を12軒一度に作る（4軒で12.7秒掛かった回がある・作り置きに替えた）／組 a を12本で初めて回した時（家の作りが一手の中にあった時）／idle を12本で初めて回した時（二度目は 6.8秒で ok・新しい家の回 2 でも 10秒で ok）／塞いだ後の組 b（四本続け）を12本で二回とも（一本ずつなら四つで1.4秒・前の回は 11.5秒と 20.3秒。b1・b2 に割って ok）。台の込み具合で 12 本の時間が 4〜20秒と揺れた。

## 本物へ飛んだ物（窓に知らせる）
- **一度目の写しの試しで、idle-wake.js が本物の gh を読みに行った**。偽の .cmd を PATH の頭に置いたが、node の `spawnSync('gh', …)` は .cmd を拾わない（.exe だけ）ので、本物の gh.exe が走った。
  - 走った物（どれも読むだけ・書き込みは無い）：`gh issue list -R <ops の repo> --state open --label 棚-着手 --json number --limit 100`（idle-wake.js:358・刻を進めた家 3軒で idle-wake-shelf.json ができた）と、列の読み（idle-wake.js:179 の `K.ghStore().get('narabi/narabi.json')`＝`gh api repos/…/contents/narabi/narabi.json?ref=…` の GET・idle-wake-retsu.json ができた家が、刻を進めた家 6軒＋測りの家 1軒＋12人同時の家 24軒）。
  - PUT（kakari.js:96）・commit・push・ntfy・claude -p は走っていない（仕込みの道に無い。IW_ROOT の時 stall-heavy は作り値になり本物の走りを止めない）。
  - 直し：ie.js で IW_SHELF=''・IW_RETSU=''・KAKARI_STORE＝家の中の無い置き場、PATH から gh・git・claude の居る置き場を外した（System32 は powershell が要るので残した）。塞いだ env で `gh`・`git`・`claude` は ENOENT、powershell は rc 0。塞いだ後の回では shelf・retsu の控えは 0 軒。
- 偽の git/gh/curl/claude（.cmd）が呼ばれた記録（nise-bin/yobareta.txt）は 0。

## 触った物
- 新しく作った：`ichidai/tameshi-ichidai/`（ie.js・nokori-gyo.js・han-ichidai.js・han-ichidai.tsv・koku-susume.js・kekka-koku.tsv・hakari.js・doji-ichidai.js・kekka-doji-ichidai.tsv）と、この `ichidai/notes-kensa.md`。
- 写しの家：scratchpad の `w1281-d3/` の下（消していない）。
