# 紙 w1340-sorou の分け 10（枠 1340）：二代目の回り手（~/.claude/nidaime-shigoto.ps1）を、今の字のまま回して測る試しの台。
#   「測らないとダメだ」への台。本物の紙・枝（nidaime）・列・claude・clone・gh・錠は使わない（錠の名は全部試しの名に替える）。
#   形は w2002-ichi/tameshi/tameshi29-too.ps1 の二代目の側（nidaime の Root・仮の倉・-FakeBranch・-FakeClaude）を一台分だけ抜いた物。
#   * 写しの列：%TEMP% の下の手元の置き場（KAKARI_STORE・KAMI_IN_STORE）。narabi/narabi.json は空の列から始める。
#   * 二代目の Root：この台の ~/.claude の今の字の写し（読むだけ・本物は書かない）。hataraki-dai.json が在れば写す（無ければ回り手の既定）。
#     tebanasu.js・okure.js・role.ps1 は写さない（本物の列・本物の倉を見に行かせない）。
#   * にせの手伝い（この台が作る helper.ps1）：紙の字から名・NEMURU=<秒>・KIROKU=<道> を読み、NEMURU 秒眠ってから
#     作業場に kawari/<名>.txt を一つ書いて commit し、仮の倉の main へ押して「MARK: OWARI」を返す。始めと終わりの刻を KIROKU に一行ずつ書く。
#     既定は一枚 5 分（-Fun 5）。短く見たい時だけ -Byou で秒を直に渡す。
#   * 予定表の代わり：回りが終わったら 3 秒おいてまた起こす（本物は 3 分おき）。紙が全部済むか -Kagiri 秒で止める。
#   * 測る物：済んだ紙・二重に取った紙・失った変更（仮の倉の main に無い kawari）・同時に動いた手伝いの一番多い数・
#     一枚のかかった秒（平均と一番長い）・頭から全部済むまでの秒・回りを起こした回数。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi.ps1 [-Kami 16] [-Fun 5] [-Byou 0] [-Kagiri 2400] [-RunMax 1500] [-Junbi]
#     -Junbi：台を組むだけ（写しの列・Root・仮の倉・紙・にせの手伝い）で回り手は起こさず、道を出して終わる（組めるかの確かめ）。
#   一回りは 5 分を超える（一枚 5 分）。手元の前面では回さない（作法35）。同時に動く働き手の試しは juurokunin.js の決め（w1326）に従う。
param(
  [int]$Kami = 16,
  [int]$Fun = 5,
  [int]$Byou = 0,
  [int]$Kagiri = 2400,
  [int]$RunMax = 1500,
  [switch]$Junbi,
  [string]$Hon = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Shigoto = '',   # 分け 13：回り手の字をこの道のファイルに替える（例 w1338-tobasu/mae.ps1）。空なら $Hon の今の字
  [int]$Tsugi = 1,         # 分け 13：nidaime-mem.txt の tsugi=（一人起こした後に次を起こすまでの秒）。本物の既定は 60
  [int]$Aki = 20000,       # 分け 20：にせの空きメモリ（MB・free.txt）。1500 を切る値なら紙が在っても一人も起きないのが合格
  [switch]$Yasumi,         # 分け 26：休みの合図（仮の枝の iki/yasumi-ni.json に on=true）を入れて回す。紙が在っても一人も起きないのが合格
  [int]$Kuu = 0,           # 分け 19：動いている手伝い一人ごとに空きから引く MB（0 なら空きは動かない＝今までと同じ）
  [int]$Hoka = 0,          # 分け 23：頭から N 枚に、もう一台（ichidai）が先に取った紙の印（narabi/kami-in/<名>.json・今の刻・90分）を置いてから回す
  [int]$Tsuika = 0,        # 分け 25：回っている途中で足す紙の数（頭の -Kami 枚の後ろの番号）
  [int]$TsuikaByou = 90,   # 分け 25：台を起こしてから紙を足すまでの秒
  [int]$Haya = 0           # 分け 29：早回しの倍。0 でなければ一枚を Fun 分の 1/Haya 秒にし、-Kagiri を 30 分の 1/Haya 秒にする（刻を30分進める）
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$nemuru = $(if ($Byou -gt 0) { $Byou } else { $Fun * 60 })
if ($Haya -gt 0) { if ($Byou -le 0) { $nemuru = [int][Math]::Round($Fun * 60 / $Haya) }; $Kagiri = [int][Math]::Round(1800 / $Haya) }   # 分け 29
$base = Join-Path $env:TEMP ('tameshi1340-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'; $Toi = Join-Path $base 'toi.git'
$R = Join-Path $base 'nidaime\root'; $Cl = Join-Path $base 'nidaime\clone\koushu-handan'; $Wt = Join-Path $base 'nidaime\wt'
$fakeFree = Join-Path $base 'free.txt'; $kiroku = Join-Path $base 'kiroku.tsv'; $helper = Join-Path $base 'helper.ps1'; $mitaGh = Join-Path $base 'mita-gh.ps1'
$Zen = $Kami + [Math]::Max(0, $Tsuika)   # 分け 25：頭の紙と途中で足す紙を合わせた数
$papers = @($(if ($Zen -gt 0) { 1..$Zen }) | ForEach-Object { 'w9340-sorou-' + $_.ToString('00') + '.md' })   # 分け 17：-Kami 0 の時 1..0 が 1,0 になるのを止める
foreach ($d in (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr, $R, (Join-Path $R 'iki'), $Wt, (Split-Path -Parent $Cl)) { [void](New-Item -ItemType Directory -Force -Path $d) }
[IO.File]::WriteAllText($fakeFree, [string]$Aki, $U8)
[IO.File]::WriteAllText($kiroku, '', $U8)
if ($Yasumi) { [IO.File]::WriteAllText((Join-Path $B 'iki\yasumi-ni.json'), ('{"on":true,"at":' + [DateTimeOffset]::Now.ToUnixTimeSeconds() + '}' + "`n"), $U8) }   # 分け 26：休みの合図
function Put-Kami($p) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $p)), ('# ' + $p + "`n`n" + 'NEMURU=' + $nemuru + "`n" + 'KIROKU=' + $kiroku + "`n"), $U8) }   # 分け 25
foreach ($p in @($papers | Select-Object -First $Kami)) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $p)), ('# ' + $p + "`n`n" + 'NEMURU=' + $nemuru + "`n" + 'KIROKU=' + $kiroku + "`n"), $U8) }
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
# 分け 23：もう一台が先に取った紙（kami-in.js の印の形 { v, kami, dai, at, kire }・二代目は hoka と読んで取らない）
$hokaP = @($papers | Select-Object -First ([Math]::Max(0, [Math]::Min($Hoka, $papers.Count))))
if ($hokaP.Count) { [void](New-Item -ItemType Directory -Force -Path (Join-Path $St 'narabi\kami-in')) }
foreach ($p in $hokaP) { [IO.File]::WriteAllText((Join-Path $St ('narabi\kami-in\' + ($p -replace '[^A-Za-z0-9._-]', '-') + '.json')), ((@{ v = 1; kami = $p; dai = 'ichidai'; at = [DateTimeOffset]::Now.ToUnixTimeSeconds(); kire = 5400 } | ConvertTo-Json -Compress) + "`n"), $U8) }
$mokuhyou = $Zen - $hokaP.Count   # 分け 25：途中で足す紙も合わせる・ 二代目が済ませるはずの紙の数
# にせの手伝い（一枚 NEMURU 秒で終わる・仮の倉の外へは出ない）
$hTxt = @'
$t = [Console]::In.ReadToEnd()
$name = 'nanashi'; if ($t -match '#[ ]+(w[0-9]+-[A-Za-z0-9._-]+?)(\.md)?[\r\n ]') { $name = $Matches[1] }
$kr = ''; if ($t -match 'KIROKU=([^\r\n]+)') { $kr = $Matches[1].Trim() }
$s0 = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()
if ($kr) { [IO.File]::AppendAllText($kr, ('hajime' + "`t" + $name + "`t" + $s0 + "`n")) }
if ($t -match 'NEMURU=([0-9]+)') { Start-Sleep -Seconds ([int]$Matches[1]) }
$ErrorActionPreference = 'Continue'
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
$here = (Get-Location).Path
if ($t -match 'own clone of koushu-handan: ([^ ]+?) \(') { $here = $Matches[1] }
[void](New-Item -ItemType Directory -Force -Path (Join-Path $here 'kawari'))
[IO.File]::WriteAllText((Join-Path $here ('kawari\' + $name + '.txt')), ($name + ' ' + $env:KAKARI_ME + "`n"))
& git.exe @gc -C $here sparse-checkout add kawari 2>$null | Out-Null
& git.exe @gc -C $here add -A 2>&1 | Out-Null
& git.exe @gc -C $here commit -q -m ('tameshi ' + $name) 2>&1 | Out-Null
$ok = $false
for ($i = 1; $i -le 30 -and -not $ok; $i++) {
  & git.exe @gc -C $here pull -q --rebase origin main 2>&1 | Out-Null
  & git.exe @gc -C $here push -q origin HEAD:main 2>&1 | Out-Null
  if ($LASTEXITCODE -eq 0) { $ok = $true } else { Start-Sleep -Milliseconds (200 + (Get-Random -Maximum 800)) }
}
$s1 = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()
if ($kr) { [IO.File]::AppendAllText($kr, ('owari' + "`t" + $name + "`t" + $s1 + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`n")) }
[Console]::Out.WriteLine('tameshi1340 ' + $name + ' push ' + $(if ($ok) { 'ok' } else { 'NG' }))
[Console]::Out.WriteLine('MARK: OWARI')
exit 0
'@
[IO.File]::WriteAllText($helper, $hTxt, $U8)
# state.json を読む gh の代わり（一代目・三代目の見た刻は 0 と答える）
[IO.File]::WriteAllText($mitaGh, ('[Console]::Out.WriteLine("0`t0"); exit 0' + "`n"), $U8)
# 仮の小さな倉：tane → bare（toi.git）→ 二代目の clone
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
$tane = Join-Path $base 'tane'; [void](New-Item -ItemType Directory -Force -Path (Join-Path $tane 'tools'))
[IO.File]::WriteAllText((Join-Path $tane 'ver.txt'), "1`n", $U8); [IO.File]::WriteAllText((Join-Path $tane 'tools\t.js'), "module.exports = 1;`n", $U8)
$ErrorActionPreference = 'Continue'
& git.exe @gc -C $tane init -q -b main; & git.exe @gc -C $tane add -A; & git.exe @gc -C $tane commit -q -m tane
& git.exe @gc clone -q --bare $tane $Toi
& git.exe @gc clone -q $Toi $Cl
& git.exe -C $Cl config user.name tameshi; & git.exe -C $Cl config user.email tameshi@example.invalid; & git.exe -C $Cl config core.autocrlf false; & git.exe -C $Cl config core.hooksPath .githooks
$ErrorActionPreference = 'Stop'
# 二代目の Root：今の字の写し
$utsusu = @('nidaime-shigoto.ps1', 'nidaime-iki.ps1', 'sagyouba.ps1', 'hataraki-dai.ps1', 'kakari.js', 'kami-in.js', 'kami-matsu.js', 'kensan.js', 'omosa-kazoe.js', 'push-mine.ps1', 'kimari.json', 'hataraki-dai.json')
$nai = @()
foreach ($n in $utsusu) { $f = Join-Path $Hon $n; if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R $n) } else { $nai += $n } }
foreach ($must in 'nidaime-shigoto.ps1', 'kakari.js', 'kami-in.js', 'sagyouba.ps1') { if ($nai -contains $must) { Write-Output ('NG  今の字に ' + $must + ' が無い'); exit 1 } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
$sg = Join-Path $R 'sagyouba.ps1'; $sgT = [IO.File]::ReadAllText($sg, $U8).Replace('Local\NidaimeSagyouba', ('Local\tameshi1340-sgb-' + $PID)).Replace('Local\ClaudeGitPushGate', ('Local\tameshi1340-push-' + $PID)); [IO.File]::WriteAllText($sg, $sgT, $U8)
$pm = Join-Path $R 'push-mine.ps1'; if (Test-Path -LiteralPath $pm) { $pmT = [IO.File]::ReadAllText($pm, $U8).Replace('Local\ClaudeGitPushGate', ('Local\tameshi1340-push-' + $PID)); [IO.File]::WriteAllText($pm, $pmT, $U8) }
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Hon ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
if ($Shigoto) { Copy-Item -LiteralPath $Shigoto -Destination (Join-Path $R 'nidaime-shigoto.ps1') -Force }
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), ('tsugi=' + $Tsugi), $U8)
$sha8 = @(foreach ($n in 'nidaime-shigoto.ps1', 'kakari.js', 'kami-in.js', 'sagyouba.ps1') { $n + ' ' + (Get-FileHash -LiteralPath (Join-Path $R $n) -Algorithm SHA256).Hash.ToLower().Substring(0, 8) })
$kakushi = ($base -replace [regex]::Escape($env:USERPROFILE), '<home>')
if ($Junbi) {
  Write-Output ('JUNBI  紙 ' + $papers.Count + ' 枚（一枚 ' + $nemuru + ' 秒）・写しの列 ' + (Test-Path (Join-Path $St 'narabi\narabi.json')) + '・Root の写し ' + ($utsusu.Count - $nai.Count) + ' 本（無い ' + $(if ($nai.Count) { $nai -join ' ' } else { 'なし' }) + '）・仮の倉 ' + (Test-Path (Join-Path $Cl '.git')) + '・にせの手伝い ' + (Test-Path $helper) + '｜字 ' + ($sha8 -join '・') + '  （' + $kakushi + '）')
  exit 0
}
function Start-Nidaime {
  $env:KAMI_IN_STORE = $St
  $env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
  $env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi1340-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
  $env:NIDAIME_FAKE_IKI_SEC = '5'; $env:NIDAIME_FAKE_MITA_GH = $mitaGh
  $env:NIDAIME_SGB_CLONE = $Cl; $env:NIDAIME_SGB_BASE = $Wt
  Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
  Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $helper, '-SkipRole',
         '-RunMaxSec', $RunMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', ($nemuru + 300), '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 5)
  $q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
  $null = $p.Handle
  return $p
}
function Get-KekkaN { return @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $papers -contains $_.Name }).Count }
$t0 = Get-Date; $t0ms = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()
$proc = Start-Nidaime; $kaisu = 1; $nextAt = Get-Date
$akiMin = $null; $akiMinUgoku = 0   # 分け 19
$tAms = -1   # 分け 25：途中で紙を足した刻（ms）
while ($true) {
  if ($Tsuika -gt 0 -and $tAms -lt 0 -and ((Get-Date) - $t0).TotalSeconds -ge $TsuikaByou) {
    $tAms = [DateTimeOffset]::Now.ToUnixTimeMilliseconds(); foreach ($p in @($papers | Select-Object -Skip $Kami)) { Put-Kami $p }
  }
  $alive = ($proc -and -not $proc.HasExited)
  if (-not $alive) {
    if ($proc) { $proc = $null; $nextAt = (Get-Date).AddSeconds(3) }
    if ((Get-KekkaN) -lt $mokuhyou -and ((Get-Date) - $t0).TotalSeconds -lt $Kagiri -and (Get-Date) -ge $nextAt) { $proc = Start-Nidaime; $kaisu++; $alive = $true }
  }
  if (-not $alive -and ((Get-KekkaN) -ge $mokuhyou -and ($Tsuika -le 0 -or $tAms -ge 0) -or ((Get-Date) - $t0).TotalSeconds -ge $Kagiri)) { break }
  if ($Kuu -gt 0) {   # 分け 19：空き＝Aki − Kuu × 動いている手伝い（kiroku の hajime − owari）。0 の下へは行かせない
    $kr = @(); try { $kr = @([IO.File]::ReadAllLines($kiroku, $U8)) } catch {}
    $ugoku = @($kr | Where-Object { $_ -like "hajime`t*" }).Count - @($kr | Where-Object { $_ -like "owari`t*" }).Count
    $akiNow = [Math]::Max(0, $Aki - $Kuu * $ugoku)
    try { [IO.File]::WriteAllText($fakeFree, [string]$akiNow, $U8) } catch {}
    if ($null -eq $akiMin -or $akiNow -lt $akiMin) { $akiMin = $akiNow; $akiMinUgoku = $ugoku }
  }
  Start-Sleep -Milliseconds 500
}
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
# 測る
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
$sumi = @($ll | ForEach-Object { if ($_ -match 'pool: worker [0-9]+ ended: sumi (w9340-sorou-[0-9]+\.md)') { $Matches[1] } })
$upto = @($ll | Where-Object { $_ -match 'pool: [0-9]+ paper\(s\) waiting, up to [0-9]+ at once' } | Select-Object -First 1)
$okita = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ started' }).Count   # 分け 17：起こした働き手の数
$nashi = @($ll | Where-Object { $_ -match 'pool: no paper waiting' }).Count
$yasN = @($ll | Where-Object { $_ -match 'pool: yasumi' }).Count   # 分け 26：休みで紙を取らなかった回りの数
$mati = @($ll | Where-Object { $_ -match 'pool: free [0-9]+ MB under' }).Count   # 分け 19：空きが線の下で次を待った・絞った行
$nijuu = @($sumi | Group-Object | Where-Object { $_.Count -gt 1 }).Count
$uniq = @($sumi | Select-Object -Unique).Count
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $papers -contains $_.Name })
$ErrorActionPreference = 'Continue'
$mainFiles = @(& git.exe -C $Toi ls-tree --name-only main kawari/ 2>$null | ForEach-Object { ($_ -replace '^kawari/', '') -replace '\.txt$', '' })
$ErrorActionPreference = 'Stop'
$ushina = @($sumi | Select-Object -Unique | Where-Object { $mainFiles -notcontains ($_ -replace '\.md$', '') }).Count
# にせの手伝いの始めと終わり：同時に動いた一番多い数・一枚の秒
$ev = @(); $ha = @{}; $dur = @()
foreach ($ln in @([IO.File]::ReadAllLines($kiroku, $U8))) {
  $c = $ln -split "`t"; if ($c.Count -lt 3) { continue }
  $ms = [long]$c[2]
  if ($c[0] -eq 'hajime') { $ev += ,@($ms, 1); $ha[$c[1]] = $ms } elseif ($c[0] -eq 'owari') { $ev += ,@($ms, -1); if ($ha.ContainsKey($c[1])) { $dur += (($ms - $ha[$c[1]]) / 1000.0) } }
}
$cur = 0; $maxAt = 0; $sorouMs = -1
foreach ($e in @($ev | Sort-Object { $_[0] }, { $_[1] })) { $cur += $e[1]; if ($cur -gt $maxAt) { $maxAt = $cur }; if ($sorouMs -lt 0 -and $cur -ge $Kami) { $sorouMs = $e[0] } }
$haj = @($ev | Where-Object { $_[1] -eq 1 } | ForEach-Object { $_[0] } | Sort-Object)
$sorou = $(if ($sorouMs -ge 0) { [string][Math]::Round(($sorouMs - $t0ms) / 1000.0, 1) + ' 秒（一人目から ' + [Math]::Round(($sorouMs - $haj[0]) / 1000.0, 1) + ' 秒）' } else { 'そろわなかった' })
$aida = $(if ($haj.Count -ge 2) { @(for ($i = 1; $i -lt $haj.Count; $i++) { [Math]::Round(($haj[$i] - $haj[$i - 1]) / 1000.0, 1) }) -join ',' } else { '' })
$avg = $(if ($dur.Count) { [Math]::Round(($dur | Measure-Object -Average).Average, 1) } else { 0 })
$longest = $(if ($dur.Count) { [Math]::Round(($dur | Measure-Object -Maximum).Maximum, 1) } else { 0 })
# 分け 29：取れる紙が在るのに空いていた人（回り手の log の秒ごと）。空き＝min(まだどの働き手も受け持っていない紙, 一度に起こせる数 − 走っている働き手)
#   働き手は一本で紙を一枚取る。起きてまだ取っていない働き手はもう一枚を受け持つので、受け持っていない紙＝紙 − 起こした働き手の計（取った数で引かない）
$capN = 0; $aliveN = 0; $takenN = 0; $startN = 0; $akiEv = @()
foreach ($ln in $ll) {
  if ($ln -notmatch '^([0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}) (.*)$') { continue }
  $ts = [DateTime]::ParseExact($Matches[1], 'yyyy-MM-dd HH:mm:ss', $null); $m = $Matches[2]
  if ($m -match 'pool: [0-9]+ paper\(s\) waiting, up to ([0-9]+) at once') { $capN = [int]$Matches[1] }
  elseif ($m -match 'pool: worker [0-9]+ (ended well: one more|fell \([a-z-]+\)): ([0-9]+) at once from now') { $capN = [int]$Matches[2] }
  elseif ($m -match 'pool: worker [0-9]+ started') { $aliveN++; $startN++ }
  elseif ($m -match 'pool: worker [0-9]+ ended: ') { $aliveN = [Math]::Max(0, $aliveN - 1) }
  elseif ($m -match '^\[s[0-9]+\] take w9340-sorou-') { $takenN++ }
  $akiEv += ,@($ts, [Math]::Max(0, [Math]::Min($Kami - [Math]::Max($takenN, $startN), $capN - $aliveN)))
}
$akiHitoByou = 0; $akiMax = 0; $akiByou = 0
for ($i = 0; $i -lt $akiEv.Count - 1; $i++) {
  $d = ($akiEv[$i + 1][0] - $akiEv[$i][0]).TotalSeconds; $v = $akiEv[$i][1]
  $akiHitoByou += $v * $d; if ($v -gt 0) { $akiByou += $d }; if ($v -gt $akiMax) { $akiMax = $v }
}
$akiLine = '・空いていた人（取れる紙が在るのに）人秒 ' + [Math]::Round($akiHitoByou, 0) + '・その秒 ' + [Math]::Round($akiByou, 0) + '・一番多い ' + $akiMax + ' 人' +
  $(if ($Haya -gt 0) { '・早回し ' + $Haya + ' 倍（本物の刻に直して 人分 ' + [Math]::Round($akiHitoByou * $Haya / 60.0, 1) + '・その分 ' + [Math]::Round($akiByou * $Haya / 60.0, 1) + '）' } else { '' })
$ok = ($uniq -eq $Zen -and $nijuu -eq 0 -and $ushina -eq 0 -and $kekka.Count -eq $Zen)
# 分け 25：足した刻に動いていた手伝い（$tsuMae）と、足した後で最初の一人が終わるまでに起きた手伝い（$tsuOki）。空いている人の分＝上限 − 動いていた数
$tsuKa = ''
if ($Tsuika -gt 0) {
  $cap = 0; if ($upto -and $upto[0] -match 'max ([0-9]+)') { $cap = [int]$Matches[1] }
  $tsuMae = 0; $tsuOki = 0; $tsuHaj = @(); $owA = [long]::MaxValue
  foreach ($e in $ev) { if ($e[1] -eq -1 -and $tAms -ge 0 -and $e[0] -ge $tAms -and $e[0] -lt $owA) { $owA = $e[0] } }
  foreach ($e in $ev) { if ($tAms -lt 0) { break }; if ($e[0] -lt $tAms) { $tsuMae += $e[1] } elseif ($e[1] -eq 1 -and $e[0] -lt $owA) { $tsuOki++; $tsuHaj += [Math]::Round(($e[0] - $tAms) / 1000.0, 1) } }
  $tsuAki = [Math]::Max(0, $cap - $tsuMae); $tsuHazu = [Math]::Min($tsuAki, $Tsuika)
  $okTsu = ($tAms -ge 0 -and $cap -gt 0 -and $tsuOki -eq $tsuHazu -and $maxAt -le $cap)
  $ok = $ok -and $okTsu
  $tsuKa = '｜途中で足した紙 ' + $Tsuika + ' 枚（頭から ' + $TsuikaByou + ' 秒）・その時動いていた ' + $tsuMae + '・上限 ' + $cap + '・空き ' + $tsuAki + '・起きるはず ' + $tsuHazu + '・最初の一人が終わるまでに起きた ' + $tsuOki + '（足してからの秒 ' + ($tsuHaj -join ',') + '）・一番多い ' + $maxAt + ' が上限以下 ' + ($maxAt -le $cap) + '・判定 ' + $(if ($okTsu) { 'OK' } else { 'NG' })
}
if ($Kami -eq 0 -and $okita -ne 0) { $ok = $false }   # 分け 17：取れる紙が0枚なら一人も起きないのが合格
if ($Aki -lt 1500) { $ok = ($okita -eq 0 -and $kekka.Count -eq 0 -and $maxAt -eq 0) }   # 分け 20：空き 1.5GB 未満なら紙が在っても一人も起きないのが合格
if ($Yasumi) { $ok = ($okita -eq 0 -and $kekka.Count -eq 0 -and $maxAt -eq 0 -and $yasN -gt 0) }   # 分け 26：休みの合図が入っていれば紙が在っても一人も起きないのが合格（休みの行が出た事も見る）
# 分け 23：もう一台が先に取った紙は取らず（済み・kekka に出ない）、残りの取れる紙を全部済ませたら合格。hoka と読んだ行が一つも無ければ当たっていないので NG
$hokaTotta = @($sumi | Where-Object { $hokaP -contains $_ } | Select-Object -Unique).Count
$hokaYonda = @($ll | Where-Object { $_ -match 'kami-in toru (w9340-sorou-[0-9]+\.md) .*"hoka"' }).Count
$hokaNoSaki = @($ll | Where-Object { $_ -match '\] take (w9340-sorou-[0-9]+\.md)' -and $hokaP -notcontains $Matches[1] }).Count
if ($hokaP.Count) { $ok = ($uniq -eq $mokuhyou -and $nijuu -eq 0 -and $ushina -eq 0 -and $kekka.Count -eq $mokuhyou -and $hokaTotta -eq 0 -and $hokaYonda -ge 1) }
$line = '紙 ' + $Kami + ' 枚（一枚 ' + $nemuru + ' 秒）・済み ' + $uniq + '・kekka ' + $kekka.Count + '・二重に取った紙 ' + $nijuu + '・失った変更 ' + $ushina + '（main の kawari ' + $mainFiles.Count + '）' +
  '・同時に動いた手伝い 一番多い ' + $maxAt + '・' + $Kami + '人そろうまで ' + $sorou + '・起きた間の秒 ' + $aida + '・tsugi ' + $Tsugi + '・一枚の秒 平均 ' + $avg + '・一番長い ' + $longest + '・回りを起こした回数 ' + $kaisu +
  '・回りの頭 ' + $(if ($upto) { ($upto[0] -replace '^.*pool: ', '') } else { '無い' }) + '・起こした働き手 ' + $okita + '・no paper waiting ' + $nashi + '・空き ' + $Aki + ' MB・休み ' + $(if ($Yasumi) { 'on（pool: yasumi ' + $yasN + ' 回）' } else { 'off' }) + $(if ($Kuu -gt 0) { '・一人 ' + $Kuu + ' MB・空きの一番低い ' + $akiMin + ' MB（動いていた手伝い ' + $akiMinUgoku + '）・空きで待った行 ' + $mati } else { '' }) + $(if ($hokaP.Count) { '・もう一台の紙 ' + $hokaP.Count + '（取った ' + $hokaTotta + '・hoka と読んだ ' + $hokaYonda + '・その後に取った取れる紙 ' + $hokaNoSaki + '）' } else { '' }) + $tsuKa + $akiLine + '｜字 ' + ($sha8 -join '・')
Write-Output ((@('NG', 'OK')[[int]$ok]) + '  ' + $line + '  （全部で ' + $sec + ' 秒・' + $kakushi + '）')
if ($ok) { exit 0 } else { exit 1 }
