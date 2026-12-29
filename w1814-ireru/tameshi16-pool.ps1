# 紙 1814：nidaime-shigoto.ps1 の回り（pool）を仮の Root・偽の枝（-FakeBranch）・偽の列（KAKARI_STORE）・偽の claude で走らせる試し。
#   本物の紙・本物の枝・本物の列・本物の claude は使わない。本物の ~/.claude からは kakari.js と iki の dll を写すだけ（読むだけ）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi16-pool.ps1 -Case <名> [-Daihon <台本>] [-Old]
#     -Old：直す前の形（ireru15 の後の形）を走らせる（その形には -RelistSec が無いので渡さない）
#   一行目に「OK|NG <名> …」を出す。仮の Root は %TEMP%\tameshi16-<名>-<刻>（消さない）。
param(
  [Parameter(Mandatory = $true)][string]$Case,
  [string]$Daihon = '',
  [switch]$Old,
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Daihon) { $Daihon = Join-Path $here 'moto\nidaime-shigoto.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$tag = $Case + $(if ($Old) { '-old' } else { '' })
$base = Join-Path $env:TEMP ('tameshi16-' + $tag + '-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $S = Join-Path $base 'store'
foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $S 'narabi')) { [void](New-Item -ItemType Directory -Force -Path $d) }
Copy-Item -LiteralPath $Daihon -Destination (Join-Path $R 'nidaime-shigoto.ps1')
Copy-Item -LiteralPath (Join-Path $Src 'kakari.js') -Destination (Join-Path $R 'kakari.js')
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
$fakeFree = Join-Path $base 'free.txt'
function Set-Free([int]$mb) { [IO.File]::WriteAllText($fakeFree, [string]$mb, $U8) }
function Add-Paper([string]$name, [string]$body) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $name)), ('# ' + $name + "`n`n" + $body + "`n"), $U8) }
function Set-Queue($items) { [IO.File]::WriteAllText((Join-Path $S 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @($items); iki = @{} } | ConvertTo-Json -Depth 6), $U8) }
function Q([string]$w, [hashtable]$more) { $h = @{ waku = $w; seq = [int]$w; tier = 0; taken = $null; sumi = $null }; if ($more) { foreach ($k in $more.Keys) { $h[$k] = $more[$k] } }; return $h }
function Set-Mem([string]$t) { [IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), $t, $U8) }
function Set-Hei([int]$n, [bool]$v) { [IO.File]::WriteAllText((Join-Path $R 'nidaime-heiretsu.txt'), ('n=' + $n + $(if ($v) { "`r`nv=1814" } else { '' })), $U8) }

$env:KAKARI_STORE = $S; $env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi16-' + $PID
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
Set-Free 9000; Set-Mem 'tsugi=1'; Set-Queue @()
$runMax = 300; $relist = 15; $after = $null

switch ($Case) {
  'toreru' {
    # 取れない紙 5 枚（一代目だけ）＋ゆっくりの取れる紙 1 枚。8 秒後に取れる紙 3 枚が枝に増える
    $its = @(); foreach ($w in 9001..9005) { Add-Paper ('w' + $w + '-ichidai.md') 'karui'; $its += (Q ([string]$w) @{ ichidaiDake = $true }) }
    Add-Paper 'w9010-osoi.md' 'NEMURU=90'; Set-Queue $its; Set-Hei 4 $true
    # 回りが一覧を読んで一人目を出した後に足す（回りの記録で見る）
    $after = { $lf = Join-Path $R 'nidaime-shigoto.log'; for ($i = 0; $i -lt 1200; $i++) { Start-Sleep -Milliseconds 100; if ((Test-Path $lf) -and ([IO.File]::ReadAllText($lf)) -match 'pool: worker 1 started') { break } }; foreach ($w in 9011..9013) { Add-Paper ('w' + $w + '-ato.md') 'NEMURU=3' } }
  }
  'juu' { foreach ($i in 1..10) { Add-Paper ('w92' + $i.ToString('00') + '-juu.md') 'NEMURU=25' } }
  'aki2400' { Set-Free 2400; foreach ($i in 1..4) { Add-Paper ('w930' + $i + '-aki.md') 'NEMURU=15' } }
  'aki1400' {
    # 2 本が出たら（回りの記録で見る）空きを 1400 と偽る。次まで 8 秒にして、3 本目が出る前に偽る
    Set-Mem 'tsugi=8'; foreach ($i in 1..5) { Add-Paper ('w940' + $i + '-aki.md') 'NEMURU=30' }
    $after = { $lf = Join-Path $R 'nidaime-shigoto.log'; for ($i = 0; $i -lt 300; $i++) { Start-Sleep -Milliseconds 100; if ((Test-Path $lf) -and ([IO.File]::ReadAllText($lf)) -match '2 running') { break } }; Set-Free 1400 }
  }
  'ochi' { foreach ($i in 1..3) { Add-Paper ('w950' + $i + '-ochi.md') 'NEMURU=3' }; $env:NIDAIME_FAKE_DIE_PAPER = 'w9502-ochi.md' }
  'yomenai' {
    foreach ($w in 9601..9603) { Add-Paper ('w' + $w + '-yome.md') 'NEMURU=3' }
    [IO.File]::WriteAllText((Join-Path $S 'narabi\narabi.json'), '{ kowareta', $U8); $runMax = 200
  }
  'seigen' { foreach ($i in 1..8) { Add-Paper ('w97' + $i.ToString('00') + '-seigen.md') 'NEMURU=20 SEIGEN' } }
  'jitsu' {
    # 本物の空きで 8 本（偽の free を使わない・次まで 60 秒は既定のまま）。8 本目が出た後まで眠らせ、回りは 560 秒で切る
    #   （試しの窓の前面が 10 分までなので。切られた働き手は run-cut で終わり、この仮の Root の数が 7 に下がるのは見ない）
    Remove-Item Env:\NIDAIME_FAKE_FREE_FILE; Set-Mem ''; foreach ($i in 1..8) { Add-Paper ('w98' + $i.ToString('00') + '-jitsu.md') 'NEMURU=600' }; $runMax = 560
  }
  default { throw ('知らない Case：' + $Case) }
}

$claude = Join-Path $here 'tameshi16-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', $runMax, '-MinLeftSec', 5, '-TailSec', 5, '-TimeoutSec', 700, '-GhSec', 30, '-CutSec', 20, '-MemWaitSec', 0, '-PoolStepMs', 500)
if (-not $Old) { $a += @('-RelistSec', $relist) }
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
$memRows = @()
if ($Case -eq 'jitsu') {
  # 10 秒おきに本物の空きと走っている働き手の数を控える
  Add-Type -AssemblyName Microsoft.VisualBasic
  while (-not $p.HasExited) {
    $fm = [int]([double](New-Object Microsoft.VisualBasic.Devices.ComputerInfo).AvailablePhysicalMemory / 1MB)
    $memRows += ('{0,5:0} s  free {1} MB  run {2}' -f ((Get-Date) - $t0).TotalSeconds, $fm, @(Get-ChildItem -LiteralPath (Join-Path $R 'nidaime-run') -File -ErrorAction SilentlyContinue).Count)
    Start-Sleep -Seconds 10
  }
} elseif ($after) { & $after }
$p.WaitForExit()
$sec = [int]((Get-Date) - $t0).TotalSeconds
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
$tsv = @(); if (Test-Path (Join-Path $R 'nidaime-heiretsu.tsv')) { $tsv = @(Get-Content -LiteralPath (Join-Path $R 'nidaime-heiretsu.tsv') -Encoding UTF8) }
$row = $(if ($tsv.Count -ge 2) { @($tsv[-1] -split "`t") } else { @() })
$maxAt = $(if ($row.Count -ge 5) { [int]$row[4] } else { -1 })
$hei = ''; if (Test-Path (Join-Path $R 'nidaime-heiretsu.txt')) { $hei = ([IO.File]::ReadAllText((Join-Path $R 'nidaime-heiretsu.txt'))) -replace "`r?`n", ' ' }
$started = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ started' }).Count
$none = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ ended: none' }).Count
$takes = @($ll | Where-Object { $_ -match '\] take (w[0-9]+-[a-z]+\.md)' } | ForEach-Object { [regex]::Match($_, 'take (w[0-9]+-[a-z]+\.md)').Groups[1].Value })
$doneL = @(); if (Test-Path (Join-Path $R 'nidaime-done.txt')) { $doneL = @(Get-Content -LiteralPath (Join-Path $R 'nidaime-done.txt') -Encoding UTF8 | Where-Object { $_ }) }
$poolN = @($ll | Where-Object { $_ -match 'pool: done' }).Count
$ok = $false; $note = ''
switch ($Case) {
  'toreru' {
    $ato = @($takes | Where-Object { $_ -like '*-ato.md' })
    $ok = ($ato.Count -eq 3 -and $poolN -eq 1 -and @($kekka | Where-Object { $_ -like '*-ato.md' }).Count -eq 3 -and @($kekka | Where-Object { $_ -like '*-ichidai.md' }).Count -eq 0)
    if ($Old) { $ok = ($ato.Count -lt 3) }   # 直す前：3 枚ともは始まらない（始まらないのが期待）
    $note = '回りの中で始まった後の紙 ' + $ato.Count + '/3・一代目だけの紙の kekka ' + @($kekka | Where-Object { $_ -like '*-ichidai.md' }).Count + '・none ' + $none + '・回り ' + $poolN
  }
  'juu' { $ok = ($maxAt -eq 8 -and $started -eq 10 -and $kekka.Count -eq 10); $note = '一度に ' + $maxAt + '・出した ' + $started + '・kekka ' + $kekka.Count }
  'aki2400' { $ok = ($maxAt -eq 1 -and $kekka.Count -ge 1 -and @($ll | Where-Object { $_ -match '2 running' }).Count -eq 0); $note = '一度に ' + $maxAt + '・kekka ' + $kekka.Count + '・待ちの行 ' + @($ll | Where-Object { $_ -match 'MB under 2500' }).Count }
  'aki1400' {
    $cut = @($ll | Where-Object { $_ -match 'room: stopped|ended: (run-cut|timeout|died)' }).Count
    $s1400 = @($ll | Where-Object { $_ -match 'started \(pid' -and $_ -match 'free 1400 MB' }).Count
    $ok = ($maxAt -ge 2 -and $s1400 -eq 0 -and $cut -eq 0 -and $kekka.Count -eq $started -and $started -lt 5); $note = '一度に ' + $maxAt + '・出した ' + $started + '・1400 で出した ' + $s1400 + '・切った ' + $cut + '・kekka ' + $kekka.Count
  }
  'ochi' { $ok = ($hei -match 'n=7' -and @($ll | Where-Object { $_ -match 'ended: died' }).Count -eq 1); $note = '次の数 ' + $hei + '・died ' + @($ll | Where-Object { $_ -match 'ended: died' }).Count }
  'yomenai' {
    $w0 = [regex]::Match($log, 'pool: ([0-9]+) paper\(s\) waiting').Groups[1].Value
    $ok = ($w0 -eq '3'); $note = '始めの待ち ' + $w0 + '（列が読めないので今まで通り 3 と数える）・none ' + $none + '・回りの終わり ' + $(if ($log -match 'in a row found no paper') { '3 回続けて none' } else { 'ほか' }) + '・' + $sec + ' 秒'
  }
  'seigen' {
    $lim = @($ll | Where-Object { $_ -match 'ended: limit' }).Count
    $ok = ($lim -eq $started -and $started -ge 2 -and $kekka.Count -eq 0 -and $doneL.Count -eq 0 -and @(Get-ChildItem (Join-Path $B 'shigoto')).Count -eq 8)
    $note = '出した ' + $started + '・limit ' + $lim + '・kekka ' + $kekka.Count + '・done に残った名 ' + $doneL.Count + '・枝の紙 ' + @(Get-ChildItem (Join-Path $B 'shigoto')).Count
    if ($ok) {
      # 二回目：止めが解けた（SEIGEN を外した）後、同じ紙が取り直される
      foreach ($i in 1..8) { Add-Paper ('w97' + $i.ToString('00') + '-seigen.md') 'NEMURU=2' }
      Remove-Item -LiteralPath (Join-Path $R 'nidaime-shigoto.log')
      $p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru; $null = $p.Handle; $p.WaitForExit()
      $k2 = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File).Count
      $ok = ($k2 -eq 8); $note += '／二回目の kekka ' + $k2 + '/8'
    }
  }
  'jitsu' {
    $st = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ started' } | ForEach-Object { $_.Substring(11, 8) + ' ' + [regex]::Match($_, 'free [0-9]+ MB').Value })
    $ok = ($maxAt -eq 8 -or $started -eq 8); $note = '出した ' + $started + '・一度に ' + $maxAt + "`n  始まり：" + ($st -join ' ／ ') + "`n  空き：`n    " + ($memRows -join "`n    ")
  }
}
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' ' + $tag + '  ' + $note + '  （' + $sec + ' 秒・' + $base + '）')
