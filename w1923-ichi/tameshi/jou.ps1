# jou.ps1 - w1923 proof (paper item 3): the window's push (git-push.ps1 Git-CommitPush) and a worker's push
#   (push-mine.ps1) take the SAME push lock and never push at the same time. COPY home and COPY repos only.
#   ASCII only.
#   * Copies (never the real files): <home>\.claude\git-push.ps1 (from -GitPush) and push-mine.ps1 (from ato\).
#     In both copies the lock name 'Local\ClaudeGitPushGate' is replaced by -Lock (the same name in both), so the
#     real lock of this machine is never held. Hard-coded home paths of git-push.ps1 are pointed at the copy home and
#     the child processes run with USERPROFILE = the copy home (git-push.ps1 writes ~\.claude\push-stuck.txt).
#   * One bare origin with a server-side pre-receive hook (runs for every push, also --no-verify): it writes
#     "in <subject> <ms>" ... sleeps 1 s ... "out <subject> <ms>" to kiroku.txt.
#   * The window (clone A, branch main, git-push.ps1) and the worker (clone B, branch hataraki, push-mine.ps1)
#     push -Kai times each, at the same time. Overlap = two pushes in the hook at once. Want: 0.
#   * -Kagami: the window's copy uses 'LocalW1923...' (the backslash dropped, the slip git-push.ps1 warns of):
#     two different locks, so the overlap is expected to be over 0 (shows the count can see an overlap).
param([Parameter(Mandatory = $true)][string]$Tmp, [string]$GitPush = (Join-Path $env:USERPROFILE '.claude\git-push.ps1'), [int]$Kai = 4, [switch]$Kagami)
$ErrorActionPreference = 'Continue'
$ato = Join-Path (Split-Path -Parent $PSScriptRoot) 'ato'
$W = Join-Path $Tmp ('jou-' + $(if ($Kagami) { 'kagami-' } else { '' }) + (Get-Date -Format 'HHmmss'))
$H = Join-Path $W 'home'; $C = Join-Path $H '.claude'
New-Item -ItemType Directory -Force -Path $C | Out-Null
$U8 = New-Object System.Text.UTF8Encoding($false)
$Lock = 'Local\W1923TameshiPushGate'
$realHome = $env:USERPROFILE.TrimEnd('\')
$gp = [IO.File]::ReadAllText($GitPush, $U8)
$gp = $gp.Replace(($realHome + '\.claude\'), ($C + '\')).Replace((($realHome -replace '\\', '/') + '/.claude/'), (($C -replace '\\', '/') + '/'))
$gp = $gp.Replace(("'" + 'Local\ClaudeGitPushGate' + "'"), ("'" + $(if ($Kagami) { 'LocalW1923TameshiPushGate' } else { $Lock }) + "'"))
[IO.File]::WriteAllText((Join-Path $C 'git-push.ps1'), $gp, (New-Object System.Text.UTF8Encoding($true)))
$pm = [IO.File]::ReadAllText((Join-Path $ato 'push-mine.ps1'), $U8).Replace("'Local\ClaudeGitPushGate'", ("'" + $Lock + "'"))
[IO.File]::WriteAllText((Join-Path $C 'push-mine.ps1'), $pm, (New-Object System.Text.UTF8Encoding($true)))
foreach ($f in 'git-heavy.sh', 'free-mem-read.ps1', 'secret-gate.js') { $s = Join-Path $realHome ('.claude\' + $f); if (Test-Path -LiteralPath $s) { Copy-Item -LiteralPath $s -Destination $C } }
$left = @(Select-String -LiteralPath (Join-Path $C 'git-push.ps1'), (Join-Path $C 'push-mine.ps1') -SimpleMatch -Pattern ($realHome + '\.claude\'), (($realHome -replace '\\', '/') + '/.claude/'), 'Local\ClaudeGitPushGate''')
'copies: real home paths / the real lock name left in the copies = ' + $left.Count + $(if ($left.Count) { ' : ' + (($left | ForEach-Object { $_.LineNumber }) -join ',') } else { '' })

$O = Join-Path $W 'origin.git'; $K = Join-Path $W 'kiroku.txt'
& git.exe init -q --bare -b main $O
$hook = "#!/bin/sh`nwhile read old new ref; do s=`$(git log -1 --format=%s `$new 2>/dev/null); echo `"in `$s `$(date +%s%3N)`" >> '" + ($K -replace '\\', '/') + "'; sleep 1; echo `"out `$s `$(date +%s%3N)`" >> '" + ($K -replace '\\', '/') + "'; done`nexit 0`n"
[IO.File]::WriteAllText((Join-Path $O 'hooks\pre-receive'), $hook, $U8)
$A = Join-Path $W 'mado'; $B = Join-Path $W 'hataraki'
& git.exe clone -q $O $A 2>$null
foreach ($r in $A) { & git.exe -C $r config user.name t; & git.exe -C $r config user.email t@example.invalid; & git.exe -C $r config core.hooksPath (Join-Path $W 'nohooks') }
[IO.File]::WriteAllText((Join-Path $A 'a.txt'), "0`n", $U8); & git.exe -C $A add a.txt; & git.exe -C $A commit -q -m base; & git.exe -C $A push -q origin main 2>$null
Remove-Item -LiteralPath $K -ErrorAction SilentlyContinue
& git.exe clone -q $O $B 2>$null
& git.exe -C $B config user.name t; & git.exe -C $B config user.email t@example.invalid; & git.exe -C $B config core.hooksPath (Join-Path $W 'nohooks')
& git.exe -C $B switch -q -c hataraki; & git.exe -C $B push -q -u origin hataraki 2>$null
Remove-Item -LiteralPath $K -ErrorAction SilentlyContinue

$madoPs = Join-Path $W 'mado.ps1'
[IO.File]::WriteAllText($madoPs, ("`$ErrorActionPreference='Continue'; . '" + (Join-Path $C 'git-push.ps1') + "'`r`nfor (`$i = 1; `$i -le " + $Kai + "; `$i++) { [IO.File]::AppendAllText('" + (Join-Path $A 'a.txt') + "', ([string]`$i + [char]10)); `$c = Git-CommitPush -Repo '" + $A + "' -Paths @('a.txt') -Message ('mado-' + `$i) -Who 'w1923'; 'mado ' + `$i + ' -> ' + `$c }`r`n"), (New-Object System.Text.UTF8Encoding($true)))
$hatPs = Join-Path $W 'hataraki.ps1'
[IO.File]::WriteAllText($hatPs, ("`$ErrorActionPreference='Continue'`r`nfor (`$i = 1; `$i -le " + $Kai + "; `$i++) { [IO.File]::AppendAllText('" + (Join-Path $B 'b.txt') + "', ([string]`$i + [char]10)); & git.exe -C '" + $B + "' add b.txt; & git.exe -C '" + $B + "' commit -q -m ('hataraki-' + `$i); & powershell.exe -NoProfile -ExecutionPolicy Bypass -File '" + (Join-Path $C 'push-mine.ps1') + "' -Repo '" + $B + "' -WaitSec 60 | Out-Null; 'hataraki ' + `$i + ' -> ' + `$LASTEXITCODE }`r`n"), (New-Object System.Text.UTF8Encoding($true)))
$realStuck = Join-Path $realHome '.claude\push-stuck.txt'; $realLog = Join-Path $realHome '.claude\git-push.log'
$rs0 = $(if (Test-Path -LiteralPath $realStuck) { (Get-Item -LiteralPath $realStuck).LastWriteTimeUtc.Ticks } else { 'none' })
$rl0 = $(if (Test-Path -LiteralPath $realLog) { (Get-Item -LiteralPath $realLog).Length } else { -1 })
$oldUP = $env:USERPROFILE; $env:USERPROFILE = $H; $env:SECRET_GATE_LOG = (Join-Path $C 'secret-gate.log')   # secret-gate.js (a copy) reads the real secret files only to compare; its log goes to the copy
try {
  $p1 = Start-Process powershell.exe -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $madoPs + '"')) -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $W 'mado.out') -RedirectStandardError (Join-Path $W 'mado.err')
  $p2 = Start-Process powershell.exe -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $hatPs + '"')) -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $W 'hataraki.out') -RedirectStandardError (Join-Path $W 'hataraki.err')
  $null = $p1.Handle; $null = $p2.Handle
  $ok1 = $p1.WaitForExit(40000); $ok2 = $p2.WaitForExit([Math]::Max(1000, 40000))
  if (-not $ok1) { try { $p1.Kill() } catch { } }; if (-not $ok2) { try { $p2.Kill() } catch { } }
} finally { $env:USERPROFILE = $oldUP; Remove-Item Env:SECRET_GATE_LOG -ErrorAction SilentlyContinue }
'mado: ' + ((Get-Content -LiteralPath (Join-Path $W 'mado.out') -ErrorAction SilentlyContinue | Where-Object { $_ -like 'mado *' }) -join ' / ')
'hataraki: ' + ((Get-Content -LiteralPath (Join-Path $W 'hataraki.out') -ErrorAction SilentlyContinue) -join ' / ')
$ev = @(Get-Content -LiteralPath $K -ErrorAction SilentlyContinue | ForEach-Object { $f = $_ -split ' '; [pscustomobject]@{ K = $f[0]; S = $f[1]; T = [long]$f[2] } } | Sort-Object T)
$inside = 0; $maxIn = 0; $over = 0
foreach ($e in $ev) { if ($e.K -eq 'in') { $inside++; if ($inside -gt 1) { $over++ }; if ($inside -gt $maxIn) { $maxIn = $inside } } else { $inside-- } }
$nM = @($ev | Where-Object { $_.K -eq 'in' -and $_.S -like 'mado-*' }).Count; $nH = @($ev | Where-Object { $_.K -eq 'in' -and $_.S -like 'hataraki-*' }).Count
'pushes in the hook: mado ' + $nM + ', hataraki ' + $nH + ' | at once (overlap) ' + $over + ' | most inside at once ' + $maxIn + ' | ' + $(if ($Kagami) { 'mirror (two locks)' } else { 'one lock' })
$rs1 = $(if (Test-Path -LiteralPath $realStuck) { (Get-Item -LiteralPath $realStuck).LastWriteTimeUtc.Ticks } else { 'none' })
'real ~/.claude/push-stuck.txt and git-push.log the same before and after: ' + (($rs0 -eq $rs1) -and ($rl0 -eq $(if (Test-Path -LiteralPath $realLog) { (Get-Item -LiteralPath $realLog).Length } else { -1 })))
'work dir: ' + $W
