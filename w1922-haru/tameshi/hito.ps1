# hito.ps1 - w1905 proof: ONE paper in the copy. Takes a work place (sagyouba.ps1), cuts its branch, edits one
#   file, commits (pre-commit runs), pushes with the copy of push-mine.ps1 (pre-push runs), lets the place go.
#   -Line 0 = a new file with -Text; else line -Line of -File becomes -Text.
#   -Kiru commit = start "git commit" with an editor that never ends and kill it (a real index.lock is left);
#   -Kiru kakikake = edit and stop before the commit (half-written work is left).
#   -Mouichidai = the other machine: edit + commit + push in <T>\mouichidai\koushu-handan (no work place).
#   The result is one JSON file <T>\kekka\<Paper>.json. ASCII only.
param([string]$T, [string]$Paper, [string]$File, [int]$Line = 0, [string]$Text, [int]$RetryWaitSec = 1,
      [string]$Kiru = '', [switch]$Mouichidai, [int]$DelayMs = 0)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
# w1907 fix 1 (mojibake): node/git print UTF-8; PS 5.1 read it as cp932. Read native output as UTF-8.
[Console]::OutputEncoding = $U8; $OutputEncoding = $U8
$H = Join-Path $T 'home\.claude'
$clone = Join-Path $T 'koushu-handan'; $base = Join-Path $T 'wt'
$sw = [Diagnostics.Stopwatch]::StartNew()
$res = [ordered]@{ paper = $Paper; file = $File; line = $Line; text = $Text; pid = $PID; t0 = (Get-Date -Format 'HH:mm:ss.fff') }
function Out-Res { $res.ms = $sw.ElapsedMilliseconds; [IO.File]::WriteAllText((Join-Path $T ('kekka\' + $Paper + '.json')), ($res | ConvertTo-Json -Depth 4), $U8) }
function Set-Line([string]$p) {
  if ($Line -gt 0) {
    $ls = @(([IO.File]::ReadAllText($p, $U8) -replace "`r", '').TrimEnd("`n") -split "`n")
    $ls[$Line - 1] = $Text
    [IO.File]::WriteAllText($p, (($ls -join "`n") + "`n"), $U8)
  } else {
    $d = Split-Path -Parent $p; if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
    [IO.File]::WriteAllText($p, ($Text + "`n"), $U8)
  }
}
if ($DelayMs -gt 0) { Start-Sleep -Milliseconds $DelayMs }
if ($Mouichidai) {
  $dir = Join-Path $T 'mouichidai\koushu-handan'
  & git.exe -C $dir pull -q --rebase origin main 2>&1 | Out-Null
  Set-Line (Join-Path $dir $File)
  & git.exe -C $dir add -- $File; & git.exe -C $dir commit -q -m ('mouichidai ' + $Paper) 2>&1 | Out-Null
  $res.commit_code = $LASTEXITCODE
  # w1907 fix 2 (Invalid revision range): without a fetch the remote head pushed by another paper is not in this
  #   clone, so secret-gate's "git log <remote sha>..<local sha>" fails (fatal:) and push-mine treats it as another
  #   reason and does not retry. The real other machine fetches; so the copy fetches right before the push.
  & git.exe -C $dir fetch -q origin 2>&1 | Out-Null
  $res.push_ms0 = $sw.ElapsedMilliseconds
  $o = @(& (Join-Path $H 'push-mine.ps1') -Repo $dir -RetryWaitSec $RetryWaitSec 2>&1 | ForEach-Object { [string]$_ })
  $res.push_code = $LASTEXITCODE; $res.push_tail = @($o | Select-Object -Last 6)
  $res.lock_wait_s = 0; foreach ($ln in $o) { if ($ln -match '\u9320\u3092\u5F85\u3063\u305F ([0-9.]+)') { $res.lock_wait_s = [double]$Matches[1] } }   # w1922: push-mine "lock waited N s"
  $res.kekka = $(if ($res.push_code -eq 0) { 'oshita' } else { 'tomatta' })
  Out-Res; exit 0
}
. (Join-Path $H 'sagyouba.ps1')
$g = Get-Sagyouba -Clone $clone -Base $base -N 12 -WaitSec 60   # w1922: 8 -> 12
$res.take_ms = $sw.ElapsedMilliseconds; $res.seen = @($g.Seen)
if (-not $g.Ok) { $res.kekka = 'no-place'; $res.why = $g.Why; Out-Res; exit 0 }
$res.slot = $g.Slot; $res.dir = $g.Dir
$res.stage = 'eda'; Out-Res   # w1907: progress on disk, so a killed paper still says where it was
$e = Start-SagyoubaEda $g $Paper $clone 60
$res.eda_ms = $sw.ElapsedMilliseconds; $res.eda_note = $e.Note   # w1911: push lock wait / fetch retries
if (-not $e.Ok) { $res.kekka = 'no-branch'; $res.why = $e.Why; Exit-Sagyouba $g; Out-Res; exit 0 }
$res.branch = $e.Branch
# a folder that is not in the place is added the way the paper rules say (sparse-checkout add)
$top = ($File -replace '\\', '/').Split('/')[0]
if ($File -match '[\\/]' -and -not (Test-Path -LiteralPath (Join-Path $g.Dir $top))) { & git.exe -C $g.Dir sparse-checkout add $top 2>&1 | Out-Null; $res.sparse_add = $top + ' (' + $LASTEXITCODE + ')' }
Set-Line (Join-Path $g.Dir $File)
if ($Kiru -eq 'kakikake') { $res.kekka = 'kirareta-kakikake'; Out-Res; [Environment]::Exit(9) }   # no Exit-Sagyouba: a fall
& git.exe -C $g.Dir add -- $File
if ($Kiru -eq 'commit') {
  # a real cut git: the editor never ends, git holds index.lock, then git is killed
  $ed = 'powershell -NoProfile -Command Start-Sleep 60'
  $env:GIT_EDITOR = $ed
  $p = Start-Process -FilePath 'git.exe' -ArgumentList @('-C', $g.Dir, 'commit') -PassThru -WindowStyle Hidden
  $gd = ((& git.exe -C $g.Dir rev-parse --absolute-git-dir) -join '').Trim()
  $lk = Join-Path $gd 'index.lock'
  for ($i = 0; $i -lt 60 -and -not (Test-Path -LiteralPath $lk); $i++) { Start-Sleep -Milliseconds 100 }
  $res.lock_seen = (Test-Path -LiteralPath $lk)
  Stop-Process -Id $p.Id -Force
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'Start-Sleep 60' -and $_.ParentProcessId -eq $p.Id } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Start-Sleep -Milliseconds 300
  $res.lock_left = (Test-Path -LiteralPath $lk); $res.lock = $lk
  $res.kekka = 'kirareta-commit'; Out-Res; [Environment]::Exit(9)
}
$c = @(& git.exe -C $g.Dir commit -q -m ('w' + $Paper + ' tameshi') 2>&1 | ForEach-Object { [string]$_ })
$res.commit_code = $LASTEXITCODE; $res.commit_tail = @($c | Select-Object -Last 3)
if ($res.commit_code -ne 0) { $res.kekka = 'commit-dekinai'; Exit-Sagyouba $g; Out-Res; exit 0 }
$res.commit = ((& git.exe -C $g.Dir rev-parse HEAD) -join '')
$res.push_ms0 = $sw.ElapsedMilliseconds
$res.stage = 'push-mine'; Out-Res
$o = @(& (Join-Path $H 'push-mine.ps1') -Repo $g.Dir -RetryWaitSec $RetryWaitSec 2>&1 | ForEach-Object { [string]$_ })
$res.push_code = $LASTEXITCODE; $res.push_tail = @($o | Where-Object { $_ -notmatch '^\s*$' } | Select-Object -Last 8)
$res.lock_wait_s = 0; foreach ($ln in $o) { if ($ln -match '\u9320\u3092\u5F85\u3063\u305F ([0-9.]+)') { $res.lock_wait_s = [double]$Matches[1] } }   # w1922: push-mine "lock waited N s"
$res.oshita = (($o | Where-Object { $_ -match '^\S+ commit ([0-9a-f]{40})' } | ForEach-Object { $Matches[1] }) -join '')
$res.kekka = $(if ($res.push_code -eq 0) { 'oshita' } else { 'tomatta' })
Exit-Sagyouba $g
Out-Res
