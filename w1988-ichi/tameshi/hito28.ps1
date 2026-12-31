# hito28.ps1 - paper 2001 proof: ONE worker takes ONE paper from a copy queue and finishes it, the same steps as
#   nidaime-shigoto.ps1 with a work place (w1923-ichi/tameshi/hito.ps1 plus the claim and the lock names):
#   claim (CreateNew of <Work>\toru\<paper>.lock, the first free paper of -Papers) -> Get-Sagyouba (-N) ->
#   Start-SagyoubaEda (branch <EdaMae><paper>) -> write kami/<paper>.txt + commit -> push-mine.ps1 (-WaitSec 600,
#   the real default) -> Exit-Sagyouba.
#   COPY home and COPY repos only; the lock names are the test names given by the driver. ASCII only.
#   Writes one line to <Work>\hito.tsv: paper, side, token, place, branch, outcome, push start, push end.
param([string]$Home2, [string]$Clone, [string]$Base, [string]$Work, [string]$Side, [int]$N, [string]$EdaMae,
  [string]$PushLock, [string]$SgbLock, [string]$Papers, [int]$WaitSec = 600)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
$script:paper = ''
$tok = 'tok-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
function Rec([string]$place, [string]$br, [string]$what, [string]$t1 = '', [string]$t2 = '') {
  $l = ($script:paper, $Side, $tok, $place, $br, $what, $t1, $t2) -join "`t"
  for ($i = 0; $i -lt 40; $i++) { try { [IO.File]::AppendAllText((Join-Path $Work 'hito.tsv'), ($l + "`n"), $U8); return } catch { Start-Sleep -Milliseconds 50 } }
}
# 1 claim: the first paper whose lock file this worker creates (CreateNew fails when another worker made it first)
$td = Join-Path $Work 'toru'; New-Item -ItemType Directory -Force -Path $td | Out-Null
foreach ($p in ($Papers -split ',')) {
  try { $fs = [IO.File]::Open((Join-Path $td ($p + '.lock')), [IO.FileMode]::CreateNew); $b = $U8.GetBytes($tok + ' ' + $PID); $fs.Write($b, 0, $b.Length); $fs.Close(); $script:paper = $p; break } catch { }
}
if (-not $script:paper) { Rec '' '' 'no paper left'; exit 0 }
[IO.File]::AppendAllText((Join-Path $td ($script:paper + '.who')), ($tok + "`n"), $U8)
# 2 work place
. (Join-Path $Home2 'sagyouba.ps1')
$script:SgbLockName = $SgbLock
$script:SgbPushLockName = $PushLock
$script:SgbEdaMae = $EdaMae
$g = Get-Sagyouba -Clone $Clone -Base $Base -N $N -WaitSec 900
if (-not $g.Ok) { Rec '' '' ('no place: ' + $g.Why); exit 0 }
$e = Start-SagyoubaEda $g $script:paper $Clone 900
if (-not $e.Ok) { Rec $g.Dir '' ('no branch: ' + $e.Why); Exit-Sagyouba $g; exit 0 }
$d = $g.Dir
& git.exe -C $d sparse-checkout add kami 2>$null
New-Item -ItemType Directory -Force -Path (Join-Path $d 'kami') | Out-Null
[IO.File]::WriteAllText((Join-Path $d ('kami\' + $script:paper + '.txt')), ($tok + "`n"), $U8)
& git.exe -C $d add -- ('kami/' + $script:paper + '.txt')
& git.exe -C $d commit -q -m ('w2001 tameshi ' + $script:paper + ' ' + $tok)
if ($LASTEXITCODE -ne 0) { Rec $d $e.Branch ('commit failed ' + $LASTEXITCODE); Exit-Sagyouba $g; exit 0 }
# 3 push (the real default wait 600 s)
$pmArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $Home2 'push-mine.ps1') + '"'), '-Repo', ('"' + $d + '"'), '-WaitSec', $WaitSec, '-RetryWaitSec', '2')
$o = Join-Path $Work ('push-' + $script:paper + '.out')
$t1 = Get-Date -Format o
$p = Start-Process powershell.exe -ArgumentList $pmArgs -NoNewWindow -PassThru -RedirectStandardOutput $o -RedirectStandardError ($o + '.err')
$null = $p.Handle
$p.WaitForExit(($WaitSec + 600) * 1000) | Out-Null
$t2 = Get-Date -Format o
$code = $p.ExitCode
Rec $d $e.Branch ('push-mine exit ' + $code) $t1 $t2
Exit-Sagyouba $g
exit 0
