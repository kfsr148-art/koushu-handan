# w1339 分け 4：ireru.js を一代目の写しに当てて ato.js と比べた（2027-01-03）

測った台本：w1339-shirushi/hakaru-4.js（一時の家に w1337-shirushi/mae-ichidai.js を kakari.js として写し、ireru.js --home で二度当てる。本物の ~/.claude/kakari.js には当てていない）

## 直す前（分け 18 の ireru.js・commit 95c736cf0 の形）
- 一度目：PUT・exit 0。当てた後 132985 バイト／ato.js 133035 バイト。バイトでも LF の字でも ato.js と同じにならなかった
- ずれ：(1) 足す二行の書き添え（// の後）の字が ato.js と違う（ireru は英字だけ・ato は日本語の書き添え）。(2) 13・15 の塊（if (x.wake && !x.taken) {…}）の場所が、ato.js では taken が他の台の行の後、ireru では前
- 働きは同じ（塊は !x.taken の時だけ入るので、x.taken の行と前後しても通る道は変わらない）が、字は同じでない
- 二度目：ALREADY・exit 0・ファイルは一字も変わらず

## 直した事（ireru.js）
- NEU を ato.js の行と一字ずつ同じにした（書き添えの字と塊の場所）。SPEC の ato の sha を新しい当てた後の字に替えた（二代目 aad2ed13…・一代目 8db6255e…＝ato.js の LF の sha）

## 直した後（二回測った・二回とも同じ）
- 一度目：PUT・exit 0。当てた後の sha 49c239b8…・133035 バイト＝ato.js とバイトで同じ（CRLF のまま）
- 二度目：ALREADY・exit 0・一度目の後とバイトで同じ（何も変えない）
- 控え kakari.js.w1339-mae は mae-ichidai.js とバイトで同じ
- 二代目の ~/.claude/kakari.js の写しにも当てた：PUT → もう一度 ALREADY

かかった分：およそ 15 分（見込み 5 分。直しを足した分延びた）
