# kawari.ps1 - w1923 proof (paper item 4): 4 papers at once, twice; then cut mid-way and half-written; then the
#   papers taken again. COPY home + COPY repos only (a bare origin, a clone named koushu-handan, places <W>\wt\1..4).
#   ASCII only. One round per call (each call stays under 50 s):
#     -Kai 0 : make the copy (home with sagyouba.ps1 / push-mine.ps1 / git-heavy.sh, lock names replaced)
#     -Kai 1 : 4 papers at once (futsuu)            -Kai 2 : 4 more papers at once (futsuu, the places used again)
#     -Kai 3 : 4 at once: kiru (cut after the commit) / kiruOshi (killed in the push) / kakikake (half-written) / futsuu
#     -Kai 4 : the 3 papers of round 3 that did not reach main are taken again + 1 new (4 at once)
#     -Kai 9 : count. A change is LOST when its token is in none of: origin/main, any branch / reflog of the clone,
#              the files of a place (half-written work left as it is). Want: lost 0.
param([Parameter(Mandatory = $true)][string]$W, [int]$Kai = 0)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
$ato = Join-Path (Split-Path -Parent $PSScriptRoot) 'ato'
$H = Join-Path $W 'home'; $C = Join-Path $H '.claude'; $O = Join-Path $W 'origin.git'; $K = Join-Path $W 'koushu-handan'; $B = Join-Path $W 'wt'
if ($Kai -eq 0) {
  New-Item -ItemType Directory -Force -Path $C | Out-Null
  $s = [IO.File]::ReadAllText((Join-Path $ato 'sagyouba.ps1'), $U8).Replace("'Local\NidaimeSagyouba'", "'Local\W1923TameshiSagyouba'").Replace("'Local\ClaudeGitPushGate'", "'Local\W1923TameshiPushGate2'")
  [IO.File]::WriteAllText((Join-Path $C 'sagyouba.ps1'), $s, $U8)
  $p = [IO.File]::ReadAllText((Join-Path $ato 'push-mine.ps1'), $U8).Replace("'Local\ClaudeGitPushGate'", "'Local\W1923TameshiPushGate2'")
  [IO.File]::WriteAllText((Join-Path $C 'push-mine.ps1'), $p, (New-Object System.Text.UTF8Encoding($true)))
  Copy-Item -LiteralPath (Join-Path $env:USERPROFILE '.claude\git-heavy.sh') -Destination $C
  $left = @(Select-String -LiteralPath (Join-Path $C 'sagyouba.ps1'), (Join-Path $C 'push-mine.ps1') -SimpleMatch -Pattern "'Local\NidaimeSagyouba'", "'Local\ClaudeGitPushGate'")
  'copy home: the real lock names left = ' + $left.Count
  & git.exe init -q --bare -b main $O
  $seed = Join-Path $W 'seed'
  & git.exe init -q -b main $seed
  & git.exe -C $seed config user.name t; & git.exe -C $seed config user.email t@example.invalid
  foreach ($f in 'README.md', 'tools\keep.txt', 'parts\keep.txt', 'big\other.txt') { $q = Join-Path $seed $f; New-Item -ItemType Directory -Force -Path (Split-Path -Parent $q) | Out-Null; [IO.File]::WriteAllText($q, ($f + "`n"), $U8) }
  & git.exe -C $seed add -A; & git.exe -C $seed commit -q -m seed; & git.exe -C $seed push -q $O main 2>$null
  & git.exe clone -q $O $K 2>$null
  & git.exe -C $K config user.name t; & git.exe -C $K config user.email t@example.invalid; & git.exe -C $K config core.hooksPath .githooks
  'origin main: ' + ((& git.exe -C $O rev-parse --short main) -join '') + ' | clone: ' + $K
  exit 0
}
$plan = @{
  1 = @(@('k1-a', 'futsuu'), @('k1-b', 'futsuu'), @('k1-c', 'futsuu'), @('k1-d', 'futsuu'))
  2 = @(@('k2-a', 'futsuu'), @('k2-b', 'futsuu'), @('k2-c', 'futsuu'), @('k2-d', 'futsuu'))
  3 = @(@('k3-kiru', 'kiru'), @('k3-oshi', 'kiruOshi'), @('k3-kake', 'kakikake'), @('k3-d', 'futsuu'))
  4 = @(@('k3-kiru', 'futsuu'), @('k3-oshi', 'futsuu'), @('k3-kake', 'futsuu'), @('k4-d', 'futsuu'))
}
if ($plan.ContainsKey($Kai)) {
  $oldUP = $env:USERPROFILE; $oldH = $env:HOME; $env:USERPROFILE = $H; $env:HOME = $H
  try {
    $ps = @()
    foreach ($x in $plan[$Kai]) {
      $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $PSScriptRoot 'hito.ps1') + '"'), '-Home2', ('"' + $C + '"'), '-Clone', ('"' + $K + '"'), '-Base', ('"' + $B + '"'), '-Work', ('"' + $W + '"'), '-Paper', $x[0], '-Mode', $x[1])
      $ps += Start-Process powershell.exe -ArgumentList $a -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $W ('hito-' + $Kai + '-' + $x[0] + '.out')) -RedirectStandardError (Join-Path $W ('hito-' + $Kai + '-' + $x[0] + '.err'))
    }
    $t0 = Get-Date
    foreach ($p in $ps) { $null = $p.Handle; $rest = 40000 - [int]((Get-Date) - $t0).TotalMilliseconds; if (-not $p.WaitForExit([Math]::Max(1, $rest))) { 'still running after 40 s (goes on): pid ' + $p.Id } }
  } finally { $env:USERPROFILE = $oldUP; $env:HOME = $oldH }
  'round ' + $Kai + ' (' + [int]((Get-Date) - $t0).TotalSeconds + ' s):'
  Get-Content -LiteralPath (Join-Path $W 'hito.tsv') -Encoding UTF8 | Select-Object -Last 4 | ForEach-Object { '  ' + ($_ -replace [regex]::Escape($W), '<W>') }
  exit 0
}
if ($Kai -eq 9) {
  $rows = @(Get-Content -LiteralPath (Join-Path $W 'hito.tsv') -Encoding UTF8 | ForEach-Object { $f = $_ -split "`t"; [pscustomobject]@{ Paper = $f[0]; Mode = $f[1]; Tok = $f[2]; Place = $f[3]; Br = $f[4]; What = $f[5] } })
  $mainLog = (& git.exe -C $O log main --format=%s) -join "`n"
  $allLog = (& git.exe -C $K log --all --reflog --format=%s) -join "`n"
  $placeText = ''
  foreach ($i in 1..4) { $kd = Join-Path $B ([string]$i + '\kami'); if (Test-Path -LiteralPath $kd) { foreach ($f in Get-ChildItem -LiteralPath $kd -File) { $placeText += [IO.File]::ReadAllText($f.FullName) } } }
  $lost = 0; $inMain = 0; $onBranch = 0; $inPlace = 0; $noChange = 0
  foreach ($r in $rows) {
    if ($r.What -like 'no place*' -or $r.What -like 'no branch*') { $noChange++; '  ' + $r.Paper + ' ' + $r.Mode + ': nothing changed (' + $r.What + ')'; continue }
    $where = $(if ($mainLog.Contains($r.Tok)) { 'origin/main' } elseif ($allLog.Contains($r.Tok)) { 'a branch of the clone (not pushed)' } elseif ($placeText.Contains($r.Tok)) { 'the files of a place (half-written, left)' } else { 'LOST' })
    switch -Wildcard ($where) { 'origin*' { $inMain++ } 'a branch*' { $onBranch++ } 'the files*' { $inPlace++ } 'LOST' { $lost++ } }
    '  ' + $r.Paper + ' ' + $r.Mode + ' -> ' + $where + ' | ' + ($r.What -replace [regex]::Escape($W), '<W>')
  }
  'changes made ' + ($rows.Count - $noChange) + ': in origin/main ' + $inMain + ', on a branch only ' + $onBranch + ', half-written in a place ' + $inPlace + ', LOST ' + $lost
  $mainFiles = @(& git.exe -C $O ls-tree -r --name-only main | Where-Object { $_ -like 'kami/*' })
  'origin/main kami/ files: ' + $mainFiles.Count + ' | seed files still in main: ' + @(& git.exe -C $O ls-tree -r --name-only main | Where-Object { $_ -notlike 'kami/*' }).Count + '/4'
  foreach ($i in 1..4) { $d = Join-Path $B ([string]$i); if (Test-Path -LiteralPath $d) { $st = @(& git.exe -C $d status --porcelain); '  place ' + $i + ': ' + ((& git.exe -C $d branch --show-current) -join '') + ' | status lines ' + $st.Count + ' | mark ' + (([IO.File]::ReadAllText($d + '.tsukau')).Split('|')[0]) } }
  'branches of the clone: ' + ((& git.exe -C $K branch --format='%(refname:short)' --list 'ichidai/*') -join ' ')
  exit $lost
}
