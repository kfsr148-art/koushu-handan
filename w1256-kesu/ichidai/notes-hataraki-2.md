# notes-hataraki-2（枠 1281・受け持ち 8本）

写しの家はどれも `C:/Users/user/AppData/Local/Temp/koushu-w1281-<名>-<mae|ato>/`（消していない）。起こした台本は scratchpad の js-run.js・small-run.js（`C:/Users/user/AppData/Local/Temp/claude/s/470688598272/scratchpad/`）。
8本とも：印（<<<< ==== >>>>）0 件・改行は mae と同じ LF・kumo-set.ps1 の BOM は残っている。本物の ~/.claude・git には一字も書いていない（本物の card-outbox.jsonl・work-note.txt・job-sync.log・ura-log.tsv・shirei-calls.tsv・window-history.tsv に試しの件名「9999：写しの試し」が 0 件なのを grep で見た）。

## naoshi-bag-hook.js
- ぶつかり 1。解き方：一代目側（`let seen …`・`const key …`・`if (seen[key] && now - seen[key] < GAP) { out(''); }`）を捨て、二代目側（空）を取った。#51 の「30分に一度だけ」の門そのものなので。解いた後の ato は ni-ato と字まで同じ。
- 消した件：#50（30行まで）・#51（同じ書き物は30分に一度）。
- 使い残し：SEEN・GAP・seen・key は ato に 0 件。**ぶつかりをそのまま入れると SEEN・GAP が未定義で ReferenceError になり、外の try が黙って out('') にする＝袋が一度も出ない形になっていた**（前に job-sync で落ちたのと同じ形）。naoshi-bag-seen.json を読む台本は ~/.claude/*.js・*.ps1 にほかに無い。
- 構文：node --check 通る。
- 写しで起こした（標準入力に Edit の JSON・書き物は台帳で一番多い inbox-watch.ps1・87 件）：前 1回目 rc=0 619字 7行／2回目 rc=0 0字（30分の門）／後 1回目・2回目とも rc=0 6201字 89行。Read の JSON は前後とも rc=0 0字。
- 窓が見る所：門と30行の上限が無くなったので、直しの多い書き物（inbox-watch.ps1 など）を Edit するたびに約 6200 字が差し込まれる（#50・#51 の消しの意図どおりだが、読み込みが増える）。

## naoshi-add.js
- ぶつかり 0（merge のまま）。ato と ni-ato の違いは REPOS の道（user／kokoa）だけ。
- 消した件：#50（前の直し最大5件・30行以内）。
- 使い残し：消した定義は無し（slice の引数だけ）。bag() を呼ぶのは naoshi-bag-hook.js（上）。
- 構文：通る。
- 写しで起こした：`--bag <inbox-watch.ps1>`（本物の naoshi-ledger.jsonl 1408 行を写した）：前 rc=0 7行／後 rc=0 89行。頭の「三度目：…87 回」は同じ。

## hotspots-card.js
- ぶつかり 0。ato は ni-ato と同じ。
- 消した件：#49（三度目は直しだけで数える・nAll の「（全部 N）」）。
- 使い残し：nAll は 0 件（alerts の JSON 側の名で、この台本は定義していない）。ほかの台本に nAll は無い。
- 構文：通る。
- 写しで起こした：HC_HOME＝写し・HC_FETCH＝作り値の alerts・札は写しの中の偽の notify-record.ps1（本文をファイルへ写すだけ）。前 rc=0（1回目は powershell の立ち上がりで 20秒を超え時間切れ・2回目 18秒で通った）本文「30日で直し 3 回（全部 7）」／後 rc=0 本文「30日で直し 3 回」。違いは #49 の分だけ。

## human-op.js
- ぶつかり 0。ato と ni-ato の違いは PUSH_PLAN の道（user／kokoa）だけ。
- 消した件：#56（まだ押せない時刻の手は白枠に出さない・put --from・notBefore）。
- 使い残し：nowSec・jst はほかで使っていて定義も残っている。opt.from・notBefore は 0 件。~/.claude で `human-op.js put … --from` を呼ぶ台本は無かった。genjou-make.js:55 はまだ notBefore を見て飛ばすが、もう付かないので何もしない（落ちない・受け持ちの外なので触っていない）。
- 構文：通る。
- 写しで起こした（HUMAN_OP_HOME＝写し・PUSH_FAKE_SEND を置かない＝送らない）：put --from "2027-01-02 10:00"・put・show は前後とも rc=0。view()：前 ["k2"]（明日からの k1 を隠す）／後 ["k2","k1"]。後の put は --from を読まず notBefore を付けない。

## kurabe-check.js
- ぶつかり 0。ato と ni-ato の違いは KURABE_OC の道だけ。
- 消した件：#83（雲の見回りの鈴は比べ表を求めない）。
- 使い残し：isPatrol は `function isPatrol() { return false; }` の形で残り、exports にもある。**senko-peek.js:110 が KC.isPatrol を呼ぶので、この形を残すのが要る**（消すと TypeError）。digest-make.js・inbox-watch.ps1・push-plan.ps1 は kurabe-check の名を出すが isPatrol は呼ばない。
- 構文：通る。
- 写しで起こした：単独の使い方（表・鈴・台帳のファイル）で見回りの鈴と本当の鈴：前後とも rc=0 で同じ JSON（judge は mae でも isPatrol を使っていない）。require して isPatrol(見回りの字)：前 true／後 false。

## kumo-set.ps1
- ぶつかり 0。ato は一代目の字（250 行）から #71 の 5 行だけ抜けた形（一代目にしか無い 38 行・KUMO_TEST_ROOT などは残っている）。
- 消した件：#71（雲待ちは runid が空のまま登録しない・local:／clock: に名を入れる塊）。
- 使い残し：$w0 は 0 件。
- 構文：ParseFile の誤り 0。
- 写しで起こした（KUMO_TEST_ROOT＝写し・KUMO_FAKE=1・kumo-wait.ps1 は本物を読むだけ）：`-State waiting -Mark w1281-tameshi -Subj … -Sha local -Workflow local:C:/x/local-done-foo.txt`：前 rc=0 台帳 runid=local:foo／後 rc=0 台帳 runid=（空）。違いは #71 の分だけ。
- 見られなかった：台帳の runid が空の local: 待ちを読む側（kumo-wait.ps1・inbox-watch.ps1）が落ちないかを grep しようとしたら、見張りの鉤に「待つための命令」と弾かれた（下の「弾かれた」）。やり直していない。二代目は同じ形で動いているはず。

## idle-wake.js
- ぶつかり 0。ato は一代目の字（588 行）から #11 の 7 行だけ抜けた形。枠 1278（共通の列を見て起こす所）は 4 か所とも残っている。
- 消した件：#11（撮りため：5分おきに snap-ring.js を切り離して呼ぶ）。
- 使い残し：lastRing・snap-ring-last.txt・snap-ring.js は 0 件（IW_NORING はほかの塊が使うので残る）。
- 構文：通る。
- 写しで起こした（IW_ROOT＝写し・IW_NOSEND・IW_NOUSAGE・IW_NOGH・IW_NORING・IW_SAY＝偽の送り手・IW_JS＝写しの job-sync・heiretsu-check.js と sub-queue.js を写した。kakari.js は gh へ書く所があるので写していない）：前後とも rc=0、どちらも写しの受信箱へ「未着手の段：…」を一行足した（同じ）。送り手は呼ばれていない。
- 起こせなかった所：消した塊は元から `!IW_ROOT` の時だけ走る（snap-ring.js が koushu-state へ押す）ので、写しでは前も後も通らない。違いは読みで確かめた。

## job-sync.js（念入り）
- ぶつかり 0。merge で消えた所：頭の使い方の「（見込み20分超は要る・枠 551）」・recentActuals／medianMin／round5・回しの訳の2行と MEM_MIN／SLOTS・mikomi-hint・20分の門（die 7）と注釈・frame-in の中央値の知らせ・uraStop／nNg／runs と3回目で止める塊・card-out の !uraStop・split の注釈。
- 消した件：#3・#25・#26・#33・#34・#35（job-sync 側の注釈）・#85。#41（--noshirei の注釈）と #42（shirei --late）は一代目の mae に元から無かった。
- 使い残しの grep（ato の中で 0 件）：recentActuals・medianMin・round5・MEM_MIN・SLOTS・uraStop・nNg・runs・wm0・mikomi-hint・opt.late。`free`・`mb` は残っているが定義も残っている（busy の行で使う）。~/.claude/*.js・*.ps1・*.sh で mikomi-hint・recentActuals・medianMin を呼ぶ物は無く、job-sync を require する台本も無い。「裏取り 3 回目の直し」の字は一代目の okKind の塊の名で、#85 と関わらないので残した。
- 構文：通る。
- 写しで起こした（JS_ROOT・JS_REPO・JS_BL_STATE・CO_FILE・CG_*・FRAME_OWNER_TSV・BL_BELL を写しへ。写したのは読む部品 11 本と orders-count.js だけ・kumo-set.ps1 は exit 0 の偽物・PATH の頭に偽の git/gh/curl/claude。usage-frac・handover-make・budget-watch・zan-pick・narabi などは置かない＝起こしても無い所で止まる）。同じ呼び方で前・後：
  - frame-in（段2・見込み10）→ step-done ×2 → card-out --noura：前後とも rc=0。控えの完了の字の違いは「0/3 本」→「0 本」（#25）だけ。ReferenceError・TypeError は出ていない（stderr は置いていない zan-pick.js の Cannot find module だけ・前後同じ）。
  - frame-in 見込み30・割りなし：前 rc=7（20分の門）／後 rc=0（#34）。
  - mikomi-hint：前 rc=0 JSON／後 rc=2「出来事は…のどれか」（#3）。
  - card-out --ura（不合格の返し）×3：前 rc=9,9,0（3回目で「止めた」）／後 rc=9,9,9（毎回、直す段を足す）（#85）。その後 split・shirei・card-out --noura --force・show・count --all は後で rc=0。
- 窓が見る所：無し（card-out まで最後まで通った）。

## 弾かれた（やり直していない）
- `cd ~/.claude; grep -n notBefore genjou-make.js …; grep -rn -- "human-op.js put…" --include=*.js … .` → 「弾きました（前面の長い一手：~/.claude を丸ごと探す grep -r（12 分かかった。ファイルを名指しするか、前の事は omoide.js で探す））…」。この後は頼み書きどおり ~/.claude/*.js（一段だけ）を名指しで grep した。
- `cd ~/.claude; timeout 20 grep -nE "runid…local:…" kumo-wait.ps1 inbox-watch.ps1 idle-wake.js local-run.ps1 kumo-wait.js` → 「弾きました（待つための命令：台帳に載せない手元の待ち（local-run は kumo-set と同じ命令で））。作法38：窓の中で待たない…」。やり直していない（kumo-set の後の読み手の確かめが残り）。
- Write の道具で `C:/Users/user/AppData/Local/Temp/koushu-w1281-ura-ng.md` → 「…is outside … the permissions.blockWritesOutsideWorkingDirectories setting blocks writes outside the working directories」。その置き場には書かず、裏取りの作り値は scratchpad に置いた。

掛かった分：約 45 分。
