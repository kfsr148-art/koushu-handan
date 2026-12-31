# 紙 2008：二代目の回し手（Run-Pool）を写しの家で一回まわし、人数の数を取る（w1945-haru/tameshi/tameshi23-too.ps1 の形を一台にした物）。
#   -Shigoto に回す nidaime-shigoto.ps1（直した後の ato/ の字か、直す前の元の字）を渡す。ほかの字は main に在る今の物
#   （nidaime-iki.ps1 は w1993-matome/ato・sagyouba.ps1 / hataraki-dai.ps1 / kami-in.js は w1945-haru/ato・kakari.js は w1824-ireru/moto）。
#   偽の claude（ninzu12-claude.ps1）は NEMURU 秒眠ってから作業場に変更を一つ作り、仮の倉の main へ押す。OTOSU=1 の紙は一度目だけ働き手を落とす。
#   本物の紙・枝・列・claude・clone・gh・ntfy・錠は使わない（錠の名は全部試しの名に替える）。写しの家は %TEMP% の下に作り、消さない。
#   見る事：12 人に届くまでの秒・同時に働いた一番多い人数・二重に取った紙・失われた変更・no-time の数・減って戻ったか・24 枚が終わるまでの秒。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File ninzu12.ps1 -Shigoto <道> -Tag <名> [-Kami 24] [-Nemuru 3] [-RunMax 120] [-Otosu 0] [-Usual 0] [-WaitSec 45]
param(
  [Parameter(Mandatory = $true)][string]$Shigoto,
  [string]$Tag = 'x',
  [int]$Kami = 24,
  [int]$Nemuru = 3,
  [int]$RunMax = 120,
  [int]$Otosu = 0,        # 一度目に落ちる紙の数（頭から 2・5・8 枚目…）
  [int]$Usual = 0,        # >0：いつもの長さ（秒）を NIDAIME_USUAL_SEC で決める（no-time の試し）
  [int]$WaitSec = 45,
  [int]$IkiSec = 60,      # 生きた印の伸ばし（kakari nobasu）と途中の息の間（秒）
  [string]$Kekka = '',    # 在れば結果の行をここへ足す（UTF-8）
  [string]$IeMoto = '',   # 枠 1250 足し2：在れば、入れた後の写しの家（一代目・ireru30-ninzu.sh の「家：」）の頭のファイルを全部 Root に写して回す（-Shigoto は使わない）
  [int]$Mezasu = 12,      # 届くのを見る人数（一代目は 4）
  [int]$Yuzuru = 5,       # -IeMoto の時、hataraki-dai.json の yuzuruSec をこの秒に縮める（600 秒は試しには長い）
  [string]$Miru = ''      # 在れば、回さずに、その写しの家（前に回した %TEMP%\w2008-ninzu12-<Tag>-*）の記録から数だけ拾う（-Tag・-Kami などは回した時と同じ値を渡す）
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent (Split-Path -Parent $here)
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = $(if ($Miru) { $Miru } else { Join-Path $env:TEMP ('w2008-ninzu12-' + $Tag + '-' + (Get-Date -Format 'HHmmss') + '-' + $PID) })
$B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'; $Toi = Join-Path $base 'toi.git'
$Ot = Join-Path $base 'otosu'
$fakeFree = Join-Path $base 'free.txt'
$papers = @(1..$Kami | ForEach-Object { 'w9208-ninzu-' + $_.ToString('00') + '.md' })
$otosuSet = @(); for ($i = 0; $i -lt $Otosu; $i++) { $otosuSet += $papers[2 + 3 * $i] }
$R = Join-Path $base 'root'
if ($Miru) { $owari = $true; $t0 = Get-Date } else {
foreach ($d in (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr, $Ot) { [void](New-Item -ItemType Directory -Force -Path $d) }
[IO.File]::WriteAllText($fakeFree, '20000', $U8)
foreach ($p in $papers) {
  $tx = '# ' + $p + "`n`n" + 'NEMURU=' + $Nemuru + "`n"
  if ($otosuSet -contains $p) { $tx += "OTOSU=1`n" }
  [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $p)), $tx, $U8)
}
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
$tane = Join-Path $base 'tane'; [void](New-Item -ItemType Directory -Force -Path (Join-Path $tane 'tools'))
[IO.File]::WriteAllText((Join-Path $tane 'ver.txt'), "1`n", $U8); [IO.File]::WriteAllText((Join-Path $tane 'tools\t.js'), "module.exports = 1;`n", $U8)
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
$ErrorActionPreference = 'Continue'
& git.exe @gc -C $tane init -q -b main; & git.exe @gc -C $tane add -A; & git.exe @gc -C $tane commit -q -m tane
& git.exe @gc clone -q --bare $tane $Toi
$ErrorActionPreference = 'Stop'
$R = Join-Path $base 'root'; $Cl = Join-Path $base 'clone\koushu-handan'; $Wt = Join-Path $base 'wt'
foreach ($d in $R, (Join-Path $R 'iki'), $Wt, (Split-Path -Parent $Cl)) { [void](New-Item -ItemType Directory -Force -Path $d) }
Copy-Item -LiteralPath $Shigoto -Destination (Join-Path $R 'nidaime-shigoto.ps1')
Copy-Item -LiteralPath (Join-Path $top 'w1993-matome\ato\nidaime-iki.ps1') -Destination (Join-Path $R 'nidaime-iki.ps1')
foreach ($n in 'sagyouba.ps1', 'hataraki-dai.ps1', 'kami-in.js', 'omosa-kazoe.js') { Copy-Item -LiteralPath (Join-Path $top ('w1945-haru\ato\' + $n)) -Destination (Join-Path $R $n) }
Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
$sg = Join-Path $R 'sagyouba.ps1'; $sgT = [IO.File]::ReadAllText($sg, $U8).Replace('Local\NidaimeSagyouba', ('Local\w2008-sgb-' + $PID)).Replace('Local\ClaudeGitPushGate', ('Local\w2008-push-' + $PID)); [IO.File]::WriteAllText($sg, $sgT, $U8)
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
if ($IeMoto) {
  foreach ($f in @(Get-ChildItem -LiteralPath $IeMoto -File)) { if ($f.Name -notlike 'ireru*.log') { Copy-Item -LiteralPath $f.FullName -Destination (Join-Path $R $f.Name) -Force } }
  $sgT = [IO.File]::ReadAllText($sg, $U8).Replace('Local\NidaimeSagyouba', ('Local\w2008-sgb-' + $PID)).Replace('Local\ClaudeGitPushGate', ('Local\w2008-push-' + $PID)); [IO.File]::WriteAllText($sg, $sgT, $U8)
  $hj = Join-Path $R 'hataraki-dai.json'; $hjT = [IO.File]::ReadAllText($hj, $U8) -replace '"yuzuruSec":\s*[0-9]+', ('"yuzuruSec": ' + $Yuzuru); [IO.File]::WriteAllText($hj, $hjT, $U8)
  [IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'first', $U8)
}
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
$ErrorActionPreference = 'Continue'
& git.exe @gc clone -q $Toi $Cl
& git.exe -C $Cl config user.name tameshi; & git.exe -C $Cl config user.email tameshi@example.invalid; & git.exe -C $Cl config core.autocrlf false
$ErrorActionPreference = 'Stop'
$env:KAMI_IN_STORE = $St; $env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'w2008-ninzu-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
$env:NIDAIME_FAKE_IKI_SEC = [string]$IkiSec
$env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = (Join-Path $base 'mita-calls.txt'); $env:TAMESHI_MITA_MODE = 'ima'
$env:NIDAIME_SGB_CLONE = $Cl; $env:NIDAIME_SGB_BASE = $Wt
$env:TAMESHI_OTOSU_DIR = $Ot
if ($Usual -gt 0) { $env:NIDAIME_USUAL_SEC = [string]$Usual } else { Remove-Item Env:\NIDAIME_USUAL_SEC -ErrorAction SilentlyContinue }
$env:NIDAIME_FAKE_BOOT = (Get-Date).AddDays(-1).ToString('yyyy-MM-dd HH:mm:ss')   # w2008: 落ちた働き手の錠を次の働き手が見る時の起動の刻（CIM を読まない・混んだ機で 10 秒の切りに当たって cim-cut で回りが止まった・B の一回目）
Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
$claude = Join-Path $here 'ninzu12-claude.ps1'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
       '-RunMaxSec', $RunMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 120, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 5)
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
$owari = $p.WaitForExit($WaitSec * 1000)
# 回し手が終わった後も、その回の働き手（自分の 70 分を持つ）が走っていれば、残りの秒まで待つ
$lkAlive = { @(Get-ChildItem -LiteralPath $R -Filter 'nidaime-slot-*.lock' -File -ErrorAction SilentlyContinue | Where-Object { $o = ''; try { $o = ([IO.File]::ReadAllText($_.FullName)).Trim() } catch {}; $o -match '^[0-9]+$' -and (Get-Process -Id ([int]$o) -ErrorAction SilentlyContinue) }).Count }
while ($owari -and (& $lkAlive) -gt 0 -and ((Get-Date) - $t0).TotalSeconds -lt $WaitSec) { Start-Sleep -Milliseconds 300 }
}   # -Miru でない時だけ回す
$lkAlive = { @(Get-ChildItem -LiteralPath $R -Filter 'nidaime-slot-*.lock' -File -ErrorAction SilentlyContinue | Where-Object { $o = ''; try { $o = ([IO.File]::ReadAllText($_.FullName)).Trim() } catch {}; $o -match '^[0-9]+$' -and (Get-Process -Id ([int]$o) -ErrorAction SilentlyContinue) }).Count }
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$alive = & $lkAlive
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$ll = @($log -split "`r?`n")
function Get-T([string]$l) { if ($l -match '^([0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})') { return [datetime]::ParseExact($Matches[1], 'yyyy-MM-dd HH:mm:ss', $null) }; return $null }
$head = @($ll | Where-Object { $_ -match 'pool: [0-9]+ paper\(s\) waiting, up to' } | Select-Object -First 1)
$tHead = $(if ($head) { Get-T $head[0] } else { $null })
$st = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ started \(pid [0-9]+, ([0-9]+) running' })
$maxAt = 0; $t12 = $null
foreach ($l in $st) { if ($l -match ', ([0-9]+) running') { $c = [int]$Matches[1]; if ($c -gt $maxAt) { $maxAt = $c }; if ($c -ge $Mezasu -and $null -eq $t12) { $t12 = Get-T $l } } }
$to12 = $(if ($t12 -and $tHead) { [int]($t12 - $tHead).TotalSeconds } else { 'とどかない' })
# w2008: 済みは働き手自身の「[sN] sumi」の行で数える（回し手が先に終わると「ended: sumi」の行が書かれない）
$sumi = @($ll | ForEach-Object { if ($_ -match '\] sumi (w9208-ninzu-[0-9]+\.md)') { $Matches[1] } })
$nijuu = @($sumi | Group-Object | Where-Object { $_.Count -gt 1 }).Count
$died = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ ended: died' }).Count
$noTime = @($ll | Where-Object { $_ -match 'no time: ' }).Count
$fell = @($ll | Where-Object { $_ -match 'pool: worker [0-9]+ fell \(' })
$upL = @($ll | Where-Object { $_ -match 'ended well: one more' }).Count
$launched = $st.Count
# 落ちた後に同時に働いた一番多い人数（戻ったか）
$afterMax = 0
if ($fell.Count) { $lastFell = [Array]::LastIndexOf($ll, $fell[-1]); for ($i = $lastFell + 1; $i -lt $ll.Count; $i++) { if ($ll[$i] -match 'started \(pid [0-9]+, ([0-9]+) running') { $c = [int]$Matches[1]; if ($c -gt $afterMax) { $afterMax = $c } } } }
# w2008: $Kekka（引数）と名がぶつからないように $kekkaF（PowerShell は名の大小を分けない）
$kekkaF = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $papers -contains $_.Name })
$ErrorActionPreference = 'Continue'
$mainFiles = @(& git.exe -C $Toi ls-tree --name-only main kawari/ 2>$null | ForEach-Object { ($_ -replace '^kawari/', '') -replace '\.txt$', '' })
$ErrorActionPreference = 'Stop'
$uniq = @($sumi | Select-Object -Unique)
$ushina = @($uniq | Where-Object { $mainFiles -notcontains ($_ -replace '\.md$', '') }).Count
$doneLine = @($ll | Where-Object { $_ -match 'pool: done' } | Select-Object -Last 1)
$owariT = $null; foreach ($l in $ll) { if ($l -match 'ended: sumi') { $owariT = Get-T $l } }
$owariSec = $(if ($owariT -and $tHead) { [int]($owariT - $tHead).TotalSeconds } else { '-' })
$ok = ($uniq.Count -eq $Kami -and $nijuu -eq 0 -and $ushina -eq 0 -and $kekkaF.Count -eq $Kami)
$line = $Tag + '｜紙 ' + $Kami + '（NEMURU ' + $Nemuru + '・RunMax ' + $RunMax + '・落とす ' + $Otosu + '・usual ' + $Usual + '）・済み ' + $uniq.Count + '・kekka ' + $kekkaF.Count +
  '・' + $Mezasu + ' 人に届くまで ' + $to12 + ' 秒・同時の一番 ' + $maxAt + '・起こした ' + $launched + '・二重に取った紙 ' + $nijuu + '・失われた変更 ' + $ushina + '（main の kawari ' + $mainFiles.Count + '）' +
  '・no-time ' + $noTime + '・died ' + $died + '・減った ' + $fell.Count + '・戻した ' + $upL + '・落ちた後の同時の一番 ' + $afterMax +
  '・最後の sumi まで ' + $owariSec + ' 秒・回し手 ' + $(if ($owari) { '終わった' } else { 'まだ走る' }) + '・走っている働き手 ' + $alive + '・' + $sec + ' 秒'
$out = @(((@('NG', 'OK')[[int]$ok]) + ' ' + $line))
if ($doneLine) { $out += ('  ' + ($doneLine[0] -replace '^.*pool: ', 'pool: ')) }
$out += ('  家：' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>'))
$out | ForEach-Object { Write-Output $_ }
if ($Kekka) { [IO.File]::AppendAllText($Kekka, (($out -join "`n") + "`n"), $U8) }
if ($ok) { exit 0 } else { exit 1 }
