# 紙 2020 の試し：写しの倉・写しの家・写しの作業場 12 か所で ireru32.ps1 と後の sagyouba.ps1 を回す（本物の作業場・~/.claude・錠は使わない）。
#   -Step tsukuru：%TEMP%\w2020-tameshi-<Tag> に倉（origin.git と clone）・家（前の sagyouba.ps1）・作業場 12 か所を前の sagyouba の New-SgbPlace で作り、
#                  本物と同じ形の書きかけを 10 か所に作る（1 ModuleAnalysisCache・2 新しいファイル 15・3 直し 1＋先の commit・4 out の json＋先の commit・
#                  5 新しいファイル 18・6 直し 2（一つは中身が二進）＋古い index.lock・8 直し 1＋先の commit・9 新しいファイル 20・10 新しいファイル 4・
#                  12 新しいファイル 5（日本語の名を含む））。7 はきれい。11 は新しいファイル 4 ＋ 生きた印（眠るだけの powershell）。
#                  前の形（枝・HEAD・書きかけの一つずつの中身の SHA256・指紋）を mae.json に残す。
#   -Step ireru1：ireru32 を -TomeruAto 3 で落とし（途中で止まった形）、打ち直して続きから。11 は走っているので飛ばされるのを見る。
#   -Step ireru2：眠る powershell を止めて（この試しが起こした物だけ）打ち直し、11 もよける。数を見る（使える 12・失われた書きかけ 0）。
#   -Step doji -Kai <k>：12 人が同時に Get-Sagyouba → Start-SagyoubaEda → commit 一つ＋書きかけ一つ → 12 人そろうまで待つ → Exit-Sagyouba（よける）。
#                  同時の一番・失われた変更・失われた書きかけ・後で使える数を見る。
#   結果は <Tag>\kekka-<step>.txt と標準出力。写しの所は消さない。
param(
  [Parameter(Mandatory = $true)][string]$Step,
  [string]$Tag = 'a',
  [int]$Kai = 1,
  [int]$Hito = 12,
  [int]$MaxSec = 50
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$paper = Split-Path -Parent $here          # w2020-akeru
$top = Split-Path -Parent $paper           # -Src
$U8 = New-Object System.Text.UTF8Encoding($false)
$T = Join-Path $env:TEMP ('w2020-tameshi-' + $Tag)
$Org = Join-Path $T 'origin.git'; $Cl = Join-Path $T 'koushu'; $Ie = Join-Path $T 'ie'; $Base = Join-Path $T 'wt'; $Out = Join-Path $T 'kekka'
$LkS = 'Local\W2020TameshiSgb-' + $Tag; $LkP = 'Local\W2020TameshiPush-' + $Tag
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
function G([string[]]$a) { $ErrorActionPreference = 'Continue'; $o = @(& git.exe @gc @a 2>&1 | ForEach-Object { [string]$_ }); if ($LASTEXITCODE -ne 0) { throw ('git ' + ($a -join ' ') + ' : ' + ($o -join ' / ')) }; return $o }
function Sha([string]$f) { $s = [Security.Cryptography.SHA256]::Create(); try { return (-join ($s.ComputeHash([IO.File]::ReadAllBytes($f)) | ForEach-Object { $_.ToString('x2') })) } finally { $s.Dispose() } }
function Put([string]$f, [string]$t) { [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $f)); [IO.File]::WriteAllText($f, $t, $U8) }
function Say([string]$s) { Write-Host $s; [IO.File]::AppendAllText((Join-Path $T ('kekka-' + $Step + $(if ($Step -eq 'doji') { '-' + $Kai } else { '' }) + '.txt')), ($s + "`n"), $U8) }
# 一か所の前の形：枝・HEAD・書きかけの一つずつの中身
function Get-Katachi([string]$dir) {
  $ErrorActionPreference = 'Continue'
  $br = (& git.exe -C $dir symbolic-ref -q --short HEAD) -join ''
  $hd = (& git.exe -C $dir rev-parse HEAD) -join ''
  $st = @(& git.exe -C $dir -c core.quotepath=false --no-optional-locks status --porcelain --untracked-files=all | Where-Object { $_ })
  $fs = [ordered]@{}
  $root = [IO.Path]::GetFullPath($dir).TrimEnd('\')
  foreach ($f in [IO.Directory]::GetFiles($root, '*', [IO.SearchOption]::AllDirectories)) { $fs[$f.Substring($root.Length + 1)] = (Sha $f) }
  return @{ br = $br; hd = $hd; st = $st.Count; files = $fs }
}

if ($Step -eq 'tsukuru') {
  if (Test-Path -LiteralPath $T) { throw ('もう在る：' + $T + '（別の -Tag で）') }
  [void](New-Item -ItemType Directory -Force -Path $T, $Ie, $Out)
  $tane = Join-Path $T 'tane'
  foreach ($p in @('ver.txt', 'voice-user-dict.json', 'koushu-handan.html', '.githooks/pre-commit', '.claude/x.md', 'parts/a.txt', 'tools/t.js', 'w1945-haru/kekka-futadai.txt', 'w1983-asa/tameshi/kekka-tameshi25.txt', 'reports/voice-m4a-out/advy-0c31816b.m4a')) { Put (Join-Path $tane $p) ('tane ' + $p + "`n") }
  $ErrorActionPreference = 'Continue'
  & git.exe @gc -C $tane init -q -b main; & git.exe @gc -C $tane add -A; & git.exe @gc -C $tane commit -q -m tane
  & git.exe @gc clone -q --bare $tane $Org
  & git.exe @gc clone -q $Org $Cl
  $ErrorActionPreference = 'Stop'
  Copy-Item -LiteralPath (Join-Path $paper 'mae\sagyouba.ps1') -Destination (Join-Path $Ie 'sagyouba.ps1')
  Put (Join-Path $Ie 'nidaime-shigoto.log') ''
  . (Join-Path $paper 'mae\sagyouba.ps1'); $script:SgbLockName = $LkS; $script:SgbPushLockName = $LkP
  [void](New-Item -ItemType Directory -Force -Path $Base)
  $t0 = Get-Date
  for ($i = 1; $i -le 12; $i++) { $w = New-SgbPlace $Cl (Join-Path $Base ([string]$i)); if ($w) { throw ('作れない ' + $i + '：' + $w) }; Put ((Join-Path $Base ([string]$i)) + '.tsukau') ('free|' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss')) }
  $sec = ((Get-Date) - $t0).TotalSeconds
  $mei = @{ 1 = 'w2012-matome-itsutsu'; 2 = 'w1930-matome-ireru22'; 3 = 'w1945-ireru23'; 4 = 'w1974-mimi2-kumikomi'; 5 = 'w1999-ichi-4nin-2'; 6 = 'w1947-mimi2-tsukiawase'; 7 = 'w2018-oshi-mae-yomu'; 8 = 'w1983-5ji-kesu'; 9 = 'w1984-matsu-tsugi'; 10 = 'w1985-kugiri'; 11 = 'w2020-sagyouba-akeru'; 12 = 'w1989-touroku-tsunagi' }
  for ($i = 1; $i -le 12; $i++) { $d = Join-Path $Base ([string]$i); [void](G @('-C', $d, 'switch', '-q', '-c', ('nidaime/' + $mei[$i]))) }
  function Shin([int]$i, [string]$sub, [int]$k) { $d = Join-Path $Base ([string]$i); for ($j = 1; $j -le $k; $j++) { Put (Join-Path $d ($sub + '/f' + $j + '.txt')) ('kakikake ' + $i + ' ' + $j + ' ' + [guid]::NewGuid()) } }
  Put (Join-Path $Base '1\Microsoft\Windows\PowerShell\ModuleAnalysisCache') ('cache ' + [guid]::NewGuid())
  Shin 2 'w1930-haru/ato' 15
  $d3 = Join-Path $Base '3'; Put (Join-Path $d3 'tools\t.js') "saki`n"; [void](G @('-C', $d3, 'commit', '-q', '-am', 'saki 3')); Put (Join-Path $d3 'ver.txt') ('naoshi ' + [guid]::NewGuid())
  $d4 = Join-Path $Base '4'; Put (Join-Path $d4 'parts\a.txt') "saki`n"; [void](G @('-C', $d4, 'commit', '-q', '-am', 'saki 4')); Put (Join-Path $d4 'w1974-mimi2\out\bamen-00000.json') ('{"x":"' + [guid]::NewGuid() + '"}')
  Shin 5 'w1988-ichi/ato' 18
  $d6 = Join-Path $Base '6'; [IO.File]::WriteAllBytes((Join-Path $d6 'voice-user-dict.json'), [byte[]](0, 1, 2, 255, 254, 13, 10, 7)); Put (Join-Path $d6 'koushu-handan.html') ('naoshi ' + [guid]::NewGuid())
  $gd6 = ((G @('-C', $d6, 'rev-parse', '--absolute-git-dir')) -join '').Trim(); Put (Join-Path $gd6 'index.lock') ''; (Get-Item -LiteralPath (Join-Path $gd6 'index.lock')).LastWriteTime = (Get-Date).AddHours(-18)
  $d8 = Join-Path $Base '8'; Put (Join-Path $d8 '.claude\x.md') "saki`n"; [void](G @('-C', $d8, 'commit', '-q', '-am', 'saki 8')); Put (Join-Path $d8 'voice-user-dict.json') ('naoshi ' + [guid]::NewGuid())
  Shin 9 'w1984-matsu/ato' 20
  Shin 10 'w1985-kugiri/tameshi' 4
  Shin 11 'w2020-akeru' 4
  Shin 12 'w1989-tsunagi/ato' 4; Put (Join-Path $Base '12\w1989-tsunagi\日本語の名.txt') ('nihongo ' + [guid]::NewGuid())
  # 11 は走っている：眠るだけの powershell の pid と起きた刻を印に
  $sl = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-Command', 'Start-Sleep -Seconds 1800') -WindowStyle Hidden -PassThru
  Start-Sleep -Milliseconds 500
  Put (Join-Path $Base '11.tsukau') ([string]$sl.Id + '|' + $sl.StartTime.ToUniversalTime().Ticks + '|' + (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss'))
  Put (Join-Path $T 'nemuru.pid') ([string]$sl.Id)
  $mae = [ordered]@{}
  for ($i = 1; $i -le 12; $i++) { $mae[[string]$i] = Get-Katachi (Join-Path $Base ([string]$i)) }
  Put (Join-Path $T 'mae.json') ($mae | ConvertTo-Json -Depth 6)
  $kk = @(); for ($i = 1; $i -le 12; $i++) { $kk += ([string]$i + ' 書きかけ ' + $mae[[string]$i].st) }
  Say ('作った：' + $T + '・作業場 12 を ' + [Math]::Round($sec, 1) + ' 秒（一つ ' + [Math]::Round($sec / 12, 2) + ' 秒）・' + ($kk -join '・'))
  exit 0
}

$ireru = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $paper 'ireru32.ps1'), '-Src', $top, '-Ie', $Ie, '-Clone', $Cl, '-Base', $Base, '-N', '12', '-SgbLock', $LkS, '-PushLock', $LkP, '-FakeOut', $Out, '-NoKazoe')
function Invoke-Ireru([string[]]$more) {
  $ErrorActionPreference = 'Continue'
  $o = @(& powershell.exe @ireru @more 2>&1 | ForEach-Object { [string]$_ })
  $code = $LASTEXITCODE
  foreach ($l in $o) { Say ('    | ' + $l) }
  return $code
}
# よけた先（<Base>-yoke の下）に、前の形と同じ物が在るか：枝・HEAD・書きかけの数・一つずつの中身
function Test-Nokotta([int[]]$slots) {
  $mae = Get-Content -LiteralPath (Join-Path $T 'mae.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  $yb = Join-Path $T 'wt-yoke'
  $saki = @(); if (Test-Path -LiteralPath $yb) { $saki = @(Get-ChildItem -LiteralPath $yb -Directory) }
  $katachi = @{}; foreach ($s in $saki) { $katachi[$s.FullName] = Get-Katachi $s.FullName }
  $ushi = 0; $ushiF = 0; $mitsu = 0
  foreach ($i in $slots) {
    $m = $mae.([string]$i); $hit = $null
    foreach ($k in $katachi.Keys) {
      $a = $katachi[$k]
      if ($a.br -ne $m.br -or $a.hd -ne $m.hd -or $a.st -ne $m.st) { continue }
      $same = $true
      foreach ($p in $m.files.PSObject.Properties) { if ($a.files[$p.Name] -ne $p.Value) { $same = $false; break } }
      if ($same -and $a.files.Count -eq @($m.files.PSObject.Properties).Count) { $hit = $k; break }
    }
    if ($hit) { $mitsu++ } else { $ushi++; $ushiF += $m.st; Say ('  見つからない：' + $i + '（枝 ' + $m.br + '）') }
  }
  # 枝の先の commit が倉に残っているか（3・4・8 の先の commit）
  $ErrorActionPreference = 'Continue'
  $edaUshi = 0; foreach ($i in $slots) { $m = $mae.([string]$i); & git.exe -C $Cl cat-file -e ($m.hd + '^{commit}') 2>$null; if ($LASTEXITCODE -ne 0) { $edaUshi++ } }
  $lk6 = @(Get-ChildItem -LiteralPath (Join-Path $Cl '.git\worktrees') -Recurse -Filter 'index.lock' -File -ErrorAction SilentlyContinue).Count
  return @{ Mitsu = $mitsu; Ushi = $ushi; UshiF = $ushiF; EdaUshi = $edaUshi; Lock = $lk6 }
}
function Get-Tsukaeru {
  . (Join-Path $Ie 'sagyouba.ps1'); $script:SgbLockName = $LkS; $script:SgbPushLockName = $LkP
  $ok = 0; $ng = @()
  for ($i = 1; $i -le 12; $i++) { $d = Join-Path $Base ([string]$i); if (Test-SgbMarkLive ($d + '.tsukau')) { $ng += ([string]$i + ' 走っている'); continue }; $w = Get-SgbWhy $Cl $d; if ($w) { $ng += ([string]$i + ' ' + $w) } else { $ok++ } }
  return @{ Ok = $ok; Ng = $ng }
}

if ($Step -eq 'ireru1') {
  Say ('== ireru32 を -TomeruAto 3 で（3 か所よけた所で落とす）')
  $c1 = Invoke-Ireru @('-TomeruAto', '3'); Say ('  終わりの番号 ' + $c1)
  Say ('== 打ち直す（続きから・11 は走っている）')
  $t0 = Get-Date; $c2 = Invoke-Ireru @(); Say ('  終わりの番号 ' + $c2 + '・' + [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1) + ' 秒')
  $n = Test-Nokotta @(1, 2, 3, 4, 5, 6, 8, 9, 10, 12)
  $u = Get-Tsukaeru
  $s11 = (Get-Katachi (Join-Path $Base '11')).st
  Say ('ireru1：よけた先に前と同じ形 ' + $n.Mitsu + '／10・失われた書きかけ ' + $n.UshiF + '（か所 ' + $n.Ushi + '）・枝の先の commit が無い ' + $n.EdaUshi + '・残った index.lock ' + $n.Lock + '・使える ' + $u.Ok + '／12（' + ($u.Ng -join '・') + '）・11 の書きかけ ' + $s11 + '（触っていない）')
  exit 0
}
if ($Step -eq 'ireru2') {
  $sp = ([IO.File]::ReadAllText((Join-Path $T 'nemuru.pid'))).Trim()
  try { Stop-Process -Id ([int]$sp) -ErrorAction Stop; Say ('眠る powershell（この試しが起こした pid ' + $sp + '）を止めた') } catch { Say ('眠る powershell はもう居ない') }
  $t0 = Get-Date; $c2 = Invoke-Ireru @(); Say ('  終わりの番号 ' + $c2 + '・' + [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1) + ' 秒')
  $n = Test-Nokotta @(1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12)
  $u = Get-Tsukaeru
  $yl = @(); try { $yl = @([IO.File]::ReadAllLines((Join-Path $T 'wt-yoke\yoke.log'), $U8) | Where-Object { $_ -match "`tmoved`t" }) } catch { }
  $byou = @($yl | ForEach-Object { if ($_ -match 'new place made ([0-9.]+) s') { [double]$Matches[1] } })
  Say ('ireru2：よけた先に前と同じ形 ' + $n.Mitsu + '／11・失われた書きかけ ' + $n.UshiF + '（か所 ' + $n.Ushi + '）・枝の先の commit が無い ' + $n.EdaUshi + '・残った index.lock ' + $n.Lock + '（移した先の git の所にそのまま）・使える ' + $u.Ok + '／12' + $(if ($u.Ng.Count) { '（' + ($u.Ng -join '・') + '）' } else { '' }) + '・よけた行 ' + $yl.Count + '・作業場一つを作る秒 ' + $(if ($byou.Count) { (($byou | Measure-Object -Average).Average).ToString('0.00') + '（' + (($byou | Measure-Object -Minimum).Minimum) + '〜' + (($byou | Measure-Object -Maximum).Maximum) + '）' } else { '-' }))
  exit 0
}
if ($Step -eq 'doji') {
  $D = Join-Path $T ('doji-' + $Kai); [void](New-Item -ItemType Directory -Force -Path $D)
  $wk = Join-Path $D 'hito.ps1'
  $code = @'
param([string]$Ie, [string]$Cl, [string]$Base, [string]$LkS, [string]$LkP, [string]$D, [int]$K, [int]$Hito, [string]$Kai)
$ErrorActionPreference = 'Continue'
$U8 = New-Object System.Text.UTF8Encoding($false)
. (Join-Path $Ie 'sagyouba.ps1'); $script:SgbLockName = $LkS; $script:SgbPushLockName = $LkP
$r = [ordered]@{ k = $K }
$g = Get-Sagyouba -Clone $Cl -Base $Base -N 12 -WaitSec 60
$r.ok = $g.Ok; $r.why = $g.Why; $r.slot = $g.Slot; $r.got = (Get-Date).ToString('o')
if ($g.Ok) {
  [IO.File]::WriteAllText((Join-Path $D ('got-' + $K)), '', $U8)
  $e = Start-SagyoubaEda $g ('w9020-doji-' + $Kai + '-' + $K + '.md') $Cl 60
  $r.eda = $e.Ok; $r.br = $e.Branch
  if ($e.Ok) {
    $f = Join-Path $g.Dir ('tools\doji-' + $Kai + '-' + $K + '.txt'); [IO.File]::WriteAllText($f, ('commit ' + $K + ' ' + [guid]::NewGuid()), $U8)
    & git.exe -c user.name=t -c user.email=t@example.invalid -C $g.Dir add -A 2>&1 | Out-Null
    & git.exe -c user.name=t -c user.email=t@example.invalid -C $g.Dir commit -q -m ('doji ' + $K) 2>&1 | Out-Null
    $r.commit = ((& git.exe -C $g.Dir rev-parse HEAD) -join '')
    $hf = Join-Path $g.Dir ('w9020-kakikake\h-' + $K + '.txt'); [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $hf)); [IO.File]::WriteAllText($hf, ('kakikake ' + $K + ' ' + [guid]::NewGuid()), $U8)
    $s = [Security.Cryptography.SHA256]::Create(); $r.kakikake = (-join ($s.ComputeHash([IO.File]::ReadAllBytes($hf)) | ForEach-Object { $_.ToString('x2') }))
  }
  $t0 = Get-Date
  while (@(Get-ChildItem -LiteralPath $D -Filter 'got-*').Count -lt $Hito -and ((Get-Date) - $t0).TotalSeconds -lt 25) { Start-Sleep -Milliseconds 200 }
  $r.leave = (Get-Date).ToString('o')
  Exit-Sagyouba $g
  $r.yoke = $script:SgbYokeLast.Kind; $r.yokeTo = $script:SgbYokeLast.To; $r.made = $script:SgbYokeLast.Made; $r.makeSec = $script:SgbYokeLast.MakeSec
}
$r.end = (Get-Date).ToString('o')
[IO.File]::WriteAllText((Join-Path $D ('r-' + $K + '.json')), ($r | ConvertTo-Json), $U8)
'@
  [IO.File]::WriteAllText($wk, $code, (New-Object System.Text.UTF8Encoding($true)))
  $t0 = Get-Date
  $ps = @()
  for ($k = 1; $k -le $Hito; $k++) { $ps += Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $wk + '"'), '-Ie', ('"' + $Ie + '"'), '-Cl', ('"' + $Cl + '"'), '-Base', ('"' + $Base + '"'), '-LkS', $LkS, '-LkP', $LkP, '-D', ('"' + $D + '"'), '-K', $k, '-Hito', $Hito, '-Kai', $Kai) -WindowStyle Hidden -PassThru }
  foreach ($p in $ps) { $left = $MaxSec - ((Get-Date) - $t0).TotalSeconds; if ($left -gt 0) { [void]$p.WaitForExit([int]($left * 1000)) } }
  $sec = ((Get-Date) - $t0).TotalSeconds
  $rs = @(Get-ChildItem -LiteralPath $D -Filter 'r-*.json' | ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw -Encoding UTF8 | ConvertFrom-Json })
  $got = @($rs | Where-Object { $_.ok })
  # 同時の一番：取った刻〜離れた刻の重なりの一番多い所
  $ev = @(); foreach ($r in $got) { $ev += , @([datetime]::Parse($r.got).Ticks, 1); $ev += , @([datetime]::Parse($r.leave).Ticks, -1) }
  $ev = @($ev | Sort-Object { $_[0] }, { $_[1] }); $cur = 0; $max = 0; foreach ($e in $ev) { $cur += $e[1]; if ($cur -gt $max) { $max = $cur } }
  $ErrorActionPreference = 'Continue'
  $ushiC = 0; $ushiK = 0
  foreach ($r in $got) {
    if (-not $r.commit) { $ushiC++; continue }
    & git.exe -C $Cl cat-file -e ($r.commit + '^{commit}') 2>$null; if ($LASTEXITCODE -ne 0) { $ushiC++ }
    $b = ((& git.exe -C $Cl rev-parse -q --verify ('refs/heads/' + $r.br)) -join ''); if ($b -ne $r.commit) { $ushiC++ }
    $hf = $(if ($r.yokeTo) { Join-Path $r.yokeTo ('w9020-kakikake\h-' + $r.k + '.txt') } else { '' })
    if (-not $hf -or -not (Test-Path -LiteralPath $hf) -or (Sha $hf) -ne $r.kakikake) { $ushiK++ }
  }
  $ErrorActionPreference = 'Stop'
  $u = Get-Tsukaeru
  $ms = @($got | Where-Object { $_.made } | ForEach-Object { [double]$_.makeSec })
  Say ('doji ' + $Kai + '：' + $Hito + ' 人・取れた ' + $got.Count + '・同時の一番 ' + $max + '・枝を切れた ' + @($got | Where-Object { $_.eda }).Count + '・よけた ' + @($got | Where-Object { $_.yoke -eq 'moved' }).Count + '・失われた変更（commit）' + $ushiC + '・失われた書きかけ ' + $ushiK + '・後で使える ' + $u.Ok + '／12' + $(if ($u.Ng.Count) { '（' + ($u.Ng -join '・') + '）' } else { '' }) + '・作業場一つを作る秒 ' + $(if ($ms.Count) { (($ms | Measure-Object -Average).Average).ToString('0.00') } else { '-' }) + '・かかった ' + [Math]::Round($sec, 1) + ' 秒' + $(if ($rs.Count -lt $Hito) { '・返事の無い人 ' + ($Hito - $rs.Count) } else { '' }))
  foreach ($r in @($rs | Where-Object { -not $_.ok })) { Say ('  取れなかった ' + $r.k + '：' + $r.why) }
  exit 0
}
throw ('知らない -Step：' + $Step)
