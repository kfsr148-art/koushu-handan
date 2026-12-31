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
#   w2020: Exit-Sagyouba sets a place aside when the paper leaves it not clean (half-written work, a new file, a
#     cache that is not work such as Microsoft/Windows/PowerShell/ModuleAnalysisCache, a lock git left): under the
#     lock, "git worktree move" puts the whole place at <Base>-yoke\<n>-<stamp> (its files, branch and the locks
#     in its git dir stay with it, nothing is lost), and a new place is made at the same number from origin/main.
#     The fingerprint (branch, HEAD, git status, every file and its hash, what git left) is taken before and
#     after the move; when they differ nothing more is done. Each move is one line in <Base>-yoke\yoke.log.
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
      return @{ Ok = $true; Dir = $dir; Mark = $mark; Slot = $i; Seen = $seen; Why = ''; Clone = $Clone; Base = $Base }   # w2020: Clone/Base for Exit-Sagyouba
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
  $mx = $null
  try {
    $t = ([IO.File]::ReadAllText($Sgb.Mark)).Trim()
    if ($t.StartsWith((Get-SgbMyMark) + '|')) {
      # w2020: left not clean -> set aside whole and a new place at the same number (under the lock, the mark still ours)
      if ($Sgb.Clone -and $Sgb.Base -and $Sgb.Slot) {
        $mx = Enter-SgbLock 120
        if ($mx) { try { $script:SgbYokeLast = Move-SgbYoke $Sgb.Clone $Sgb.Base ([int]$Sgb.Slot) -Mine } catch { $script:SgbYokeLast = @{ Kind = 'skip'; Why = ('threw: ' + $_.Exception.Message) } } }
      }
      [IO.File]::WriteAllText($Sgb.Mark, ('free|' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss')), (New-Object System.Text.UTF8Encoding($false)))
    }
  } catch { } finally { Exit-SgbLock $mx }
}

# ---- w2020: set a place aside (never removes, resets, cleans, unlocks or commits) ----
$script:SgbYokeNeedMb = 1500   # free space that must be left on the drive before a new place is made (one is 91-145 MB)
function Get-SgbYokeBase([string]$Base) { return (Join-Path (Split-Path -Parent $Base) ((Split-Path -Leaf $Base) + '-yoke')) }
function Write-SgbYokeLog([string]$Base, [string]$line) {
  try {
    $yb = Get-SgbYokeBase $Base
    if (-not (Test-Path -LiteralPath $yb)) { New-Item -ItemType Directory -Force -Path $yb | Out-Null }
    [IO.File]::AppendAllText((Join-Path $yb 'yoke.log'), ((Get-Date -Format 'yyyy-MM-ddTHH:mm:ss') + "`t" + $line + "`n"), (New-Object System.Text.UTF8Encoding($false)))
  } catch { }
}
function Get-SgbFp([string]$dir) {
  # what must not be lost: branch, HEAD, git status, every file of the place with its SHA256, what git left in its git dir, its index.
  #   Returns @{ Ok; Count (git status lines); Files; Sum (SHA256 of all of it); Gd; Why }
  $r = Invoke-SgbGit @('-C', $dir, 'rev-parse', '--absolute-git-dir')
  if ($r.Code -ne 0) { return @{ Ok = $false; Why = ('rev-parse failed (' + $r.Code + ')') } }
  $gd = (($r.Out | Select-Object -First 1) -join '').Trim()
  $b = Invoke-SgbGit @('-C', $dir, 'symbolic-ref', '-q', 'HEAD')
  $h = Invoke-SgbGit @('-C', $dir, 'rev-parse', '-q', '--verify', 'HEAD')
  $s = Invoke-SgbGit @('-C', $dir, '--no-optional-locks', 'status', '--porcelain', '--untracked-files=all')
  if ($s.Code -ne 0) { return @{ Ok = $false; Why = ('git status failed (' + $s.Code + ')') } }
  $st = @($s.Out | Where-Object { $_ })
  $sha = [Security.Cryptography.SHA256]::Create()
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('branch ' + ($b.Out -join '') + "`n" + 'head ' + ($h.Out -join '') + "`n")
  foreach ($l in $st) { [void]$sb.Append('status ' + $l + "`n") }
  $root = ([IO.Path]::GetFullPath($dir)).TrimEnd('\')
  $files = [string[]]@([IO.Directory]::GetFiles($root, '*', [IO.SearchOption]::AllDirectories) | ForEach-Object { $_.Substring($root.Length + 1) })
  [Array]::Sort($files, [StringComparer]::Ordinal)
  try {
    foreach ($rel in $files) {
      $fs = [IO.File]::Open((Join-Path $root $rel), [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
      try { $hx = -join ($sha.ComputeHash($fs) | ForEach-Object { $_.ToString('x2') }) } finally { $fs.Dispose() }
      [void]$sb.Append('file ' + $rel + ' ' + $hx + "`n")
    }
    foreach ($n in (@($script:SgbLeft) + @('index'))) {
      $p = Join-Path $gd $n
      if (Test-Path -LiteralPath $p -PathType Leaf) { $fs = [IO.File]::Open($p, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite); try { $hx = -join ($sha.ComputeHash($fs) | ForEach-Object { $_.ToString('x2') }) } finally { $fs.Dispose() }; [void]$sb.Append('gitdir ' + $n + ' ' + $hx + "`n") }
      elseif (Test-Path -LiteralPath $p) { [void]$sb.Append('gitdir ' + $n + ' (folder ' + @([IO.Directory]::GetFiles($p, '*', [IO.SearchOption]::AllDirectories)).Count + ')' + "`n") }
    }
    $sum = -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($sb.ToString())) | ForEach-Object { $_.ToString('x2') })
  } catch { return @{ Ok = $false; Why = ('a file could not be read: ' + $_.Exception.Message) } } finally { $sha.Dispose() }
  return @{ Ok = $true; Count = $st.Count; Files = $files.Count; Sum = $sum; Gd = $gd; Why = '' }
}
function Move-SgbYoke([string]$Clone, [string]$Base, [int]$Slot, [switch]$Mine) {
  # Called under this lock. -Mine: the caller holds the mark (Exit-Sagyouba), so a live mark is not "running".
  #   Returns @{ Kind = clean | made | moved | skip | stop; Why; From; To; Count; Files; Sum; MakeSec }
  #   stop = the fingerprint after the move differs (or the move left something half way): do nothing more.
  $dir = Join-Path $Base ([string]$Slot); $mark = $dir + '.tsukau'; $u8 = New-Object System.Text.UTF8Encoding($false)
  if (-not $Mine -and (Test-SgbMarkLive $mark)) { $t = ''; try { $t = ([IO.File]::ReadAllText($mark)).Trim() } catch { }; return @{ Kind = 'skip'; Why = ('running (' + $t + ')'); From = $dir } }
  if (-not (Test-Path -LiteralPath $dir)) {
    $t0 = Get-Date; $w = New-SgbPlace $Clone $dir; $sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
    if ($w) { Write-SgbYokeLog $Base ([string]$Slot + "`tnot-made`t" + $w); return @{ Kind = 'skip'; Why = ('could not be made: ' + $w); From = $dir } }
    if (-not $Mine) { [IO.File]::WriteAllText($mark, ('free|' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss')), $u8) }
    Write-SgbYokeLog $Base ([string]$Slot + "`tmade`t" + $sec + ' s')
    return @{ Kind = 'made'; Why = ''; From = $dir; MakeSec = $sec }
  }
  $w = Get-SgbWhy $Clone $dir
  if (-not $w) { return @{ Kind = 'clean'; Why = ''; From = $dir } }
  if ($w -like 'not a git work place*' -or $w -like 'a work place of another*' -or $w -like 'the clone itself*') { return @{ Kind = 'skip'; Why = ('cannot be moved: ' + $w); From = $dir } }
  if ($w -like 'git left *') {
    $gd0 = (Invoke-SgbGit @('-C', $dir, 'rev-parse', '--absolute-git-dir')).Out | Select-Object -First 1
    $new = $null; foreach ($n in $script:SgbLeft) { $p = Join-Path ([string]$gd0).Trim() $n; if (Test-Path -LiteralPath $p) { $a = ((Get-Date) - (Get-Item -LiteralPath $p -Force).LastWriteTime).TotalMinutes; if ($null -eq $new -or $a -lt $new) { $new = $a } } }
    if ($null -ne $new -and $new -lt 10 -and @(Get-Process -Name git -ErrorAction SilentlyContinue).Count -gt 0) { return @{ Kind = 'skip'; Why = ('git may still be running (' + $w + ', ' + [Math]::Round($new, 1) + ' min old)'); From = $dir } }
  }
  $yb = Get-SgbYokeBase $Base
  $q1 = [IO.Path]::GetPathRoot([IO.Path]::GetFullPath($Base)); $q2 = [IO.Path]::GetPathRoot([IO.Path]::GetFullPath($yb))
  if ($q1 -ne $q2) { return @{ Kind = 'skip'; Why = ('the set-aside folder is on another drive (' + $q2 + ')'); From = $dir } }
  $freeMb = -1; try { $freeMb = [int]((New-Object IO.DriveInfo($q1)).AvailableFreeSpace / 1MB) } catch { }
  if ($freeMb -ge 0 -and $freeMb -lt $script:SgbYokeNeedMb) { return @{ Kind = 'skip'; Why = ('not enough free space (' + $freeMb + ' MB, need ' + $script:SgbYokeNeedMb + ' MB)'); From = $dir } }
  $f0 = Get-SgbFp $dir
  if (-not $f0.Ok) { return @{ Kind = 'skip'; Why = ('no fingerprint before: ' + $f0.Why); From = $dir } }
  if (-not (Test-Path -LiteralPath $yb)) { New-Item -ItemType Directory -Force -Path $yb | Out-Null }
  $to = Join-Path $yb ([string]$Slot + '-' + (Get-Date -Format 'yyyyMMddHHmmss'))
  for ($k = 2; Test-Path -LiteralPath $to; $k++) { $to = Join-Path $yb ([string]$Slot + '-' + (Get-Date -Format 'yyyyMMddHHmmss') + '-' + $k) }
  $m = Invoke-SgbGit @('-C', $Clone, 'worktree', 'move', ($dir -replace '\\', '/'), ($to -replace '\\', '/'))
  if ($m.Code -ne 0) {
    $wy = 'worktree move failed (' + $m.Code + '): ' + (($m.Out | Select-Object -Last 1) -join '')
    if (Test-Path -LiteralPath $to) { Write-SgbYokeLog $Base ([string]$Slot + "`tstop`t" + $wy + ' and ' + $to + ' is there'); return @{ Kind = 'stop'; Why = ($wy + ', but ' + $to + ' is there'); From = $dir; To = $to } }
    Write-SgbYokeLog $Base ([string]$Slot + "`tnot-moved`t" + $wy)
    return @{ Kind = 'skip'; Why = $wy; From = $dir }
  }
  $f1 = Get-SgbFp $to
  if (-not $f1.Ok -or $f1.Sum -ne $f0.Sum -or $f1.Count -ne $f0.Count -or $f1.Files -ne $f0.Files -or (Test-Path -LiteralPath $dir)) {
    $wy = 'the fingerprint after the move differs (before ' + $f0.Count + ' / ' + $f0.Files + ' / ' + $f0.Sum.Substring(0, 12) + ', after ' + $f1.Count + ' / ' + $f1.Files + ' / ' + $(if ($f1.Ok) { $f1.Sum.Substring(0, 12) } else { $f1.Why }) + $(if (Test-Path -LiteralPath $dir) { ', and ' + $dir + ' is still there' } else { '' }) + ')'
    Write-SgbYokeLog $Base ([string]$Slot + "`tstop`t" + $to + "`t" + $wy)
    return @{ Kind = 'stop'; Why = $wy; From = $dir; To = $to }
  }
  $t0 = Get-Date; $nw = New-SgbPlace $Clone $dir; $sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
  if (-not $Mine) { [IO.File]::WriteAllText($mark, ('free|' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss')), $u8) }
  $br = ((Invoke-SgbGit @('-C', $to, 'symbolic-ref', '-q', '--short', 'HEAD')).Out -join '')
  Write-SgbYokeLog $Base ([string]$Slot + "`tmoved`t" + $to + "`t" + 'branch ' + $br + "`t" + 'status ' + $f0.Count + "`t" + 'files ' + $f0.Files + "`t" + 'fp ' + $f0.Sum + "`t" + 'why ' + $w + "`t" + $(if ($nw) { 'new place not made: ' + $nw } else { 'new place made ' + $sec + ' s' }))
  return @{ Kind = 'moved'; Why = $w; From = $dir; To = $to; Count = $f0.Count; Files = $f0.Files; Sum = $f0.Sum; MakeSec = $sec; Made = (-not $nw); MakeWhy = $nw; Branch = $br }
}
