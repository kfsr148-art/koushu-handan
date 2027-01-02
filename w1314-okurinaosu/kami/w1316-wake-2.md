# 紙 w1316-kumo-hakaru の分け 2：直す前と後の push-mine.ps1 を秘密の字の検査に通して ireru/mae・ireru/ato に置き、入れる台本を --dry で回す（枠 1316）

元の紙：koushu-state の nidaime:shigoto/w1316-kumo-hakaru.md（見・終・後・同・無駄・守る事は元の紙のまま）。元の紙のする事 1 と 4 の分。分け 1 が済んでから。

## する事
1. `~/.claude/job-stack.json` が在る台の直す前の字（`~/.claude/push-mine.ps1.w1314-mae`）と直した後の字（分け 1 が済んだ後の `~/.claude/push-mine.ps1`）を、いつもの秘密の字の検査に通す。通った物だけを koushu-handan の `w1314-okurinaosu/ireru/mae/push-mine.ps1` と `w1314-okurinaosu/ireru/ato/push-mine.ps1` に写す（~/.claude の本物は触らない）。通らなかったら置かず、引っかかった行の番号と種類（字そのものは書かない）を返りに書く。
2. `w1314-okurinaosu/ireru/ireru1314.js` を `--dry` で回し、合った数（DRY・PUT・ALREADY・STOP・FAIL のどれが出たか・違いの当たった所の数）を `w1314-okurinaosu/ireru/kekka-w1316-dry.md` に書く。

## 触る物
- koushu-handan の `w1314-okurinaosu/ireru/` の下だけ（mae/・ato/・kekka-w1316-dry.md）。~/.claude は読むだけ。

## 本人の言葉
- 「両方は両方だろうが。」（1-1 12:54）
- 「やって」（1-2 15:04・字・「1314の台本の新しい版を、公開の置き場に載せて雲で測っていい？」への答え。載せる前に、いつもの秘密の字の検査に通す、と言ってある）
- 決：「測らないとダメだ」

## 守る事
settings・hook・許し・門・署名・stable タグに触らない。秘密の字の検査と pre-push の検査は緩めない。--no-verify・--force・reset --hard は使わない。ファイルを消さない。二台で同じファイルを同時に触らない。
