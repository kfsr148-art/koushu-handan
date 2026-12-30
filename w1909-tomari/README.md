# 紙 1909：止まりを「出しが増えているか」で見て、切るのは「いつもの 2 倍」から（案 362）

本人の頼み（12-30 18:56）：案 362 を入れる。決まった形：止まりはプロセスが生きているかではなく出しが増えたかで見る／切るのは、その種類のいつもの長さ（真ん中の値）の 2 倍を過ぎ、しかも出しが増えていない時だけ／押し・取り込み・再起動の途中は切らない／「30 分止まったら再起動」は変えない・新しい見張りは足さない。
本物の `~/.claude` は触っていない（読んだだけ）。直しは全部 `ato/` の写しで、当てる差分は `sabun/`。画面と本体は変えていないので、版の番号は上げていない。

## 置いた物
- `kazoeru.js`・`kazoe-kekka.txt` … 2 の数え（二代目の記録 `nidaime-shigoto.log` を読むだけ）
- `ato/nidaime-shigoto.ps1`・`ato/git-heavy.sh`・`ato/git-push.ps1` … 直した写し（元の sha1：nidaime-shigoto.ps1 `05ba7e50`・git-heavy.sh `0c6b70c2`・git-push.ps1 `671b04dc`）
- `ato/git-heavy-run.js` … 比べた一つ目の案。当てない（下の 3 の (b)）
- `sabun/*.diff` … 当てる差分（`patch -p1`・`~/.claude` で）。捨て場の写しに当てて、`ato/` と一字も違わないのを見た
- `tameshi/` … 4 の試しの台本と、出た字（`kekka-*.txt`）

## 1. 二台で物を時間で切っている所

| 台 | 台本・行 | 今の秒 | 切る物 | 決め |
|---|---|---|---|---|
| 二代目 | nidaime-shigoto.ps1 122・1889（ato の番号）`TimeoutMin` | 3600 | claude -p（紙一枚の仕事） | **直した**：2 倍の決めに替えた |
| 二代目 | 同 126・1896 `StallMin`（出し＝out/err の大きさ・CPU 2 秒） | 720 | claude -p | **直した**：出しを session の .jsonl ＋ out/err にした。CPU は見ない。2 倍より前は切らない |
| 二代目 | 同 1893・1684 claude の待ち＝走りの残り − `TailSec` 240 | 走りの残り | claude -p | **直した**（取る時）：残りが 2 倍＋240 秒に足りない紙は取らない（`MinLeftSec` 480 の見方を種類ごとに） |
| 二代目 | 同 467・C# の run-cut（`RunMaxMin` 70 分） | 4200 | 走り全体（予定表の PT75M の手前） | そのまま：予定表（外の上限）は触らない決め。取る時の直しで、ここで切られる紙を減らす |
| 二代目 | 同 178・199 `KakariSec` | 90 | kakari.js の一問 | そのまま：一問一答で出しが増える物ではない。切られた記録 0 |
| 二代目 | 同 125・793 `GhSec`（gh の読み・書き） | 240 | gh api | そのまま：記録で CUT 9 回（うち soft 3）。一問一答。put は中身ごと一度に送る（途中の跡は残らない） |
| 二代目 | 同 124 `CutSec`（CIM） | 60 | CIM の読み | そのまま：読むだけ |
| 二代目 | nidaime-iki.ps1 42・298 `MitaSec` | 10 | 見張りの一問 | そのまま：読むだけ |
| 二代目 | nidaime-jibun-saiki.ps1（30 分止まったら再起動） | 1800 | PC | そのまま（本人の決め・変えない） |
| 一代目 | git-heavy.sh（自分の上限は無し。窓が外に `timeout 45` を付けた） | 45 | rebase・merge・pull | **直した**：git を切り離し、包みは TERM を受け流して git の終わりまで待つ |
| 一代目 | git-push.ps1 104 `Git-Run`：add・rm 15／commit・push 20／pull 90／rebase --abort 30／fetch・reset 60 | 15〜90 | 書き込みの git | **直した**：書き込みの git は時間で切らない。push・pull・fetch は git 自身の「60 秒送り受けが増えなければ止める」 |
| 一代目 | daily-reboot.ps1 64・150 `GIT_SEC` | 60 | rev-list（読むだけ） | そのまま：読むだけ。再起動そのものは 12-28 から無効 |
| 一代目 | bell-claim.ps1 32・74 fetch・push 30 秒、ほか 20 秒 | 20〜30 | 鈴の札の git（裸の repo） | そのまま：別の裸の repo の小さな押しで、跡は claims の枝だけ。切られた記録はこの台に無い（一代目の記録は読めない） |
| 一代目 | inbox-watch.ps1 172（20 秒）・127 `SWEEP_MIN` 20 分（置き去りの検査を片付ける） | 20／1200 | 一問／置き去りの検査 | そのまま：読むだけ／もう終わっている検査の片付け |
| 一代目 | kumo-wait.ps1 49・81 ほか（git の種類読み・REST 20 秒） | 20 | 読むだけ | そのまま |
| 一代目 | idle-wake.js 28〜206（spawnSync 8〜60 秒）・kakari.js 75・563（25 秒）・beats-check.js・digest-make.js・job-sync.js | 8〜170 | 読む・知らせの一問 | そのまま：一問一答・読むだけ |
| 一代目 | claude-update.ps1 21・42 `LimitSec` | 570 | claude の更新 | そのまま：更新の途中の跡は更新の手が持つ。この紙の範囲（仕事の止まり）の外 |
| 一代目 | 見張り block-wait.js（前置き 55 秒まで・道具 60 秒まで）・mae-timeout.js | 55／60 | 窓の一手 | そのまま：見張りは触らない決め。書き込みの git は前から見ない（mae-timeout.js 8 行） |

## 2. いつもの長さと、早すぎた切り（数えた元・刻・どこから）
- 二代目：`~/.claude/nidaime-shigoto.log` の「pool: worker N ended:」の行 819 本（12-26 19:48 〜 12-30 18:59）。`node kazoeru.js` の出は `kazoe-kekka.txt`。
  - 通った回 778・真ん中 2.43 分。切られた回 23（全部「claude の待ち」の上限＝走りの残りで切れた。止まり（stall）で切れた回は 0）。
  - **切られた 23 回のうち 21 回は後で通った**（早すぎた切り）。後で通っていない 2 回は 1856-mimi2-yoji-2 の二回（数え方：紙の名が同じで、後に sumi の行があるか）。
  - 23 回のうち 12 回は、その種類の 2 倍より前に切られていた（新しい決めなら切らない）。残り 11 回は 2 倍の後（出しが止まっていれば切る）。
  - 例：mimi3 は真ん中 12.98 分・2 倍 25.96 分。15:49 に八枚同時に切れたうち五枚が mimi3（37〜58 分・後で全部通った）。hitori は真ん中 4.66 分で、4.7〜5.2 分で四回切れた（2 倍＝9.32 分より前・後で全部通った）。
- 一代目：この台からは一代目の記録（git-push.log・窓の会話）を開けない。台本の中の控えと digest から拾った数：
  - 取り込み：git-heavy の rebase が前面 45 秒で rc=124 が 2 回（koushu-state `senko/digest.md` 275 行・枠 1231）。この台で測ると、git-heavy の handle64 の前の確かめだけで 20.3 秒かかる（12-30 19:0x）＝ rebase に残るのは 25 秒ほど。
  - commit：09-24 15:32 に 20 秒で切られ index.lock が残り、約 44 時間で 426 回落ちた（git-push.ps1 339〜342 行の控え）。12-24 07:20 に commit が 20 秒の上限で 2 回切られた（mae-timeout.js 8 行の控え）。
  - いつもの長さ（真ん中の値）は、一代目の記録が無いので出せていない。直しは「書き込みの git は時間で切らない」なので、長さの数は要らない形にした。

## 3. 直した所（写し）と訳
### (a) 二代目 nidaime-shigoto.ps1（差分 +89 −15）
- `Get-UsualSec`：その台の記録の sumi の行から、種類（番号の後の一語目）の真ん中の値。3 回より少ない種類は全部の真ん中。無ければ今までの数（TimeoutMin）。
- `Get-DashiSize`：出し＝ out.txt・err.txt ＋ その仕事の会話の .jsonl（`projects\<仕事の置き場の名>`・下請けの分も）。claude -p は out.txt を最後にしか書かないので、今までの見方では「出しが増える」が見えず、CPU で生きているかを見ていた。
- `Get-KiruWhy`：2 倍より前は切らない。2 倍を過ぎて、出しが StallMin（12 分・一手 10 分の上限より長い）増えず、しかも `Test-Tochuu` が空の時だけ切る。走りの終わり（run-cut の手前）は今までどおり切る。
- `Test-Tochuu`：clone に rebase-merge・rebase-apply・MERGE_HEAD・CHERRY_PICK_HEAD・REVERT_HEAD・index.lock がある、または claude の子に git-remote-https・ssh・shutdown が居る間は切らない。
- 取る時：残りが max(480 秒, 2 倍＋240 秒)（上限 69 分）に足りなければ取らない（no-time・今までと同じ扱い＝次の走りで取る）。
- 比べた案：A 今の 60 分の上限を延ばすだけ＝ 12 回の「2 倍より前の切り」は走りの残りで切れているので直らない／B 取る時に種類の 2 倍が入るかを見る＋待ちを出しで見る（選んだ）。訳：記録の 23 回は全部「残り」で切れていた。
- 引き換え：no-time は今までどおりその走りの新しい働き手を止めるので、長い種類が残りに入らない時、その走りの残りは新しく取らない。古い index.lock が残っていると、それが消えるまで（走りの終わりまで）切らない。

### (b) 一代目 git-heavy.sh（差分 +30 −2）
- git を local-run.ps1 と同じ形（PowerShell の Start-Process で git-bash）で切り離して走らせ、外の timeout の TERM が git に届かないようにした。包みは git の間 TERM・INT・HUP を受け流し、終わりの印（`<id>.done`・「OK」／「FAIL rc=N」）が出来るまで待つ。`GH_FG_SEC>0` の時だけその秒で 6 を返す（git は止めない・続きは kumo-set の `local:<.done>`）。
- 比べた案：A node の detached で切り離して 25 秒で返す（`ato/git-heavy-run.js`）＝ Bash の道具の一手が終わる時に子ごと消え、rebase-merge が残った（`tameshi/kekka-heavy-1-node.txt`）／B Start-Process で切り離して 25 秒で返す＝外の timeout では消えないが、一手の終わりで消えた（`kekka-heavy.txt` の new）／C B ＋ 包みが TERM を受け流して終わりまで待つ（選んだ）＝外の timeout 5 秒が来ても済んだ（`kekka-heavy-3-trap.txt`）。PowerShell の道具から GH_FG_SEC=2 で呼んだ時は、一手の後も git が済んだ（下の 4）。
- 外の timeout は包みが終わった後に 124 を返す。窓は包みの出した字（「受け流した」「OK」）で済んだかを読む。

### (c) 一代目 git-push.ps1（差分 +14 −3）
- `Git-Run`：書き込みの git（add・rm・commit・push・pull・rebase・fetch・reset）は時間を過ぎても切らず、一行控えて終わりまで待つ。push・pull・fetch には `-c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60`（送り受けが 60 秒増えなければ git 自身が止める＝出しで見る・跡が残らない）。読むだけの git は今までどおり切る（今この台本の Git-Run は全部書き込み）。

### 出しが無かった物
- claude -p：出しのファイルを「仕事の会話の .jsonl」に決めた（上の (a)）。
- git-heavy の git：出しのファイルを `<id>.log` に決めた（git の出す字・-q の時は空）。終わりは `<id>.done`。

## 4. 写しでの試し（全部 PASS）
- `tameshi/tameshi-ps1.ps1`（出は `kekka-ps1.txt`）：写しの w1909 の関数を読み込み、写しと同じ形の待ちで偽の claude を回した。
  - A 遅いが出しが増える（8 秒・毎秒一行・2 倍＝2 秒・止まり 3 秒）→ 切らない（自分で終わった 8.5 秒）
  - B 出しが止まった（二行の後 25 秒黙る）→ 5.1 秒で切った（2 倍を過ぎ、3 秒増えなかった）
  - C 出しが無いが clone に rebase-merge → 切らない（7.7 秒で自分で終わった・held: git rebase-merge）
  - D Get-UsualSec（mimi3 三回＝720 秒／一回だけの種類＝全部の真ん中 660 秒）・E 取る時の秒（1680 秒・長い種類は 69 分で止まる）
- `tameshi/tameshi-heavy.sh`（取り込みの途中は切らない・本物の rebase --exec で約 12 秒・偽の handle64＝何も掴んでいないと返す）：
  - 古い包み：外の timeout 5 秒 → rc=124・rebase-merge が残り・枝が外れた（一代目の跡と同じ）
  - 新しい包み：外の timeout 5 秒 → 包みは TERM を受け流し、git は済んだ（終わりの印 OK・跡なし・枝 master・一手 18 秒）
  - 新しい包み・PowerShell の道具から GH_FG_SEC=2：包みは 2 秒で 6 を返し、一手の後に見ると済んでいた（OK・跡なし・枝 master）
- `tameshi/tameshi-push.ps1`（出は `kekka-push.txt`）：遅い pre-commit（4 秒）の commit を上限 1 秒で。古い Git-Run は 1.3 秒で切り commit が消えた（0 件）。新しい Git-Run は切らずに待ち、commit が出来た（1 件・index.lock なし）。

## 5. 当て方と戻し方（本人か一代目の窓が当てる・この紙では当てていない）
- 当てる前に写し：`cp ~/.claude/<名> ~/.claude/<名>.bak-w1909`（三つとも）。
- 当てる：`cd ~/.claude && patch -p1 < <この置き場>/sabun/nidaime-shigoto.ps1.diff`（git-heavy.sh・git-push.ps1 も同じ）。
- 確かめ：ps1 は `[System.Management.Automation.Language.Parser]::ParseFile` で構文の誤り 0、sh は `bash -n`。二代目の ps1 は ASCII・LF のまま（足したのも ASCII だけ）。
- 戻す：`cp ~/.claude/<名>.bak-w1909 ~/.claude/<名>`（または `patch -R -p1 < sabun/<名>.diff`）。
- 二代目の nidaime-shigoto.ps1 は二代目の機械で、git-heavy.sh・git-push.ps1 は一代目で当てる。二代目の ps1 を当てるのは、走っていない時（nidaime-shigoto.lock・nidaime-slot-*.lock が無い時）。
