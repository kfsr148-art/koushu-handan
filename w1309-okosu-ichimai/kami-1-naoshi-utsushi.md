# 分け 1：idle-wake.js の retsuToreru で、分けた枠は紙を一枚ずつ見て、やれる紙が一枚でも在れば「取れる」に数える（枠 1309）

- 元の紙：shigoto/w1309-okosu-ichimai.md（する事の 1 と 2・「後」と「無駄」）
- 本人の言葉（1-2 08:13・声）：「2が余ってるのに使えてないっていう。」／（1-2 11:25・声）「ニンニクで。」（やれない紙が一枚まざると残りの紙も取りに行かないのを直す）／決め：「余計なもん足すなよ」／決め：「測らないとダメだ」
- 見立て：~/.claude/idle-wake.js の retsuToreru（174 行目あたり）は、分けた枠（x.wake）も `K.yareruMiru(st, cache, x, who, '')` と紙の名を渡さずに見る。yareruMiru は名が無いと済んでいない紙の全部の字を合わせて yareruOf に掛けるので、一枚でもこの台で揃わない道が在ると枠ごと ok=false になる。kakari.js の toru は一枚ずつ見ている。

## する事
1. 先に控え `~/.claude/idle-wake.js.w1309-mae` を写す。
2. retsuToreru の中で、x.wake の枠だけ、`K.wakeAki(x)`（誰も走らせていない紙の名）を一枚ずつ `K.yareruMiru(st, cache, x, who, <紙の名>)` で見て、一枚でも ok なら取れる枠に数える。分けていない枠は今のまま。ほかは足さない（「余計なもん足すなよ」）。
3. `node --check ~/.claude/idle-wake.js` を通す。通らなければ控えへ戻す。
4. 写しの列（KAKARI_STORE に写しの置き場・IW_RETSU は使わない・本物の列・ntfy・push・claude -p を作り値から叩かない）で、分けた枠に「この台でやれない紙」を一枚と「やれる紙」を一枚以上混ぜ、30分・1時間・2時間と刻を進めて早回しする。直す前（控え）と後で、分けた紙が取れるのに誰にも取られずに残った分を同じ数え方で数え、koushu-handan の w1309-okosu-ichimai/ に試しの台本と結果（kekka-1.md）を置く。

## 触る物
- ~/.claude/idle-wake.js（常駐が今読んでいる）と控え idle-wake.js.w1309-mae
- koushu-handan/w1309-okosu-ichimai/ の下（写し・試しの台本・kekka-1.md）

## 守る事
- settings・hook・許し・門・署名・stable タグ・再起動の台本（jibun-saiki まわり）に触らない。ファイルを消さない。git の add・commit・push をしない。
