# 紙 w1314-okurinaosu の分け 2：同じ直しをもう一台へ入れる形で main に置き、12人同時二回を雲で回す（枠 1314）

元の紙：shigoto/w1314-okurinaosu.md（見・終・後・同・無駄・守る事は元の紙のまま）
前の紙：分け 1（この台の `~/.claude/push-mine.ps1` の直し）が済んでから。分け 1 の直した後の字（ato）を元にする

## する事
1. 分け 1 と同じ直しを、もう一台にも入れられる形で koushu-handan の main の `w1314-okurinaosu/ireru/` に置く：直す前（mae）と直した後（ato）の push-mine.ps1・入れる台本（その台の push-mine.ps1 が mae と違えば止まる・違いだけを当てる・前の字の控えを残す・構文の確かめ）。
2. 12人同時で二回、写しの置き場で、見張りが state.json と ntfy-latest.txt を書き換え続ける中で、押す・重なる・送り直す・済みにする、を回す。消えた変更が0、二重に押した物が0なのを見る。一代目では刻の遅れで落ちるので雲（job.yml）で回す（起こす前に `gh run list --workflow job.yml --limit 5` で走っている分を見る・待つループはしない）。
3. 合った数を返りに書く。

## 触る物
- koushu-handan の `w1314-okurinaosu/ireru/` と `w1314-okurinaosu/kumo/` の下（分け 1 の `tameshi/` と `~/.claude/push-mine.ps1` には触らない）
- 雲の走り（job.yml）

## 本人の言葉
- 「両方は両方だろうが。」（1-1 12:54）
- 「いや、こういうのやめてほしいんだよ。」（1-2 12:53・声）
- 決め：「余計なもん足すなよ」
- 決：「測らないとダメだ」

## 守る事
settings・hook・許し・門・署名・stable タグに触らない。秘密の字の検査と pre-push の検査は緩めない。--no-verify・--force・reset --hard は使わない。ファイルを消さない。二台で同じファイルを同時に触らない。
