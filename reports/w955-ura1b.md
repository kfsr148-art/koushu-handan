判定：不合格（条件1は VAIO で使えるかの答えがまだ無い。条件5はこれから。条件2〜4は合格）
裏取り：枠 955（裏取り係・opus/high・17:3x。前の reports/w955-ura1.md とは別の回）

条件1：使えるかどうかの記録｜不合格｜reports/w955.md:5-14・42-46。公の頁の道は 4 つ。claude.exe に autoDreamEnabled がある事は確かめた。それでも「VAIO の Claude Code で使えるか」は「決まっていない」のまま。/memory の画面は本人の手だが、窓の側にも、写しを取ってから試す手（yume.js snap の後に claude -p "/dream"）が残っている。~/.claude.json の tengu_*dream* の旗は名から意味が読めず決め手にならない。下書きは「一部」と書いていて言い過ぎてはいない
条件2：前の写しの置き場と戻し方｜合格｜memory-bak-w955/（81 個＋topics/shiyou-gendo.md＝82 個）。戻し方は skills/yume/SKILL.md:36-37 と memory/kioku-hikae.md:12
条件3：前と後の行数と一覧｜合格｜目録は 81 行→64 行（81−9−9＋1＝64）。一覧は kioku-hikae.md:14-51。まとめた行で落ちた字が二つ（「（job.yml）」と vbs の行の「次の行が注釈に飲まれる」）。ファイルの本文には残っている
条件4：本人の決めが一つも消えていない突き合わせ｜合格｜写しの目録 81 行のリンクを一行ずつ突き合わせ、全部見つかった。消えたファイル 0
条件5：自動で回った一回の記録と使った分｜これから｜~/.claude/yume/ に runs.tsv・state.json・log/ はまだ無い。初回 12-23 04:10 の見込みは yume.js:73-76 と合う。予定表 ClaudeYume が Ready かは確かめていない

気を付ける所：予定表の回は claude -p --permission-mode auto で、memory/ への書き込みが見張りに断られるかもしれない。12-23 の runs.tsv と log/*-claude.err を見る。
秘密：w955.md・kioku-hikae.md・skills/yume/SKILL.md・yume の台本に ntfy の名前・鍵・番地は無い。許しは足されていない。

判定：不合格
