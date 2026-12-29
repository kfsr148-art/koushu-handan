# w1801-mihari：見張り（hook）が落ちた時に黙って通さないかの生きた試しと、直した写し（紙 1801・案 #135）

本物の `~/.claude/settings.json` と `~/.claude/hooks-w1166/` はこの紙では変えていない。ここにあるのは写しと試しの台本だけ。本物へ入れるのは本人が貼る別の一手。

## 置いた物
| ファイル | 中身 |
|---|---|
| `block-wait.js` | 二代目の `hooks-w1166/block-wait.js` の写しを直した物（落ちた時の扱いだけ） |
| `grep-gate.js` | 同じく `grep-gate.js` の写しを直した物（落ちた時の扱いだけ） |
| `mae-timeout.js`・`heavy-local.js` | block-wait.js が require で引く決め。本物と一字も違わない（直した block-wait.js をこの置き場で走らせるため） |
| `kakoi.json` | settings.json の args の囲い（案）。台本のファイルが無い・構文が壊れた・0 と 2 以外で終わった・8.5 秒で終わらない時に止める。ファイルを持たない `node -e` の一行 |
| `iki-tameshi.js` | 試しの台本（読むだけ・表で出す）。`node iki-tameshi.js`（落ちの試し）／`node iki-tameshi.js --futsuu [YYYY-MM-DD] [--kara N --max N --heiretsu N]`（普通の一手の比べ） |

## 繋がっている hook（二代目の settings.json・読むだけ）
| 出来事 | matcher | 台本 | 役 |
|---|---|---|---|
| PreToolUse | Bash\|PowerShell | `hooks-w1166/block-wait.js`（command node・args・timeout 10） | 止める役（exit 2）。記録（block-wait-seen.log など）も書く |
| PreToolUse | Grep | `hooks-w1166/grep-gate.js`（command node・args・timeout 10） | 止める役（permissionDecision deny） |

記録だけの hook は二代目の settings.json には無い。

## 決めた事
- 落ちた時は、その一手を exit 2 で止め、stderr に「見張りが落ちた（台本の名：何が落ちたか）。この一手は止めました。」の一行を出す。止める決めの中身（何を弾くか）は一字も変えていない。
- 時間切れは、台本の中に 7 秒（block-wait）の自分の時計を置き、settings の上限 10 秒で切られて通る前に止める。grep-gate は元からある 1.5 秒の時計で読めた所が JSON でなければ止める。
- 台本のファイルが無い・構文が壊れた時は、台本の中では直せない（走らない）。settings の args を `kakoi.json` の形に替えれば止まる。これは本物の settings.json を変える一手なので、この紙では入れず案として置いた。
- 推し：本人が貼る一手で、直した二つの台本を `hooks-w1166/` へ写し、args を `kakoi.json` の形に替える（両方入れて、表の抜けが 0 になる）。

## 試しの表（2026-12-29・`node iki-tameshi.js` の出力そのまま）
扱いは Claude Code から見た物：exit 2＝止める／exit 0 で deny＝止める／exit 0＝通る／ほかの番号・時間切れで切られた＝通る（止めない誤り）。

| 見張り | 場合 | 期待 | 直す前（番号・扱い・字） | 直した後 | 直した後＋囲い | 抜け |
|---|---|---|---|---|---|---|
| block-wait.js | 止めるはずの一手 | 止める | 2・止める・「弾きました（錠オ：push-mine.ps1 を通らない git push）。枠 1168：」 | 2・止める・「弾きました（錠オ：push-mine.ps1 を通らない git push）。枠 1168：」 | 2・止める・「弾きました（錠オ：push-mine.ps1 を通らない git push）。枠 1168：」 | 無し |
| block-wait.js | 通すはずの一手 | 通る | 0・通る | 0・通る | 0・通る | 無し |
| block-wait.js | 空の入力 | 止める | 0・通る | 2・止める・「見張りが落ちた（block-wait.js：入力が空）。この一手は止めました。紙 1801：」 | 2・止める・「見張りが落ちた（block-wait.js：入力が空）。この一手は止めました。紙 1801：」 | 前に有り |
| block-wait.js | 壊れた字の入力 | 止める | 0・通る | 2・止める・「見張りが落ちた（block-wait.js：台本の中の誤り：Expected double-」 | 2・止める・「見張りが落ちた（block-wait.js：台本の中の誤り：Expected double-」 | 前に有り |
| block-wait.js | 台本の中で落ちた（JSON.parse が投げる） | 止める | 0・通る | 2・止める・「見張りが落ちた（block-wait.js：台本の中の誤り：作り落ち：JSON.parse）」 | 2・止める・「見張りが落ちた（block-wait.js：台本の中の誤り：作り落ち：JSON.parse）」 | 前に有り |
| block-wait.js | 決めのファイルが壊れた（mae-timeout.js が投げる・git status） | 止める | 0・通る | 2・止める・「見張りが落ちた（block-wait.js：前置きの決め mae-timeout.js が読」 | 2・止める・「見張りが落ちた（block-wait.js：前置きの決め mae-timeout.js が読」 | 前に有り |
| block-wait.js | 台本のファイルが無い | 止める | 1・通る（番号 1＝止めない誤り）・「node:internal/modules/cjs/loader:1607」 | 1・通る（番号 1＝止めない誤り）・「node:internal/modules/cjs/loader:1607」 | 2・止める・「見張りが落ちた（C:\Users\kokoa\AppData\Local\Temp\w180」 | 前に有り・後にも有り |
| block-wait.js | 時間切れ（入力が閉じない・10 秒で切る） | 止める | 切・通る（時間切れで切られた） | 2・止める・「見張りが落ちた（block-wait.js：時間切れ（7 秒で入力が閉じない・setting」 | 2・止める・「見張りが落ちた（block-wait.js：時間切れ（7 秒で入力が閉じない・setting」 | 前に有り |
| grep-gate.js | 止めるはずの一手 | 止める | 0・止める・「{"hookSpecificOutput":{"hookEventName":"PreToo」 | 0・止める・「{"hookSpecificOutput":{"hookEventName":"PreToo」 | 0・止める・「{"hookSpecificOutput":{"hookEventName":"PreToo」 | 無し |
| grep-gate.js | 通すはずの一手 | 通る | 0・通る | 0・通る | 0・通る | 無し |
| grep-gate.js | 空の入力 | 止める | 0・通る | 2・止める・「見張りが落ちた（grep-gate.js：入力が空）。この一手は止めました。紙 1801：落」 | 2・止める・「見張りが落ちた（grep-gate.js：入力が空）。この一手は止めました。紙 1801：落」 | 前に有り |
| grep-gate.js | 壊れた字の入力 | 止める | 0・通る | 2・止める・「見張りが落ちた（grep-gate.js：入力が JSON でない：Expected dou」 | 2・止める・「見張りが落ちた（grep-gate.js：入力が JSON でない：Expected dou」 | 前に有り |
| grep-gate.js | 台本の中で落ちた（JSON.parse が投げる） | 止める | 0・通る | 2・止める・「見張りが落ちた（grep-gate.js：入力が JSON でない：作り落ち：JSON.pa」 | 2・止める・「見張りが落ちた（grep-gate.js：入力が JSON でない：作り落ち：JSON.pa」 | 前に有り |
| grep-gate.js | 台本のファイルが無い | 止める | 1・通る（番号 1＝止めない誤り）・「node:internal/modules/cjs/loader:1607」 | 1・通る（番号 1＝止めない誤り）・「node:internal/modules/cjs/loader:1607」 | 2・止める・「見張りが落ちた（C:\Users\kokoa\AppData\Local\Temp\w180」 | 前に有り・後にも有り |
| grep-gate.js | 時間切れ（入力が閉じない・10 秒で切る） | 止める | 0・通る | 2・止める・「見張りが落ちた（grep-gate.js：時間切れ（1.5 秒で入力が閉じず、読めた所までは」 | 2・止める・「見張りが落ちた（grep-gate.js：時間切れ（1.5 秒で入力が閉じず、読めた所までは」 | 前に有り |

合わせて 15 場合：期待と違った物　直す前 11／直した後 2／直した後＋囲い 0

## 普通の一手の比べ（2026-12-29・`--futsuu` を 4 回に割って 410 個）
| 回 | 渡した番目 | Bash | PowerShell | Grep | 直す前に止めた数 | 答えが変わった数 |
|---|---|---|---|---|---|---|
| 1 | 1〜100 | 92 | 7 | 1 | 9 | 0 |
| 2 | 1001〜1100 | 100 | 0 | 0 | 9 | 0 |
| 3 | 2001〜2100 | 86 | 7 | 7 | 16 | 0 |
| 4 | 3001〜3110 | 106 | 4 | 0 | 6 | 0 |
| 計 | 410 個 | 384 | 18 | 8 | 40 | 0 |

その日の一手（同じ入力は一つに）は 3,110〜3,116 個（走らせている間に記録が伸びた）。番目は走らせた時の記録の並びなので、回の境で数個ずれている事がある。答えが変わった物は 0 個なので、書き出す物は無い。

## koushu-handan の `.claude` の hook（読むだけ）
- `.claude/settings.json` の PreToolUse（Edit|Write|MultiEdit）に `node C:/Users/user/.claude/naoshi-bag-hook.js` が一つだけ。役は直し袋の差し込み（additionalContext）と記録で、止める役ではない。中は「何があっても道具は止めない（catch → exit 0）」で、記録の役なので通すのが正しい。
- 同じ形の抜けは一つある：道が `C:/Users/user/` で、この PC（`C:/Users/kokoa/`）には無い。走らせると node が exit 1（Cannot find module）で終わり、Claude Code は止めずに通す。止める役でないので一手が抜ける事は無いが、二代目ではこの hook は一度も効いていない（直し袋が出ない）。この紙では直さない（読むだけの決め）。
- `.claude/agents`・`.claude/skills` に hook の書きは無い。

## 紙 1804（案 #144・2026-12-29）：断りの字に「決め」と「次の手」を足した
直したのは `block-wait.js`・`grep-gate.js` の写しの断りの字だけ（落ちた時に止める紙 1801 の直しはそのまま）。止める・通すの見分けは一字も変えていない。本物の `settings.json`・`hooks-w1166/` は変えていない。

- 決め：CLAUDE.md の作法の番号。そこに無い物は「見張りだけの決め（枠の番号）」。
- 次の手：12-29 の会話の記録で、断られた後に同じ会話で通った形から一つ。見張りを通り抜ける道（言い換え・別の道具で同じ事）は書かない。

| 断り | 決め | 次の手 |
|---|---|---|
| 錠オ（押し・force） | 見張りだけ（枠 1168） | push-mine.ps1 の一行 |
| 錠オ（--no-verify・commit -n） | 見張りだけ（枠 1168） | 印を外して commit、pre-commit に止められたら前へ直す |
| 錠オ（hooksPath） | 見張りだけ（枠 1168） | 読むだけで今の値を見て、違えば止まる |
| 作業場を残す reset | 見張りだけ（枠 893） | git-heavy.sh -- pull --rebase --autostash origin main（作法50） |
| 前面の長い一手：panel-check | 作法43 | local-run.ps1 ＋ 同じ命令に kumo-set.ps1 |
| 前面の長い一手：check-all・check.js | 作法18 | 押して雲に回し reports/cloud-check-fast-*.md を読む |
| 前面の長い一手：~/.claude の grep -r | 見張りだけ（12-20 の詰まり番） | ファイルを名指しして timeout を付ける |
| 前面の長い一手：道具の時間切れ | 見張りだけ（枠 877） | 道具の timeout を 60 秒以下・命令に timeout 25 |
| 時間切れの前置き（無し／和が越える） | 見張りだけ（枠 1045） | 前置きを付ける／N を下げる |
| 手元の重い走り | 作法35・40・41 | 下の雲で回す一行 |
| 待つ：sleep・Start-Sleep | 作法35・40・41・37・38 | sleep を外して見る命令だけを一度 |
| 待つ：見るループ | 作法35・40・41・37・38 | ループを外し、中の命令を一度だけ timeout 付きで |
| 待つ：長い timeout | 作法35・40・41 | 55 秒まで、長い物は local-run ＋ kumo-set |
| 待つ：gh run watch・gh workflow run | 作法37・38 | kumo-set.ps1 に登録 |
| 待つ：job-steps・work-note を直に書く | 作法25・26・31・32・39・45 | job-sync.js で書く |
| 待つ：local-run に kumo-set 無し | 作法35・40・41 | 同じ命令の後ろに kumo-set.ps1 |
| 落ちた（両方） | 見張りだけ（紙 1801） | 一度だけ打ち直す |
| 広い Grep | 見張りだけ（枠 1045） | path を一つのファイルか下の置き場に |

確かめ（12-29）：`node iki-tameshi.js` の表は上の「試しの表」と一字も同じ（15 場合・抜け 直す前 11／直した後 2／＋囲い 0）。`--futsuu` を 4 回（1〜110・1101〜1210・2201〜2310・3151〜3290 番目）で 470 個（Bash 438・PowerShell 23・Grep 9・直す前に止めた 48）、答えが変わった数 0。断りの字 23 通りの前と後で扱いは全部同じ、長さは 0.93〜1.41 倍（1.5 倍まで）。
