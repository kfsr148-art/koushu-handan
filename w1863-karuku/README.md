# w1863-karuku：二代目の仕事で、使わない道具の説明を読ませない（紙 1863・写しを作って試すまで）

本物の `~/.claude`（nidaime-shigoto.ps1・settings.json・.claude.json・hook・見張り）は**この紙では一字も触っていない**。窓（本人の画面）の設定もそのまま。
入れるのは、紙 1835 の ireru18（11 時に貼った物）が入ったのを見てから、別の紙で `ireru-1863.ps1 -Do` を走らせて行う（1855 の直しも一度に入る）。

## 確かめた旗（claude 2.1.358・`claude --help` と公式の頁）
| 候補 | 何が消えるか（この機で実際に走らせて見た） | 使うか |
|---|---|---|
| `--strict-mcp-config` | claude.ai のつなぎ 5 つ（GitHub・Docs・Drive・Gmail・Calendar）と `mcp__claude-code-remote__list_events`。init の mcp_servers 5→0 | 使う（MCP の行が無い紙だけ） |
| 環境 `ENABLE_CLAUDEAI_MCP_SERVERS=false` | claude.ai のつなぎ 5 つ（remote の一つは残る）。頁：env-vars の表「Set to `false` to stop Claude Code from fetching claude.ai MCP servers」 | 使う（同じ紙だけ・その claude の手番だけの環境。旗が将来つなぎを残すようになっても切れる側に倒す） |
| `--settings <file>` で `{"syncClaudeAiSkills":false}` | claude.ai から同期した skill（`anthropic-skills:*`）15 個だけ。自前（caveman・deepdive・imozuru・kiji-wake・yume）と置き場の skill（hashi・mawashi・koushu-handan-dev）は残る。skills 43→28 | 使う（全部の紙）。仕事の部屋に `karuku-settings.json` を書いて渡す |
| `skillOverrides` | 頁では「plugin の skill には効かない」。同期 skill に効くかは書かれていない | 使わない（上で足りた） |
| `--disable-slash-commands` | 全部の skill と命令 | 使わない（自前の skill も消える） |

- 同期の置き場 `~/.claude/skills/synced/…` は消えない（走らせた後も 15 個＋manifest のまま・見るだけで確かめた）。
- 紙の「16 個」はこの機の一覧で 15 個（`anthropic-skills:` の頭のもの）。

## 直した所（`ato/nidaime-shigoto.ps1`・元は main の `w1855-mita/ato/nidaime-shigoto.ps1` 9752fc0b…・違いは `sa-nidaime-shigoto.diff`）
- 字：9752fc0b… → **1844fac5865bb3d6…**（足し 20 行・置き替え 0・BOM 無し・LF・ASCII だけは元と同じ・構文の誤り 0）
1. 紙の頭（最初の `## ` より上・40 行まで）に `道具：MCP`（`- ` 付きも・半角の `:` も）の行が在るかを見る（`$mcpTsukau`）。台本は ASCII だけなので字は `\u9053\u5177`。
2. claude を起こす一行：行が無ければ `--strict-mcp-config` を足す。どの紙も `--settings <仕事の部屋>\karuku-settings.json`（`{"syncClaudeAiSkills":false}`）を足す。書けなければ足さずに記録に一行（前と同じ起こし方に倒れる）。
3. その claude の手番だけの環境：行が無ければ `ENABLE_CLAUDEAI_MCP_SERVERS=false`、在れば消す（働き手は紙ごとに別の手なので他の紙には残らない）。
4. 記録に `claude tools: mcp off|on (paper head asks), claude.ai skills off` を一行。
- 変えていない所：`-p --permission-mode auto --output-format text --add-dir <clone>`・`CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1`・決まりの字・見張り・切り・偽の claude の枝（`-FakeClaude` は今まで通り旗を受けない）。

## 減った量（同じ短い頼み `hakari-tanomi.txt` を前と後で 3 回ずつ・本物の `claude -p`・`hakari-run.sh`・数は `kekka-hakari.tsv`）
頼み＝「git を timeout 無しで一回打つ（hook が止める）」。要求ごとの読む量＝input＋cache_creation＋cache_read（stream-json の assistant の usage）。
| | 1 回目の要求 | 2 回目の要求（MCP がつながった後） |
|---|---|---|
| 前（今の起こし方）×3 | 37747・37747・37747 | 41889・41889・41889 |
| 後（1863 の旗）×3 | 33920・33920・33920 | 34266・34266・34266 |
| 差 | −3827（−10.1%） | −7623（−18.2%） |
- 前は 2 回目の要求から MCP の道具の名の一覧（つながりが済んだ分）が足されて +4142。後は +346 だけ。長い仕事では 2 回目以降の全部の要求で約 7.6k 減る。
- 1830-muda の見込み（MCP 約 4%＋skill 約 4%＝約 8%）は大きい紙の読む量に対する割合。この頼みは短いので割合は大きく出る。減った数（7.6k）は紙の長さに依らない。
- 旗を一つずつ当てた走り（iso-*）は別の短い頼み（「OK とだけ」）で一回ずつ・何が消えるかを見るためだけ（数は回ごとに揺れたので比べには使わない）。

## 三つの確かめ
| 見た事 | 結果 |
|---|---|
| 自前の skill が呼べる（後） | `Skill(caveman)` を呼び「呼べた・# caveman（作業中の字を短く）」。init の skills に hashi・mawashi・koushu-handan-dev も在る |
| hook が止める物を止める（後） | 3 回とも block-wait.js が git を弾いた。permissionMode は前も後も auto |
| MCP の行が在る紙では MCP が使える | 前の起こし方（＝行が在る紙の起こし方）で ToolSearch → `mcp__claude_ai_GitHub__list_tags` が答えを返した。後の旗では「使えない」 |

## 写しの家の試し（`tameshi-karuku.ps1 -Case <名>`・仮の Root・偽の枝・偽の列。結果は `kekka-tameshi.txt`・全部 OK）
| 名 | claude | 見た事 |
|---|---|---|
| nashi | 偽（kiroku.cmd） | 頭に行が無い → `--strict-mcp-config` と `--settings …karuku-settings.json`・環境 false |
| ari | 偽 | 頭に `- 道具：MCP` → strict 無し・`--settings` 有り・環境 空 |
| shita | 偽 | `道具：MCP` が `## ` の下 → nashi と同じ（頭だけを見る） |
| jitsu-nashi | 本物の `claude -p` 一回 | MCP=no・AISKILL=no・OWNSKILL=yes・HOOK=blocked（14 秒） |
| jitsu-ari | 本物の `claude -p` 一回 | MCP=yes・AISKILL=no・OWNSKILL=yes・HOOK=blocked（16 秒） |

## MCP が要る紙の分けと、過去 7 日の呼び（`mcp-kazoe.js ~/.claude/projects`・二代目の仕事の記録・12-30 12:2x に数えた）
- 「道具：MCP」の行が在る紙だけ今まで通り MCP を付けて起こす。行が無い紙・`gh` と git で足りる仕事は付けない。行を書くのは紙を書く側（一代目）。
- 過去 7 日の二代目の仕事の MCP の呼びは **10 回**（この紙の試しの 1 回は除く）。紙の「8 回」は 12-24 の 8 回（1830 を書いた時点）で、その後 12-30 01:30 に 1857 で 2 回増えた。
| 刻（UTC） | 紙 | 道具 | `gh` で済んだか |
|---|---|---|---|
| 12-24 14:14 | 0022-shitauke-tomari-shirabe | GitHub search_issues | 済む（`gh search issues --repo anthropics/claude-code`） |
| 12-24 14:16 ×2 | 同 | GitHub issue_read | 済む（`gh issue view N -R anthropics/claude-code`） |
| 12-24 14:48〜14:49 ×3 | 0023-parallel-shirabe | GitHub search_repositories | 済む（`gh search repos`） |
| 12-24 14:49・14:50 ×2 | 同 | GitHub get_file_contents（他人の公開の置き場の一覧） | 済む（`gh api repos/<o>/<r>/contents/`） |
| 12-30 01:30 ×2 | 1857-mimi-tateru-4 | GitHub get_file_contents（koushu-state の枝 nidaime の kekka） | 済む（`gh api repos/<o>/koushu-state/contents/kekka/…?ref=nidaime`） |
- 10 回とも `gh` で済む（Docs の MCP は 0 回）。

## 入れる手順（ireru18 の後・別の紙で・`ireru-1863.ps1`）
入れる前の本物が次のどちらかの時だけ入れる（それ以外・回りが走っている間は何もしない）。
- A（1855 も 1863 もまだ）：shigoto ef206a0f…・iki ce41cd69… → 二つとも入れる（1844fac5… / 962854a4…）
- B（1855 だけ入っている）：shigoto 9752fc0b…・iki 962854a4… → shigoto だけ入れる
1. `powershell -NoProfile -ExecutionPolicy Bypass -File w1863-karuku/ireru-1863.ps1` … 見るだけ。
2. `… -Do` … `~/.claude/backup-w1863-<yyyyMMddHHmm>\` に二つの控え（控えの字を確かめてから）→ 入れる → 字と構文を確かめ、違えばその場で二つとも控えから戻す。
3. `… -Modosu <控えの所>` … 本物が入れた字で、控えが A か B の時だけ二つとも戻す。
- 仮の Root で 8 通りを確かめた（`tameshi-ireru.sh`）：見る／A に入れる／二度目は「もう入っている」／戻す（A の字に戻った）／B に入れる（iki はそのまま）／一つだけ違えば何もしない／回りが走っていれば何もしない（exit 2）／本物の ~/.claude を見るだけ（今は d03b0518… / ce41cd69… なので「A でも B でもない：何もしない」）。
- 入れた後に見る所：二代目の記録に `claude tools: mcp off, claude.ai skills off` が紙ごとに出る事、仕事の部屋に `karuku-settings.json` が在る事。
- 改行：w1855 と同じ。commit に入った字は LF。CRLF で取り出した ato/ は字が変わるので ireru-1863.ps1 は「ato の字が決めた字と違う：何もしない」で止まる。

## 置いた物
| ファイル | 中身 |
|---|---|
| `moto/nidaime-shigoto.ps1` | 元（w1855-mita/ato と同じ字 9752fc0b…） |
| `ato/nidaime-shigoto.ps1`・`ato/nidaime-iki.ps1` | 直した shigoto（1844fac5…）と、1855 の iki（962854a4…・w1855-mita/ato の写し） |
| `sa-nidaime-shigoto.diff` | 前と後の違い |
| `tameshi-karuku.ps1` | 写しの家の試し 5 件 |
| `tameshi-ireru.sh` | ireru-1863.ps1 の 8 通り |
| `kekka-tameshi.txt` | 試しの出力 |
| `hakari-run.sh`・`hakari-tanomi.txt`・`hakari-yomu.js`・`kekka-hakari.tsv` | 前と後の比べの起こし方・頼み・数え方・数 |
| `mcp-kazoe.js` | 過去 7 日の MCP の呼びを数える台本 |
| `ireru-1863.ps1` | 入れる手順（見る・-Do・-Modosu） |
