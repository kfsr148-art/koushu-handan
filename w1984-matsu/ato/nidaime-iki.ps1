# nidaime-iki.ps1 (w1042) -- second machine: write ONE "alive" sheet, script only (claude is NOT started).
#   * KEEP THIS FILE ASCII-ONLY, NO BOM. Japanese words are built with \u escapes.
#   * Called at the head of nidaime-shigoto.ps1 (every 10 minutes), one line:
#       try { & (Join-Path $Root 'nidaime-iki.ps1') -Root $Root } catch {}
#   * Writes <Root>/iki/iki.json (whole sheet, overwritten) and adds one line to <Root>/iki/iki-log.tsv.
#     w1042: it also writes <Root>/nidaime-iki.json (the panel's shape, see near the end).
#     It writes NOTHING else: pushing them to branch nidaime is the caller's job (its own gh path).
#   * Never stops the caller: the whole body is in try; a fall adds one line to <Root>/iki/iki-err.txt.
#   * No WMI / CIM (a stuck CIM read can stand still). Target: under 5 s.
#   * Secrets: the log tail is masked ($env:USERPROFILE -> ~, $env:USERNAME / $env:COMPUTERNAME / mail / IPv4 -> (fuse)).
#     The Remote Control part carries only name / pid / url (w1052: url is https://claude.ai/code, no session id,
#     and only when bridgeSessionId has the session_ shape); never the id itself, keys or tokens
#     (sessions/*.key is never opened).
#   * -Matsu <n>: waiting papers, if the caller knows it (it lists shigoto/ later); else null + why.
#   * w1794: "yasumi" (resting by the sign, from <Root>\nidaime-yasumi.json) and "mita" (first / third
#     machine last seen, from branch main state.json: the ONE gh read of this script, cut after 10 s).
#   * w1855: -Stage naka -Hataraki <n>: the pool's mid-round sheet (see the param).
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [int]$Matsu = -1,
  [string]$SessDir = '',      # where sessions/<pid>.json live; default <Root>/sessions
  [switch]$NoTitle,           # proof run only: skip way 1 of the window check
  # w1042 tashi 3-2: how heavy the machine is (iki/iki-omosa.tsv + "omosa" in iki.json)
  #   -Stage head (default when -Matsu is not given) / list (default with -Matsu) / end (the caller's
  #   finally, with -RunWallS / -RunSwS: wall clock and Stopwatch seconds of the whole run; with
  #   -Stage end ONLY the row is added, nothing else is read or written).
  [string]$Stage = '',
  [double]$RunWallS = -1,
  [double]$RunSwS = -1,
  [double]$FakeAt = -1,        # proof run only: epoch seconds that stand for "now" in iki-omosa.tsv
  # w1042c (tashi 6-4 / 7-8): with -Stage end the caller also gives the first and the smallest free
  #   memory of the run, how it ended and the rests in a row; they go to iki-log.tsv as an "end" row.
  #   -ListState: ok / kept (...) / failed (...) -> iki.json list_state, so a reader can tell "the
  #   listing is slow / cut" from "stopped" (t is fresh in both; list_state says which).
  [int]$FreeStart = -1,
  [int]$FreeMin = -1,
  [string]$Outcome = '',
  [int]$RestN = -1,
  [string]$ListState = '',
  # w1794: "mita" = when the first / third machine were last seen, read from koushu-state branch main
  #   state.json (ichi = its "at", san = panelView.sandaime.iki.at). The read is cut after -MitaSec s.
  #   Proof run only: -MitaGh <ps1> (or env NIDAIME_FAKE_MITA_GH) stands for gh (it gets the same arguments).
  [int]$MitaSec = 10,
  [string]$MitaGh = '',
  # w1855: -Stage naka = the pool's mid-round sheet (nidaime-shigoto.ps1 -IkiNaka, every 5 min while workers run):
  #   the same sheet as the list stage (mita read too); the lock is the pool's, so paper stays null as at the head and
  #   null_why.paper carries the number of workers running (-Hataraki); the third machine's watch is not started here.
  [int]$Hataraki = -1
)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
$iki = Join-Path $Root 'iki'
# w1923: omosa-kazoe.js --dai from hataraki-dai.json (daiNo; no file -> 2 as before)
$ikiDaiNo = 2
$hdF = Join-Path $Root 'hataraki-dai.ps1'
if (Test-Path -LiteralPath $hdF) { try { . $hdF; $ikiDaiNo = [int](Get-HatarakiDai $Root).daiNo } catch { $ikiDaiNo = 2 } }
$errF = Join-Path $iki 'iki-err.txt'
$sw = [Diagnostics.Stopwatch]::StartNew()
function Now-Jst {
  try {
    $tz = [TimeZoneInfo]::FindSystemTimeZoneById('Tokyo Standard Time')
    return ([TimeZoneInfo]::ConvertTimeFromUtc([DateTime]::UtcNow, $tz)).ToString('yyyy-MM-ddTHH:mm:ss') + '+09:00'
  } catch { return ([DateTime]::UtcNow.AddHours(9)).ToString('yyyy-MM-ddTHH:mm:ss') + '+09:00' }
}
try {
  if (-not (Test-Path -LiteralPath $iki)) { New-Item -ItemType Directory -Force -Path $iki | Out-Null }
  $FUSE = [regex]::Unescape('\uff08\u4f0f\u305b\uff09')   # (fuse) = masked
  $why = [ordered]@{}   # field -> why it is null
  $sd = $SessDir; if (-not $sd) { $sd = Join-Path $Root 'sessions' }

  function Mask([string]$s) {
    if ($null -eq $s) { return $null }
    $t = $s
    $up = $env:USERPROFILE
    if ($up) {
      foreach ($v in @($up, ($up -replace '\\', '/'), ($up -replace '\\', '\\'))) {
        $t = [regex]::Replace($t, [regex]::Escape($v), '~', 'IgnoreCase')
      }
    }
    $t = [regex]::Replace($t, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', $FUSE)
    $t = [regex]::Replace($t, '\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b', $FUSE)
    if ($env:USERNAME) { $t = [regex]::Replace($t, [regex]::Escape($env:USERNAME), $FUSE, 'IgnoreCase') }
    if ($env:COMPUTERNAME) { $t = [regex]::Replace($t, [regex]::Escape($env:COMPUTERNAME), $FUSE, 'IgnoreCase') }   # w1039b: machine name too
    # w1052b: conversation ids and video links never go to the public sheet (same shape as the first machine's notify-record.ps1)
    #   claude.ai/code/session_... -> claude.ai/code ; bare session_... / cse_... -> session_~ / cse_~ ; youtube links -> (fuse)
    $t = [regex]::Replace($t, '(?i)(claude\.ai(?:\\?/)code)(?:\\?/)(?:session|cse)_[A-Za-z0-9_-]+', '$1')
    #   no \b at the head: in .NET a CJK letter or "_" before it is not a word break, so use a look-behind on ASCII letters/digits
    $t = [regex]::Replace($t, '(?i)(?<![A-Za-z0-9])(session|cse)_(?=[A-Za-z0-9_-]*[0-9])[A-Za-z0-9_-]{8,}', '$1_~')
    #   with or without https://, any sub-host (www. m. music. ...), youtube-nocookie too; stops at space, quote, ")" or a non-ASCII letter
    $t = [regex]::Replace($t, '(?i)(?:https?:(?:\\?/){2})?(?:[a-z0-9-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be)(?:\\?/)(?-i:[^\s"'');,\]>\u0080-\uFFFF])*', $FUSE)   # (?-i:) because under (?i) .NET folds the non-ASCII range onto i and k
    return $t
  }
  function Tail-Lines([string]$path, [int]$maxBytes) {
    # read only the last $maxBytes of the file (the log grows), split to lines
    $fs = [IO.File]::Open($path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
    try {
      $n = [int][Math]::Min([long]$maxBytes, $fs.Length)
      [void]$fs.Seek(-$n, [IO.SeekOrigin]::End)
      $b = New-Object byte[] $n
      $r = 0; while ($r -lt $n) { $k = $fs.Read($b, $r, $n - $r); if ($k -le 0) { break }; $r += $k }
      $lines = @($U8.GetString($b, 0, $r) -split "`r?`n" | Where-Object { $_ -ne '' })
      if ($n -lt $fs.Length -and $lines.Count -gt 0) { $lines = @($lines | Select-Object -Skip 1) }  # first may be cut
      return ,$lines
    } finally { $fs.Dispose() }
  }

  # ---- free memory (no WMI) ----
  $freeMb = $null
  try {
    Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction Stop
    $freeMb = [int]([double](New-Object Microsoft.VisualBasic.Devices.ComputerInfo).AvailablePhysicalMemory / 1MB)
  } catch { $why.free_mb = 'ComputerInfo failed: ' + $_.Exception.Message }

  # ---- w1042 tashi 3-2: how heavy the machine is ----
  #   iki/iki-omosa.tsv, one row per call: at (epoch s), t, stage, free_mb, gap_s, late_s, run_wall_s, run_sw_s, pid
  #   head: gap_s = s since the previous head row (ClaudeNidaime runs every 600 s, so ~600; 1200 = one
  #         start missed), late_s = s after the 10-minute grid. The grid is not read from the task
  #         (Get-ScheduledTask is CIM): its phase is taken from the earlier head rows (the phase that
  #         makes the sum of lateness smallest), so late_s is right only when most starts were on time.
  #   list: gap_s = s since this run's head row (how long the two gh listings took).
  #   end : run_wall_s / run_sw_s from the caller (a run cut at 20 min of claude that took 78 min of
  #         wall clock shows as a large run_wall_s; wall much larger than Stopwatch = the clock jumped
  #         or the machine slept: which of the two counts sleep is not checked here).
  $omosa = $null
  try {
    if (-not $Stage) { $Stage = $(if ($Matsu -ge 0) { 'list' } else { 'head' }) }
    $at = [double][Math]::Floor(([DateTime]::UtcNow - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds)
    if ($FakeAt -ge 0) { $at = $FakeAt }
    $omF = Join-Path $iki 'iki-omosa.tsv'
    $rows = @()
    if (Test-Path -LiteralPath $omF) { try { $tl = Tail-Lines $omF 65536; $rows = @($tl | Where-Object { $_ -match '^[0-9]' } | ForEach-Object { ,($_ -split "`t") }) } catch { $rows = @() } }
    $gap = $null; $late = $null; $lastWall = $null; $lastSw = $null
    $heads = @($rows | Where-Object { $_.Count -ge 9 -and $_[2] -eq 'head' })
    if ($Stage -eq 'head') {
      if ($heads.Count -gt 0) { $gap = [int]($at - [double]$heads[$heads.Count - 1][0]) }
      $ms = @($heads | Select-Object -Last 50 | ForEach-Object { [int]([double]$_[0] % 600) }) + @([int]($at % 600))
      if ($ms.Count -ge 4) {
        $bestP = 0; $bestS = [double]::MaxValue
        foreach ($p in $ms) { $s = 0; foreach ($m in $ms) { $s += (($m - $p + 600) % 600) }; if ($s -lt $bestS) { $bestS = $s; $bestP = $p } }
        $late = [int](([int]($at % 600) - $bestP + 600) % 600)
      } else { $why.late_s = 'fewer than 4 head rows: the grid is not known yet' }
    } elseif ($Stage -eq 'list') {
      $mine = @($rows | Where-Object { $_.Count -ge 9 -and $_[2] -eq 'head' -and $_[8] -eq [string]$PID })
      if ($mine.Count -gt 0) { $gap = [int]($at - [double]$mine[$mine.Count - 1][0]) }
    }
    $ends = @($rows | Where-Object { $_.Count -ge 9 -and ($_[2] -eq 'end' -or $_[2] -eq 'run-cut') })
    if ($ends.Count -gt 0) { $e = $ends[$ends.Count - 1]; if ($e[6]) { $lastWall = [double]$e[6] }; if ($e[7]) { $lastSw = [double]$e[7] } }
    if (-not (Test-Path -LiteralPath $omF)) { [IO.File]::WriteAllText($omF, "at`tt`tstage`tfree_mb`tgap_s`tlate_s`trun_wall_s`trun_sw_s`tpid`n", $U8) }
    $rw = $(if ($RunWallS -ge 0) { [string][int]$RunWallS } else { '' }); $rs = $(if ($RunSwS -ge 0) { [string][int]$RunSwS } else { '' })
    $orow = @([string][long]$at, (Now-Jst), $Stage, $(if ($null -ne $freeMb) { [string]$freeMb } else { '' }), $(if ($null -ne $gap) { [string]$gap } else { '' }), $(if ($null -ne $late) { [string]$late } else { '' }), $rw, $rs, [string]$PID)
    [IO.File]::AppendAllText($omF, (($orow -join "`t") + "`n"), $U8)
    $omosa = [ordered]@{ stage = $Stage; gap_s = $gap; late_s = $late; last_run_wall_s = $lastWall; last_run_sw_s = $lastSw }
  } catch { $why.omosa = 'omosa failed: ' + $_.Exception.Message }
  # ---- w1042c: iki-log.tsv carries six more columns (the header of an older file is widened once) ----
  $LOGHEAD = "t`tfree_mb`tloop`tpaper`tclaude_n`tmatsu`tms`tstage`tfree_start`tfree_min`trun_min`toutcome`trest_n"
  $logT0 = Join-Path $iki 'iki-log.tsv'
  try {
    if (-not (Test-Path -LiteralPath $logT0)) { [IO.File]::WriteAllText($logT0, $LOGHEAD + "`n", $U8) }
    else {
      $all = [IO.File]::ReadAllText($logT0, $U8)
      $nl = $all.IndexOf("`n"); $h0 = $(if ($nl -ge 0) { $all.Substring(0, $nl).TrimEnd("`r") } else { $all.TrimEnd("`r", "`n") })
      if ($h0 -ne $LOGHEAD -and $h0 -like "t`tfree_mb*") { [IO.File]::WriteAllText($logT0, $LOGHEAD + "`n" + $(if ($nl -ge 0) { $all.Substring($nl + 1) } else { '' }), $U8) }
    }
  } catch { $why.log_head = 'iki-log header: ' + $_.Exception.Message }
  if ($Stage -eq 'end') {
    # end: one row in iki-omosa.tsv (above) and one "end" row in iki-log.tsv, nothing else
    $rm = $(if ($RunWallS -ge 0) { [string][Math]::Round($RunWallS / 60, 1) } else { '' })
    $er = @((Now-Jst), $(if ($null -ne $freeMb) { [string]$freeMb } else { '' }), '', '', '', '', '', 'end',
            $(if ($FreeStart -ge 0) { [string]$FreeStart } else { '' }), $(if ($FreeMin -ge 0) { [string]$FreeMin } else { '' }), $rm, $Outcome,
            $(if ($RestN -ge 0) { [string]$RestN } else { '' }))
    try { [IO.File]::AppendAllText($logT0, (($er -join "`t") + "`n"), $U8) } catch {}
    exit 0
  }

  $lap = 'mem=' + $sw.ElapsedMilliseconds
  # ---- claude.exe count ----
  # one process snapshot for the whole run (live-pid checks use $ids, no Get-Process -Id per pid)
  $all = @([Diagnostics.Process]::GetProcesses())
  $ids = New-Object 'System.Collections.Generic.HashSet[int]'
  foreach ($q in $all) { [void]$ids.Add($q.Id) }
  $cl = @($all | Where-Object { $_.ProcessName -eq 'claude' })
  $claudeN = $cl.Count

  # ---- black window (claude-loop) ----
  # way 1: a cmd.exe whose window title has 'claude-loop' (cmd shows "<title> - ...\claude-loop.cmd").
  # way 2 (window hidden / title changed): a claude.exe whose parent is cmd.exe and whose
  #   sessions/<pid>.json says kind=interactive (claude -p runs are kind sdk-cli, not the loop).
  $loop = $false; $loopHow = $null; $loopPid = $null
  foreach ($c in @($all | Where-Object { $_.ProcessName -eq 'cmd' })) {
    if ($c.MainWindowTitle -match 'claude-loop') { $loop = $true; $loopHow = 'title'; $loopPid = $c.Id; break }
  }
  if ($NoTitle) { $loop = $false; $loopHow = $null; $loopPid = $null }   # proof run only: try way 2
  if (-not $loop -and $claudeN -gt 0) {
    try {
      # compiling C# costs seconds on a busy machine: compile once into iki/IkiPar.dll, load it after
      $dll = Join-Path $iki 'IkiPar.dll'
      if (-not ('IkiPar' -as [type]) -and (Test-Path -LiteralPath $dll)) { try { Add-Type -Path $dll -ErrorAction Stop } catch {} }
      if (-not ('IkiPar' -as [type])) {
        Add-Type -OutputAssembly $dll -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class IkiPar {
  [StructLayout(LayoutKind.Sequential)] struct PBI { public IntPtr a; public IntPtr b; public IntPtr c; public IntPtr d; public IntPtr id; public IntPtr parent; }
  [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr h, int c, ref PBI p, int l, out int r);
  public static int Parent(IntPtr h) { PBI p = new PBI(); int r; if (NtQueryInformationProcess(h, 0, ref p, Marshal.SizeOf(p), out r) != 0) return -1; return p.parent.ToInt32(); }
}
'@ -ErrorAction Stop
        Add-Type -Path $dll -ErrorAction Stop
      }
      foreach ($p in $cl) {
        $pp = -1; try { $pp = [IkiPar]::Parent($p.Handle) } catch { $pp = -1 }
        if ($pp -le 0) { continue }
        $par = $all | Where-Object { $_.Id -eq $pp } | Select-Object -First 1
        if (-not $par -or $par.ProcessName -ne 'cmd') { continue }
        $sf = Join-Path $sd ([string]$p.Id + '.json')
        $kind = ''
        if (Test-Path -LiteralPath $sf) { try { $kind = [string]((ConvertFrom-Json ([IO.File]::ReadAllText($sf, $U8))).kind) } catch {} }
        if ($kind -eq 'interactive') { $loop = $true; $loopHow = 'parent-cmd+interactive'; $loopPid = $pp; break }
      }
    } catch { $why.loop = 'parent check failed: ' + $_.Exception.Message }
  }

  $lap += ' loop=' + $sw.ElapsedMilliseconds
  # ---- the paper being worked now (caller's lock + log) ----
  $lockF = Join-Path $Root 'nidaime-shigoto.lock'
  $logF = Join-Path $Root 'nidaime-shigoto.log'
  $logLines = @()
  if (Test-Path -LiteralPath $logF) { try { $logLines = Tail-Lines $logF 262144 } catch { $why.log = 'log read failed: ' + $_.Exception.Message } }
  else { $why.log = 'no nidaime-shigoto.log' }
  $lap += ' tail=' + $sw.ElapsedMilliseconds
  $paper = $null; $lockPid = $null
  if (Test-Path -LiteralPath $lockF) {
    try { $lockPid = ([IO.File]::ReadAllText($lockF)).Trim() } catch {}
    $alive = ($lockPid -match '^[0-9]+$' -and $ids.Contains([int]$lockPid))
    if ($alive -and $Stage -eq 'naka') { $why.paper = 'lock is the pool (mid-round sheet, ' + $(if ($Hataraki -ge 0) { [string]$Hataraki } else { '?' }) + ' worker(s) running)' }   # w1855
    elseif ($alive -and [string]$lockPid -ne [string]$PID) {
      for ($i = $logLines.Count - 1; $i -ge 0; $i--) {
        if ($logLines[$i] -match '^\S+ \S+ (re)?take (\S+\.md)') { $paper = $Matches[2]; break }
      }
      if (-not $paper) {
        # no take line in the tail: the newest job folder
        $jd = Join-Path $Root 'nidaime-jobs'
        if (Test-Path -LiteralPath $jd) {
          $j = Get-ChildItem -LiteralPath $jd -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
          if ($j) { $paper = $j.Name + '.md' }
        }
      }
      if (-not $paper) { $why.paper = 'lock held (pid ' + $lockPid + ') but no take line / job folder' }
    } elseif ($alive) { $why.paper = 'lock is this run (called at the head, nothing taken yet)' }
    else { $why.paper = 'lock left over (pid ' + $lockPid + ' gone)' }
  } else { $why.paper = 'no lock: not working' }

  $lap += ' lock=' + $sw.ElapsedMilliseconds
  # ---- last skip reason (last skip-like line of the caller's log) ----
  $skip = $null
  for ($i = $logLines.Count - 1; $i -ge 0; $i--) {
    if ($logLines[$i] -match '(?i)\bskip\b|list-failed|soto-ochi|\brefuse\b|CUT after') { $skip = Mask $logLines[$i]; break }
  }
  if (-not $skip -and -not $why.log) { $why.last_skip = 'no skip line in the log tail' }
  $tail = @($logLines | Select-Object -Last 5 | ForEach-Object { Mask $_ })

  $lap += ' log=' + $sw.ElapsedMilliseconds
  # ---- Remote Control (sessions/<pid>.json, live pid, has bridgeSessionId; never the .key) ----
  $rc = $null; $rcAt = 0
  if (Test-Path -LiteralPath $sd) {
    $best = $null; $bestT = -1
    foreach ($f in @(Get-ChildItem -LiteralPath $sd -Filter '*.json' -File -ErrorAction SilentlyContinue)) {
      try {
        $o = ConvertFrom-Json ([IO.File]::ReadAllText($f.FullName, $U8))
        if (-not $o.bridgeSessionId) { continue }
        if (-not $ids.Contains([int]$o.pid)) { continue }
        $t = 0; try { $t = [double]$o.updatedAt } catch {}
        if ($t -gt $bestT) { $best = $o; $bestT = $t }
      } catch {}
    }
    if ($best) { $rc = [ordered]@{ name = [string]$best.name; pid = [int]$best.pid; bridge = [string]$best.bridgeSessionId }; $rcAt = $bestT }
    else { $why.rc = 'no live session record with bridgeSessionId in sessions/' }
  } else { $why.rc = 'no sessions/ folder' }

  # ---- w1794: resting by the sign (the state nidaime-shigoto.ps1 last read, <Root>\nidaime-yasumi.json) ----
  #   no file / not understood -> false (awake). This script never reads or writes the sign itself.
  $yasV = $false
  try {
    $yf = Join-Path $Root 'nidaime-yasumi.json'
    if (Test-Path -LiteralPath $yf) { $yo = ConvertFrom-Json ([IO.File]::ReadAllText($yf, $U8)); if ($yo.on -is [bool]) { $yasV = [bool]$yo.on } }
  } catch { $why.yasumi = 'nidaime-yasumi.json read failed: ' + $_.Exception.GetType().Name }

  # ---- w1794: mita {ichi, san} = epoch s the first / third machine were last seen ----
  #   Read from koushu-state branch main state.json with gh (ichi = .at, san = .panelView.sandaime.iki.at),
  #   cut after $MitaSec s (killed) so the sheet is not held up. A value not read this time stays as it was
  #   (kept in iki/iki-mita.json); never read at all -> no "mita" field. Only looked at: nothing is sent,
  #   nothing is restarted, however old the values are. Not read at the plain head call (its sheet is written
  #   again a moment later by the list stage); the kept values are used there.
  $mitaV = $null
  if (-not $MitaGh -and $env:NIDAIME_FAKE_MITA_GH) { $MitaGh = $env:NIDAIME_FAKE_MITA_GH }   # proof run only (through nidaime-shigoto.ps1)
  $mitaF = Join-Path $iki 'iki-mita.json'
  $mi = $null; $ms2 = $null
  try { if (Test-Path -LiteralPath $mitaF) { $mo = ConvertFrom-Json ([IO.File]::ReadAllText($mitaF, $U8)); if ($null -ne $mo.ichi) { $mi = [long]$mo.ichi }; if ($null -ne $mo.san) { $ms2 = [long]$mo.san } } } catch {}
  if ($Stage -ne 'head' -or $ListState) {
    try {
      $mOut = Join-Path $iki 'iki-mita.out'; $mErr = Join-Path $iki 'iki-mita.err'
      $mArgs = 'api -H "Accept: application/vnd.github.raw" "repos/kfsr148-art/koushu-state/contents/state.json?ref=main" --jq "[.at, .panelView.sandaime.iki.at] | @tsv"'
      if ($MitaGh) { $mExe = 'powershell.exe'; $mArgs = '-NoProfile -ExecutionPolicy Bypass -File "' + $MitaGh + '" ' + $mArgs }
      else { $gc = Get-Command gh -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1; $mExe = $(if ($gc) { $gc.Source } else { '' }) }
      if (-not $mExe) { $why.mita = 'gh not found: kept values' }
      else {
        $mp = Start-Process -FilePath $mExe -ArgumentList $mArgs -NoNewWindow -PassThru -RedirectStandardOutput $mOut -RedirectStandardError $mErr
        $null = $mp.Handle
        if (-not $mp.WaitForExit($MitaSec * 1000)) {
          try { $mp.Kill() } catch {}
          $why.mita = 'state.json read cut after ' + $MitaSec + ' s: kept values'
        } else {
          $mp.WaitForExit()
          $mt = ''; try { $mt = ([IO.File]::ReadAllText($mOut, $U8)).Trim([char]13, [char]10) } catch {}
          if ($mp.ExitCode -ne 0) { $why.mita = 'state.json read failed (exit ' + $mp.ExitCode + '): kept values' }
          elseif ($mt -match '^([0-9]+(?:\.[0-9]+)?)?\t([0-9]+(?:\.[0-9]+)?)?$') {
            $got = $false
            if ($Matches[1]) { $mi = [long][Math]::Floor([double]::Parse($Matches[1], [Globalization.CultureInfo]::InvariantCulture)); $got = $true } else { $why.mita_ichi = 'state.json has no at: kept value' }
            if ($Matches[2]) { $ms2 = [long][Math]::Floor([double]::Parse($Matches[2], [Globalization.CultureInfo]::InvariantCulture)); $got = $true } else { $why.mita_san = 'state.json has no panelView.sandaime.iki.at: kept value' }
            if ($got) { try { [IO.File]::WriteAllText($mitaF, ([ordered]@{ ichi = $mi; san = $ms2 } | ConvertTo-Json -Compress) + "`n", $U8) } catch {} }
          } else { $why.mita = 'state.json answer not understood: kept values' }
        }
        try { $mp.Dispose() } catch {}
      }
    } catch { $why.mita = 'state.json read failed: ' + $_.Exception.GetType().Name + ': kept values' }   # type only (a message can hold a path)
  }
  if ($null -ne $mi -or $null -ne $ms2) { $mitaV = [ordered]@{ ichi = $mi; san = $ms2 } }

  # ---- waiting papers ----
  $matsuV = $null
  if ($Matsu -ge 0) { $matsuV = $Matsu } else { $why.matsu = 'not given (-Matsu): this script does not call gh' }

  # ---- w1113 tashi 12: win_busy / win_at (read by the third machine's roles\aizu.ps1, ni-okoshi) ----
  #   The window's conversation = the live sessions/<pid>.json with kind=interactive (newest updatedAt).
  #   win_busy = its "status" is "busy". win_at = epoch s of the last write of its conversation record
  #   (projects/<any>/<sessionId>.jsonl); not found -> statusUpdatedAt / updatedAt of the session record is
  #   NOT used (it moves without the conversation moving): win_at stays null, null_why.win_at says why.
  #   Only the pid, kind, status and sessionId are read; the sessionId is never written anywhere.
  $winBusy = $null; $winAt = $null
  try {
    $ws0 = $null; $wsT = -1
    if (Test-Path -LiteralPath $sd) {
      foreach ($f in @(Get-ChildItem -LiteralPath $sd -Filter '*.json' -File -ErrorAction SilentlyContinue)) {
        try {
          $o = ConvertFrom-Json ([IO.File]::ReadAllText($f.FullName, $U8))
          if ([string]$o.kind -ne 'interactive') { continue }
          if (-not $ids.Contains([int]$o.pid)) { continue }
          $t = 0; try { $t = [double]$o.updatedAt } catch {}
          if ($t -gt $wsT) { $ws0 = $o; $wsT = $t }
        } catch {}
      }
    }
    if (-not $ws0) { $why.win_busy = 'no live interactive session record in sessions/'; $why.win_at = 'no live interactive session record' }
    else {
      $stS = [string]$ws0.status
      if ($stS) { $winBusy = ($stS -eq 'busy') } else { $why.win_busy = 'session record has no status' }
      $sid = [string]$ws0.sessionId
      if ($sid -notmatch '^[A-Za-z0-9-]{8,64}$') { $why.win_at = 'session record has no sessionId of the usual shape' }
      else {
        $pj = Join-Path $Root 'projects'; $hit = $null
        if (Test-Path -LiteralPath $pj) {
          foreach ($d in @(Get-ChildItem -LiteralPath $pj -Directory -ErrorAction SilentlyContinue)) {
            $cand = Join-Path $d.FullName ($sid + '.jsonl')
            if (Test-Path -LiteralPath $cand) { $hit = $cand; break }
          }
        }
        if ($hit) { $winAt = [long][Math]::Floor(([IO.File]::GetLastWriteTimeUtc($hit) - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds) }
        else { $why.win_at = 'conversation record (projects/*/<session>.jsonl) not found' }
      }
    }
  } catch { $why.win_busy = 'window look failed: ' + $_.Exception.GetType().Name }   # type only: a message can hold a path (user name, conversation id)

  # ---- w1113 tashi 12: floor {floor, run, m} (same shape as the first machine's foot.floor) ----
  #   Written only with -Matsu (the pool's list stage) and only when the runner on disk is the w1111 pool
  #   (its text has nidaime-heiretsu.txt). Else no field (= the third machine does not know, does nothing).
  #   Why not "running now": iki is written by the pool BEFORE it starts its workers, so the number running
  #   now is always 0 there and would always read "under the line". So the LAST pool run is used:
  #   floor = min(n_before (how many at once it was allowed), papers waiting at that run's head), run =
  #   max_at_once (the most it really ran), from the last row of nidaime-heiretsu.tsv, only if that row is
  #   under 30 min old; m = waiting papers now (-Matsu).
  $floorV = $null
  try {
    if ($Matsu -lt 0) { $why.floor = 'not given (-Matsu): only the list stage counts' }
    else {
      $shF = Join-Path $Root 'nidaime-shigoto.ps1'; $isPool = $false
      if (Test-Path -LiteralPath $shF) { try { $isPool = ([IO.File]::ReadAllText($shF)).Contains('nidaime-heiretsu.txt') } catch {} }
      $hT = Join-Path $Root 'nidaime-heiretsu.tsv'
      if (-not $isPool) { $why.floor = 'runner is not the w1111 pool: no lower line' }
      elseif (-not (Test-Path -LiteralPath $hT)) { $why.floor = 'no nidaime-heiretsu.tsv yet (no pool run ended)' }
      else {
        $htl = Tail-Lines $hT 8192; $hl = @($htl | Where-Object { $_ -match '^[0-9]{4}-' })
        if ($hl.Count -eq 0) { $why.floor = 'nidaime-heiretsu.tsv has no row' }
        else {
          $hf = @($hl[$hl.Count - 1] -split "`t")
          $hAt = [datetime]::ParseExact($hf[0], 'yyyy-MM-ddTHH:mm:ss', [Globalization.CultureInfo]::InvariantCulture)
          $hAge = ((Get-Date) - $hAt).TotalSeconds
          if ($FakeAt -ge 0) { $hAge = $FakeAt - [Math]::Floor(($hAt.ToUniversalTime() - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds) }
          if ($hf.Count -lt 5 -or $hf[1] -notmatch '^[0-9]+$' -or $hf[4] -notmatch '^[0-9]+$') { $why.floor = 'last heiretsu row has no n_before / max_at_once' }
          elseif ($hAge -lt 0 -or $hAge -gt 1800) { $why.floor = 'last heiretsu row is ' + [int]$hAge + ' s old (over 1800 s)' }
          else {
            # w1113 (2nd check, heavy 1): the line is min(n_before, papers that were waiting at the head of that
            #   run) -- a run with 1 paper waiting can only run 1, so it is not "under the line". The papers
            #   waiting then = matsu of the last "list" row of iki/iki-log.tsv written before the heiretsu row
            #   (both times compared as their first 19 letters, local time). Not found = no field.
            $pm = $null; $hs = $hf[0].Substring(0, 19)
            $lgF = Join-Path $iki 'iki-log.tsv'
            if (Test-Path -LiteralPath $lgF) {
              $ltl = Tail-Lines $lgF 262144
              foreach ($ln in @($ltl)) {
                $c2 = @($ln -split "`t")
                if ($c2.Count -lt 8 -or $c2[0].Length -lt 19 -or $c2[7] -ne 'list' -or $c2[5] -notmatch '^[0-9]+$') { continue }
                if ([string]::CompareOrdinal($c2[0].Substring(0, 19), $hs) -lt 0) { $pm = [int]$c2[5] }
              }
            }
            if ($null -eq $pm) { $why.floor = 'no list row (matsu) in iki-log.tsv before the last heiretsu row' }
            else { $floorV = [ordered]@{ floor = [int][Math]::Min([int]$hf[1], $pm); run = [int]$hf[4]; m = [int]$Matsu } }
          }
        }
      }
    }
  } catch { $why.floor = 'floor count failed: ' + $_.Exception.GetType().Name }   # type only (see win_busy)

  # w1042c: rests in a row (caller's nidaime-rest.txt) and alive-sheet puts that did not go through
  $restV = $null; $pendV = $null
  try { $rf = Join-Path $Root 'nidaime-rest.txt'; if (Test-Path -LiteralPath $rf) { $restV = [int](([IO.File]::ReadAllText($rf)).Trim()) } else { $restV = 0 } } catch {}
  try { $pf = Join-Path $iki 'iki-pending.txt'; if (Test-Path -LiteralPath $pf) { $pendV = [int](([IO.File]::ReadAllText($pf)).Trim()) } else { $pendV = 0 } } catch {}
  # w1066: notices revive-claude.ps1 could not send (revive-say-held.tsv: epoch s, why, title).
  #   On this machine ntfy-say.ps1 sends nothing (role guard), so this sheet is where they show.
  #   n24 = rows in the last 24 h, n = all rows kept, last = the newest row (title masked, 80 chars).
  $held = $null
  try {
    $hf = Join-Path $Root 'revive-say-held.tsv'
    if (Test-Path -LiteralPath $hf) {
      $htl = Tail-Lines $hf 65536   # into a variable first: piped straight, the ,$lines comes as ONE item
      $hr = @($htl | Where-Object { $_ -match '^[0-9]+\t' } | ForEach-Object { ,($_ -split "`t", 3) })
      $nowE = [long][Math]::Floor(([DateTime]::UtcNow - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds)
      $n24 = @($hr | Where-Object { ($nowE - [long]$_[0]) -lt 86400 }).Count
      $lastH = $null
      if ($hr.Count -gt 0) {
        $lr = $hr[$hr.Count - 1]
        $lt = $(if ($lr.Count -gt 2) { Mask ([string]$lr[2]) } else { '' })
        if ($lt.Length -gt 80) { $lt = $lt.Substring(0, 80) }
        $lastH = [ordered]@{ at = [long]$lr[0]; why = $(if ($lr.Count -gt 1) { Mask ([string]$lr[1]) } else { '' }); title = $lt }
      }
      $held = [ordered]@{ n24 = $n24; n = $hr.Count; last = $lastH }
    } else { $held = [ordered]@{ n24 = 0; n = 0; last = $null } }
  } catch { $why.say_held = Mask ('say-held read failed: ' + ($_.Exception.Message -replace "[`r`n]", ' ')) }   # the message can hold the home path (Mask: USERPROFILE -> ~, USERNAME -> fuse)
  $lap += ' rc=' + $sw.ElapsedMilliseconds
  $ms = [int]$sw.ElapsedMilliseconds
  $sheet = [ordered]@{
    t = Now-Jst
    free_mb = $freeMb
    loop_window = $loop
    loop_how = $loopHow
    loop_pid = $loopPid
    paper = $paper
    last_skip = $skip
    log_tail = $tail
    rc = $(if ($rc) { $o1 = [ordered]@{ name = $rc.name; pid = $rc.pid }; if ([string]$rc.bridge -match '^session_[A-Za-z0-9]+$') { $o1.url = 'https://claude.ai/code' }; $o1 } else { $null })   # w1052: no bridge id on the public sheet; url (no id) tells the panel "connected"
    claude_n = $claudeN
    matsu = $matsuV
    omosa = $omosa
    list_state = $(if ($ListState) { $ListState } else { $null })
    rest_n = $restV
    push_pending = $pendV
    say_held = $held
    ms = $ms
    lap = $lap
    win_busy = $winBusy
    win_at = $winAt
    yasumi = $yasV
    null_why = $why
  }
  if ($null -ne $floorV) { $sheet.floor = $floorV }   # w1113: no field at all when not known
  if ($null -ne $mitaV) { $sheet.mita = $mitaV }      # w1794: no field at all when never read
  # w1984: papers that wait on a paper that came back TOCHUU / a loop / a number that is nowhere (kami-matsu.js
  #   writes <Root>/nidaime-kami-matsu.json); no field at all when there is none or it cannot be read
  try { $kmF = Join-Path $Root 'nidaime-kami-matsu.json'; if (Test-Path -LiteralPath $kmF) { $km = ConvertFrom-Json ([IO.File]::ReadAllText($kmF, $U8)); if ($km -and @($km.PSObject.Properties).Count -gt 0) { $sheet.kami_matsu = $km } } } catch {}
  $js = $sheet | ConvertTo-Json -Depth 4
  [IO.File]::WriteAllText((Join-Path $iki 'iki.json'), $js + "`n", $U8)
  $logT = Join-Path $iki 'iki-log.tsv'
  if (-not (Test-Path -LiteralPath $logT)) { [IO.File]::WriteAllText($logT, $LOGHEAD + "`n", $U8) }
  $row = @($sheet.t, $freeMb, $loop, $paper, $claudeN, $matsuV, $ms, $Stage, '', '', '', '', $restV) | ForEach-Object { if ($null -eq $_) { '' } else { ([string]$_) -replace "[`t`r`n]", ' ' } }
  [IO.File]::AppendAllText($logT, (($row -join "`t") + "`n"), $U8)

  # ---- w1042: <Root>/nidaime-iki.json in the shape the panel reads (panel-view.js nidaimeView) ----
  #   { at (epoch s), run, runName, freeMb, kuroimado, skip, rc:{ name, pid, url, at } }
  #   run: the panel does Number(j.run), so it is the paper's leading number (0007-shirabe.md -> 7) or null;
  #        the paper name itself goes to runName (the panel does not read it).
  #   rc.url: only https://claude.ai/code/session_<id>; any other shape -> null. No keys / tokens.
  $runN = $null
  if ($paper -and ($paper -match '^([0-9]+)')) { $runN = [int]$Matches[1] }
  $skipS = $null
  if ($skip) {
    $skipS = ($skip -replace '^[0-9]{4}-[0-9]{2}-[0-9]{2}[ T][0-9:]+ ', '') -replace "[`t`r`n]", ' '
    if ($skipS.Length -gt 80) { $skipS = $skipS.Substring(0, 80) }
  }
  $rc2 = $null
  if ($rc) {
    $url = $null
    if ([string]$rc.bridge -match '^session_[A-Za-z0-9]+$') { $url = 'https://claude.ai/code' }   # w1052: no session id
    $ra = [double]$rcAt; if ($ra -gt 1e12) { $ra = $ra / 1000 }
    $rc2 = [ordered]@{ name = $rc.name; pid = $rc.pid; url = $url; at = [long][Math]::Floor($ra) }
  }
  $panel = [ordered]@{
    at = [long][Math]::Floor(([DateTime]::UtcNow - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds)
    run = $runN
    runName = $paper
    freeMb = $freeMb
    kuroimado = [bool]$loop
    skip = $skipS
    rc = $rc2
  }
  [IO.File]::WriteAllText((Join-Path $Root 'nidaime-iki.json'), ($panel | ConvertTo-Json -Depth 4) + "`n", $U8)
  # w1912 (w1896 ni): the watch weights (blocks per watch and day, <Root>\omosa-kazoe.js) for the panel = iki/omosa.json.
  #   Head stage only, never waited on (a count takes about 14 s on this machine; this file aims at under 5 s):
  #   when iki/omosa.json is missing or over 10 min old and no count runs (pid in iki/omosa.pid, under 2 min old),
  #   node omosa-kazoe.js is started hidden with --out iki/omosa.json.tmp (it cuts itself at 25 s and writes once,
  #   at its end). A later head stage moves a finished .tmp (JSON, v 1, rows) over iki/omosa.json; a bad .tmp is
  #   left and the old omosa.json kept. The caller (Push-Iki) puts iki/omosa.json when it is newer than its last put.
  #   w1930: the naka stage (the pool's mid-round sheet, every 5 min while workers run) does the same: a long
  #   round has no head stage (12-30 21:32 -> 22:41), so the count stood still. Still never waited on, and a new
  #   count starts at most once every 10 min (iki/omosa.pid under 10 min old = no new start, even when the last
  #   count gave no good .tmp). omosa.json "old" is now over 9 min (see $omOld). A count started here is a child of the naka process: if the pool cuts that
  #   process (15 s), the count is cut too, no .tmp is written and the old omosa.json is kept.
  if ($Stage -eq 'head' -or $Stage -eq 'naka') {
    try {
      $kzF = Join-Path $Root 'omosa-kazoe.js'
      $om = Join-Path $iki 'omosa.json'; $omT = $om + '.tmp'; $omP = Join-Path $iki 'omosa.pid'
      $kzRun = $false
      if (Test-Path -LiteralPath $omP) {
        $kp = ''; try { $kp = ([IO.File]::ReadAllText($omP)).Trim() } catch { $kp = '' }
        if ($kp -match '^[0-9]+$' -and ((Get-Date) - (Get-Item -LiteralPath $omP).LastWriteTime).TotalMinutes -lt 2) {
          $kq = Get-Process -Id ([int]$kp) -ErrorAction SilentlyContinue
          if ($kq -and $kq.ProcessName -eq 'node') { $kzRun = $true }
        }
      }
      if (-not $kzRun -and (Test-Path -LiteralPath $omT)) {
        $okT = $false
        try { $jt = [IO.File]::ReadAllText($omT, $U8) | ConvertFrom-Json; if ($jt.v -eq 1 -and $null -ne $jt.rows) { $okT = $true } } catch { $okT = $false }
        if ($okT) { Move-Item -LiteralPath $omT -Destination $om -Force }
      }
      # w1930: 9 min (was 10): omosa.json carries the time its count ENDED (up to 25 s after the start), so with steps
      #   5 or 10 min apart "over 10" let only every other step start a count; the 10-min floor is the pid age below.
      $omOld = (-not (Test-Path -LiteralPath $om)) -or (((Get-Date) - (Get-Item -LiteralPath $om).LastWriteTime).TotalMinutes -gt 9)
      $kzNew = $false; try { $kzNew = (Test-Path -LiteralPath $omP) -and (((Get-Date) - (Get-Item -LiteralPath $omP).LastWriteTime).TotalMinutes -lt 10) } catch { $kzNew = $false }   # w1930
      if ($omOld -and -not $kzRun -and -not $kzNew -and (Test-Path -LiteralPath $kzF)) {
        $nd = Get-Command node.exe -ErrorAction SilentlyContinue
        if ($nd) {
          $kzP = Start-Process -FilePath $nd.Source -ArgumentList @(('"' + $kzF + '"'), '--home', ('"' + $Root + '"'), '--dai', [string]$ikiDaiNo, '--out', ('"' + $omT + '"')) -WindowStyle Hidden -PassThru
          [IO.File]::WriteAllText($omP, [string]$kzP.Id, $U8); $kzP.Dispose()
        }
      }
    } catch {
      try { $em = $_.Exception.Message -replace "[`r`n]", ' '; if (Get-Command Mask -CommandType Function -ErrorAction SilentlyContinue) { $em = Mask $em }; [IO.File]::AppendAllText($errF, ((Now-Jst) + ' omosa: ' + $em + "`n"), $U8) } catch {}
    }
  }
  # w1796: the third machine's watch (nidaime-mihari.ps1, 10 min itself), after both sheets are written, cut after 15 s (never holds them)
  if ($Stage -ne 'naka') { try { $mhF = Join-Path $Root 'nidaime-mihari.ps1'; if (Test-Path -LiteralPath $mhF) { $mhP = Start-Process -FilePath 'powershell.exe' -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + $mhF + '" -Root "' + $Root + '"') -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $iki 'mihari.out') -RedirectStandardError (Join-Path $iki 'mihari.err'); if (-not $mhP.WaitForExit(15000)) { try { $mhP.Kill() } catch {}; [IO.File]::AppendAllText($errF, ((Now-Jst) + ' nidaime-mihari cut after 15 s' + "`n"), $U8) }; $mhP.Dispose() } } catch {} }   # w1855: not at the mid-round sheet (it must end in 15 s)
} catch {
  try {
    if (-not (Test-Path -LiteralPath $iki)) { New-Item -ItemType Directory -Force -Path $iki | Out-Null }
    $em = $_.Exception.Message -replace "[`r`n]", ' '
    if (Get-Command Mask -CommandType Function -ErrorAction SilentlyContinue) { $em = Mask $em }   # the message can hold the home path
    [IO.File]::AppendAllText($errF, ((Now-Jst) + ' ' + $em + "`n"), $U8)
  } catch {}
}
exit 0
