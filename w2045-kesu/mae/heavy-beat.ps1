# heavy-beat.ps1 — 生存の刻を、重い帯では間引いて打つ（2026-09-05・飽和の回避-1 ②）。
#   ＊生存の手は `-Kind heartbeat` が要るので、関門から素通しできない。ここで包む。
#   ＊中の手（hook-notice.ps1）には触っていない。**呼ぶか呼ばないか**だけを決める。
$ErrorActionPreference = 'Continue'
$Root = 'C:\Users\kokoa\.claude'
$Heavy = Join-Path $Root 'heavy.txt'
$Last  = Join-Path $Root 'heavy-last-beat.txt'
$Skip  = Join-Path $Root 'heavy-skip.log'
# ---- 足跡の帳面を外から刈る（2026-09-06・入口の固まり-2 ④）----
#   ＊巡回は段を刻むたびに watch-step-log.txt を**丸ごと読み直す**（8段＝一回に8度）。
#     帳面が 7479行・363KB まで育っていたので、入口の一段だけで 2.8MB を読む勘定になる。
#     00:52／01:0x／01:07〜01:19 に「開始」「控えを読んだ」で固まったのはこの重さ。
#   ＊**巡回の作りには触らない。**帳面を外から小さく保つだけで、読む量がそのまま減る。
#   ＊刈った分は捨てずに watch-step-log.old.txt へ送る（後から辿れるように）。
try {
  $slp = Join-Path $Root 'watch-step-log.txt'
  $old = Join-Path $Root 'watch-step-log.old.txt'
  $KEEP_STEP = 800
  if (Test-Path -LiteralPath $slp) {
    $ln = @(Get-Content -LiteralPath $slp -Encoding UTF8)
    if ($ln.Count -gt ($KEEP_STEP + 200)) {
      $cut = $ln[0..($ln.Count - $KEEP_STEP - 1)]
      Add-Content -LiteralPath $old -Value $cut -Encoding UTF8
      Set-Content -LiteralPath $slp -Value $ln[($ln.Count - $KEEP_STEP)..($ln.Count - 1)] -Encoding UTF8
    }
    # 送り先も太らせない（古い順に捨てる）
    if (Test-Path -LiteralPath $old) {
      $lo = @(Get-Content -LiteralPath $old -Encoding UTF8)
      if ($lo.Count -gt 20000) { Set-Content -LiteralPath $old -Value $lo[($lo.Count - 20000)..($lo.Count - 1)] -Encoding UTF8 }
    }
  }
} catch { }

$EVERY_SEC = 0           # **生存は間引かない**（帯の中でも毎回そのまま走らせる）
#   ＊枠の指示は「10分→20分」だったが、**生存はどんな値でも間引けない**。
#     一．予定表の起こしは PT10M。要る間隔を10分より長くすると、10分の回が
#         見送られ、通るのは20分の回になる。20分は watch-notify の
#         $STALE_MIN（15分）を超えるので、**帯のたびに嘘の🪟が鳴る**。
#     二．10分より短くしても駄目だった。生存が予定表の刻からずれた所で一度入ると
#         （手で入れた回など）、**次の回がその間隔に足りずに見送られ、
#         そのまた次まで空く**。9分にした 18:12:08 の回がこれで、18:18 が
#         見送られて 18:28 まで16分空く形になった。
#   ＊15分の物差しを動かすのは判定に触るので採らない。よって**間引きは見張りだけ**にした。
#     生存は帯の中でも毎回走る。帯で効くのは見張り（毎分→5分）だけになる。
#   ＊枠の指示は「10分→20分」だったが、**生存はそもそも間引けない**。
#     予定表の起こしは PT10M（10分ごと）。要る間隔を10分より長くすると、
#     10分の回が見送られ、**通るのは次の20分の回**になる。20分は
#     watch-notify の $STALE_MIN（15分）を超えるので、**重い帯のたびに
#     嘘の「生存が途切れています」🪟 が鳴る**。
#     12分にしても同じ（720秒＞600秒なので10分の回は必ず見送られ、実際に20分になる）。
#   ＊15分の物差しを動かすのは判定に触るので採らない。よって**9分**にして、
#     10分ごとの回が毎回そのまま通るようにした。**間引くのは見張りだけ**。
#   ＊枠の指示は「10分→20分」だったが、**20分では見張りが「途切れ」と判ずる**。
#     watch-notify.ps1 の $STALE_MIN は 15分で、生存行がそれより古いと
#     stale: → 🪟 異常（手が要ります）を立てる。20分に落とすと、
#     **重い帯のたびに嘘の異常が鳴る**。
#   ＊判定（15分の物差し）に触るのは止めた（土台のため）ので、**こちらを12分にした**。
#     10分→12分でも起こしは減り、15分の物差しには掛からない。
$HEAVY_MAX_MIN = 30

function Now-Sec { [int]((Get-Date).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds }

$heavyOn = $false; $why = ''
try {
  if (Test-Path -LiteralPath $Heavy) {
    $first = (((Get-Content -LiteralPath $Heavy -Raw -Encoding UTF8) -replace '^﻿', '').Trim() -split "`r?`n")[0]
    $at = $null
    try { $at = [datetime]::ParseExact($first.Substring(0, 19), 'yyyy-MM-dd HH:mm:ss', $null) } catch { }
    if ($at -and ((Get-Date) - $at).TotalMinutes -le $HEAVY_MAX_MIN) {
      $heavyOn = $true
      if ($first.Length -gt 20) { $why = $first.Substring(20).Trim() }
    }
  }
} catch { }

if ($heavyOn) {
  $prev = 0
  try { if (Test-Path -LiteralPath $Last) { $prev = [int](((Get-Content -LiteralPath $Last -Raw -Encoding UTF8) -replace '^﻿', '').Trim()) } } catch { }
  $now = Now-Sec
  if ($prev -gt 0 -and ($now - $prev) -lt $EVERY_SEC) {
    try {
      Add-Content -LiteralPath $Skip -Encoding UTF8 -Value (
        (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  beat        重い帯のため見送り（前の回から ' +
        ($now - $prev) + '秒・要る間隔 ' + $EVERY_SEC + '秒）：' + $why)
    } catch { }
    exit 0
  }
  try { Set-Content -LiteralPath $Last -Value ([string]$now) -Encoding UTF8 } catch { }
} else {
  try { if (Test-Path -LiteralPath $Last) { Remove-Item -LiteralPath $Last -Force } } catch { }
}

# ＊**新しい powershell を起こさない**（2026-09-05 に踏んだ）。
#   包みから -File で呼ぶと powershell の立ち上げが二重になり、2分の上限に当たって
#   生存が30分止まった（15:48:44 → 16:20:20）。同じ中で呼べば一つで済む。
& (Join-Path $Root 'hook-notice.ps1') -Kind heartbeat
exit $LASTEXITCODE
