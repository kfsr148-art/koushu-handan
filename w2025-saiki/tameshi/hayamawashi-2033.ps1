# hayamawashi-2033.ps1 (w2033, from hayamawashi-2031.ps1) -- fast-forward proof: a paper that comes does not push the
#   30 min (only the first one after a restart does) and the rest by the sign is not looked at. Checks the minutes too.
#   KEEP ASCII. One scenario per run:  powershell -NoProfile -ExecutionPolicy Bypass -File hayamawashi-2033.ps1 -Sc K [-Script <ps1>]
#   Same copy home way as hayamawashi.ps1 (%TEMP%, -NowEpoch, -Root, a fake shutdown that only appends to sd.txt).
#   The real ~/.claude is never read or written. The waiting list = nidaime-list-shigoto.txt / nidaime-list-kekka.txt
#   in the copy home; the queue (for "takeable") = a copy of kakari.js with KAKARI_STORE = a dir in the copy home.
#   Scenarios (expected restarts):
#     C3  idle 3 h, lists there but nothing waiting, minutes 0..180                                    -> 1
#     K   idle; a paper comes at 100 and nobody takes it; it stays waiting to 251                     -> 2 (30, 130; kieta 1)
#     K31 the same, minutes 0..131 (31 min after it came)                                              -> 2 (30, 130)
#     K30 the same, minutes 0..129 (29 min after it came)                                              -> 1
#     N   a paper comes at 100 but the queue says ichidaiDake (not for this machine), 0..251          -> 1
#     Q   a paper comes at 100, kakari.js there but the queue unreadable (counts as before), 0..140     -> 2
#     Y   resting (iki.json yasumi, fresh) 0..150, a paper comes at 100; the rest ends at 150, 0..240  -> 2 (30, 130) (w2033: as K)
#     W   a paper comes at 100, a second paper comes at 140 while the first still waits, 0..300        -> 3 (30, 130, 170)
#   w2033:
#     S20  stopped; a paper comes at 20 (nobody takes it), 0..59                                       -> 1 (30)
#     J10  a new paper comes every 10 min (10, 20, .. 70), 0..75                                        -> 2 (30, 70)
#     YS20 S20 while resting the whole time                                                             -> 1 (30)
#     YJ10 J10 while resting the whole time                                                             -> 2 (30, 70)
param([Parameter(Mandatory = $true)][string]$Sc, [string]$Script = '', [string]$Out = '', [string]$Kakari = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'nidaime-jibun-saiki.ps1' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot 'kekka-hayamawashi-2033.tsv' }
if (-not $Kakari) { $Kakari = Join-Path $env:USERPROFILE '.claude\kakari.js' }
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$T0 = [long]1798815600   # 2027-01-02 00:00:00 JST (a fixed start)
$home2 = Join-Path $env:TEMP ('w2033-ie-' + $Sc + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run', 'iki', 'store\narabi') { New-Item -ItemType Directory -Force -Path (Join-Path $home2 $d) | Out-Null }
$sdTxt = Join-Path $home2 'sd.txt'
$sdCmd = Join-Path $home2 'fake-shutdown.cmd'
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b 0`r`n")
$sp = Join-Path $home2 'nidaime-jibun-saiki.ps1'
Copy-Item -LiteralPath $Script -Destination $sp
$jl = Join-Path $home2 'projects\p\a.jsonl'
[IO.File]::WriteAllText($jl, '{}'); [IO.File]::SetLastWriteTimeUtc($jl, $E0.AddSeconds($T0))
$ik = Join-Path $home2 'iki\iki.json'
[IO.File]::WriteAllText($ik, '{"matsu":0}'); [IO.File]::SetLastWriteTimeUtc($ik, $E0.AddSeconds($T0 - 86400))
$lsF = Join-Path $home2 'nidaime-list-shigoto.txt'; $lkF = Join-Path $home2 'nidaime-list-kekka.txt'
$old = @('w2001-a.md', 'w2002-b.md')
function Lists([string[]]$wait) {
  [IO.File]::WriteAllText($lsF, ((@($old) + @($wait)) -join "`r`n") + "`r`n")
  [IO.File]::WriteAllText($lkF, ($old -join "`r`n") + "`r`n")
}
Lists @()
$nb = Join-Path $home2 'store\narabi\narabi.json'
[IO.File]::WriteAllText($nb, '{"items":[{"waku":"9001","tier":0},{"waku":"9002","tier":0}]}')
Copy-Item -LiteralPath $Kakari -Destination (Join-Path $home2 'kakari.js')
$env:KAKARI_STORE = (Join-Path $home2 'store')
$plan = @{}; $end = 180; $want = 1; $wantK = -1; $yasumiTo = -1; $wantAt = '30'
switch ($Sc) {
  'C3'  { }
  'K'   { $wantAt = '30,130'; $end = 251; $want = 2; $wantK = 1; $plan[100] = 'kuru1' }
  'K31' { $wantAt = '30,130'; $end = 131; $want = 2; $wantK = 1; $plan[100] = 'kuru1' }
  'K30' { $end = 129; $want = 1; $wantK = 1; $plan[100] = 'kuru1' }
  'N'   { $end = 251; $want = 1; $wantK = 0; [IO.File]::WriteAllText($nb, '{"items":[{"waku":"9001","tier":0,"ichidaiDake":true}]}'); $plan[100] = 'kuru1' }
  'Q'   { $wantAt = '30,130'; $end = 140; $want = 2; $wantK = 1; Remove-Item -LiteralPath $nb -Force; $plan[100] = 'kuru1' }
  'Y'   { $wantAt = '30,130'; $end = 240; $want = 2; $wantK = 1; $yasumiTo = 150; $plan[100] = 'kuru1' }
  'W'   { $wantAt = '30,130,170'; $end = 300; $want = 3; $wantK = 2; $plan[100] = 'kuru1'; $plan[140] = 'kuru2' }
  'S20' { $end = 59; $want = 1; $wantK = 0; $plan[20] = 'kuru1' }
  'J10' { $wantAt = '30,70'; $end = 75; $want = 2; $wantK = 1; foreach ($q in 1..7) { $plan[10 * $q] = 'j' + $q } }
  'YS20' { $end = 59; $want = 1; $wantK = 0; $yasumiTo = 999; $plan[20] = 'kuru1' }
  'YJ10' { $wantAt = '30,70'; $end = 75; $want = 2; $wantK = 1; $yasumiTo = 999; foreach ($q in 1..7) { $plan[10 * $q] = 'j' + $q } }
  default { throw ('no scenario ' + $Sc) }
}
$at = @()
for ($m = 0; $m -le $end; $m++) {
  if ($plan.ContainsKey($m)) {
    $pv = [string]$plan[$m]
    if ($pv -match '^j([0-9]+)$') { Lists @(1..([int]$Matches[1]) | ForEach-Object { 'w91' + ([string]$_).PadLeft(2, '0') + '-kita.md' }) }
    else { switch ($pv) { 'kuru1' { Lists @('w9001-kita.md') } 'kuru2' { Lists @('w9001-kita.md', 'w9002-kita.md') } } }
  }
  if ($yasumiTo -ge 0) {
    if ($m -lt $yasumiTo) { [IO.File]::WriteAllText($ik, '{"matsu":1,"yasumi":true}') } else { [IO.File]::WriteAllText($ik, '{"matsu":1,"yasumi":false}') }
    [IO.File]::SetLastWriteTimeUtc($ik, $E0.AddSeconds($T0 + 60 * $m))
  }
  $before = 0; if (Test-Path -LiteralPath $sdTxt) { $before = @(Get-Content -LiteralPath $sdTxt).Count }
  $null = & $sp -Root $home2 -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdCmd
  $after = 0; if (Test-Path -LiteralPath $sdTxt) { $after = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($after -gt $before) { $at += $m }
}
Remove-Item Env:\KAKARI_STORE
$n = 0; if (Test-Path -LiteralPath $sdTxt) { $n = @(Get-Content -LiteralPath $sdTxt).Count }
$logT = @(); $lf = Join-Path $home2 'nidaime-jibun-saiki.log'; if (Test-Path -LiteralPath $lf) { $logT = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$k = @($logT | Where-Object { ($_ -split "`t")[1] -eq 'kieta' }).Count
$ok = ($n -eq $want) -and ($wantK -lt 0 -or $k -eq $wantK) -and (($at -join ',') -eq $wantAt)
$kinds = (@($logT | ForEach-Object { $f = $_ -split "`t"; $f[0].Substring(11, 5) + ' ' + $f[1] }) -join ' / ')
$kt = ''; $kf = Join-Path $home2 'nidaime-jibun-saiki-kita.txt'; if (Test-Path -LiteralPath $kf) { $kt = (([IO.File]::ReadAllText($kf)).Trim() -replace "`r?`n", ' ; ') }
$row = $Sc + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestarts " + $n + ' (want ' + $want + ') at min ' + ($at -join ',') + ' (want ' + $wantAt + ')' + "`tkieta " + $k + "`tkita '" + $kt + "'`t" + $kinds
[IO.File]::AppendAllText($Out, $row + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Output $row
