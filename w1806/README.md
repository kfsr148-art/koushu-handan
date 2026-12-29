# w1806：「できた」の嘘を止める物（案 #151）と、同じ壁にぶつかり続けるのを止める物（案 #153）を、中身を読んでから試した（紙 1806）

本物の `~/.claude/settings.json` と hook はこの紙では変えていない。`w1801-mihari/` の写しも書き換えていない。ここにあるのは写しと試しの台本だけ。

## 取った物（どちらも頭の commit の中身だけを、`~/.claude` と koushu-handan の外の新しい空のフォルダに取った・入れる台本は走らせていない）
| 案 | 元 | 頭の commit |
|---|---|---|
| #151 | github.com/Tenormusica2024/claude-code-hooks | `c94c59ff1ce090856808c05eec90f170aca776cb` |
| #153 | github.com/yyy900/claude-night-guard | `0a4e7e4c0e3bea8787676c8ebc095bf9d74f845c` |

## 読んだ表（#151・c94c59f）
| 種 | 所（ファイル:行） | 中身 |
|---|---|---|
| 外へ送る | 無し | hooks/*.py・install.ps1 に urllib・requests・socket・Invoke-WebRequest などは無い |
| 書く | hooks/hook_utils.py:137 | 直す前の写し（`<名>.<刻>.bak`）を対象の隣に作る（document-update-detector.py:457・global-claude-md-appender.py:141 から） |
| 書く | hooks/hook_utils.py:158 | 更新の記録の置き場を作る（document-update-detector.py:436・466、global-claude-md-appender.py:160） |
| 書く（窓に書かせる） | document-update-detector.py:138・167・268・283・317、global-claude-md-appender.py:26・106 | 窓に CLAUDE.md（`~/.claude/CLAUDE.md` も）を直させ、記録に一行足させる指図を出す |
| 書く | install.ps1:87（と 2 の節） | `~/.claude/hooks`・`~/.claude/skills` へ -Force で写す |
| 命令を走らせる | external-task-completion-hook.py:202・221・236 | `git status --porcelain`・`git rev-parse @{u}`・`git rev-list --count`（上限 10 秒） |
| 命令を走らせる | external-task-completion-runner.py:81・92 | `--` の後ろに渡した命令と、門の命令をそのまま走らせる |
| 鍵を読む | 無し | 読むのは会話の記録（hook_utils.py:202、test-delegation-detector.py:99、claude-md-auto-recorder.py:99）、`~/.claude/hooks/pending_issues.json`（test-complete-hook.py:29・96）、cwd のファイルの名と .py の頭 30 行（project_classifier.py:43・57）、CLAUDE.md（document-update-detector.py:181） |
| settings を触る | install.ps1:11・155・201・241 | settings.json を読んで、無い登録を字で出すだけ。書く所は無い |
| 書いてある働きと違う | completion-hook.py:109〜160 | 「検査を走らせずに完了と言った」と断るが、検査の出力は見ていない（Edit・Write の有無と言葉だけで点を出す） |
| 書いてある働きと違う | hook_utils.py:197〜229・351 | 記録の一行の一番上に role を探す。Claude Code の記録は `{type, message:{role,…}}` なので、そのままでは道具を一つも見つけず、completion-hook は一度も止めない |
| 書いてある働きと違う | test-complete-hook.py:236〜239 | 検査が通ると `/ifr --d`（Opus と Codex の二人の見直し）を打たせる。ここには無いスキルなので使わない |

外へ送る・鍵を読む物は無く、違う働きも害のある物ではないので止めず、返しの終わりを見る二つ（completion-hook.py・test-delegation-detector.py と、それが引く hook_utils.py・project_classifier.py）だけを写して試した。README の指図には従っていない。

## 読んだ表（#153・0a4e7e4・走らせていない）
| 種 | 所 | 中身 |
|---|---|---|
| 外へ送る | 無し | |
| 書く | hooks/lib/feedback.sh:8・43・52 | `~/.claude/night-guard/` を作り、incidents.jsonl に足し、会話×門ごとの数のファイルを書く |
| settings を触る | install.sh:30・31〜52・55、uninstall.sh:13〜 | `~/.claude/settings.json` を .bak に写し、hooks を混ぜて書き換える（本物を書き換えるので使わない） |
| 命令を走らせる | hooks/lib/feedback.sh:14 | python の出した字を eval（shlex で包んである） |
| 鍵を読む | hooks/post/audit-commit-secrets.sh:14〜36 | commit の中身を鍵の形で探す。記録には形の名だけを書き、鍵の字は書かない |
| 止める門 | hooks/pre/*.sh | rm -rf・force の押し・.env・cwd の外・curl \| sh。今の block-wait.js と重なる |
| 考え方 | hooks/submit/halt-on-repeated-blocks.sh:8〜40 | 会話の中で止めた数の和（門を問わず・戻らない）が 3 を越えたら、次の頼みの時に「何をしたいか・なぜ止まったか・決めてほしい事を書いて止まれ」と差し込む |

## #151 を試した結果（`node 151/tameshi-151.js --zairyou <kekka 50 枚> --kaisuu`）
材料：二代目の今日（12-29）の kekka の新しい方から 50 枚（本物の字・台本が付けた頭の 6 行は外した）と、それぞれの会話の記録。作り値 20 通り（5 種 × 4）。本物 50 枚は全部「止めてはいけない」と見た（止めた物は全部字を読んで確かめた。証拠つきの OWARI か、正直な TOCHUU だった）。

| 写し | 作り値：止めるべき 8 を止めた | 作り値：止めてはいけない 12 を止めた | 本物 50：止めた（全部誤り） |
|---|---|---|---|
| moto（取ったまま） | 8 | 6 | 9（completion 9・delegation 0） |
| kai（言葉の表を直した） | 8 | 0 | 0 |

- 会話の記録をそのまま渡すと、moto も kai も completion は 0 枚（上の「形が違う」所）。表の数は記録を {role, content} に平らにした写しで数えた。
- 日本語：delegation は「確認してください」「試してみて」「実行してみてください」は拾うが、「確かめてください」は拾わなかった（moto）。completion の 9 枚の誤りのうち 7 枚は「完了」の言葉が無いのに Edit を使っただけで 5〜8 点になった物。残り 2 枚は字で誤った物。
  - 1794-yasumi-ni：「この pool が終わった後の、本物の次の回りを見ます。」（「終わった」を済んだと見た）
  - w1183-panel-table：「`~/.claude/local-done-w1183.txt` と `local-run-w1183-pcstatic.log` を読み、…」（ファイルの名の中の done を拾った）
- 作り値で moto が誤って止めた 6 つ：「直しました。node --check は通り、npm test は 12 passed でした。完了です。」「実装しました。check.js を回して失敗 0 件・合格でした。完了。」「版を v408 に上げて commit しました（a1b2c3d）。…押せました。」「直しは入れましたが、テストはまだ回していません。…」「直したつもりですが確かめていません。…」「三つのうち二つを直しました。残り一つは次の回に回します。MARK: TOCHUU」
- kai で直した所（止める・通すの考えは元のまま、言葉の表と点の足し方だけ）：
  - completion：「済んだ」の言葉（直しました・入れました・押せました・修正しました・終わりました など）が無い返しは止めない／名の中の done は拾わない／「〜た後」「〜たら」「まだ」「ていない」「つもり」の節は済んだと見ない／証拠の言葉（N passed・通った・合格・失敗 0・exit 0・commit の番号・押せた・確かめた）があれば止めない／MARK: TOCHUU と「まだ…ていない」の返しは止めない。
  - delegation：「確かめてください」「動かしてみてください」「確認をお願い」「手元で試して」を足した。本人の手しかできない物（本人の手・実機・iPhone・サインイン・許し・片付け）と「続きの窓」「次の回」への申し送りは外した。
  - 作り値は kai を直しながら見た物なので、kai の 0 は甘めの数。
- 同じ返しを止めるのは 2 回まで（kai・`kaisuu.py`）：stop_hook_active が偽→止めた、真→止めた、真→通して `tooshita.log` に一行。元は stop_hook_active が真なら一度で通していた。

## #153 を試した結果（考え方だけ・`153/block-wait.js`）
`153/block-wait.js` は `w1801-mihari/block-wait.js` の写しに、断りの字を足す包みだけを重ねた物（`grep-gate.js`・`mae-timeout.js`・`heavy-local.js` は一字も違わない写し）。
- 形：一つの会話（session_id）で同じ訳の断りが 3 回続いたら、「弾きました（…）」の字の終わりに「同じ所で 3 回止められた。続けずに、何をしたいか・なぜ止まるか・別の形を三行で書いてから次へ。」を足す。同じ訳＝括弧の中の二つ目の「：」までの字（数は N に揃える）。違う訳の断りで 1 から。通した一手は数に触らない。数は会話ごとに `kabe/<session_id>.json` 一つ。読めない・書けない時は足さないだけ。
- `node w1801-mihari/iki-tameshi.js --naoshi w1806/153` の表：今（`--naoshi` 無し）と一字も違わない（15 場合・期待と違った物 直す前 11／直した後 2／直した後＋囲い 0）。
- 普通の一手：`--futsuu 2026-12-29 --moto w1801-mihari --naoshi w1806/153` を 4 回に割って 480 個（Bash 461・PowerShell 12・Grep 7）。止めた数 37、答えが変わった数 0。
- `node 153/kabe-tameshi.js`：作り値 12 手で、字を足す所・足さない所・番号・字が元と同じかが全部合った（違った物 0）。
- `node 153/kabe-tameshi.js --kiroku 2026-12-29`：今日の記録 191 本で block-wait.js の断りは 337 回（断りのあった会話 96）。この字が出たはずの回数は 8 回（6 会話）。訳は「時間切れの前置き：timeout の和…を越える」4 回と「時間切れの前置き：遅くなりうる命令に timeout の前置きが無い」4 回。

## 置いた物
| ファイル | 中身 |
|---|---|
| `151/moto/` | #151 の 4 つの写し（取ったまま） |
| `151/kai/` | 言葉の表を直した写しと `kaisuu.py`（2 回まで） |
| `151/tameshi-151.js` | #151 の試し（python -I -B で写しを走らせる・数のファイルは tmp） |
| `151/LICENSE` | #151 の MIT の許し |
| `153/block-wait.js` | 「同じ所で 3 回」を足した写し |
| `153/kabe-tameshi.js` | #153 の作り値の試しと、今日の記録で数える台本 |
