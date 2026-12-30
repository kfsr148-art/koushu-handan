# hito.ps1 - w1923 proof (paper item 4): ONE worker of the first machine, the same steps as nidaime-shigoto.ps1
#   with a work place: Get-Sagyouba (N 4) -> Start-SagyoubaEda (branch ichidai/w<paper>) -> change + commit ->
#   push-mine.ps1 (worktree: fetch, rebase onto origin/main, push HEAD:main) -> Exit-Sagyouba.
#   COPY home (-Home: sagyouba.ps1 / push-mine.ps1 copies with test lock names) and COPY repos only. ASCII only.
#   -Mode futsuu   : all steps
#   -Mode kiru     : the process ends hard right after the commit (cut before the push)
#   -Mode kiruOshi : push-mine.ps1 is started and killed after -KiruMs ms (cut in the middle of the push)
#   -Mode kakikake : the change is written but never committed, and the process ends hard (half-written work left)
#   Writes one line to <Work>\hito.tsv: paper, mode, token, place, branch, outcome.
param([string]$Home2, [string]$Clone, [string]$Base, [string]$Work, [string]$Paper, [string]$Mode = 'futsuu', [int]$KiruMs = 1500)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
$tok = 'tok-' + $Paper + '-' + [guid]::NewGuid().ToString('N').Substring(0, 10)
function Rec([string]$place, [string]$br, [string]$what) {
  $l = ($Paper, $Mode, $tok, $place, $br, $what) -join "`t"
  for ($i = 0; $i -lt 20; $i++) { try { [IO.File]::AppendAllText((Join-Path $Work 'hito.tsv'), ($l + "`n"), $U8); return } catch { Start-Sleep -Milliseconds 50 } }
}
. (Join-Path $Home2 'sagyouba.ps1')
$script:SgbEdaMae = 'ichidai/w'
$g = Get-Sagyouba -Clone $Clone -Base $Base -N 4 -WaitSec 60
if (-not $g.Ok) { Rec '' '' ('no place: ' + $g.Why); exit 0 }
$e = Start-SagyoubaEda $g $Paper $Clone 60
if (-not $e.Ok) { Rec $g.Dir '' ('no branch: ' + $e.Why); Exit-Sagyouba $g; exit 0 }
$d = $g.Dir
& git.exe -C $d sparse-checkout add kami 2>$null   # a paper adds the folder it writes in (the rules line says so)
New-Item -ItemType Directory -Force -Path (Join-Path $d 'kami') | Out-Null
[IO.File]::WriteAllText((Join-Path $d ('kami\' + $Paper + '.txt')), ($tok + "`n"), $U8)
if ($Mode -eq 'kakikake') { Rec $d $e.Branch 'written, not committed, process ends hard'; [Environment]::Exit(9) }
& git.exe -C $d add -- ('kami/' + $Paper + '.txt')
& git.exe -C $d commit -q -m ('w1923 tameshi ' + $Paper + ' ' + $tok)
if ($LASTEXITCODE -ne 0) { Rec $d $e.Branch ('commit failed ' + $LASTEXITCODE); Exit-Sagyouba $g; exit 0 }
if ($Mode -eq 'kiru') { Rec $d $e.Branch 'committed, process ends hard before the push'; [Environment]::Exit(9) }
$pmArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $Home2 'push-mine.ps1') + '"'), '-Repo', ('"' + $d + '"'), '-WaitSec', '300', '-RetryWaitSec', '2')
$o = Join-Path $Work ('push-' + $Paper + '-' + $PID + '.out')
$p = Start-Process powershell.exe -ArgumentList $pmArgs -NoNewWindow -PassThru -RedirectStandardOutput $o -RedirectStandardError ($o + '.err')
$null = $p.Handle
if ($Mode -eq 'kiruOshi') {
  if (-not $p.WaitForExit($KiruMs)) {
    # cut in the middle: the push-mine process and its children (git, bash) are killed
    & taskkill.exe /PID $p.Id /T /F | Out-Null
    Rec $d $e.Branch ('push-mine killed after ' + $KiruMs + ' ms, process ends hard'); [Environment]::Exit(9)
  }
}
$p.WaitForExit(400000) | Out-Null
$code = $p.ExitCode
$last = @(Get-Content -LiteralPath $o -Encoding UTF8 -ErrorAction SilentlyContinue | Where-Object { $_ -match 'commit|push' }) | Select-Object -Last 1
Rec $d $e.Branch ('push-mine exit ' + $code + ' | ' + $last)
Exit-Sagyouba $g
exit 0
