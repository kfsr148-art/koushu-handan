# w869 調べ：枠の「最初の振り分け」の作りは筋がよいか（/imozuru Gear 1→2・2026-12-17）

問い：枠を受けた時の割り振り（司令塔→働き手）の作りを、公の手引きと他の人の作りに照らして、どこがずれているか。

## 今の作り（ファイルと行つき）
- CLAUDE.md 作法53 四（215行目からの節）：「割り方は司令塔が決める。窓はまず司令塔（model: fable・読むだけ）を呼び」→ `frame-in --shirei "fable｜<割り>"`。四の2：働き手は hataraki-1〜3「model: opus に固定」。
- CLAUDE.md 作法53 一：見込み20分超は `--split` か `--nosplit` が要る（無いと終了 7）。作法48：段に切り、触る書き物が重ならない段だけ並べる。作法52 三・五：手元三本まで・空き1.5GB割れは雲へ／同じ書き物に触る枠は `--merge` で一つの台帳に。作法41：3分超は雲。
- `.claude/agents/shireitou.md` 9：「見込み20分以下・同じ書き物を順に触るしかない・一つの直しで済む枠では司令塔を呼ばない」「2分で返らなければ自分で割って進め」。10：LPT（長い組から）・手は窓＋働き手2・worktree は使わない。
- `.claude/agents/hataraki-1.md` 4行目：`model: sonnet`・`effort: medium`（作法53 四の2 の「opus に固定」と食い違う。shirei-ledger.tsv の働き手の行も sonnet）。
- `~/.claude/job-sync.js`：
  - 737–739行：`--shirei` は任意。20分の門は `--split`／`--nosplit` だけを見る。しかも条件に `!opt.merge` があり、**`--merge` の時は門そのものを通らない**。
  - 850行：台帳に shirei が無ければ札の頭は「司令塔：記録なし」。司令塔を呼んだかを確かめる門はどこにも無い（書き残すだけ）。
  - 360–387行（routeFrame）：振り分けの判じは cloud-route.js の判定・「読むだけ」の字・空きメモリ・走っている本数という機械の物差しで、もう出している。628行：hataraki done の時に「次に渡す一番長い組」も機械が出す。
- 実測（`~/.claude/shirei-calls.tsv` 192行）：司令塔の欄は 記録なし 123／fable 32／呼ばない 26／窓の見当 7／opus 2。**12-16 以降は 57件すべて「記録なし」**。働き手（shirei-ledger.tsv）は hataraki-1 61・-2 45・-3 29回呼ばれていて、働き手は動いているが司令塔は通っていない。
- reports/w761.md 7–8行：効くのは「枠の区切りを外す」と「雲を待たない」で、LPT だけでは 158.6→153.6分と小さい。85行：手は窓を含めて3まで。
- 今日分かっている事：枠 847・848・849・854・855 を一つに束ね、一手番が40分を超えた。窓はよく「割らない」を付ける。
- CLAUDE.md は 249行・71,763バイト。

## 公の手引き
- 単純な形から：「we recommend finding the simplest solution possible, and only increasing complexity when needed.」— https://www.anthropic.com/engineering/building-effective-agents
- 振り分け（routing）は分けるだけ：「Routing classifies an input and directs it to a specialized followup task.」— 同上。司令塔と働き手：「well-suited for complex tasks where you can't predict the subtasks needed」— 同上。
- 重さの見当は機械の決めで：「Agents struggle to judge appropriate effort for different tasks, so we embedded scaling rules in the prompts.」／「multi-agent systems use about 15× more tokens than chats.」／「most coding tasks involve fewer truly parallelizable tasks than research.」／「Each subagent needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries.」— https://www.anthropic.com/engineering/multi-agent-research-system
- 下請けを使わない時：「Use the main conversation when: … Multiple phases share significant context … You're making a quick, targeted change … Latency matters. A subagent that isn't a fork starts fresh and may need time to gather context」／「each subagent spends tokens of its own while it runs」— https://code.claude.com/docs/en/sub-agents
- 必ず起きてほしい事は hook で：「If something has to happen every time, make it a hook, a deny rule, or a managed setting. CLAUDE.md is for guidelines, and Claude is allowed to decide a guideline doesn't apply.」／「If Claude keeps ignoring a line that is in CLAUDE.md, adding IMPORTANT probably won't fix it. Either the file has grown long enough that the line gets lost, or the line is a rule that can't have exceptions, in which case it belongs in a hook.」— https://code.claude.com/docs/en/best-practices

## 他の人の作り
- komluk（Claude Code の司令塔＋専門役）：「Hooks are the floor. No matter how the model reasons, these run as code and either allow or deny.」「So my rule is simple: trivial change, stay single-assistant.」「for a one-line fix that overhead is pure waste — just edit the file.」— https://komluk.github.io/posts/multi-agent-orchestration-claude-code/
- gabrielkoerich/orchestrator：「The orchestrator uses an LLM-as-classifier to route each task to the best agent.」「The router only classifies — it never touches code or files.」「If the router fails, it falls back to config.yml's router.fallback_executor」「default 4 workers」— https://github.com/gabrielkoerich/orchestrator
- oh-my-claudecode：「Smart model routing - Haiku for simple tasks, Opus for complex reasoning」「Jev is queried but heuristics decide」（既定は機械の物差しが決め、モデルは聞かれるだけ）— https://github.com/Yeachan-Heo/oh-my-claudecode
- 三つに共通：振り分けは軽い分類か機械の物差しで、外れた時の落ち先が決まっていて、守らせたい事は文でなくコードで止める。

## ずれている所（一つずつ・元つき）
1. **重さ：大**　司令塔を呼ぶ決めが CLAUDE.md の文だけで、門が無い。job-sync.js 737–739行は `--shirei` を見ず、850行は「記録なし」と書くだけ。結果、12-16 以降の57件すべてで呼ばれていない。公の手引き（best-practices「make it a hook」）と komluk（「Hooks are the floor」）が同じ事を言っている → **確かめた**。
2. **重さ：大**　`--merge` が20分の門を素通りする（job-sync.js 739行 `!opt.merge`）。束ねるほど大きくなる仕事が割りの判じを受けない。847〜855 を束ねた40分超の一手番はこの穴の形と合う。公：「Latency matters」「quick, targeted change」は本流に置き、大きい物は段で返す（sub-agents）。束ねた枠の全体が一手番になるのは、作法53 三の「一つの段が10分を超えたら割り直す」とも食い違う。元は手元の二つ（job-sync.js の行と今日の事実）と公一つ → 確かめた（ただし40分の訳が merge の門だけとは言い切れない）。
3. **重さ：中**　司令塔（fable・新しい文脈・2分の返し）に頼む中身の大半は、job-sync.js がもう機械で出している（routeFrame 360–387行・次に渡す組 628行・estimate）。公は「simplest solution」「Routing classifies」、gabrielkoerich は「router only classifies」、oh-my-claudecode は「heuristics decide」→ 振り分けを毎回モデルに考えさせる作りは他より重い。**確かめた**（公と他の作り二つ）。
4. **重さ：中**　決めがファイルどうしで食い違う：作法53 四「まず司令塔を呼び」⇔ shireitou.md 9「20分以下などでは呼ばない」／作法53 四の2「opus に固定」⇔ hataraki-1.md「model: sonnet」。CLAUDE.md は 249行・7万バイトで、公は「the file has grown long enough that the line gets lost」と言う。元は公一つと手元 → 確かめた扱いにしない。
5. **重さ：小**　手の数（窓＋2）と雲へ逃がす決めは、公の「each subagent spends tokens of its own」「15× more tokens」と、4GB・CPU 2 の実測（w761.md 85行）に合っている。ずれは無い。ただし「割らない」が多いのは、公の「most coding tasks involve fewer truly parallelizable tasks」とも合い、それ自体は誤りでない。

## 直すならの案（決めるのは本人）
- 案A：門をコードにする。`frame-in` で見込み20分超か `--merge` の時は `--shirei` か `--noshirei "訳"` が無ければ終了 7（`--merge` の素通しを外す）。文の決めは変えない。
- 案B：振り分けは機械（job-sync の routeFrame・estimate・組の長さ）が決め、司令塔（fable）は機械が決められない時（触るファイルが分からない・見込み「不明」）だけ呼ぶ。外れた時の落ち先は「窓が順に回す」。CLAUDE.md 作法53 四と shireitou.md 9、四の2と hataraki-1.md の食い違いもこの時に一つに揃える。
- 案C：司令塔をやめ、窓が `inbox-batch` の出力で割る（一番軽いが、作法53 四・司令塔の台帳が全部要らなくなる）。
- 推し：案B に案A の門（`--merge` の素通しを外す所を含む）を足す — 他の人の作りと公の手引きが揃って「分けるのは軽く・守らせるのはコード」だから。

## 残り
- 40分の一手番の中身（どの段が長かったか）は台帳を読んでいない。merge の門以外の訳があるかは未確かめ。
- 公の手引きの原文は ~/research に保存していない（WebFetch で読んだ引用だけ）。
