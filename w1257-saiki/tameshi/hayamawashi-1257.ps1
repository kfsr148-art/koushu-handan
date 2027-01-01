# hayamawashi-1257.ps1 (w1257) -- fast-forward proof for jibun-saiki.ps1, the one text of both machines (KEEP ASCII).
#   powershell -NoProfile -ExecutionPolicy Bypass -File hayamawashi-1257.ps1 -Sc S120 -Na jibun-saiki.ps1 [-Script <ps1>] [-Out <tsv>]
#   -Na: the name the copy gets (jibun-saiki.ps1 = first machine, nidaime-jibun-saiki.ps1 = second machine).
#   A copy home in %TEMP%, -NowEpoch, -Root and a fake shutdown that only appends to sd.txt. The real ~/.claude
#   is never read or written. One run per minute, minutes 0..120 (30 min, 1 hour, 2 hours).
#   S120  one timed line at 0, then nothing                         -> 1 restart, at 30 (none at 60, 90, 120)
#   M120  a timed line every 10 min (moving)                        -> 0 restarts
#   G120  a timed line every 29 min (moving, long gaps)             -> 0 restarts
#   P120  like S120, the window moves at 70 (no work comes)         -> 1 restart, at 30
#   K120  like S120, a new paper waits in the list from 60          -> 2 restarts, at 30 and 90
#   T120  like S120, a paper taken at 60, lines until 80            -> 2 restarts, at 30 and 110
#   I120  like S120, a new line in inbox.txt at 60 (a frame came)   -> 2 restarts, at 30 and 90
#   W120  like S120, iki.json says 3 waiting and resting            -> 1 restart, at 30 (nothing but the stop counts)
param([string]$Sc = '', [string]$Na = 'jibun-saiki.ps1', [string]$Script = '', [string]$Out = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'jibun-saiki.ps1' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot 'kekka-hayamawashi-1257.tsv' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$T0 = [long]1798815600
$home2 = Join-Path $env:TEMP ('w1257-hy-' + $Sc + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run', 'iki') { New-Item -ItemType Directory -Force -Path (Join-Path $home2 $d) | Out-Null }
$sdTxt = Join-Path $home2 'sd.txt'
$sdCmd = Join-Path $home2 'fake-shutdown.cmd'
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
$sp = Join-Path $home2 $Na
Copy-Item -LiteralPath $Script -Destination $sp
$me = [IO.Path]::GetFileNameWithoutExtension($Na)
[IO.File]::WriteAllText((Join-Path $home2 'nidaime-list-shigoto.txt'), "w2000-mae.md`r`n", $U8)
[IO.File]::WriteAllText((Join-Path $home2 'nidaime-list-kekka.txt'), "w2000-mae.md`r`n", $U8)
function At([int]$m) { return $E0.AddSeconds($T0 + 60 * $m) }
function Jst([int]$m) { return (At $m).AddHours(9).ToString('yyyy-MM-dd HH:mm:ss') }
[IO.File]::WriteAllText((Join-Path $home2 'inbox.txt'), ('[x] ' + (Jst -600) + "  mae no waku`r`n"), $U8)
$ikT = '{"matsu":0}'; if ($Sc -eq 'W120') { $ikT = '{"matsu":3,"yasumi":true}' }
[IO.File]::WriteAllText((Join-Path $home2 'iki\iki.json'), $ikT)
$jl = Join-Path $home2 'projects\p\a.jsonl'
function TLine([int]$m) { return ('{"type":"assistant","timestamp":"' + (At $m).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'") + '","message":{"x":1}}' + "`n") }
function Add([int]$m) { [IO.File]::AppendAllText($jl, (TLine $m), $U8); [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }
[IO.File]::WriteAllText($jl, '', $U8)
Add 0
$plan = @{}; $want = 1; $wantAt = '30'
switch ($Sc) {
  'S120' { }
  'M120' { for ($m = 10; $m -le 120; $m += 10) { $plan[$m] = 'line' }; $want = 0; $wantAt = '' }
  'G120' { for ($m = 29; $m -le 120; $m += 29) { $plan[$m] = 'line' }; $want = 0; $wantAt = '' }
  'P120' { $plan[70] = 'line' }
  'K120' { $plan[60] = 'kita'; $want = 2; $wantAt = '30,90' }
  'T120' { $plan[60] = 'toru'; for ($m = 65; $m -le 80; $m += 5) { $plan[$m] = 'line' }; $want = 2; $wantAt = '30,110' }
  'I120' { $plan[60] = 'inbox'; $want = 2; $wantAt = '30,90' }
  'W120' { }
  default { throw ('no scenario ' + $Sc) }
}
$at = @()
for ($m = 0; $m -le 120; $m++) {
  if ($plan.ContainsKey($m)) {
    switch ($plan[$m]) {
      'line' { Add $m }
      'kita' { [IO.File]::WriteAllText((Join-Path $home2 'nidaime-list-shigoto.txt'), "w2000-mae.md`r`nw2999-atarashii.md`r`n", $U8) }
      'toru' { $rf = Join-Path $home2 'nidaime-run\w2999-atarashii.md.txt'; [IO.File]::WriteAllText($rf, '1|1'); [IO.File]::SetLastWriteTimeUtc($rf, (At $m)); Add $m }
      'inbox' { [IO.File]::AppendAllText((Join-Path $home2 'inbox.txt'), ('[ ] ' + (Jst $m) + "  hashi no aizu`r`n"), $U8) }
    }
  }
  $before = 0; if (Test-Path -LiteralPath $sdTxt) { $before = @(Get-Content -LiteralPath $sdTxt).Count }
  $null = & $sp -Root $home2 -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdCmd
  $after = 0; if (Test-Path -LiteralPath $sdTxt) { $after = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($after -gt $before) { $at += $m }
}
$n = 0; if (Test-Path -LiteralPath $sdTxt) { $n = @(Get-Content -LiteralPath $sdTxt).Count }
$logT = @(); $lf = Join-Path $home2 ($me + '.log'); if (Test-Path -LiteralPath $lf) { $logT = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$ok = ($n -eq $want) -and (($at -join ',') -eq $wantAt) -and ($logT.Count -gt 0)
$kinds = (@($logT | ForEach-Object { $f = $_ -split "`t"; $f[0].Substring(11, 5) + ' ' + $f[1] }) -join ' / ')
$sh = (Get-FileHash -LiteralPath $Script -Algorithm SHA256).Hash.Substring(0, 12).ToLower()
$row = $Sc + "`t" + $Na + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestarts " + $n + ' (want ' + $want + ') at min ' + ($at -join ',') + ' (want ' + $wantAt + ')' + "`tscript " + $sh + "`t" + $kinds
[IO.File]::AppendAllText($Out, $row + "`r`n", $U8)
Write-Output $row
