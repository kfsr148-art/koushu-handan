# w1862-subtract：一度も働いていない決め・見張りを数える（紙 1862・二台目）

数えて並べるだけです。何も外していません。消していませんし、書き換えてもいません。外すかどうかは本人が決めます。
会話の中身・鍵は書いていません。名前と数だけです。

## 元
- https://github.com/OpenScribbler/subtract　commit `9f8648949bfdd190e5bb7ab7711358225240f84a`（2026-08-21・MIT・`LICENSE-subtract.txt`）
- 全 10 本（約 35KB）を読みました。SKILL.md・GATES.md・references 3 本・scripts/mine-usage.sh・README・LICENSE・.claude-plugin 2 本です。
- 外へ送る所：無し。台本は読んで数えるだけで、網に出る所はありません。
- 書き換える所：無し。台本は何も書きません。SKILL.md も「読むだけ」を決まりにしています。
- 元の頁に在る指示（`/plugin marketplace add`・`~/.claude/skills/` への写し）には従っていません。入れていません。

## Git Bash で動くか（写しで試して直した所）
元の台本は Git Bash で終了 0 で走りました。ただし、この機では次の 5 か所が黙って違う数を出しました。直したのは写し（`mine-usage.sh`）だけです。差分は `mine-usage.diff` に置きました。

| # | 元の振る舞い | この機での害 | 写しでの直し |
|---|---|---|---|
| 1 | `command -v python3` だけで python が在ると見る | `python3` は Microsoft Store の置き物です。「Python」とだけ出して終わり、フックの節が黙って空になります | 本当に動くか（`-c 'import json'`）を確かめて、python3・python・py の順に探します。無ければ node で読みます |
| 2 | MCP を `"name":"mcp__…"` で数える | 道具の定義（毎回の会話に載る一覧）まで数えてしまいます。呼び 0 回の Claude_Docs が 3087 回、claude-artifacts が 105 回と出ました | `"type":"tool_use"` の物だけを数えます。「会話に載っただけの MCP」は別の行に分けて出します |
| 3 | 記録を `-maxdepth 2` で探す | 下請けの記録（`<会話>/subagents/*.jsonl`、1942 本のうち 686 本）が入りません | `-maxdepth 4` に広げました |
| 4 | 下請けの型を、どこに在っても `"subagent_type"` で数える | 型を書かない呼び（45 回）が数に出ません | Agent・Task の一手だけを見ます。型の無い呼びは「(no type given)」で数えます |
| 5 | フックが働いた跡を数えない | 登録の数しか出ません | 新しい節を足しました。道具の返りの頭に在る `hook error: [...]`（止め）と、`hook_*` の印を数えます |

直した写しは、8 日分（全部の記録）を 26 秒で終了 0 で通りました。数は下の node の道具と次のとおり合いました。
- Skill：3 回で同じでした。
- MCP：11 回で同じでした。道具ごとの 4・3・2・1・1 も同じでした。
- 下請け：web-fetch 309・general-purpose 299・型無し 45・Explore 20 で同じでした。
- 止め：block-wait.js 903・grep-gate 26 で同じでした。

元の台本は、多くの grep で 894MB を何度も読みます。そのため、表を作る数えは一度読みの `hataraki.js`（node）でしました。台本で 2 つ以上の数を別の道で数え直すという GATES の決まりは、上の突き合わせで満たしています。

## 数えた記録
- **記録の本数：** 1942 本です。上の段が 1256 本、下請けが 686 本です。
- **行の数：** 186244 行で、読めなかった行は 0 です。
- **期間：** 2026-12-23T23:41Z から 2026-12-30T05:33Z です。この機に残っている記録は約 7 日分なので、「0 回」は「この 7 日で 0 回」という意味です。
- **道具の呼び：** Bash は 13371 回、PowerShell は 811 回です。Grep は 316 回、Edit・Write は 1553 回です。
- **フックの跡：** 黙って通ったフックは記録に跡を残しません。記録に残るのは、止めた時と、何かを出した時だけです。そのため、フック自身の控えも見ました。

## 1839（10 個の決め）と合うか
1839 と同じ組の記録で数え直しました。組は、上の段の記録のうち名前に 1839 を含まない物で、1839 の commit より前に生まれた物です。行も、その刻より前の物だけを数えました。

| 数えた物 | 1839（`w1839/kiroku-kazu.json`） | 今回 | 合うか |
|---|---|---|---|
| 記録の本数 | 1016 | 1016 | 合う |
| K09 check-all の字の在る一手 | 13 | 13 | 合う |
| K09 の破り（node で回した） | 1 | 1 | 合う |
| K06 許しで断られた一手 | 4 | 4 | 合う（初めは 215 と出た。is_error の返りだけに絞る 1839 の式に合わせて直した） |
| 試しの決め書きの読み込み（有り・抜き） | 120 回 | 120 回（ほかに先の通しが 4 回） | 合う |

K01〜K04・K07・K08・K10・K11 の破りは数え直していません。どれも返事の字を目安で読む式で、1839 の式を写すだけになり、別の道の確かめにならないためです。

## 表：働いた回数・最後の日・一回の秒（7 日分）
一回の秒は中央値です。道具は、一手から返りまでの秒です。フックは、写しを作り値で 10 回走らせた時の 1 回あたりの秒です。node を起こすだけで 0.18 秒かかります。

### フック・門
| 物 | 登録の所 | 働いた回数 | 最後の日 | 一回の秒 | 止めた回数 |
|---|---|---|---|---|---|
| block-wait.js（Bash・PowerShell の前） | ~/.claude/settings.json | 10526 回（自分の控え・12-28 22:49 から） | 12-30 | 0.20 | 記録で 903 回・控えで 880 回。ほかに時間切れ 3 回（10.8 秒） |
| grep-gate.js（Grep の前） | ~/.claude/settings.json | 316 回（Grep の呼び。控えは無い） | 12-30 | 0.22 | 26 回 |
| naoshi-bag-hook.js（Edit・Write の前） | koushu-handan/.claude/settings.json | **0 回** | – | 0.28（写し） | 0 回 |
| .githooks/pre-commit | core.hooksPath | 81 回（この機の commit・reflog・12-28 から） | 12-30 | 量っていない | 数えていない |
| .githooks/pre-push と secret-gate.js | core.hooksPath・push-mine.ps1 | secret-gate は 158 回（--hook 75・--unpushed 83）。ほかに err 9 | 12-30 | 量っていない | **秘密を見つけた回数は 0** |

### 技能（Skill の呼び＋本人の `/` の打ち込み）
| 技能 | 所 | 回数 | 最後の日 |
|---|---|---|---|
| caveman | ~/.claude/skills | 1 | 12-30 |
| deepdive | ~/.claude/skills | **0** | – |
| imozuru | ~/.claude/skills | **0** | – |
| kiji-wake | ~/.claude/skills | **0** | – |
| yume | ~/.claude/skills | **0**（予定表の ClaudeYume は止めてある。前に走ったのは 12-24 08:20 で、記録の期間より前） | – |
| hashi | koushu-handan/.claude/skills | 1 | 12-29 |
| mawashi | koushu-handan/.claude/skills | 1 | 12-29 |
| koushu-handan-dev | koushu-handan/.claude/skills | **0** | – |
| claude.ai から同期した 15 個（docs・pdf・xlsx など） | ~/.claude/skills/synced | **すべて 0** | – |
| `/` の打ち込み | history.jsonl（20 行） | /remote-control が 1 回だけ | – |

### 下請け（Agent の呼び）
| 型 | 回数 | 最後の日 | 一回の秒 |
|---|---|---|---|
| web-fetch | 309 | 12-30 | 27.9 |
| general-purpose | 299 | 12-30 | 6.2 |
| 型の無い呼び | 45 | 12-30 | 4.0 |
| Explore | 20 | 12-29 | 7.5 |
| shireitou・hataraki-1・hataraki-2・hataraki-3・uradori（koushu-handan/.claude/agents） | **すべて 0** | – | – |

### MCP
| つなぎ先 | 呼び | 最後の日 | 一回の秒 |
|---|---|---|---|
| claude_ai_GitHub | 11 回（get_file_contents 4・search_repositories 3・issue_read 2・search_issues 1・list_tags 1） | 12-30 | 3.8 |
| claude_ai_Claude_Docs | **0 回**（毎回の会話に道具の定義が載っている） | – | – |
| claude-artifacts | **0 回**（会話に載っている） | – | – |
| claude-code-remote | **0 回** | – | – |
| claude.ai Gmail・Google Calendar・Google Drive | **0 回**（つなぎの許しが無い） | – | – |

### 決めのファイル（記録の `instructions`・`nested_memory` の印）
| ファイル | 読み込まれた回数 | 最後の日 |
|---|---|---|
| koushu-handan/CLAUDE.md | 17 | 12-30 |
| 写しの CLAUDE.md（紙の写しの中の kh/CLAUDE.md） | 2 | 12-29 |
| .claude/rules/hontai.md・serifu.md | 本体では 0。紙の写しの中では各 2 | 12-29 |
| .claude/rules/kensa.md・koe.md・panel.md・sozai.md | **0** | – |
| memory/MEMORY.md（koushu-handan の記憶） | 1 | 12-29 |
| ~/.claude/CLAUDE.md | 在りません | – |

数をすべて並べた物は `hyou.tsv` です。1839 の試しの 124 行は除き、名前と数だけを載せました。

## 一度も働いていない物の分け（数えた 7 日で 0 回の物）
| 物 | 分け | 訳 |
|---|---|---|
| secret-gate.js の「見つけた」 | **起きていないだけの守り** | 158 回走って、158 回とも秘密は 0 でした。働いて「無い」と言い続けている形で、0 は守れている証です（subtract の決まり 4 と同じ考え） |
| block-wait.js の時間切れ・grep-gate の止めのうち、まだ出ていない形 | **起きていないだけの守り** | 門そのものは毎回働いています（10526 回・止め 903 回・26 回） |
| .claude/rules/kensa.md・koe.md・panel.md・sozai.md | **起きていないだけ（守りの決め）** | `paths:` に合うファイルを読んだ時だけ読み込まれる形です。紙は nidaime-jobs から走るので、本体の rules は 7 日で一度も読み込まれていません。検査・声・画面・素材を触る紙が来れば働く物で、要らない物ではありません。ただし今の走らせ方では届いていない、という事も分かりました |
| naoshi-bag-hook.js | **要らない（この機では）**。要るなら道を直す | 登録の道が `C:/Users/user/.claude/…`（一台目の道）になっていて、この機には在りません。この機の物は `~/.claude/naoshi-bag-hook.js` に在ります。koushu-handan で Edit・Write は 555 回ありましたが、控え（edit-times.tsv・naoshi-bag-seen.json）は一度もできていません。消える押しや秘密を止める門ではなく、直しの思い出させなので、守りには入りません |
| uradori（下請け） | **起きていないだけの守り（ただし呼ばれないと働かない形）** | 「済み」の前に確かめる役です。7 日で 0 回でした。自動では動かないので、守りとしても今は効いていません。紙 1861 の Stop の hook の下書きと役が重なります |
| deepdive（技能） | **起きていないだけの守り（同上）** | 「読んだ・済み」の字の前の確かめです。0 回でした。uradori と同じで、呼ばれた時だけ働きます |
| shireitou・hataraki-1〜3（下請け） | **要らない** | 枠 553 の割り振りの仕組みです。0 回でした。下請けは general-purpose・web-fetch・Explore・型無しで 673 回呼ばれていて、この 4 つは一度も選ばれていません |
| imozuru（技能） | **要らない寄り**（出番はあるのに呼ばれていない） | 7 日で WebFetch 3378 回・WebSearch 1185 回の調べがありましたが、技能は 0 回でした。守りではありません。要るなら、呼ばれる書き方に直す事になります |
| kiji-wake（技能） | **起きていないだけ（守りではない）** | 本人が記事を貼った時だけの手順です。この 7 日の記録には、本人の打ち込みが /remote-control の 1 行しかありません |
| yume（技能） | **起きていないだけ（止めてある）** | 予定表の ClaudeYume が「止め」になっています。前に走ったのは期間の前の 12-24 です。守りではありません |
| koushu-handan-dev（技能） | **要らない寄り** | CLAUDE.md の作法14 が「細部は /koushu-handan-dev」と指していますが、7 日で 0 回でした。守りではなく、細部の帳です |
| synced の 15 個 | **要らない（この機の使い方では）** | claude.ai の側から配られる物です。0 回でした。外すなら claude.ai の側の事で、この機では触れません |
| claude_ai_Claude_Docs・claude-artifacts・claude-code-remote | **要らない（この機の使い方では）** | 呼びは 0 回なのに、道具の定義は毎回の会話に載っています。守りではありません |
| Gmail・Calendar・Drive | **要らない（つないでいない）** | 許しが無いので、呼べません |
| ~/.claude/block-wait.js・block-wait.ps1・heavy-local.js（上の段の古い物）、hooks-w1166/merge-hooks.js・hooks-fragment.json | **要らない寄り（登録されていない）** | settings.json は hooks-w1166/ の物だけを指しています。hooks-w1166/heavy-local.js・mae-timeout.js は block-wait.js が読み込む部品なので、働いています |
| hooks-w1166/block-wait.js.backup-w1168 | **残す写し** | 作法55 の取り戻し用の写しです。働かないのが正しい物です |

## 言えない事
- 期間は 7 日だけです。記録がそれより前に残っていないためです。週に一度より少ない出番の物は、0 と出ても「要らない」とは言えません。
- 黙って通ったフックは、記録に跡が残りません。block-wait は自分の控えで数えました。grep-gate は Grep の呼びの数を「働いた回数」としました。
- pre-commit と pre-push は走らせていません。走らせると索引を触るので、一回の秒は量っていません。
- 窓（会話の画面）の記録がこの機に少なく、ほとんどが紙の走りです。技能が 0 回なのは、紙の走りに技能が要らないせいかもしれません。

## 置いた物
- `hataraki.js`：一度読みの数え（list・scan・merge）。読むだけで、出すのは名前と数だけです。
- `mine-usage.sh`：元の台本を Git Bash 向けに直した写し（MIT・元の著作の表示は `LICENSE-subtract.txt`）
- `mine-usage.diff`：元との違い
- `hyou.tsv`：全部の数（名前・回数・最後の日・秒の中央値・秒を量れた回数）
