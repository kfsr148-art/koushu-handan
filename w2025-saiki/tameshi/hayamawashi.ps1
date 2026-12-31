# hayamawashi.ps1 (w2025) -- fast-forward proof of nidaime-jibun-saiki.ps1 in a copy home under %TEMP%.
#   KEEP ASCII. One scenario per run:  powershell -NoProfile -ExecutionPolicy Bypass -File hayamawashi.ps1 -Sc A [-Script <ps1>]
#   The script is run once per simulated minute with -NowEpoch, -Root <copy home> and -SdExe <fake shutdown .cmd>
#   (the fake only appends a line to sd.txt: no real restart). The real ~/.claude is never read or written.
#   Scenarios (expected restarts):
#     A work: a paper in hand (live mark) and no move for 30 min, minutes 0..60            -> 1
#     B idle: no work, no move, minutes 0..60                                              -> 1
#     C idle 3 h after the restart: minutes 0..210                                         -> 1
#     D after the restart only a window moves (.jsonl at 35, 45, 100, 150), 0..240         -> 1
#     E a paper taken at 60 (moves to 74, mark removed at 75), then idle again, 0..240     -> 2
#     F 29 min idle, 0..29                                                                 -> 0
#     F2 paper taken at 0, 29 min no move, 0..29                                           -> 0
#     G an old once mark from before the install, a paper taken at 5 (gone at 6), 0..60   -> 1 (and 1 kieta)
param([Parameter(Mandatory = $true)][string]$Sc, [string]$Script = '', [string]$Out = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'nidaime-jibun-saiki.ps1' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot 'kekka-hayamawashi.tsv' }
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$T0 = [long]1798815600   # 2027-01-02 00:00:00 JST (a fixed start)
$home2 = Join-Path $env:TEMP ('w2025-ie-' + $Sc)
if (Test-Path -LiteralPath $home2) { $home2 = $home2 + '-' + (Get-Date).ToString('HHmmssfff') }
New-Item -ItemType Directory -Force -Path (Join-Path $home2 'projects\p') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $home2 'nidaime-run') | Out-Null
$sdTxt = Join-Path $home2 'sd.txt'
$sdCmd = Join-Path $home2 'fake-shutdown.cmd'
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
$sp = Join-Path $home2 'nidaime-jibun-saiki.ps1'
Copy-Item -LiteralPath $Script -Destination $sp
$jl = Join-Path $home2 'projects\p\a.jsonl'
[IO.File]::WriteAllText($jl, '{}')
$mk = Join-Path $home2 'nidaime-run\w9999-x.md.txt'
# no waiting papers: an iki.json older than 60 min (read as before, counts nothing)
New-Item -ItemType Directory -Force -Path (Join-Path $home2 'iki') | Out-Null
$ik = Join-Path $home2 'iki\iki.json'; [IO.File]::WriteAllText($ik, '{"matsu":0}'); [IO.File]::SetLastWriteTimeUtc($ik, $E0.AddSeconds($T0 - 86400))
function At([int]$m) { return $E0.AddSeconds($T0 + 60 * $m) }
function Touch([int]$m) { [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }
function Take([int]$m, [bool]$live) {
  $t = '1|1'; if ($live) { $g = Get-Process -Id $PID; $t = [string]$PID + '|' + $g.StartTime.ToUniversalTime().Ticks }
  [IO.File]::WriteAllText($mk, $t); [IO.File]::SetLastWriteTimeUtc($mk, (At $m))
}
function Drop { Remove-Item -LiteralPath $mk -Force }
$plan = @{}
$end = 60; $want = 0; $wantK = -1
Touch 0
switch ($Sc) {
  'A'  { Take 0 $true; $want = 1 }
  'B'  { $want = 1 }
  'C'  { $end = 210; $want = 1 }
  'D'  { $end = 240; $want = 1; foreach ($m in 35, 45, 100, 150) { $plan[$m] = 'touch' } }
  'E'  { $end = 240; $want = 2; $wantK = 1; $plan[60] = 'take'; for ($m = 61; $m -le 74; $m++) { $plan[$m] = 'touch' }; $plan[75] = 'drop' }
  'F'  { $end = 29; $want = 0 }
  'F2' { $end = 29; Take 0 $true; $want = 0 }
  'G'  { $want = 1; $wantK = 1; [IO.File]::WriteAllText((Join-Path $home2 'nidaime-jibun-saiki-done.txt'), [string]($T0 - 3600)); $plan[5] = 'take'; $plan[6] = 'drop' }
  default { throw ('no scenario ' + $Sc) }
}
$at = @()
for ($m = 0; $m -le $end; $m++) {
  if ($plan.ContainsKey($m)) {
    switch ($plan[$m]) { 'touch' { Touch $m } 'take' { Take $m $false; Touch $m } 'drop' { Drop } }
  }
  $before = 0; if (Test-Path -LiteralPath $sdTxt) { $before = @(Get-Content -LiteralPath $sdTxt).Count }
  $null = & $sp -Root $home2 -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdCmd
  $after = 0; if (Test-Path -LiteralPath $sdTxt) { $after = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($after -gt $before) { $at += $m }
}
$n = 0; if (Test-Path -LiteralPath $sdTxt) { $n = @(Get-Content -LiteralPath $sdTxt).Count }
$sdLine = ''; if ($n) { $sdLine = ([string]@(Get-Content -LiteralPath $sdTxt)[0]).Trim() }
$logT = @(); $lf = Join-Path $home2 'nidaime-jibun-saiki.log'; if (Test-Path -LiteralPath $lf) { $logT = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$k = @($logT | Where-Object { ($_ -split "`t")[1] -eq 'kieta' }).Count
$ok = ($n -eq $want) -and ($wantK -lt 0 -or $k -eq $wantK) -and (-not $n -or $sdLine -like '/g /t 60 /c *')
$kinds = (@($logT | ForEach-Object { $f = $_ -split "`t"; $f[0].Substring(11, 5) + ' ' + $f[1] }) -join ' / ')
$row = $Sc + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestarts " + $n + ' (want ' + $want + ') at min ' + ($at -join ',') + "`tkieta " + $k + "`tsd '" + $sdLine + "'`t" + $kinds
[IO.File]::AppendAllText($Out, $row + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Output $row
