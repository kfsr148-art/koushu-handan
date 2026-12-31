# w1988-ichi：一代目の今の字に合わせて、四人で働く形の入れ物を作り直す（紙 1999・紙 1988 の続き）

本体・画面・パネルは変えていないので、版は上げていない。本物の二台の `~/.claude`・settings.json・hook・見張り・予定表には何も当てていない（二代目の `~/.claude/push-mine.ps1` は、前の字を取るために読んだだけ）。試しは全部、この紙の置き場の写し（仮の倉・仮の家）で回した。

（置き場の訳：`git sparse-checkout add w1988-ichi` は、この作業場の `info/sparse-checkout.lock`（06:09 の古い錠・git は動いていない・紙 1980 と同じ）で断られた。錠は消さず、`git add --sparse` で `w1988-ichi/` に置いた。）

## 1 元の五つの指紋（する事 1）

`moto/shimon.tsv` の五つと、`moto/` の五つの字（CR を抜いた字の SHA256）は**全部合った**：push-mine.ps1 `7979bf37…`・omosa-kazoe.js `86f69e61…`・kumo-set.ps1 `f779c5c2…`・block-wait.js `371ce025…`・git-push.ps1 `8e033e18…`（git-push.ps1 は変えない）。

## 2 作った字（する事 2・3・`ato/`・作る台本 `tameshi/tsukuru.js`）

`tsukuru.js` は、当てる所の字がちょうど一つ当たる時だけ当て、一つでも外れたら何も書かない。

| 物 | 一代目の今（前） | 入れた後 | 当てた物 |
|---|---|---|---|
| `push-mine.ps1` | `7979bf37f3eda52d3943d2811ba67f8354f4efcb37f15f8789b347ea9a9ff321` | `455c31bcf4152014c42483bac939a416d16bc2f9c2254e85d81fa693ad83084c` | 二代目の字（`d783397e`・作業場から押す道〔紙 1905〕と `Invoke-FetchRetry`〔紙 1911〕を持つ）に、一代目だけの直し（枠 1229 の三行・追い越しの付き物の二つの字を除く）を同じ所へ戻した。二代目の字からの差はその三行だけ。一代目の字からの差は、足した二つと、bash・git-heavy の道を作る五行を上へ移した所だけ |
| `omosa-kazoe.js` | `86f69e61092cdb7966cfd789844b3d6364447f35f6d89a2434575e3772e47043` | `97c697d1f06705263ad8d3fa0ad0dc302b51c856c82ffa50846c29e28f8db807` | 紙 1914 の「足した」を数える三か所（`w1912-haru` → `w1945-haru/ato` の差分そのもの）。一代目だけの四つ（block-wait の控えは家の頭・30 秒で切る・.tmp から名替え・大きな記録の途中で切る）は残した |
| `kumo-set.ps1` | `f779c5c28ade7fe66189bf36f1c317f18db5dd370383385064a3771e9408a43d` | `534e34bc57a8cd86c18173a251b4b63dfb21ebdab04a9c1215a920cc95d634ff` | 紙 1927 の `Get-MailToken` の中だけ `$ErrorActionPreference = 'Continue'`（頭書き一行＋一行）。一代目だけの錠ウ・退け・`C:\Users\user` の道・`KUMO_TEST_ROOT` は残した |
| `block-wait.js` | `371ce025f7aa2e163f6edd144cf3ff899411dbde1a270b3fb69184042ae1e244` | `176d35b95db9baf99cabfa03c2db7da8ad80c27db587e5f98f030a0dec497b89` | 紙 1926（紙 1910 の案 A・何も走らせない一手は名前の決めを見ない `hashiranai`）の七か所。置き場は一代目の今の置き場（家の頭・`D = __dirname`）のまま |
| `git-push.ps1` | `8e033e1863fbb0cb764d5f4d9286397762efb184cdb65ffbec788468f57e46bc` | 変えない | — |

**block-wait.js を足すか外すか（README 2-2 の受ける三つの字に 371ce025 は無い）**：`371ce025` は紙 1946 で作った一代目の字（`w1242-ichi` の字＋紙 1914 の秒を足す直し）。2-2 の三つ（`215c4ea5`・`d0cf1563`・`d25228c2`）は二代目の系の字（紙 1801・1804 の止めを持ち、置き場は `hooks-w1166`）。比べた案：(ア) 二代目の `d25228c2` をそのまま置く／(イ) 一代目の字に案 A だけを当てる／(ウ) 替えない。**(イ) を取った**：`w1945-haru/ato` の block-wait の直しのうち一代目に無いのは案 A だけ（秒を足す直しは 371ce025 に入っている）。(ア) は一代目の決め（落ちた時は通す・置き場）まで替え、頼みの外まで広がる。(ウ) は一代目だけ名前の止めすぎが残る。紙 1980 の縮める直し（`04337f48`）は `w1945-haru/ato` に無いので入れていない。

ps1 二つは `ParseFile` で誤り 0、js 二つは `node --check` が通る。

## 3 試し（する事 4・`tameshi/junbi.sh`・`osu.ps1`・`kekka.sh`）

写しの置き場に、仮の倉（bare）・一代目の clone（名 `koushu-handan`）と作業場 4 つ（枝 `ichidai/w9NN`）・二代目の clone と作業場 12・仮の家三つ（`home-ichi`＝後の push-mine・`home-ni`＝二代目の d783397e・`home-mae`＝一代目の今の 7979bf37。git-heavy.sh は一代目の `f50a6d18`）を作った。押しの錠の名は写しの中だけ `Local\ClaudeGitPushGate-w1999t` に替えた（本物の押しの錠に触らない）。`HOME`・`GH_RUN_D` は仮の家に向けた。

| 名 | 結果 |
|---|---|
| 今の形（一代目の今の push-mine で clone の main から一つ押す） | 押せた・錠待ち 0 秒 |
| 4 人（後の push-mine で作業場 4 つから同時に押す）＋窓の押し（同じ錠を 6 秒持つ手を先に起こす）＋作りかけ（wt/1 に commit していない変更と新しいファイル） | wt/1：窓の錠を 1.4 秒待ってから、fetch → 取り込み（rebase --autostash）→ `HEAD:main` へ押せた（`押した commit …（main へ）`）。作りかけは押した後も残った（`M a.txt`・`?? mada-r4.txt`）。wt/2：錠を 55.3 秒待って押せた。wt/3：112.1 秒待って押せた（仮の倉の main に 4 人の変更のうち 3 つ・二重の commit 0）。wt/4：試しの錠待ちの上限（`-WaitSec 120`・本物の既定は 600）を越えて押さずに 2 で終わった（commit は枝に残る＝失われていない） |

- 一人の取り込みに約 55 秒かかった。中身はほぼ一代目の git-heavy.sh の `handle64`（掴みを見る）で、git そのものは 1 秒かからない。4 人が同時に押すと、錠の中でこの 55 秒が順に重なる。

### 押しの錠の待ちの秒（無駄）

| 形 | 一人ずつの錠待ち | 和 |
|---|---|---|
| 今（一代目は窓だけ・一人） | 0 秒 | 0 秒 |
| 4 人が同時に押す（後の字） | 1.4・55.3・112.1・120 越え | 288.8 秒越え |

## 4 一代目の窓が打つ手順（する事 5・README 2-2 と同じ形）

紙が走っていない時に、一代目の窓が打つ。

1. **前に見る**（一つでも違えば入れない）
   1. `~/.claude/machine-role.txt` の一語目が `second` でない（無くてよい）。
   2. `~/.claude/git-push.ps1` に `'Local\ClaudeGitPushGate'` の行が 1 行以上、SHA256（CR を抜いた字）が `8e033e18…`。
   3. `~/.claude/` の四つの SHA256（CR を抜いた字）が、上の表の「一代目の今（前）」か「入れた後」のどちらか（四つとも後なら、もう入っている）。block-wait.js は家の頭（`~/.claude/block-wait.js`）。
   4. `~/.claude/git-heavy.sh` が `--repo` を受ける字（`f50a6d18…`）。
   5. `~/Desktop/mahjong/koushu-handan` が clone で `core.hooksPath` が `.githooks`。
2. **写し**：`~\.claude\backup-w1999-<yyyyMMddHHmm>\` に四つを写し、`shimon.tsv`（名と SHA256）を書く。
3. **置く**：main に在るこの紙の commit の `w1988-ichi/ato/` の四つを GitHub の raw で取り、上の「入れた後」と全部合うのを見てから `~\.claude\` に置く（block-wait.js も家の頭）。一つでも合わなければ何も置かない。置いた後に四つの SHA256 をもう一度見る。ps1 は `[System.Management.Automation.Language.Parser]::ParseFile` で誤り 0、js は `node --check`。駄目なら 2 の写しから戻す。
4. **戻し方**：`backup-w1999-<刻>\` の四つを `~\.claude\` へ写し戻す（消さない）。

## 残り
1. 4 人で紙を一枚ずつ仕上げる回り（`nidaime-shigoto.ps1`＋`dai-ichidai.json` で偽の claude を起こす紙 1945 の 4-3 の形）と、16 人同時で二回（二代目 12・一代目 4）は回していない。一人の取り込みが handle64 で約 55 秒かかるので、16 人の押しは錠の中で 15 分ほど重なり、前面 30 秒の一手にも、この紙の時間にも収まらない。手元の長い走り（local-run.ps1 ＋ kumo-set.ps1）で回す。
2. 写しの家での「入る・戻る・指紋違い」は手順（4）を書いただけで、入れる台本はまだ作っていない・回していない。
3. 4 人の錠待ちが積み上がる（上の表）。一代目に 4 人を入れる前に、取り込みの handle64 を錠の外で見るか、錠待ちの上限を広げるかを決める。
