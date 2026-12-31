# hayamawashi-2045.ps1 (w2045) -- fast-forward proof for the w2045 nidaime-jibun-saiki.ps1 (KEEP ASCII).
#   One scenario per run:  powershell -NoProfile -ExecutionPolicy Bypass -File hayamawashi-2045.ps1 -Sc N120 [-Script <ps1>] [-Out <tsv>]
#   Same copy home way as w2025-saiki/tameshi/hayamawashi-2036.ps1 (%TEMP%, -NowEpoch, -Root, a fake shutdown that only
#   appends to sd.txt). The real ~/.claude is never read or written. No nidaime-mihari-okuri.ps1 is put in the copy
#   home, so the "maybe stopped" notice can not be sent (checked below: the copy home must not have it).
#   Scenarios (one timed line at minute 0, then nothing; minutes 0..120 = 30 min, 1 hour, 2 hours):
#     N120   iki.json a day old, matsu 0                     -> 1 restart, at 30 (none at 60, 90, 120)
#     K120   iki.json a day old, matsu 3 (w2045: now read)   -> 1 restart, at 30 (work left is not a restart condition)
#     Y120   iki.json a day old, matsu 3, yasumi true        -> 1 restart, at 30
#     P120   like N120, and the window moves at minute 70 (a timed line; no new paper) -> 1 restart, at 30
#            (owner 12-31 22:08: after a restart, no restart until the next paper comes). The first try of this
#            file wanted 2 (30 and 100); the old and the new script both gave 1, and 1 is the owner's rule.
param([string]$Sc = '', [string]$Script = '', [string]$Out = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'ato\nidaime-jibun-saiki.ps1' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot 'kekka-hayamawashi-2045.tsv' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$T0 = [long]1798815600   # 2027-01-02 00:00:00 JST (a fixed start)
$home2 = Join-Path $env:TEMP ('w2045-ie-' + $Sc + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run', 'iki') { New-Item -ItemType Directory -Force -Path (Join-Path $home2 $d) | Out-Null }
$sdTxt = Join-Path $home2 'sd.txt'
$sdCmd = Join-Path $home2 'fake-shutdown.cmd'
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
$sp = Join-Path $home2 'nidaime-jibun-saiki.ps1'
Copy-Item -LiteralPath $Script -Destination $sp
if (Test-Path -LiteralPath (Join-Path $home2 'nidaime-mihari-okuri.ps1')) { throw 'the copy home has the sender' }
$ik = Join-Path $home2 'iki\iki.json'
$ikT = '{"matsu":0}'
switch ($Sc) { 'K120' { $ikT = '{"matsu":3}' } 'Y120' { $ikT = '{"matsu":3,"yasumi":true}' } }
[IO.File]::WriteAllText($ik, $ikT); [IO.File]::SetLastWriteTimeUtc($ik, $E0.AddSeconds($T0 - 86400))
$jl = Join-Path $home2 'projects\p\a.jsonl'
function At([int]$m) { return $E0.AddSeconds($T0 + 60 * $m) }
function TLine([int]$m) { return ('{"type":"assistant","timestamp":"' + (At $m).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'") + '","message":{"x":1}}' + "`n") }
function Add([string]$s, [int]$m) { [IO.File]::AppendAllText($jl, $s, $U8); [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }
[IO.File]::WriteAllText($jl, '', $U8)
Add (TLine 0) 0
$plan = @{}; $end = 120; $want = 1; $wantAt = '30'
switch ($Sc) {
  'N120' { }
  'K120' { }
  'Y120' { }
  'P120' { $plan[70] = 'line' }
  default { throw ('no scenario ' + $Sc) }
}
$at = @()
for ($m = 0; $m -le $end; $m++) {
  if ($plan.ContainsKey($m)) { Add (TLine $m) $m }
  $before = 0; if (Test-Path -LiteralPath $sdTxt) { $before = @(Get-Content -LiteralPath $sdTxt).Count }
  $null = & $sp -Root $home2 -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdCmd
  $after = 0; if (Test-Path -LiteralPath $sdTxt) { $after = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($after -gt $before) { $at += $m }
}
$n = 0; if (Test-Path -LiteralPath $sdTxt) { $n = @(Get-Content -LiteralPath $sdTxt).Count }
$logT = @(); $lf = Join-Path $home2 'nidaime-jibun-saiki.log'; if (Test-Path -LiteralPath $lf) { $logT = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$ok = ($n -eq $want) -and (($at -join ',') -eq $wantAt)
$kinds = (@($logT | ForEach-Object { $f = $_ -split "`t"; $f[0].Substring(11, 5) + ' ' + $f[1] }) -join ' / ')
$lastWhy = ''; $sk = @($logT | Where-Object { ($_ -split "`t")[1] -eq 'saiki' }); if ($sk.Count) { $lastWhy = (($sk[0] -split "`t") | Select-Object -Last 1) }
$sh = (Get-FileHash -LiteralPath $Script -Algorithm SHA256).Hash.Substring(0, 12).ToLower()
$row = $Sc + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestarts " + $n + ' (want ' + $want + ') at min ' + ($at -join ',') + ' (want ' + $wantAt + ')' + "`tscript " + $sh + "`t" + $kinds + "`tsaiki row: " + $lastWhy
[IO.File]::AppendAllText($Out, $row + "`r`n", $U8)
Write-Output $row
