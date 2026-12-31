# 紙 1945：二台（二代目 12 人・一代目 4 人＝16 人）の回りを、同じ列・同じ係の置き場・同じ仮の倉で同時に一つずつまわす
#   （w1930-haru/tameshi22-too.ps1 の形を二台にした物）。入れた形の写しの家（-Ireta）の字を二つの仮の Root に写し、
#   一代目の Root にだけ dai-ichidai.json を hataraki-dai.json として置く（二代目は置かない＝既定の 12 人）。
#   偽の claude（tameshi23-claude.ps1）は眠ってから作業場に変更を一つ作り、仮の倉の main へ押す。
#   本物の紙・枝・列・claude・clone・gh・錠は使わない（錠の名は全部試しの名に替える）。
#   見る事：紙が全部済む・二重に取った紙 0（二台の sumi の重なり 0）・失った変更 0（仮の倉の main に全部の kawari）・
#     回りの頭が 12 と 4・一代目の枝の頭が ichidai/w・返りの頭の machine が台ごと。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi23-too.ps1 -Ireta <入れた写しの家> [-Kami 24] [-Nemuru 20]
param(
  [Parameter(Mandatory = $true)][string]$Ireta,
  [int]$Kami = 24,
  [int]$Nemuru = 20,
  [int]$RunMax = 300,
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent (Split-Path -Parent $here)
$U8 = New-Object System.Text.UTF8Encoding($false)
$ATO = [ordered]@{
  'nidaime-shigoto.ps1' = '19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642'
  'nidaime-iki.ps1'     = '2aefa3a72a9a04473b0e954fc37f51c6813321de455a04ea82df901055bb7963'
  'sagyouba.ps1'        = '5d89ea48732fb31480d3a67c8f11e266b0be657df4ddce209fcbd29fceab40e2'
  'hataraki-dai.ps1'    = '0bed3128943a384c81c2810b344b4d2331c79cb533866c05a723839587907a15'
  'kami-in.js'          = '29b3a62736ddd52794bae546bfe01f2d6c2d6d13c9748eacb65426fe9604073c'
  'omosa-kazoe.js'      = '2f18de8351f87f2fe3452f208107957cbbe000e13257d5046188e36ae7df3454'
  'push-mine.ps1'       = 'd783397e507cb49f7a35a221fd9aa9136798b37443a6150e1b04d9f0db2eca4a'
}
$base = Join-Path $env:TEMP ('tameshi1945-too-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'; $Toi = Join-Path $base 'toi.git'
$fakeFree = Join-Path $base 'free.txt'
$papers = @(1..$Kami | ForEach-Object { 'w9445-too-' + $_.ToString('00') + '.md' })
foreach ($n in $ATO.Keys) { $h = (Get-FileHash -LiteralPath (Join-Path $Ireta $n) -Algorithm SHA256).Hash.ToLower(); if ($h -ne $ATO[$n]) { Write-Output ('NG too  入れた形ではない（' + $n + ' ' + $h.Substring(0, 8) + '）'); exit 1 } }
foreach ($d in (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $B 'iki-ichidai'), (Join-Path $St 'narabi'), $Kd, $Nr) { [void](New-Item -ItemType Directory -Force -Path $d) }
[IO.File]::WriteAllText($fakeFree, '20000', $U8)
foreach ($p in $papers) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $p)), ('# ' + $p + "`n`n" + 'NEMURU=' + $Nemuru + "`n"), $U8) }
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
# 仮の小さな倉：tane → bare（toi.git）→ 台ごとの clone（koushu-handan）
$tane = Join-Path $base 'tane'; [void](New-Item -ItemType Directory -Force -Path (Join-Path $tane 'tools'))
[IO.File]::WriteAllText((Join-Path $tane 'ver.txt'), "1`n", $U8); [IO.File]::WriteAllText((Join-Path $tane 'tools\t.js'), "module.exports = 1;`n", $U8)
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
$ErrorActionPreference = 'Continue'
& git.exe @gc -C $tane init -q -b main; & git.exe @gc -C $tane add -A; & git.exe @gc -C $tane commit -q -m tane
& git.exe @gc clone -q --bare $tane $Toi
$ErrorActionPreference = 'Stop'
$DAIS = [ordered]@{ nidaime = 12; ichidai = 4 }
$procs = @{}
$t0 = Get-Date
foreach ($dai in $DAIS.Keys) {
  $R = Join-Path $base ($dai + '\root'); $Cl = Join-Path $base ($dai + '\clone\koushu-handan'); $Wt = Join-Path $base ($dai + '\wt')
  foreach ($d in $R, (Join-Path $R 'iki'), $Wt, (Split-Path -Parent $Cl)) { [void](New-Item -ItemType Directory -Force -Path $d) }
  foreach ($n in $ATO.Keys) { Copy-Item -LiteralPath (Join-Path $Ireta $n) -Destination (Join-Path $R $n) }
  if ($dai -eq 'ichidai') { Copy-Item -LiteralPath (Join-Path $top 'w1945-haru\dai-ichidai.json') -Destination (Join-Path $R 'hataraki-dai.json') }
  $sg = Join-Path $R 'sagyouba.ps1'; $sgT = [IO.File]::ReadAllText($sg, $U8).Replace('Local\NidaimeSagyouba', ('Local\tameshi1945-sgb-' + $dai)).Replace('Local\ClaudeGitPushGate', ('Local\tameshi1945-push-' + $dai)); [IO.File]::WriteAllText($sg, $sgT, $U8)
  Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
  foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
  [IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), $(if ($dai -eq 'nidaime') { 'second' } else { 'first' }), $U8)
  [IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
  $ErrorActionPreference = 'Continue'
  & git.exe @gc clone -q $Toi $Cl
  & git.exe -C $Cl config user.name tameshi; & git.exe -C $Cl config user.email tameshi@example.invalid; & git.exe -C $Cl config core.autocrlf false
  $ErrorActionPreference = 'Stop'
  $env:KAMI_IN_STORE = $St   # kami-in.js の写しの置き場（本物の枝 nidaime へ書かない）
  $env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
  $env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi1945-' + $dai + '-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
  $env:NIDAIME_FAKE_IKI_SEC = '5'
  $env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = (Join-Path $base ($dai + '-mita-calls.txt')); $env:TAMESHI_MITA_MODE = 'ima'
  $env:NIDAIME_SGB_CLONE = $Cl; $env:NIDAIME_SGB_BASE = $Wt
  Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
  Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
  $claude = Join-Path $here 'tameshi23-claude.ps1'
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
         '-RunMaxSec', $RunMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 5)
  $q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
  $null = $p.Handle
  $procs[$dai] = $p
}
foreach ($dai in $DAIS.Keys) { $procs[$dai].WaitForExit() }
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$sumiBy = @{}; $note = @(); $ok = $true
foreach ($dai in $DAIS.Keys) {
  $R = Join-Path $base ($dai + '\root')
  $log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
  $ll = @($log -split "`r?`n")
  $s = @($ll | ForEach-Object { if ($_ -match 'pool: worker [0-9]+ ended: sumi (w9445-too-[0-9]+)') { $Matches[1] } })
  $sumiBy[$dai] = $s
  $upto = @($ll | Where-Object { $_ -match 'pool: [0-9]+ paper\(s\) waiting, up to ([0-9]+) at once \(max ([0-9]+)' } | Select-Object -First 1)
  $want = 'max ' + $DAIS[$dai] + ','
  if (-not ($upto -and ($upto -match [regex]::Escape($want)))) { $ok = $false }
  $eda = @($ll | Where-Object { $_ -match ('w1905: work place') }).Count
  $note += ($dai + '：sumi ' + $s.Count + '・回りの頭 ' + $(if ($upto) { ($upto -replace '^.*pool: ', '') } else { '無い' }) + '・作業場の行 ' + $eda)
}
$all = @($sumiBy['nidaime'] + $sumiBy['ichidai'])
$nijuu = @($all | Group-Object | Where-Object { $_.Count -gt 1 }).Count
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $papers -contains $_.Name })
$mach = @{ first = 0; second = 0 }
foreach ($k in $kekka) { $tx = [IO.File]::ReadAllText($k.FullName, $U8); if ($tx -match '/ machine: first') { $mach.first++ } elseif ($tx -match '/ machine: second') { $mach.second++ } }
$ErrorActionPreference = 'Continue'
$mainFiles = @(& git.exe -C $Toi ls-tree --name-only main kawari/ 2>$null | ForEach-Object { ($_ -replace '^kawari/', '') -replace '\.txt$', '' })
$edaI = @(& git.exe -C $Toi for-each-ref --format='%(refname:short)' 2>$null).Count
$edaIchi = @(& git.exe -C (Join-Path $base 'ichidai\clone\koushu-handan') for-each-ref --format='%(refname:short)' refs/heads/ichidai/ 2>$null).Count
$edaNi = @(& git.exe -C (Join-Path $base 'nidaime\clone\koushu-handan') for-each-ref --format='%(refname:short)' refs/heads/nidaime/ 2>$null).Count
$ErrorActionPreference = 'Stop'
$ushina = @($all | Select-Object -Unique | Where-Object { $mainFiles -notcontains ($_ -replace '\.md$', '') }).Count
$uniq = @($all | Select-Object -Unique).Count
if ($uniq -ne $Kami -or $nijuu -ne 0 -or $ushina -ne 0 -or $kekka.Count -ne $Kami -or $sumiBy['ichidai'].Count -lt 1 -or $mach.first -ne $sumiBy['ichidai'].Count -or $mach.second -ne $sumiBy['nidaime'].Count -or $edaIchi -lt 1) { $ok = $false }
$line = '紙 ' + $Kami + ' 枚（NEMURU ' + $Nemuru + ' 秒）・済み ' + $uniq + '・二重に取った紙 ' + $nijuu + '・失った変更 ' + $ushina + '（main の kawari ' + $mainFiles.Count + '）・kekka ' + $kekka.Count +
  '（machine first ' + $mach.first + '・second ' + $mach.second + '）・枝 ichidai/w ' + $edaIchi + '・nidaime/w ' + $edaNi + '｜' + ($note -join '｜')
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' too16  ' + $line + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
if ($ok) { exit 0 } else { exit 1 }
