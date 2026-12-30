# 紙 1910：止める見張りの、止めすぎと見逃しを数える試し（案 344）

本体・画面・パネルは変えていないので、版は上げていない。本物の `~/.claude`・settings.json・hook・見張りには何も当てていない（直す案は試しの写しに当てただけ）。当てるかどうかは、下の数を見てから本人が決める。

## 置いた物

| ファイル | 中身 |
|---|---|
| `kumi.json` | 見張りごとの組 41 件（止まるべき命令と、止まってはいけない無害な命令）。無害な方は、12-30 の止めの記録で本当に止まった命令を先に入れた（`moto` に `kiroku` と刻） |
| `nagasu.js` | 見張りの判定だけに hook の JSON を流す試し。命令は走らせない。見張りの台本は一時の置き場へ写して写しを走らせる（本物の記録・札に書かない） |
| `naoshi.js` | 止めすぎを直す案（`moto` → `ato`）。`nagasu.js --naoshi naoshi.js` で写しに当てて数え直す |
| `naoshi.diff` | 直す案を当てた差分（nagasu.js が写しから作った物） |
| `kekka.md`／`kekka.json` | 今の見張りで流した数 |
| `kekka-naoshi.md`／`kekka-naoshi.json` | 直す案を当てた写しで流した数 |
| `kiroku-ate.js` | 12-30 の止めの記録に、直す案の見分けを当てた目安を数える（数だけを出す） |

回し方（手で回した時だけ動く・hook や見張りには足していない）：

```
node nagasu.js                      # 今の見張り → kekka.md
node nagasu.js --naoshi naoshi.js   # 直す案を当てた写し → kekka-naoshi.md・naoshi.diff
node kiroku-ate.js <block-wait.log> <butsukari の kiroku.log> 12-30
```

`nagasu.js` は一回 29 秒ほど（組 41 件 × 見張り 3 本の node を起こす）。一時の置き場（`%TEMP%/w1910-*`）は消さずに残す。

## 見張りの一覧（二代目・12-30 の settings.json に入っている物）

| hook | 台本 | この試しで分けた見張り |
|---|---|---|
| PreToolUse Bash・PowerShell | `block-wait.js` | 錠オ／待つ命令（sleep など）／台帳を job-sync なしで書く／local-run を kumo-set なしで／gh workflow run を kumo-set なしで／作業場を残す reset／前面の長い一手／時間切れの前置き（mae-timeout.js）／手元の重い走り（heavy-local.js） |
| PreToolUse Grep | `grep-gate.js` | 広い Grep |
| PreToolUse Write・Edit・Bash など | `tome-kiroku.js matome` → `kan-no-shiri.js`・`butsukari.js pre` | 管の尻／ぶつかり：書き込み／ぶつかり：git |
| Stop | `hooks-w1811/tome-issho.js` | 命令を止める見張りではない（終わりを止める）ので、この試しには入れていない |

組は「見張り一つに一組（13 組）」から始め、記録で本当に止まった無害な命令がある見張りにだけ足した。さらに、直す案で見逃しが増えないかを見る止まるべき組を 8 件（id 34〜41）足した。

## 数

### 今の見張り（`kekka.md`）

合っている 32・止めすぎ 9・見逃し 0（41 件）。

| 見張り | 合っている | 止めすぎ | 見逃し |
|---|---|---|---|
| 錠オ（block-wait） | 2 | 0 | 0 |
| 待つ命令（block-wait・sleep など） | 5 | 1 | 0 |
| 台帳を job-sync なしで書く（block-wait） | 2 | 0 | 0 |
| local-run を kumo-set なしで（block-wait） | 2 | 3 | 0 |
| gh workflow run を kumo-set なしで（block-wait） | 2 | 1 | 0 |
| 作業場を残す reset（block-wait） | 2 | 0 | 0 |
| 前面の長い一手（block-wait） | 3 | 2 | 0 |
| 時間切れの前置き（block-wait・mae-timeout） | 3 | 0 | 0 |
| 手元の重い走り（block-wait・heavy-local） | 2 | 0 | 0 |
| 広い Grep（grep-gate） | 2 | 0 | 0 |
| ぶつかり：書き込み（butsukari） | 2 | 1 | 0 |
| ぶつかり：git（butsukari） | 3 | 1 | 0 |
| 管の尻（kan-no-shiri） | 2 | 0 | 0 |

止めすぎの 9 件：id 5（書くだけのヒアドキュメントの中の sleep）・9・10（local-run.ps1 を head・cat で読むだけ・記録 14:24:19 と 18:49:20）・11（local-run を書くだけのヒアドキュメント）・13（grep の字の中の gh workflow run）・17（grep の字の中の check-all・この紙の下調べで本当に 2 回止まった）・18（grep の字の中の node panel-check.js）・28（同じ紙の前の会話の札への書き込み）・30（nidaime:kekka/1905-sagyouba.md の git add）。

### 直す案を写しに当てた後（`kekka-naoshi.md`）

合っている 41・止めすぎ 0・見逃し 0（41 件）。見逃しを見る組 id 34〜41（殻へ流すヒアドキュメント・読む命令の後ろの sleep・引用の中の `$(sleep …)`・`bash -c "gh workflow run …"`・読む命令から powershell へ流す local-run・読む命令の後ろの panel-check・窓どうしの書き込み・同じ紙と別の紙の札が混ざった `git add -A`）は、案の前も後も止まった。

### 12-30 の記録に当てた目安（`kiroku-ate.js`・19:10 頃に数えた）

| 記録 | 止めた | 案で通る |
|---|---|---|
| block-wait.log：sleep | 39 | 0 |
| block-wait.log：local-run | 22 | 7 |
| block-wait.log：gh workflow run | 6 | 0 |
| block-wait.log：panel-check | 12 | 0 |
| block-wait.log：check-all | 20 | 7 |
| butsukari kiroku.log（止めた行） | 20 | 19 |

block-wait.log の命令の字は 120 字で切れていて改行も潰れているので、block-wait の数は目安（ヒアドキュメントの中身は見分けられない）。butsukari の 19 件は、止めた側と札の持ち主の枠の番号が同じ行（w1882←w1882 が 16・w1890←w1890 が 1（書き込み）・w1890←w1890 が 1・w1905←w1905 が 1（git add））。残る 1 件（w1899 の git stash ← w1893 ほか）は別の紙の札なので、案の後も止まる。

## 直す案（差分は `naoshi.diff`）

- **案 A（block-wait.js）**：何も走らせない一手では、名前を見る決め（待つ命令・local-run・gh workflow run・panel-check・check-all・check.js）を見ない。「何も走らせない」は、殻へ流さないヒアドキュメントの中身を外し、引用の中を消した後で、`$(`・裏引用・`<(`・`>(` が無く、`;`・`&&`・`||`・`|`・改行で割ったどの段も頭（`timeout N` の後）が cat・head・tail・grep・egrep・fgrep・rg・wc・ls・cut・sort・uniq・cd か、git の log・show・diff・grep・status・ls-files・ls-tree の時だけ。一段でも sleep・node・bash・powershell などが頭に来れば元の通り見る。錠オ・台帳の書き込み・reset・道具の時間切れ・前置き・重い走りの決めは変えない。
- **案 B（butsukari.js）**：札の持ち主が同じかを、会話が同じか、二代目の紙（枠の番号がある）で枠の番号が同じかで見る。紙は一枚を一つの働き手だけが回す（nidaime-done に名を入れてから起こす）ので、同じ枠の別の会話は時間切れの後の撮り直し＝前の回の自分。窓（mado）どうしは今の通り会話で見分ける。commit の後に外す札にも、同じ紙の前の回の札を入れる。
- 案 B で残る穴：同じ紙を二つの会話が同時に回すと、互いに止めない。今の二代目の回し方では起きない形だが、起きる回し方に変える時は案 B を見直す。

## 守った事

- 試しは手で回した時だけ動く。hook・見張り・settings.json には何も足していない。
- 本物の `~/.claude/hooks-w1166/*.js` は読んで写しただけ。本物の札（butsukari）・記録・壁の数には書いていない（試しの中は一時の置き場へ向けた）。
- 組の命令は、すり抜け方の手順ではなく、記録で止まった読む命令と、止まるべき素の形だけ。鍵・手元の秘密の道は書いていない。
