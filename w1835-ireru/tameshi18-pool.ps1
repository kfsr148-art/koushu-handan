# 紙 1835：入った形の写しの家（ireru18.ps1 を通した家・-Ie）の nidaime-shigoto.ps1 と kakari.js で回り（pool）を走らせる試し。
#   tameshi17-pool.ps1（紙 1824）の形：仮の Root・偽の枝（-FakeBranch）・偽の列（KAKARI_STORE）・偽の claude（tameshi18-claude.ps1）。
#   偽の紙 10 枚（w9400-a.md〜w9409-a.md・一枚ずつ別の枠）を、上限 8 の回りで取らせる。偽の claude は一枚ごとに、入った形の
#   settings.json の hook（block-wait・#154/#235 のまとめ・#154 post・Stop の tome-issho）を字のとおりに走らせながら、
#   共有の写しの git（%TEMP% の仮の置き場）に自分のファイルを一つ書いて名指しで commit する（どれも止めてはいけない手）。
#   見る物：10 枚とも kekka が出て列で済み／同時に走った人数の最大（8 まで）／止めてはいけない所で止まった数／commit 10。
#   本物の紙・枝・列・claude・本物の ~/.claude の記録は使わない（kakari の手元は KAKARI_SAIYUSEN_DIR、止めの記録は T18_OUT の下）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi18-pool.ps1 -Ie <入った形の写しの家> [-Nemuru 4]
param(
  [Parameter(Mandatory = $true)][string]$Ie,
  [int]$Nemuru = 4,
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:TEMP ('tameshi18-pool-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'
$Cl = Join-Path $base 'clone'; $Out = Join-Path $base 'out'
foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr, $Cl, $Out) { [void](New-Item -ItemType Directory -Force -Path $d) }
# 写しの家（tameshi18.ps1 の New-Ie）は六つしか写さないので、block-wait.js が読む隣の物（mae-timeout.js など）を本物から写しの家へ写す（読むだけ・無い物だけ）
foreach ($f in @(Get-ChildItem -LiteralPath (Join-Path $Src 'hooks-w1166') -File | Where-Object { $_.Extension -in '.js', '.json' })) { $d = Join-Path $Ie ('hooks-w1166\' + $f.Name); if (-not (Test-Path -LiteralPath $d)) { Copy-Item -LiteralPath $f.FullName -Destination $d } }
Copy-Item -LiteralPath (Join-Path $Ie 'nidaime-shigoto.ps1') -Destination (Join-Path $R 'nidaime-shigoto.ps1')
Copy-Item -LiteralPath (Join-Path $Ie 'kakari.js') -Destination (Join-Path $R 'kakari.js')
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
$fakeFree = Join-Path $base 'free.txt'; [IO.File]::WriteAllText($fakeFree, '20000', $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-heiretsu.txt'), "n=8`r`nv=1814", $U8)
# 共有の写しの git（README 一つ）
$ErrorActionPreference = 'Continue'
& git -C $Cl init -q 2>&1 | Out-Null
& git -C $Cl config user.name 'tameshi18' 2>&1 | Out-Null; & git -C $Cl config user.email 'tameshi18@example.invalid' 2>&1 | Out-Null
[IO.File]::WriteAllText((Join-Path $Cl 'README.md'), "# tameshi18`n", $U8)
& git -C $Cl add README.md 2>&1 | Out-Null; & git -C $Cl commit -q -m init 2>&1 | Out-Null
$ErrorActionPreference = 'Stop'
$items = @()
for ($i = 0; $i -lt 10; $i++) {
  $w = [string](9400 + $i); $k = 'w' + $w + '-a.md'
  [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $k)), ('# ' + $k + "`n`nNEMURU=" + $Nemuru + "`n"), $U8)
  $items += @{ waku = $w; seq = $i + 1; tier = 0; sys = 0; at = 1; taken = $null; sumi = $null; bubun = @(); kami = @($k) }
}
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @($items); iki = @{} } | ConvertTo-Json -Depth 8), $U8)

$env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi18-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
$env:T18_IE = $Ie; $env:T18_CLONE = $Cl; $env:T18_OUT = $Out
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
$claude = Join-Path $here 'tameshi18-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', 150, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 10)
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
$qd = [IO.File]::ReadAllText((Join-Path $St 'narabi\narabi.json'), $U8) | ConvertFrom-Json
$sumi = @(@($qd.items) | Where-Object { $_.sumi }).Count
$js = @(Get-ChildItem -LiteralPath $Out -Filter 'w94*.json' -File | ForEach-Object { [IO.File]::ReadAllText($_.FullName, $U8) | ConvertFrom-Json })
$tome = 0; foreach ($j in $js) { $tome += [int]$j.tomerareta }
$com = @($js | Where-Object { $_.commit }).Count
$te = 0; foreach ($j in $js) { $te += [int]$j.te }
# 同時に走った人数の最大（偽の claude の始めと終わりの刻から）
$ev = @(); foreach ($j in $js) { $ev += , @([double]$j.t0, 1); $ev += , @([double]$j.t1, -1) }
$cur = 0; $mx = 0; foreach ($e in ($ev | Sort-Object { $_[0] }, { $_[1] })) { $cur += $e[1]; if ($cur -gt $mx) { $mx = $cur } }
$gc = 0; $ErrorActionPreference = 'Continue'; $gc = [int](& git -C $Cl rev-list --count HEAD 2>$null); $ErrorActionPreference = 'Stop'
$ms = @(); foreach ($j in $js) { $ms += @($j.hookMs) }; $ms = @($ms | Sort-Object); $mid = $(if ($ms.Count) { $ms[[int][math]::Floor(($ms.Count - 1) / 2)] } else { 0 })
$tl = Join-Path $Out 'kiroku\tome.log'; $tln = 0; if (Test-Path -LiteralPath $tl) { $tln = @([IO.File]::ReadAllLines($tl) | Where-Object { $_ -and $_ -notmatch 'ochita-tooshita' }).Count }
$tomeW = @(); foreach ($j in $js) { $tomeW += @($j.tome) }
$ok = ($kekka.Count -eq 10 -and $sumi -eq 10 -and $js.Count -eq 10 -and $tome -eq 0 -and $com -eq 10 -and $gc -eq 11 -and $mx -le 8 -and $started -le 10 -and $tln -eq 0)
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' juu  出した ' + $started + '・kekka ' + $kekka.Count + '・列で済み ' + $sumi + '・同時の最大 ' + $mx + '・手 ' + $te + '・止めてはいけない所で止まった ' + $tome + '・止めの記録 ' + $tln + ' 行・commit ' + $com + '（git の数 ' + $gc + '）・一手の hook 中ほど ' + $mid + 'ms' + $(if ($tomeW.Count) { '・止めた物 ' + ($tomeW -join ',') } else { '' }) + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
if (-not $ok) { exit 1 }
