# w867 調べ：Claude Code の足し物 10 点を入れるか（2026-12-17）

調べ方：/imozuru（Gear 1→2・約15分）。元は claude.com/plugins の頁・code.claude.com の文書・各リポの README と中のファイル。
「確かめた」＝別々の元が二つ合った言い分。「一つの元だけ」＝作者のリポだけ等。何も入れず・設定も触っていない。原文の保存（~/research）は「他のファイルを変えない」に従って省いた。

## 共通の事実（全部に掛かる）
- 入れると設定が変わる：プラグインを入れると `~/.claude/settings.json` の `enabledPlugins` に一行入る（user 範囲）。「プラグインはスキル・エージェント・フック・MCP を足す」「フックと MCP を走らせ得るので詳細を読んでから入れる」（code.claude.com/docs/en/discover-plugins）。一つの元だけ。
- 文脈の重さ：スキルは「説明だけが最初から文脈に入り、本文は呼んだ時だけ」・説明は1,536字で切る（code.claude.com/docs/en/skills）。フックで毎回差し込む物は別で、常に重い。入れた後に `claude plugin details <名>` の `Always-on` 行で毎回の分を測れる（discover-plugins）。
- この窓にはもう /code-review と /simplify が組み込みで在る（この窓のスキル一覧で見た）。

## 一覧（判定）
| # | 名 | 判定 | 一行の訳 |
|---|---|---|---|
| 1 | token-doctor | 要る所だけ写す | 測る物差し（長さの分布・マラソンの割合・下請けの扇・モデルの混ざり・キャッシュの作り直し・プロジェクト別）は写す価値あり。入れると出力が今の窓の `./out/` に出る＝公開の器に混ざる |
| 2 | task-profile | 入れない | 全ての会話を掘って CSV と HTML を作る。公開の器に漏れる道が一番太い割に、今の仕事に効かない |
| 3 | systematic-debugging | 要る所だけ写す | 四つの段と「根の訳を調べる前に直さない」だけ写す。superpowers を丸ごと入れると毎回の起動・/clear・圧縮でフックが差し込む |
| 4 | Code Review | 入れない | 組み込みの /code-review が既に在る。プラグインは PR と gh 前提で、main へ直に押す流れに合わない |
| 5 | Context Mode | 入れない | Bash・Read・WebFetch・Grep・Task の前後に割り込むフックが見張り一式とぶつかる。Node 24.15 以上が要る |
| 6 | Caveman | 入れない | 毎回の会話に自動で効く口調の縛り。「65%短く」は元で確かめられず、作者の表では「簡潔に」と比べて3%しか違わない |
| 7 | Claude-Mem | 入れない | 9つのフックで全部を記録し、要約に別のモデルを呼ぶ（使用量が増える）。Bun の常駐と既定オンの利用統計 |
| 8 | Webapp Testing | 入れない | 雲で WebKit/Playwright を既に回している。手元で Chromium を立てるのは 4GB に重く、作法18・41 と逆 |
| 9 | Code Simplifier | 入れない | 組み込みの /simplify が在る。作法3（頼まれない改善をしない）と逆向き。モデルは opus |
| 10 | Context7 | 入れない | 外の Upstash へ問いを送る HTTP の MCP。外のライブラリの版の文書が要る仕事が無い（本体は一枚の HTML） |

## 1・2　AI Adoption（token-doctor・task-profile）
- 何をする：token-doctor「Diagnoses where your Claude Code + Cowork spend goes (length distribution, marathon share, sub-agent fan-out, model mix, cache rebuilds, per-project health), writes a doctor-style terminal report」・深掘りは「parallel Haiku subagents over your top sessions」。task-profile「mines those same sessions into a structured task profile: what you do with AI, how often, how…」。claude.com/plugins/ai-adoption と techwolf-ai/ai-first-toolkit の README が合う＝確かめた。
- 作り：Python 3.10 以上・標準だけ。`~/.claude/projects/**/*.jsonl` を読む。出力は「Everything goes to `./out/`」。フック・MCP の記載なし。（README だけ＝一つの元だけ）
- 秘密：README「Local only: every transcript stays on disk. Subagents in token-doctor receive token counts, tool-call names, turn indices, and a 120-char title — never user prompts or model output」・正規表現で鍵・トークン・メール等を消す・「spot-check outputs for any high-entropy tokens the regex might have missed」。task-profile は CSV・HTML 探索・コーチングカードを書く。一つの元だけ。
- 合うか：器が公開なので、器の中で走らせると `./out/` が commit に乗る恐れ。正規表現の伏せは取りこぼしを作者自身が認めている。
- 入れる時の一行（する場合も器の外の空のフォルダで起こす）：`/plugin marketplace add techwolf-ai/ai-first-toolkit` → `/plugin install ai-adoption@techwolf-ai-first`
- 写す所：既に決めた「使用量がどこへ行ったか」の報告に、上の6つの物差しを列として借りる。Haiku の下請けは使わず数だけ出す。

## 3　obra/superpowers の systematic-debugging
- 何をする：説明「Use when encountering any bug, test failure, or unexpected behavior, before proposing fixes」・鉄則「NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST」・段は ①根の訳を調べる（読む・再現・最近の変更・証拠）②型を見る（動く例との違いを全部並べる）③仮説を一つ立て一番小さい変更で試す ④落ちる試しを書き、根に一つだけ直して確かめる。付属に root-cause-tracing.md・defense-in-depth.md・condition-based-waiting.md。SKILL.md と README の「4-phase root cause process」が合う＝確かめた。
- 入れ方：`/plugin install superpowers@claude-plugins-official`（README）。
- 重さ：hooks/hooks.json に SessionStart（`startup|clear|compact`）のフックがあり毎回差し込む（README も SessionStart で起動の文を入れると書く）。同じ作者の二つのファイル＝一つの元だけ。
- 利用統計：brainstorming の見た目の添えで作者のサイトから絵を読む（版を送る）。`SUPERPOWERS_DISABLE_TELEMETRY` で止まる。一つの元だけ。
- 合うか：superpowers 一式は brainstorming・計画・TDD まで抱え、作法（枠・段・札）と指図がぶつかる。四つの段の字だけを、もう決めた「先に再現」の段の中身として写すのがよい。

## 4　Code Review（Anthropic 公式）
- 何をする：「Automated code review for pull requests using multiple specialized agents with confidence-based scoring」（claude.com/plugins/code-review）。README：PR が要るかを見る→CLAUDE.md を集める→並べて4本（CLAUDE.md 守り2・虫探し1・履歴1）→各指摘を0〜100で採点→80未満を捨てる→端末か `--comment` で PR へ。二つが合う＝確かめた。
- 要る物：GitHub の器・認証済みの `gh`。設定の変更は enabledPlugins だけ。
- 一行：`/plugin install code-review@claude-plugins-official`（入れない判定）。
- 合うか：PR を作らず main へ押す流れ。組み込みの /code-review が差分を見られるので足す物が無い。

## 5　Context Mode（mksglu/context-mode）
- 何をする：「keeps tool output out of your agent's context window」・大きな出力は手元の SQLite（FTS5）へ索引にして短い返しだけ渡す・圧縮の後は記録から作業の状態を戻す（`ctx_resume`）。作者の数は中央値で99.4%減。README と検索で出た npm 頁の写しが同じ作者の文＝一つの元だけ。
- フック：SessionStart・PreToolUse（WebFetch・curl/wget・16,384B を超える Read を止め ctx_* へ回す）・PostToolUse（4,096B 超を索引にして差し替え）。MCP の道具6つ。
- 記録：`~/.context-mode` の `context.db` に「prompts, edits, commands, tool errors, and decisions」の日誌。器の外だが会話の写しを手元に貯める。利用統計なし（「Zero telemetry」）。ELv2。Windows は Git for Windows 要。Node 24.15.0 以上。
- 一行：`/plugin marketplace add mksglu/context-mode` → `/plugin install context-mode@context-mode`（入れない判定）。
- 合うか：作法34・40 や見張りの台本が Bash・Read の生の出力を前提にしている。割り込みで道具が差し替わると見張り（turn-mark.js 等）の読みが崩れる恐れ。写すなら「大きな出力はファイルへ出して grep する」という考えだけ。

## 6　Caveman（JuliusBrussee/caveman）
- 何をする：返事の物語の言葉を削る口調。作者の n=10 の表：指示なし 6,983・「簡潔に」4,334・/caveman 4,119・/ultracave 2,693（出力トークン）。/caveman は指示なし比で約41%減、「簡潔に」比で約3%減。「65%」の数は元に無い＝確かめられず。表は古い版で測ったと作者自身が書く。JetBrains の自前の試しで8.5%減（README の引き）。一つの元だけ。
- 効き方：プラグインは「auto-starts every interactive session, subagents too」＝常に効く。CLI は利用統計（回数・トークン数・端末ID・OS・IP）を既定で送る。`/caveman-compress` はファイルをモデルへ送る。
- 一行：`/plugin marketplace add JuliusBrussee/caveman` → `/plugin install caveman@caveman`（入れない判定）。
- 合うか：日本語で専用語（枠・札・ヨシ）を決めて書く作法と、英語の口調縛りがぶつかる。出力を減らしたいなら作法の「報告は5行」で足りる。

## 7　Claude-Mem（thedotmack/claude-mem）
- 何をする：「Captures everything your agent does during sessions」を AI で圧縮し、次の会話へ差し込む。記録は `~/.claude-mem/claude-mem.db`。別の「observer」エージェントが要約を書く（モデルは選べる＝使用量が増える）。一つの元だけ。
- フック9つ：Setup・SessionStart・UserPromptSubmit・PreToolUse・PostToolUse・PostToolUseFailure・Stop・SubagentStop・SessionEnd。Bun の HTTP 常駐。Node 20.19 以上。
- 秘密：匿名の利用統計が既定でオン（`npx claude-mem telemetry disable`）。`<private>` で囲った所だけ除く。外への同期（cmem.ai）は自分で選んだ時だけ・有料。
- 一行：`/plugin marketplace add thedotmack/claude-mem` → `/plugin install claude-mem`（入れない判定）。
- 合うか：既に記憶（MEMORY.md）と控え・台帳の仕組みがある。フック9つは今の見張りのフック（Stop・hook-notice 等）と重なる。4GB に常駐が一つ増える。

## 8　Webapp Testing（anthropics/skills）
- 何をする：「Toolkit for interacting with and testing local web applications using Playwright」。Python の sync_playwright で Chromium を headless で立てる。`scripts/with_server.py` がサーバーの起こしと止めを持つ。SKILL.md だけ＝一つの元だけ。
- 入れ方：`/plugin marketplace add anthropics/skills` → `/plugin install example-skills@anthropic-agent-skills`（README。webapp-testing がどちらの束にあるかは README に無い＝未確かめ）。
- 合うか：雲の検査が既に WebKit/Playwright を回す。手元で Chromium を立てるのは作法18・41（重い物は雲）と逆。写すなら with_server.py の「起こす→試す→止める」の包み方だけ。

## 9　Code Simplifier（Anthropic 公式）
- 何をする：「Agent that simplifies and refines code for clarity, consistency, and maintainability while preserving functionality」（claude.com）。agents/code-simplifier.md：`model: opus`・「Only refine code that has been recently modified or touched in the current session」。二つが合う＝確かめた。
- 一行：`/plugin install code-simplifier@claude-plugins-official`（入れない判定）。
- 合うか：作法3 が「ついでの改善」を禁じる。組み込みの /simplify も在る。

## 10　Context7（Upstash）
- 何をする：「Upstash Context7 MCP server for up-to-date documentation lookup」（claude.com/plugins/context7・Anthropic 検証済み）。公式の束の .mcp.json は `"type": "http", "url": "https://mcp.context7.com/mcp?client=claude-code-plugin"`。道具は `resolve-library-id`（libraryName・query）と `query-docs`（libraryId・query）。claude.com・.mcp.json・upstash/context7 の README が合う＝確かめた。
- 秘密：問いの字（ライブラリ名と質問）が外の Upstash へ出る。裏側（API・解析・巡回）は非公開でリポから扱いが見えない（README）。鍵は任意（上限が上がる）。
- 一行：`/plugin install context7@claude-plugins-official`（入れない判定）。
- 合うか：外のライブラリの版で迷う仕事が無い。問いの字が外へ出る道を増やす訳が無い。

## 写す物のまとめ（手元で作る案・本体と設定は触らない）
- 先に再現の段：superpowers の四つの段の字（再現→違いを並べる→仮説一つ・小さく試す→落ちる試し→一つ直す）と鉄則の一行。
- 使用量の行き先の報告：token-doctor の6つの物差し。出力は器の外か .gitignore の下へ。下請けへ会話の字を渡さない。

## 残り
- 元が一つだけの言い分：5〜8 の作りと秘密の書き。入れる時は入れる前に `/plugin` の詳細欄（Will install・Context cost）で二つ目の元にする。
- Webapp Testing の束の名（example-skills か document-skills か）は未確かめ。
