---
paths:
  - "check.js"
  - "adv-check.js"
  - "check-all.js"
  - "core-probe.js"
  - "*-probe.js"
  - ".githooks/**"
---
# 本体の検査を触る時の決め（写し）

元：`.claude/skills/koushu-handan-dev/SKILL.md` の節「CLAUDE.md から移した決め」の作法18。写した（枠 1119 で、元の行番号を節の名に直した）。元の字は消していない。CLAUDE.md の一行と食い違えば CLAUDE.md が勝つ。

作法14（検査は写しに probe・作り値は偽の送り手へ）は CLAUDE.md の作法14 と `/koushu-handan-dev` に在るまま。本物の送りを止める決めなので、ここへは写さない。

### 作法18. 納品前は `node check-all`（雲で回す）
- `check-all` は `check.js` と `adv-check.js` を続けて回し、どちらか FAIL なら終了コード1。速い版 `node check-all --fast`（⑦は10画面×568x320・900x381 の二視野＋judged だけ 844x390）／フル版 `node check-all`（10画面×21視野）。
- **速い版もフル版も手元では回さない。**本体（`koushu-handan.html`・`check.js`・`adv-check.js`・`check-all.js`）を押せば、雲の `job.yml` が `scratchpad/jobs/check-fast.js`（＝`node check-all --fast`）を回し、専用の枝 `cloud-out` の `reports/cloud-check-fast-<刻>.md` に返す（main には書かない・読むのは `git show origin/cloud-out:reports/<名>`）。手で起こすなら `powershell -File ~/.claude/kumo-run.ps1 -Workflow job.yml -Mark <印> -Subj <件名> -Next <続き> -Field only=check-fast.js`（印つきで起こして雲待ちまで一本・枠 972）。フル版は雲（`check.yml` の check の段）が本体の回だけ回す（控えの押しは検査に掛けず配信）。
- ⑬（非日本語文字の混入）は既知例外なしのゼロ基準。1件でも FAIL。
- 本体の工事は、構文検査（`node --check`）が通ってから**一度で commit し、押す**。落ちれば配信が止まる（deploy は check の後段）。落ちたら**戻さず前へ直して**改めて一度で commit。納品の報告は枝 `cloud-out` の `reports/cloud-check-fast-*.md` の結果を読んでから書く。
- push の前は `.githooks/pre-push` が消える数の関門・構文・部品（parts と一枚）・台詞の二冊・声の読み込みと呼びうる名・秘密の見張りを回す（一度だけ `git config core.hooksPath .githooks`）。`~/.claude` の見張り台本・報告・作法の直しはこの決めの外。経緯：docs/sahou-keii.md#作法18
