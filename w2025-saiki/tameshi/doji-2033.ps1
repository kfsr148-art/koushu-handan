# doji-2033.ps1 (w2033, from doji-2031.ps1) -- 12 at once while papers COME (KEEP ASCII):  powershell -NoProfile -ExecutionPolicy Bypass -File doji-2033.ps1 -Kai 1 [-NoTake]
#   w2033: also the moved mark nidaime-jibun-saiki-ugoki.txt must be whole (one epoch, no temp file left). -NoTake: the 12
#   workers only run the script too (no paper taken; the +31 restart then comes only from the moved mark).
#   Copy home %TEMP%\w2031-doji-k<Kai>: restarted 10 min ago (once mark there), nothing moved for 40 min, and 12 new
#   papers waiting in the lists (never seen: no nidaime-jibun-saiki-kita.txt). 12 workers take a paper at the same
#   moment (doji-ko.ps1 take: own nidaime-run mark + one run of the script) and 12 more run the script at the same
#   moment (24 runs at once, all of them may write the kita file; the real task runs one at a time).
#   Then: the once mark gone and not broken, the kita file whole (12 lines "name<TAB>epoch", no temp file left),
#   every row whole, no "yomenai", no restart. After that the papers end (marks removed, the 12 still waiting) and the
#   script is run at +31 min (one restart) and +90 min (none: the same papers do not come again).
param([int]$Kai = 1, [string]$Script = '', [switch]$NoTake)
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'nidaime-jibun-saiki.ps1' }
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$now = [long][Math]::Floor(([DateTime]::UtcNow - $E0).TotalSeconds)
$h = Join-Path $env:TEMP ('w2033-doji-k' + $Kai + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run', 'iki') { New-Item -ItemType Directory -Force -Path (Join-Path $h $d) | Out-Null }
$sdTxt = Join-Path $h 'sd.txt'
[IO.File]::WriteAllText((Join-Path $h 'fake-shutdown.cmd'), "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
Copy-Item -LiteralPath $Script -Destination (Join-Path $h 'nidaime-jibun-saiki.ps1')
$jl = Join-Path $h 'projects\p\a.jsonl'; [IO.File]::WriteAllText($jl, '{}'); [IO.File]::SetLastWriteTimeUtc($jl, $E0.AddSeconds($now - 2400))
$ik = Join-Path $h 'iki\iki.json'; [IO.File]::WriteAllText($ik, '{"matsu":0}'); [IO.File]::SetLastWriteTimeUtc($ik, $E0.AddSeconds($now - 86400))
$names = @(1..12 | ForEach-Object { 'w91' + $_.ToString('00') + '-kita.md' })
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-shigoto.txt'), ((@('w2001-a.md') + $names) -join "`r`n") + "`r`n")
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-kekka.txt'), "w2001-a.md`r`n")
$doneF = Join-Path $h 'nidaime-jibun-saiki-done.txt'
[IO.File]::WriteAllText($doneF, [string]($now - 600))
$ko = Join-Path $PSScriptRoot 'doji-ko.ps1'
$go = [DateTime]::UtcNow.AddSeconds(6).Ticks
$ps = @()
for ($k = 1; $k -le 12; $k++) {
  foreach ($m in $(if ($NoTake) { @('saiki', 'saiki2') } else { @('take', 'saiki') })) {
    $ps += Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $ko + '"'), '-Home2', ('"' + $h + '"'), '-K', $k, '-Go', $go, '-Mode', $m) -WindowStyle Hidden -PassThru
  }
}
$null = $ps | Wait-Process -Timeout 22 -ErrorAction SilentlyContinue
$fin = @(Get-ChildItem -LiteralPath $h -Filter 'ko-*.txt').Count
$koNg = @(Get-ChildItem -LiteralPath $h -Filter 'ko-*.txt' | Where-Object { -not ([IO.File]::ReadAllText($_.FullName)).StartsWith("ok`t") }).Count
$marks = @(Get-ChildItem -LiteralPath (Join-Path $h 'nidaime-run') -Filter '*.txt')
$mBad = @($marks | Where-Object { ([IO.File]::ReadAllText($_.FullName)) -notmatch '^[0-9]+\|[0-9]+$' }).Count
$doneLeft = Test-Path -LiteralPath $doneF
$kf = Join-Path $h 'nidaime-jibun-saiki-kita.txt'
$kl = @(); if (Test-Path -LiteralPath $kf) { $kl = @(([IO.File]::ReadAllText($kf)) -split "`r?`n" | Where-Object { $_ }) }
$kBad = @($kl | Where-Object { $_ -notmatch '^w91[0-9]{2}-kita\.md\t[0-9]+$' }).Count
$kUniq = @($kl | ForEach-Object { ($_ -split "`t")[0] } | Sort-Object -Unique).Count
$tmpLeft = @(Get-ChildItem -LiteralPath $h -Filter 'nidaime-jibun-saiki-kita.txt.*.tmp').Count
$uf = Join-Path $h 'nidaime-jibun-saiki-ugoki.txt'
$ug = ''; if (Test-Path -LiteralPath $uf) { $ug = ([IO.File]::ReadAllText($uf)).Trim() }
$ugOk = ($ug -match '^[0-9]+$' -and [long]$ug -ge ($now - 600))
$ugTmp = @(Get-ChildItem -LiteralPath $h -Filter 'nidaime-jibun-saiki-ugoki.txt.*.tmp').Count
$wantMarks = $(if ($NoTake) { 0 } else { 12 })
$lf = Join-Path $h 'nidaime-jibun-saiki.log'
$rows = @(); if (Test-Path -LiteralPath $lf) { $rows = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$rBad = @($rows | Where-Object { $_ -notmatch '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}\t[a-z-]+\t' }).Count
$kieta = @($rows | Where-Object { ($_ -split "`t")[1] -eq 'kieta' }).Count
$yomenai = @($rows | Where-Object { ($_ -split "`t")[1] -eq 'yomenai' }).Count
$sd1 = 0; if (Test-Path -LiteralPath $sdTxt) { $sd1 = @(Get-Content -LiteralPath $sdTxt).Count }
foreach ($x in $marks) { Remove-Item -LiteralPath $x.FullName -Force }
$sp = Join-Path $h 'nidaime-jibun-saiki.ps1'; $sdc = Join-Path $h 'fake-shutdown.cmd'
$a31 = (& $sp -Root $h -NowEpoch ($now + 31 * 60 + 10) -SdExe $sdc 2>&1 | Out-String).Trim()
$a90 = (& $sp -Root $h -NowEpoch ($now + 90 * 60 + 10) -SdExe $sdc 2>&1 | Out-String).Trim()
$sd2 = 0; if (Test-Path -LiteralPath $sdTxt) { $sd2 = @(Get-Content -LiteralPath $sdTxt).Count }
$k31 = ($a31 -split "`t")[1]; $k90 = ($a90 -split "`t")[1]
$ok = ($fin -eq 24 -and $koNg -eq 0 -and $marks.Count -eq $wantMarks -and $ugOk -and $ugTmp -eq 0 -and $mBad -eq 0 -and -not $doneLeft -and $kl.Count -eq 12 -and $kBad -eq 0 -and $kUniq -eq 12 -and $tmpLeft -eq 0 -and $rBad -eq 0 -and $kieta -ge 1 -and $yomenai -eq 0 -and $sd1 -eq 0 -and $k31 -eq 'saiki' -and $k90 -eq 'sumi' -and $sd2 -eq 1)
$row = 'kai ' + $Kai + $(if ($NoTake) { ' notake' } else { '' }) + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`tdone " + $fin + '/24, ng ' + $koNg + "`tmarks " + $marks.Count + ' (broken ' + $mBad + ")`tugoki '" + $ug + "' ok " + $ugOk + ' tmp left ' + $ugTmp + "`tonce mark left " + $doneLeft + "`tkita " + $kl.Count + ' lines (broken ' + $kBad + ', names ' + $kUniq + ', tmp left ' + $tmpLeft + ")`trows " + $rows.Count + ' (broken ' + $rBad + ', kieta ' + $kieta + ', yomenai ' + $yomenai + ")`trestarts at once " + $sd1 + "`t+31 " + $k31 + ' / +90 ' + $k90 + ' / restarts ' + $sd2
[IO.File]::AppendAllText((Join-Path $PSScriptRoot 'kekka-doji-2033.tsv'), $row + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Output $row
