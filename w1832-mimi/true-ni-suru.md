# 耳打ちを true に替える一手（紙 1832 が書いておく・まだしない）

前に置く条件：紙 1826 の声（耳打ちの advy- 1,743 本）が全部 voice/ に入り、`node w1832-mimi/tameshi.js gyou` の「手元に声の無い名」が 0 になっていること。一本でも無いと playAdvice は片を飛ばし（opt）、字と声がずれる（`w1813-mimi/bamen-ireru.md`「声と字を同じにする決め」）。

行の番号は v1660（紙 1832 の commit）の木で数えた物。触る前に数え直す。

## 触る行

| # | ファイル:行 | 何をする |
|---|---|---|
| 1 | `parts/koushu-handan/40-advice-text.js.part:2398`（組んだ `koushu-handan.html:4556`） | `  const ADV_MIMI_ON = false;` を `true` にする。旗はこの一本だけ。後ろの注は変えてよい。`ADV_W477_ON = true;` の行（40:2396）は字を変えない |
| 2 | `parts/koushu-handan/10-head-css.html:2`（`data-ver`）・`parts/koushu-handan/20-markup-boot-room.html:130`（`verTag`）・`ver.txt` | 版を一つ上げる（三つ同じ値・作法4） |
| 3 | `voice-used.txt` | `node w1825-mimi/daichou-ireru.js` → `node pack-site.js --make-manifest` で耳打ちの声を公開の荷の台帳へ（手で書かない） |
| 4 | `check.js:326`（`dialNames.forEach(n => advNames.push(n));` の次） | 耳打ちの声の名も「在るか」「台帳に在るか」（318〜344）で見させる一行：`try { require('./voice-advice-mimi.js').entries().m.forEach((v, k) => advNames.push(k)); } catch (e) { ng('耳打ちの声の台本が読めない: ' + e.message); }`。これで 363〜364 の「台本に無い advy- は引退」にも数えられなくなる |
| 5 | `koushu-handan.html` | 手で直さない。`node tools/split-build.js build koushu-handan` |
| 6 | `serifu.txt`・`serifu-adv.txt` | `node serifu-extract.js`（版を上げて部品を直し終わってから） |

触らない：`voice-advice-mimi.js`・`voice-plan/dial.txt`・`voice-yomi-fix.json`（紙 1826 の物）、`ADV_MIMI` の一行（直すなら `w1825-mimi/tooru.tsv` を直して `node w1832-mimi/hyou.js` で作り直す）。

## 見る検査（押す前）

- `node --check`：本体の `<script>`（pre-push と同じ）と触った .js
- `node tools/split-build.js check koushu-handan`
- `node w1832-mimi/hyou.js --check`（部品の ADV_MIMI が tooru.tsv と一字も違わない）
- `node voice-advice-mimi.js --check`（台本が表と同じ）
- `node w1832-mimi/tameshi.js gyou`：食い違い 0・手元に声の無い名 0・voice-used に無い advy- 0
- 雲：`scratchpad/jobs/w1832-mimi-tameshi.js` を回し直す（旗が true になると、写しで true にする所が無くなるので、tameshi.js の `FLAG_F`／`FLAG_T` を入れ替えてから。旗 false の前後比べは「直す前」を true にする前の commit にして、六場面の手だけ違い・none の手は違い 0 を見る）
- 雲の check-fast（check.js の声の段 318〜344 が耳打ちの声も「在る」「台帳に在る」）と check.yml が緑
- `node serifu-extract.js --check`

## 戻す時

`const ADV_MIMI_ON = true;` を false に戻して版を一つ上げるだけ（今の部品・ADV_W477・advLines は一つも消していない）。
