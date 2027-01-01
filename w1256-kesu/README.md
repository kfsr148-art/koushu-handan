# 紙 w1256：見極めの抜けた98件を見て、センコが足した決めを消す（二代目の台・w1256-kesu）

本人（1-1）：「そうじゃなくて、お前の言ったことは全部消せ。」「そういうのは残して、」「例外はダメ。」「偏って取るなって言ってんのに1が取りすぎなんだよ。」

- `rows98.txt`：表（koushu-state main の senko/kekka/2042-kako-hashi-1.md・2043-kako-hashi-2.md）のうち、見立て「消せる」・見極め「—」・今「残した…」の98行（s1 4・s2 11・s3 2・s4 39・s5 6・s6 23・s7 3・s8 10）
- `han-98.md`：98件の判。**消した 46・この台に無い 49・守りなので残した 3**（`tameshi/han-1256.js` で作った）
- `mae/`：二代目の `~/.claude` に入れる直前の字（24本＋読んだだけで変えていない3本）。`mae.sha256`
- `ato/`：入れた字（二代目の `~/.claude` に入れ、読み戻して24本とも ato と同じ）。`ato.sha256`。二代目の前の字は `~/.claude/<名>.backup-w1256`（caveman は `skills/caveman/SKILL.md.backup-w1256`）
- もう一台（一代目）へは、この `ato/` の字を、そのまま写さずに一本ずつ当てて入れる（一代目の台本は行も字も違う・表の行番号は一代目の物）

## 紙 2054 と重なった所
入れる前に見ると、二代目の本物の11本（bridge-ledger・bridge-pick・digest-make・frame-owner・idle-wake・job-sync・naoshi-bag-hook・push-plan・tsumari-ban・turn-mark・yt-shinchaku）が、紙 2054 の消しで読んだ時から変わっていた。上書きはせず、`git merge-file`（今の本物・読んだ時の字・消した字）で合わせた。ぶつかった8か所は、どちらかが外側の塊ごと消していた所なので、両方の消しを残す形で手で合わせた（job-sync 3・tsumari-ban 1・frame-owner・naoshi-bag-hook・turn-mark・yt-shinchaku 各1）。紙 2054 の消し（turn-mark の isWake・job-sync の「読むだけ」縛りと「不明」と待ちの除き・tsumari-ban の ⑥⑦・frame-owner の未記入など）は残っている。`mae/` はこの合わせる前の、入れる直前の本物の字。

## 残した物（判の訳）
- 守り：block-wait.js（前面の一手の門・hook）・stop-continue.js（Stop の hook）・denial-scan.js（許しの断りを拾う見張り）
- 本人の言葉：kakari.js の空きメモリの床（1.5GB）は、台本の頭に「枠 1173（本人の四つの決まり）②」とある。行26・33 の job-sync.js の分（SLOTS=3・1.5GB・センコの枠 525・543）は消し、kakari.js は前の字のまま
- この台に無い：CLAUDE と書かれた行（この台の `~/.claude` に CLAUDE.md が無い。koushu-handan の CLAUDE.md の作法）・koushu-handan の本体・パネル・tools・`.claude/agents`・koushu-state/tools・この台に無い uxplay-extra・字が当たらない不明の行

## 消した後に動きが変わる所（次の日に知らせの数と空回りの数を数える所）
- kurabe-check.js：雲の見回りの鈴も比べ表の門に掛かる（表が無ければ kurabe-ng）
- ochita.js：落ちの異変は24時間でも同じ種類の成功でも消えない（印付きの ok か20件の押し出しだけ）
- yt-shinchaku.js：一日の上限・一日一通・始めた日より前を拾わない、が無い（回ごとに一通・8分の中で全部起こす）
- idle-wake.js：5分おきの撮りためを呼ぶ所ごと消した（撮りためは起きない）
- usage-ledger.js：生の行を7日で畳まない（台帳が伸び続ける）・読みの時間の縛りが無い
- tsumari-ban.js：受領3分・急ぎ3分・空回り・一日三度の下書きを出さない。helper-watch.js：落ちた働き手を出し直さない
- git-push.ps1：koushu-state の5回の押し直しと間を空ける所が無い（ほかと同じ一度だけの押し直し）
- ~/.claude の試しの台本（w728-tameshi.js の並び・yt-shinchaku-test.js）は前の決めを見るので、本物では落ちる見込み（触っていない）

## 測った
- `tameshi/doji-1256.js`：写しの家（USERPROFILE を一時の置き場へ）で12本同時。走らせる物は card-gate.js・ochita.js・frame-owner.js（置き場を env で写しへ向けられる物）と、後で台本全部の node --check。`kekka-doji-1256.tsv`：前（mae）二回・後（ato）四回（紙 2054 と合わせる前に二回・合わせた後に二回）、全部 ok（時間切れ 0・落ち 0）
- 構文：ato の .js 23本 node --check 通る・.ps1 3本 ParseFile 誤り 0
