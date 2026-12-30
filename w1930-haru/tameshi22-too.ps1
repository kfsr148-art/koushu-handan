# 紙 1930：ireru22.ps1 で入れた形の写しの家（-Ireta <家>）で、偽の紙を -Kami 枚（既定 12）同時に渡して回りを一つまわす（tameshi21-too.ps1 の形）。
#   仮の Root・偽の枝・偽の列・偽の claude（w1814-ireru/tameshi16-claude.ps1・NEMURU 秒眠るだけ）・naka の 5 分を 5 秒に縮める。
#   本物の紙・枝・列・claude・台本・clone・gh は使わない（枝は -FakeBranch のフォルダ・mita の読みは偽の gh）。
#   見る事：紙が全部済む（偽の枝の kekka に -Kami 枚）・12 人同時で回る・回りの途中（head が来ない間）に
#     見張りの重さが数え直され（頭の段で数え始め → naka の段で .tmp を omosa.json へ）、naka の後の別の手（-IkiOmosa）で
#     枝の iki/omosa.json に届く・naka の段も omosa の手も 15 秒で切られない。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi22-too.ps1 -Ireta <入れた写しの家> [-Kami 12] [-Nemuru 25]
param(
  [Parameter(Mandatory = $true)][string]$Ireta,
  [int]$Kami = 12,
  [int]$Nemuru = 25,
  [int]$RunMax = 300,   # 紙 1930：170 では 12 枚の 4 枚が no-time（残り < 2 x usual + 3 s）で取られなかった（kekka-too22.txt の 2 回目）
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent $here
$U8 = New-Object System.Text.UTF8Encoding($false)
$ATO = [ordered]@{
  'nidaime-shigoto.ps1' = 'fb4e8025786f19ae23df7e9cf18f45cd1092a2d868e696c934dd08e56ae6f974'
  'nidaime-iki.ps1'     = '1d8c94a3e6d4048c43c3918a4b2a260cc39b08a2082a05bcba9e558b198efa98'
  'push-mine.ps1'       = 'd783397e507cb49f7a35a221fd9aa9136798b37443a6150e1b04d9f0db2eca4a'
  'sagyouba.ps1'        = 'f55bd16cc993ea5a9eae6f73699f304333246107f7dad54d195d0a92575fc351'
  'omosa-kazoe.js'      = '2f18de8351f87f2fe3452f208107957cbbe000e13257d5046188e36ae7df3454'
}
$base = Join-Path $env:TEMP ('tameshi1930-too-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'
$Cl = Join-Path $base 'clone\koushu-handan'; $Wt = Join-Path $base 'wt'; $Toi = Join-Path $base 'toi.git'
$fakeFree = Join-Path $base 'free.txt'
$papers = @(1..$Kami | ForEach-Object { 'w9430-too-' + $_.ToString('00') + '.md' })
foreach ($n in $ATO.Keys) { $h = (Get-FileHash -LiteralPath (Join-Path $Ireta $n) -Algorithm SHA256).Hash.ToLower(); if ($h -ne $ATO[$n]) { Write-Output ('NG too  入れた形ではない（' + $n + ' ' + $h.Substring(0, 8) + '）'); exit 1 } }
foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr, $Wt, (Split-Path -Parent $Cl)) { [void](New-Item -ItemType Directory -Force -Path $d) }
foreach ($n in $ATO.Keys) { Copy-Item -LiteralPath (Join-Path $Ireta $n) -Destination (Join-Path $R $n) }
$sg = Join-Path $R 'sagyouba.ps1'; $sgT = [IO.File]::ReadAllText($sg, $U8).Replace('Local\NidaimeSagyouba', 'Local\tameshi1930-sgb').Replace('Local\ClaudeGitPushGate', 'Local\tameshi1930-push'); [IO.File]::WriteAllText($sg, $sgT, $U8)
Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
[IO.File]::WriteAllText($fakeFree, '20000', $U8)
foreach ($p in $papers) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $p)), ('# ' + $p + "`n`n" + 'NEMURU=' + $Nemuru + "`n"), $U8) }
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
# 仮の小さな倉：tane → bare（toi.git）→ clone（koushu-handan）
$tane = Join-Path $base 'tane'; [void](New-Item -ItemType Directory -Force -Path (Join-Path $tane 'tools'))
[IO.File]::WriteAllText((Join-Path $tane 'ver.txt'), "1`n", $U8); [IO.File]::WriteAllText((Join-Path $tane 'tools\t.js'), "module.exports = 1;`n", $U8)
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
$ErrorActionPreference = 'Continue'
& git.exe @gc -C $tane init -q -b main; & git.exe @gc -C $tane add -A; & git.exe @gc -C $tane commit -q -m tane
& git.exe @gc clone -q --bare $tane $Toi; & git.exe @gc clone -q $Toi $Cl
& git.exe -C $Cl config user.name tameshi; & git.exe -C $Cl config user.email tameshi@example.invalid
$ErrorActionPreference = 'Stop'
$env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi1930-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
$env:NIDAIME_FAKE_IKI_SEC = '5'
$env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = (Join-Path $base 'mita-calls.txt'); $env:TAMESHI_MITA_MODE = 'ima'
$env:NIDAIME_SGB_CLONE = $Cl; $env:NIDAIME_SGB_BASE = $Wt
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
$claude = Join-Path $top 'w1814-ireru\tameshi16-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', $RunMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 5)
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
$p.WaitForExit()
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $papers -contains $_.Name })
$sumi = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ ended: sumi w9430-too-' }).Count
$upto = @($ll | Where-Object { $_ -match 'pool: [0-9]+ paper\(s\) waiting, up to ([0-9]+) at once \(max ([0-9]+)' } | Select-Object -First 1)
$nakaEnd = @($ll | Where-Object { $_ -match 'pool: iki naka ended in' })
$nakaCut = @($ll | Where-Object { $_ -match 'pool: iki naka CUT' }).Count
$omEnd = @($ll | Where-Object { $_ -match 'pool: iki naka omosa ended in' })
$omCut = @($ll | Where-Object { $_ -match 'pool: iki naka omosa CUT' }).Count
$omPutNaka = @($ll | Where-Object { $_ -match '\[naka\] .*put iki/omosa\.json' }).Count
$omPutAll = @($ll | Where-Object { $_ -match 'put iki/omosa\.json' }).Count
$omB = Join-Path $B 'iki\omosa.json'; $omBv = ''
if (Test-Path -LiteralPath $omB) { try { $j = [IO.File]::ReadAllText($omB, $U8) | ConvertFrom-Json; $omBv = 'v ' + $j.v + '・dai ' + $j.dai + '・rows ' + @($j.rows).Count } catch { $omBv = '読めない' } }
$secs = { param($rows) (@($rows | ForEach-Object { if ($_ -match 'ended in ([0-9.]+) s') { [double]$Matches[1] } }) | Measure-Object -Maximum).Maximum }
$ok = ($kekka.Count -eq $Kami -and $sumi -eq $Kami -and ($upto -match 'up to 12 at once') -and $nakaEnd.Count -ge 1 -and $nakaCut -eq 0 -and $omEnd.Count -ge 1 -and $omCut -eq 0 -and $omPutNaka -ge 1 -and $omBv)
$note = '紙 ' + $Kami + ' 枚（NEMURU ' + $Nemuru + ' 秒）・kekka ' + $kekka.Count + '・sumi の行 ' + $sumi + '・回りの頭 ' + $(if ($upto) { ($upto -replace '^.*pool: ', '') } else { '無い' }) +
  '・naka の段 ' + $nakaEnd.Count + ' 回（一番長い ' + (& $secs $nakaEnd) + ' 秒）・naka の切り ' + $nakaCut +
  '・omosa の手 ' + $omEnd.Count + ' 回（一番長い ' + (& $secs $omEnd) + ' 秒）・omosa の手の切り ' + $omCut +
  '・omosa.json の put：回りの途中 ' + $omPutNaka + '／全部 ' + $omPutAll + '・枝の omosa.json ' + $(if ($omBv) { $omBv } else { '無い' })
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' too  ' + $note + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
if ($ok) { exit 0 } else { exit 1 }
