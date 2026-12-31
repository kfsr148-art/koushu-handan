# hayamawashi-2036.ps1 (w2036) -- fast-forward proof: the last move is the newest line time in the .jsonl, not the file time.
#   KEEP ASCII. One scenario per run:  powershell -NoProfile -ExecutionPolicy Bypass -File hayamawashi-2036.ps1 -Sc T29 [-Script <ps1>]
#   Same copy home way as hayamawashi.ps1 (%TEMP%, -NowEpoch, -Root, a fake shutdown that only appends to sd.txt).
#   The real ~/.claude is never read or written.
#   Scenarios (expected restarts):
#     T29  one timed line at 0; at 29 only the FILE TIME of the .jsonl changes (no line added), 0..40     -> 1 at 30
#     T29U one timed line at 0; at 29 a line WITHOUT a time is added (as the window 6832 did), 0..40     -> 1 at 30
#     L40  a timed line is added every minute 0..40 (work moving the whole time), 0..40                   -> 0
#     BIG  one timed line at 0, then 600 KB of lines without a time (read back past the first 256 KB), 0..40 -> 1 at 30
#   -Furui <old harness>: runs an older harness (hayamawashi.ps1 / hayamawashi-2033.ps1) against -Script, from a copy in
#     %TEMP% where only the way it moves the .jsonl is changed to also write a timed line (the old ones touched only
#     the file time, which the new script does not read). Its rows go to -Out.
param([string]$Sc = '', [string]$Script = '', [string]$Out = '', [string]$Furui = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'nidaime-jibun-saiki.ps1' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot 'kekka-hayamawashi-2036.tsv' }
$U8 = New-Object System.Text.UTF8Encoding($false)
if ($Furui) {
  $src = [IO.File]::ReadAllText($Furui)
  $tsExpr = '(''{"type":"user","timestamp":"'' + ($E0.AddSeconds($T0)).ToString("yyyy-MM-dd''T''HH:mm:ss.fff''Z''") + ''"}'' + "`n")'
  $a = '[IO.File]::WriteAllText($jl, ''{}'')'
  $n0 = ([regex]::Matches($src, [regex]::Escape($a))).Count
  $src = $src.Replace($a, ('[IO.File]::WriteAllText($jl, ' + $tsExpr + ')'))
  $b = 'function Touch([int]$m) { [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }'
  $n1 = ([regex]::Matches($src, [regex]::Escape($b))).Count
  $src = $src.Replace($b, 'function Touch([int]$m) { [IO.File]::AppendAllText($jl, (''{"type":"assistant","timestamp":"'' + (At $m).ToString("yyyy-MM-dd''T''HH:mm:ss.fff''Z''") + ''"}'' + "`n")); [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }')
  if ($n0 -ne 1) { throw ('the seed line is not there once in ' + $Furui) }
  $tmpH = Join-Path $env:TEMP ('w2036-furui-' + (Get-Date).ToString('HHmmssfff') + '-' + [IO.Path]::GetFileName($Furui))
  [IO.File]::WriteAllText($tmpH, $src, $U8)
  & $tmpH -Sc $Sc -Script $Script -Out $Out
  exit 0
}
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$T0 = [long]1798815600   # 2027-01-02 00:00:00 JST (a fixed start)
$home2 = Join-Path $env:TEMP ('w2036-ie-' + $Sc + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run', 'iki') { New-Item -ItemType Directory -Force -Path (Join-Path $home2 $d) | Out-Null }
$sdTxt = Join-Path $home2 'sd.txt'
$sdCmd = Join-Path $home2 'fake-shutdown.cmd'
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
$sp = Join-Path $home2 'nidaime-jibun-saiki.ps1'
Copy-Item -LiteralPath $Script -Destination $sp
$ik = Join-Path $home2 'iki\iki.json'
[IO.File]::WriteAllText($ik, '{"matsu":0}'); [IO.File]::SetLastWriteTimeUtc($ik, $E0.AddSeconds($T0 - 86400))
$jl = Join-Path $home2 'projects\p\a.jsonl'
function At([int]$m) { return $E0.AddSeconds($T0 + 60 * $m) }
function TLine([int]$m) { return ('{"type":"assistant","timestamp":"' + (At $m).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'") + '","message":{"x":1}}' + "`n") }
function Add([string]$s, [int]$m) { [IO.File]::AppendAllText($jl, $s, $U8); [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }
[IO.File]::WriteAllText($jl, '', $U8)
Add (TLine 0) 0
$plan = @{}; $end = 40; $want = 1; $wantAt = '30'
switch ($Sc) {
  'T29'  { $plan[29] = 'mtime' }
  'T29U' { $plan[29] = 'untimed' }
  'L40'  { $want = 0; $wantAt = ''; for ($m = 1; $m -le 40; $m++) { $plan[$m] = 'line' } }
  'BIG'  { $sb = New-Object System.Text.StringBuilder; while ($sb.Length -lt 600000) { [void]$sb.Append('{"type":"last-prompt","lastPrompt":"' + ('a' * 200) + '"}' + "`n") }; Add $sb.ToString() 0 }
  default { throw ('no scenario ' + $Sc) }
}
$at = @()
for ($m = 0; $m -le $end; $m++) {
  if ($plan.ContainsKey($m)) {
    switch ($plan[$m]) {
      'mtime'   { [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }
      'untimed' { Add ('{"type":"last-prompt","lastPrompt":"x","sessionId":"s"}' + "`n") $m }
      'line'    { Add (TLine $m) $m }
    }
  }
  $before = 0; if (Test-Path -LiteralPath $sdTxt) { $before = @(Get-Content -LiteralPath $sdTxt).Count }
  $null = & $sp -Root $home2 -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdCmd
  $after = 0; if (Test-Path -LiteralPath $sdTxt) { $after = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($after -gt $before) { $at += $m }
}
$n = 0; if (Test-Path -LiteralPath $sdTxt) { $n = @(Get-Content -LiteralPath $sdTxt).Count }
$logT = @(); $lf = Join-Path $home2 'nidaime-jibun-saiki.log'; if (Test-Path -LiteralPath $lf) { $logT = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$ok = ($n -eq $want) -and (($at -join ',') -eq $wantAt)
$kinds = (@($logT | ForEach-Object { $f = $_ -split "`t"; $f[0].Substring(11, 5) + ' ' + $f[1] }) -join ' / ')
$sh = (Get-FileHash -LiteralPath $Script -Algorithm SHA256).Hash.Substring(0, 12).ToLower()
$row = $Sc + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestarts " + $n + ' (want ' + $want + ') at min ' + ($at -join ',') + ' (want ' + $wantAt + ')' + "`tscript " + $sh + "`t" + $kinds
[IO.File]::AppendAllText($Out, $row + "`r`n", $U8)
Write-Output $row
