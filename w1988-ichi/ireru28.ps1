# 紙 2001：ireru28.ps1 ＝ 一代目を 4 人の働き手にする入れ物を、一代目の窓が一回呼ぶだけで入れる一本（w1998-matome/ireru27.ps1 と同じ作り）。
#   入れる物（家 = $Ie・一代目の今の置き場はどれも家の頭）：
#     push-mine.ps1   （7979bf37 → 455c31bc・作業場から押す道と Invoke-FetchRetry・紙 1999）
#     omosa-kazoe.js  （86f69e61 → 97c697d1・紙 1914 の「足した」を数える三か所）
#     kumo-set.ps1    （f779c5c2 → 534e34bc・紙 1927 の Get-MailToken）
#     block-wait.js   （371ce025 → 176d35b9・紙 1926 の案 A）
#     hataraki-dai.json（無い → w1923-ichi/dai-ichidai.json の "n" を -Ninzuu に替えた字）
#   人数は一つの値（-Ninzuu・既定 4・1〜4）だけで持つ。働き手の台本（hataraki-dai.ps1）は hataraki-dai.json の n だけを読む。
#     落ちたら -Ninzuu 3（2・1）で打ち直せば、四つは「もう入っている」のまま hataraki-dai.json の n だけが替わる。
#   指紋はどれも CR を抜いた字の SHA256（一代目の家の字が CRLF でも LF でも同じに見る）。置く字は GitHub の raw と同じ LF の字。
#   替えないが同じ字であるのを見る物（$MIRU）：git-push.ps1（8e033e18・窓の押しの錠 Local\ClaudeGitPushGate を持つ）・git-heavy.sh（f50a6d18・--repo を受ける）。
#   ほかに前に見る物：~/.claude/machine-role.txt の一語目が second でない（無くてよい）・-Clone の core.hooksPath が .githooks。
#   中でやる事（ireru27 と同じ）：
#     1 -Commit の版から w1988-ichi/ato/ の四つと w1923-ichi/dai-ichidai.json を取り、指紋を下の決めた字と比べる。一つでも違えば何も変えずに終わる。
#     2 家の今の指紋を見る。どれかが受ける字でない、か $MIRU・台の役・hooksPath が違えば何も変えずに終わる。全部後なら「もう入っている」。
#     3 紙の走りと押しが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#       60 分で動いたままなら入れずに終わる。待ち終わった所から終わりまで押しの錠を持つ（その間は窓も働き手も押さない＝置き替えの途中の字で押さない）。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w2001-<刻>\ と %TEMP%\ireru28-<刻>\mae\・無かった物は「無い」と控える）。
#     5 置き替える（同じ所に一時の名で書いてから一度に入れ替える）。台本の四つが先、人数の hataraki-dai.json が最後。
#     6 字と構文（js は node --check・ps1 は ParseFile）を見る。一つでも違う・途中で落ちた時は、写しから全部戻す
#       （前に在った物は字ごと戻す。前に無かった hataraki-dai.json は消さずに残す）。掴まれていれば 1 秒おきに 30 秒まで試す。
#   戻す（-Modosu）：一番新しい <家>\backup-w2001-<刻>\ の字へ戻す（後の字の物だけ）。前に無かった物は消さずに残す。
#     後の字でも写しの字でもない物が一つでも在れば何も変えない。紙の走りは入れる時と同じく待つ。
#   結果は <Ie>\ireru28.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w2001-ireru28.md（ireru27 と同じ道・家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）／-Ninzuu <1〜4>（既定 4）／-Modosu（戻す）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1988-ichi/・w1923-ichi/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-Clone <道>／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（置いた後に block-wait.js の字を崩す）・naka（三つ目を置いた所で落とす）
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Clone = (Join-Path $env:USERPROFILE 'Desktop\mahjong\koushu-handan'),
  [int]$Ninzuu = 4,
  [switch]$Modosu,
  [switch]$NoKekka,
  [string]$LockName = 'Local\ClaudeGitPushGate',
  [double]$WaitStepSec = 10,
  [double]$WaitMaxMin = 60,
  [string]$Otosu = ''
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$L1 = [Text.Encoding]::GetEncoding(28591)   # 一バイトを一字に写す（CR を抜くのに使う）
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru28.log'
$KekkaMei = 'w2001-ireru28.md'
$NAI = '(無い)'
$NINZUU_MAX = 4
$JSON = 'hataraki-dai.json'
# 置く物（家での名 → 元の道）。並びが置く順（人数が最後）。
$OKI = [ordered]@{
  'push-mine.ps1'  = 'w1988-ichi/ato/push-mine.ps1'
  'omosa-kazoe.js' = 'w1988-ichi/ato/omosa-kazoe.js'
  'kumo-set.ps1'   = 'w1988-ichi/ato/kumo-set.ps1'
  'block-wait.js'  = 'w1988-ichi/ato/block-wait.js'
  'hataraki-dai.json' = 'w1923-ichi/dai-ichidai.json'
}
# 元の字（CR を抜いた字）。hataraki-dai.json の元は n=4 の字で、置く字は n を -Ninzuu に替えた物（$JATO）。
$MOTO = @{
  'push-mine.ps1'  = '455c31bcf4152014c42483bac939a416d16bc2f9c2254e85d81fa693ad83084c'
  'omosa-kazoe.js' = '97c697d1f06705263ad8d3fa0ad0dc302b51c856c82ffa50846c29e28f8db807'
  'kumo-set.ps1'   = '534e34bc57a8cd86c18173a251b4b63dfb21ebdab04a9c1215a920cc95d634ff'
  'block-wait.js'  = '176d35b95db9baf99cabfa03c2db7da8ad80c27db587e5f98f030a0dec497b89'
  'hataraki-dai.json' = 'df391238f2b25bb6c9c9db30215d4278de95b9999741f2460dbb5d9c790ee245'
}
# 前の形として受ける字（後の字もいつも受ける）。w1988-ichi/moto/shimon.tsv の一代目の今の字。hataraki-dai.json は無いか、n だけ違う後の字。
$MAE = @{
  'push-mine.ps1'  = @('7979bf37f3eda52d3943d2811ba67f8354f4efcb37f15f8789b347ea9a9ff321')
  'omosa-kazoe.js' = @('86f69e61092cdb7966cfd789844b3d6364447f35f6d89a2434575e3772e47043')
  'kumo-set.ps1'   = @('f779c5c28ade7fe66189bf36f1c317f18db5dd370383385064a3771e9408a43d')
  'block-wait.js'  = @('371ce025f7aa2e163f6edd144cf3ff899411dbde1a270b3fb69184042ae1e244')
  'hataraki-dai.json' = @($NAI)
}
$MIRU = [ordered]@{
  'git-push.ps1' = '8e033e1863fbb0cb764d5f4d9286397762efb184cdb65ffbec788468f57e46bc'
  'git-heavy.sh' = 'f50a6d1836c3f9c4aec0bc50f7bd124f410d6670bf10a69ab3a3a62b453fee4d'
}
$Names = @($OKI.Keys)

function Get-LfBytes([string]$f) { return $L1.GetBytes($L1.GetString([IO.File]::ReadAllBytes($f)).Replace("`r", '')) }
function Get-ShaB([byte[]]$b) { $s = [Security.Cryptography.SHA256]::Create(); try { return (-join ($s.ComputeHash($b) | ForEach-Object { $_.ToString('x2') })) } finally { $s.Dispose() } }
function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  return (Get-ShaB (Get-LfBytes $f))
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
function New-Parent([string]$f) { [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $f)) }
$script:node = Get-Command node -ErrorAction SilentlyContinue
function Invoke-Node([string[]]$nArgs) {
  if (-not $script:node) { return @{ code = -2; out = ''; err = 'node が無い' } }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $script:node.Source; $psi.Arguments = (@($nArgs | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' ')
  $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = $U8; $psi.StandardErrorEncoding = $U8
  $pr = [Diagnostics.Process]::Start($psi)
  $so = $pr.StandardOutput.ReadToEndAsync(); $se = $pr.StandardError.ReadToEndAsync()
  if (-not $pr.WaitForExit(60000)) { try { $pr.Kill() } catch { }; return @{ code = -1; out = ''; err = '60 秒で終わらない' } }
  return @{ code = $pr.ExitCode; out = $so.Result.Trim(); err = $se.Result }
}
# hataraki-dai.json の n=1..4 の字と、その指紋（n の一か所だけ替える・当たりがちょうど一つでなければ作らない）
$script:jText = @{}; $script:jSha = @{}
function Set-JsonAto([byte[]]$b) {
  $t = $L1.GetString($b)
  $hits = [regex]::Matches($t, '"n": 4,')
  if ($hits.Count -ne 1) { return $false }
  for ($k = 1; $k -le $NINZUU_MAX; $k++) {
    $tk = $t.Replace('"n": 4,', ('"n": ' + $k + ','))
    $script:jText[$k] = $L1.GetBytes($tk); $script:jSha[$k] = Get-ShaB $script:jText[$k]
  }
  return $true
}
function Test-JsonAto([string]$h) { foreach ($k in $script:jSha.Keys) { if ($script:jSha[$k] -eq $h) { return $k } }; return 0 }
# 名ごとの後の字（hataraki-dai.json は -Ninzuu の字）
function Get-Ato([string]$n) { if ($n -eq $JSON) { return $script:jSha[$Ninzuu] }; return $MOTO[$n] }
function Get-Ima { $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $Ie $n) }; return $h }
function Get-Mae {
  $ng = @()
  foreach ($n in $MIRU.Keys) { $h = Get-Sha (Join-Path $Ie $n); if ($h -ne $MIRU[$n]) { $ng += ($n + ' ' + (Short $h)) } }
  $rf = Join-Path $Ie 'machine-role.txt'
  if (Test-Path -LiteralPath $rf -PathType Leaf) { $w = ''; try { $w = (([IO.File]::ReadAllText($rf)).Trim() -split '\s+')[0] } catch { $w = '?' }; if ($w -eq 'second') { $ng += 'machine-role.txt が second（二代目の台）' } }
  $hp = ''
  if (Test-Path -LiteralPath (Join-Path $Clone '.git')) {
    $ErrorActionPreference = 'Continue'; $hp = [string](@(& git.exe -C $Clone config core.hooksPath 2>$null) | Select-Object -First 1); $ErrorActionPreference = 'Stop'
  }
  if ($hp.Trim() -ne '.githooks') { $ng += ('clone の core.hooksPath が .githooks でない（' + $hp.Trim() + '）') }
  return ($ng -join '・')
}
# 入れる時の形：ato（全部後）・mae（どれも前か後・json は n の違う後の字も前として受ける）・chigau
function Get-Katachi($h) {
  $allAto = $true; $why = @()
  foreach ($n in $Names) {
    $a = Get-Ato $n
    if ($h[$n] -ne $a) { $allAto = $false }
    $ok = ($h[$n] -eq $a) -or ($MAE[$n] -contains $h[$n]) -or ($n -eq $JSON -and (Test-JsonAto $h[$n]) -gt 0)
    if (-not $ok) { $why += ($n + ' ' + (Short $h[$n])) }
  }
  if ($why.Count) { return @{ k = 'chigau'; why = ($why -join '・') } }
  if ($allAto) { return @{ k = 'ato'; why = '' } }
  return @{ k = 'mae'; why = '' }
}
$script:shaMae = Get-Ima; $script:shaAto = @{}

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
function Put-Kekka28([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru28.ps1 -Commit ' + $Commit + ' -Ninzuu ' + $Ninzuu + $(if ($Modosu) { ' -Modosu' } else { '' }) + ' / machine: first' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru28-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  $script:shaAto = Get-Ima
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $(if ($Modosu) { '[戻す] ' } else { '[人数 ' + $Ninzuu + '] ' }) + $line)
  foreach ($n in $Names) { $rows += ('  ' + $n + '  前 ' + $script:shaMae[$n] + '  後 ' + $script:shaAto[$n]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru28.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka28 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru28: ' + $line)
  exit $code
}
# 同じ所に一時の名で書いてから一度に入れ替える。掴まれていれば 1 秒おきに 30 秒まで。置いた字が $want なら真
function Put-One([byte[]]$bytes, [string]$to, [string]$want) {
  $tmp = $to + '.ireru28-' + $stamp + '.tmp'
  $deadline = (Get-Date).AddSeconds(30)
  while ($true) {
    try {
      New-Parent $to
      [IO.File]::WriteAllBytes($tmp, $bytes)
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
function Test-IsAto([string]$n, [string]$h) { if ($n -eq $JSON) { return ((Test-JsonAto $h) -gt 0) }; return ($h -eq $MOTO[$n]) }
# 戻す時の形：一番新しい写しの shimon.tsv と今の字を比べ、ファイルごとに modosu・sumi・nokosu を決める
function Get-Modoshi([string]$bk) {
  $mk = @{}
  foreach ($ln in [IO.File]::ReadAllLines((Join-Path $bk 'shimon.tsv'), $U8)) { $p = $ln.Split("`t"); if ($p.Count -eq 2) { $mk[$p[0]] = $p[1] } }
  $plan = @{}; $why = @()
  foreach ($n in $Names) {
    $cur = Get-Sha (Join-Path $Ie $n); $was = $mk[$n]
    if (-not $was) { $why += ($n + ' 写しに無い'); continue }
    if ($cur -eq $was) { $plan[$n] = 'sumi' }
    elseif ((Test-IsAto $n $cur) -and $was -eq $NAI) { $plan[$n] = 'nokosu' }
    elseif ((Test-IsAto $n $cur) -and (Get-Sha (Join-Path $bk $n)) -eq $was) { $plan[$n] = 'modosu' }
    else { $why += ($n + ' ' + (Short $cur)) }
  }
  return @{ plan = $plan; why = ($why -join '・') }
}

try {
  if (-not $script:node) { Write-End '入れていない：node が無い（js の字を確かめられない）。何も変えていない' 1 }
  if ($Ninzuu -lt 1 -or $Ninzuu -gt $NINZUU_MAX) { Write-End ('入れていない：-Ninzuu は 1〜' + $NINZUU_MAX + '（' + $Ninzuu + '）。何も変えていない') 1 }
  # ---- 1 元の五つを取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru28-' + $stamp)
  [void](New-Item -ItemType Directory -Force -Path $work)
  if (-not $Src) {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
  }
  $script:motoB = @{}
  foreach ($n in $Names) {
    $rel = $OKI[$n]
    $to = Join-Path $work ('moto-' + $n)
    if ($Src) {
      $s = Join-Path $Src ($rel -replace '/', '\')
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $rel + '）。何も変えていない') 1 }
      Copy-Item -LiteralPath $s -Destination $to -Force
    } else {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $rel
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $to } catch { Write-End ('入れていない：元が取れない（' + $rel + '）。何も変えていない') 1 }
    }
    $b = Get-LfBytes $to
    $h = Get-ShaB $b
    if ($h -ne $MOTO[$n]) { Write-End ('入れていない：元の SHA256 が違う（' + $rel + '・' + (Short $h) + '…）。何も変えていない') 1 }
    $script:motoB[$n] = $b
  }
  if (-not (Set-JsonAto $script:motoB[$JSON])) { Write-End '入れていない：dai-ichidai.json に "n": 4, がちょうど一つ無い。何も変えていない' 1 }
  $script:motoB[$JSON] = $script:jText[$Ninzuu]

  # ---- 2 家の今の指紋 ----
  $bkMoto = $null
  if ($Modosu) {
    $bkMoto = @(Get-ChildItem -LiteralPath $Ie -Directory -Filter 'backup-w2001-*' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^backup-w2001-[0-9]{8}-[0-9]{6}$' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'shimon.tsv')) } | Sort-Object Name | Select-Object -Last 1)
    if (-not $bkMoto) { Write-End '戻していない：入れた時の写し（backup-w2001-<刻>）が無い。何も変えていない' 1 }
    $bkMoto = $bkMoto[0].FullName
    $m0 = Get-Modoshi $bkMoto
    if ($m0.why) { Write-End ('戻していない：家の指紋が入れた形でも写しの形でもない（' + $m0.why + '）。何も変えていない') 1 }
    if (-not ($m0.plan.Values | Where-Object { $_ -eq 'modosu' })) { Write-End '戻していない：もう戻っている（写しの字）。何も変えていない' 0 }
  } else {
    $k0 = Get-Katachi $script:shaMae
    if ($k0.k -eq 'ato') { Write-End ('入れていない：もう入っている（五つとも後の字・人数 ' + $Ninzuu + '）。何も変えていない') 0 }
    if ($k0.k -ne 'mae') { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（' + $k0.why + '）。何も変えていない') 1 }
    $mr = Get-Mae
    if ($mr) { Write-End ('入れていない：前に見る物が違う（' + $mr + '）。何も変えていない') 1 }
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
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru28: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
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
    $mr = Get-Mae
    if ($mr) { Write-End ('入れていない：待つ間に前に見る物が変わった（' + $mr + '）。何も変えていない' + $waitTxt) 1 }
  }
  $bkIe = Join-Path $Ie ($(if ($Modosu) { 'backup-w2001-modosu-' } else { 'backup-w2001-' }) + $stamp)
  $maeDir = Join-Path $work 'mae'
  foreach ($d in @($bkIe, $maeDir)) {
    [void](New-Item -ItemType Directory -Force -Path $d)
    $mk = @()
    foreach ($n in $Names) {
      $f = Join-Path $Ie $n
      if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $d $n) -Force }
      $mk += ($n + "`t" + $script:shaMae[$n])
    }
    [IO.File]::WriteAllText((Join-Path $d 'shimon.tsv'), (($mk -join "`n") + "`n"), $U8)
    foreach ($n in $Names) { if ($script:shaMae[$n] -ne $NAI -and (Get-Sha (Join-Path $d $n)) -ne $script:shaMae[$n]) { Write-End ('入れていない：写しの字が今の家と違う（' + $n + '）。何も変えていない' + $waitTxt) 1 } }
  }

  # ---- 5 置き替える（台本の四つが先・人数の hataraki-dai.json が最後）----
  #   人数の hataraki-dai.json は、四つを置いて字と構文が全部合った後にだけ置く（四つで落ちた時は前に無かった json を作らない）
  $script:okiErr = ''; $script:i = 0; $script:oita = @(); $script:ng = @()
  function Invoke-Oki([string[]]$list) {
    try {
      foreach ($n in $list) {
        if ($Modosu) {
          if ($plan[$n] -ne 'modosu') { continue }
          $script:i++; if ($Otosu -eq 'naka' -and $script:i -eq 3) { throw '試し：三つ目で落とす' }
          $bf = Join-Path $bkMoto $n
          if (-not (Put-One ([IO.File]::ReadAllBytes($bf)) (Join-Path $Ie $n) (Get-Sha $bf))) { throw ($n + ' を戻せなかった') }
        } else {
          if ($script:shaMae[$n] -eq (Get-Ato $n)) { continue }
          $script:i++; if ($Otosu -eq 'naka' -and $script:i -eq 3) { throw '試し：三つ目で落とす' }
          if (-not (Put-One $script:motoB[$n] (Join-Path $Ie $n) (Get-Ato $n))) { throw ($n + ' を置けなかった') }
        }
        $script:oita += $n
      }
    } catch { $script:okiErr = $_.Exception.Message; return }
    if ($Otosu -eq 'ato' -and $list -contains 'block-wait.js') { [IO.File]::AppendAllText((Join-Path $Ie 'block-wait.js'), "`n#otosu(", $U8) }   # 試しだけ：置いた後に崩す
    # ---- 6 字と構文を見る（駄目なら下で写しから全部戻す）----
    $ima = Get-Ima
    $jsF = @()
    foreach ($n in $list) {
      $w = $(if ($Modosu) { $(if ($plan[$n] -eq 'nokosu') { $ima[$n] } else { (Get-Sha (Join-Path $bkMoto $n)) }) } else { Get-Ato $n })
      if ($ima[$n] -ne $w) { $script:ng += ($n + ' 字 ' + (Short $ima[$n])); continue }
      $f = Join-Path $Ie $n
      if ($w -eq $NAI) { continue }
      if ($n -like '*.js') { $jsF += $f }
      elseif ($n -like '*.ps1') {
        $tk = $null; $pe = $null
        [void][System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$tk, [ref]$pe)
        if ($pe -and $pe.Count) { $script:ng += ($n + ' 構文の誤り ' + $pe.Count) }
      } elseif ($n -like '*.json') {
        try { $jo = [IO.File]::ReadAllText($f, $U8) | ConvertFrom-Json; if (-not $Modosu -and [int]$jo.n -ne $Ninzuu) { $script:ng += ($n + ' n=' + $jo.n) } } catch { $script:ng += ($n + ' JSON でない') }
      }
    }
    if ($jsF.Count) {
      $ckJs = "const cp=require('child_process');const ng=[];for(const f of process.argv.slice(2)){const r=cp.spawnSync(process.execPath,['--check',f],{timeout:30000,windowsHide:true});if(r.status!==0)ng.push(require('path').basename(f));}process.stdout.write(ng.length?ng.join(','):'ok');"
      $ckF = Join-Path $work 'check.js'
      [IO.File]::WriteAllText($ckF, $ckJs, $U8)
      $r = Invoke-Node (@($ckF) + $jsF)
      if ($r.code -ne 0 -or $r.out -ne 'ok') { $script:ng += ('js 構文 ' + $r.out) }
    }
  }
  Invoke-Oki @($Names | Where-Object { $_ -ne $JSON })
  if (-not $script:okiErr -and $script:ng.Count -eq 0) { Invoke-Oki @($JSON) }
  $okiErr = $script:okiErr; $ng = $script:ng; $oita = $script:oita
  if (-not $okiErr -and $ng.Count -eq 0) {
    if ($Modosu) { Write-End ('戻した（' + $oita.Count + ' のファイルを入れる前の字に戻した・前に無かった物は消さずに残した・settings.json は触っていない・写し ' + $bkIe + '）' + $waitTxt) 0 }
    Write-End ('入れた（五つとも後の字・人数 ' + $Ninzuu + '・js と ps1 の構文の誤り 0・置いた ' + $oita.Count + '・settings.json は触っていない・写し ' + $bkIe + '）' + $waitTxt) 0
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
  if ($modoshi) { Write-End ($head + $why + '。前から在った物を始める前の字に戻した（前に無かった物は消さずに残した）' + $waitTxt) 1 }
  Write-End ('置いた後に落ち、戻しも 30 秒で済まなかった（' + $why + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
