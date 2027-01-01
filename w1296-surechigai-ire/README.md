# w1296-surechigai-ire：w1294 の直し（再起動の直前に途中で返っても残りの紙が消えない）を一代目にも入れた（紙 w1296-surechigai-ire・枠 1296）

本人の言葉（1-1 12:54）：「両方は両方だろうが。」／決め：「余計なもん足すなよ」

## 入れた（一代目・job-stack.json の在る台）
- `origin/main:w1294-surechigai/ireru1294.js` を README の通りに当てた（`--dry` を先に通してから本番）。
- 前 SHA256 `baf7b44e…`（＝`w1294-surechigai/ichidai-moto/kakari.js` と同じ）→ 後 `6396eefb…`（＝`w1294-surechigai/ichidai-ato/kakari.js` と同じ）。目印 4 か所・node --check 通る。
- 前の字の控え：`~/.claude/kakari.js.w1294-mae`（ireru1294.js が残した物）と `~/.claude/kakari.js.w1296-mae`（窓が先に取った写し）。戻し方はどちらかを `kakari.js` に写し戻す。
- 変えた物は `~/.claude/kakari.js` だけ。settings・hook・許し・門・署名・stable タグには触っていない。

## 試し（入れた本物の `~/.claude/kakari.js` を、写しの列で・`tameshi1294.js`）
- A（30 分・1 時間・2 時間と刻を進める）：ALL OK（69）。無駄（三つの刻の和）0。→ `kekka-tameshi1294-A-ichidai-honban.txt`
- B（12 人同時・二回・20 枠・回している間に台を一つずつ再起動）：ALL OK（12）。
  - 一回目：20/20 済み・手放しの後に返った紙 4・消えた残りの紙 0・手放し無しの二重取り 0・無駄 0。
  - 二回目：20/20 済み・手放しの後に返った紙 7・消えた残りの紙 0・手放し無しの二重取り 0・無駄 0。
  - → `kekka-tameshi1294-B-ichidai-honban.txt`

## 無駄（紙が全部返り済みなのに済まずに列に残った仕事の数・w1294 と同じ数え方）
- 写しの列：入れる前の字（w1294 の `kekka-tameshi1294-*-moto.txt`）A 15・B 2／3 → 入れた後 A 0・B 0／0。
- 本物の列（1-2 05:3x に読むだけ）：0。
