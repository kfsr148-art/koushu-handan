# w1299-606-ire：旗が無い時はどの枠の部も取れる直し（枠 1295・606行）を、もう一台（nidaime-jibun-saiki.ps1 の在る台）にも入れた（紙 w1299-606-ire・枠 1299）

本人の言葉（1-2 05:04・声）：「ニンニクで、」／（1-1 12:54）「両方は両方だろうが。」
決め：「余計なもん足すなよ」

## 入れた事
- 台本：koushu-handan の main の `w1297-sukunaku-nokori/ireru1297.js`（fbff460e4）を README の通りに使った。
- `--dry`：`DRY: nothing written (PUT would be done)`（目印は1つ・node --check ok）。
- 本当に当てた：`PUT: w1297 is in (kakari.js)`。控えは `~/.claude/kakari.js.w1297-mae`（前の字と同じ SHA256 `477c0905…`）。
- 後：`~/.claude/kakari.js` の SHA256 は `62f0ecfd…`・node --check 通る・もう一度 `--dry` で `ALREADY`。
- 変わったのは toruBubun の一行（`if (hata !== String(waku))` → `if (hata && hata !== String(waku))`）と上の注二行だけ。ほかは触っていない。
- `mae/kakari.js`＝入れる前のこの台の字・`ato/kakari.js`＝入れた後の字・`ato/tebanasu.js`＝この台の tebanasu.js の写し（試しに使った物）。

## 試し（写しの列だけ・本物の列・gh・ntfy・再起動には触っていない）
`w1297-sukunaku-nokori/tameshi1297.js` と `muda1297.js` を、入れた後の字の写し（`ato/`）に当てた。
- A（刻 30分・1時間・2時間）：ALL OK 23・23・23＝69/69・MUDA 0（`kekka-A-30.txt`・`kekka-A-60.txt`・`kekka-A-120.txt`）。
- B（12人同時・20枠）：一回目 ALL OK（6）・20/20 済み・二重取り0・消えた残りの紙0／二回目 ALL OK（6）・20/20 済み・二重取り0・消えた残りの紙0（`kekka-B-1.txt`・`kekka-B-2.txt`）。

## 無駄（取れるのに取られなかった部の数・同じ数え方 `muda1297.js`）
- 前（`mae/kakari.js`）：旗なし 30分 6・1時間 6・2時間 6（渡った部 0/6）＝18（`kekka-muda-mae.txt`）。
- 後（`ato/kakari.js`）：旗なし 0・0・0（渡った部 6/6）＝0（`kekka-muda-ato.txt`）。
- 旗を 9002 に立てた時は前も後も同じ（9002 の部 2/2 済み・ほかの枠の部 4 は断る）。全部済んだ後に渡った部は前も後も 0。
