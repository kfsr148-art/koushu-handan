# w1805-ireru：二代目の直し四つを一度に入れる台本（紙 1805・1808）

- `ireru14.ps1`：本人が新しく開いた青い PowerShell の窓に一行を一回貼って走らせる（貼る一行は紙 1808 の返りにある・commit の番号で固定し SHA256 を比べてから走る）。
- `moto/`：入れる元。`block-wait.js`・`grep-gate.js`・`kakoi.json` は `w1801-mihari/` と同じ字、`push-mine.ps1` は koushu-state の枝 nidaime の `w1797-oshi/push-mine.ps1` と同じ字、`ireru14-settings.js` は settings.json の二つの args だけを替える／替わったのがそこだけかを見る手伝い。台本は五つとも SHA256 を比べる。
- `tameshi.ps1`：写しの家（%TEMP%）だけで試す 9 件（全部通る／二度目／settings が違う／元が違う／走りの lock／PID の居ない lock／押しの錠／途中で失敗して戻る／役が違う）。見張りに入力を流す試しはしない（紙 1808）。
- `.gitattributes`：このフォルダは字を一つも変えずに入れる（SHA256 が GitHub の取り出しと合うように）。

台本がする事：役が second → 元の五つの SHA256 → 押しの錠（`Local\ClaudeGitPushGate`）と紙の走りの lock（`nidaime-shigoto.lock`・`nidaime-slot-*.lock`、PID が生きていて 80 分より新しい物）が無くなるまで 10 秒おき・20 分まで待つ（錠はそのまま終わりまで持つ） → 今の本物の五つの SHA256（紙 1805 の値・五つとも入れた後の値なら「もう入っている」） → `%TEMP%` で別名に作り SHA256 を比べる → 五つとも `.bak-20261229-w1805` に控える → 一つずつ入れ替え → 入れた後の SHA256・settings の比べ・`node --check`・PowerShell の構文 → 一つでも違えば五つとも控えから戻す。終わりに画面へ一行、`~/.claude/ireru14.log` に同じ字と五つの前と後の SHA256。
