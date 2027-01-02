# 分け 2：12人同時二回を雲で回す台本を作る（やれない紙を一枚混ぜ、分ける・取る・済みにする・二重取り0）（枠 1309）

- 元の紙：shigoto/w1309-okosu-ichimai.md（「同」）
- 本人の言葉（1-2 11:25・声）：「ニンニクで。」／決め：「余計なもん足すなよ」／決め：「測らないとダメだ」
- 訳：一代目ではこの試しが刻の遅れで落ちるので雲で回す。前の例は koushu-handan の w1306-okoshi-kotoba/kumo1306.js と scratchpad/jobs/w1306-B.js。

## する事
1. koushu-handan の w1309-okosu-ichimai/kumo1309.js を作る。台本の中で写しの列（偽の倉・本物の列へは書かない）を作り、直した idle-wake.js（走る時に koushu-handan の写しか ~/.claude から取る形は前の例に合わせる）と kakari.js を写して、12人の手伝いが同時に二回：分けた枠に「やれない紙」を一枚混ぜ、分ける・retsuToreru で取れると見る・取る・済みにする、を回す。同じ紙が二重に取られない（0）・やれる紙が全部済む・やれない紙が残る、を見て ALL OK / NG を書く。
2. scratchpad/jobs/w1309-B.js は `require` 一行だけで kumo1309.js を呼ぶ。
3. 雲で走らせるのは窓（`gh workflow run job.yml -f only=w1309-B -f mark=w1309-kumo12` の形・前の例に合わせる）。返りに回し方の一行を書く。

## 触る物
- koushu-handan/w1309-okosu-ichimai/kumo1309.js・scratchpad/jobs/w1309-B.js（分け 1 とは重ならない。idle-wake.js は読むだけ）

## 守る事
- settings・hook・許し・門・署名・stable タグ・再起動の台本に触らない。ファイルを消さない。git の add・commit・push をしない。本物の列・ntfy・push・claude -p を作り値から叩かない。
