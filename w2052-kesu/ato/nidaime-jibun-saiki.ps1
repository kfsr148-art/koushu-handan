# nidaime-jibun-saiki.ps1 (w2052) -- second machine: restart THIS PC when its own Claude Code has been stopped 30 min.
#   * KEEP THIS FILE ASCII-ONLY, NO BOM. PowerShell 5.1. Run every minute by the task ClaudeNidaimeJibunSaiki.
#   * w2052 (the owner 1-1 09:39: "everything you said, take it all out"): only the owner's words are kept.
#     The owner 12-31 22:00-22:41: "30 min stopped", "a stop is a stop". Asked 22:08: after the work ends,
#     restart once, and no restart until the next paper comes.
#   * Stopped = the newest time written in a line ("timestamp") of any .jsonl under <Root>\projects is 30 min
#     or more ago. A paper taken (newest LastWriteTime of nidaime-run\*.txt) is a move too.
#   * Once: a restart puts the mark nidaime-jibun-saiki-done.txt (the epoch). While it is there, no restart.
#     It is removed when the next paper comes: a paper taken after the mark, or a new name waiting in
#     nidaime-list-shigoto.txt (*.md not in nidaime-list-kekka.txt) first seen after the mark (first-seen times in
#     nidaime-jibun-saiki-kita.txt "name<TAB>epoch"). The time that paper came is a move (kept in
#     nidaime-jibun-saiki-ugoki.txt), so the 30 min are counted from it.
#   * A mark that cannot be read = nothing is done.
#   * Stopped -> shutdown.exe /g /t 60 (restart and sign in again by itself) and one row. Nothing else.
#   * One row per run in <Root>\nidaime-jibun-saiki.log only when the answer changes or a restart is made.
#   * -Karauchi: dry run, never restarts. Fakes for the dry runs (never set in the task): -NowEpoch, -Root, -SdExe.
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$Karauchi,
  [double]$NowEpoch = -1,
  [int]$StillMin = 30,
  [string]$SdExe = 'shutdown.exe'
)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$NOW = [long][Math]::Floor(([DateTime]::UtcNow - $E0).TotalSeconds)
if ($NowEpoch -ge 0) { $NOW = [long]$NowEpoch }
$logF = Join-Path $Root 'nidaime-jibun-saiki.log'
$lastF = Join-Path $Root 'nidaime-jibun-saiki-last.txt'
$doneF = Join-Path $Root 'nidaime-jibun-saiki-done.txt'
function Stamp { return $E0.AddSeconds($NOW).AddHours(9).ToString('yyyy-MM-dd HH:mm:ss') }
function Ep([DateTime]$d) { return [long][Math]::Floor(($d.ToUniversalTime() - $E0).TotalSeconds) }
function Hm([long]$e) { return $E0.AddSeconds($e).AddHours(9).ToString('HH:mm:ss') }
function Write-Row([string]$kind, [string]$why) {
  $row = (Stamp) + "`t" + $kind + "`t" + $why
  $prev = ''; try { $prev = [IO.File]::ReadAllText($lastF) } catch {}
  if ($kind -eq 'saiki' -or $kind -eq 'karauchi-saiki' -or $kind -eq 'kieta' -or $prev -ne $kind) {
    for ($i = 0; $i -lt 5; $i++) { try { [IO.File]::AppendAllText($logF, $row + "`r`n", $U8); break } catch { Start-Sleep -Milliseconds 30 } }
  }
  try { [IO.File]::WriteAllText($lastF, $kind, $U8) } catch {}
  Write-Output $row
}
# a small file read up to 5 times (another run may be replacing it); $null = cannot read, '' = not there
function Read-Small([string]$p) {
  for ($i = 0; $i -lt 5; $i++) {
    try { return [IO.File]::ReadAllText($p) }
    catch { if (-not (Test-Path -LiteralPath $p)) { return '' } else { Start-Sleep -Milliseconds 50 } }
  }
  return $null
}
# written through a temp file and a replace (another run never reads half a file); 5 tries
function Write-Small([string]$p, [string]$t) {
  $tk = $p + '.' + $PID + '.tmp'; $ok = $false
  try {
    [IO.File]::WriteAllText($tk, $t, $U8)
    for ($i = 0; $i -lt 5 -and -not $ok; $i++) {
      try { if (Test-Path -LiteralPath $p) { [IO.File]::Replace($tk, $p, [NullString]::Value) } else { [IO.File]::Move($tk, $p) }; $ok = $true }
      catch { Start-Sleep -Milliseconds 30 }
    }
  } catch {}
  if (Test-Path -LiteralPath $tk) { try { Remove-Item -LiteralPath $tk -Force } catch {} }
  return $ok
}
try {
  # last move: the newest line time of any .jsonl under projects (every level; files newest first, a file whose
  #   file time is earlier than the newest line time found so far is not read; each file read from its end)
  $last = [long]0
  $pj = Join-Path $Root 'projects'
  $jf = @(Get-ChildItem -LiteralPath $pj -Filter '*.jsonl' -File -Recurse -ErrorAction Stop | Sort-Object LastWriteTimeUtc -Descending)
  if (-not $jf.Count) { Write-Row 'yomenai' 'no jsonl under projects'; exit 0 }
  $tsRe = New-Object System.Text.RegularExpressions.Regex '"timestamp"\s*:\s*"([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+(Z|[+-][0-9]{2}:?[0-9]{2})?)"'
  $ci = [Globalization.CultureInfo]::InvariantCulture
  $dsU = [Globalization.DateTimeStyles]::AdjustToUniversal -bor [Globalization.DateTimeStyles]::AssumeUniversal
  foreach ($f in $jf) {
    if ((Ep $f.LastWriteTime) -lt $last) { break }
    $best = [long]0
    try {
      $fs = New-Object IO.FileStream($f.FullName, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
      try {
        $len = [long]$fs.Length; $take = [long]262144
        while ($len -gt 0) {
          if ($take -gt $len) { $take = $len }
          $buf = New-Object byte[] ([int]$take)
          $null = $fs.Seek($len - $take, [IO.SeekOrigin]::Begin)
          $got = 0
          while ($got -lt $take) { $rn = $fs.Read($buf, $got, [int]($take - $got)); if ($rn -le 0) { break }; $got += $rn }
          foreach ($mm in $tsRe.Matches([Text.Encoding]::UTF8.GetString($buf, 0, $got))) {
            $td = [DateTime]::MinValue
            if ([DateTime]::TryParse($mm.Groups[1].Value, $ci, $dsU, [ref]$td)) { $e = [long][Math]::Floor(($td - $E0).TotalSeconds); if ($e -gt $best) { $best = $e } }
          }
          if ($best -gt 0 -or $take -ge $len) { break }
          $take = $take * 4
        }
      } finally { $fs.Dispose() }
    } catch { Write-Row 'yomenai' ('jsonl unreadable: ' + $f.Name); exit 0 }
    if ($best -gt $last) { $last = $best }
  }
  if ($last -le 0) { Write-Row 'yomenai' 'no timed line in any jsonl under projects'; exit 0 }
  # a paper taken = newest LastWriteTime of nidaime-run\*.txt (written once when a paper is taken)
  $takeAt = [long]0
  foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $Root 'nidaime-run') -Filter '*.txt' -File -ErrorAction SilentlyContinue)) {
    $e = Ep $f.LastWriteTime; if ($e -gt $takeAt) { $takeAt = $e }
  }
  if ($takeAt -gt $last) { $last = $takeAt }
  # a paper came = a waiting name first seen (lists or kita file unreadable -> nothing about coming is done)
  $kitaAt = [long]0; $kitaN = ''
  $kitaF = Join-Path $Root 'nidaime-jibun-saiki-kita.txt'
  $wn0 = $null
  try {
    $ls0 = @(Get-Content -LiteralPath (Join-Path $Root 'nidaime-list-shigoto.txt') -Encoding UTF8 -ErrorAction Stop | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    $lk0 = @(Get-Content -LiteralPath (Join-Path $Root 'nidaime-list-kekka.txt') -Encoding UTF8 -ErrorAction Stop | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    $wn0 = @($ls0 | Where-Object { $_ -like '*.md' -and ($lk0 -notcontains $_) })
  } catch { $wn0 = $null }
  $seen = @{}; $seenOk = $true
  if ($null -ne $wn0) {
    $st0 = Read-Small $kitaF
    if ($null -eq $st0) { $seenOk = $false }
    else {
      foreach ($ln in ($st0 -split "`r?`n")) {
        if ($ln -match '^([^\t]+)\t([0-9]+)$') { $seen[$Matches[1]] = [long]$Matches[2] }
        elseif ($ln.Trim()) { $seenOk = $false }
      }
    }
  }
  if ($null -ne $wn0 -and $seenOk) {
    $kept = New-Object System.Collections.Generic.List[string]
    $oldAt = [long]0; $oldN = ''; $newN = ''
    foreach ($n in $wn0) {
      if ($seen.ContainsKey($n)) { $at0 = [long]$seen[$n]; if ($at0 -gt $oldAt) { $oldAt = $at0; $oldN = $n } }
      else { $at0 = $NOW; $newN = $n }
      $kept.Add($n + "`t" + $at0)
    }
    $wOk = $true
    if ($newN -or $kept.Count -ne $seen.Count) { $wOk = Write-Small $kitaF (($kept -join "`r`n") + $(if ($kept.Count) { "`r`n" } else { '' })) }
    # a name first seen now counts only when it was kept (else it would come again every minute)
    $kitaAt = $oldAt; $kitaN = $oldN
    if ($wOk -and $newN) { $kitaAt = $NOW; $kitaN = $newN }
  }
  # the once mark; the moved time (ugoki) is read before it is looked at, written before it is removed
  $doneAt = [long]0
  $ugF = Join-Path $Root 'nidaime-jibun-saiki-ugoki.txt'
  $hasDone = Test-Path -LiteralPath $doneF
  $ut = Read-Small $ugF
  if ($null -eq $ut) { Write-Row 'yomenai' 'moved mark unreadable'; exit 0 }
  $ut = $ut.Trim()
  if ($ut -and $ut -notmatch '^[0-9]+$') { Write-Row 'yomenai' 'moved mark unreadable'; exit 0 }
  $ugAt = [long]0; if ($ut) { $ugAt = [long]$ut }
  if ($hasDone) {
    $dt = Read-Small $doneF
    if ($null -eq $dt) { Write-Row 'yomenai' 'done mark unreadable'; exit 0 }
    $dt = $dt.Trim()
    if ($dt -match '^[0-9]+$') { $doneAt = [long]$dt } elseif ($dt) { Write-Row 'yomenai' 'done mark unreadable'; exit 0 }
    if ($doneAt -gt 0 -and ($takeAt -gt $doneAt -or $kitaAt -gt $doneAt)) {
      if ($kitaAt -gt $doneAt -and $kitaAt -gt $ugAt) {
        if (-not (Write-Small $ugF ([string]$kitaAt))) { Write-Row 'yomenai' 'cannot write moved mark'; exit 0 }
        $ugAt = $kitaAt
      }
      $gone = $false
      for ($i = 0; $i -lt 5 -and -not $gone; $i++) {
        try { Remove-Item -LiteralPath $doneF -Force -ErrorAction Stop; $gone = $true }
        catch { if (-not (Test-Path -LiteralPath $doneF)) { $gone = $true } else { Start-Sleep -Milliseconds 50 } }
      }
      if (-not $gone) { Write-Row 'yomenai' 'cannot remove done mark'; exit 0 }
      $kwhy = 'a paper was taken at ' + (Hm $takeAt)
      if (-not ($takeAt -gt $doneAt)) { $kwhy = 'a paper came at ' + (Hm $kitaAt) + ' (' + $kitaN + ')' }
      Write-Row 'kieta' ($kwhy + ', once mark of ' + $E0.AddSeconds($doneAt).AddHours(9).ToString('MM-dd HH:mm:ss') + ' removed')
      $doneAt = [long]0
    }
  }
  if ($ugAt -gt $last) { $last = $ugAt }
  $still = [int][Math]::Floor(($NOW - $last) / 60)
  if ($still -lt $StillMin) { Write-Row 'ugoite-iru' ('moved ' + $still + ' min ago'); exit 0 }
  if ($doneAt -gt 0) { Write-Row 'sumi' ('restarted once at ' + $E0.AddSeconds($doneAt).AddHours(9).ToString('MM-dd HH:mm:ss') + ', no paper since, still ' + $still + ' min'); exit 0 }
  $why = 'still ' + $still + ' min'
  $sdA = @('/g', '/t', '60')
  if ($Karauchi) { Write-Row 'karauchi-saiki' ($why + ', would run shutdown.exe ' + ($sdA -join ' ')); exit 0 }
  try { [IO.File]::WriteAllText($doneF, [string]$NOW, $U8) } catch { Write-Row 'yomenai' 'cannot write done mark'; exit 0 }
  Write-Row 'saiki' $why
  & $SdExe @sdA /c "nidaime-jibun-saiki: Claude Code stopped 30 min" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    try { [IO.File]::WriteAllText($doneF, '', $U8) } catch {}
    Write-Row 'saiki-dekinai' ('shutdown.exe rc ' + $LASTEXITCODE)
  }
} catch { Write-Row 'yomenai' ('error ' + $_.Exception.Message) }
exit 0
