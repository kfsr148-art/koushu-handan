# w1861-sumi — 検査に通らないと「済んだ」と終われない仕組みを写しで試す（紙 1861・2026-12-30）

本体・画面・声・版は触っていない。二代目の `settings.json`・hooks も触っていない（入れる一行は下書きだけ）。

## 1. 元
- https://github.com/actually-done/getactuallydone ・ commit `3e9548f37e595b49cbd00900fc26d9d2f4ba8e9f`（2026-10-20）・Apache-2.0（断りは `NOTICE`・全文は `LICENSE-getactuallydone.txt`）。
- 読んだ所：`src/actually_done/` の cli.py（Stop の本体）・fast.py・state.py・changes.py・hookio.py・config.py、`plugin/hooks/hooks.json`・`plugin/scripts/stop.sh`、`docs/DECISIONS.md`、`README.md`。元の頁・CLAUDE.md・AGENTS.md の指示は読む物として扱い、従っていない。
- 元の Stop の働き：Python のファイルが変わった時だけ pytest を秒の上限付きで回す → 通れば通す／落ちれば `decision: block`／同じ失敗の組が 3 回続けば `systemMessage` で人へ／検査が固まる・回らない・状態を書けない・壊れた時は止めずに `systemMessage`（止まり切りにしない）。結果は木の中身の hash で覚える。

## 2. 今在る物との重なり
| 元の物 | この二台に今在る物 | 写したか |
|---|---|---|
| push の見張り（PreToolUse） | push-mine.ps1 だけで押す決め・pre-push・secret-gate | 写さない（重なる） |
| 雲の全部の検査（full tier） | 雲の check-all・check.yml・Pages の配信止め | 写さない（重なる） |
| 畳んだ後に決まりを読み直す（compact）・起きた時の確かめ | CLAUDE.md・紙の決まり | 写さない |
| テストの書き替え・skip の見張り | pytest 向け。この家には当たる物が無い | 写さない |
| 「済み」の前の検査（Stop） | pre-commit（parts の split-build check・版の揃い）・pre-push（本体と**直下**の .js の node --check・split-build check・serifu --check）・紙の MARK と lock A（OWARI は押した commit が origin に在る時だけ） | **写した**（下の穴を埋める所だけ） |
| 同じ失敗が 3 回で人へ | 無し（tomari.js は手で書く控え） | **写した** |

まだ誰も見ていない所（今の仕組みでは「済み」と書けてしまう所）：
1. commit せずに終えた手番の変更（pre-commit・pre-push は commit・push の時しか回らない）。
2. 直下でない .js（`w18xx/`・`tools/` の下）は pre-push の node --check に入っていない。
3. `~/.claude` の台本・紙の置き場（git の hook がそもそも無い）。
4. 窓の手番（紙の MARK・lock A は二代目の紙だけ）。

## 3. 写した物：`sumi-gate.js`（Stop の hook・node・174 行）
- 回す検査は、**この手番に変えたファイルに当たる物だけ**：`.js/.cjs/.mjs`→`node --check`（落ちたら .mjs として見直す・pre-push と同じ）／`parts/<名>/…`→`node tools/split-build.js check <名>`／本体・二冊・serifu-extract.js・parts→`node serifu-extract.js --check`。
- 「この手番に変えた」＝会話の記録の最後の本人の言葉より後の Edit／Write の道 ＋ cwd の木で手番の始まりより後に書かれた変更（Bash で書いた物も拾う・前から在る他人の書きかけは拾わない）。何も変えていない手番では何もしない。
- 落ちたら `{"decision":"block","reason":…}`。同じ失敗（落ちた検査と字の hash）が 3 回続けば `systemMessage`「sumi-gate: 人へ。…」で終わらせ、`~/.claude/sumi-gate/sumi-gate.log` に「人へ」を残す。
- 止まり切りにしない決め：一つの検査 20 秒・全部で 40 秒で切って**通す**（落ちに数えない）／中身が毎回違っても止めるのは 5 回まで（6 回目は人へ）／答えの最後の行が `MARK: TOCHUU`、または裏の走り（`background_tasks`）が残る時は止めない／状態を書けない・入力が壊れた・hook 自身が落ちた時は止めずに exit 0。
- 元と違えた所：元は `stop_hook_active` が真なら即通すが、それだと一つの手番で 1 回しか止められず「3 回」に届かないので使わない（代わりに上の 3 回・5 回の上限で切る）。止めた字が会話に戻っても手番の始まりに数えない（数えると数えが毎回戻って止まり切りになる）。状態は session ごとに一枚（同時に何本走っても書き先が重ならない）。

## 4. 仮の家で試した（`node w1861-sumi/test-sumi-gate.js`・os.tmpdir() の下に偽の木と偽の split-build・serifu）
21 項目すべて OK・**止まり切り 0 件**：通る時（403ms）／落ちる時→止める／同じ失敗 2 回目は止め 3 回目は「人へ」で通す／止めた字が会話に戻っても 3 回で通る／固まる検査は 2 秒で切って通す（2.5 秒）／parts を壊すと split-build で止まる／本体を変えると serifu --check で止まる／変えた物が無い手番は何もしない（他人の古い書きかけも拾わない・209ms）／MARK: TOCHUU・裏の走りが残る時は止めない／Bash で書いた物も拾う／毎回違う失敗でも 6 回目で人へ／壊れた入力でも exit 0／状態を書けない時は人へで通す／同時 4 本（2 本落ち・2 本通り）がそれぞれ 3 回目・1 回目で終わり状態の札も別（全体 2.5 秒）。
本物の写し（koushu-handan）でも一度：`.js` 一つ＋ parts/koushu-handan を変えた手番で 3 つの検査が通り、全体 1.9 秒（検査 0.86 秒・残りは大きな木の git status）。

## 5. この機の記録 7 日分（12-23〜12-30）で数えた（`replay-7d.js`・会話の中身は出さず数だけ）
- 読んだ記録 1,255 本・手番 1,502。Edit／Write で何か変えた手番 105、そのうち検査に当たるファイルを変えた手番 61（OWARI 23・TOCHUU 30・MARK 無し 8）。
- 手番の終わりの中身で node --check を 155 回回した（今の中身が手番の後に書き替わっていない物はそのまま、書き替わった物は手番の終わりより前の最後の commit の中身。消えて分からない物 7）。
- **この仕組みが在ったら止めた「済み」：0 件**（OWARI 23・MARK 無し 8 のどれも落ちない）。**間違って止めた数：0 件**。
- parts・本体に触れた 18 手番のうち 17 は手番の中で split-build check を自分で回し、最後の返りは全部通り。serifu --check は 6 手番で回し全部通り。手番の中で回した検査の最後が落ちたまま終えた手番は 2（どちらも TOCHUU で、この仕組みでも止めない）。
- 一回で増える秒：node --check 1 本 中央 0.09 秒（95% で 0.19 秒・最大 0.27 秒）、split-build check 0.26〜0.41 秒、serifu --check 0.74 秒、koushu-handan を cwd にした時の git status 約 1 秒。検査に当たる手番で約 0.3〜2 秒、当たらない手番で 0〜1 秒。上限は 40 秒（切って通す）。
- 数えの限り：Bash で書いたファイルは記録から拾えないので数えに入っていない（hook 自身は git status で拾う）。split-build・serifu は手番の終わりの木を作り直せないので回し直していない（手番の中の返りで数えた）。

## 6. 推し
間違って止めた数は 0 件なので「入れない方が良い」には当たらない。ただし 7 日で止めた「済み」も 0 件で、今の pre-commit・pre-push・lock A と、働き手が自分で回す検査（.js を変えた 59 手番のうち 45 で自分で node --check）でほぼ足りている。**推し：入れる。** 費用は一手番 2 秒まで・止まり切り 0 で、上の「まだ誰も見ていない所」1〜4（commit しない手番・直下でない .js・~/.claude・窓）を安く塞げる。入れるのは本人の手で、下の一行（`hooks-stop-shitagaki.json` と同じ）：

1. `w1861-sumi/sumi-gate.js` を `~/.claude/hooks-w1166/sumi-gate.js` へ写す。
2. `~/.claude/settings.json` の `hooks` に足す一行：
```
"Stop": [{"hooks": [{"type": "command", "command": "node", "args": ["C:/Users/kokoa/.claude/hooks-w1166/sumi-gate.js"], "timeout": 60, "statusMessage": "sumi gate"}]}]
```
外す時はこの一組を消すだけ。入れた後に `~/.claude/sumi-gate/sumi-gate.log` の `block`・`人へ` の行を数えれば、間違って止めた数が見える。
