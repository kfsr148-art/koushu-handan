# 枠 940 の下見（棚 #90：一枠済んだら窓の会話を切る）— 2026-12-21

何も変えずに読んだ所と、938 の札が出た後に入れる形。

## 今の作り（読んだ所）
- 会話を畳む仕掛けはもうある：`~/.claude/inbox-watch.ps1` の `Check-ClearNote`（2769 行あたり）。
  手待ち（`Is-Idle`：台帳の未了0件・ヨシ待ち0件・走っていない）で、今の会話の綴り（projects の一番新しい .jsonl）が 15MB を超えたら、
  `send-text.ps1 -Text /clear` で窓へ打つ。打った印は `clear-sent.txt`（綴りが敷居を下回るまで黙る）。
- もう一つ：私用メモリが 1500MB を超えた時も `/clear`（2049 行あたり）。
- 続けて枠がある時、窓は止まらない：Stop の鉤 `~/.claude/stop-continue.js`（turn-mark.js が呼ぶ）が、
  台帳に手つかずの枠があれば止まりを差し止めて次の枠へ進ませる（7 回まで）。
  → 枠が続く間は手待ちにならず、15MB の敷居に届くまで一つの会話が伸び続ける。これが「長い会話の分 89.9%」の元。

## 入れる形（推し）
1. `job-sync.js card-out` が札を出した時、`~/.claude/clear-want.txt` に札の刻と枠を書く（一枠済んだ印）。
2. `stop-continue.js`：`clear-want.txt` がある時は差し止めない（窓を止まらせる）。
3. `inbox-watch.ps1`：`clear-want.txt` があり、窓が手番を閉じて手待ちなら（台帳の未了は数えない）、
   大きさを問わず `/clear` を打ち、少し置いて `next` を打つ（受信箱・台帳の残りから次の枠を新しい会話で始める）。打ったら `clear-want.txt` を退ける。
4. 新しい会話の頭：SessionStart の鉤（hook-notice.ps1・handover）と `omoide.js`・resume-note から前の事を拾う（今ある道）。
5. 測り：切る前と後の一枠あたりの使用量（`use-where.js`・`use-snap.js`）。決めの紙の読み直しの分も数える。

## 守る事
- 走っている最中は打たない（今の Check-ClearNote と同じ）。
- `inbox-watch.ps1` は知らせの要：写し（.bak-日付）→直す→Tokenize→起こし直し（作法29）。
