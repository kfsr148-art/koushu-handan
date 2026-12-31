# 紙 2020：ireru32.ps1 ＝ 使えない作業場を、中身を一つも失わずに脇へよけて、12 か所とも使えるようにする一本（本人の一回の貼りで二代目に入れる）。
#   入れる物（w2020-akeru/ato/ の一つ）：sagyouba.ps1（5d89ea48 → 後の字は $ATO・どちらも CR を抜いた字の SHA256）。
#     後の字は Exit-Sagyouba（紙が終わった時）に、書きかけ・新しいファイル・仕事でない覚え（ModuleAnalysisCache など）・git の残した錠が
#     在れば、同じ形でよけて新しい作業場を作る（Move-SgbYoke）。この台本も同じ Move-SgbYoke を使う（作りは一つ）。
#   中でやる事：
#     1 -Commit の版から w2020-akeru/ato/sagyouba.ps1 を取り、SHA256 を決めた字（$ATO）と比べ、ParseFile を通す。違えば何も変えずに終わる。
#     2 家の sagyouba.ps1 が前の字（$MAE）か後の字でなければ何も変えずに終わる。
#     3 空きの容量を先に見る：作り直す数 × 200 MB ＋ 1500 MB より少なければ何も変えずに終わる。
#     4 作業場の錠（Local\NidaimeSagyouba・回し手が作業場を取る時と同じ錠）を持って、写しを取って（<家>\backup-w2020-<刻>\）sagyouba.ps1 を置き替え、
#       字と構文を見る。違えば写しから戻して終わる。もう後の字なら置き替えずに 5 へ。
#     5 一か所ずつ（1〜N）、作業場の錠を持って Move-SgbYoke：
#         印の pid が生きている所（走っている）は触らず飛ばし、名を書く。git の作業場でない所・移せない所も飛ばして訳を書く。
#         錠が 10 分より新しく git が動いている所も飛ばす。それ以外の使えない所は git worktree move で <Base>-yoke\<番号>-<刻> へ丸ごと移し、
#         移す前と後で書きかけの数・ファイルの数・中身の指紋を比べ、違えばそこで止まる（それより先は触らない）。合えば空いた番号に今の origin/main の新しい作業場を作る。
#         消す・戻す・錠を外す・commit する事はしない。途中で止まっても、打ち直せば済んだ所は「きれい」で飛ばし、続きから行く。
#     6 よけた後の数（使える・走っている・使えない）を出し、この台本を -Kazoe で切り離して起こす（窓は待たない）。
#     7 -Kazoe：入れて 30 分の間、1 分おきに同時に働く人数（生きた印の作業場の数・nidaime-slot-<n>.lock の生きた pid）を見て一番多い数を取り、
#       30 分目に、使える作業場の数・作業場が無くて帰った回数（nidaime-shigoto.log の「w1905: no work place, no paper taken」の入れた後の行）・
#       待つ紙・空きメモリを数えて kekka/w2020-kazoe30.md へ出す。数えるだけで、人も紙も止めない。
#   -Yomu：読むだけで N か所を並べる（書きかけの名と数・枝・遠くに在るか・錠の刻・持ち主の git が居るか・どの紙の物か）。何も書かない。
#   結果は <Ie>\ireru32.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w2020-ireru32.md（ireru31 と同じ道・家の道は ~）。
#   settings.json・.claude.json・hook・許しの項目・予定の仕事・Defender は触らない。ファイル・作業場・枝・錠は消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w2020-akeru/ から取る）／-Ie <道>（写しの家）／-Clone・-Base・-N（写しの倉と作業場）／
#              -SgbLock・-PushLock（錠の名を替える）／-NoKekka／-FakeOut <所>（kekka を gh で出さずにその所へ書く）／-NoKazoe／
#              -Kazoe・-KazoeMin・-KazoeStepSec・-Kara（数えだけ）／-TomeruAto <k>（よけた所が k か所になったら落とす＝途中で止まった形）／-FakeFreeMb
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Clone = (Join-Path $env:USERPROFILE 'Desktop\mahjong\koushu-handan'),
  [string]$Base = (Join-Path $env:USERPROFILE 'Desktop\mahjong\wt'),
  [int]$N = 12,
  [string]$SgbLock = 'Local\NidaimeSagyouba',
  [string]$PushLock = 'Local\ClaudeGitPushGate',
  [switch]$Yomu,
  [switch]$NoKekka,
  [string]$FakeOut = '',
  [switch]$NoKazoe,
  [switch]$Kazoe,
  [double]$KazoeMin = 30,
  [double]$KazoeStepSec = 60,
  [string]$Kara = '',
  [int]$TomeruAto = 0,
  [int]$FakeFreeMb = -1
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru32.log'
$KekkaMei = 'w2020-ireru32.md'
$KazoeMei = 'w2020-kazoe30.md'
$NAI = '(無い)'
$SrcMei = 'w2020-akeru'
$Mei = 'sagyouba.ps1'
# 後の字（CR を抜いた字の SHA256）
$ATO = '49ff0a78051d9657c70fed0cc8abbb30a3b54426bfad51409fb934a57f565ee5'
# 前の形として受ける字（CR を抜いた字の SHA256・二代目に今入っている sagyouba.ps1 の字）
$MAE = @('5d89ea48732fb31480d3a67c8f11e266b0be657df4ddce209fcbd29fceab40e2')

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  $b = [IO.File]::ReadAllBytes($f)
  $ms = New-Object IO.MemoryStream ($b.Length)
  foreach ($x in $b) { if ($x -ne 13) { $ms.WriteByte($x) } }
  $sh = [Security.Cryptography.SHA256]::Create()
  try { return (-join ($sh.ComputeHash($ms.ToArray()) | ForEach-Object { $_.ToString('x2') })) } finally { $sh.Dispose(); $ms.Dispose() }
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
function Test-Parse([string]$f) {
  $tk = $null; $er = $null
  try { [void][System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$tk, [ref]$er) } catch { return 'ParseFile が落ちた' }
  if ($er -and $er.Count -gt 0) { return ('構文の誤り ' + $er.Count + '（' + $er[0].Extent.StartLineNumber + ' 行）') }
  return ''
}
function Invoke-Gh60([string[]]$ghArgs) {
  $gh = Get-Command gh -ErrorAction SilentlyContinue
  if (-not $gh) { return @{ code = -2; out = '' } }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $gh.Source
  $psi.Arguments = (@($ghArgs | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' ')
  $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = $U8
  $pr = [Diagnostics.Process]::Start($psi)
  $so = $pr.StandardOutput.ReadToEndAsync(); $se = $pr.StandardError.ReadToEndAsync()
  if (-not $pr.WaitForExit(60000)) { try { $pr.Kill() } catch { }; return @{ code = -1; out = '' } }
  return @{ code = $pr.ExitCode; out = $so.Result }
}
# kekka/<mei> を枝 nidaime へ出す（ireru31 と同じ道）。-FakeOut の時は gh を呼ばずにその所へ書く
function Put-KekkaMei([string]$mei, [string]$head, [string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $mei + "`n`n" + $head + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    if ($FakeOut) { [void](New-Item -ItemType Directory -Force -Path $FakeOut); [IO.File]::WriteAllText((Join-Path $FakeOut $mei), $txt, $U8); return ('（偽の送り手へ kekka/' + $mei + ' を書いた）') }
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $mei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $mei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru32-kekka-' + $stamp + '-' + $PID + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $mei + ' に上げた）') }
    return ('（kekka/' + $mei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $mei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Test-LivePid([string]$s) { return ($s -match '^[0-9]+$' -and [bool](Get-Process -Id ([int]$s) -ErrorAction SilentlyContinue)) }
function Read-Lines([string]$f) { if (Test-Path -LiteralPath $f -PathType Leaf) { try { return @([IO.File]::ReadAllLines($f, $U8) | ForEach-Object { $_.Trim() } | Where-Object { $_ }) } catch { } }; return @() }
function Read-Mark([string]$f) { $t = ''; if (Test-Path -LiteralPath $f) { try { $t = ([IO.File]::ReadAllText($f)).Trim() } catch { $t = '(読めない)' } }; return $t }
# 生きた印の作業場の数（Test-SgbMarkLive は sagyouba の物）と、生きた pid の nidaime-slot-<n>.lock の数
function Get-Hito {
  $m = 0; for ($i = 1; $i -le $N; $i++) { if (Test-SgbMarkLive ((Join-Path $Base ([string]$i)) + '.tsukau')) { $m++ } }
  $s = 0
  foreach ($l in @(Get-ChildItem -LiteralPath $Ie -Filter 'nidaime-slot-*.lock' -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^nidaime-slot-[0-9]+\.lock$' })) {
    $o = ''; try { $o = ([IO.File]::ReadAllText($l.FullName)).Trim() } catch { continue }
    if (((Get-Date) - $l.LastWriteTime).TotalMinutes -lt 80 -and (Test-LivePid $o)) { $s++ }
  }
  return @{ Ba = $m; Slot = $s }
}
# 使える（印が生きていない・きれい）・走っている・使えないの数
function Get-Kazu {
  $ok = 0; $run = 0; $ng = @()
  for ($i = 1; $i -le $N; $i++) {
    $dir = Join-Path $Base ([string]$i)
    if (Test-SgbMarkLive ($dir + '.tsukau')) { $run++; continue }
    if (-not (Test-Path -LiteralPath $dir)) { $ng += ([string]$i + ' 無い'); continue }
    $w = Get-SgbWhy $Clone $dir
    if ($w) { $ng += ([string]$i + ' ' + $w) } else { $ok++ }
  }
  return @{ Ok = $ok; Run = $run; Ng = $ng }
}

# ---- 元（ato/sagyouba.ps1）を取る：-Kazoe・-Yomu でも同じ関数を使うので、まず元を取って字を比べる ----
$work = Join-Path $env:TEMP ('ireru32-' + $stamp + '-' + $PID)
[void](New-Item -ItemType Directory -Force -Path $work)
$moto = Join-Path $work $Mei
$motoWhy = ''
if ($Src) {
  $s = Join-Path $Src ($SrcMei + '\ato\' + $Mei)
  if (Test-Path -LiteralPath $s -PathType Leaf) { Copy-Item -LiteralPath $s -Destination $moto -Force } else { $motoWhy = '元が無い（' + $SrcMei + '/ato/' + $Mei + '）' }
} elseif ($Commit -match '^[0-9a-f]{7,40}$') {
  try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
  $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $SrcMei + '/ato/' + $Mei
  try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $moto } catch { $motoWhy = '元が取れない（' + $SrcMei + '/ato/' + $Mei + '）' }
} else { $motoWhy = '-Commit（7-40 字）が無い' }
if (-not $motoWhy) {
  $h = Get-Sha $moto
  if ($h -ne $ATO) { $motoWhy = '元の SHA256 が違う（' + (Short $h) + '…）' }
  else { $pe = Test-Parse $moto; if ($pe) { $motoWhy = '元の字が ParseFile を通らない（' + $pe + '）' } }
}
if ($motoWhy) { $r0 = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' 何もしていない：' + $motoWhy; try { [IO.File]::AppendAllText($logF, ($r0 + "`n"), $U8) } catch { }; Write-Host ('ireru32: ' + $r0); exit 1 }
. $moto
$script:SgbLockName = $SgbLock; $script:SgbPushLockName = $PushLock

# ---- -Yomu：読むだけで並べる ----
if ($Yomu) {
  $gitN = @(Get-Process -Name git -ErrorAction SilentlyContinue).Count
  Write-Host ('ireru32 読むだけ：' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '・動いている git ' + $gitN)
  for ($i = 1; $i -le $N; $i++) {
    $dir = Join-Path $Base ([string]$i); $mk = Read-Mark ($dir + '.tsukau')
    $live = Test-SgbMarkLive ($dir + '.tsukau')
    if (-not (Test-Path -LiteralPath $dir)) { Write-Host ([string]$i + '：無い・印 ' + $mk); continue }
    $w = Get-SgbWhy $Clone $dir
    $br = ((Invoke-SgbGit @('-C', $dir, 'symbolic-ref', '-q', '--short', 'HEAD')).Out -join '')
    $st = @((Invoke-SgbGit @('-C', $dir, '--no-optional-locks', 'status', '--porcelain', '--untracked-files=all')).Out | Where-Object { $_ })
    $tooku = '-'; if ($br) { $lr = Invoke-SgbGit @('-C', $dir, 'ls-remote', '--heads', 'origin', $br); $tooku = $(if (@($lr.Out | Where-Object { $_ }).Count) { '在る' } else { '無い' }) }
    $saki = ((Invoke-SgbGit @('-C', $dir, 'rev-list', '--count', 'origin/main..HEAD')).Out -join '')
    $gd = ((Invoke-SgbGit @('-C', $dir, 'rev-parse', '--absolute-git-dir')).Out | Select-Object -First 1)
    $lk = @(); foreach ($nm in $script:SgbLeft) { $p = Join-Path ([string]$gd).Trim() $nm; if (Test-Path -LiteralPath $p) { $lk += ($nm + ' ' + (Get-Item -LiteralPath $p -Force).LastWriteTime.ToString('MM-dd HH:mm:ss')) } }
    $kami = $(if ($br -match '/w([0-9]+)') { '紙 ' + $Matches[1] } else { '-' })
    $na = @($st | Select-Object -First 3 | ForEach-Object { $_.Trim() }) -join ' / '
    Write-Host ([string]$i + '：' + $(if ($live) { '走っている' } elseif ($w) { '使えない' } else { '使える' }) + '・書きかけ ' + $st.Count + $(if ($na) { '（' + $na + $(if ($st.Count -gt 3) { ' …' } else { '' }) + '）' } else { '' }) + '・枝 ' + $br + '（遠く ' + $tooku + '・main より先 ' + $saki + '）・錠 ' + $(if ($lk.Count) { $lk -join '・' } else { '無し' }) + '・' + $kami + '・印 ' + $mk)
  }
  exit 0
}

# ---- -Kazoe：入れて 30 分の数え（一回きり・人も紙も止めない）----
if ($Kazoe) {
  $karaT = $(if ($Kara) { [datetime]::ParseExact($Kara, 'yyyy-MM-ddTHH:mm:ss', [Globalization.CultureInfo]::InvariantCulture) } else { Get-Date })
  $owari = $karaT.AddMinutes($KazoeMin)
  $maxBa = 0; $maxSlot = 0; $nMiru = 0
  while ($true) {
    $hh = Get-Hito; $nMiru++
    if ($hh.Ba -gt $maxBa) { $maxBa = $hh.Ba }; if ($hh.Slot -gt $maxSlot) { $maxSlot = $hh.Slot }
    $nokori = ($owari - (Get-Date)).TotalSeconds
    if ($nokori -le 0) { break }
    Start-Sleep -Milliseconds ([int]([Math]::Min($nokori, $KazoeStepSec) * 1000))
  }
  $at = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  $kz = Get-Kazu
  # 作業場が無くて帰った回数：nidaime-shigoto.log の入れた後の「w1905: no work place, no paper taken」
  $kaeri = 0; $karaS = $karaT.ToString('yyyy-MM-dd HH:mm:ss')
  try { foreach ($l in [IO.File]::ReadLines((Join-Path $Ie 'nidaime-shigoto.log'), $U8)) { if ($l.Length -ge 19 -and $l.Contains('w1905: no work place, no paper taken') -and [string]::CompareOrdinal($l.Substring(0, 19), $karaS) -ge 0) { $kaeri++ } } } catch { $kaeri = -1 }
  # 待つ紙（ireru31 と同じ数え方）
  $ps = @(Read-Lines (Join-Path $Ie 'nidaime-list-shigoto.txt') | Where-Object { $_ -like '*.md' })
  $ks = @(Read-Lines (Join-Path $Ie 'nidaime-list-kekka.txt')) + @(Read-Lines (Join-Path $Ie 'nidaime-fin.txt'))
  $matsu = 0
  foreach ($nm in $ps) {
    if ($ks -contains $nm) { continue }
    $mk = Join-Path $Ie ('nidaime-run\' + $nm + '.txt')
    if (Test-Path -LiteralPath $mk) { $o = ''; try { $o = (([IO.File]::ReadAllText($mk)).Trim() -split '\|')[0] } catch { }; if (Test-LivePid $o) { continue } }
    $matsu++
  }
  $free = $FakeFreeMb
  if ($free -lt 0) { try { Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction Stop; $free = [int]([double](New-Object Microsoft.VisualBasic.Devices.ComputerInfo).AvailablePhysicalMemory / 1MB) } catch { $free = -1 } }
  $row = $at + ' 入れて ' + $KazoeMin + ' 分目の数え（' + $karaS + ' から）：使える作業場 ' + $kz.Ok + '／' + $N + '（走っている ' + $kz.Run + '・使えない ' + $kz.Ng.Count + '）・作業場が無くて帰った回数 ' + $kaeri + '・同時に働いた一番の人数 ' + $maxBa + '（作業場の生きた印・' + $nMiru + ' 回見た・slot の錠では ' + $maxSlot + '）・待つ紙 ' + $matsu + '・空き ' + $free + ' MB'
  $rows = @($row); foreach ($x in $kz.Ng) { $rows += ('  使えない：' + $x) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { }
  $r1 = ''; if ($Commit -or $FakeOut) { $r1 = Put-KekkaMei $KazoeMei ('ireru32.ps1 -Kazoe -Commit ' + $Commit) $rows }
  Write-Host ('ireru32: ' + $row + $r1)
  exit 0
}

# ---- 入れる・よける ----
$script:rows = @()
$script:mx = $null
function Write-End([string]$line, [int]$code) {
  if ($script:mx) { Exit-SgbLock $script:mx; $script:mx = $null }
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $line) + $script:rows
  $rows += ('  ' + $Mei + '  前 ' + $script:shaMae + '  後 ' + (Get-Sha (Join-Path $Ie $Mei)))
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru32.log に書けなかった）' }
  if (($Commit -or $FakeOut) -and -not $NoKekka) { $line = $line + (Put-KekkaMei $KekkaMei ('ireru32.ps1 -Commit ' + $Commit) $rows) }
  foreach ($r in $script:rows) { Write-Host ('  ' + $r) }
  Write-Host ('ireru32: ' + $line)
  exit $code
}
function Put-One([string]$from, [string]$to, [string]$want) {
  $tmp = $to + '.ireru32-' + $stamp + '.tmp'
  $deadline = (Get-Date).AddSeconds(30)
  while ($true) {
    try {
      Copy-Item -LiteralPath $from -Destination $tmp -Force
      if (Test-Path -LiteralPath $to -PathType Leaf) { [IO.File]::Replace($tmp, $to, [NullString]::Value) } else { [IO.File]::Move($tmp, $to) }
      if ((Get-Sha $to) -eq $want) { return $true }
    } catch { }
    if ((Get-Date) -ge $deadline) { return $false }
    Start-Sleep -Seconds 1
  }
}
$ieF = Join-Path $Ie $Mei
$script:shaMae = Get-Sha $ieF
try {
  if ($script:shaMae -ne $ATO -and $MAE -notcontains $script:shaMae) { Write-End ('何もしていない：家の ' + $Mei + ' が前の字でも後の字でもない（' + (Short $script:shaMae) + '）') 1 }
  if (-not (Test-Path -LiteralPath $Clone)) { Write-End ('何もしていない：倉が無い（' + $Clone + '）') 1 }
  # ---- 3 空きの容量を先に見る ----
  $tsukuru = 0
  for ($i = 1; $i -le $N; $i++) {
    $dir = Join-Path $Base ([string]$i)
    if (Test-SgbMarkLive ($dir + '.tsukau')) { continue }
    if (-not (Test-Path -LiteralPath $dir)) { $tsukuru++; continue }
    if (Get-SgbWhy $Clone $dir) { $tsukuru++ }
  }
  $q = [IO.Path]::GetPathRoot([IO.Path]::GetFullPath($Base))
  $freeMb = $FakeFreeMb; if ($freeMb -lt 0) { $freeMb = [int]((New-Object IO.DriveInfo($q)).AvailableFreeSpace / 1MB) }
  $need = $tsukuru * 200 + $script:SgbYokeNeedMb
  $script:rows += ('空き ' + $freeMb + ' MB（' + $q + '）・作り直す見込み ' + $tsukuru + ' か所・要る見込み ' + $need + ' MB')
  if ($freeMb -lt $need) { Write-End ('何もしていない：空きの容量が足りない（' + $freeMb + ' MB・要る見込み ' + $need + ' MB）') 1 }
  # ---- 4 sagyouba.ps1 を置き替える（作業場の錠の中で）----
  $ireta = 'もう後の字だった'
  if ($script:shaMae -ne $ATO) {
    $script:mx = Enter-SgbLock 120
    if (-not $script:mx) { Write-End '何もしていない：作業場の錠が 120 秒で取れない' 1 }
    $bk = Join-Path $Ie ('backup-w2020-' + $stamp)
    [void](New-Item -ItemType Directory -Force -Path $bk)
    Copy-Item -LiteralPath $ieF -Destination (Join-Path $bk $Mei) -Force
    [IO.File]::WriteAllText((Join-Path $bk 'shimon.tsv'), ($Mei + "`t" + $script:shaMae + "`n"), $U8)
    if ((Get-Sha (Join-Path $bk $Mei)) -ne $script:shaMae) { Write-End '何もしていない：写しの字が今の家と違う' 1 }
    $okd = Put-One $moto $ieF $ATO
    $pe = $(if ($okd) { Test-Parse $ieF } else { '置けなかった' })
    if (-not $okd -or $pe) {
      $back = Put-One (Join-Path $bk $Mei) $ieF $script:shaMae
      Write-End ('入れていない：' + $pe + '。' + $(if ($back) { '前の字に戻した' } else { '戻しも済まなかった・写し ' + $bk })) 1
    }
    Exit-SgbLock $script:mx; $script:mx = $null
    $ireta = '入れた（写し ' + $bk + '）'
  }
  $script:rows += ($Mei + '：' + $ireta)
  # ---- 5 一か所ずつよける ----
  $karaI = Get-Date -Format 'yyyy-MM-ddTHH:mm:ss'
  $c = @{ clean = 0; made = 0; moved = 0; skip = 0 }; $yoketa = 0; $byou = @()
  for ($i = 1; $i -le $N; $i++) {
    $script:mx = Enter-SgbLock 120
    if (-not $script:mx) { $script:rows += ([string]$i + '：飛ばした（作業場の錠が 120 秒で取れない）'); $c.skip++; continue }
    $y = $null; try { $y = Move-SgbYoke $Clone $Base $i } catch { $y = @{ Kind = 'skip'; Why = ('落ちた：' + $_.Exception.Message) } }
    Exit-SgbLock $script:mx; $script:mx = $null
    switch ($y.Kind) {
      'clean' { $c.clean++; $script:rows += ([string]$i + '：使える（触らない）') }
      'made' { $c.made++; $byou += $y.MakeSec; $script:rows += ([string]$i + '：無かったので作った（' + $y.MakeSec + ' 秒）') }
      'moved' {
        $c.moved++; $yoketa++; if ($y.Made) { $byou += $y.MakeSec }
        $script:rows += ([string]$i + '：よけた → ' + $y.To + '（枝 ' + $y.Branch + '・書きかけ ' + $y.Count + '・ファイル ' + $y.Files + '・指紋 ' + $y.Sum.Substring(0, 12) + ' は前と後で同じ・訳 ' + $y.Why + '）・' + $(if ($y.Made) { '新しい作業場を作った（' + $y.MakeSec + ' 秒）' } else { '新しい作業場は作れなかった：' + $y.MakeWhy }))
      }
      'stop' { $script:rows += ([string]$i + '：止まった：' + $y.Why); Write-End ('止まった（' + $i + ' か所目で指紋が違う・それより先は触っていない）。打ち直す前に ' + $y.To + ' を見る') 1 }
      default { $c.skip++; $script:rows += ([string]$i + '：飛ばした（' + $y.Why + '）') }
    }
    if ($TomeruAto -gt 0 -and $yoketa -ge $TomeruAto) { throw ('試し：' + $yoketa + ' か所よけた所で落とす') }
  }
  $kz = Get-Kazu
  $ms = $(if ($byou.Count) { '・作業場一つを作る秒 ' + (($byou | Measure-Object -Average).Average).ToString('0.0') + '（' + (($byou | Measure-Object -Minimum).Minimum) + '-' + (($byou | Measure-Object -Maximum).Maximum) + '）' } else { '' })
  foreach ($x in $kz.Ng) { $script:rows += ('今も使えない：' + $x) }
  $kzs = ''
  if (-not $NoKazoe) {
    try {
      $self = $MyInvocation.MyCommand.Path; if (-not $self) { $self = $PSCommandPath }
      $ka = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $self, '-Kazoe', '-Kara', $karaI, '-Ie', $Ie, '-Clone', $Clone, '-Base', $Base, '-N', $N, '-KazoeMin', $KazoeMin, '-KazoeStepSec', $KazoeStepSec, '-SgbLock', $SgbLock, '-PushLock', $PushLock)
      if ($Commit) { $ka += @('-Commit', $Commit) }
      if ($Src) { $ka += @('-Src', $Src) }
      if ($FakeOut) { $ka += @('-FakeOut', $FakeOut) }
      if ($FakeFreeMb -ge 0) { $ka += @('-FakeFreeMb', $FakeFreeMb) }
      $qa = @($ka | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
      $kp = Start-Process -FilePath 'powershell.exe' -ArgumentList $qa -WindowStyle Hidden -PassThru
      $kzs = '・' + $KazoeMin + ' 分目の数えを切り離して起こした（pid ' + $kp.Id + '）'
    } catch { $kzs = '・数えを起こせなかった（' + $_.Exception.GetType().Name + '）' }
  }
  Write-End ($Mei + ' ' + $ireta + '・よけた ' + $c.moved + '・作った ' + $c.made + '・もとから使える ' + $c.clean + '・飛ばした ' + $c.skip + '・いま使える作業場 ' + $kz.Ok + '／' + $N + '（走っている ' + $kz.Run + '・使えない ' + $kz.Ng.Count + '）・消した物 0' + $ms + $kzs) 0
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）。打ち直せば続きから') 1
}
