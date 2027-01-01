# doji-1257.ps1 (w1257) -- 12 runs at once on one copy home (KEEP ASCII):
#   powershell -NoProfile -ExecutionPolicy Bypass -File doji-1257.ps1 -Kai 1 [-Na jibun-saiki.ps1] [-Script <ps1>]
#   The copy home: a timed line 40 min old, a new paper waiting, no marks. 12 runs start together, then 12 again.
#   Want: 1 restart in all, no 'error' row, kita file readable (one name), the once mark there.
#   The real ~/.claude is never touched (fake shutdown that only appends to sd.txt).
param([int]$Kai = 1, [string]$Na = 'jibun-saiki.ps1', [string]$Script = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'jibun-saiki.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$now = [long][Math]::Floor(([DateTime]::UtcNow - $E0).TotalSeconds)
$h = Join-Path $env:TEMP ('w1257-doji-' + $Kai + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run') { New-Item -ItemType Directory -Force -Path (Join-Path $h $d) | Out-Null }
$sdTxt = Join-Path $h 'sd.txt'; $sdCmd = Join-Path $h 'fake-shutdown.cmd'
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
$sp = Join-Path $h $Na; $me = [IO.Path]::GetFileNameWithoutExtension($Na); Copy-Item -LiteralPath $Script -Destination $sp
$jl = Join-Path $h 'projects\p\a.jsonl'
[IO.File]::WriteAllText($jl, ('{"type":"assistant","timestamp":"' + $E0.AddSeconds($now - 2400).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'") + '"}' + "`n"), $U8)
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-shigoto.txt'), "w2999-atarashii.md`r`n", $U8)
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-kekka.txt'), "", $U8)
$res = @()
foreach ($wave in 1, 2) {
  $ps = @()
  for ($i = 0; $i -lt 12; $i++) {
    $ps += Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $sp, '-Root', $h, '-NowEpoch', [string]($now + $wave), '-SdExe', $sdCmd) -WindowStyle Hidden -PassThru
  }
  foreach ($p in $ps) { if (-not $p.WaitForExit(20000)) { $res += 'timeout' } }
}
$n = 0; if (Test-Path -LiteralPath $sdTxt) { $n = @(Get-Content -LiteralPath $sdTxt).Count }
$lg = @(); $lf = Join-Path $h ($me + '.log'); if (Test-Path -LiteralPath $lf) { $lg = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$err = @($lg | Where-Object { ($_ -split "`t")[1] -eq 'yomenai' }).Count
$kt = @(Get-Content -LiteralPath (Join-Path $h ($me + '-kita.txt')) | Where-Object { $_ -match '^[^\t]+\t[0-9]+$' }).Count
$dn = Test-Path -LiteralPath (Join-Path $h ($me + '-done.txt'))
$ok = ($res.Count -eq 0) -and ($err -eq 0) -and ($kt -eq 1) -and $dn -and ($n -ge 1)
$row = 'kai ' + $Kai + "`t" + $Na + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestarts " + $n + ', yomenai rows ' + $err + ', kita names ' + $kt + ', once mark ' + $dn + ', timeouts ' + $res.Count
[IO.File]::AppendAllText((Join-Path $PSScriptRoot 'kekka-doji-1257.tsv'), $row + "`r`n", $U8)
Write-Output $row
