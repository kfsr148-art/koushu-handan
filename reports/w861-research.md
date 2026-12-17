# w861 調べ：長い手番の最中に、外から窓へ字を届ける道（Claude Code・2026-12-17）

/imozuru Gear 1（軽い調べ）。元：公式文書 code.claude.com の hooks と tools-reference の2頁（WebFetch 4回）。
途中で PreToolUse の hook（橋の合図の催促・枠 823）が WebSearch と WebFetch を断ったため、GitHub の課題・changelog は読めていない（下の「残り」）。
「確かめた」＝別々の元が二つ揃った物だけ。元の二つ目は、この調べの手番の中で実際に起きた事（手元の観察）を数えた。

## 結論（一行）
一本の前面の Bash が走っている最中に、その Bash を止めずに窓（モデル）へ字を差し込む道は、公式文書には無い。どの道も届くのは「道具の切れ目」（次のモデルへの頼み）か「手番の終わり／手すき」。

## 道ごと
| 道 | 一本の長い道具の最中に届くか | 届く時 |
|---|---|---|
| PostToolUse の additionalContext | 届かない | その道具が終わった直後。結果の横に付く |
| PreToolUse の additionalContext／断り | 届かない | 次の道具を呼ぼうとした時 |
| async: true の hook | 届かない | 終わった後の「次の会話の手番」。手すきなら人が触るまで待つ |
| asyncRewake（終了コード 2） | 届かない（手すきの窓を起こす道） | 手すきなら即。手番中の扱いは書かれていない |
| Monitor | 書かれていない（未確認） | 出力の行ごとに「届く」とあるが、道具の最中かは不明 |
| 裏の Bash（run_in_background）の知らせ | 書かれていない（未確認） | 時間切れの知らせはある |
| Stop の block | 届かない | 窓が止まろうとした時だけ |
| 人が Enter で積む字 | 届かない（手番を切らない） | 道具の切れ目 |
| 前面 Bash の時間切れ | 道具そのものが終わる | 既定 120 秒で裏へ移り、結果が返る |

## 言い分と元
1. 【確かめた】additionalContext は hook が火を吹いた所に差し込まれ、次のモデルへの頼みで読まれる。PreToolUse・PostToolUse は「道具の結果の横」。
   元A：https://code.claude.com/docs/en/hooks 「Claude Code wraps the string in a [system reminder] and inserts it into the conversation at the point where the hook fired. Claude reads the reminder on the next model request」「[PreToolUse], [PostToolUse], [PostToolUseFailure], and [PostToolBatch]: next to the tool result」
   元B（観察）：この手番で WebFetch の結果の直後に「PostToolUse:WebFetch hook additional context: 【手番の最中に入った枠の合図…】」が付いて届いた。
2. 【確かめた】PreToolUse の hook は次の道具を断れて、その字が窓に出る（道具を呼ぶ時にしか効かない）。
   元A：hooks 「`PreToolUse`: On `PreToolUse`, a timed-out … hook doesn't block the tool call, except for hooks [whose failure blocks the action]」
   元B（観察）：この手番の WebSearch・WebFetch が「PreToolUse:WebSearch hook error: 【受けていない橋の合図（枠 823）】…」で断られた。
3. 【元一つ】async の hook は待たずに走り、出力は終わった後の「次の会話の手番」に渡る。手すきなら人が触るまで待つ。
   元：hooks 「When an async hook fires, Claude Code starts the hook process and immediately continues without waiting for it to finish.」「After the background process exits, Claude Code delivers the `additionalContext` and `systemMessage` fields … to Claude on the next conversation turn」「If the session is idle, an async hook's JSON response waits until the next user interaction.」
4. 【元一つ】asyncRewake は終了コード 2 で手すきの窓をすぐ起こす。timeout は掛かる。
   元：hooks 「`asyncRewake`: If `true`, runs in the background and wakes Claude on exit code 2. The hook's stderr, or stdout if stderr is empty, is shown to Claude as a [system reminder]」「An `asyncRewake` hook that exits with code 2 wakes an idle session immediately.」「Claude Code still enforces `timeout` on a hook you run with `asyncRewake`.」
   手番の最中（道具の走り中）にどう渡るかは文書に無い。
5. 【元一つ】async の hook は決めを返せない（block 等は効かない）。
   元：hooks 「Async hooks can't block or control Claude's behavior: response fields like `decision`, `permissionDecision`, and `continue` have no effect」
6. 【元一つ】Stop の block は止まろうとした時に「続けろ」と訳を渡す道。手番の途中には効かない。
   元：hooks 「`decision` | `"block"` prevents Claude from stopping」「`reason` | Tells Claude why it should continue」
7. 【元一つ】Monitor は裏で走り、出力の一行ずつを窓へ返す。期限は既定 5 分・最大 30 分（-p は 10 分）。
   元：https://code.claude.com/docs/en/tools-reference 「Runs a command in the background and feeds each output line back to Claude, so it can react … mid-conversation」「Every watch Claude starts has a deadline: 5 minutes by default, at most 30 minutes」
   一本の前面 Bash の走り中に割り込むかは書かれていない。
8. 【元一つ】人が Enter で積んだ字は手番を切らない。Esc 等で手番を切ると、走っている道具が終わった時の PostToolUse は 10 秒で切られる。
   元：hooks 「a message you queue with `Enter` doesn't interrupt the turn」「if pressing it [ends the turn] while a tool is running and the tool finishes, your `PostToolUse` hooks run on its result and have 10 seconds to finish.」
9. 【元一つ】前面の Bash は既定 2 分・上限 10 分。時間切れで裏へ移り、その旨が結果として返る（＝最中に字を足す道ではなく、道具を早く終わらせる道）。
   元：tools-reference 「`BASH_DEFAULT_TIMEOUT_MS` — … two minutes out of the box」「When a foreground command reaches its timeout, Claude Code can move it to the background.」「`Command did not complete within its 120s timeout and was moved to the background`」
10. 【元一つ】裏の Bash は時間切れで止められ、窓へ知らせが出る。終わった時の知らせの時機は今回読めた所に書かれていない。
   元：tools-reference 「When a background command reaches its time limit, Claude Code stops it and tells Claude why」
11. 【元一つ】hook の timeout は既定 600 秒（command）。
   元：hooks 「By default, a `command`, `http`, or `mcp_tool` hook can run for 600 seconds」

## 遅れ（latency）
文書に秒数の決めは無い。PostToolUse・PreToolUse は道具の切れ目、async は次の手番、asyncRewake は手すきなら「immediately」。一本の Bash が 2〜3 分走るなら、外の字はその分だけ遅れる。

## 窓へ向けた読み
- 最中に早く届けたいなら、長い前面の Bash を短く切る（道具の切れ目を増やす）のが文書から言える唯一の道。
- Monitor と裏の知らせが道具の最中に届くかは未確認。確かめるには手元で試すか、changelog・課題を読む。

## 残り
- GitHub（anthropics/claude-code）の課題と changelog は、PreToolUse の hook が外への読みを断ったため読めていない。Monitor・裏の知らせの届く時機は未確認のまま。
- 原文は ~/research/ に保存していない（Gear 1 の fetch.py を回す前に読みが断られた）。
