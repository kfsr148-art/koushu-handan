# nidaime-jibun-saiki.ps1 (w1142 tashi10-2 / tashi12-2) -- second machine: restart THIS PC when its own Claude Code
#   has been stopped 30 minutes. Same shape as the first machine's jibun-saiki.ps1, on the second machine's own marks.
#   * KEEP THIS FILE ASCII-ONLY, NO BOM. PowerShell 5.1. Run every minute by the task ClaudeNidaimeJibunSaiki.
#   * Reads only marks that already exist on the second machine (no new detection):
#       last move = newest line time ("timestamp" in a line) of any .jsonl under <Root>\projects (all levels,
#                   helpers too) (w2036: not the file time; a file rewritten with no new timed line is no move)
#       work left = a paper is waiting (<Root>\iki\iki.json "matsu" > 0, only while iki.json is 60 min old or less)
#                   (w1782: and at least one waiting paper the second machine can take now, see below)
#                   OR a paper is in hand: nidaime-run\<name>.md.txt ("pid|start ticks") whose
#                      process is alive with the same start time (w1774)
#     w1794: while iki.json says "yasumi": true (resting by the sign), waiting papers are not work left.
#     w1774: a live nidaime-shigoto.lock / nidaime-slot-*.lock alone is NOT work: the run that only
#       looks for papers every few minutes holds it too ("pool: no paper waiting"), and counting it
#       restarted the PC at 03:39 with nothing to do.
#   * w2025: Stopped = last move 30 min or more ago. Nothing else (the two conditions "work left" and
#     "30 min since Windows started" are taken out: the owner said 30 min stopped, no more conditions).
#     Work left is still read, but only for the "maybe stopped" phone message and the row text.
#     Last move also counts the time a paper was taken (newest LastWriteTime of nidaime-run\*.txt), so
#     after a new paper the 30 min are counted again from that paper.
#   * w2025 once per idle: the once mark (nidaime-jibun-saiki-done.txt = the epoch of the restart) is put
#     when a restart is made, and removed ONLY when a paper is taken after it (a nidaime-run\*.txt written
#     later than the mark). A window that starts and moves a .jsonl does not remove it. While it is there,
#     no restart (an hour, two hours, any time) until the next paper. Only this script writes the mark.
#   * w2031 a paper that COMES also removes it (taken or not): a paper "comes" when its name is first seen
#     waiting (nidaime-list-shigoto.txt *.md not in nidaime-list-kekka.txt) and the second machine can take
#     it (the same kakari.js rules as below; queue unreadable -> every waiting name counts). The first-seen
#     time of each waiting name is kept in nidaime-jibun-saiki-kita.txt ("name<TAB>epoch", only names still
#     waiting). Come after the mark -> the mark is removed ("kieta" row) and the 30 min are counted from the
#     time it came. The same paper still waiting does not remove it again.
#     Lists unreadable or the kita file unreadable -> nothing about coming is done (as before w2031).
#   * w2033 (the owner: no added conditions, 30 min stopped): the rest by the sign (iki.json "yasumi") is not
#     looked at for coming (a paper that comes while resting comes then, as on any day). A paper that comes
#     does NOT push the 30 min by itself: the 30 min are counted from the last move (.jsonl, a paper taken),
#     and only the first paper that comes after a restart is a move too. Its time is kept in
#     nidaime-jibun-saiki-ugoki.txt (the epoch; written before the once mark is removed, read after the mark
#     is looked at). Other papers that come (no once mark) do not push the 30 min. Unreadable -> nothing done.
#   * A mark that cannot be read = nothing is done.
#   * Stopped -> shutdown.exe /g /t 60 and one row (w1774: /g = restart and sign in again by itself). After the restart Claude is stood up by what exists now.
#     Nothing else is stopped or started here. Usage-limit waits are not looked at (left as they are now).
#   * One row per run in <Root>\nidaime-jibun-saiki.log only when the answer changes or a restart is made.
#   * -Karauchi: dry run, never restarts (writes "karauchi" in the row).
#   * Fakes for the dry runs (never set in the task): -NowEpoch, -Root, -SdExe (w2025: a fake shutdown.exe).
#   * w1796: the phone is told (sender nidaime-mihari-okuri.ps1; no topic file -> nothing): work left and still
#     $TomariMin min -> one "maybe stopped" per stop (mark nidaime-jibun-tomari.txt = the last move it was sent for;
#     moved or no work -> the mark is removed), and one at the restart (after shutdown.exe took it). Not while resting
#     by the sign (w1794). The judging and its order are not changed; a send never stops or holds the restart.
#     -Karauchi sends (to the fake only) when env NIDAIME_MIHARI_FAKE is set, else never.
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$Karauchi,
  [double]$NowEpoch = -1,
  [int]$StillMin = 30,
  [int]$TomariMin = 20,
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
# w1796: one phone message by the small sender (never throws; '' when not sent)
function Send-Tomari([string]$title) {
  try {
    . (Join-Path $PSScriptRoot 'nidaime-mihari-okuri.ps1')
    $tp = Get-MhTopic $Root $NOW 'jibun-saiki' 1
    if (-not $tp) { return '' }
    return [string](Send-Mh $Root $NOW 'jibun-saiki' $tp $title 4)
  } catch { return '' }
}
function Write-Row([string]$kind, [string]$why) {
  $row = (Stamp) + "`t" + $kind + "`t" + $why
  $prev = ''; try { $prev = [IO.File]::ReadAllText($lastF) } catch {}
  if ($kind -eq 'saiki' -or $kind -eq 'karauchi-saiki' -or $kind -eq 'kieta' -or $prev -ne $kind) {
    # w2025: tried up to 5 times (another run may hold the log for a moment)
    for ($i = 0; $i -lt 5; $i++) { try { [IO.File]::AppendAllText($logF, $row + "`r`n", $U8); break } catch { Start-Sleep -Milliseconds 30 } }
  }
  try { [IO.File]::WriteAllText($lastF, $kind, $U8) } catch {}
  Write-Output $row
}
try {
  # last move
  # w2036 (the owner: "a stop is a stop"): the newest time WRITTEN IN A LINE ("timestamp") of any .jsonl under
  #   projects, not the file time. A window that rewrites its file without a new timed line is not a move.
  #   The file time only chooses what is read: files newest first, and a file whose file time is earlier than
  #   the newest line time found so far is not read (a line is written at or before its file time). Each file
  #   is read from its end (256 KB, then 4 times more, up to the whole file) until a line time is found.
  #   A file that cannot be read = nothing is done (yomenai).
  $last = [long]0
  $pj = Join-Path $Root 'projects'
  # every level (helpers write projects\<p>\<session>\subagents\*.jsonl while the main talk waits)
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
  # w2025: the time a paper was taken = newest LastWriteTime of a paper mark nidaime-run\*.txt
  #   (nidaime-shigoto.ps1 writes it once, with CreateNew, when it takes a paper; removed at the end)
  $takeAt = [long]0
  foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $Root 'nidaime-run') -Filter '*.txt' -File -ErrorAction SilentlyContinue)) {
    $e = Ep $f.LastWriteTime; if ($e -gt $takeAt) { $takeAt = $e }
  }
  if ($takeAt -gt $last) { $last = $takeAt }
  # w2031: the time a paper came (first seen waiting and takeable); see the head
  $kitaAt = [long]0
  $kitaN = ''
  $kitaF = Join-Path $Root 'nidaime-jibun-saiki-kita.txt'
  $wn0 = $null
  try {
    $ls0 = @(Get-Content -LiteralPath (Join-Path $Root 'nidaime-list-shigoto.txt') -Encoding UTF8 -ErrorAction Stop | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    $lk0 = @(Get-Content -LiteralPath (Join-Path $Root 'nidaime-list-kekka.txt') -Encoding UTF8 -ErrorAction Stop | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    $wn0 = @($ls0 | Where-Object { $_ -like '*.md' -and ($lk0 -notcontains $_) })
  } catch { $wn0 = $null }
  $seen = @{}; $seenOk = $true
  if ($null -ne $wn0 -and (Test-Path -LiteralPath $kitaF)) {
    $st0 = $null
    for ($i = 0; $i -lt 5 -and $null -eq $st0; $i++) {
      try { $st0 = [IO.File]::ReadAllText($kitaF) }
      catch { if (-not (Test-Path -LiteralPath $kitaF)) { $st0 = '' } else { Start-Sleep -Milliseconds 50 } }
    }
    if ($null -eq $st0) { $seenOk = $false }
    else {
      foreach ($ln in ($st0 -split "`r?`n")) {
        if ($ln -match '^([^\t]+)\t([0-9]+)$') { $seen[$Matches[1]] = [long]$Matches[2] }
        elseif ($ln.Trim()) { $seenOk = $false }
      }
    }
  }
  if ($null -ne $wn0 -and $seenOk) {
    $newN = @($wn0 | Where-Object { -not $seen.ContainsKey($_) })
    $okN = $newN
    $kj0 = Join-Path $Root 'kakari.js'
    if ($newN.Count -gt 0 -and (Test-Path -LiteralPath $kj0)) {
      $js0 = @(
        "const K=require(process.argv[1]);",
        "const st=process.env.KAKARI_STORE?K.dirStore(process.env.KAKARI_STORE):K.ghStore();",
        "const g=st.get('narabi/narabi.json');if(!g){process.stdout.write('yomenai');process.exit(0);}",
        "const its=JSON.parse(g.text).items;if(!Array.isArray(its)){process.stdout.write('yomenai');process.exit(0);}",
        "const t=x=>(x.tier!=null?Number(x.tier):(x.sys?1:0));",
        "const mae=its.filter(x=>t(x)!==-1&&!x.sumi&&!x.temachi).length;",
        "const nt=x=>!!x.sumi||!!x.temachi||!!x.ichidaiDake||(!!x.taken&&x.taken.by!=='nidaime')||(t(x)===-1&&((!!x.dai&&x.dai!=='nidaime')||mae>0));",
        "const ok=[];for(const n of require('fs').readFileSync(0,'utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){",
        "const m=/^w([0-9]{4})-/.exec(n);const x=m?its.find(y=>String(y.waku)===m[1]):null;if(!(x&&nt(x)))ok.push(n);}",
        "process.stdout.write(['TORERU'].concat(ok).join('\n'));"
      ) -join ''
      try {
        $an0 = @((($newN -join "`n") | & node -e $js0 $kj0 2>$null | Out-String).Trim() -split "`r?`n")
        if ($LASTEXITCODE -eq 0 -and $an0.Count -ge 1 -and $an0[0] -eq 'TORERU') { $okN = @($an0 | Select-Object -Skip 1 | Where-Object { $_ }) }
      } catch {}
    }
    $kept = New-Object System.Collections.Generic.List[string]
    $chg = ($newN.Count -gt 0 -and $okN.Count -gt 0)
    $oldAt = [long]0; $oldN = ''; $newAt = [long]0; $newNm = ''
    foreach ($n in $wn0) {
      if ($seen.ContainsKey($n)) { $at0 = [long]$seen[$n]; if ($at0 -gt $oldAt) { $oldAt = $at0; $oldN = $n } }
      elseif ($okN -contains $n) { $at0 = $NOW; if ($at0 -gt $newAt) { $newAt = $at0; $newNm = $n } }
      else { continue }
      $kept.Add($n + "`t" + $at0)
    }
    if ($kept.Count -ne $seen.Count) { $chg = $true }
    $wOk = -not $chg
    if ($chg) {
      # w2031: written through a temp file and a replace (another run never reads half a file); 5 tries
      #   ([NullString]::Value: a PowerShell $null would be passed as '' and the replace would throw)
      $tk = $kitaF + '.' + $PID + '.tmp'
      try {
        [IO.File]::WriteAllText($tk, (($kept -join "`r`n") + $(if ($kept.Count) { "`r`n" } else { '' })), $U8)
        for ($i = 0; $i -lt 5 -and -not $wOk; $i++) {
          try { if (Test-Path -LiteralPath $kitaF) { [IO.File]::Replace($tk, $kitaF, [NullString]::Value) } else { [IO.File]::Move($tk, $kitaF) }; $wOk = $true }
          catch { Start-Sleep -Milliseconds 30 }
        }
      } catch {}
      if (Test-Path -LiteralPath $tk) { try { Remove-Item -LiteralPath $tk -Force } catch {} }
    }
    # w2031: a paper first seen now counts only when it was kept (else it would "come" again every minute
    #   and the 30 min would never end); names seen before count as they were kept
    $kitaAt = $oldAt; $kitaN = $oldN
    if ($wOk -and $newAt -gt $kitaAt) { $kitaAt = $newAt; $kitaN = $newNm }
  }
  # w2033: a paper that comes does NOT move $last by itself (only the first one after a restart does, below)
  # w2025: the once mark; removed only when a paper was taken after it
  #   (w2031: or when a paper came after it)
  $doneAt = [long]0
  $ugF = Join-Path $Root 'nidaime-jibun-saiki-ugoki.txt'
  $hasDone = Test-Path -LiteralPath $doneF
  # w2033: the moved time kept when a paper came after a restart; read AFTER the done mark is looked at
  #   (a run that removes the mark writes this first, so a run that finds the mark gone also finds this)
  $ugAt = [long]0
  if (Test-Path -LiteralPath $ugF) {
    $ut = $null
    for ($i = 0; $i -lt 5 -and $null -eq $ut; $i++) {
      try { $ut = ([IO.File]::ReadAllText($ugF)).Trim() }
      catch { if (-not (Test-Path -LiteralPath $ugF)) { $ut = '' } else { Start-Sleep -Milliseconds 50 } }
    }
    if ($null -eq $ut -or ($ut -and $ut -notmatch '^[0-9]+$')) { Write-Row 'yomenai' 'moved mark unreadable'; exit 0 }
    if ($ut) { $ugAt = [long]$ut }
  }
  if ($hasDone) {
    # w2025: a mark being removed at this moment by another run reads as gone (tried up to 5 times)
    $dt = ''; $rdOk = $false
    for ($i = 0; $i -lt 5 -and -not $rdOk; $i++) {
      try { $dt = ([IO.File]::ReadAllText($doneF)).Trim(); $rdOk = $true }
      catch { if (-not (Test-Path -LiteralPath $doneF)) { $dt = ''; $rdOk = $true } else { Start-Sleep -Milliseconds 50 } }
    }
    if (-not $rdOk) { Write-Row 'yomenai' 'done mark unreadable'; exit 0 }
    if ($dt -match '^[0-9]+$') { $doneAt = [long]$dt } elseif ($dt) { Write-Row 'yomenai' 'done mark unreadable'; exit 0 }
    if ($doneAt -gt 0 -and ($takeAt -gt $doneAt -or $kitaAt -gt $doneAt)) {
      # w2033: the paper that came after the restart = a move; kept (temp file + replace, 5 tries) before
      #   the mark is removed. Cannot keep it -> the mark stays (nothing else done this minute)
      if ($kitaAt -gt $doneAt -and $kitaAt -gt $ugAt) {
        $uk = $ugF + '.' + $PID + '.tmp'; $uOk = $false
        try {
          [IO.File]::WriteAllText($uk, [string]$kitaAt, $U8)
          for ($i = 0; $i -lt 5 -and -not $uOk; $i++) {
            try { if (Test-Path -LiteralPath $ugF) { [IO.File]::Replace($uk, $ugF, [NullString]::Value) } else { [IO.File]::Move($uk, $ugF) }; $uOk = $true }
            catch { Start-Sleep -Milliseconds 30 }
          }
        } catch {}
        if (Test-Path -LiteralPath $uk) { try { Remove-Item -LiteralPath $uk -Force } catch {} }
        if (-not $uOk) { Write-Row 'yomenai' 'cannot write moved mark'; exit 0 }
        $ugAt = $kitaAt
      }
      $gone = $false
      for ($i = 0; $i -lt 5 -and -not $gone; $i++) {
        try { Remove-Item -LiteralPath $doneF -Force -ErrorAction Stop; $gone = $true }
        catch { if (-not (Test-Path -LiteralPath $doneF)) { $gone = $true } else { Start-Sleep -Milliseconds 50 } }
      }
      if (-not $gone) { Write-Row 'yomenai' 'cannot remove done mark'; exit 0 }
      $kwhy = 'a paper was taken at ' + $E0.AddSeconds($takeAt).AddHours(9).ToString('HH:mm:ss')
      if (-not ($takeAt -gt $doneAt)) { $kwhy = 'a paper came at ' + $E0.AddSeconds($kitaAt).AddHours(9).ToString('HH:mm:ss') + ' (' + $kitaN + ')' }
      Write-Row 'kieta' ($kwhy + ', once mark of ' + $E0.AddSeconds($doneAt).AddHours(9).ToString('MM-dd HH:mm:ss') + ' removed')
      $doneAt = [long]0
    }
  }
  if ($ugAt -gt $last) { $last = $ugAt }   # w2033
  $still = [int][Math]::Floor(($NOW - $last) / 60)
  # work left
  $work = @()
  $matsuN = 0
  $yasumi = $false
  # matsu counts only while iki.json is fresh (written in the last 60 min); an old sheet is not "work left"
  # w1794: while resting by the sign (iki.json "yasumi": true) waiting papers are not "work left" (the
  #   second machine takes none on purpose; that rest is not a stop). A paper in hand counts as before.
  try {
    $ip = Join-Path $Root 'iki\iki.json'
    $ia = [int][Math]::Floor(($NOW - (Ep (Get-Item -LiteralPath $ip).LastWriteTime)) / 60)
    if ($ia -le 60) {
      $ij = (Get-Content -LiteralPath $ip -Raw -Encoding UTF8) | ConvertFrom-Json
      if ($null -ne $ij.matsu -and [int]$ij.matsu -gt 0) { $matsuN = [int]$ij.matsu }
      if ($ij.yasumi -eq $true) { $yasumi = $true }
    }
  } catch {}
  # w1782: a waiting paper is work only when the second machine can take it now. Not takeable = its
  #   frame on the queue (narabi.json) is sumi / temachi / ichidaiDake / taken by the first machine /
  #   saigo while other work is left (or saigo for the other machine): the same rules kakari.js uses
  #   in toru and toru-na. A paper whose frame is not on the queue (or whose name has no wNNNN- head)
  #   is takeable, as before. Waiting names = nidaime-list-shigoto.txt *.md not in nidaime-list-kekka.txt
  #   (the same lists the pool counted matsu from). Lists or queue unreadable -> matsu counts as before.
  $matsuN = [int]$matsuN
  $mWhy = ''
  if ($yasumi -and $matsuN -gt 0) { $mWhy = 'yasumi, ' + $matsuN + ' waiting not counted'; $matsuN = 0 }   # w1794
  if ($matsuN -gt 0) {
    $toreru = -1
    try {
      $lsP = @(Get-Content -LiteralPath (Join-Path $Root 'nidaime-list-shigoto.txt') -Encoding UTF8 -ErrorAction Stop | ForEach-Object { $_.Trim() } | Where-Object { $_ })
      $lkP = @(Get-Content -LiteralPath (Join-Path $Root 'nidaime-list-kekka.txt') -Encoding UTF8 -ErrorAction Stop | ForEach-Object { $_.Trim() } | Where-Object { $_ })
      $wn = @($lsP | Where-Object { $_ -like '*.md' -and ($lkP -notcontains $_) })
      $kj = Join-Path $Root 'kakari.js'
      if ($wn.Count -gt 0 -and (Test-Path -LiteralPath $kj)) {
        $js = @(
          "const K=require(process.argv[1]);",
          "const st=process.env.KAKARI_STORE?K.dirStore(process.env.KAKARI_STORE):K.ghStore();",
          "const g=st.get('narabi/narabi.json');if(!g){process.stdout.write('yomenai');process.exit(0);}",
          "const its=JSON.parse(g.text).items;if(!Array.isArray(its)){process.stdout.write('yomenai');process.exit(0);}",
          "const t=x=>(x.tier!=null?Number(x.tier):(x.sys?1:0));",
          "const mae=its.filter(x=>t(x)!==-1&&!x.sumi&&!x.temachi).length;",
          "const nt=x=>!!x.sumi||!!x.temachi||!!x.ichidaiDake||(!!x.taken&&x.taken.by!=='nidaime')||(t(x)===-1&&((!!x.dai&&x.dai!=='nidaime')||mae>0));",
          "let ok=0,no=0;for(const n of require('fs').readFileSync(0,'utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){",
          "const m=/^w([0-9]{4})-/.exec(n);const x=m?its.find(y=>String(y.waku)===m[1]):null;if(x&&nt(x))no++;else ok++;}",
          "process.stdout.write('ok '+ok+' no '+no);"
        ) -join ''
        $ans = (($wn -join "`n") | & node -e $js $kj 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -eq 0 -and $ans -match '^ok ([0-9]+) no ([0-9]+)$') { $toreru = [int]$Matches[1]; $mWhy = 'toreru ' + $Matches[1] + ' of ' + $wn.Count }
      }
    } catch { $toreru = -1 }
    if ($toreru -lt 0) { $work += ('matsu ' + $matsuN + ' (narabi yomenai)') }
    elseif ($toreru -gt 0) { $work += ('matsu ' + $matsuN + ' (' + $mWhy + ')') }
  }
  # w1774: a paper in hand counts only while the process in its mark is alive with the same start
  #   time (a mark left over by a restart or a reused pid is not work). Locks are not looked at.
  $handN = 0
  $rd = Join-Path $Root 'nidaime-run'
  foreach ($m in @(Get-ChildItem -LiteralPath $rd -Filter '*.md.txt' -File -ErrorAction SilentlyContinue)) {
    $mf = @(); try { $mf = @(([IO.File]::ReadAllText($m.FullName)).Trim([char]0, ' ', "`r", "`n") -split '\|') } catch { continue }
    if ($mf.Count -lt 2 -or $mf[0] -notmatch '^[0-9]+$' -or $mf[1] -notmatch '^[0-9]+$') { continue }
    $mt = [long]0
    try { $g = Get-Process -Id ([int]$mf[0]) -ErrorAction Stop; $mt = [long]$g.StartTime.ToUniversalTime().Ticks; $g.Dispose() } catch {}
    if ($mt -ne 0 -and $mt -eq [long]$mf[1]) { $handN++ }
  }
  if ($handN) { $work += ('paper in hand ' + $handN) }
  # w1796: "maybe stopped" once per stop at $TomariMin min (the judging above is used as it is)
  $tmF = Join-Path $Root 'nidaime-jibun-tomari.txt'
  if (-not $work.Count -or $still -lt $TomariMin) { if (Test-Path -LiteralPath $tmF) { try { Remove-Item -LiteralPath $tmF -Force } catch {} } }
  elseif (-not $yasumi) {
    $tmD = ''; try { $tmD = ([IO.File]::ReadAllText($tmF)).Trim() } catch {}
    if ($tmD -ne [string]$last) {
      $tc = Send-Tomari ([regex]::Unescape('\u4e8c\u4ee3\u76ee\u304c ') + $still + [regex]::Unescape(' \u5206\u6b62\u307e\u3063\u3068\u308b\u304b\u3082'))
      if ($tc -eq '200') { try { [IO.File]::WriteAllText($tmF, [string]$last, $U8) } catch {} }
    }
  }
  # w2025: work left is not a condition any more (only shown in the row)
  $wTxt = 'no work' + $(if ($mWhy) { ' (matsu ' + $matsuN + ', ' + $mWhy + ')' } else { '' })
  if ($work.Count) { $wTxt = ($work -join ', ') }
  if ($still -lt $StillMin) { Write-Row 'ugoite-iru' ('moved ' + $still + ' min ago, ' + $wTxt); exit 0 }
  # w2025: once until the next paper (an hour, two hours, a window that moves: no second restart)
  if ($doneAt -gt 0) { Write-Row 'sumi' ('restarted once at ' + $E0.AddSeconds($doneAt).AddHours(9).ToString('MM-dd HH:mm:ss') + ', no paper taken since, still ' + $still + ' min'); exit 0 }
  $why = $wTxt + ', still ' + $still + ' min'
  # w1774: one switch list for the real call and the dry-run row, so the row shows what would run
  $sdA = @('/g', '/t', '60')
  $T_SAIKI = [regex]::Unescape('\u4e8c\u4ee3\u76ee\u3092\u518d\u8d77\u52d5\u3059\u308b\uff08') + $still + [regex]::Unescape('\u5206\u6b62\u307e\u308a\uff09')   # w1796
  if ($Karauchi) { Write-Row 'karauchi-saiki' ($why + ', would run shutdown.exe ' + ($sdA -join ' ')); if ($env:NIDAIME_MIHARI_FAKE -and -not $yasumi) { $null = Send-Tomari $T_SAIKI }; exit 0 }
  try { [IO.File]::WriteAllText($doneF, [string]$NOW, $U8) } catch { Write-Row 'yomenai' 'cannot write done mark'; exit 0 }
  Write-Row 'saiki' $why
  & $SdExe @sdA /c "nidaime-jibun-saiki: Claude Code stopped 30 min" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    $back = ''; if ($doneAt -gt 0) { $back = [string]$doneAt }
    try { [IO.File]::WriteAllText($doneF, $back, $U8) } catch {}
    Write-Row 'saiki-dekinai' ('shutdown.exe rc ' + $LASTEXITCODE)
  } elseif (-not $yasumi) { $null = Send-Tomari $T_SAIKI }   # w1796: after shutdown.exe took it (60 s left)
} catch { Write-Row 'yomenai' ('error ' + $_.Exception.Message) }
exit 0
