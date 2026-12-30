# 紙 1855：回り（pool）の中の印の書き直し（-IkiNaka）を、仮の Root・偽の枝（-FakeBranch）・偽の列（KAKARI_STORE）・偽の claude・偽の gh で試す。
#   w1824-ireru/tameshi17-pool.ps1 の形。本物の紙・本物の枝・本物の列・本物の claude・本物の台本は使わない（本物の ~/.claude からは iki の dll を写すだけ）。
#   5 分（$IkiSec）は NIDAIME_FAKE_IKI_SEC で 5 秒に縮める（「40 分走る」は「30 秒走る」に縮めて見る：書き直しが 5〜6 秒おきに進むか）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi-naka.ps1 -Case <naga|osoi|kiri|yomenai|owari|zero> [-Daihon <台本>] [-Iki <nidaime-iki.ps1>]
#     naga    ：働き手が 30 秒走る。t と mita が 5〜6 秒おきに進む・paper／matsu／rc／list_state が頭と同じ・null_why.paper が働き手の数
#     osoi    ：mita の gh が二度目から 30 秒答えない。書き直しは 10 秒の切りで前の値のまま・15 秒の内に終わり、回りは止まらない
#     kiri    ：osoi と同じ偽で、切りを 5 秒（-NakaSec 5）に。回りが書き直しを切り（CUT の行）、枝の印は前の値のまま
#     yomenai ：mita の gh が二度目から番号 1。前の値のまま
#     owari   ：働き手が 8 秒で終わる（書き直しの最中）。終わりを次の一歩（0.3 秒）で拾う
#     zero    ：取れる紙が無い（働き手 0）。書き直しは一度も起きない
#   一行目に「OK|NG <名> …」を出す。仮の所は %TEMP%\tameshi1855-<名>-<刻>（消さない）。
param(
  [Parameter(Mandatory = $true)][string]$Case,
  [string]$Daihon = '',
  [string]$Iki = '',
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent $here
if (-not $Daihon) { $Daihon = Join-Path $here 'ato\nidaime-shigoto.ps1' }
if (-not $Iki) { $Iki = Join-Path $here 'ato\nidaime-iki.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:TEMP ('tameshi1855-' + $Case + '-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'; $Sn = Join-Path $base 'snap'
foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr, $Sn) { [void](New-Item -ItemType Directory -Force -Path $d) }
Copy-Item -LiteralPath $Daihon -Destination (Join-Path $R 'nidaime-shigoto.ps1')
Copy-Item -LiteralPath $Iki -Destination (Join-Path $R 'nidaime-iki.ps1')
Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
$fakeFree = Join-Path $base 'free.txt'
[IO.File]::WriteAllText($fakeFree, '9000', $U8)
function Add-Paper([string]$name, [string]$body) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $name)), ('# ' + $name + "`n`n" + $body + "`n"), $U8) }
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-heiretsu.txt'), "n=8`r`nv=1814", $U8)
$mitaLog = Join-Path $base 'mita-calls.txt'

$env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi1855-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
$env:NIDAIME_FAKE_IKI_SEC = '5'
$env:NIDAIME_FAKE_MITA_GH = Join-Path $here 'tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = $mitaLog; $env:TAMESHI_MITA_MODE = 'ima'
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
$extra = @()
switch ($Case) {
  'naga'    { Add-Paper 'w9400-a.md' 'NEMURU=30' }
  'osoi'    { Add-Paper 'w9400-a.md' 'NEMURU=24'; $env:TAMESHI_MITA_MODE = 'osoi' }
  'kiri'    { Add-Paper 'w9400-a.md' 'NEMURU=20'; $env:TAMESHI_MITA_MODE = 'osoi'; $extra = @('-NakaSec', 5) }
  'yomenai' { Add-Paper 'w9400-a.md' 'NEMURU=16'; $env:TAMESHI_MITA_MODE = 'yomenai' }
  'owari'   { Add-Paper 'w9400-a.md' 'NEMURU=8'; $env:TAMESHI_MITA_MODE = 'osoi' }
  'zero'    { }
  default { throw ('知らない Case：' + $Case) }
}
$claude = Join-Path $top 'w1814-ireru\tameshi16-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', 110, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 10) + $extra
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
# 枝の iki/iki.json が書き替わるたびに写しを取る（0.25 秒おき）
$bj = Join-Path $B 'iki\iki.json'; $prev = ''; $snaps = @()
while (-not $p.HasExited) {
  try { if (Test-Path -LiteralPath $bj) { $c = [IO.File]::ReadAllText($bj, $U8); if ($c -and $c -ne $prev) { $prev = $c; $snaps += ,@((Get-Date), $c) } } } catch {}
  Start-Sleep -Milliseconds 250
}
try { if (Test-Path -LiteralPath $bj) { $c = [IO.File]::ReadAllText($bj, $U8); if ($c -and $c -ne $prev) { $snaps += ,@((Get-Date), $c) } } } catch {}
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$i = 0; foreach ($s in $snaps) { $i++; [IO.File]::WriteAllText((Join-Path $Sn ('iki-' + $i + '.json')), $s[1], $U8) }
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
$started = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ started' }).Count
$ended = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ ended' }).Count
$nakaEnd = @($ll | Where-Object { $_ -match 'pool: iki naka ended in ([0-9.]+) s' } | ForEach-Object { [double]([regex]::Match($_, 'ended in ([0-9.]+) s').Groups[1].Value) })
$nakaCut = @($ll | Where-Object { $_ -match 'pool: iki naka CUT after' }).Count
$nakaSheet = @($ll | Where-Object { $_ -match '\[naka\] iki naka: sheet' })
$sheets = @($snaps | ForEach-Object { try { $_[1] | ConvertFrom-Json } catch { $null } } | Where-Object { $_ })
$ts = @($sheets | ForEach-Object { [datetime]::Parse(([string]$_.t).Substring(0, 19)) })
$gaps = @(); for ($k = 1; $k -lt $ts.Count; $k++) { $gaps += [Math]::Round(($ts[$k] - $ts[$k - 1]).TotalSeconds, 1) }
$mi = @($sheets | ForEach-Object { if ($_.mita) { [long]$_.mita.ichi } else { 0 } })
$nk = @($sheets | Where-Object { $_.omosa -and $_.omosa.stage -eq 'naka' })
$hd = @($sheets | Where-Object { $_.omosa -and $_.omosa.stage -eq 'list' })
$mitaCalls = @(); if (Test-Path -LiteralPath $mitaLog) { $mitaCalls = @(Get-Content -LiteralPath $mitaLog) }
# 働き手の終わり（偽の claude の答えを受けた [s1] の行）から、回りがそれを拾った行までの秒
function Get-T([string]$l) { try { return [datetime]::ParseExact($l.Substring(0, 19), 'yyyy-MM-dd HH:mm:ss', $null) } catch { return $null } }
$wEnd = $null; $pick = $null
foreach ($l in $ll) { if ($l -match '\[s1\] ' -and $l -match 'claude (exit|ended|done)|kekka|sumi') { $wEnd = Get-T $l } ; if ($l -match 'pool: worker 1 ended' -and -not $pick) { $pick = Get-T $l } }
$lag = $(if ($wEnd -and $pick) { [Math]::Round(($pick - $wEnd).TotalSeconds, 1) } else { $null })
$same = $true; $sameWhy = @()
if ($hd.Count -ge 1) {
  $h = $hd[0]
  foreach ($x in $nk) {
    if ($null -ne $x.paper) { $same = $false; $sameWhy += 'paper' }
    if ([string]$x.matsu -ne [string]$h.matsu) { $same = $false; $sameWhy += ('matsu ' + $x.matsu + '/' + $h.matsu) }
    if (($x.rc | ConvertTo-Json -Compress) -ne ($h.rc | ConvertTo-Json -Compress)) { $same = $false; $sameWhy += 'rc' }
    if ([string]$x.null_why.rc -ne [string]$h.null_why.rc) { $same = $false; $sameWhy += 'null_why.rc' }
    if ([string]$x.list_state -ne [string]$h.list_state) { $same = $false; $sameWhy += 'list_state' }
  }
}
$whyPaper = @($nk | ForEach-Object { [string]$_.null_why.paper } | Select-Object -Unique)
$mitaUp = ($mi.Count -ge 2 -and $mi[$mi.Count - 1] -gt $mi[0])
$mitaKept = ($mi.Count -ge 2 -and @($mi | Select-Object -Unique).Count -eq 1)
$ok = $false; $note = ''
switch ($Case) {
  'naga' {
    $gIn = @($gaps | Select-Object -Skip 1 | Select-Object -SkipLast 1)   # 頭の二つ（head→list）と終わりの間は除く。t は秒まで・書き直しの掛かりが 2〜3 秒揺れるので ±1.5 秒を許す
    $ok = ($kekka.Count -eq 1 -and $nk.Count -ge 4 -and $mitaUp -and $same -and $nakaCut -eq 0 -and @($gIn | Where-Object { $_ -lt 3.5 -or $_ -gt 7.5 }).Count -eq 0 -and $whyPaper.Count -eq 1 -and $whyPaper[0] -match '1 worker')
  }
  'osoi' { $ok = ($kekka.Count -eq 1 -and $nk.Count -ge 1 -and $mitaKept -and $nakaCut -eq 0 -and @($nakaEnd | Where-Object { $_ -ge 15 }).Count -eq 0 -and @($nakaEnd | Where-Object { $_ -ge 9 }).Count -ge 1) }
  'kiri' { $ok = ($kekka.Count -eq 1 -and $nakaCut -ge 1 -and $nk.Count -eq 0) }   # 切った書き直しは枝に何も残さない（枝は頭の印のまま）
  'yomenai' { $ok = ($kekka.Count -eq 1 -and $nk.Count -ge 1 -and $mitaKept -and $nakaCut -eq 0) }
  'owari' { $ok = ($kekka.Count -eq 1 -and $ended -eq 1 -and $null -ne $lag -and $lag -le 2) }
  'zero' { $ok = ($started -eq 0 -and $nakaEnd.Count -eq 0 -and $nakaCut -eq 0 -and $nk.Count -eq 0 -and $log -match 'no paper waiting') }
}
$note = '出した ' + $started + '・済み(kekka) ' + $kekka.Count + '・枝の iki.json の版 ' + $sheets.Count + '（naka ' + $nk.Count + '）・t の間(秒) ' + ($gaps -join ',') +
  '・mita.ichi ' + $(if ($mitaUp) { '進んだ' } elseif ($mitaKept) { '前の値のまま' } else { ($mi -join ',') }) + '・書き直しの秒 ' + ($nakaEnd -join ',') + '・切った ' + $nakaCut +
  '・mita の読み ' + $mitaCalls.Count + '・頭と同じ(paper/matsu/rc/list_state) ' + $same + $(if ($sameWhy.Count) { '(' + ($sameWhy -join ',') + ')' } else { '' }) +
  '・null_why.paper ' + ($whyPaper -join ' / ') + '・終わりを拾うまで ' + $(if ($null -ne $lag) { [string]$lag + ' 秒' } else { '-' })
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' ' + $Case + '  ' + $note + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
