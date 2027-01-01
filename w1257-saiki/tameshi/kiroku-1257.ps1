# kiroku-1257.ps1 (w1257) -- today's four restarts played again on a copy home with jibun-saiki.ps1 (KEEP ASCII).
#   powershell -NoProfile -ExecutionPolicy Bypass -File kiroku-1257.ps1 -Na ichi-0051 [-Script <ps1>]
#   kiroku-4.json: for each restart of 01-01 the time it happened (at) and the times the machine moved (moves):
#     ichi-0051 / ichi-0414 / ichi-0733 = the first machine, from the window's hook times (evAt, statAt, sNowAt)
#       in every state.json of koushu-state main written 01-01 00:00-08:30;
#     ni-0513 = the second machine, the line times of its own .jsonl under ~/.claude/projects.
#   A run every minute from at-10 min to at+10 min, and one at the very second of at. Before each run the copy
#   .jsonl holds only the moves up to that time. No once mark at the start (nothing shields).
#   Want: ichi-* (the window was moving) 0 restarts; ni-0513 (stopped 30 min, no work) 1 restart, at the second of at.
param([string]$Na = '', [string]$Script = '', [string]$Out = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'jibun-saiki.ps1' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot 'kekka-kiroku-1257.tsv' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$all = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'kiroku-4.json')) | ConvertFrom-Json
$k = @($all | Where-Object { $_.na -eq $Na })
if ($k.Count -ne 1) { throw ('no record ' + $Na) }
$k = $k[0]
$Nm = 'jibun-saiki.ps1'; if ($k.dai -eq 'ni') { $Nm = 'nidaime-jibun-saiki.ps1' }
$h = Join-Path $env:TEMP ('w1257-ki-' + $Na + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run') { New-Item -ItemType Directory -Force -Path (Join-Path $h $d) | Out-Null }
$sdTxt = Join-Path $h 'sd.txt'; $sdCmd = Join-Path $h 'fake-shutdown.cmd'
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
$sp = Join-Path $h $Nm; Copy-Item -LiteralPath $Script -Destination $sp
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-shigoto.txt'), "", $U8)
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-kekka.txt'), "", $U8)
$jl = Join-Path $h 'projects\p\a.jsonl'
$at = [long]$k.at
$times = @(); for ($m = -10; $m -le 10; $m++) { $times += ($at + 60 * $m) }
$times = @($times + ($at) | Sort-Object -Unique)
$hit = @()
foreach ($t in $times) {
  $mv = @($k.moves | Where-Object { [long]$_ -le $t })
  $sb = New-Object System.Text.StringBuilder
  foreach ($e in $mv) { [void]$sb.Append('{"type":"assistant","timestamp":"' + $E0.AddSeconds([long]$e).ToString("yyyy-MM-dd'T'HH:mm:ss'Z'") + '"}' + "`n") }
  [IO.File]::WriteAllText($jl, $sb.ToString(), $U8)
  if ($mv.Count) { [IO.File]::SetLastWriteTimeUtc($jl, $E0.AddSeconds([long]$mv[-1])) }
  $before = 0; if (Test-Path -LiteralPath $sdTxt) { $before = @(Get-Content -LiteralPath $sdTxt).Count }
  $null = & $sp -Root $h -NowEpoch $t -SdExe $sdCmd
  $after = 0; if (Test-Path -LiteralPath $sdTxt) { $after = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($after -gt $before) { $hit += $E0.AddSeconds($t).AddHours(9).ToString('HH:mm:ss') }
}
$b4 = @($k.moves | Where-Object { [long]$_ -le $at })
$gap = $at - [long]$b4[-1]
$want = 0; $wantAt = ''
if ($k.dai -eq 'ni') { $want = 1; $wantAt = $E0.AddSeconds($at).AddHours(9).ToString('HH:mm:ss') }
$ok = ($hit.Count -eq $want) -and (($hit -join ',') -eq $wantAt)
$sh = (Get-FileHash -LiteralPath $Script -Algorithm SHA256).Hash.Substring(0, 12).ToLower()
$row = $Na + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestart at " + $E0.AddSeconds($at).AddHours(9).ToString('HH:mm:ss') + ', last move ' + $gap + ' s before, runs ' + $times.Count + ', restarts ' + $hit.Count + ' (want ' + $want + ') at ' + ($hit -join ',') + "`tscript " + $sh
[IO.File]::AppendAllText($Out, $row + "`r`n", $U8)
Write-Output $row
