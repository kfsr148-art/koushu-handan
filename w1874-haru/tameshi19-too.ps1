# 紙 1874：ireru19.ps1 で入れた形の写しの家（-Ireta <家>：その nidaime-shigoto.ps1・nidaime-iki.ps1 を使う）で、偽の紙を 10 枚渡して回りを一回まわす。
#   w1855-mita/tameshi-naka.ps1 の naga の形（仮の Root・偽の枝・偽の列・偽の claude・偽の gh・5 分を 5 秒に縮める）。本物の紙・枝・列・claude・台本は使わない。
#   見る事：10 枚とも済み（偽の枝の kekka に 10 個）・回りの中で枝の iki/iki.json が書き直され（stage naka）、mita.ichi が進む・
#           紙ごとに「claude tools: mcp off, claude.ai skills off」の行が出る（紙 1863）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi19-too.ps1 -Ireta <入れた写しの家> [-Nemuru 10] [-Slots 10] [-Free 20000]
param(
  [Parameter(Mandatory = $true)][string]$Ireta,
  [int]$Nemuru = 10,
  [int]$Slots = 10,
  [int]$Free = 20000,
  [int]$RunMax = 105,
  [string]$Tsuzuki = '',   # 前の回の所（同じ写しの家で回りをもう一度まわす。紙は書き足さない）
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent $here
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = $(if ($Tsuzuki) { $Tsuzuki } else { Join-Path $env:TEMP ('tameshi1874-too-' + (Get-Date -Format 'HHmmss') + '-' + $PID) })
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'
foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr) { [void](New-Item -ItemType Directory -Force -Path $d) }
$shaS = (Get-FileHash -LiteralPath (Join-Path $Ireta 'nidaime-shigoto.ps1') -Algorithm SHA256).Hash.ToLower()
$shaI = (Get-FileHash -LiteralPath (Join-Path $Ireta 'nidaime-iki.ps1') -Algorithm SHA256).Hash.ToLower()
$fakeFree = Join-Path $base 'free.txt'
if (-not $Tsuzuki) {
if ($shaS -ne '1844fac5865bb3d61d05858078f48ee336a5b7ad8cff724aebdf8f4b4f172c19' -or $shaI -ne '962854a4a3c9b0d6b3a5941286b8994d2375586da279bf8c9e1369af49bed027') { Write-Output ('NG too  入れた形ではない（' + $shaS.Substring(0, 8) + ' / ' + $shaI.Substring(0, 8) + '）'); exit 1 }
Copy-Item -LiteralPath (Join-Path $Ireta 'nidaime-shigoto.ps1') -Destination (Join-Path $R 'nidaime-shigoto.ps1')
Copy-Item -LiteralPath (Join-Path $Ireta 'nidaime-iki.ps1') -Destination (Join-Path $R 'nidaime-iki.ps1')
Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
[IO.File]::WriteAllText($fakeFree, [string]$Free, $U8)
for ($k = 0; $k -lt 10; $k++) { $nm = 'w94' + (10 + $k) + '-too.md'; [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $nm)), ('# ' + $nm + "`n`n" + 'NEMURU=' + $Nemuru + "`n"), $U8) }
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-heiretsu.txt'), ("n=" + $Slots + "`r`nv=1814"), $U8)
}
$mitaLog = Join-Path $base 'mita-calls.txt'
$env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi1874-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
$env:NIDAIME_FAKE_IKI_SEC = '5'
$env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = $mitaLog; $env:TAMESHI_MITA_MODE = 'ima'
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
$claude = Join-Path $top 'w1814-ireru\tameshi16-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', $RunMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 5, '-MaxSlots', $Slots)
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
$bj = Join-Path $B 'iki\iki.json'; $prev = ''; $snaps = @()
while (-not $p.HasExited) {
  try { if (Test-Path -LiteralPath $bj) { $c = [IO.File]::ReadAllText($bj, $U8); if ($c -and $c -ne $prev) { $prev = $c; $snaps += ,@((Get-Date), $c) } } } catch {}
  Start-Sleep -Milliseconds 250
}
try { if (Test-Path -LiteralPath $bj) { $c = [IO.File]::ReadAllText($bj, $U8); if ($c -and $c -ne $prev) { $snaps += ,@((Get-Date), $c) } } } catch {}
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -like 'w94*-too.md' })
$started = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ started' }).Count
$ended = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ ended' }).Count
$tools = @($ll | Where-Object { $_ -match 'claude tools: mcp off, claude\.ai skills off' }).Count
$nakaEnd = @($ll | Where-Object { $_ -match 'pool: iki naka ended in ([0-9.]+) s' } | ForEach-Object { [double]([regex]::Match($_, 'ended in ([0-9.]+) s').Groups[1].Value) })
$nakaCut = @($ll | Where-Object { $_ -match 'pool: iki naka CUT after' }).Count
$sheets = @($snaps | ForEach-Object { try { $_[1] | ConvertFrom-Json } catch { $null } } | Where-Object { $_ })
$ts = @($sheets | ForEach-Object { [datetime]::Parse(([string]$_.t).Substring(0, 19)) })
$gaps = @(); for ($k = 1; $k -lt $ts.Count; $k++) { $gaps += [Math]::Round(($ts[$k] - $ts[$k - 1]).TotalSeconds, 1) }
$mi = @($sheets | ForEach-Object { if ($_.mita) { [long]$_.mita.ichi } else { 0 } })
$nk = @($sheets | Where-Object { $_.omosa -and $_.omosa.stage -eq 'naka' })
$nkMi = @($nk | ForEach-Object { if ($_.mita) { [long]$_.mita.ichi } else { 0 } })
$mitaUp = ($nkMi.Count -ge 2 -and $nkMi[$nkMi.Count - 1] -gt $nkMi[0])
if ($mitaUp) { [IO.File]::AppendAllText((Join-Path $base 'mita-up.txt'), ($nkMi -join ',') + "`n", $U8) }
$upAll = @(); if (Test-Path -LiteralPath (Join-Path $base 'mita-up.txt')) { $upAll = @(Get-Content -LiteralPath (Join-Path $base 'mita-up.txt') | Where-Object { $_ }) }
$ok = ($kekka.Count -eq 10 -and $started -eq 10 -and $ended -eq 10 -and $upAll.Count -ge 1 -and $nakaCut -eq 0 -and $tools -eq 10)
$note = $(if ($Tsuzuki) { '続きの回・' } else { '' }) + '紙 10・（記録の全部で）出した ' + $started + '・終わった ' + $ended + '・済み(kekka) ' + $kekka.Count + '・道具の行(mcp off, skills off) ' + $tools +
  '・枝の iki.json の版 ' + $sheets.Count + '（回りの中 naka ' + $nk.Count + '）・t の間(秒) ' + ($gaps -join ',') +
  '・回りの中の mita.ichi ' + ($nkMi -join ',') + $(if ($mitaUp) { '（進んだ）' } else { '（この回は進まない）' }) + '・進んだ回 ' + $upAll.Count + '・書き直しの秒 ' + ($nakaEnd -join ',') + '・切った ' + $nakaCut
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' too  ' + $note + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
