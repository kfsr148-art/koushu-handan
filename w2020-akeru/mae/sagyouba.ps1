# sagyouba.ps1 - w1905: one work place (a sparse git worktree) per second-machine paper.
#   Dot-sourced by nidaime-shigoto.ps1 (and by the proof runs). ASCII only: Windows PowerShell 5.1
#   reads a file without a BOM in the ANSI code page.
#
#   The places are fixed and used again: <Base>\1 .. <Base>\<N> (w1922: N = MaxSlots of nidaime-shigoto.ps1 = 12; Base = Desktop\mahjong\wt). A paper never
#   makes a new one of its own (one is 91-97 MB; 130 papers a day would be over 12 GB).
#   Inside each: the "sparse minimum" of w1893-butsukari/README.md 5 (cone: root files + the folders
#   in $SgbCone). A paper adds what it needs with: git -C <place> sparse-checkout add <folder>.
#
#   Get-Sagyouba      : under ONE lock for the machine (named mutex, never taken over), take a place that is
#                       free and clean; make it when it is missing. Returns @{Ok; Dir; Mark; Slot; Seen; Why}.
#   Start-SagyoubaEda : fetch origin again (w1911: inside the push lock, before this lock), then under this
#                       lock cut branch nidaime/w<paper> from origin/main in the place. Returns @{Ok; Branch; Head; Why; Note}.
#   Exit-Sagyouba     : let the place go (only a mark that is still ours; the mark is overwritten, never removed).
#
#   A place is NOT used (left exactly as it is, the next one is looked at) when:
#     - its mark (<Base>\<n>.tsukau = "pid|start ticks|...") names a process that still runs,
#     - it is not a worktree of the clone (e.g. a "worktree add" that was cut half way),
#     - its own git dir holds index.lock / HEAD.lock / a rebase / merge / cherry-pick / revert / bisect / sequencer,
#     - git status shows anything (half-written work, a new file).
#   Nothing here ever removes, resets, cleans or forces anything.
$script:SgbLockName = 'Local\NidaimeSagyouba'
# w1911: every fetch of the clone (and of its places) writes the SAME refs/remotes/origin/main of the clone's
#   git dir. w1907 hachi-a: a place fetched under this lock while push-mine fetched under the push lock, and
#   the push-mine fetch fell with "cannot lock ref". So all those fetches now run inside the PUSH lock
#   (the same name as push-mine.ps1; the proof copy renames both), and "cannot lock ref" is fetched again
#   after 5 s, up to 3 times. Lock order is always: (this lock ->) push lock; push-mine never takes this lock.
$script:SgbPushLockName = 'Local\ClaudeGitPushGate'
$script:SgbCone = @('.githooks', '.claude', 'parts', 'tools')
# w1923: the head of the branch cut for a paper. nidaime-shigoto.ps1 sets it from hataraki-dai.json (edaMae)
#   after it dot-sources this file; the first machine uses 'ichidai/w'. Not set -> 'nidaime/w' as before.
if (-not $script:SgbEdaMae) { $script:SgbEdaMae = 'nidaime/w' }
$script:SgbLeft = @('index.lock', 'HEAD.lock', 'rebase-merge', 'rebase-apply', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'sequencer')

function Invoke-SgbGit([string[]]$GitArgs) {
  $ErrorActionPreference = 'Continue'
  $o = @(& git.exe @GitArgs 2>&1 | ForEach-Object { if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.Exception.Message } else { [string]$_ } })
  return @{ Code = $LASTEXITCODE; Out = $o }
}
function Get-SgbNorm([string]$p) {
  if (-not $p) { return '' }
  $s = $p.Trim() -replace '\\', '/'
  if ($s -match '^/([a-zA-Z])/') { $s = $s.Substring(1, 1) + ':' + $s.Substring(2) }
  return $s.TrimEnd('/').ToLowerInvariant()
}
function Get-SgbMyMark {
  $me = [Diagnostics.Process]::GetCurrentProcess()
  return ([string]$me.Id + '|' + $me.StartTime.ToUniversalTime().Ticks)
}
function Test-SgbMarkLive([string]$mark) {
  # $true = the mark names a process that still runs (the same pid AND the same start time)
  if (-not (Test-Path -LiteralPath $mark)) { return $false }
  $t = ''; try { $t = [IO.File]::ReadAllText($mark) } catch { return $true }   # held by someone: busy
  $f = @($t.Trim() -split '\|')
  if ($f.Count -lt 2 -or $f[0] -notmatch '^[0-9]+$' -or $f[1] -notmatch '^[0-9]+$') { return $false }   # 'free|...'
  try { $p = Get-Process -Id ([int]$f[0]) -ErrorAction Stop; return ($p.StartTime.ToUniversalTime().Ticks -eq [long]$f[1]) } catch { return $false }
}
function Enter-SgbLock([int]$waitSec) {
  $mx = New-Object System.Threading.Mutex($false, $script:SgbLockName); $got = $false
  try { $got = $mx.WaitOne($waitSec * 1000) } catch [System.Threading.AbandonedMutexException] { $got = $true }
  if (-not $got) { $mx.Dispose(); return $null }
  return $mx
}
function Exit-SgbLock($mx) { if ($mx) { try { $mx.ReleaseMutex() } catch { }; try { $mx.Dispose() } catch { } } }
function Invoke-SgbFetchLocked([string]$dir, [int]$waitSec) {
  # w1911: fetch origin in $dir inside the push lock; "cannot lock ref" -> 5 s, again, up to 3 times.
  #   Returns @{ Code; Out; Note }. Code -1 = the push lock was not got in $waitSec s (nothing fetched).
  $pm = New-Object System.Threading.Mutex($false, $script:SgbPushLockName); $got = $false
  $t0 = Get-Date
  try { $got = $pm.WaitOne($waitSec * 1000) } catch [System.Threading.AbandonedMutexException] { $got = $true }
  if (-not $got) { $pm.Dispose(); return @{ Code = -1; Out = @('the push lock was not got in ' + $waitSec + ' s'); Note = 'push lock not got' } }
  $note = 'push lock waited ' + [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1) + ' s'
  try {
    $f = Invoke-SgbGit @('-C', $dir, 'fetch', '-q', 'origin')
    for ($i = 1; $i -le 3 -and $f.Code -ne 0 -and (($f.Out -join "`n") -match 'cannot lock ref'); $i++) {
      $note += ('; w1911 fetch retry ' + $i + '/3: ' + (($f.Out | Select-Object -Last 1) -join ''))
      Start-Sleep -Seconds 5
      $f = Invoke-SgbGit @('-C', $dir, 'fetch', '-q', 'origin')
    }
    return @{ Code = $f.Code; Out = $f.Out; Note = $note }
  } finally { try { $pm.ReleaseMutex() } catch { }; try { $pm.Dispose() } catch { } }
}

function Get-SgbWhy([string]$clone, [string]$dir) {
  # '' = a worktree of $clone that is clean and has nothing git left behind; else the reason it is not used
  $r = Invoke-SgbGit @('-C', $dir, 'rev-parse', '--path-format=absolute', '--git-common-dir', '--absolute-git-dir')
  if ($r.Code -ne 0 -or $r.Out.Count -lt 2) { return 'not a git work place (' + (($r.Out | Select-Object -First 1) -join '') + ')' }
  $common = Get-SgbNorm $r.Out[0]; $gd = Get-SgbNorm $r.Out[1]
  if ($common -ne (Get-SgbNorm (Join-Path $clone '.git'))) { return 'a work place of another repository (' + $common + ')' }
  if ($gd -eq $common) { return 'the clone itself, not a worktree' }
  foreach ($n in $script:SgbLeft) { if (Test-Path -LiteralPath (Join-Path $r.Out[1].Trim() $n)) { return ('git left ' + $n + ' in ' + $r.Out[1].Trim()) } }
  $s = Invoke-SgbGit @('-C', $dir, '--no-optional-locks', 'status', '--porcelain', '--untracked-files=all')
  if ($s.Code -ne 0) { return ('git status failed (' + $s.Code + '): ' + (($s.Out | Select-Object -First 1) -join '')) }
  $d = @($s.Out | Where-Object { $_ })
  if ($d.Count -gt 0) { return ('half-written work, ' + $d.Count + ' path(s): ' + (($d | Select-Object -First 3) -join ' / ')) }
  return ''
}
function New-SgbPlace([string]$clone, [string]$dir) {
  # '' = made (sparse minimum, detached at origin/main, clean); else why not. Called under the lock.
  # w1911: inside the push lock (short wait: this lock is held meanwhile). Lock not got -> no fetch here
  #   (origin/main is already in the clone; Start-SagyoubaEda fetches again before the branch is cut).
  # w1922: no wait at all (was 30 s). 12 at once: a push holds the push lock 30-60 s, and waiting for it HERE
  #   held this lock too, so the papers behind could not take a place in their 60-120 s (w1922 juuni-2:
  #   place 3 waited 36 s, 8 papers "the work place lock was not got in 60 s"). Free -> fetch; held -> make without it.
  $f = Invoke-SgbFetchLocked $clone 0
  if ($f.Code -ne 0 -and $f.Code -ne -1) { return ('fetch failed (' + $f.Code + '): ' + (($f.Out | Select-Object -Last 1) -join '')) }
  $dirF = $dir -replace '\\', '/'
  $a = Invoke-SgbGit @('-C', $clone, 'worktree', 'add', '--no-checkout', '--detach', $dirF, 'origin/main')
  if ($a.Code -ne 0) { return ('worktree add failed (' + $a.Code + '): ' + (($a.Out | Select-Object -Last 1) -join '')) }
  $s = Invoke-SgbGit (@('-C', $dir, 'sparse-checkout', 'set', '--cone') + $script:SgbCone)
  if ($s.Code -ne 0) { return ('sparse-checkout set failed (' + $s.Code + ')') }
  $c = Invoke-SgbGit @('-C', $dir, 'checkout', '-q', '--detach', 'origin/main')
  if ($c.Code -ne 0) { return ('checkout failed (' + $c.Code + '): ' + (($c.Out | Select-Object -Last 1) -join '')) }
  return (Get-SgbWhy $clone $dir)
}

function Get-Sagyouba([string]$Clone, [string]$Base, [int]$N = 12, [int]$WaitSec = 120) {   # w1922: 8 -> 12 (the caller gives its MaxSlots)
  $ErrorActionPreference = 'Continue'
  $mx = Enter-SgbLock $WaitSec
  if (-not $mx) { return @{ Ok = $false; Why = ('the work place lock was not got in ' + $WaitSec + ' s'); Seen = @() } }
  try {
    $seen = @()
    if (-not (Test-Path -LiteralPath $Base)) { New-Item -ItemType Directory -Force -Path $Base | Out-Null }
    $my = Get-SgbMyMark
    for ($i = 1; $i -le $N; $i++) {
      $dir = Join-Path $Base ([string]$i); $mark = $dir + '.tsukau'
      if (Test-SgbMarkLive $mark) {
        $t = ''; try { $t = ([IO.File]::ReadAllText($mark)).Trim() } catch { }
        if (-not $t.StartsWith($my + '|')) { $seen += ([string]$i + ': in use (' + $t + ')'); continue }
      }
      if (Test-Path -LiteralPath $dir) { $w = Get-SgbWhy $Clone $dir }
      else { $w = New-SgbPlace $Clone $dir; if ($w) { $w = 'could not be made: ' + $w } else { $seen += ([string]$i + ': made') } }
      if ($w) { $seen += ([string]$i + ': ' + $w); continue }
      [IO.File]::WriteAllText($mark, ($my + '|' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss')), (New-Object System.Text.UTF8Encoding($false)))
      return @{ Ok = $true; Dir = $dir; Mark = $mark; Slot = $i; Seen = $seen; Why = '' }
    }
    return @{ Ok = $false; Why = ('no place of ' + $N + ' is free and clean'); Seen = $seen }
  } finally { Exit-SgbLock $mx }
}

function Start-SagyoubaEda($Sgb, [string]$Paper, [string]$Clone, [int]$WaitSec = 120) {
  $ErrorActionPreference = 'Continue'
  $dir = $Sgb.Dir
  # w1911: the fetch runs inside the push lock, BEFORE this lock is taken (pushes hold the push lock for long;
  #   waiting for it here must not keep the other papers from taking a place). The place is already ours (mark).
  $f = Invoke-SgbFetchLocked $dir 600
  if ($f.Code -ne 0) { return @{ Ok = $false; Why = ('fetch failed (' + $f.Code + '): ' + (($f.Out | Select-Object -Last 1) -join '')); Note = $f.Note } }
  $mx = Enter-SgbLock $WaitSec
  if (-not $mx) { return @{ Ok = $false; Why = ('the work place lock was not got in ' + $WaitSec + ' s'); Note = $f.Note } }
  try {
    $w = Get-SgbWhy $Clone $dir
    if ($w) { return @{ Ok = $false; Why = ('the place is no longer clean: ' + $w) } }
    $br = $script:SgbEdaMae + (($Paper -replace '\.md$', '') -replace '[^A-Za-z0-9._-]', '-')
    $e = Invoke-SgbGit @('-C', $dir, 'rev-parse', '--verify', '-q', ('refs/heads/' + $br))
    if ($e.Code -eq 0) { $br = $br + '-' + (Get-Date -Format 'yyyyMMddHHmmss') }   # an earlier run of this paper keeps its branch
    $s = Invoke-SgbGit @('-C', $dir, 'switch', '-q', '--no-track', '-c', $br, 'origin/main')
    if ($s.Code -ne 0) { return @{ Ok = $false; Why = ('switch failed (' + $s.Code + '): ' + (($s.Out | Select-Object -Last 1) -join '')) } }
    $h = Invoke-SgbGit @('-C', $dir, 'rev-parse', 'HEAD')
    return @{ Ok = $true; Branch = $br; Head = (($h.Out | Select-Object -First 1) -join ''); Why = ''; Note = $f.Note }
  } finally { Exit-SgbLock $mx }
}

function Exit-Sagyouba($Sgb) {
  if (-not $Sgb -or -not $Sgb.Mark) { return }
  try {
    $t = ([IO.File]::ReadAllText($Sgb.Mark)).Trim()
    if ($t.StartsWith((Get-SgbMyMark) + '|')) { [IO.File]::WriteAllText($Sgb.Mark, ('free|' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss')), (New-Object System.Text.UTF8Encoding($false))) }
  } catch { }
}
