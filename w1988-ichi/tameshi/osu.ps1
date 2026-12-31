# 紙 1999：写しの作業場で commit を一つ作り、写しの push-mine.ps1 を切り離して起こす（待たない）。
#   powershell -File osu.ps1 -T <置き場> -Side ichi|ni|mae -Ids 1,2,3,4 -Tag <回> [-Dirty 1] [-Hold <秒>] [-Clone]
#   -Clone：作業場でなく <Side>/koushu-handan そのもの（main）で押す（一代目の今の形）
#   -Hold：先に「窓の押し」の代わりに同じ写しの錠を <秒> 持つ手を起こす
param([string]$T, [string]$Side, [string]$Ids = '', [string]$Tag, [int]$Dirty = 0, [int]$Hold = 0, [switch]$Clone, [string]$Dir = '')
$ErrorActionPreference = 'Continue'
$out = Join-Path $T 'out'; New-Item -ItemType Directory -Force $out | Out-Null
$env:HOME = (Join-Path $T ('home-' + $Side)) -replace '\\', '/'
$env:GH_RUN_D = (Join-Path $T ('run-' + $Side)) -replace '\\', '/'
if ($Hold -gt 0) {
  $hs = Join-Path $T ('hold-' + $Tag + '.ps1')
  $body = '$m = New-Object System.Threading.Mutex($false, ''Local\ClaudeGitPushGate-w1999t''); [void]$m.WaitOne(); ''hold start '' + (Get-Date -Format o) | Out-File -Encoding utf8 ''' + (Join-Path $out ('hold-' + $Tag + '.txt')) + '''; Start-Sleep -Seconds ' + $Hold + '; ''hold end '' + (Get-Date -Format o) | Out-File -Append -Encoding utf8 ''' + (Join-Path $out ('hold-' + $Tag + '.txt')) + '''; $m.ReleaseMutex()'
  Set-Content -LiteralPath $hs -Value $body -Encoding UTF8
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $hs + '"'))
  Start-Sleep -Milliseconds 1500
}
$list = @(); if ($Ids) { $list = $Ids -split ',' }
if (-not $Dir) { $Dir = $Side }
foreach ($i in $list) {
  if ($Clone) { $wt = Join-Path $T ($Dir + '\koushu-handan') } else { $wt = Join-Path $T ($Dir + '\wt\' + $i) }
  $f = 'f-' + $Side + '-' + $i + '-' + $Tag + '.txt'
  Set-Content -LiteralPath (Join-Path $wt $f) -Value ($Side + ' ' + $i + ' ' + $Tag) -Encoding ASCII
  & git.exe -C $wt add -- $f
  & git.exe -C $wt commit -q -m ('w9' + $i + ' ' + $Side + ' ' + $Tag)
  if ($Dirty -eq 1) {
    Add-Content -LiteralPath (Join-Path $wt 'a.txt') -Value ('dirty ' + $Tag) -Encoding ASCII
    Set-Content -LiteralPath (Join-Path $wt ('mada-' + $Tag + '.txt')) -Value 'untracked' -Encoding ASCII
  }
  $pm = Join-Path $T ('home-' + $Side + '\push-mine.ps1')
  $o = Join-Path $out ($Tag + '-' + $Side + '-' + $i + '.txt')
  $cmd = '& ''' + $pm + ''' -Repo ''' + $wt + ''' -RetryWaitSec 1 -WaitSec 120 *> ''' + $o + '''; ''EXIT '' + $LASTEXITCODE + '' '' + (Get-Date -Format o) | Out-File -Append -Encoding utf8 ''' + $o + ''''
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $cmd)
}
'started ' + $list.Count + ' ' + (Get-Date -Format o)
