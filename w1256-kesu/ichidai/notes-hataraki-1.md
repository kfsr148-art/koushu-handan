# notes-hataraki-1（枠 1281・受け持ち 8本）

共通：
- 8本とも `ato/` にぶつかりの印（<<<<<<< / ======= / >>>>>>>）は 0 件。bridge-ledger.js・bridge-pick.js・card-gate.js・caveman-SKILL.md・digest-make.js・git-push.ps1 は merge-file がそのまま当てた形。frame-owner.js と helper-watch.js は 20:06・20:07 に誰かが手で解いた跡がある（印なし・中身は下で読んで確かめた）。私は `ato/` のどれも書き替えていない（直す所が無かった）。
- 改行：8本とも mae と同じ CRLF。git-push.ps1 の頭の BOM（efbbbf）も残っている。
- 構文：`.js` 6本は `node --check` が全部通った。git-push.ps1 は ParseFile の誤り 0。
- 窓が置き場を名指し直した後で、写しの家で起こす段をした。置き場は `ichidai/koushu-w1281-h1/`、起こす台本は `koushu-w1281-h1/run.js`、出た字は `koushu-w1281-h1/kekka.txt`。結果は一番下の「写しで起こした結果」に書いた。
- frame-owner.js の130行と156行の注釈は、窓の許しを受けて ato で直した（#81 の「重なり」の字を外した）。node --check は通り、CRLF 303/303 のまま。
- （前の返し）初めは一時の置き場へ起こす台本を書こうとして、Write が断られた：
  - 弾かれた命令：Write `C:/Users/user/AppData/Local/Temp/koushu-w1281-h1/run.js`
  - 出た字：`C:\Users\user\AppData\Local\Temp\koushu-w1281-h1\run.js is outside C:\Users\user\Desktop\mahjong\koushu-handan, C:\Users\user\.claude, C:\Users\user\research, C:\Users\user\Desktop\mahjong\koushu-state, C:\Users\user\Desktop\mahjong\koushu-voice, C:\Users\user\AppData\Local\uxplay-extra; the permissions.blockWritesOutsideWorkingDirectories setting blocks writes outside the working directories.`
  - 作法どおり、別の道具（bash・node -e）で同じ所へ書き直すことはしていない。置き場を作業の場所の中（例：hataraki-3 が使った `ichidai/koushu-w1281-h3` のような所）に名指ししてもらえれば、下の「起こす呼び方」でそのまま回せる。
- 掛かった分：約20分（読みと突き合わせ。起こす段は無し）。

## bridge-ledger.js
- ぶつかり 0。ato は ni-ato と同じ（違いは一代目だけの字：枠 983 の STATE・BL_STATE の読み、枠 843 の --none の門＝消した決めに関わらないので残っている）。
- 消した件：#79（枠 966 足し・二度目の鈴は待ちの一本に数えない：isTashi・--tashi・「該当せず：足し」「該当せず：二度目の鈴」の分け）・#80（枠 966 番号・中身が取れない行は名を書かず止まる：splitHeads の err・badName の番号と「：何をするか」の見張り・sp.err で止まる所）。
- 使い残し：消した名 isTashi・tashi・sp.err（splitHeads の err）・fno・got・fresh・dup は ato の中で 0 件。`~/.claude/*.js *.ps1 *.sh skills/*/SKILL.md` に `--tashi` と isTashi を使う所は bridge-ledger.js のほかに無い。splitHeads は欠けの時に `{heads:[{no:最初の番号, head:頭の一行}]}` を返すので、呼ぶ所（--rename と鈴の行）は落ちない。
- 窓が見る所：枠 960 の門（`!nums.length` で「番号が取れない」と止める所・236 行あたり）は残っている。これは #80 とは別の決め（枠 960）なので残した形が正しいと読んだ。
- 起こす呼び方（未実行）：BL_LEDGER・BL_BELL・BL_STATE を写しへ・BL_NOGATE=1 で `node bridge-ledger.js "2027-01-01 10:00:00" "枠 9001 の足し（試し）：書き足し"`。mae は「該当せず：足し」、ato は「（橋）枠 9001 の足し…」で未了：受領になるはず。

## bridge-pick.js
- ぶつかり 0。ato は ni-ato と同じ。
- 消した件：#48（枠 565 本人の手の知らせは ntfy 一度だけ：CLI の終わりの `HO.open(...)` の一行と注釈）。
- 使い残し：`HO`（require('./human-op.js')）は pick() の中の humanOpOf でまだ使っていて、定義も残っている（detect・lineOf・labelOf だけを呼ぶ）。消えたのは open の呼びだけ。human-op.js の open を呼ぶ台本がほかにあるかは human-op.js の受け持ちの側の話（私の受け持ちでは bridge-pick.js から呼ばなくなっただけ）。
- 起こす呼び方（未実行）：human-op.js を写しの偽物（open を呼ばれたら控えに一行）にして `node bridge-pick.js read.xml`。mae は open を 1 回、ato は 0 回。

## card-gate.js
- ぶつかり 0。ato は ni-ato と同じ（違いは既定の道の user 名だけ）。
- 消した件：#20（枠 442 推しの形に合わない問いをはじく：行末 `$` と「推しの訳」の書き分けの強い）。#18（枠 440 使用量の見込み）と #19（枠 441 推しが後で・保留）は一代目の mae に元から無かった（二代目にだけあった分）。
- 使い残し：消した名は無い（正規表現の字だけ）。`~/.claude` に「推しの訳」を見る台本は無い。
- 起こす呼び方（未実行）：`node card-gate.js --ask-check ask.txt`（「推し：ヨシを送る（訳）」）で mae は rc 1、ato は rc 0。`node card-gate.js "✅ 終わりました"` は前後同じ。

## caveman-SKILL.md
- ぶつかり 0。消した件：#69（枠 902 本人が読む札・パネル・知らせは短くしすぎない：description の「本人が読む札・枠・パネル・知らせ・報告には使わない。」）。
- 一代目だけの「## 本人が読む字（枠 1075）」の節は枠 1075 の決めで #69 とは別なので残した（merge もそのまま残した）。「効かせない所」の節も二代目に残っているので残る。
- 台本でないので起こす段は無い。

## digest-make.js
- ぶつかり 0。ato と ni-ato の違いは一代目だけの枠 1037 足し 2（返した鈴の行）と道の字。
- 消した件：#52（枠 569 同じ中身は押さず15分に一度だけ打ち直す：digestNorm・digestStampSec・DIGEST_ALIVE_SEC・書く前の比べ・頭の「中身が同じ間は15分に一度だけ打ち直す」）。
- 使い残し：digestNorm・digestStampSec・DIGEST_ALIVE_SEC は ato の中で 0 件、exports からも外れた。`~/.claude/*.js *.ps1` でこの三つを require して使う台本は digest-make.js のほかに無い（grep 0 件）。
- 起こす呼び方（未実行）：DIGEST_HOME・DIGEST_NOGH=1・DIGEST_RING・DIGEST_STATE_REPO を写しへ、muda-cache.json を写しに置き、PATH を node だけにして（git・gh は見つからない）`node digest-make.js <写しの repo>` を 2 回。mae は 2 回目で書き直さない、ato は毎回書き直す。

## frame-owner.js
- ぶつかり 0（印なし・手で解いた跡あり）。
- 消した件：#81（枠 967 書き物が重なる枠は組にして組の中だけ順）。clash() は afterBlock() だけを返す形（一代目の枠 983 の --after は残した）、whyOf は after の字だけ、relOf の「同じ所・順に（kind same）」を外した。頭の注釈の「同じ書き物に触る枠だけ並べ…」も外れた。
- 使い残し：readOnly・READONLY・fileList・NOFILES・READFILES・promote は ato の中でまだ使っていて定義も残る（list --json の filesUnknown・readOnly、add の返し、sweep と done の promote）。落ちる形は無い。`~/.claude/job-sync.js:959` が `j.rel.filter(x => x.kind === 'same')` を読むが、無ければ空になるだけで落ちない。
- 窓が見る所：156 行の注釈「並びのうち、もう重ならない行を上から取りかかりへ上げる。まだ重なる行は…」と 130 行の「ぶつからない」の注釈が前の字のまま（動きは after だけ）。字だけの事なので直していない。
- 起こす呼び方（未実行）：FRAME_OWNER_TSV・FRAME_OWNER_NOW を写しへ、`add 枠 9001 --files a.js,b.js` → `add 枠 9002 --files b.js`。mae は 9002 が「並び」、ato は「取りかかり」。`--after 枠 9001` の 9003 は前後とも「並び」。

## git-push.ps1
- ぶつかり 0。ato と ni-ato の違いは一代目だけの紙 1909（書き込みの git を時間で切らない・lowSpeed）など。
- 消した件：#23（枠 503 押し直しは5回まで・120秒で打切り）・#31（枠 537 間を空けて出し直す 3・6・12・24秒）。koushu-state の時だけの 5 回の輪を外し、ふつうの「pull --rebase して一度だけ押し直す」に落ちる。pull が落ちた時の koushu-state の reset --hard origin/main（枠 223）は下の共通の所に残っている（消していない）。
- 使い残し：消した輪の中の $t0・$lastPc・$i・$w・$ab は輪の外で使っていない。$pull・$pc・$c2 は下の共通の所で改めて作る。
- 起こす呼び方（未実行）：写しの bare を origin にした `…/koushu-state` の clone で、遠くに一つ先の commit を置いて `Git-CommitPush -Repo … -Paths state.json -Who state`。**注意**：koushu-state で終わる道だと名前つきの錠 `Local\ClaudeGitPushGateState` を本物の押し手と分け合う（数秒握る）。起こすなら道の名を koushu-state で終わらせない呼び方と分けて考える。

## helper-watch.js
- ぶつかり 0（手で解いた跡あり）。ato と ni-ato の違いは既定の道の user 名だけ。
- 消した件：#27（枠 528 働き手が落ちたら一度だけやり直し二度目は止める）・#29（枠 535 同じ所で二度落ちたら出し直さず赤）・#30（枠 535 上限落ちはリセット刻・メモリ落ちは空き後：FREE・MEM_MIN・GENDO・resetAt）。出し直しの輪・helper-redo・PROG・stripRedo・tail・byKey の fails/red/redoAt を外し、落ちは `r.st = 'fail'` だけ。
- 使い残し：FREE・MEM_MIN・REDO・PROG・GENDO・stripRedo・tail・resetAt・k は ato の中で 0 件。os の require も外れて使う所 0。`~/.claude` で HW_FREE・HW_MEM_MIN・HW_PROG・HW_GENDO・helper-redo を見る台本は helper-watch.js のほかに無い。panel-view.js の redThree が読む byKey[key].red は、もう書かれないので空のまま（落ちない）。
- 起こす呼び方（未実行）：HW_HOME・HW_NOW を写しへ、45分より前に動いた記録を持つ start を一本置いて `node helper-watch.js`。mae は helper-redo と受信箱の「手伝いが落ちた」を書く、ato は st=fail だけ。

## 写しで起こした結果（2027-01-01 21:5x・置き場 ichidai/koushu-w1281-h1）
家の作り：どの家も `<置き場>/<名>-<mae|ato>/.claude` に台本を一本と、読む控えを本物の `~/.claude` から写した物を置いた（本物は読むだけ）。USERPROFILE と HOME はその家に向け、PATH は `C:/Program Files/nodejs` だけにした（git・gh・curl・claude は見つからない）。一手 20 秒の timeout を付けた。全部の字は `koushu-w1281-h1/kekka.txt` にある。
- bridge-ledger.js（BL_LEDGER・BL_BELL・BL_STATE を家に向け、BL_NOGATE=1）
  - 普通「枠 9001（試し）：9001 普通の枠」：前 rc=0／後 rc=0。どちらも同じ形で「未了：受領」の行になった。
  - 足し「枠 9001 の足し（試し）：書き足し」：前 rc=0 で「該当せず：足し（…待ちの一本に数えない）」／後 rc=0 で「未了：受領」（#79 の分の違い）。
  - 中身の欠け「枠 9001・9002（試し）：9001 一つ目だけ」：前 rc=1「書かずに止めた（枠 966）：枠 9002 の中身…が取れない」／後 rc=0 で一行（#80 の分の違い）。
  - 番号なし：前 rc=0／後 rc=0、同じ（BL_NOGATE なので枠 960 の門は通らない）。
  - `--rename <刻> --tashi <頭>`：前 rc=0 で「該当せず：足し」に直した／後 rc=1「書かずに止めた（枠 966）：頭の一行に道か「--」が混ざっている」。--tashi の旗が無くなったので、字が頭の一行に混ざって badName で止まる。何も書かずに止まるので落ちではない。窓へ：--tashi を付けて呼ぶ台本は ~/.claude に無い（grep 0 件）。
  - `--sweep`：前 rc=0／後 rc=0、同じ。
- bridge-pick.js（human-op.js は家の中の偽物にした。open を呼ばれたら控えに一行書くだけで、ntfy へは行かない）
  - 既定・`--json`：前 rc=0／後 rc=0。出た JSON は同じで、humanOp の見分けも両方に出る。HO.open を呼んだ数は、前が 2 回（二回起こした分）、後が 0 回（#48 の分の違い）。
- card-gate.js（CG_STEPS・CG_NOTE・CG_LEDGER・CO_FILE・CG_OPEN を家の写しに向けた）
  - 「✅ 終わりました」：前 rc=3／後 rc=3、同じ（「段の台帳に残りがある（3段…）」）。
  - `--ask-check`「推し：ヨシを送る（訳）」：前 rc=3「…後ろに字を付けない…」／後 rc=0（#20 の分の違い）。「推し：ヨシを送る」だけ・「推し：後で」：前後とも rc=0、同じ。
- digest-make.js（DIGEST_HOME・DIGEST_NOGH=1・DIGEST_RING・DIGEST_STATE_REPO を家に向け、muda-cache.json を家に置き、state/notices/usage の写しで続けて 2 回起こした）
  - 前：rc=0・rc=0。頭は「…（中身が同じ間は15分に一度だけ打ち直す・20分を過ぎていたら古い写し）」で、2 回目は書き直さなかった。
  - 後：rc=0・rc=0。頭は「…（20分を過ぎていたら古い写し）」で、2 回目も書き直した（#52 の分の違い）。
- frame-owner.js（FRAME_OWNER_TSV・FRAME_OWNER_NOW を家に向けた。注釈を直す前の ato で起こした。直したのは注釈の二行だけ）
  - 9001 を add（a.js,b.js）：前後とも rc=0 で取りかかり。
  - 9002 の judge・add（b.js）：前 rc=0 で「並び（b.js を枠 9001 が触っている）」、rel に kind same あり／後 rc=0 で取りかかり、rel は空（#81 の分の違い）。
  - 9003 の add（--after 枠 9001）：前後とも rc=0 で「並び（枠 9001 の後…）」、同じ（枠 983 は残った）。
  - list・done 9001・list --json・median：前後とも rc=0。done で取りかかりに上げた行は、前が 9002、後が 9003（after が済んだので）。
- helper-watch.js（HW_HOME・HW_NOW・URA_ORDERS を家に向けた。ura.js は本物の写し）
  - 落ちの一本（記録が66分動かない start を一本置いた）：前 rc=0 で st=fail・byKey 1・helper-redo を作り、受信箱に「手伝いが落ちた…同じ中身で出し直せ」と書いた／後 rc=0 で st=fail だけ、byKey 0・helper-redo 無し・受信箱は空（#27・#29・#30 の分の違い）。helper-watch.log は前後とも空。
  - 本物の台帳の写しでふだんの一回：前 rc=0／後 rc=0、どちらも byId 264・受信箱 0 行・log 無しで同じ。（前と後を一度に回すと 25 秒を超えたので、後は一人で起こし直した。掛かったのは 6.6 秒）
- git-push.ps1：**起こせなかった**。訳：Git-CommitPush は名前つきの錠を必ず握る。道が koushu-state で終わる時は `Local\ClaudeGitPushGateState`、それ以外は `Local\ClaudeGitPushGate` で、どちらも本物の押し手（見張りの四人・push-mine・heavy-push）と分け合う錠。消した 5 回の輪が走るのは、koushu-state で押しが弾かれた時だけ。錠と押し手に触れないで起こす呼び方は無い。確かめたのは構文（ParseFile の誤り 0）と読み合わせだけ。
- 掛かった分：起こす段に約15分（全部で約35分）。
