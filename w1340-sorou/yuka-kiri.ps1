# w1340-sorou piece 21 (frame 1340): run piece 1 ato.ps1 on the piece 10 rig (tameshi.ps1, not changed) and, while the pool starts
#   workers one after another, drop the free memory under 1.5 GB (default 1400 MB): see that the rest are not started.
#   Only the rig fake free file (%TEMP%\tameshi1340-*-<rig pid>\free.txt, read by the pool on every call) is rewritten to -Aki
#   once the pool log has -Kiri lines "pool: worker N started". KAKARI_FREE_MB=20000 keeps the workers kakari.js off the real free memory.
#   Use: powershell -NoProfile -ExecutionPolicy Bypass -File yuka-kiri.ps1 [-Kami 8] [-Byou 45] [-Kiri 3] [-Aki 1400] [-RunMax 150] [-Kagiri 200]
param([int]$Kami = 8, [int]$Byou = 45, [int]$Kiri = 3, [int]$Aki = 1400, [int]$RunMax = 150, [int]$Kagiri = 200)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:KAKARI_FREE_MB = '20000'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $here 'tameshi.ps1'), '-Kami', $Kami, '-Byou', $Byou, '-RunMax', $RunMax, '-Kagiri', $Kagiri, '-Shigoto', (Join-Path $here 'ato.ps1'))
$out = Join-Path $env:TEMP ('yuka-kiri-' + $PID + '.txt')
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $a -NoNewWindow -PassThru -RedirectStandardOutput $out
$null = $p.Handle
$base = $null; $kitta = $null; $t0 = Get-Date
while (-not $p.HasExited) {
  if (-not $base) { $base = @(Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter ('tameshi1340-*-' + $p.Id) -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName)[0] }
  if ($base -and -not $kitta) {
    $lf = Join-Path $base 'nidaime\root\nidaime-shigoto.log'
    $n = 0; if (Test-Path -LiteralPath $lf) { try { $n = @([IO.File]::ReadAllLines($lf) | Where-Object { $_ -match 'pool: worker [0-9]+ started' }).Count } catch {} }
    if ($n -ge $Kiri) { [IO.File]::WriteAllText((Join-Path $base 'free.txt'), [string]$Aki, $U8); $kitta = Get-Date; Write-Output ('kiri ' + $kitta.ToString('HH:mm:ss.fff') + ' started=' + $n + ' free->' + $Aki) }
  }
  if (((Get-Date) - $t0).TotalSeconds -gt ($Kagiri + 300)) { Write-Output 'kagiri: tameshi did not end'; break }
  Start-Sleep -Milliseconds 200
}
$tx = ''; try { $fs = New-Object IO.FileStream($out, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite); $sr = New-Object IO.StreamReader($fs, [Text.Encoding]::Default); $tx = $sr.ReadToEnd(); $sr.Close() } catch { $tx = '(could not read: ' + $_.Exception.Message + ')' }   # the rig's children keep the file open
Write-Output ('tameshi: ' + $tx.Trim())
if ($base) {
  $lf = Join-Path $base 'nidaime\root\nidaime-shigoto.log'
  Write-Output ('base ' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>'))
  if (Test-Path -LiteralPath $lf) { [IO.File]::ReadAllLines($lf) | Where-Object { $_ -match 'pool: ' } | ForEach-Object { Write-Output ('log ' + $_) } }
}
if (-not $kitta) { Write-Output 'NG  ended before the free memory was dropped'; exit 1 }
exit 0
