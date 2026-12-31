# 紙 2008：ireru31.ps1 ＝ 二代目の働き手が 12 人まで続けて起きる直し（nidaime-shigoto.ps1 の Run-Pool）を、本人の一回の貼りで二代目に入れる一本
#   （w1998-matome/ireru27.ps1 と同じ作り）。
#   入れる物（w2008-ninzu/ato/ の一つ・家での置き場は $OKI）：
#     nidaime-shigoto.ps1（0cd24d69 → 後の字は $ATO・どちらも CR を抜いた字の SHA256）
#   受ける「前の形」：前の字（0cd24d69）か後の字。家の字が CRLF でも LF でも同じに見る（CR を抜いて比べる）。
#   中でやる事（ireru27 と同じ）：
#     1 -Commit の版から w2008-ninzu/ato/nidaime-shigoto.ps1 を取り、SHA256 を決めた字（$ATO）と比べ、ParseFile を通す。違えば何も変えずに終わる。
#     2 家の今の指紋を見る。前の字でも後の字でもなければ何も変えずに終わる。後なら「もう入っている」。
#     3 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#       60 分で動いたままなら入れずに終わる。待ち終わった所から終わりまで押しの錠を持つ。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w2008-<刻>\ と %TEMP%\ireru31-<刻>\mae\）。
#     5 置き替える（同じ所に一時の名で書いてから一度に入れ替える）。
#     6 字と構文（PowerShell の ParseFile）を見る。違う・途中で落ちた時は、写しから戻す。掴まれていれば 1 秒おきに 30 秒まで試す。
#     7 （枠 1250 足し1）入れた時は、この台本を -Kazoe で切り離して起こし（窓は待たない・本人の窓をふさがない）、
#       入れて 30 分目に一回だけ数える：待つ紙・働く人数・空きメモリ。数えは kekka/w2008-kazoe30.md へ出す。
#       紙が待ち、空きが起こす線（nidaime-mem.txt の yuka＋slot・既定 1500＋1000 MB）より多いのに、働く人数が決め（台の n・既定 12）より少なければ、
#       異変として kekka/w2008-ninzu-ihen.md を一回だけ出す（二代目には異変の帳が無いので、一代目が読む kekka の形に倣う）。
#       数えるだけで、人も紙も止めない（読むのは錠・印・並びの控え・空きメモリの一回だけ）。
#   戻す（-Modosu）：一番新しい <家>\backup-w2008-<刻>\ の字へ戻す（後の字の時だけ）。後の字でも写しの字でもなければ何も変えない。紙の走りは入れる時と同じく待つ。
#   結果は <Ie>\ireru31.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w2008-ireru31.md（ireru27 と同じ道・家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）／-Modosu（戻す）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w2008-ninzu/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（置いた後に字を崩す）・naka（置く前に落とす）
#              -NoKazoe（数えを起こさない）／-Kazoe（数えだけを今ここで）・-KazoeMin（既定 30 分・試しでは縮める）／
#              -FakeOut <所>（kekka を gh で出さずにその所へ書く＝偽の送り手）／-FakeFreeMb（空きメモリの代わり）
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$Modosu,
  [switch]$NoKekka,
  [string]$LockName = 'Local\ClaudeGitPushGate',
  [double]$WaitStepSec = 10,
  [double]$WaitMaxMin = 60,
  [string]$Otosu = '',
  [switch]$NoKazoe,
  [switch]$Kazoe,
  [double]$KazoeMin = 30,
  [string]$FakeOut = '',
  [int]$FakeFreeMb = -1
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru31.log'
$KekkaMei = 'w2008-ireru31.md'
$KazoeMei = 'w2008-kazoe30.md'
$IhenMei = 'w2008-ninzu-ihen.md'
$NAI = '(無い)'
$SrcMei = 'w2008-ninzu'
$OKI = [ordered]@{ 'nidaime-shigoto.ps1' = 'nidaime-shigoto.ps1' }
# 後の字（CR を抜いた字の SHA256）
$ATO = @{ 'nidaime-shigoto.ps1' = '3fda1af592eb2ef0502b218013d2e9a9c262ec5f97f8b366ce450c249cba7498' }
# 前の形として受ける字（CR を抜いた字の SHA256・二代目に今入っている w1993-matome/ato の字）
$MAE = @{ 'nidaime-shigoto.ps1' = @('0cd24d6965b8a532fff2d529ebdef336819f337852ea4f97aa81bc4a7feab7d0') }
$Names = @($OKI.Keys)

# CR を抜いた字の SHA256（家の字が CRLF でも LF でも同じ字なら同じ指紋）
function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  $b = [IO.File]::ReadAllBytes($f)
  $ms = New-Object IO.MemoryStream ($b.Length)
  foreach ($x in $b) { if ($x -ne 13) { $ms.WriteByte($x) } }
  $sh = [Security.Cryptography.SHA256]::Create()
  try { return (-join ($sh.ComputeHash($ms.ToArray()) | ForEach-Object { $_.ToString('x2') })) } finally { $sh.Dispose(); $ms.Dispose() }
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
function New-Parent([string]$f) { [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $f)) }
function Test-Parse([string]$f) {
  $tk = $null; $er = $null
  try { [void][System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$tk, [ref]$er) } catch { return 'ParseFile が落ちた' }
  if ($er -and $er.Count -gt 0) { return ('構文の誤り ' + $er.Count + '（' + $er[0].Extent.StartLineNumber + ' 行）') }
  return ''
}
function Get-Ima { $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $Ie $n) }; return $h }
function Get-Katachi($h) {
  $allAto = $true; $why = @()
  foreach ($n in $Names) {
    if ($h[$n] -ne $ATO[$n]) { $allAto = $false }
    if ($h[$n] -ne $ATO[$n] -and $MAE[$n] -notcontains $h[$n]) { $why += ($n + ' ' + (Short $h[$n])) }
  }
  if ($why.Count) { return @{ k = 'chigau'; why = ($why -join '・') } }
  if ($allAto) { return @{ k = 'ato'; why = '' } }
  return @{ k = 'mae'; why = '' }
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
# kekka/<mei> を枝 nidaime へ出す（ireru27 の Put-Kekka27 と同じ道）。-FakeOut の時は gh を呼ばずにその所へ書く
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
    $bf = Join-Path $env:TEMP ('ireru31-kekka-' + $stamp + '-' + $PID + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $mei + ' に上げた）') }
    return ('（kekka/' + $mei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $mei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}

# ---- 7 入れて 30 分目の数え（-Kazoe・一回きり・軽い読みだけ・人も紙も止めない）----
function Test-LivePid([string]$s) { return ($s -match '^[0-9]+$' -and [bool](Get-Process -Id ([int]$s) -ErrorAction SilentlyContinue)) }
function Read-Lines([string]$f) { if (Test-Path -LiteralPath $f -PathType Leaf) { try { return @([IO.File]::ReadAllLines($f, $U8) | ForEach-Object { $_.Trim() } | Where-Object { $_ }) } catch { } }; return @() }
function Invoke-Kazoe {
  if ($KazoeMin -gt 0) { Start-Sleep -Milliseconds ([int]($KazoeMin * 60000)) }
  $at = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  # 決め：台の n（hataraki-dai.json・無ければ 12）と、起こす線（nidaime-mem.txt の yuka＋slot・既定 1500＋1000）
  $nKime = 12; $yuka = 1500; $slot = 1000
  try { $hj = Join-Path $Ie 'hataraki-dai.json'; if (Test-Path -LiteralPath $hj) { $j = [IO.File]::ReadAllText($hj, $U8) | ConvertFrom-Json; if ($j.n) { $nKime = [int]$j.n }; if ($j.yukaMB) { $yuka = [int]$j.yukaMB } } } catch { }
  try { $mf = Join-Path $Ie 'nidaime-mem.txt'; if (Test-Path -LiteralPath $mf) { $ml = [IO.File]::ReadAllText($mf); if ($ml -match 'slot\s*=\s*([0-9]+)') { $slot = [int]$Matches[1] }; if ($ml -match 'yuka\s*=\s*([0-9]+)') { $yuka = [int]$Matches[1] } } } catch { }
  $line = $yuka + $slot
  $heiN = '-'; try { $ht = [IO.File]::ReadAllText((Join-Path $Ie 'nidaime-heiretsu.txt')); if ($ht -match 'n\s*=\s*([0-9]+)') { $heiN = $Matches[1] } } catch { }
  # 働く人数：nidaime-slot-<k>.lock に生きた pid（80 分より新しい）
  $hito = 0
  foreach ($l in @(Get-ChildItem -LiteralPath $Ie -Filter 'nidaime-slot-*.lock' -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^nidaime-slot-[0-9]+\.lock$' })) {
    $o = ''; try { $o = ([IO.File]::ReadAllText($l.FullName)).Trim() } catch { continue }
    if (((Get-Date) - $l.LastWriteTime).TotalMinutes -lt 80 -and (Test-LivePid $o)) { $hito++ }
  }
  # 待つ紙：回し手が書いた並びの控え（shigoto の .md）から、kekka・この台が済ませた物・生きた印の物を除く
  $ps = @(Read-Lines (Join-Path $Ie 'nidaime-list-shigoto.txt') | Where-Object { $_ -like '*.md' })
  $ks = @(Read-Lines (Join-Path $Ie 'nidaime-list-kekka.txt')) + @(Read-Lines (Join-Path $Ie 'nidaime-fin.txt'))
  $matsu = 0
  foreach ($n in $ps) {
    if ($ks -contains $n) { continue }
    $mk = Join-Path $Ie ('nidaime-run\' + $n + '.txt')
    if (Test-Path -LiteralPath $mk) { $o = ''; try { $o = (([IO.File]::ReadAllText($mk)).Trim() -split '\|')[0] } catch { }; if (Test-LivePid $o) { continue } }
    $matsu++
  }
  $listAt = '-'; try { $listAt = (Get-Item -LiteralPath (Join-Path $Ie 'nidaime-list-shigoto.txt')).LastWriteTime.ToString('HH:mm:ss') } catch { }
  $free = $FakeFreeMb
  if ($free -lt 0) { try { Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction Stop; $free = [int]([double](New-Object Microsoft.VisualBasic.Devices.ComputerInfo).AvailablePhysicalMemory / 1MB) } catch { $free = -1 } }
  $ihen = ($matsu -gt 0 -and $free -gt $line -and $hito -lt $nKime)
  $row = $at + ' 入れて ' + $KazoeMin + ' 分目の数え：待つ紙 ' + $matsu + '（並びの控え ' + $listAt + '）・働く人数 ' + $hito + '・決め ' + $nKime + '（heiretsu の n ' + $heiN + '）・空き ' + $free + ' MB・起こす線 ' + $line + ' MB・異変 ' + $(if ($ihen) { 'あり' } else { '無し' })
  try { [IO.File]::AppendAllText($logF, ($row + "`n"), $U8) } catch { }
  $r1 = ''; if ($Commit -or $FakeOut) { $r1 = Put-KekkaMei $KazoeMei ('ireru31.ps1 -Kazoe -Commit ' + $Commit) @($row) }
  $r2 = ''
  if ($ihen) {
    $ir = @($row, ('異変：紙が ' + $matsu + ' 枚待ち、空き ' + $free + ' MB が起こす線 ' + $line + ' MB より多いのに、働く人数 ' + $hito + ' が決め ' + $nKime + ' より少ない（一回だけ出す・人も紙も止めていない）'))
    try { [IO.File]::AppendAllText($logF, ($ir[1] + "`n"), $U8) } catch { }
    if ($Commit -or $FakeOut) { $r2 = Put-KekkaMei $IhenMei ('ireru31.ps1 -Kazoe -Commit ' + $Commit) $ir }
  }
  Write-Host ('ireru31: ' + $row + $r1 + $r2)
  exit 0
}
if ($Kazoe) { Invoke-Kazoe }
# 入れた後に、この台本を -Kazoe で切り離して起こす（窓の一行は待たずに終わる）
function Start-Kazoe {
  if ($NoKazoe -or $Modosu) { return '' }
  try {
    $self = $MyInvocation.ScriptName; if (-not $self) { $self = $PSCommandPath }
    $ka = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $self, '-Kazoe', '-Ie', $Ie, '-KazoeMin', $KazoeMin)
    if ($Commit) { $ka += @('-Commit', $Commit) }
    if ($FakeOut) { $ka += @('-FakeOut', $FakeOut) }
    if ($FakeFreeMb -ge 0) { $ka += @('-FakeFreeMb', $FakeFreeMb) }
    $q = @($ka | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
    $kp = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -WindowStyle Hidden -PassThru
    return ('・' + $KazoeMin + ' 分目の数えを切り離して起こした（pid ' + $kp.Id + '）')
  } catch { return ('・数えを起こせなかった（' + $_.Exception.GetType().Name + '）') }
}

$script:shaMae = Get-Ima; $script:shaAto = @{}
function Write-End([string]$line, [int]$code) {
  $script:shaAto = Get-Ima
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $(if ($Modosu) { '[戻す] ' } else { '' }) + $line)
  foreach ($n in $Names) { $rows += ('  ' + $n + '  前 ' + $script:shaMae[$n] + '  後 ' + $script:shaAto[$n]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru31.log に書けなかった）' }
  if (($Commit -or $FakeOut) -and -not $NoKekka) { $line = $line + (Put-KekkaMei $KekkaMei ('ireru31.ps1 -Commit ' + $Commit + $(if ($Modosu) { ' -Modosu' } else { '' })) $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru31: ' + $line)
  exit $code
}
# 同じ所に一時の名で書いてから一度に入れ替える。掴まれていれば 1 秒おきに 30 秒まで。置いた字が $want なら真
function Put-One([string]$from, [string]$to, [string]$want) {
  $tmp = $to + '.ireru31-' + $stamp + '.tmp'
  $deadline = (Get-Date).AddSeconds(30)
  while ($true) {
    try {
      New-Parent $to
      Copy-Item -LiteralPath $from -Destination $tmp -Force
      if (Test-Path -LiteralPath $to -PathType Leaf) { [IO.File]::Replace($tmp, $to, [NullString]::Value) } else { [IO.File]::Move($tmp, $to) }
      if ((Get-Sha $to) -eq $want) { return $true }
    } catch { }
    if ((Get-Date) -ge $deadline) { return $false }
    Start-Sleep -Seconds 1
  }
}
$script:gate = $null; $script:got = $false
function Get-Busy {
  $why = @()
  $lks = @(Get-ChildItem -LiteralPath $Ie -Filter 'nidaime-*.lock' -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq 'nidaime-shigoto.lock' -or $_.Name -match '^nidaime-slot-[0-9]+\.lock$' })
  foreach ($l in $lks) {
    $pidS = ''; try { $pidS = ([IO.File]::ReadAllText($l.FullName)).Trim() } catch { $why += $l.Name; continue }
    $age = ((Get-Date) - $l.LastWriteTime).TotalMinutes
    if ($pidS -notmatch '^[0-9]+$') { if ($age -lt 0.2) { $why += $l.Name }; continue }
    if ($age -lt 80 -and (Get-Process -Id ([int]$pidS) -ErrorAction SilentlyContinue)) { $why += $l.Name }
  }
  return ($why -join '・')
}
function Get-Modoshi([string]$bk) {
  $mk = @{}
  foreach ($ln in [IO.File]::ReadAllLines((Join-Path $bk 'shimon.tsv'), $U8)) { $p = $ln.Split("`t"); if ($p.Count -eq 2) { $mk[$p[0]] = $p[1] } }
  $plan = @{}; $why = @()
  foreach ($n in $Names) {
    $cur = Get-Sha (Join-Path $Ie $n); $was = $mk[$n]
    if (-not $was) { $why += ($n + ' 写しに無い'); continue }
    if ($cur -eq $was) { $plan[$n] = 'sumi' }
    elseif ($cur -eq $ATO[$n] -and $was -eq $NAI) { $plan[$n] = 'nokosu' }
    elseif ($cur -eq $ATO[$n] -and (Get-Sha (Join-Path $bk $n)) -eq $was) { $plan[$n] = 'modosu' }
    else { $why += ($n + ' ' + (Short $cur)) }
  }
  return @{ plan = $plan; why = ($why -join '・') }
}

try {
  # ---- 1 元を取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru31-' + $stamp)
  $script:moto = Join-Path $work 'ato'
  [void](New-Item -ItemType Directory -Force -Path $script:moto)
  if (-not $Src) {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
  }
  foreach ($n in $Names) {
    $rel = 'ato/' + $OKI[$n]
    $to = Join-Path $script:moto $n
    New-Parent $to
    if ($Src) {
      $s = Join-Path $Src ($SrcMei + '\' + ($rel -replace '/', '\'))
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $SrcMei + '/' + $rel + '）。何も変えていない') 1 }
      Copy-Item -LiteralPath $s -Destination $to -Force
    } else {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $SrcMei + '/' + $rel
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $to } catch { Write-End ('入れていない：元が取れない（' + $SrcMei + '/' + $rel + '）。何も変えていない') 1 }
    }
    $h = Get-Sha $to
    if ($h -ne $ATO[$n]) { Write-End ('入れていない：元の SHA256 が違う（' + $SrcMei + '/' + $rel + '・' + (Short $h) + '…）。何も変えていない') 1 }
    $pe = Test-Parse $to
    if ($pe) { Write-End ('入れていない：元の字が ParseFile を通らない（' + $pe + '）。何も変えていない') 1 }
  }

  # ---- 2 家の今の指紋 ----
  $bkMoto = $null
  if ($Modosu) {
    $bkMoto = @(Get-ChildItem -LiteralPath $Ie -Directory -Filter 'backup-w2008-*' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^backup-w2008-[0-9]{8}-[0-9]{6}$' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'shimon.tsv')) } | Sort-Object Name | Select-Object -Last 1)
    if (-not $bkMoto) { Write-End '戻していない：入れた時の写し（backup-w2008-<刻>）が無い。何も変えていない' 1 }
    $bkMoto = $bkMoto[0].FullName
    $m0 = Get-Modoshi $bkMoto
    if ($m0.why) { Write-End ('戻していない：家の指紋が入れた形でも写しの形でもない（' + $m0.why + '）。何も変えていない') 1 }
    if (-not ($m0.plan.Values | Where-Object { $_ -eq 'modosu' })) { Write-End '戻していない：もう戻っている（写しの字）。何も変えていない' 0 }
  } else {
    $k0 = Get-Katachi $script:shaMae
    if ($k0.k -eq 'ato') { Write-End '入れていない：もう入っている（後の字）。何も変えていない' 0 }
    if ($k0.k -ne 'mae') { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（' + $k0.why + '）。何も変えていない') 1 }
  }

  # ---- 3 押しと紙の走りが動いていないか（10 秒おき・60 分まで）----
  $script:gate = New-Object System.Threading.Mutex($false, $LockName)
  $t0 = Get-Date; $lastSay = -1; $busy = ''; $waited = $false
  while ($true) {
    $script:got = $false
    try { $script:got = $script:gate.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $script:got = $true }
    $busy = ''
    if (-not $script:got) { $busy = '押し' } else { $busy = Get-Busy }
    if (-not $busy) { break }
    $waited = $true
    if ($script:got) { try { $script:gate.ReleaseMutex() } catch { }; $script:got = $false }
    $el = ((Get-Date) - $t0).TotalMinutes
    if ($el -ge $WaitMaxMin) { Write-End ($(if ($Modosu) { '戻していない：' } else { '入れていない：' }) + $WaitMaxMin + ' 分待っても動いたまま（' + $busy + '）。何も変えていない') 1 }
    $m = [int][math]::Floor($el)
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru31: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
    Start-Sleep -Milliseconds ([int]($WaitStepSec * 1000))
  }
  $waitSec = [int]((Get-Date) - $t0).TotalSeconds
  $waitTxt = $(if ($waited) { '・' + $waitSec + ' 秒待った' } else { '' })

  # ---- 4 待った後にもう一度指紋を見て、写しを二つ取る ----
  $script:shaMae = Get-Ima
  if ($Modosu) {
    $m1 = Get-Modoshi $bkMoto
    if ($m1.why) { Write-End ('戻していない：待つ間に家の指紋が変わった（' + $m1.why + '）。何も変えていない' + $waitTxt) 1 }
    if (-not ($m1.plan.Values | Where-Object { $_ -eq 'modosu' })) { Write-End ('戻していない：もう戻っている（待つ間に戻った）。何も変えていない' + $waitTxt) 0 }
    $plan = $m1.plan
  } else {
    $k1 = Get-Katachi $script:shaMae
    if ($k1.k -eq 'ato') { Write-End ('入れていない：もう入っている（待つ間に入った）。何も変えていない' + $waitTxt) 0 }
    if ($k1.k -ne 'mae') { Write-End ('入れていない：待つ間に家の指紋が変わった（' + $k1.why + '）。何も変えていない' + $waitTxt) 1 }
  }
  $bkIe = Join-Path $Ie ($(if ($Modosu) { 'backup-w2008-modosu-' } else { 'backup-w2008-' }) + $stamp)
  $maeDir = Join-Path $work 'mae'
  foreach ($d in @($bkIe, $maeDir)) {
    [void](New-Item -ItemType Directory -Force -Path $d)
    $mk = @()
    foreach ($n in $Names) {
      $f = Join-Path $Ie $n
      if (Test-Path -LiteralPath $f -PathType Leaf) { $to = Join-Path $d $n; New-Parent $to; Copy-Item -LiteralPath $f -Destination $to -Force }
      $mk += ($n + "`t" + $script:shaMae[$n])
    }
    [IO.File]::WriteAllText((Join-Path $d 'shimon.tsv'), (($mk -join "`n") + "`n"), $U8)
    foreach ($n in $Names) { if ($script:shaMae[$n] -ne $NAI -and (Get-Sha (Join-Path $d $n)) -ne $script:shaMae[$n]) { Write-End ('入れていない：写しの字が今の家と違う（' + $n + '）。何も変えていない' + $waitTxt) 1 } }
  }

  # ---- 5 置き替える ----
  $okiErr = ''; $oita = @()
  try {
    foreach ($n in $Names) {
      if ($Otosu -eq 'naka') { throw '試し：置く前に落とす' }
      if ($Modosu) {
        if ($plan[$n] -ne 'modosu') { continue }
        if (-not (Put-One (Join-Path $bkMoto $n) (Join-Path $Ie $n) (Get-Sha (Join-Path $bkMoto $n)))) { throw ($n + ' を戻せなかった') }
      } else {
        if ($script:shaMae[$n] -eq $ATO[$n]) { continue }
        if (-not (Put-One (Join-Path $script:moto $n) (Join-Path $Ie $n) $ATO[$n])) { throw ($n + ' を置けなかった') }
      }
      $oita += $n
    }
  } catch { $okiErr = $_.Exception.Message }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText((Join-Path $Ie 'nidaime-shigoto.ps1'), "`n{ otosu", $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 字と構文を見て、駄目なら写しから戻す ----
  $ng = @()
  if (-not $okiErr) {
    $ima = Get-Ima
    foreach ($n in $Names) {
      $w = $(if ($Modosu) { $(if ($plan[$n] -eq 'nokosu') { $ATO[$n] } else { (Get-Sha (Join-Path $bkMoto $n)) }) } else { $ATO[$n] })
      if ($ima[$n] -ne $w) { $ng += ($n + ' 字 ' + (Short $ima[$n])) }
      elseif ($w -ne $NAI) { $pe = Test-Parse (Join-Path $Ie $n); if ($pe) { $ng += ($n + ' ' + $pe) } }
    }
  }
  if (-not $okiErr -and $ng.Count -eq 0) {
    if ($Modosu) { Write-End ('戻した（nidaime-shigoto.ps1 を入れる前の字に戻した・ParseFile の誤り 0・settings.json は触っていない・写し ' + $bkIe + '）' + $waitTxt) 0 }
    $kz = Start-Kazoe
    Write-End ('入れた（nidaime-shigoto.ps1 は後の字・ParseFile の誤り 0・置いた ' + $oita.Count + '・settings.json は触っていない・写し ' + $bkIe + '）' + $waitTxt + $kz) 0
  }
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
  $back = @($Names | Where-Object { $script:shaMae[$_] -ne $NAI })
  $deadline = (Get-Date).AddSeconds(30); $modoshi = $false; $err = ''
  while ($true) {
    try {
      foreach ($n in $back) { if ((Get-Sha (Join-Path $Ie $n)) -ne $script:shaMae[$n]) { Copy-Item -LiteralPath (Join-Path $maeDir $n) -Destination (Join-Path $Ie $n) -Force } }
      $same = $true; foreach ($n in $back) { if ((Get-Sha (Join-Path $Ie $n)) -ne $script:shaMae[$n]) { $same = $false } }
      if ($same) { $modoshi = $true; break }
    } catch { $err = $_.Exception.GetType().Name }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds 1
  }
  $head = $(if ($Modosu) { '戻していない：' } else { '入れていない：' })
  if ($modoshi) { Write-End ($head + $why + '。始める前の字に戻した' + $waitTxt) 1 }
  Write-End ('置いた後に落ち、戻しも 30 秒で済まなかった（' + $why + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
