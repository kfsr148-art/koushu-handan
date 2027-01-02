# 紙 w1316-kumo-hakaru の分け 1：送り直すたびに stash が残る訳を調べて直し、同じ数え方で測る（枠 1316）

元の紙：koushu-state の nidaime:shigoto/w1316-kumo-hakaru.md（見・終・後・同・無駄・守る事は元の紙のまま）。元の紙のする事 3 の分。

## する事
1. `~/.claude/push-mine.ps1`（今の字＝ato）は Repair-Autostash を通るたびに stash@{0} を消さずに残すので、前 1・後 3 と stash が増える（koushu-handan main の w1314-okurinaosu/tameshi/kekka-wake1.md の 2・3）。訳を字で調べて、残らないように直す（戻し終えた stash だけを落とす。戻せなかった変更の入った stash は残す）。
2. 直す前の字は `~/.claude/push-mine.ps1.w1316-mae` に写しを残してから直す。直した後に PowerShell の構文の確かめを通し、通らなければ前の字へ戻す。
3. 偽の送り手の台 `w1314-okurinaosu/tameshi/nise1314.js` で、写しの置き場（%TEMP%・新しく作り直す）で mae・ato・直した後の三つを同じ数え方（回り 3・断られた押し・取り込み直し・残った stash・rebase の途中）で測り、`w1314-okurinaosu/tameshi/kekka-w1316-wake1.md` に書く。一回りが前面 30 秒に収まらない所は回さず「雲へ」と書く（分け 3 で回す）。

## 触る物
- `~/.claude/push-mine.ps1` と写し `push-mine.ps1.w1316-mae`（同じファイルを触る手はこの一枚だけ）
- koushu-handan の `w1314-okurinaosu/tameshi/` の下と %TEMP% の写し

## 本人の言葉
- 「いや、こういうのやめてほしいんだよ。」（1-2 12:53・声）
- 決め：「余計なもん足すなよ」
- 決：「測らないとダメだ」

## 後の紙との繋がり
分け 2（置く・--dry）と分け 3（雲で測る）は、この紙で直した後の字を ato として使うので、この紙が済んでから。

## 守る事
settings・hook・許し・門・署名・stable タグに触らない。秘密の字の検査と pre-push の検査は緩めない。--no-verify・--force・reset --hard は使わない。ファイルを消さない。二台で同じファイルを同時に触らない。
