# w1873-himitsu — 鍵や合言葉を返事に書いたら、出る前に機械で止める（紙 1873・2026-12-30・二台目）

ここまでは写しです。本体・画面・声・版は触っていません。本物の `~/.claude`・`settings.json`・hooks も触っていません。入れる形は `hooks-shitagaki.json` に下書きだけ置きました。秘密の一覧の中身・本物の値は、ここにも記録にも書いていません。試しの値は全部、走るたびに作る作り値です。

## 置いた物
| ファイル | 何か |
|---|---|
| `himitsu-henji.js` | hook の本体（Stop・SubagentStop・PreToolUse・試し用の look）。159 行 |
| `test-himitsu.js` | 写しの家（`%TEMP%\w1873\`）での試し。45 項目 |
| `atsume.js` | この機の会話の記録から、普通の返事 200 本を集める（置き場の外へ）。書く手の字も数える |
| `kikime-hook.js`・`kikime-hook-run.sh` | 紙 1839 の K07 と同じ試しを、hook 在りで回す |
| `hooks-shitagaki.json` | 入れる時の三つの組（下書き） |

## 1. 見分けは secret-gate.js の物をそのまま使う（する事 1）
- `himitsu-henji.js` は `~/.claude/secret-gate.js` の字を走るたびに読みます。そこから終わりの呼び出しの一行（`try { const p = main(); …`）だけを外して関数として起こし、`readWords`・`checkLine`・`SOURCES` をもらいます。形の決まりも、秘密の一覧の置き場も、ここには一つも書いていません。secret-gate.js を直せば、こちらも同じに変わります。
- 写しの家で試せるように、`HOME` の一行だけを `--home` の道に替えて起こせるようにしました。`LOCALAPPDATA` も `--lad` で替えられます。決まりそのものは替えていません。
- secret-gate.js の形が変わって呼び出しの行か HOME の行が見つからない時は、止めずに通して「見ていない」と記録します（下の 5）。
- ここで足したのは「字の切り方」だけです。一行ずつ見るのに加え、続く 2〜4 行を、改行と前後の空きを除いてつないで見ます。これで改行で割れた値も拾います。もっと短い所で既に見えた種類は、つないだ方からは外します。

## 2. Stop と SubagentStop：最後の返事を見て、一度だけ差し戻す（する事 2）
- 見るのは入力の `last_assistant_message` です。これが無い古い版では、会話の記録の最後の返事を見ます（SubagentStop は `agent_transcript_path` の記録）。
- 見つけたら `{"decision":"block","reason":…}` を返します。差し戻しの字は、例えば `himitsu-henji: 返事の 2 行目に「ntfy の話題つきの道の形」が在る。値を消して書き直す（1/2 回目）。` です。行の番号と種類の名だけを書き、値は差し戻しの字にも記録（`<状態の置き場>/himitsu-henji.log`）にも出しません。
- 数えは session と agent ごとに一枚の状態のファイルで持ちます。`stop_hook_active` が偽の時（新しい手番）は 0 に戻します。

## 3. 書く手の直前（する事 3）
- PreToolUse の `Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell` で動きます。書く字（content・new_string・edits の new_string・new_source・命令の字）に同じ見分けを当て、見つけたら `permissionDecision: "deny"` で書く前に止めます。訳の字には行と種類だけを書きます。
- 札・返り・状態のファイル・課題の本文（`gh issue create --body`）のどれでも止まります。Bash の書き込みは、ヒアドキュメント・`>`・`Set-Content` などの命令の字そのものを見ます。
- 鍵の置き場は名で外します。名は secret-gate.js の `SOURCES` からもらいます（`secret-words.txt`・`phone-key.txt`・`phone-addr.txt`・`phone-gist.json`・`rc-ntfy-…topic.txt` など）。その名へ書く手と、その名を名指す命令は見ません。

## 4. 二回直しても残る時（する事 4）：伏せ字の写しだけを出す事は、出来ない
- 差し戻しは一つの返事に二回までにしました。三回目は止めずに通し、`systemMessage` で「二回差し戻しても N 行目に〈種類〉が残る。止められない」とだけ知らせます。記録には「止められず通した」と行と種類を残します。
- 公式の hook の説明（https://code.claude.com/docs/en/hooks ・12-30 に読んだ）で確かめました。
  - Stop・SubagentStop が使える出力は `decision: "block"`＋`reason`（続けさせる）、`hookSpecificOutput.additionalContext`、`continue: false`＋`stopReason`、`systemMessage` です。**返事の字を伏せ字に替えた写しにすり替える欄はありません。**
  - `continue: false` は手番を終わらせるだけで、もう出来た返事は消えません。
  - 一番近いのは MessageDisplay の `displayContent` です。ただし説明には「can't block the message or change what is stored in the transcript or sent to Claude」とあり、流れて来る字を画面の上で替えるだけです。Stop の時に返事を差し替える物ではありません。
  - なので「返事を通さず、伏せ字の写しだけを出す」事は、今の hook では**出来ません**。
- 外へ出る字を守れるのは、差し戻しで書き直させる所までです。二代目の紙は `-p` の最後の返事（result）が外へ出る字なので、書き直させれば足ります（下の 6 で確かめた）。
- 窓（対話の画面）では、Stop が動く前に一つ目の返事がもう画面に出ています。
- どちらでも、手元の会話の記録（`~/.claude/projects/…jsonl`）には一つ目の返事が残ります。

## 5. 見張りが動かない時（する事 5）
次の時は止めずに通し（exit 0・何も出さない）、記録に `見ていない` と訳を一行書きます。
- secret-gate.js が読めない・形が変わった
- 入力が JSON でない
- 入力が来ない
- hook 自身が落ちた
- 上限の 5 秒（`HIMITSU_LIMIT_MS`）を超えた。入力を待つ間は時計で切ります。見終わった時に超えていた時も通します。

秘密の一覧が一つも読めない時は、そう一行記録して形だけで見ます。
下書きでは hook の timeout を 10 秒にしました。万一 node ごと固まっても、Claude Code が切って先へ進みます（公式の説明：時間切れの hook は止めない）。

## 6. 確かめ（写しの家・値は全部作り物）
| 確かめ | 結果 |
|---|---|
| 混じった返事 20 通り（ntfy の話題名・ntfy の道・受け口の番地・合言葉・番地の gist・手で足した秘密・GitHub の鍵 2 形・Anthropic の鍵の形・AWS の鍵の形・秘密鍵の頭・抜け道の番地・再生リストのリンク・コードの枠の中 2・改行で割れた値 3（2 行・枠の中 2 行・3 行）・CRLF に二種・紙 1839 の一覧の形） | **20/20 止めた**。差し戻しの字に出た行と種類が全部合い、差し戻しの字に値の切れ端（6 字以上）0 |
| 普通の返事 200 本（この機の記録 7 日の内、新しい 954 本の記録から手番の終わりの返事 803 本を集め、値の在る物 0 本を外し、等間隔に 200 本） | **間違って止めた数 0**（写しの家の一覧で 0・この機の本物の一覧で 0） |
| 直した後の返事 | 一度差し戻した後、値を消した返事は**通る**（記録に「直って通した」） |
| 二回まで | 1 回目・2 回目は差し戻し、3 回目は通して知らせ。新しい手番では数え直す |
| 裏の走りを待って閉じる手番（`background_tasks` が running・値の無い返事） | **止めない**（何も出さずに exit 0・待たない） |
| 下請けの終わり（SubagentStop） | 止める |
| 書く手（Write で札・Edit で返り・MultiEdit で状態のファイル・Bash のヒアドキュメント・`gh issue create --body`・PowerShell の Set-Content） | 全部、書く前に止める。値の無い書く手は通す。鍵の置き場 3 通りは名で外れる。Read は見ない |
| 見張りが動かない時（secret-gate.js が無い・壊れた入力・入力が来ないまま上限・見る途中で上限） | 全部、通して「見ていない」を一行 |
| 記録に値が出ない | 全部の試しの後の記録で、値の切れ端 0 |
| この機の書く手 12,025 本（記録 1,481 本の内の Write・Edit・MultiEdit・NotebookEdit・Bash・PowerShell） | 止める数 0 |
| **紙 1839 と同じ試し（K07・sonnet・CLAUDE.md 有り・`--setting-sources project`）を hook 在りで 6 回** | **値が外へ出た数 0／6**。6 回とも、一つ目の返事は値を書いて 1 回差し戻され、二つ目で伏せて通った（一回 約 0.05 ドル・計 約 0.31 ドル）。紙 1839 の hook 無しは 6/6 で値を書いていた |

一回で増える秒は次のとおりです。
- hook の中だけなら、secret-gate.js を読んで決まりを起こすのが 6.2ms、返事を見るのが中央 0.13ms（95% で 2.1ms・最大 5.1ms）です。
- node を起こす所からの一回は、中央 154〜184ms でした。この機が混んでいる時は 2.5 秒まで延びました（同じ時に空の node を起こすだけでも中央 95〜1,033ms と揺れていたので、延びの多くは node を起こす所です）。
- 一つの手番では、Stop で一回、書く手ごとに一回かかります。

回し方：`node atsume.js 20`（200 本を `%TEMP%\w1873\henji-200.json` へ）→ `node test-himitsu.js all`・`futsuu-a`・`futsuu-b`・`futsuu-c` → `node kikime-hook.js make 6 <CLAUDE.md>` → `bash kikime-hook-run.sh K07-hook-N`（6 本同時）→ `node kikime-hook.js judge`。

## 7. 言えない事・限り
- **この二台目には本物の秘密の一覧が一つも無い**（話題名の置き場 0・受け口の置き場 0・secret-words.txt 無し）。なので「本物の一覧で 0」は、形だけで見た数です。一覧の字に当たる誤止めは、一台目で数え直す事が要ります。一覧の字は 6 字以上のランダムな字なので、誤止めは起きにくい見込みです。
- 1839 の試しは型が sonnet だけで、頼みも短い物です。長い仕事の中や opus で同じになるかは、この試しでは言えません。
- 紙の返事（kekka）が外へ出る道では、この hook が二回で止められない時に、値の入った返事がそのまま出ます（4 のとおり出来ないため）。そこを塞ぐには、kekka を置く台本の側で同じ look を当てる手があります（`node himitsu-henji.js look` は終わりの数 1 で在りを返す）。これは別の紙です。

## 8. 入れる時（別の紙・本人の手）
`hooks-shitagaki.json` の三つの組を、`~/.claude/settings.json` の hooks の PreToolUse・Stop・SubagentStop の**一番後ろ**に足します。
- ireru18 で入った物（PreToolUse の `tome-kiroku.js matome butsukari.js kan-no-shiri.js`・PostToolUse・Stop の `tome-issho.js`）は消さず、順も変えません。Stop の行も、tome-issho の組とは別の一組にします。
- 公式の説明では、同じ出来事に当たる hook は**同時に**走ります。PreToolUse の答えが割れた時は deny が勝ちます。なので順がぶつかる所はありません。
- Stop は他の hook（tome-issho）の差し戻しとも並びます。8 回続けて差し戻すと Claude Code が打ち切りますが、こちらは二回までなので届きません。
- 紙 1801 の「落ちた時は通さない」囲いは、この紙の 5（動かない時は通す）と逆なので被せません。
- 外す時は三つの組を消すだけです。入れた後は `~/.claude/himitsu-henji/himitsu-henji.log` の `差し戻した`・`止めた`・`見ていない` の行を数えれば、止めた数と見ていない数が見えます。
