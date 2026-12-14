# 枠 732 の 4 の下準備：書いた文の声（hataraki-1・読むだけ・本体 v1641 1d3064a69）

本体・git・雲には触っていない。新しく作ったのは tools/w732-koe-list.js と reports/w732-koe-add.json・w732-koe-old.json・この綴り。

## 1 声の名の付け方と、本体が文から声を引く道
- 名＝`advy-` ＋ 字の FNV-1a 32 ビット（UTF-16 の並び）の 8 桁の 16 進（本体 3522〜3527 行 `advHash`・`advDialVoice`）。同じ字は人格・方言を越えて同じ声を使い回す。
- 書いた文（ADV_W477）は、`advWSegs`（4483 行）が今の案の文を `{n}{m}{turn}{cut}{yomi}{lab}{lab2}{keep}` で切る。字の切れ端は `advy-<advHash(切れ端)>`、句読点だけの切れ端は声なし。入れ物は今ある声：数＝`advn-<数>`、牌＝`advt-<符号>`、「と」＝`advd-and`、色＝`color-<色>`、それ以外の字は advy（4475〜4481 行 `advWSlotVoice`）。
- 測った数の一文は、4446 行で ADV_W477 に `num-<場面>-<i>` の行として足され、同じ道を通る（4576・4605 行。`nv: !ADV_W706_VOICE`）。
- この道は `ADV_W477_VOICE && !tok.nv` の時だけ開く（4077 行で segs を作る・4001 行）。**ADV_W477_VOICE は v1641 でもう true**（4444 行）。ADV_W706_VOICE も true（4445 行）。**旗を立てる工事と版上げは要らない**。声が揃えば、そのまま鳴る。
- 置き場：`advy-<1字目>` → `voice/advy/<1字目>/<名>.m4a`（4251〜4253 行 `advVoicePath`・tools/voice-path.js と同じ。3,000 本を越えた段は 2 字目まで深くなる）。読むのは .m4a が先で、無ければ直下 → .wav.wav の順（4242〜4249 行）。

## 2 雲の w549-reach-all（`.github/workflows/w549-reach-all.yml` という走りは無い）
- 中身は **job.yml の台本 `scratchpad/jobs/w549-reach-all.js`**。9 方言について `tools/w549-reach.js <方言> all` を回す。本体の advCompose を、全部の人格×語り口（n・d・t）×旗 4×攻守×判定の一言の候補×ADV_W477 の鍵（num- の行も入る）×案 0/1×面白み×大物手で実際に回し、呼びうる声の名のうち、本命（name）の .m4a か .wav.wav が無い名を数える。
- 入れ物は決め打ちの値（n:3・m:2・turn:6・yomi 萬子・lab 白・lab2 中・cut 東・keep 南）で回す。入れ物の声（advn・advt 等）は今ある物なので、書いた文の字の切れ端は全部が数えに入る。
- 出力：`reports/w549-reach-all.json`（advy の漏れの名→字）と `reports/cloud-w549-reach-all-<刻>.md`（方言ごとの runs・names・miss）。
- **窓が起こす命令**：`gh run list --workflow job.yml --limit 5`（queued・in_progress が無いのを確かめる・作法37）→ `gh workflow run job.yml -f only=w549-reach-all.js`。入力は only の一つだけ。本体は押した main の物を読む。
- 配信の関門の check.yml「声の漏れ（方言）」も同じ w549-reach.js を `--check` で回し、1 本でも漏れがあれば落ちる。**v1641 の check（run 49417409378・今は queued）は、下の 365 本が無いので声の漏れで落ちて、配信が止まる見込み**（作法18 の「戻さず前へ直す」は声を作ること）。

## 3 voice-m4a に渡す形と見込み
- voice-m4a.yml の入力は `kind` だけ（`gh workflow run voice-m4a.yml -f kind=dial`）。台本は repo の `voice-plan/dial.txt`（一行＝`advy-<8桁>.wav.wav<TAB>読みのカナ`）。読みは `voice-advice-persona.js` の `say()` で作る。
- dial.txt・voice-advice-dial.txt・voice-advice-dial.json に足すのは `node tools/w549-plan.js <名→字.json> <記録の名>`（voice-plan/<記録の名>-add.json と redo.txt も書く）。名→字の json は w732-koe-add.json の形のままで渡せる。
- 雲は 10 本に割って作り、読みの関門（voice-yomi-gate）を通った声を `voice/advy/…` へ置いて自分で押し戻す。もう在る声は作らない。**今は reports/voice-m4a-out から直下へ手で移す段は無い**（workflow が voicePath の道へ移す）。
- 見込み（tools/w732-koe-list.js・v1641 の静かな数え）：

| 物 | 本数 | 大きさ |
|---|---|---|
| 書いた文＋数の一文で声の無い名（w732-koe-add.json） | **365 本・18,706 字** | 見当 **10.3MB**（今ある advy の 1 字 0.57KB で掛けた。1 本 20.5KB で掛けると 7.3MB） |
| 381 文の直しで要らなくなる古い名（w732-koe-old.json） | **366 本**（声はみな在る） | **10.6MB**（pack-site.js --make-manifest が台帳 voice-used.txt から外すと、公開の荷から抜ける） |
| 差し引き | ほぼ同じ本数 | **約 ±0MB**（今 約 850MB → 約 850MB。1GB の手前のまま） |

- 判定の一言の替え・つなぎ（方言の層で字が変わる部品）は静かな数えでは揃わない。正は雲の w549-reach-all.json。前の数（w729・v1640）は、判定の一言の替えで声の無い名が 92。全部で数百本・数 MB 増える見当。雲の後に足す。

## 4 声の無い文があると（ADV_W477_VOICE が true の今）
- 書いた文の切れ端は `lit:true` なので、playAdvice の読み込み（4704 行）で **欠けた切れ端だけ飛ばし（印 `(省)`）、残りの切れ端は鳴る**。文の途中が黙って抜けた声になる。落ちはしない。
- 欠けた名は `kh-voice-miss` の合図で「声の部品が欠けた：N本 名(省) …」として実機の記録（client-errors）へ送られる（1409〜1411 行・4702 行）。
- 予備（fb）が無く、lit でもない部品が欠けた時だけ `(止)` になり、助言を読まず判定の一言だけになる。書いた文はこれに当たらない。

## 窓が打つ並び
1. `gh run list --workflow job.yml --limit 5` → 走っている物が無ければ `gh workflow run job.yml -f only=w549-reach-all.js`（雲・九方言で数十分。kumo-set で待ちを立てる）。
2. 結果の読み方：`reports/cloud-w549-reach-all-<刻>.md` の「漏れ（重なり除き）N本」と方言ごとの miss。名→字は `reports/w549-reach-all.json`。w732-koe-add.json の 365 本がその中に入っているかを突き合わせる。
   `node -e "const a=require('./reports/w732-koe-add.json'),b=require('./reports/w549-reach-all.json');const m=Object.assign({},b,a);console.log(Object.keys(a).filter(k=>!b[k]).length,Object.keys(m).length);require('fs').writeFileSync('reports/w732-koe-all.json',JSON.stringify(m))"`（**雲の後**。合わせた名→字を reports/w732-koe-all.json へ）
3. 声の台本：`node tools/w549-plan.js reports/w732-koe-all.json w732`（voice-plan/dial.txt・voice-advice-dial.txt・voice-advice-dial.json・voice-plan/w732-add.json・redo.txt が替わる）→ commit・push（作法42：台本を変えた回は台帳も一緒に。台帳は声が揃ってから 5 で作り直す）。
   - 雲を待たずに書いた文の分だけ先に作るなら、2 を飛ばして `node tools/w549-plan.js reports/w732-koe-add.json w732a` でもよい（判定の一言の替えは w549-reach-all の後に w732b で足す）。
4. `gh workflow run voice-m4a.yml -f kind=dial`（雲・10 本に割る。kumo-set で待ち）。雲が声を voice/advy/ へ置いて押し戻す。読みの関門で落ちたら reports/voice-m4a-out/yomi-gate.tsv を見る。
5. `git pull`（git-heavy.sh 経由）→ `node pack-site.js --make-manifest` → voice-used.txt を commit・push（古い 366 本が外れ、新しい 365 本が入る）。
6. ADV_W477_VOICE・ADV_W706_VOICE はもう true なので、本体の旗と版上げは要らない。check.yml の「声の漏れ」が 0 になれば、止まっていた v1641 の配信が通る（落ちていたら check を起こし直す）。
   実機では、#35 の悪い配牌（warui）や役牌の対子（yakuhai1）の助言を沖縄・武士で鳴らし、字と同じ声が途切れずに鳴ること、client-errors に「声の部品が欠けた」が出ないことを見る。
