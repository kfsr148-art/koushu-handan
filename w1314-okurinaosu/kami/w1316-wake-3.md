# 紙 w1316-kumo-hakaru の分け 3：雲で、直す前と後の断られた押しを 30分・1時間・2時間の早回しと12人同時の二回で測り、済みの印まで見る（枠 1316）

元の紙：koushu-state の nidaime:shigoto/w1316-kumo-hakaru.md（見・終・後・同・無駄・守る事は元の紙のまま）。元の紙のする事 2 の分。分け 2 が済んで ireru/mae・ireru/ato が main に載ってから。

## する事
1. 雲の Windows の走り（新しい workflow 一本）で、`w1314-okurinaosu/ireru/mae/` と `ireru/ato/` の push-mine.ps1 と、試しの台 `w1314-okurinaosu/tameshi/` を使い、写しの倉（走りの中に作る bare の倉）と写しの列で回す。本物の倉・本物の列・本物の ntfy には一度も押さない（作法14）。
2. 30分・1時間・2時間と刻を進めた早回しで、直す前と後の「断られた押しの数」「手元で済んでから済みの印が付くまでの分」「済みの印の無い済んだ紙」「残った stash」を同じ数え方で数える。
3. 12人同時で二回、見張りの代わりが state.json と ntfy-latest.txt を書き換え続ける中で、押す・重なる・送り直す・済みにするを回し、消えた変更 0・二重に押した物 0 を見る。
4. 結果を `w1314-okurinaosu/kumo/kekka-w1316.md` に書く（走りの番号付き）。走りを起こす前に `gh run list --limit 5` で走っている分を見る。待つ側には timeout を付け、雲待ちに登録する。

## 触る物
- koushu-handan の `.github/workflows/w1316-okurinaosu.yml`（新しく足す一本だけ）と `w1314-okurinaosu/kumo/` の下。~/.claude は触らない。

## 本人の言葉
- 「やって」（1-2 14:41・字・「1314の測る試しを、雲で回していい？」への答え）
- 「やって」（1-2 15:04・字・公開の置き場に載せて雲で測る事への答え）
- 決：「測らないとダメだ」
- 決め：「余計なもん足すなよ」

## 守る事
settings・hook・許し・門・署名・stable タグに触らない。秘密の字の検査と pre-push の検査は緩めない。--no-verify・--force・reset --hard は使わない。ファイルを消さない。二台で同じファイルを同時に触らない。
