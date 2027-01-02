# jibun-saiki.ps1 (w1257) -- restart THIS PC when its own Claude Code has been stopped 30 min. The SAME TEXT on
#   both machines: the first machine runs it as ~/.claude/jibun-saiki.ps1 (task ClaudeJibunSaiki), the second as
#   ~/.claude/nidaime-jibun-saiki.ps1 (task ClaudeNidaimeJibunSaiki). <Me> below = this file's name without .ps1.
#   * KEEP THIS FILE ASCII-ONLY, NO BOM. PowerShell 5.1. Run every minute by the task.
#   * w1257 (the owner 1-1 09:39: "everything you said, take it all out"; 09:49 "no exceptions"): only the
#     owner's words are kept. 12-31 22:00-22:41: "30 min stopped", "a stop is a stop". Asked 22:08: after the
#     work ends, restart once, and no restart until the next work comes.
#   * Stopped = the newest time written in a line ("timestamp") of any .jsonl under <Root>\projects is 30 min
#     or more ago. A paper taken (newest LastWriteTime of nidaime-run\*.txt) is a move too.
#   * Once: a restart puts the mark <Me>-done.txt (the epoch). While it is there, no restart.
#     It is removed when the next work comes: a paper taken after the mark, a new name waiting in
#     nidaime-list-shigoto.txt (*.md not in nidaime-list-kekka.txt) first seen after the mark (first-seen times in
#     <Me>-kita.txt "name<TAB>epoch"), or a line in inbox.txt ("[ ] yyyy-MM-dd HH:mm:ss ...") written after the
#     mark. The time that work came is a move (kept in <Me>-ugoki.txt), so the 30 min are counted from it.
#   * A mark that cannot be read = nothing is done.
#   * Stopped -> shutdown.exe /g /t 60 (restart and sign in again by itself) and one row. Nothing else.
#   * One row per run in <Root>\<Me>.log only when the answer changes or a restart is made.
#   * w1307 (1-2 night: restarts at 2:03, 2:52, 3:38 with no work between): (1) a run that decided "stopped"
#     looks again with the clock of that moment just before the restart (a run can take 10 min or more; the work
#     may have come back meanwhile, or another run may have put the once mark); (2) the once mark holds the time
#     of that second look, not the start of the run (an inbox line written while the run was slow no longer
#     removes the mark after the restart); (3) shutdown.exe rc 1190 (a restart is already coming) keeps the
#     once mark (it was emptied, and the PC restarted again after it came up).
#   * -Karauchi: dry run, never restarts. Fakes for the dry runs (never set in the task): -NowEpoch, -Root, -SdExe,
#     -AtoEpoch (the clock of the second look; unset = the real clock, or -NowEpoch when that is set),
#     -AtoCmd (a file run just before the second look, to move the copy world on).
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$Karauchi,
  [double]$NowEpoch = -1,
  [int]$StillMin = 30,
  [string]$SdExe = 'shutdown.exe',
  [double]$AtoEpoch = -1,
  [string]$AtoCmd = ''
)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$NOW = [long][Math]::Floor(([DateTime]::UtcNow - $E0).TotalSeconds)
if ($NowEpoch -ge 0) { $NOW = [long]$NowEpoch }
$Me = 'jibun-saiki'; if ($PSCommandPath) { $Me = [IO.Path]::GetFileNameWithoutExtension($PSCommandPath) }
$logF = Join-Path $Root ($Me + '.log')
$lastF = Join-Path $Root ($Me + '-last.txt')
$doneF = Join-Path $Root ($Me + '-done.txt')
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
# w1307: the look (everything up to "stopped, no once mark") is one function, run twice; it ends the run itself
#   (exit 0) on every other answer and returns the stopped minutes
function Miru {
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
  $kitaF = Join-Path $Root ($Me + '-kita.txt')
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
  # work came = the newest line time in inbox.txt ("[ ] yyyy-MM-dd HH:mm:ss", Japan time; the last 64 KB read)
  $ibF = Join-Path $Root 'inbox.txt'
  if (Test-Path -LiteralPath $ibF) {
    try {
      $fs = New-Object IO.FileStream($ibF, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
      try {
        $len = [long]$fs.Length; $take = [long]65536; if ($take -gt $len) { $take = $len }
        $buf = New-Object byte[] ([int]$take); $null = $fs.Seek($len - $take, [IO.SeekOrigin]::Begin)
        $got = 0; while ($got -lt $take) { $rn = $fs.Read($buf, $got, [int]($take - $got)); if ($rn -le 0) { break }; $got += $rn }
      } finally { $fs.Dispose() }
      $ci2 = [Globalization.CultureInfo]::InvariantCulture
      foreach ($mm in [regex]::Matches([Text.Encoding]::UTF8.GetString($buf, 0, $got), '(?m)^\[.\] ([0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})')) {
        $td = [DateTime]::MinValue
        if ([DateTime]::TryParseExact($mm.Groups[1].Value, 'yyyy-MM-dd HH:mm:ss', $ci2, [Globalization.DateTimeStyles]::None, [ref]$td)) {
          $e = [long][Math]::Floor(($td - $E0).TotalSeconds) - 32400
          if ($e -gt $kitaAt -and $e -le $NOW) { $kitaAt = $e; $kitaN = 'inbox.txt' }
        }
      }
    } catch {}
  }
  # the once mark; the moved time (ugoki) is read before it is looked at, written before it is removed
  $doneAt = [long]0
  $ugF = Join-Path $Root ($Me + '-ugoki.txt')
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
  return $still
}
# the rows Miru writes go out as before; its last output is the stopped minutes
function Miru-Out { $r = @(Miru); if ($r.Count -gt 1) { $r[0..($r.Count - 2)] | Write-Output }; $script:still = [int]$r[-1] }
  $still = 0
  Miru-Out
  $sdA = @('/g', '/t', '60')
  if ($Karauchi) { Write-Row 'karauchi-saiki' ('still ' + $still + ' min, would run shutdown.exe ' + ($sdA -join ' ')); exit 0 }
  # w1307 (1): the second look, with the clock of now
  if ($AtoCmd) { & $AtoCmd }
  $n2 = [long][Math]::Floor(([DateTime]::UtcNow - $E0).TotalSeconds)
  if ($NowEpoch -ge 0) { $n2 = $NOW }
  if ($AtoEpoch -ge 0) { $n2 = [long]$AtoEpoch }
  $script:NOW = $n2
  Miru-Out
  $why = 'still ' + $still + ' min'
  try { [IO.File]::WriteAllText($doneF, [string]$NOW, $U8) } catch { Write-Row 'yomenai' 'cannot write done mark'; exit 0 }
  Write-Row 'saiki' $why
  & $SdExe @sdA /c ($Me + ': Claude Code stopped 30 min') | Out-Null
  # w2053 (owner 1-1 09:41 "let the restarted one let go of its work once"): the restart was taken (rc 0) ->
  #   every frame on the queue (narabi.json) taken by THIS machine (w1257: the name kakari.js gives it:
  #   KAKARI_ME, else machine-role.txt second -> nidaime, other -> ichidai) and not sumi is let go once: taken off, its
  #   running-paper list emptied, one "tebanasu" line in kiroku; ONE write with the sha (kakari.js store, the
  #   same as kaesu). Either machine takes it again by the usual rules. Only this restart path does it; nothing
  #   else is read or changed (nidaime-run marks, the once mark, the lists). 30 s at most; a failure is only a
  #   row and never holds or stops the restart. The rc of shutdown.exe is kept for the lines below.
  $sdRc = $LASTEXITCODE
  if ($sdRc -eq 0) {
    $tbK = 'tebanasu-dekinai'; $tbW = 'kakari.js not found'
    $kjT = Join-Path $Root 'kakari.js'
    if (Test-Path -LiteralPath $kjT) {
      $jsT = @(
        "const K=require(process.argv[1]);",
        "let ME=process.env.KAKARI_ME||'';if(!ME){try{ME=require('fs').readFileSync(require('path').join(require('path').dirname(process.argv[1]),'machine-role.txt'),'utf8').trim().split(/\s+/)[0].toLowerCase()==='second'?'nidaime':'ichidai';}catch(e){ME='ichidai';}}",
        "const st=process.env.KAKARI_STORE?K.dirStore(process.env.KAKARI_STORE):K.ghStore();",
        "const now=Number(process.env.KAKARI_NOW)||Math.floor(Date.now()/1000);const end=Date.now()+30000;let o='TEBANASU dame';",
        "for(let i=0;i<12&&Date.now()<end;i++){const g=st.get('narabi/narabi.json');if(!g){o='TEBANASU yomenai';break;}",
        "const d=JSON.parse(g.text);if(!Array.isArray(d.items)){o='TEBANASU yomenai';break;}",
        "const hs=d.items.filter(x=>x.taken&&x.taken.by===ME&&!x.sumi);if(!hs.length){o='TEBANASHITA';break;}",
        "d.kiroku=d.kiroku||[];for(const x of hs){x.taken=null;if(x.hashiru)x.hashiru=[];d.kiroku.push({at:now,ji:'tebanasu',waku:x.waku,by:ME});}",
        "if(d.kiroku.length>200)d.kiroku.splice(0,d.kiroku.length-200);",
        "const w=st.put('narabi/narabi.json',JSON.stringify(d,null,1)+String.fromCharCode(10),g.sha);",
        "if(w==='ok'){o='TEBANASHITA '+hs.map(x=>x.waku).join(' ');break;}if(w==='dame')break;",
        "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50+Math.floor(Math.random()*300));}",
        "process.stdout.write(o);"
      ) -join ''
      $tbW = 'no answer'
      try {
        $tbA = (& node -e $jsT $kjT 2>$null | Out-String).Trim()
        if ($tbA -match '^TEBANASHITA ?(.*)$') { $tbK = 'tebanashita'; $tbW = $(if ($Matches[1]) { 'let go of ' + $Matches[1] } else { 'none held' }) }
        elseif ($tbA) { $tbW = $tbA }
      } catch { $tbW = 'error ' + $_.Exception.Message }
    }
    Write-Row $tbK $tbW
  }
  $global:LASTEXITCODE = $sdRc
  if ($LASTEXITCODE -eq 1190) {
    # w1307 (3): a restart is already coming; the once mark stays
    Write-Row 'saiki-dekinai' ('shutdown.exe rc 1190, a restart is already coming, once mark kept')
  } elseif ($LASTEXITCODE -ne 0) {
    try { [IO.File]::WriteAllText($doneF, '', $U8) } catch {}
    Write-Row 'saiki-dekinai' ('shutdown.exe rc ' + $LASTEXITCODE)
  }
} catch { Write-Row 'yomenai' ('error ' + $_.Exception.Message) }
exit 0
