# nidaime-jibun-saiki.ps1 (w1142 tashi10-2 / tashi12-2) -- second machine: restart THIS PC when its own Claude Code
#   has been stopped 30 minutes. Same shape as the first machine's jibun-saiki.ps1, on the second machine's own marks.
#   * KEEP THIS FILE ASCII-ONLY, NO BOM. PowerShell 5.1. Run every minute by the task ClaudeNidaimeJibunSaiki.
#   * Reads only marks that already exist on the second machine (no new detection):
#       last move = newest LastWriteTime of any .jsonl under <Root>\projects (all levels, helpers too)
#       work left = a paper is waiting (<Root>\iki\iki.json "matsu" > 0, only while iki.json is 60 min old or less)
#                   (w1782: and at least one waiting paper the second machine can take now, see below)
#                   OR a paper is in hand: nidaime-run\<name>.md.txt ("pid|start ticks") whose
#                      process is alive with the same start time (w1774)
#     w1794: while iki.json says "yasumi": true (resting by the sign), waiting papers are not work left.
#     w1774: a live nidaime-shigoto.lock / nidaime-slot-*.lock alone is NOT work: the run that only
#       looks for papers every few minutes holds it too ("pool: no paper waiting"), and counting it
#       restarted the PC at 03:39 with nothing to do.
#   * Stopped = work left AND last move 30 min or more ago AND 30 min or more since Windows started.
#   * Once per stop: after a restart made here, no second restart until a .jsonl moves again (nidaime-jibun-saiki-done.txt).
#   * No work, or a mark that cannot be read = not stopped (nothing is done).
#   * Stopped -> shutdown.exe /g /t 60 and one row (w1774: /g = restart and sign in again by itself). After the restart Claude is stood up by what exists now.
#     Nothing else is stopped or started here. Usage-limit waits are not looked at (left as they are now).
#   * One row per run in <Root>\nidaime-jibun-saiki.log only when the answer changes or a restart is made.
#   * -Karauchi: dry run, never restarts (writes "karauchi" in the row).
#   * Fakes for the dry runs (never set in the task): -NowEpoch, -Root, env JIBUN_UPMIN (minutes since Windows started).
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
  [int]$TomariMin = 20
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
  if ($kind -eq 'saiki' -or $kind -eq 'karauchi-saiki' -or $prev -ne $kind) {
    try { [IO.File]::AppendAllText($logF, $row + "`r`n", $U8) } catch {}
  }
  try { [IO.File]::WriteAllText($lastF, $kind, $U8) } catch {}
  Write-Output $row
}
try {
  # last move
  $last = [long]0
  $pj = Join-Path $Root 'projects'
  # every level (helpers write projects\<p>\<session>\subagents\*.jsonl while the main talk waits)
  foreach ($f in @(Get-ChildItem -LiteralPath $pj -Filter '*.jsonl' -File -Recurse -ErrorAction Stop)) {
    $e = Ep $f.LastWriteTime; if ($e -gt $last) { $last = $e }
  }
  if ($last -le 0) { Write-Row 'yomenai' 'no jsonl under projects'; exit 0 }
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
  if (-not $work.Count) { Write-Row 'shigoto-nashi' ('no work' + $(if ($mWhy) { ' (matsu ' + $matsuN + ', ' + $mWhy + ')' } else { '' }) + ', still ' + $still + ' min'); exit 0 }
  if ($still -lt $StillMin) { Write-Row 'ugoite-iru' ('moved ' + $still + ' min ago, ' + ($work -join ', ')); exit 0 }
  # once per stop
  $doneAt = [long]0
  if (Test-Path -LiteralPath $doneF) {
    $dt = ''; try { $dt = ([IO.File]::ReadAllText($doneF)).Trim() } catch { Write-Row 'yomenai' 'done mark unreadable'; exit 0 }
    if ($dt -match '^[0-9]+$') { $doneAt = [long]$dt } elseif ($dt) { Write-Row 'yomenai' 'done mark unreadable'; exit 0 }
  }
  if ($doneAt -gt 0 -and $last -le $doneAt) { Write-Row 'sumi' ('restarted once for this stop, still ' + $still + ' min'); exit 0 }
  # up time
  $upMin = -1
  if ($env:JIBUN_UPMIN) { $upMin = [int]$env:JIBUN_UPMIN }
  else { try { $upMin = [int][Math]::Floor(([Environment]::TickCount -band 0x7fffffff) / 60000) } catch {} }
  if ($upMin -ge 0 -and $upMin -lt $StillMin) { Write-Row 'okitate' ('up ' + $upMin + ' min'); exit 0 }
  $why = ($work -join ', ') + ', still ' + $still + ' min'
  # w1774: one switch list for the real call and the dry-run row, so the row shows what would run
  $sdA = @('/g', '/t', '60')
  $T_SAIKI = [regex]::Unescape('\u4e8c\u4ee3\u76ee\u3092\u518d\u8d77\u52d5\u3059\u308b\uff08') + $still + [regex]::Unescape('\u5206\u6b62\u307e\u308a\uff09')   # w1796
  if ($Karauchi) { Write-Row 'karauchi-saiki' ($why + ', would run shutdown.exe ' + ($sdA -join ' ')); if ($env:NIDAIME_MIHARI_FAKE -and -not $yasumi) { $null = Send-Tomari $T_SAIKI }; exit 0 }
  try { [IO.File]::WriteAllText($doneF, [string]$last, $U8) } catch { Write-Row 'yomenai' 'cannot write done mark'; exit 0 }
  Write-Row 'saiki' $why
  & shutdown.exe @sdA /c "nidaime-jibun-saiki: Claude Code stopped 30 min" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    $back = ''; if ($doneAt -gt 0) { $back = [string]$doneAt }
    try { [IO.File]::WriteAllText($doneF, $back, $U8) } catch {}
    Write-Row 'saiki-dekinai' ('shutdown.exe rc ' + $LASTEXITCODE)
  } elseif (-not $yasumi) { $null = Send-Tomari $T_SAIKI }   # w1796: after shutdown.exe took it (60 s left)
} catch { Write-Row 'yomenai' ('error ' + $_.Exception.Message) }
exit 0
