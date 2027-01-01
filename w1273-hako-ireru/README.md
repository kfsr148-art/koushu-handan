# 紙 w1273-hako-ireru（枠 1273）：箱の仕組みを、まだ入っていない台（一代目）にも入れた

取った刻：2027-01-01 17:14:29（一代目の窓・枠 1279 の鈴で kakari.js toru）。入れたのは 17:17〜17:20。

## 入れた物（一代目の本物 `~/.claude`・紙の順のとおり）
1. `ireru1264.js` → kakari.js（7 か所・node --check 通る）
2. `ireru1265.js` → kakari.js（6 か所）。`nidaime-shigoto.ps1` はこの台に無いので SKIP（紙のとおり kakari.js だけで足りる）
3. `ireru1270.js` → kakari.js（11 か所）。ps1 は同じく SKIP
4. `ireru1272.js` → kakari.js と `yoshi-btn-recv.js`（段の切り替えの受け手 `dan`）
5. `ireru1271.js` → kakari.js（9 か所）。一回目は書いた後の node --check で落ちて自分で元へ戻った（同じ字は写しで通っていた・今の本物も通っていた）。1277 の前の写し（`kakari.js.w1277-mae`＝1272 の後・写しと同じ字）へ戻し、1271→1277 を一度だけ打ち直して通った。止まりの控え：tomari「枠 1273 ireru1271」（一時）
6. `ireru1277.js` → kakari.js（2 か所）

写し（前の字）：`kakari.js.w1264-mae`〜`w1277-mae`・`yoshi-btn-recv.js.w1272-mae`・一回目の落ちた後の字 `kakari.js.w1273-1271ochi`。ファイルは消していない。

## 照らし（決：「測らないとダメだ」）
- kakari.js：前 SHA256 `61588f74…` → 後 `7e874f69…`。先に写し（scratch）で六つを同じ順に入れた字と一字も違わない（cmp 一致）。
- `w1277-tsuzuki-sumi/ato-b/kakari.js`（`70451c4c…`）との違いは 14 行だけで、全部この台が前から持っている直し（枠 1182 済みの枠に紙を足したら列に戻す・枠 1226 y<枠>- の紙・枠 1255 空きメモリの床 0）。箱の仕組み（1264・1265・1270・1271・1272・1277）の字は同じ。
- yoshi-btn-recv.js：前 `2060a7d5…` → 後 `3b25d088…`（dan の受けが入った）。
- 本物の列：`kakari.js toru-na 1273` → `{"waku":"1273","tsuzuki":true,"kakanai":false}`（自分の取りかけ）、`kakari.js hako` → `{"hako":[],"kazu":{}}`（箱は 0 件）。

## 無駄
入れ替えにかかった分：約 6 分（17:14 取る → 17:20 照らし済み）。うち 1271 の打ち直しで約 1 分。

版は上げない（本体・パネルには触っていない）。settings・hook・許し・門・署名・サインイン・stable タグには触っていない。
