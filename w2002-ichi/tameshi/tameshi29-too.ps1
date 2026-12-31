# 紙 2002：一代目（ireru29 で入れた家の字・4 人）と二代目（今の二代目の字・12 人）の回りを、同じ紙の列・同じ係の置き場・同じ仮の倉で同時に回す
#   （w1945-haru/tameshi/tameshi23-too.ps1 の形）。本物の紙・枝・列・claude・clone・gh・錠は使わない（錠の名は全部試しの名に替える）。
#   一代目の Root：ireru28 の後の家の写し（w1988-ichi/ato の四つ・w1923-ichi/dai-ichidai.json）に ireru29.ps1 -Src で入れた物。
#     試しの間だけ hataraki-dai.json の yuzuruSec を -Yuzuru（既定 20 秒）に縮める（本物は 600）。
#   二代目の Root：この台の ~/.claude の今の字の写し（読むだけ）。hataraki-dai.json は置かない（既定の 12 人・yuzuruSec 0）。
#   予定表の代わり：回りが終わったら 3 秒おいて同じ台の回りをまた起こす（本物は 3 分おき）。紙が全部済むか -Kagiri 秒で止める。
#   偽の claude（w1945-haru/tameshi/tameshi23-claude.ps1）は NEMURU 秒眠ってから作業場に変更を一つ作り、仮の倉の main へ押す。
#   回（-Kai）：
#     juuroku  紙 16 枚・二代目 12＋一代目 4 が同時（NEMURU 90）。見る：16 枚とも済む・二重 0・失った変更 0・一代目は二代目が埋まってから取る
#     aki      紙 6 枚・二台同時（NEMURU 30）。二代目に空きが在る：一代目は 1 枚も取らずに待つ
#     tomari   紙 4 枚・二代目は起こさない（止まっている）。一代目が yuzuruSec 待った後に 4 枚とも取る
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi29-too.ps1 -Kai <juuroku|aki|tomari> [-Yuzuru 20] [-Kagiri 600]
param(
  [Parameter(Mandatory = $true)][ValidateSet('juuroku', 'aki', 'tomari')][string]$Kai,
  [int]$Yuzuru = 20,
  [int]$Kagiri = 600,
  [int]$RunMax = 420,
  [string]$Hon = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent (Split-Path -Parent $here)
$U8 = New-Object System.Text.UTF8Encoding($false)
$L1 = [Text.Encoding]::GetEncoding(28591)   # 一バイトを一字に写す
$conf = @{ juuroku = @{ kami = 16; nemuru = 90; dais = @('nidaime', 'ichidai') }; aki = @{ kami = 6; nemuru = 30; dais = @('nidaime', 'ichidai') }; tomari = @{ kami = 4; nemuru = 20; dais = @('ichidai') } }[$Kai]
$NINZU = @{ nidaime = 12; ichidai = 4 }   # （$n と同じ名にしない：PowerShell は名の大小を分けない）
$base = Join-Path $env:TEMP ('tameshi2002-' + $Kai + '-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'; $Toi = Join-Path $base 'toi.git'
$fakeFree = Join-Path $base 'free.txt'
$papers = @(1..$conf.kami | ForEach-Object { 'w9452-' + $Kai + '-' + $_.ToString('00') + '.md' })
foreach ($d in (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $B 'iki-ichidai'), (Join-Path $St 'narabi'), $Kd, $Nr) { [void](New-Item -ItemType Directory -Force -Path $d) }
[IO.File]::WriteAllText($fakeFree, '20000', $U8)
foreach ($p in $papers) { [IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $p)), ('# ' + $p + "`n`n" + 'NEMURU=' + $conf.nemuru + "`n"), $U8) }
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
# 元の字（LF）：作業の木に在ればそれ、無ければ HEAD の字
function Get-Moto([string]$rel) {
  $f = Join-Path $top ($rel -replace '/', '\')
  if (Test-Path -LiteralPath $f) { return $L1.GetString([IO.File]::ReadAllBytes($f)).Replace("`r", '') }
  $tf = Join-Path $base ('blob-' + [guid]::NewGuid().ToString('N').Substring(0, 8))   # バイトのまま取る（5.1 の native の出は ANSI で読まれるため）
  $gp = Start-Process -FilePath 'git.exe' -ArgumentList @('-C', ('"' + $top + '"'), 'show', ('HEAD:' + $rel)) -NoNewWindow -Wait -PassThru -RedirectStandardOutput $tf
  if ($gp.ExitCode -ne 0) { throw ('git show HEAD:' + $rel + ' exit ' + $gp.ExitCode) }
  return $L1.GetString([IO.File]::ReadAllBytes($tf)).Replace("`r", '')
}
function Put-Moto([string]$rel, [string]$to, [switch]$Crlf) { $t = Get-Moto $rel; if ($Crlf) { $t = $t.Replace("`n", "`r`n") }; New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) | Out-Null; [IO.File]::WriteAllBytes($to, $L1.GetBytes($t)) }   # バイトのまま（BOM も残す）
# 仮の小さな倉：tane → bare（toi.git）→ 台ごとの clone
$tane = Join-Path $base 'tane'; [void](New-Item -ItemType Directory -Force -Path (Join-Path $tane 'tools'))
[IO.File]::WriteAllText((Join-Path $tane 'ver.txt'), "1`n", $U8); [IO.File]::WriteAllText((Join-Path $tane 'tools\t.js'), "module.exports = 1;`n", $U8)
$ErrorActionPreference = 'Continue'
& git.exe @gc -C $tane init -q -b main; & git.exe @gc -C $tane add -A; & git.exe @gc -C $tane commit -q -m tane
& git.exe @gc clone -q --bare $tane $Toi
$ErrorActionPreference = 'Stop'
$roots = @{}
$ireruOut = ''
foreach ($dai in $conf.dais) {
  $R = Join-Path $base ($dai + '\root'); $Cl = Join-Path $base ($dai + '\clone\koushu-handan'); $Wt = Join-Path $base ($dai + '\wt')
  foreach ($d in $R, (Join-Path $R 'iki'), $Wt, (Split-Path -Parent $Cl)) { [void](New-Item -ItemType Directory -Force -Path $d) }
  $ErrorActionPreference = 'Continue'
  & git.exe @gc clone -q $Toi $Cl
  & git.exe -C $Cl config user.name tameshi; & git.exe -C $Cl config user.email tameshi@example.invalid; & git.exe -C $Cl config core.autocrlf false; & git.exe -C $Cl config core.hooksPath .githooks
  $ErrorActionPreference = 'Stop'
  if ($dai -eq 'nidaime') {
    foreach ($n in 'nidaime-shigoto.ps1', 'nidaime-iki.ps1', 'sagyouba.ps1', 'hataraki-dai.ps1', 'kami-in.js', 'kami-matsu.js', 'kensan.js', 'omosa-kazoe.js', 'push-mine.ps1') { Copy-Item -LiteralPath (Join-Path $Hon $n) -Destination (Join-Path $R $n) }
    [IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
  } else {
    # ireru28 の後の一代目の家（CRLF）に ireru29 -Src で入れる
    foreach ($n in 'push-mine.ps1', 'omosa-kazoe.js', 'kumo-set.ps1', 'block-wait.js') { Put-Moto ('w1988-ichi/ato/' + $n) (Join-Path $R $n) -Crlf }
    Put-Moto 'w1988-ichi/moto/git-push.ps1' (Join-Path $R 'git-push.ps1') -Crlf
    Put-Moto 'w1946-ichi/ato/git-heavy.sh' (Join-Path $R 'git-heavy.sh')
    Put-Moto 'w1923-ichi/dai-ichidai.json' (Join-Path $R 'hataraki-dai.json') -Crlf
    foreach ($n in 'jou.js', 'secret-gate.js', 'run-hidden.vbs') { Copy-Item -LiteralPath (Join-Path $Hon $n) -Destination (Join-Path $R $n) }
    [IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'first', $U8)
    $srcD = Join-Path $base 'src'
    foreach ($rel in 'w2002-ichi/ato/hataraki-dai.ps1', 'w2002-ichi/ato/nidaime-shigoto.ps1', 'w2002-ichi/dai-ichidai.json', 'w1945-haru/ato/sagyouba.ps1', 'w1945-haru/ato/kami-in.js', 'w1993-matome/ato/kami-matsu.js', 'w1993-matome/ato/kensan.js', 'w1993-matome/ato/nidaime-iki.ps1', 'w1923-ichi/dai-ichidai.json') { Put-Moto $rel (Join-Path $srcD ($rel -replace '/', '\')) }
    Put-Moto 'w1824-ireru/moto/kakari.js' (Join-Path $R 'kakari.js')
    $fx = Join-Path $base 'bin\claude.exe'; [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $fx)); [IO.File]::WriteAllText($fx, 'x', $U8)
    $ErrorActionPreference = 'Continue'
    $ireruOut = (@(& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $top 'w2002-ichi\ireru29.ps1') -Src $srcD -Ie $R -Clone $Cl -ClaudeExe $fx -NoKekka -LockName ('Local\tameshi2002-ireru-' + $PID) 2>&1) -join ' ')
    $ireruRc = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($ireruRc -ne 0) { Write-Output ('NG ' + $Kai + '  ireru29 で入らなかった（' + $ireruRc + '）：' + $ireruOut); exit 1 }
    $jf = Join-Path $R 'hataraki-dai.json'; $jt = [IO.File]::ReadAllText($jf, $U8)
    if (-not $jt.Contains('"yuzuruSec": 600,')) { Write-Output ('NG ' + $Kai + '  入った json に yuzuruSec 600 が無い'); exit 1 }
    [IO.File]::WriteAllText($jf, $jt.Replace('"yuzuruSec": 600,', ('"yuzuruSec": ' + $Yuzuru + ',')), $U8)   # 試しの間だけ縮める
  }
  if ($dai -eq 'nidaime') { Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js') }
  $sg = Join-Path $R 'sagyouba.ps1'; $sgT = [IO.File]::ReadAllText($sg, $U8).Replace('Local\NidaimeSagyouba', ('Local\tameshi2002-sgb-' + $dai + '-' + $PID)).Replace('Local\ClaudeGitPushGate', ('Local\tameshi2002-push-' + $dai + '-' + $PID)); [IO.File]::WriteAllText($sg, $sgT, $U8)
  foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Hon ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
  [IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
  $roots[$dai] = @{ R = $R; Cl = $Cl; Wt = $Wt }
}
$sha8 = @{}; foreach ($n in 'nidaime-shigoto.ps1', 'hataraki-dai.ps1', 'sagyouba.ps1', 'kami-in.js') { foreach ($dai in $conf.dais) { $sha8[$dai + ' ' + $n] = ((Get-FileHash -LiteralPath (Join-Path $roots[$dai].R $n) -Algorithm SHA256).Hash.ToLower().Substring(0, 8)) } }
function Start-Dai([string]$dai) {
  $r = $roots[$dai]
  $env:KAMI_IN_STORE = $St
  $env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
  $env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi2002-' + $dai + '-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
  $env:NIDAIME_FAKE_IKI_SEC = '5'
  $env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = (Join-Path $base ($dai + '-mita-calls.txt')); $env:TAMESHI_MITA_MODE = 'ima'
  $env:NIDAIME_SGB_CLONE = $r.Cl; $env:NIDAIME_SGB_BASE = $r.Wt
  Remove-Item Env:\NIDAIME_FAKE_DIE_PAPER -ErrorAction SilentlyContinue
  Remove-Item Env:\NIDAIME_FAKE_GH -ErrorAction SilentlyContinue
  $claude = Join-Path $top 'w1945-haru\tameshi\tameshi23-claude.ps1'
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $r.R 'nidaime-shigoto.ps1'), '-Root', $r.R, '-FakeBranch', $B, '-FakeClaude', $claude, '-SkipRole',
         '-RunMaxSec', $RunMax, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 240, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 5)
  $q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
  $null = $p.Handle
  return $p
}
function Get-KekkaN { return @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $papers -contains $_.Name }).Count }
$t0 = Get-Date
$procs = @{}; $kaisu = @{}; $nextAt = @{}
foreach ($dai in $conf.dais) { $procs[$dai] = Start-Dai $dai; $kaisu[$dai] = 1; $nextAt[$dai] = Get-Date }
while ($true) {
  $alive = 0
  foreach ($dai in $conf.dais) {
    $p = $procs[$dai]
    if ($p -and -not $p.HasExited) { $alive++; continue }
    if ($p) { $procs[$dai] = $null; $nextAt[$dai] = (Get-Date).AddSeconds(3) }
    if ((Get-KekkaN) -lt $conf.kami -and ((Get-Date) - $t0).TotalSeconds -lt $Kagiri -and (Get-Date) -ge $nextAt[$dai]) { $procs[$dai] = Start-Dai $dai; $kaisu[$dai]++; $alive++ }
  }
  if ($alive -eq 0 -and ((Get-KekkaN) -ge $conf.kami -or ((Get-Date) - $t0).TotalSeconds -ge $Kagiri)) { break }
  Start-Sleep -Milliseconds 500
}
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$sumiBy = @{ nidaime = @(); ichidai = @() }; $note = @(); $ok = $true; $matta = 0; $matta1 = $null; $kakenai = 0; $lostN = 0
foreach ($dai in $conf.dais) {
  $R = $roots[$dai].R
  $log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
  $ll = @($log -split "`r?`n")
  $s = @($ll | ForEach-Object { if ($_ -match 'pool: worker [0-9]+ ended: sumi (w9452-[a-z]+-[0-9]+\.md)') { $Matches[1] } })
  $sumiBy[$dai] = $s
  $upto = @($ll | Where-Object { $_ -match 'pool: [0-9]+ paper\(s\) waiting, up to ([0-9]+) at once \(max ([0-9]+)' } | Select-Object -First 1)
  if (-not ($upto -and ($upto -match [regex]::Escape('max ' + $NINZU[$dai] + ',')))) { $ok = $false }
  $yz = @($ll | Where-Object { $_ -match 'w2002 yuzuri: .* left to the other machine' })
  # 譲り終えた行のうち、その紙をこの台が本当に取った（take <名>）物だけ
  $takeN = @($ll | ForEach-Object { if ($_ -match ' (re)?take (w9452-[a-z]+-[0-9]+\.md)') { $Matches[2] } })
  $yt = @($ll | Where-Object { $_ -match 'w2002 yuzuri: (\S+) waited [0-9]+ s .*may take it now' -and ($takeN -contains $Matches[1]) })
  $ki = @($ll | Where-Object { $_ -match 'kami-in toru .*"ok":false' })
  $cl = @($ll | Where-Object { $_ -match 'claim lost ' })
  $kakenai += $ki.Count; $lostN += $cl.Count
  if ($dai -eq 'ichidai') { $matta = $yz.Count; if ($yt.Count) { if ($yt[0] -match 'waited ([0-9]+) s') { $matta1 = [int]$Matches[1] } } }
  $note += ($dai + '：sumi ' + $s.Count + '・回り ' + $kaisu[$dai] + ' 回・回りの頭 ' + $(if ($upto) { ($upto -replace '^.*pool: ', '') } else { '無い' }) + '・譲った行 ' + $yz.Count + '・譲り終えて取った行 ' + $yt.Count + '・kami-in で書けなかった ' + $ki.Count + '・claim lost ' + $cl.Count)
}
$all = @($sumiBy['nidaime'] + $sumiBy['ichidai'])
$nijuu = @($all | Group-Object | Where-Object { $_.Count -gt 1 }).Count
$kekka = @(Get-ChildItem -LiteralPath (Join-Path $B 'kekka') -File -ErrorAction SilentlyContinue | Where-Object { $papers -contains $_.Name })
$mach = @{ first = 0; second = 0 }
foreach ($k in $kekka) { $tx = [IO.File]::ReadAllText($k.FullName, $U8); if ($tx -match '/ machine: first') { $mach.first++ } elseif ($tx -match '/ machine: second') { $mach.second++ } }
$ErrorActionPreference = 'Continue'
$mainFiles = @(& git.exe -C $Toi ls-tree --name-only main kawari/ 2>$null | ForEach-Object { ($_ -replace '^kawari/', '') -replace '\.txt$', '' })
$edaIchi = 0; if ($roots['ichidai']) { $edaIchi = @(& git.exe -C $roots['ichidai'].Cl for-each-ref --format='%(refname:short)' refs/heads/ichidai/ 2>$null).Count }
$edaNi = 0; if ($roots['nidaime']) { $edaNi = @(& git.exe -C $roots['nidaime'].Cl for-each-ref --format='%(refname:short)' refs/heads/nidaime/ 2>$null).Count }
$ErrorActionPreference = 'Stop'
$ushina = @($all | Select-Object -Unique | Where-Object { $mainFiles -notcontains ($_ -replace '\.md$', '') }).Count
$uniq = @($all | Select-Object -Unique).Count
if ($uniq -ne $conf.kami -or $nijuu -ne 0 -or $ushina -ne 0 -or $kekka.Count -ne $conf.kami -or $mach.first -ne $sumiBy['ichidai'].Count -or $mach.second -ne $sumiBy['nidaime'].Count) { $ok = $false }
switch ($Kai) {
  'juuroku' { if ($sumiBy['nidaime'].Count -lt 12 -or $sumiBy['ichidai'].Count -lt 1 -or $matta -lt 1 -or $null -eq $matta1 -or $matta1 -lt $Yuzuru) { $ok = $false } }
  'aki'     { if ($sumiBy['ichidai'].Count -ne 0 -or $matta -lt 1) { $ok = $false } }
  'tomari'  { if ($sumiBy['ichidai'].Count -ne $conf.kami -or $null -eq $matta1 -or $matta1 -lt $Yuzuru) { $ok = $false } }
}
$line = '紙 ' + $conf.kami + ' 枚（NEMURU ' + $conf.nemuru + ' 秒・一代目の yuzuruSec ' + $Yuzuru + '）・済み ' + $uniq + '・二重に取った紙 ' + $nijuu + '・失った変更 ' + $ushina + '（main の kawari ' + $mainFiles.Count + '）・kekka ' + $kekka.Count +
  '（machine first ' + $mach.first + '・second ' + $mach.second + '）・枝 ichidai/w ' + $edaIchi + '・nidaime/w ' + $edaNi + '・一代目が待った回数 ' + $matta + '・一代目が初めに取るまで ' + $(if ($null -ne $matta1) { [string]$matta1 + ' 秒' } else { '取らない' }) +
  '・取り合いで書けなかった印 ' + $kakenai + '（claim lost ' + $lostN + '）｜' + ($note -join '｜') + '｜字 ' + (($sha8.Keys | Sort-Object | ForEach-Object { $_ + ' ' + $sha8[$_] }) -join '・')
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' ' + $Kai + '  ' + $line + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
if ($ok) { exit 0 } else { exit 1 }
