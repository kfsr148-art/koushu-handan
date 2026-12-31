# 紙 2002：ireru29.ps1 ＝ 一代目で四人の働き手を起こす台本を、今の二代目と同じ字で入れる一本（w1988-ichi/ireru28.ps1 と同じ作り）。
#   受ける家：ireru28 の後の家だけ（push-mine.ps1・omosa-kazoe.js・kumo-set.ps1・block-wait.js が ireru28 の後の字・hataraki-dai.json が ireru28 の字か、この台本の後の字）。
#   入れる物（家 = $Ie・置く順。働き手の回し手 nidaime-shigoto.ps1 は台本の最後・人数と台の設定 hataraki-dai.json は一番最後）：
#     hataraki-dai.ps1   （w2002-ichi/ato・二代目の 0bed3128 に yuzuruSec の読みを足した字）
#     sagyouba.ps1       （w1945-haru/ato・二代目の今の字 5d89ea48）
#     kami-in.js         （w1945-haru/ato・二代目の今の字 29b3a627）
#     kami-matsu.js      （w1993-matome/ato・二代目の今の字 eba81d5f）
#     kensan.js          （w1993-matome/ato・二代目の今の字 93f1d020）
#     nidaime-iki.ps1    （w1993-matome/ato・二代目の今の字 0a3ff4ce）
#     nidaime-shigoto.ps1（w2002-ichi/ato・二代目の今の字 0cd24d69 に Test-Yuzuri を足した字。yuzuruSec 0 の台＝二代目では前と同じ働き）
#     hataraki-dai.json  （w2002-ichi/dai-ichidai.json の "n" を人数に替えた字・二台の違いはこの設定だけ）
#   人数：-Ninzuu 1〜4。渡さなければ今の hataraki-dai.json の n のまま（ireru28 -Ninzuu で決めた人数を替えない）。
#   指紋はどれも CR を抜いた字の SHA256。置く字は GitHub の raw と同じ LF の字。
#   替えないが同じ字であるのを見る物（$MIRU）：ireru28 の後の四つ・git-push.ps1（窓の押しの錠）・git-heavy.sh。
#   在るのを見る物（$IRU・無ければ名を書いて止まる）：kakari.js（toru-na・oseru・ima・KAKARI_ME の字を持つ）・jou.js・secret-gate.js・run-hidden.vbs・
#     claude（-ClaudeExe・既定 ~\.local\bin\claude.exe）・node・gh・git。ほかに machine-role.txt が second でない・-Clone の core.hooksPath が .githooks。
#   中でやる事（ireru28 と同じ）：
#     1 -Commit の版から元の八つ（と、ireru28 の json の字を作るための w1923-ichi/dai-ichidai.json）を取り、決めた指紋と比べる。一つでも違えば何も変えない。
#     2 家の今の指紋を見る。どれかが受ける字でない・$MIRU・$IRU・台の役・hooksPath が違えば何も変えない。全部後なら「もう入っている」。
#     3 紙の走りと押しが終わるまで 10 秒おきに 60 分まで待つ。待ち終わった所から終わりまで押しの錠を持つ。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w2002-<刻>\ と %TEMP%\ireru29-<刻>\mae\・無かった物は「無い」と控える）。
#     5 置き替える（同じ所に一時の名で書いてから一度に入れ替える）。台本の七つが先、hataraki-dai.json は七つの字と構文が全部合った後だけ。
#     6 字と構文（js は node --check・ps1 は ParseFile）を見る。一つでも違う・途中で落ちた時は、写しから全部戻す。
#       前に無かった物は消さずに <家>\backup-w2002-<刻>\atokara\ へ移す（家の中には残さない＝働き手は前のまま起きない）。
#   戻す（-Modosu）：一番新しい <家>\backup-w2002-<刻>\ の字へ戻す。前に無かった物は消さずに <家>\backup-w2002-modosu-<刻>\atokara\ へ移す。
#     後の字でも写しの字でもない物が一つでも在れば何も変えない。紙の走りは入れる時と同じく待つ。
#   結果は <Ie>\ireru29.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w2002-ireru29.md（家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。予定表の登録はしない（README の 5）。ファイルは消さない。
#   引数：-Commit <7〜40 字>／-Ninzuu <1〜4>／-Modosu／-ClaudeExe <道>
#     試しだけ：-Src <道>（GitHub の代わりにその所から取る）／-Ie <道>／-Clone <道>／-NoKekka／-LockName・-WaitStepSec・-WaitMaxMin／
#              -Otosu ato（置いた後に nidaime-shigoto.ps1 の字を崩す）・naka（三つ目を置く所で落とす）・json（json を置く所で落とす）
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Clone = (Join-Path $env:USERPROFILE 'Desktop\mahjong\koushu-handan'),
  [string]$ClaudeExe = (Join-Path $env:USERPROFILE '.local\bin\claude.exe'),
  [int]$Ninzuu = 0,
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
$logF = Join-Path $Ie 'ireru29.log'
$KekkaMei = 'w2002-ireru29.md'
$NAI = '(無い)'
$NINZUU_MAX = 4
$JSON = 'hataraki-dai.json'
$OKI = [ordered]@{
  'hataraki-dai.ps1'    = 'w2002-ichi/ato/hataraki-dai.ps1'
  'sagyouba.ps1'        = 'w1945-haru/ato/sagyouba.ps1'
  'kami-in.js'          = 'w1945-haru/ato/kami-in.js'
  'kami-matsu.js'       = 'w1993-matome/ato/kami-matsu.js'
  'kensan.js'           = 'w1993-matome/ato/kensan.js'
  'nidaime-iki.ps1'     = 'w1993-matome/ato/nidaime-iki.ps1'
  'nidaime-shigoto.ps1' = 'w2002-ichi/ato/nidaime-shigoto.ps1'
  'hataraki-dai.json'   = 'w2002-ichi/dai-ichidai.json'
}
$MOTO = @{
  'hataraki-dai.ps1'    = '67dd34c0497785a055b71fc2a654401607b43dc5859364312de8bf7d45a76203'
  'sagyouba.ps1'        = '5d89ea48732fb31480d3a67c8f11e266b0be657df4ddce209fcbd29fceab40e2'
  'kami-in.js'          = '29b3a62736ddd52794bae546bfe01f2d6c2d6d13c9748eacb65426fe9604073c'
  'kami-matsu.js'       = 'eba81d5faa3fafcca0a5a037fd9139b391f2c7865e80c350cc8818080017a97e'
  'kensan.js'           = '93f1d020f73ae40f6fe1d1c306d22576f4af63ada1625ff9c9f3cbc818b7b4b5'
  'nidaime-iki.ps1'     = '0a3ff4ce5605c59cc250175e24969d41289692f00ad4bd958ec9bf60009233d8'
  'nidaime-shigoto.ps1' = '2bcd6d023f734c22f4e4ba7e2dbdd425c2382aa19ea0408c64df9165b6626e03'
  'hataraki-dai.json'   = 'e67ffa600495b1e7524fed964d9b61f0bd2cb7a92ea188de3dd9c390dc93a1a9'
}
# ireru28 が置いた hataraki-dai.json の元（n=4 の字）。家の json はこの字の n だけ違う物を「前」として受ける。
$JMAE_MOTO = 'w1923-ichi/dai-ichidai.json'
$JMAE_SHA = 'df391238f2b25bb6c9c9db30215d4278de95b9999741f2460dbb5d9c790ee245'
# 前の形として受ける字（後の字もいつも受ける）。紙 1923（w1923-ichi/ato）・紙 1945（w1945-haru/ato）・紙 1993（w1993-matome/ato）の字か、無い。
$MAE = @{
  'hataraki-dai.ps1'    = @($NAI, 'dce87bd328c303dbd80781c0dd027b73294af56051ab19097a1544f84b99ccb6', '0bed3128943a384c81c2810b344b4d2331c79cb533866c05a723839587907a15')
  'sagyouba.ps1'        = @($NAI, '4c0a778d39cefee86d12a7995e177fbf64c6b0b23775fa0ec3cd7fca10e32084')
  'kami-in.js'          = @($NAI)
  'kami-matsu.js'       = @($NAI)
  'kensan.js'           = @($NAI)
  'nidaime-iki.ps1'     = @($NAI, '4f23d2754c47a450d3b073695a2a550ee31ca7de86e5b8f99cff2ab2c58c41dc', '2aefa3a72a9a04473b0e954fc37f51c6813321de455a04ea82df901055bb7963')
  'nidaime-shigoto.ps1' = @($NAI, '6c14c5216145c78eef89f1f42f4006944b4e72e1d331af688b874d821553ae78', '19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642', '0cd24d6965b8a532fff2d529ebdef336819f337852ea4f97aa81bc4a7feab7d0')
  'hataraki-dai.json'   = @()
}
$MIRU = [ordered]@{
  'push-mine.ps1'  = '455c31bcf4152014c42483bac939a416d16bc2f9c2254e85d81fa693ad83084c'
  'omosa-kazoe.js' = '97c697d1f06705263ad8d3fa0ad0dc302b51c856c82ffa50846c29e28f8db807'
  'kumo-set.ps1'   = '534e34bc57a8cd86c18173a251b4b63dfb21ebdab04a9c1215a920cc95d634ff'
  'block-wait.js'  = '176d35b95db9baf99cabfa03c2db7da8ad80c27db587e5f98f030a0dec497b89'
  'git-push.ps1'   = '8e033e1863fbb0cb764d5f4d9286397762efb184cdb65ffbec788468f57e46bc'
  'git-heavy.sh'   = 'f50a6d1836c3f9c4aec0bc50f7bd124f410d6670bf10a69ab3a3a62b453fee4d'
}
$IRU = @('kakari.js', 'jou.js', 'secret-gate.js', 'run-hidden.vbs')
$KAKARI_JI = @('toru-na', 'oseru', 'ima', 'KAKARI_ME')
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
# json の n=1..4 の字と指紋（"n": 4, の一か所だけ替える・当たりがちょうど一つでなければ作らない）
function Get-JsonKatachi([byte[]]$b) {
  $t = $L1.GetString($b)
  if ([regex]::Matches($t, '"n": 4,').Count -ne 1) { return $null }
  $o = @{ text = @{}; sha = @{} }
  for ($k = 1; $k -le $NINZUU_MAX; $k++) { $o.text[$k] = $L1.GetBytes($t.Replace('"n": 4,', ('"n": ' + $k + ','))); $o.sha[$k] = Get-ShaB $o.text[$k] }
  return $o
}
function Find-N($jk, [string]$h) { if ($null -eq $jk) { return 0 }; foreach ($k in $jk.sha.Keys) { if ($jk.sha[$k] -eq $h) { return [int]$k } }; return 0 }
function Get-Ato([string]$n) { if ($n -eq $JSON) { return $script:jAto.sha[$script:hitoN] }; return $MOTO[$n] }
function Get-Ima { $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $Ie $n) }; return $h }
# 前に見る物（替えない物の字・在る物・台の役・hooksPath）。違いを「・」で繋いで返す（空なら合っている）
function Get-Mae {
  $ng = @()
  foreach ($n in $MIRU.Keys) { $h = Get-Sha (Join-Path $Ie $n); if ($h -ne $MIRU[$n]) { $ng += ($n + ' ' + (Short $h) + '（ireru28 の後の字でない）') } }
  foreach ($n in $IRU) { if (-not (Test-Path -LiteralPath (Join-Path $Ie $n) -PathType Leaf)) { $ng += ($n + ' が無い') } }
  $kf = Join-Path $Ie 'kakari.js'
  if (Test-Path -LiteralPath $kf -PathType Leaf) { $kt = ''; try { $kt = [IO.File]::ReadAllText($kf, $U8) } catch { }; foreach ($w in $KAKARI_JI) { if (-not $kt.Contains($w)) { $ng += ('kakari.js に ' + $w + ' の字が無い') } } }
  if (-not (Test-Path -LiteralPath $ClaudeExe -PathType Leaf)) { $ng += ('claude が無い（' + $ClaudeExe + '・別の所なら -ClaudeExe）') }
  foreach ($c in @('gh', 'git')) { if (-not (Get-Command $c -ErrorAction SilentlyContinue)) { $ng += ($c + ' が無い') } }
  $rf = Join-Path $Ie 'machine-role.txt'
  if (Test-Path -LiteralPath $rf -PathType Leaf) { $w = ''; try { $w = (([IO.File]::ReadAllText($rf)).Trim() -split '\s+')[0] } catch { $w = '?' }; if ($w -eq 'second') { $ng += 'machine-role.txt が second（二代目の台）' } }
  $hp = ''
  if (Test-Path -LiteralPath (Join-Path $Clone '.git')) {
    $ErrorActionPreference = 'Continue'; $hp = [string](@(& git.exe -C $Clone config core.hooksPath 2>$null) | Select-Object -First 1); $ErrorActionPreference = 'Stop'
  }
  if ($hp.Trim() -ne '.githooks') { $ng += ('clone の core.hooksPath が .githooks でない（' + $hp.Trim() + '）') }
  return ($ng -join '・')
}
# 家の形：ato（全部後）・mae（どれも前か後）・chigau。json は ireru28 の字（n=1..4）か、この台本の後の字（n=1..4）を受ける。
#   人数（$script:hitoN）は -Ninzuu、渡さなければ家の json の n。
function Get-Katachi($h) {
  $why = @()
  $nJ = Find-N $script:jMae $h[$JSON]; $nA = Find-N $script:jAto $h[$JSON]
  if ($nJ -eq 0 -and $nA -eq 0) { $why += ($JSON + ' ' + (Short $h[$JSON]) + $(if ($h[$JSON] -eq $NAI) { '（ireru28 の後の家でない）' } else { '' })) }
  $script:hitoN = $(if ($Ninzuu -gt 0) { $Ninzuu } elseif ($nA -gt 0) { $nA } elseif ($nJ -gt 0) { $nJ } else { 4 })
  $allAto = $true
  foreach ($n in $Names) {
    if ($n -eq $JSON) { if ($nA -ne $script:hitoN) { $allAto = $false }; continue }
    $a = Get-Ato $n
    if ($h[$n] -ne $a) { $allAto = $false }
    if (-not (($h[$n] -eq $a) -or ($MAE[$n] -contains $h[$n]))) { $why += ($n + ' ' + (Short $h[$n])) }
  }
  if ($why.Count) { return @{ k = 'chigau'; why = ($why -join '・') } }
  if ($allAto) { return @{ k = 'ato'; why = '' } }
  return @{ k = 'mae'; why = '' }
}
$script:shaMae = Get-Ima; $script:shaAto = @{}; $script:hitoN = 4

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
function Put-Kekka29([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru29.ps1 -Commit ' + $Commit + $(if ($Ninzuu -gt 0) { ' -Ninzuu ' + $Ninzuu } else { '' }) + $(if ($Modosu) { ' -Modosu' } else { '' }) + ' / machine: first' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru29-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  $script:shaAto = Get-Ima
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $(if ($Modosu) { '[戻す] ' } else { '[人数 ' + $script:hitoN + '] ' }) + $line)
  foreach ($n in $Names) { $rows += ('  ' + $n + '  前 ' + $script:shaMae[$n] + '  後 ' + $script:shaAto[$n]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru29.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka29 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru29: ' + $line)
  exit $code
}
# 同じ所に一時の名で書いてから一度に入れ替える。掴まれていれば 1 秒おきに 30 秒まで。置いた字が $want なら真
function Put-One([byte[]]$bytes, [string]$to, [string]$want) {
  $tmp = $to + '.ireru29-' + $stamp + '.tmp'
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
# 前に無かった物を家から写しの atokara\ へ移す（消さない）。移せた数を返す
function Move-Atokara([string[]]$list, [string]$bk) {
  $k = 0
  foreach ($n in $list) {
    $f = Join-Path $Ie $n
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { continue }
    $to = Join-Path (Join-Path $bk 'atokara') $n
    New-Parent $to
    if (Test-Path -LiteralPath $to) { $to = $to + '.' + (Get-Date -Format 'HHmmssfff') }
    Move-Item -LiteralPath $f -Destination $to
    $k++
  }
  return $k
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
function Test-IsAto([string]$n, [string]$h) { if ($n -eq $JSON) { return ((Find-N $script:jAto $h) -gt 0) }; return ($h -eq $MOTO[$n]) }
# 戻す時の形：一番新しい写しの shimon.tsv と今の字を比べ、ファイルごとに modosu・sumi・dokeru（前に無かった物を移す）を決める
function Get-Modoshi([string]$bk) {
  $mk = @{}
  foreach ($ln in [IO.File]::ReadAllLines((Join-Path $bk 'shimon.tsv'), $U8)) { $p = $ln.Split("`t"); if ($p.Count -eq 2) { $mk[$p[0]] = $p[1] } }
  $plan = @{}; $why = @()
  foreach ($n in $Names) {
    $cur = Get-Sha (Join-Path $Ie $n); $was = $mk[$n]
    if (-not $was) { $why += ($n + ' 写しに無い'); continue }
    if ($cur -eq $was) { $plan[$n] = 'sumi' }
    elseif ((Test-IsAto $n $cur) -and $was -eq $NAI) { $plan[$n] = 'dokeru' }
    elseif ((Test-IsAto $n $cur) -and (Get-Sha (Join-Path $bk $n)) -eq $was) { $plan[$n] = 'modosu' }
    else { $why += ($n + ' ' + (Short $cur)) }
  }
  return @{ plan = $plan; why = ($why -join '・') }
}

try {
  if (-not $script:node) { Write-End '入れていない：node が無い（js の字を確かめられない）。何も変えていない' 1 }
  if ($Ninzuu -lt 0 -or $Ninzuu -gt $NINZUU_MAX) { Write-End ('入れていない：-Ninzuu は 1〜' + $NINZUU_MAX + '（' + $Ninzuu + '）。何も変えていない') 1 }
  # ---- 1 元の八つ（と ireru28 の json の元）を取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru29-' + $stamp)
  [void](New-Item -ItemType Directory -Force -Path $work)
  if (-not $Src) {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
  }
  $script:motoB = @{}
  $tori = [ordered]@{}; foreach ($n in $Names) { $tori[$n] = @($OKI[$n], $MOTO[$n]) }; $tori['(json-mae)'] = @($JMAE_MOTO, $JMAE_SHA)
  foreach ($n in $tori.Keys) {
    $rel = $tori[$n][0]
    $to = Join-Path $work ('moto-' + ($n -replace '[()]', ''))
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
    if ($h -ne $tori[$n][1]) { Write-End ('入れていない：元の SHA256 が違う（' + $rel + '・' + (Short $h) + '…）。何も変えていない') 1 }
    $script:motoB[$n] = $b
  }
  $script:jAto = Get-JsonKatachi $script:motoB[$JSON]; $script:jMae = Get-JsonKatachi $script:motoB['(json-mae)']
  if ($null -eq $script:jAto -or $null -eq $script:jMae) { Write-End '入れていない：dai-ichidai.json に "n": 4, がちょうど一つ無い。何も変えていない' 1 }

  # ---- 2 家の今の指紋 ----
  $bkMoto = $null
  if ($Modosu) {
    $bkMoto = @(Get-ChildItem -LiteralPath $Ie -Directory -Filter 'backup-w2002-*' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^backup-w2002-[0-9]{8}-[0-9]{6}$' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'shimon.tsv')) } | Sort-Object Name | Select-Object -Last 1)
    if (-not $bkMoto) { Write-End '戻していない：入れた時の写し（backup-w2002-<刻>）が無い。何も変えていない' 1 }
    $bkMoto = $bkMoto[0].FullName
    $m0 = Get-Modoshi $bkMoto
    if ($m0.why) { Write-End ('戻していない：家の指紋が入れた形でも写しの形でもない（' + $m0.why + '）。何も変えていない') 1 }
    if (-not ($m0.plan.Values | Where-Object { $_ -ne 'sumi' })) { Write-End '戻していない：もう戻っている（写しの字）。何も変えていない' 0 }
  } else {
    $k0 = Get-Katachi $script:shaMae
    if ($k0.k -eq 'ato') { Write-End ('入れていない：もう入っている（八つとも後の字・人数 ' + $script:hitoN + '）。何も変えていない') 0 }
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
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru29: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
    Start-Sleep -Milliseconds ([int]($WaitStepSec * 1000))
  }
  $waitSec = [int]((Get-Date) - $t0).TotalSeconds
  $waitTxt = $(if ($waited) { '・' + $waitSec + ' 秒待った' } else { '' })

  # ---- 4 待った後にもう一度指紋を見て、写しを二つ取る ----
  $script:shaMae = Get-Ima
  if ($Modosu) {
    $m1 = Get-Modoshi $bkMoto
    if ($m1.why) { Write-End ('戻していない：待つ間に家の指紋が変わった（' + $m1.why + '）。何も変えていない' + $waitTxt) 1 }
    if (-not ($m1.plan.Values | Where-Object { $_ -ne 'sumi' })) { Write-End ('戻していない：もう戻っている（待つ間に戻った）。何も変えていない' + $waitTxt) 0 }
    $plan = $m1.plan
  } else {
    $k1 = Get-Katachi $script:shaMae
    if ($k1.k -eq 'ato') { Write-End ('入れていない：もう入っている（待つ間に入った）。何も変えていない' + $waitTxt) 0 }
    if ($k1.k -ne 'mae') { Write-End ('入れていない：待つ間に家の指紋が変わった（' + $k1.why + '）。何も変えていない' + $waitTxt) 1 }
    $mr = Get-Mae
    if ($mr) { Write-End ('入れていない：待つ間に前に見る物が変わった（' + $mr + '）。何も変えていない' + $waitTxt) 1 }
  }
  $bkIe = Join-Path $Ie ($(if ($Modosu) { 'backup-w2002-modosu-' } else { 'backup-w2002-' }) + $stamp)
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

  # ---- 5 置き替える（台本の七つが先・hataraki-dai.json は七つが全部合った後）----
  $script:okiErr = ''; $script:i = 0; $script:oita = @(); $script:ng = @(); $script:doketa = 0
  function Invoke-Oki([string[]]$list) {
    try {
      foreach ($n in $list) {
        if ($Modosu) {
          if ($plan[$n] -eq 'sumi') { continue }
          $script:i++; if ($Otosu -eq 'naka' -and $script:i -eq 3) { throw '試し：三つ目で落とす' }
          if ($plan[$n] -eq 'dokeru') { $script:doketa += (Move-Atokara @($n) $bkIe) }
          else {
            $bf = Join-Path $bkMoto $n
            if (-not (Put-One ([IO.File]::ReadAllBytes($bf)) (Join-Path $Ie $n) (Get-Sha $bf))) { throw ($n + ' を戻せなかった') }
          }
        } else {
          if ($script:shaMae[$n] -eq (Get-Ato $n)) { continue }
          $script:i++; if ($Otosu -eq 'naka' -and $script:i -eq 3) { throw '試し：三つ目で落とす' }
          if ($Otosu -eq 'json' -and $n -eq $JSON) { throw '試し：json を置く所で落とす' }
          $b = $(if ($n -eq $JSON) { $script:jAto.text[$script:hitoN] } else { $script:motoB[$n] })
          if (-not (Put-One $b (Join-Path $Ie $n) (Get-Ato $n))) { throw ($n + ' を置けなかった') }
        }
        $script:oita += $n
      }
    } catch { $script:okiErr = $_.Exception.Message; return }
    if ($Otosu -eq 'ato' -and $list -contains 'nidaime-shigoto.ps1') { [IO.File]::AppendAllText((Join-Path $Ie 'nidaime-shigoto.ps1'), "`n{otosu(", $U8) }   # 試しだけ：置いた後に崩す
    # ---- 6 字と構文を見る（駄目なら下で写しから全部戻す）----
    $ima = Get-Ima
    $jsF = @()
    foreach ($n in $list) {
      $w = $(if ($Modosu) { $(if ($plan[$n] -eq 'dokeru') { $NAI } else { (Get-Sha (Join-Path $bkMoto $n)) }) } else { Get-Ato $n })
      if ($Modosu -and $plan[$n] -eq 'sumi') { continue }
      if ($ima[$n] -ne $w) { $script:ng += ($n + ' 字 ' + (Short $ima[$n])); continue }
      $f = Join-Path $Ie $n
      if ($w -eq $NAI) { continue }
      if ($n -like '*.js') { $jsF += $f }
      elseif ($n -like '*.ps1') {
        $tk = $null; $pe = $null
        [void][System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$tk, [ref]$pe)
        if ($pe -and $pe.Count) { $script:ng += ($n + ' 構文の誤り ' + $pe.Count) }
      } elseif ($n -like '*.json') {
        try { $jo = [IO.File]::ReadAllText($f, $U8) | ConvertFrom-Json; if (-not $Modosu -and [int]$jo.n -ne $script:hitoN) { $script:ng += ($n + ' n=' + $jo.n) } } catch { $script:ng += ($n + ' JSON でない') }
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
    if ($Modosu) { Write-End ('戻した（' + $oita.Count + ' のファイルを入れる前の形に戻した・前に無かった ' + $script:doketa + ' は消さずに ' + $bkIe + '\atokara へ移した・settings.json は触っていない）' + $waitTxt) 0 }
    Write-End ('入れた（八つとも後の字・人数 ' + $script:hitoN + '・js と ps1 の構文の誤り 0・置いた ' + $oita.Count + '・settings.json と予定表は触っていない・写し ' + $bkIe + '）' + $waitTxt) 0
  }
  # ---- 落ちた・合わない：写しから全部戻す（前に在った物は字ごと・前に無かった物は atokara へ移す）----
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
  $back = @($Names | Where-Object { $script:shaMae[$_] -ne $NAI })
  $nakatta = @($Names | Where-Object { $script:shaMae[$_] -eq $NAI })
  $deadline = (Get-Date).AddSeconds(30); $modoshi = $false; $err = ''
  while ($true) {
    try {
      foreach ($n in $back) { if ((Get-Sha (Join-Path $Ie $n)) -ne $script:shaMae[$n]) { Copy-Item -LiteralPath (Join-Path $maeDir $n) -Destination (Join-Path $Ie $n) -Force } }
      [void](Move-Atokara $nakatta $bkIe)
      $same = $true; foreach ($n in $Names) { if ((Get-Sha (Join-Path $Ie $n)) -ne $script:shaMae[$n]) { $same = $false } }
      if ($same) { $modoshi = $true; break }
    } catch { $err = $_.Exception.GetType().Name }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds 1
  }
  $head = $(if ($Modosu) { '戻していない：' } else { '入れていない：' })
  if ($modoshi) { Write-End ($head + $why + '。家を始める前の形に戻した（前に在った物は字ごと・前に無かった物は消さずに ' + $bkIe + '\atokara へ移した）' + $waitTxt) 1 }
  Write-End ('置いた後に落ち、戻しも 30 秒で済まなかった（' + $why + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
