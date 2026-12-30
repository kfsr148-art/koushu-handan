# w1946-ichi：一代目の台本三つに合う直しを作り直した（紙 1946・秒を足す見張り・途中で切らない git）

本人の頼み（12-30 18:56 と 20:02）：一代目の取り込みと押しを途中で切らない。秒を書き忘れた命令には、見張りが 30 秒を足す。

画面と本体は変えていないので、版の番号は上げていない。本物の二台の `~/.claude`・settings.json・hook・見張りには何も当てていない（二代目の `~/.claude/hooks-w1166/*.js` は、試しの写しを作るために読んだだけ）。ここに置いたのは、当てた後の字・差分・指紋・当てる台本と戻す台本・試しとその数だけ。

直しの台は `w1242-ichi/` の三つ（一代目の今の字）そのもの。紙 1934 で、倉のほかの写しはどれも一代目より先へ進んだ字だと分かっている。

## 1 直した所

| 物 | 前（sha256 の頭 12 字・LF） | 後 | 当てた物 |
|---|---|---|---|
| `block-wait.js`（見張り） | `6d68c1fa7398` | `371ce025f7aa` | 紙 1914 の秒を足す直し（`w1914-byou/naoshi.js` の四か所）だけ。差分は +13 −1 |
| `byou-tasu.js`（新しく置く） | 無い | `ada39793dc6a` | `w1914-byou/byou-tasu.js` と同じ字 |
| `git-heavy.sh`（取り込みの包み） | `69a8ba33fb5b` | `f50a6d1836c3` | 紙 1909 の `sabun/git-heavy.sh.diff`（+30 −2）。使う人の名の入った道だけ一代目の字（`C:/Users/user/…`）に揃えて当てた |
| `git-push.ps1`（押しの包み） | `99a56fa27c72` | `8e033e1863fb` | 紙 1909 の `sabun/git-push.ps1.diff`（+14 −3）。同じ字の所にずれなく当たった。枠 1071 の塊（411 行〜）と commit の上限 1500000（449 行）はそのまま |
| `mae-timeout.js` | `014411334d2d` | 変えない | — |

- `block-wait.js`：一代目の今の字は紙 1801・1804 の前の字です。そのため、当てる所の字を一代目の字に合わせました（`naoshi.js`）。違いは二か所です。四つ目の当てる所は `} catch (e) { process.exit(0); }`（二代目は `ochita(`）。一つ目の頭書きの戻し方は、この置き場の README を指します。紙 1801（落ちた時に止める）・紙 1804（決めと次の手の字）・案 A などのほかの新しい決めは入れていません。前置きの決め（mae-timeout.js）が読めない時は、今の一代目と同じく通ります。byou-tasu.js が読めない・落ちた時は、足さずに今まで通り弾きます。
- 足すのは、読むだけの遅い命令（`git status`・`git log`・`git ls-tree`・`grep -r`・`ls -t`・`ls -R`）に前置きが無い時だけです。頭に `timeout 30` を足します（二つなら各 15 秒、三つなら各 10 秒）。道具の時間切れは 60 秒にし、`updatedInput` だけを返します（`permissionDecision` は返しません）。書き込みの git には付けません。決めの細部は `w1914-byou/README.md` の 1・2 にあります。
- `git-heavy.sh`：git を Start-Process で切り離して走らせます。包みは TERM・INT・HUP を受け流し、git の終わりの印（`<id>.done`）まで待ちます。`GH_FG_SEC>0` の時だけ、その秒で 6 を返します（git は止めません）。
- `git-push.ps1`：書き込みの git（add・rm・commit・push・pull・rebase・fetch・reset）は、時間を過ぎても切らずに待ちます。push・pull・fetch には `-c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60` を付けます（git が自分で止めます）。

## 2 置いた物

| ファイル | 中身 |
|---|---|
| `ato/block-wait.js`・`ato/byou-tasu.js`・`ato/git-heavy.sh`・`ato/git-push.ps1` | 当てた後の字（LF） |
| `sabun/*.diff` | `w1242-ichi/` の字から `ato/` への差分。`patch -p1` で `w1242-ichi` の LF の字に当てると、`ato/` と一字も違わない（確かめた） |
| `shimon.json` | 前と後の指紋（頭 12 字と全部の字） |
| `naoshi.js` | block-wait.js に当てる四か所（`node naoshi.js <前> <後>`） |
| `ateru.js` | 指紋を見てから写しを取り、当てる・一度回して見る・戻す台本 |
| `kazoeru.js` | 入れた後の一日の数え（秒の書き忘れの弾き・途中で切れた git・残った錠） |
| `.gitattributes` | この置き場を LF のまま取り出す（`* text eol=lf`） |
| `tameshi/` | 試しの台本（`nagasu-1946.js`・`kurabe-1946.js`・`tameshi-heavy.sh`・`tameshi-push.ps1`）と出た字 |

## 3 試し（前＝`w1242-ichi` の字・後＝`ato/` の字）

### 紙 1910 の 41 組（`tameshi/kekka-mae.md`・`kekka-ato.md`）
ほかの見張りは二代目の `hooks-w1166` の写しです。block-wait.js だけを前か後に差し替えました。

| 写し | 合っている | 止めすぎ | 見逃し | 落ちた見張り |
|---|---|---|---|---|
| 前（一代目の今） | 32 | 9 | 0 | なし |
| 後 | 32 | 9 | 0 | なし |

組ごとの判定は 41 組とも前と後で同じでした。止まるべき組は前も後も全部止まり、見逃しは 0 です。後で変わったのは id 20（`git status`・時間切れの前置きの止まる組）だけです。止める代わりに頭へ `timeout 30` を足して書き替え、道具の時間切れは 60000 にしました。書き替えた字をもう一度渡すと通り、足した字を抜くと元に戻ります。

### 紙 1914 の記録の比べ（`tameshi/kurabe-kekka.md`）
元は、この台（二代目）の会話の記録 7 日分です。20 秒で読み切れず、1,164 本で切りました。止まった一手 267 本（同じ字は一つに）と、通った一手から等しい間で取った 300 本の、合わせて 567 本を流しました。命令の字は倉に置いていません。

- 判定が変わったのは 76 本です。76 本とも「時間切れの前置き」で弾く → 足して通す、でした。それ以外の変わり方は 0 です。
- 意味が変わった物は 0 です（足した字を抜くと元に戻り、足した所はつなぎの直ぐ後の git・grep・ls の頭）。ほかの止め（kan-no-shiri・butsukari）が元の字と書き替えた字で食い違った物も 0 です。書き替えた字をもう一度渡して弾く・また書き替える物も 0 です。
- 前で「前面の長い一手」73・「待つための命令」28 の物は、後も全部弾きます。前に通っていた 300 本は、後も全部そのまま通ります。前置きで弾く 166 本のうち 90 本は、足さずに弾きます（`$(…)`・括弧・足す所が 4 以上など、言い切れない形）。
- 落ちた見張りは 0／0 です。一度目に 50 本を同時に流した時は、台の CPU が 100% で 82 本が 8.5 秒の切れに掛かりました。その範囲を 10 本ずつ同時に流し直して 0 になりました。落ちた物は「前後で違う」の数にも 2 本入っていましたが、流し直した後は 0 です。

### 紙 1909 の三つの試し
- 取り込み（`tameshi/tameshi-heavy.sh`・`kekka-heavy.txt`）：捨て場の repo で、本物の `git rebase --exec` を外の timeout の下で回しました。handle64 は偽物です（受け口を止める所には来ません）。この台は git の一手に 3〜4 秒かかったので、rebase は 2 つ・exec 6 秒・外の timeout 8 秒です（1909 の字は 4 つ・3 秒・5 秒）。
  - 前（一代目の今の包み）：rc=124 で返った時、rebase-merge が残り、枝が外れていました（一代目の跡と同じ）。この台では、git はその後も裏で済みました。
  - 後：外の合図を受け流し（「外から止めの合図が来たが…受け流した」）、git の終わりの印は OK、跡なし、枝 master です。
  - 後・PowerShell の道具から `GH_FG_SEC=2`：2 秒で 6 を返しました（その時 rebase-merge は途中）。一手の後に見ると、印は OK、跡なし、枝 master でした。
- 押し（`tameshi/tameshi-push.ps1`・`kekka-push.txt`）：遅い pre-commit（4 秒）の commit を上限 1 秒で回しました。前は 1.3 秒で切り、commit は 0 件でした。後は「切らずに待つ」と控えて 5.2 秒で済み、commit 1 件、index.lock なしです。
- 二代目の待ち（`w1909-tomari/tameshi/tameshi-ps1.ps1`・この紙では変えない二代目の台本の試し）：そのまま流して A〜E の 5 つとも PASS でした（出は `kekka-push.txt` の下）。

### 当てる台本（`tameshi/kekka-ateru.txt`）
%TEMP% に作った偽の一代目の置き場で試しました（本物の `~/.claude` ではありません）。

- 一つを CRLF にした時：「指紋が違うので当てない」と出て、何も書かずに番号 1 で止まりました。
- `--dry` で写しにだけ当てました。当てる → 二度目は「もう当たっている」 → `--modosu` で前の指紋に戻る → もう一度当てる、の順に打ちました。後の指紋・構文・一度回して見る四つは、全部通りました。

## 4 一代目の窓が自分で入れる手順

一代目の台で打ちます。`<見張り>` は、一代目の settings.json の PreToolUse（Bash）が `node … block-wait.js` で指している置き場です（読むだけで探し、settings は替えません）。`<家>` は一代目の `~/.claude` です（git-heavy.sh・git-push.ps1 の在る所）。見張りは緩めず、hook の繋ぎ・許しの一覧には触りません。

0. 取り出し：倉の `w1946-ichi/` を一代目の台に取り出します（sparse なら `git sparse-checkout add w1946-ichi`）。`.gitattributes` で LF のまま出ます。出た字が LF なのは、`node ateru.js` が自分の後の字の指紋を `shimon.json` と突き合わせて確かめます（違えば何もしないで止まります）。
1. 前の指紋を見る（何も書かない）：`node w1946-ichi/ateru.js --mihari <見張り> --ie <家> --mae`
   - 当ててよいのは、`block-wait.js` が `6d68c1fa7398`・`git-heavy.sh` が `69a8ba33fb5b`・`git-push.ps1` が `99a56fa27c72`・`mae-timeout.js` が `014411334d2d`、かつ `byou-tasu.js` が無いか `ada39793dc6a` の時だけです。
   - **どれか一つでも違えば当てない**（CRLF の字も違う指紋になります）。出た「違う」の行をそのまま書いて紙を返します。
2. 写しで一度回して見る（本物は書かない）：`node w1946-ichi/ateru.js --mihari <見張り> --ie <家> --dry`。「通った」が四つ出るのを見ます。一つでも「違う」なら当てません。
3. 当てる：`node w1946-ichi/ateru.js --mihari <見張り> --ie <家>`
   - 三つとも、前の字が `<名>.backup-w1946-<刻>` に写ります（写し）。そのあと後の字を書き、`byou-tasu.js` が無ければ置きます。
   - 続けて、後の指紋（`371ce025f7aa`・`f50a6d1836c3`・`8e033e1863fb`・`ada39793dc6a`・`mae-timeout.js` は `014411334d2d` のまま）・構文（node --check・bash -n・PowerShell の Parser）・一度回して見る（見張りの置き場の写しで四つの一手）を見ます。最後に「当てた。」と出れば済みです。
   - 一度回して見る四つ：`git status` → `timeout 30 git status`（道具 60 秒）に書き替えて通す／`timeout 10 git status` → そのまま通す／`sleep 120` → 弾く／`git status $(echo x)` → 足さずに弾く。
4. 違えば戻す：3 で「違う所がある」と出たら、またはその後の窓の一手で見張りがおかしいと見えたら、`node w1946-ichi/ateru.js --mihari <見張り> --ie <家> --modosu` を打ちます。一番新しい `backup-w1946-*` を戻し、前の指紋に戻ったのを見ます。`byou-tasu.js` は引く者がいなくなるので動きません（消しません）。
5. 窓で一度見る：当てた後の次の一手で、`git status` を前置き無しで打ちます。窓に「秒を足しました（時間切れの前置き：git status の頭に timeout 30 を足して通した・道具の時間切れ 60 秒）…」が出れば入っています。auto mode が一度断った時（API に直に繋いでいない会話）は、同じ字を打ち直します。
6. 入れた後の一日の数え：`node w1946-ichi/kazoeru.js --mihari <見張り> --ie <家> --kara "<入れた刻 YYYY-MM-DD HH:MM>" --repo <koushu-handan> --repo <koushu-state>`
   - 秒の書き忘れの弾き（前は一日 113〜189 回）と、秒を足して通した数を出します。
   - 途中で切れた git（git-push の「時間切れで切った」・git-heavy の FAIL と終わりの印の無い物）を出します。
   - 残った錠（index.lock・rebase-merge・rebase-apply・MERGE_HEAD）を出します。
   - 読むだけです。

手で当てる時（ateru.js を使わない時）：1 の指紋を見たあと、三つを `cp <名> <名>.backup-w1946-<刻>` で写します。次に、`<家>` で `patch -p1 < w1946-ichi/sabun/git-heavy.sh.diff`（git-push.ps1 も同じ）、`<見張り>` で `patch -p1 < w1946-ichi/sabun/block-wait.js.diff` を当て、`ato/byou-tasu.js` を `<見張り>` へ写します。最後に 3 の指紋を見ます。戻す時は写しを `cp` で戻します。

## 5 試しを流し直す時

- 41 組：`node tameshi/nagasu-1946.js --tag mae --kara 1 --made 10` のように割って流し（`--tag ato` も）、`--matome` で表にします。一時の出は `%TEMP%/w1946-goken-<tag>.json` です。
- 記録の比べ：`node w1914-byou/atsume.js --out %TEMP%/w1946-kiroku.json` で集め、`node tameshi/kurabe-1946.js --kara N --max N --heiretsu 10` で割って流し、`--matome` で表にします。命令の字は %TEMP% にだけ置きます。
- 取り込み：`bash tameshi/tameshi-heavy.sh junbi old`（new・newfg も一つずつ）→ `EX=6 HT=8 bash tameshi/tameshi-heavy.sh old` → `new` → PowerShell の道具から `new-fg` → `look`。捨て場は `W1946_T` で渡します。
- 押し：`powershell -File tameshi/tameshi-push.ps1 -Only old`（`-Only new` も）。
