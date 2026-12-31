# doji-ko.ps1 (w2025) -- one of the 12 (KEEP ASCII). Waits until -Go (UTC ticks), then
#   take : takes a paper the way nidaime-shigoto.ps1 does (nidaime-run\<name>.txt with CreateNew, "pid|start ticks")
#          and runs nidaime-jibun-saiki.ps1 once (as the every-minute task would, at the same moment)
#   saiki: only runs nidaime-jibun-saiki.ps1 once
#   The script runs with -Root <copy home> and the fake shutdown; nothing real is touched.
param([string]$Home2, [int]$K, [long]$Go, [string]$Mode)
$sp = Join-Path $Home2 'nidaime-jibun-saiki.ps1'
$sd = Join-Path $Home2 'fake-shutdown.cmd'
while ([DateTime]::UtcNow.Ticks -lt $Go) { Start-Sleep -Milliseconds 5 }
$r = 'ok'
if ($Mode -eq 'take') {
  $mp = Join-Path $Home2 ('nidaime-run\w99' + $K.ToString('00') + '-doji.md.txt')
  try {
    $g = Get-Process -Id $PID; $me = $g.StartTime.ToUniversalTime().Ticks
    $fs = New-Object IO.FileStream($mp, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::Read)
    $b = [Text.Encoding]::ASCII.GetBytes([string]$PID + '|' + $me); $fs.Write($b, 0, $b.Length); $fs.Close()
  } catch { $r = 'take-failed' }
}
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$now = [long][Math]::Floor(([DateTime]::UtcNow - $E0).TotalSeconds) + 1
$o = & $sp -Root $Home2 -NowEpoch $now -SdExe $sd 2>&1 | Out-String
[IO.File]::WriteAllText((Join-Path $Home2 ('ko-' + $Mode + '-' + $K + '.txt')), $r + "`t" + $o.Trim())
