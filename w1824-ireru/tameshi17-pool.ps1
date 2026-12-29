# 紙 1824：nidaime-shigoto.ps1（w1824 の形）の回り（pool）を、仮の Root・偽の枝（-FakeBranch）・偽の列（KAKARI_STORE）・偽の claude で走らせる試し。
#   tameshi16-pool.ps1（紙 1814）の形に、kakari.js は w1824-ireru/moto/kakari.js（w1226-jou の形）を使い、kakari の手元の書き物
#   （kakari.log・saiyusen.txt）は KAKARI_SAIYUSEN_DIR で仮の所へ、錠アの fetch は KAKARI_NOFETCH=1 で止める（本物の ~/.claude には書かない）。
#   本物の紙・本物の枝・本物の列・本物の claude は使わない。本物の ~/.claude からは iki の dll を写すだけ（読むだけ）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi17-pool.ps1 -Case <san|ichidai|yasumi> [-Daihon <台本>]
#     san     ：一つの枠（w9300）の紙三枚を、一つの回りで三人が同時に取る。一枚目・二枚目が済んでも枠は済みにならず、三枚とも済んで初めて済み
#     ichidai ：一代目が w9310 を持ち、紙 w9310-a.md を走らせている。二代目の枝に同じ枠の別の紙（b）と同じ紙（a）がある → 二代目は取るか
#     yasumi  ：休ませる印（iki/yasumi-ni.json の on）が立っている時、取れる紙が三枚あっても一枚も取らない
#   一行目に「OK|NG <名> …」を出す。仮の所は %TEMP%\tameshi17-<名>-<刻>（消さない）。前面で 55 秒に収まるよう、紙は短く眠る。
param(
  [Parameter(Mandatory = $true)][string]$Case,
  [string]$Daihon = '',
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Daihon) { $Daihon = Join-Path $here 'moto\nidaime-shigoto.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:TEMP ('tameshi17-' + $Case + '-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'
foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr) { [void](New-Item -ItemType Directory -Force -Path $d) }
Copy-Item -LiteralPath $Daihon -Destination (Join-Path $R 'nidaime-shigoto.ps1')
Copy-Item -LiteralPath (Join-Path $here 'moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
$fakeFree = Join-Path $base 'free.txt'
[IO.File]::WriteAllText($fakeFree, '9000', $U8)
function Add-Paper([string]$name, [string]$body) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $name)), ('# ' + $name + "`n`n" + $body + "`n"), $U8) }
function Set-Queue($items, $iki) { [IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @($items); iki = $iki } | ConvertTo-Json -Depth 8), $U8) }
function Get-Queue { return ([IO.File]::ReadAllText((Join-Path $St 'narabi\narabi.json'), $U8) | ConvertFrom-Json) }
$now = [long][Math]::Floor(([DateTime]::UtcNow - [datetime]'1970-01-01').TotalSeconds)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-heiretsu.txt'), "n=8`r`nv=1814", $U8)

$env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi17-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
$runMax = 110   # 働き手を出すには残りが MinLeftSec＋90 秒要る。回りは仕事が尽きれば先に終わる
switch ($Case) {
  'san' {
    Add-Paper 'w9300-a.md' 'NEMURU=8'; Add-Paper 'w9300-b.md' 'NEMURU=10'; Add-Paper 'w9300-c.md' 'NEMURU=12'
    Set-Queue @(@{ waku = '9300'; seq = 1; tier = 0; sys = 0; at = 1; taken = $null; sumi = $null; bubun = @(); kami = @('w9300-a.md', 'w9300-b.md', 'w9300-c.md') }) @{}
  }
  'ichidai' {
    Add-Paper 'w9310-a.md' 'NEMURU=2'; Add-Paper 'w9310-b.md' 'NEMURU=2'
    Set-Queue @(@{ waku = '9310'; seq = 1; tier = 0; sys = 0; at = $now; taken = @{ by = 'ichidai'; at = $now }; sumi = $null; bubun = @(); kami = @('w9310-a.md', 'w9310-b.md'); hashiru = @(@{ kami = 'w9310-a.md'; by = 'ichidai'; at = $now }) }) @{ ichidai = @{ at = $now } }
    $runMax = 110
  }
  'yasumi' {
    foreach ($c in 'a', 'b', 'c') { Add-Paper ('w9320-' + $c + '.md') 'NEMURU=2' }
    Set-Queue @() @{}
    [IO.File]::WriteAllText((Join-Path $B 'iki\yasumi-ni.json'), ('{"on":true,"at":' + $now + '}'), $U8)
    $runMax = 110
  }
  default { throw ('知らない Case：' + $Case) }
}

$claude = Join-Path (Split-Path -Parent $here) 'w1814-ireru\tameshi16-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', $runMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 10)
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
$p.WaitForExit()
$sec = [int]((Get-Date) - $t0).TotalSeconds
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
$started = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ started' }).Count
$qd = Get-Queue
$x = @($qd.items)[0]
$kr = @($qd.kiroku | Where-Object { $_ })
$ok = $false; $note = ''
switch ($Case) {
  'san' {
    $ev = @($kr | ForEach-Object { [string]$_.ji + $(if ($_.kami) { ':' + ([string]$_.kami -replace '^w9300-', '' -replace '\.md$', '') } else { '' }) })
    $iSumi = [array]::IndexOf($ev, 'sumi'); $iKs = @(0..($ev.Count - 1) | Where-Object { $ev[$_] -like 'kamiSumi*' })
    $iToru = @(0..($ev.Count - 1) | Where-Object { $ev[$_] -like 'toru*' })
    $doji = ($iToru.Count -eq 3 -and $iKs.Count -ge 1 -and ($iToru | Measure-Object -Maximum).Maximum -lt ($iKs | Measure-Object -Minimum).Minimum)   # 三枚とも取った後に一枚目が済んだ＝同時に走った
    $ato = ($iSumi -ge 0 -and $iKs.Count -eq 2 -and ($iKs | Measure-Object -Maximum).Maximum -lt $iSumi -and $iSumi -eq $ev.Count - 1)   # 二枚が済んだ間は枠は済まず、三枚目で初めて済み
    $ks = @($x.kamiSumi)
    $ok = ($started -eq 3 -and $kekka.Count -eq 3 -and $doji -and $ato -and $null -ne $x.sumi -and $ks.Count -eq 3 -and @($x.hashiru).Count -eq 0)
    $note = '出した ' + $started + '・kekka ' + $kekka.Count + '・列の出来事 ' + ($ev -join ' > ') + '・三人同時=' + $doji + '・三枚目で済み=' + $ato + '・済み ' + $(if ($x.sumi) { 'あり' } else { '無し' })
  }
  'ichidai' {
    $no = @($ll | Where-Object { $_ -match 'w9310' -and $_ -match 'taken by ichidai|no for' }).Count
    $w0 = [regex]::Match($log, 'pool: ([0-9]+) paper\(s\) waiting').Groups[1].Value
    # OK＝kakari.js w1226 の決め（一代目の印の枠は hoka で断る）のとおり。紙 1824 の期待（別の紙 b は取れる）とは違う
    $ok = ($kekka.Count -eq 0 -and $x.taken.by -eq 'ichidai' -and @($x.hashiru).Count -eq 1)
    $note = '（kakari w1226 の決めどおり・紙の期待「別の紙は取れる」は満たさない）二代目が取った紙 ' + $kekka.Count + '/2（b＝別の紙・a＝同じ紙）・始めの待ち ' + $(if ($w0) { $w0 } else { '（行なし）' }) + '・断りの行 ' + $no + '・列の印 ' + $x.taken.by + '・走りの控え ' + (@($x.hashiru | ForEach-Object { $_.kami + '/' + $_.by }) -join ',') + '・回りの終わり ' + $(if ($log -match 'pool: (.*)(nothing|no paper|0 paper)') { $Matches[0] } else { '-' })
  }
  'yasumi' {
    $ys = @($ll | Where-Object { $_ -match 'yasumi' }).Count
    $ok = ($kekka.Count -eq 0 -and $started -eq 0 -and $ys -ge 1 -and @(Get-ChildItem (Join-Path $B 'shigoto')).Count -eq 3)
    $note = '出した ' + $started + '・kekka ' + $kekka.Count + '・yasumi の行 ' + $ys + '・枝の紙 ' + @(Get-ChildItem (Join-Path $B 'shigoto')).Count
  }
}
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' ' + $Case + '  ' + $note + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
