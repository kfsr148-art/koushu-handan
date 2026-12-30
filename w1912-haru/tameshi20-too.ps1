# 紙 1912：ireru20.ps1 で入れた形の写しの家（-Ireta <家>：その五つを使う）で、偽の紙を一枚渡して回りをまわす（tameshi19-too.ps1 の形）。
#   仮の Root・偽の枝・偽の列・偽の claude（w1814-ireru/tameshi16-claude.ps1）・5 分を 5 秒に縮める。本物の紙・枝・列・claude・台本・clone は使わない。
#   作業場は入ったまま（sagyouba.txt を置かない）：作業場の元は仮の小さな clone（名 koushu-handan・遠くは仮の bare）、置き場は仮の wt（NIDAIME_SGB_CLONE / NIDAIME_SGB_BASE）。
#   見る事：紙が済む（偽の枝の kekka に一つ）・作業場で枝 nidaime/w<紙> が切られた・止まりの直しの待ちの行（2 x usual）が出た・
#           見張りの重さ（iki/omosa.json.tmp → 次の回で iki/omosa.json → 枝の iki/omosa.json）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi20-too.ps1 -Ireta <入れた写しの家> [-Tsuzuki <前の回の所>]
param(
  [Parameter(Mandatory = $true)][string]$Ireta,
  [int]$Nemuru = 3,
  [int]$RunMax = 130,
  [string]$Tsuzuki = '',
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent $here
$U8 = New-Object System.Text.UTF8Encoding($false)
$ATO = [ordered]@{
  'nidaime-shigoto.ps1' = '7d6120904c971e690a83629543cb098b93609fe70e4759af5bb083e49b9b1594'
  'nidaime-iki.ps1'     = 'ca917696ccf465a2ab094790d2332c238063859182eb4b23b9ee9fefa1c313d5'
  'push-mine.ps1'       = '79b9a693c5de872da6043d5c5fd1568ec27922fab6628e81f10cd75d376bc158'
  'sagyouba.ps1'        = 'b80aab68053532125e2b8246e8b4f28ecccb8df162e819901651c4a9425dd3f8'
  'omosa-kazoe.js'      = '4aaf50b74d16e12a959be1c5c58f7dde181b6b805a03cebf4df7244f12b941c6'
}
$base = $(if ($Tsuzuki) { $Tsuzuki } else { Join-Path $env:TEMP ('tameshi1912-too-' + (Get-Date -Format 'HHmmss') + '-' + $PID) })
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'
$Cl = Join-Path $base 'clone\koushu-handan'; $Wt = Join-Path $base 'wt'; $Toi = Join-Path $base 'toi.git'
$fakeFree = Join-Path $base 'free.txt'
$paper = 'w9420-too.md'
if (-not $Tsuzuki) {
  foreach ($n in $ATO.Keys) { $h = (Get-FileHash -LiteralPath (Join-Path $Ireta $n) -Algorithm SHA256).Hash.ToLower(); if ($h -ne $ATO[$n]) { Write-Output ('NG too  入れた形ではない（' + $n + ' ' + $h.Substring(0, 8) + '）'); exit 1 } }
  foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr, $Wt, (Split-Path -Parent $Cl)) { [void](New-Item -ItemType Directory -Force -Path $d) }
  foreach ($n in $ATO.Keys) { Copy-Item -LiteralPath (Join-Path $Ireta $n) -Destination (Join-Path $R $n) }
  Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
  foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
  [IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
  [IO.File]::WriteAllText($fakeFree, '20000', $U8)
  [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $paper)), ('# ' + $paper + "`n`n" + 'NEMURU=' + $Nemuru + "`n"), $U8)
  [IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
  [IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
  [IO.File]::WriteAllText((Join-Path $R 'nidaime-heiretsu.txt'), ("n=1`r`nv=1814"), $U8)
  # 仮の小さな倉：tane → bare（toi.git）→ clone（koushu-handan）
  $tane = Join-Path $base 'tane'; [void](New-Item -ItemType Directory -Force -Path (Join-Path $tane 'tools'))
  [IO.File]::WriteAllText((Join-Path $tane 'ver.txt'), "1`n", $U8); [IO.File]::WriteAllText((Join-Path $tane 'tools\t.js'), "module.exports = 1;`n", $U8)
  $gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
  $ErrorActionPreference = 'Continue'
  & git.exe @gc -C $tane init -q -b main; & git.exe @gc -C $tane add -A; & git.exe @gc -C $tane commit -q -m tane
  & git.exe @gc clone -q --bare $tane $Toi; & git.exe @gc clone -q $Toi $Cl
  & git.exe -C $Cl config user.name tameshi; & git.exe -C $Cl config user.email tameshi@example.invalid
  $ErrorActionPreference = 'Stop'
}
$env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi1912-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
$env:NIDAIME_FAKE_IKI_SEC = '5'
$env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = (Join-Path $base 'mita-calls.txt'); $env:TAMESHI_MITA_MODE = 'ima'
$env:NIDAIME_SGB_CLONE = $Cl; $env:NIDAIME_SGB_BASE = $Wt
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
$claude = Join-Path $top 'w1814-ireru\tameshi16-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', $RunMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 5, '-MaxSlots', 1)
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
$p.WaitForExit()
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq $paper })
$sumi = @($ll | Where-Object { $_ -match ('pool: worker [0-9]+ ended: sumi ' + [regex]::Escape($paper)) }).Count
$place = @($ll | Where-Object { $_ -match 'w1905: .* works in .* on nidaime/w' })
$wait = @($ll | Where-Object { $_ -match 'claude wait: cut after [0-9]+ s \(2 x usual' }).Count
$eda = @(& git.exe -C $Cl branch --list 'nidaime/*' 2>$null | ForEach-Object { $_.Trim() })
$wts = @(& git.exe -C $Cl worktree list 2>$null)
$omT = Test-Path -LiteralPath (Join-Path $R 'iki\omosa.json.tmp'); $om = Test-Path -LiteralPath (Join-Path $R 'iki\omosa.json')
$omB = Join-Path $B 'iki\omosa.json'; $omBv = ''
if (Test-Path -LiteralPath $omB) { try { $j = [IO.File]::ReadAllText($omB, $U8) | ConvertFrom-Json; $omBv = 'v ' + $j.v + '・dai ' + $j.dai + '・rows ' + @($j.rows).Count } catch { $omBv = '読めない' } }
$omPut = @($ll | Where-Object { $_ -match 'put iki/omosa.json' }).Count
$ok = ($kekka.Count -eq 1 -and $sumi -ge 1 -and $place.Count -ge 1 -and $wait -ge 1)
$note = $(if ($Tsuzuki) { '続きの回・' } else { '' }) + '紙 ' + $paper + '・kekka ' + $kekka.Count + '・sumi の行 ' + $sumi + '・作業場の行 ' + $place.Count + '（' + (($place | Select-Object -Last 1) -replace '^.*w1905: ', '' -replace [regex]::Escape($base), '<base>') + '）' +
  '・枝 ' + ($eda -join ',') + '・worktree ' + $wts.Count + '・止まりの待ちの行 ' + $wait +
  '・omosa：家の tmp ' + $omT + '／家の json ' + $om +'／枝の json ' + $(if ($omBv) { $omBv } else { '無い' }) + '／put の行 ' + $omPut
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' too  ' + $note + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
