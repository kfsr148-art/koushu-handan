# 枠 758 の下書き：手が空いた時に「速くする番」を受信箱へ一行（写しだけ・本物は未変更）

## 1. 今の worker-wake の道（読んだ行）

| どこ | 何を見て | 何をする |
|---|---|---|
| inbox-watch.ps1 317〜319 `Test-WorkerWakeOn` | `~/.claude/worker-wake.txt` の一行目が `on`（今は on） | 起こしてよいかの切り替え。毎回読む |
| inbox-watch.ps1 1575〜1592 `Check-Todo`（巡回 3194〜3195 で毎巡） | 受信箱 `inbox.txt` の `[ ]` 行の数が前の巡より増えたか | 増えて worker-wake が on なら旗を立て、`Wake-Claude` を起こせるまで毎巡試す |
| inbox-watch.ps1 320〜373 `Wake-Claude` | 使用量の上限（`Check-UsageHold`）／`watch-state.txt` 一行目が `run:`／`state-decide.js --alive 1` の steps>0・stat 作業中か検査中／走っている仕事 `claude-worker` | どれかに当たれば起こさない。当たらなければ `Start-Job` で `claude -p <受信箱を読む頼み> --permission-mode auto --settings no-hooks.json`（367 行）。`worker.pid` に job=番号（122・369 行） |
| kumo-wait.ps1 528 | 雲の走りが終わった | `Wake-Claude -Custom <続きの頼み>`（同じ門を通る） |
| inbox-watch.ps1 3151〜3162 `Run-IdleWake` → idle-wake.js | 窓が待機 120 秒・段の台帳に未着手（[ ]） | 受信箱へ一行（窓は rewake.js の道で起きる） |

作法50 五に合うか：合う。働き手は `--permission-mode auto`（窓と同じ許しの一覧の中）で、`--settings no-hooks.json` の中身は `{"disableAllHooks":true}` だけ（仕掛けを切るだけで、許しの行は足していない）。`--dangerously-skip-permissions` や `--allowedTools` は使っていない。

## 2. 足した物（写し）

- `wake/hayaku-ban.js`（新しい台本・本物へは `~/.claude/hayaku-ban.js` として置く）
  - 入れる条件（全部）：窓が待機（`done:`／`idle:`）で **600 秒**以上・`win>=1`／再起動の帯（02:55〜04:45）でない／使用量の止まりでない（`reboot-hold.js --usage-only`）／`job-steps.txt` と `job-stack.json` に `[ ]`・`[決]`・`[雲]`・`[刻]` が無い／`orders-open.tsv` に開いた行（状態が空・受領・未了…）が無い／受信箱に `[ ]` が無い／`hayaku-ban.tsv` に「入れた」のまま済んでいない件が無い。
  - 入れる行：`[ ] 刻  速くする番：reports/w758.md の表 1 の順 N「どこ」を一つ取り、/imozuru で元を確かめ案を比べて直し、前後の分を札に（済んだら node ~/.claude/hayaku-ban.js done N・直さないなら skip N 訳。…）`
  - 控え `~/.claude/hayaku-ban.tsv`（刻／順／鍵／状態＝入れた・済・直さない／訳）と記録 `hayaku-ban.log`。
  - 窓の側：`node ~/.claude/hayaku-ban.js done <順>`／`skip <順> 訳`／`list`／`--dry`（入れずに訳だけ）。
  - 待機 600 秒にした訳：idle-wake.js（120 秒）の段の起こしを先に通し、手が本当に空いた時だけ入れるため。
- 「済」の持ち方：**hayaku-ban.tsv で持つ**。訳：w758.md は koushu-handan の git にある報告で、見張りが書き込むと commit されない差分が repo に残る（pre-commit・split の見張りにも触れうる）。報告は出した時の記録のまま据え、状態は他の台帳と同じく `~/.claude` に置く。鍵は「どこ」の頭 40 字（順の番号は表を書き直すと替わるため）。
- `wake/inbox-watch.ps1`（写し）：`Run-IdleWake` の中、idle-wake.js を切り離して起こす try の直後に 6 行足しただけ（元 3161 行の後ろ）。毎分一度、`node hayaku-ban.js` を同じく切り離して起こす（待たない）。元の写しは `wake/inbox-watch.ps1.orig`。

```
  # 枠 758（2026-12-15）：手が空いている時（段・枠・受信箱が空で窓が待機 10 分）に、速くする番（reports/w758.md 表 1 の次の一件）を受信箱へ一行。同じく切り離して待たない。
  try {
    $psh = New-Object System.Diagnostics.ProcessStartInfo; $psh.FileName = 'node'; $psh.Arguments = '"C:/Users/user/.claude/hayaku-ban.js"'
    $psh.UseShellExecute = $false; $psh.CreateNoWindow = $true
    [void][System.Diagnostics.Process]::Start($psh)
  } catch { Say ('速くする番を起こせなかった: ' + $_.Exception.Message) }
```

kumo-wait.ps1 は触っていない（雲の終わりの起こしだけの台本で、手待ちの見分けを持たないため）。

## 3. 試しの結果

- 構文：`inbox-watch.ps1`（写し）を PSParser の Tokenize で 27693 字句・誤り 0。BOM あり・改行は元と同じ LF だけ（CR 0）。`hayaku-ban.js`・`test.js` は `node --check` 通る。
- `node wake/test.js`（作り値の置き場 `C:/Users/user/AppData/Local/Temp/koushu-w758-wake/`・終わりに消す）：**PASS 17 / FAIL 0**。
  - 台帳が空・待機 20 分 → 一行入る／控えに「入れた」
  - 二度目は入らない（受信箱に未処理がある間・受信箱を [x] にしても done していない間）
  - `done 1` の後は順 2 が入る／全部「済」「直さない」なら入らない／表 2 の行は拾わない
  - 入らない：job-steps の `[ ]`・`[決]`／job-stack の預け／orders-open の未了・空の状態／受信箱の未処理／窓が `run:`／待機 10 分未満／`win=0`
  - claude -p（`CLAUDE_CODE_ENTRYPOINT=sdk-…`）からは入れない
  - 本物の reports/w758.md の表 1 は 8 件読める（読むだけ）
- 本物の状態で `--dry`（読むだけ・HB_NOUSAGE）：「入れない：窓が待機でない（run）」。本物の `~/.claude/hayaku-ban.*` は作っていない。

## 4. 窓が本物へ入れる手順（作法29：知らせの要＝inbox-watch.ps1）

1. 写しを取る：`cp ~/.claude/inbox-watch.ps1 ~/.claude/inbox-watch.ps1.bak-20261215-758`
2. 直す：`wake/hayaku-ban.js` を `~/.claude/hayaku-ban.js` へ置く。`inbox-watch.ps1` の `Run-IdleWake` の `catch { Say ('窓の起こし役を起こせなかった: ' …) }` の直後に、上の 6 行を Edit で足す（一意：その catch の行は一本だけ）。本物が写しを取った後に変わっていれば、`git diff --no-index wake/inbox-watch.ps1.orig wake/inbox-watch.ps1` の 6 行だけを当てる（ファイルごと上書きしない）。
3. 構文検査：`powershell -NoProfile -Command "$e=$null; [void][System.Management.Automation.PSParser]::Tokenize((Get-Content -Raw -Encoding UTF8 'C:/Users/user/.claude/inbox-watch.ps1'),[ref]$e); $e.Count"` が 0。`node --check ~/.claude/hayaku-ban.js`。通らなければ 1 の写しから戻す。
4. 常駐の起こし直し：`wscript "C:\Users\user\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\ClaudeInboxWatch.vbs"`。効いたか＝常駐の起動時刻 ＞ 台本の更新時刻（`-File …inbox-watch.ps1` で終わる物だけ数える・作法29）。
5. 入れた後の見方：`node ~/.claude/hayaku-ban.js --dry`（訳が出る）・`~/.claude/hayaku-ban.log`。

## 気になる所（直していない）

- 受信箱に一行入ると、待機中の窓は rewake.js の道で起き、同時に worker-wake が on なので `Check-Todo` → `Wake-Claude` も通りうる（段 0・待機なので門を抜ける）。窓と働き手の二つの手が同じ行を読む形は、idle-wake.js の行や鈴の行でも今と同じ。速くする番の行だけ片方に寄せたいなら、窓の側で受ける前提で行の頭に印を足し `Count-Todo` で数えない、などが要る（今回は入れていない・枠に無い）。
