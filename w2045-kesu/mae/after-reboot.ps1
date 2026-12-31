# after-reboot.ps1 — 再起動のあとの通し点検（2026-09-20・再起動の後の点検-1）
#
# なぜ要るか
#   ＊週の再起動（ClaudeWeeklyReboot・土 01:00）で機械が落ちたあと、**戻ってこない物**がある。
#     予定表の一つが無効のまま・常駐が上がらない・ntfy が塞がる・配信が止まる、のどれでも
#     知らせは静かに止まるが、**止まったことを知らせる者がいない**のがいちばん悪い。
#   ＊そこで再起動の10分後に一度だけ回り、**四つを一枚の札にまとめる**。
#     どれか一つでも欠けていれば、題を「🪟 異常です」にして押し送る。
#
# 見る四つ
#   ① 予定表 Claude* … 13件そろっているか、最終結果が良いか
#      ＊0（成功）／267009＝0x41301（走行中）／267011＝0x41303（まだ走っていない）は良しとする。
#        それ以外の非ゼロは欠けとみなす。
#   ② 見張りの生存 … watch-status.log の最終更新が 5分以内か
#   ③ ntfy.sh の応答 … HTTP の数（200 なら良し）
#   ④ 公開側 … notices.json のいちばん新しい札の刻と、panel-ver.txt の字（両方 HTTP 200 で読めるか）
#
# 使い方
#   powershell -NoProfile -ExecutionPolicy Bypass -File after-reboot.ps1
#     -Dry        … 札を立てず、まとめだけを画面へ出す（作り値用）
#     -FakeTasks <数>  … 予定の数を偽る（作り値用）
#     -FakeNtfy  <数>  … ntfy の HTTP を偽る（作り値用）
#
# ログオンのたびに走る枝（2026-09-21・再起動の稽古の直し-2）
#   ＊`-OnLogon` を付けて呼ぶと、**直前の落とし（shutdown の記録・システムの id=1074）が
#     60分以内のときだけ**点検して札を立てる（2026-09-28 に 30→60分。立ち直りに38〜44分かかった回で札が出ていなかった）。ふつうのログオン（落としていない回）は黙って返る。
#   ＊これは `ClaudeCodeAtLogon` の窓を開けるだけの形を補う——09-20 の稽古では窓は立ったが
#     問いが渡らず、**戻ったことを誰も言わなかった**。
#   ＊四つが全部○なら題は「✅ 戻りました（再起動から）」。欠けがあれば今までどおり「🪟 異常です」。
param(
  [switch]$Dry,
  [int]$FakeTasks = -1,
  [int]$FakeNtfy = -1,
  [switch]$OnLogon,
  [int]$FakeShutdownMin = -1,
  [string]$FakeBandPath = '',
  [int]$FakeCardAgeMin = -1,   # 作り値：公開の一番新しい札を何分前とみなすか（2026-11-19）
  [int]$FakeBootMin = -1,      # 作り値：機械が立ち上がってから何分とみなすか（2026-11-19）
  [string]$FakeRebootLine = '' # 作り値：reboot.log の最後の一行の代わり（2026-11-19）
)
$ErrorActionPreference = 'Continue'
$Root = 'C:\Users\kokoa\.claude'
$Say  = Join-Path $Root 'ntfy-say.ps1'
# ＊数えるのは**登録されている**予定（2026-09-22 に改めた）。2026-09-21 までは有効な物だけを数えていたが、
#   わざと無効にした ClaudeSweepChecks が落ちて 12件になり、欠けの札が立った。いまは13件を数え、意図しない無効は別に挙げる。
# ＊2026-09-29 に ClaudeUpdate（claude update・02:40／14:40）を足して14件にした。
# ＊2026-11-20（枠O）：三段目で ClaudeDailyNotice・ClaudePipeCheck・ClaudeShiyouDocs を外したので、要る予定を13件に改めた（15:10 の🪟「13件・14件要る」は空鳴り）。
#   名の一覧（$WANT_NAMES）も持ち、件数が合っても名が欠けていれば挙げる。
$WANT_TASKS = 13
$WANT_NAMES = @('ClaudeAfterReboot','ClaudeBoard','ClaudeCodeAtLogon','ClaudeDailyReboot','ClaudeEdgeSweep','ClaudeHomeBackup','ClaudeHookHeartbeat','ClaudeJamWatch','ClaudeRevive','ClaudeShiyouGendo','ClaudeSweepChecks','ClaudeUpdate','ClaudeWatchNotify')
$ALIVE_MIN  = 5
$PUB = 'https://kfsr148-art.github.io/koushu-handan/'
# 2026-11-19 本人の枠：④の札は、パネルが実際に読む置き場（koushu-state の notices.json）で見る。koushu-handan 側の notices.json は札の置き場が移ってから更新されていない
$PUB_STATE = 'https://kfsr148-art.github.io/koushu-state/'
$CARD_STALE_MIN = 45   # パネルの止まり扱い（panel.html の STALE_SEC=2700）と同じ45分

$lines = @()
$bad   = @()

# ---- ログオンの回は、直前の落としが60分以内のときだけ進む ----
$SHUT_MIN = 60
$shutMin = -1
if ($OnLogon) {
  if ($FakeShutdownMin -ge 0) { $shutMin = $FakeShutdownMin }
  else {
    try {
      $ev = Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 1074 } -MaxEvents 1 -ErrorAction Stop
      if ($ev) { $shutMin = [int]((Get-Date) - $ev.TimeCreated).TotalMinutes }
    } catch { }
    # ＊記録が読めない機械のための落ち … 起動の刻で代える。
    if ($shutMin -lt 0) {
      try { $shutMin = [int]((Get-Date) - (Get-CimInstance Win32_OperatingSystem -ErrorAction Stop).LastBootUpTime).TotalMinutes } catch { }
    }
  }
  if ($shutMin -lt 0 -or $shutMin -gt $SHUT_MIN) {
    $msg = ('ログオンの回：直前の落としが ' + $(if ($shutMin -lt 0) { '読めない' } else { [string]$shutMin + '分前' }) +
            'なので、札は立てない（' + $SHUT_MIN + '分以内のときだけ立てる）')
    if ($Dry) { Write-Output $msg } else {
      try { Add-Content -LiteralPath (Join-Path $Root 'after-reboot.log') -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $msg) -Encoding UTF8 } catch { }
    }
    exit 0
  }
}

# ---- ① 予定表 ----
# ＊数え方を Get-ScheduledTask へ替えた（2026-09-22）。前は `schtasks /Query /FO CSV /V` の
#   見出しを英語の綴り（TaskName ／ Scheduled Task State）で当てていたが、**見出しは表示言語で変わる**。
#   窓ありで走らせると English、予定表から wscript で窓なしに走らせると「タスク名」「スケジュールされた
#   タスクの状態」になり、当たりが一件も無い＝**0件と数えた**（09-22 03:10 と 04:55 の札がこれ）。
#   Get-ScheduledTask は表示言語に依らず、昇格も要らない（実測：窓なし・Limited でも13件返る）。
# ＊数えるのは**登録されている**予定。無効の物も件数には入れ、わざと無効にした物
#   （$OFF_OK）以外が無効になっていたら欠けとして挙げる。消えた（＝件数が減った）ことと
#   無効になったことを、どちらも取りこぼさないため。
# ＊ClaudeAfterReboot の前回の結果 1 は数に入れない。1 はこの点検そのものが「欠けあり」で
#   返した値で、一度 1 になると次も 1 を見て欠けを立て、**永久に直らない**ため。1 以外の非零は挙げる。
$TASK_PAT = 'Claude*'
$OFF_OK   = @('ClaudeSweepChecks')
$SELF     = 'ClaudeAfterReboot'
$taskN = 0; $taskBad = @(); $taskOff = @()
try {
  $rows = @(Get-ScheduledTask -TaskName $TASK_PAT -ErrorAction SilentlyContinue)
  $taskN = $rows.Count
  foreach ($r in $rows) {
    if ($r.State -eq 'Disabled') {
      $taskOff += $r.TaskName
      if ($OFF_OK -notcontains $r.TaskName) { $taskBad += ($r.TaskName + '=無効') }
      continue
    }
    $lr = -1
    try { $lr = [int](Get-ScheduledTaskInfo -TaskName $r.TaskName -TaskPath $r.TaskPath -ErrorAction Stop).LastTaskResult } catch { $lr = -1 }
    if ($lr -eq 1 -and $r.TaskName -eq $SELF) { continue }
    if ($lr -ne 0 -and $lr -ne 267009 -and $lr -ne 267011) {
      $taskBad += ($r.TaskName + '=' + $lr)
    }
  }
} catch { $taskBad += ('数えられない：' + $_.Exception.Message) }
if ($FakeTasks -ge 0) { $taskN = $FakeTasks }
$lines += ('① 予定表 Claude* … ' + $taskN + '件' +
           $(if ($taskOff.Count) { '（無効 ' + ($taskOff -join '／') + '）' } else { '' }) +
           $(if ($taskBad.Count) { '・悪い結果 ' + ($taskBad -join '／') } else { '・最終結果は全て良い' }))
$haveN = @($rows | ForEach-Object { $_.TaskName }); $missN = @($WANT_NAMES | Where-Object { $haveN -notcontains $_ })
if ($missN.Count) { $bad += ('名の欠けた予定：' + ($missN -join '／')) }
if ($taskN -lt $WANT_TASKS) { $bad += ('予定が ' + $taskN + '件しかない（' + $WANT_TASKS + '件要る）') }
if ($taskBad.Count) { $bad += ('予定の最終結果が悪い：' + ($taskBad -join '／')) }

# ---- ② 見張りの生存 ----
$aliveMin = 999
try {
  $p = Join-Path $Root 'watch-status.log'
  if (Test-Path -LiteralPath $p) {
    $aliveMin = [int]((Get-Date) - (Get-Item -LiteralPath $p).LastWriteTime).TotalMinutes
  }
} catch { }
$lines += ('② 見張りの生存 … ' + $(if ($aliveMin -lt 900) { $aliveMin.ToString() + '分前' } else { '刻が取れない' }))
if ($aliveMin -gt $ALIVE_MIN) { $bad += ('見張りの生存が ' + $aliveMin + '分前で古い') }

# ---- ③ ntfy.sh の応答 ----
$ntfyCode = 0
try {
  $ntfyCode = [int](& curl.exe -s -S -o NUL -w '%{http_code}' --max-time 15 'https://ntfy.sh/' 2>$null)
} catch { $ntfyCode = 0 }
if ($FakeNtfy -ge 0) { $ntfyCode = $FakeNtfy }
$lines += ('③ ntfy.sh の応答 … HTTP ' + $ntfyCode)
if ($ntfyCode -ne 200) { $bad += ('ntfy.sh が HTTP ' + $ntfyCode) }

# ---- ④ 公開側 ----
$cardAt = ''; $verTx = ''
try {
  $stamp = [int]((Get-Date).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds
  $tmp = Join-Path $env:TEMP ('koushu-after-' + [guid]::NewGuid().ToString('N') + '.json')
  [void](& curl.exe -s -S --max-time 15 -o $tmp ($PUB_STATE + 'notices.json?_c=' + $stamp) 2>$null)
  if (Test-Path -LiteralPath $tmp) {
    $raw = [Text.Encoding]::UTF8.GetString([IO.File]::ReadAllBytes($tmp)).TrimStart([char]0xFEFF)
    $arr = $raw | ConvertFrom-Json
    $top = @($arr) | Sort-Object time -Descending | Select-Object -First 1
    if ($top -and $top.time) {
      $cardT = [int64]$top.time; if ($FakeCardAgeMin -ge 0) { $cardT = $stamp - $FakeCardAgeMin * 60 }
      $cardAt = ([datetime]'1970-01-01').AddSeconds($cardT).ToLocalTime().ToString('MM-dd HH:mm:ss')
      $cardAgeMin = [int](($stamp - $cardT) / 60)
    }
    Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
  }
  $verTx = (& curl.exe -s -S --max-time 15 ($PUB + 'panel-ver.txt?_c=' + $stamp) 2>$null)
  if ($verTx) { $verTx = ([string]$verTx).Trim() }
} catch { }
$lines += ('④ 公開側 … パネルが読む札（koushu-state の notices.json）のいちばん新しい札 ' + $(if ($cardAt) { $cardAt + '（' + $cardAgeMin + '分前）' } else { '読めない' }) +
           '／panel-ver.txt ' + $(if ($verTx) { $verTx } else { '読めない' }))
if (-not $cardAt) { $bad += '公開の notices.json が読めない' }
elseif ($cardAgeMin -gt $CARD_STALE_MIN) { $bad += ('公開の札の notices.json が ' + $cardAgeMin + '分 更新されていない（一番新しい札 ' + $cardAt + '・' + $CARD_STALE_MIN + '分より古い）') }
if (-not $verTx)  { $bad += '公開の panel-ver.txt が読めない' }

# ---- 定時の再起動が走ったか（2026-11-19 本人の枠）：見送った回は「戻っている」と書かない ----
$skipped = ''
if (-not $OnLogon) {
  $bootMin = -1
  if ($FakeBootMin -ge 0) { $bootMin = $FakeBootMin } else { try { $bootMin = [int]((Get-Date) - (Get-CimInstance Win32_OperatingSystem -ErrorAction Stop).LastBootUpTime).TotalMinutes } catch { } }
  $rl = $FakeRebootLine
  if (-not $rl) { try { $rl = [string](Get-Content -LiteralPath (Join-Path $Root 'reboot.log') -Encoding UTF8 -Tail 1) } catch { } }
  if ($bootMin -gt 30 -and $rl -match '見送り') { $skipped = $rl.Trim() }
  $lines = @(('⓪ 定時の再起動 … ' + $(if ($skipped) { '走っていない（見送り）：' + $skipped } elseif ($bootMin -ge 0 -and $bootMin -le 30) { '走った（立ち上がってから ' + $bootMin + '分）' } else { '立ち上がってから ' + $bootMin + '分・記録の最後「' + $rl + '」' }))) + $lines
}
# ---- まとめ ----
$title = $(if ($bad.Count) { '🪟 異常です：再起動の後の点検' }
           elseif ($OnLogon) { '✅ 戻りました（再起動から）' }
           elseif ($skipped) { '⏭ 定時の再起動は見送った（点検・返事不要）' }
           else { '✅ 再起動の後の点検（返事不要）' })
$head = $(if ($OnLogon) { '再起動から戻った（落としは ' + $shutMin + '分前・' + (Get-Date -Format 'MM-dd HH:mm') + '）' }
          else { '再起動の10分後の通し点検（' + (Get-Date -Format 'MM-dd HH:mm') + '）' })
$body  = @($head) + $lines
if ($bad.Count) { $body += ('欠け ' + $bad.Count + '件：' + ($bad -join '／')) }
elseif ($skipped) { $body += '定時の再起動は見送った（走っていない）。四つは○だが、再起動から戻ったわけではない。' }
else { $body += '四つとも○。戻っている。' }

# ---- 静かな帯の間は、欠けの 🪟 を出さずに数える（2026-09-28・静かな帯-2）----
#   ＊09-28 16:55、再起動の立ち直りの途中（予定や公開がまだ揃わない時）に欠けの 🪟 が漏れた。
#   ＊帯の中なら Hush-InBand で数え、明けの「✅ 戻りました」の本文に黙らせた物として載せる。帯の外は今まで通り。
#   ＊作り値：-FakeBandPath に帯の印の道を渡す（本物の quiet-band.txt に触らない）。
if ($bad.Count) {
  $inBand = $false
  try {
    . (Join-Path $PSScriptRoot 'quiet-band.ps1')
    if ($FakeBandPath) { $script:QuietBandPath = $FakeBandPath } else { $script:QuietBandPath = Join-Path $Root 'quiet-band.txt' }
    $inBand = [bool](Hush-InBand '再起動の後の点検の欠け')
  } catch { }
  if ($inBand) {
    $qm = '静かな帯の間なので、点検の欠けの 🪟 は出さない（欠け ' + $bad.Count + '件：' + ($bad -join '／') + '）'
    if ($Dry) { Write-Output ('帯の中 ' + $qm); exit 1 }
    try { Add-Content -LiteralPath (Join-Path $Root 'after-reboot.log') -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $qm) -Encoding UTF8 } catch { }
    exit 1
  }
}

if ($Dry) {
  Write-Output ('題 ' + $title)
  $body | ForEach-Object { Write-Output ('   ' + $_) }
  exit $(if ($bad.Count) { 1 } else { 0 })
}
$tf = Join-Path $env:TEMP ('koushu-after-body-' + [guid]::NewGuid().ToString('N') + '.txt')
Set-Content -LiteralPath $tf -Value $body -Encoding UTF8
[void](& powershell -NoProfile -ExecutionPolicy Bypass -File $Say -Title $title -BodyFile $tf)
Remove-Item -LiteralPath $tf -Force -ErrorAction SilentlyContinue
exit $(if ($bad.Count) { 1 } else { 0 })
