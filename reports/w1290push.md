# w1290push：枠 1290 の押しの続き

状態：終わり — 23:42

押し（印 w1290push）：通った。origin/main の頭が a1b5ea9f38（紙 w1290-shirushi）。
列：kakari sumi 1290 --commits a1b5ea9f38 →「済み」（本物の列で 1290 ふつう・ichidai・済み）。済んでいない枠は最後の段の 1177・1178（1178 は途中2）だけ。
公開のパネル：panel-ver.txt 429（手元の PANEL_VER 429 と同じ）。
一代目：kakari.js 2e397e6b・job-sync.js b7cd991f（直しの後の字・入っている）。
残り1件：
1. 二代目へ入れる（まだ）。二代目の窓で下の一行を打つ（見るだけなら末尾に --dry）。PUT か ALREADY が出れば済み。job-sync.js が無いので SKIP job-sync で kakari.js だけ入る。
git -C ＄HOME\Desktop\mahjong\koushu-handan fetch -q origin main; git -C ＄HOME\Desktop\mahjong\koushu-handan show origin/main:w1290-shirushi/ireru1290.js | Out-File -Encoding ascii ＄env:TEMP\ireru1290.js; node ＄env:TEMP\ireru1290.js
見た：git log origin/main の頭・kakari.js narabi の 1290 の行・公開の panel-ver.txt・手元の kakari.js と job-sync.js の SHA256・w1290-shirushi/README.md
見ていない：二代目の台の kakari.js（手元に無い）・本物の列で印が付く所を動かして見る事
自分で足した：無し
条件：押しが通る｜合格｜origin/main の頭が a1b5ea9f38
条件：kakari sumi 1290｜合格｜narabi の 1290 の行が「済み」
条件：本物の列と公開のパネルの番号を見る｜合格｜列の残りは 1177・1178／panel-ver.txt 429
条件：二代目へ入れる｜未実行｜二代目の台で打つ一行を上に置いた
