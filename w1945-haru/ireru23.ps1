# 紙 1945：ireru23.ps1 ＝ ireru22 の七つ（紙 1930）に、紙 1923 の直し（台の設定 hataraki-dai.ps1・番号の無い紙の印 kami-in.js）を
#   紙 1930 の字へ当て直した物を足して、九つを一度に入れる一本（ireru22.ps1 と同じ作り）。ireru20・21・22 のどの後の家でも、これ一本で済む。
#   二代目は hataraki-dai.json を置かない（無ければ二代目の今の値・人数 12）。この台本は hataraki-dai.json を置かない・触らない。
#   入れる物（w1945-haru/ato/ の九つ・家での置き場は $OKI）：
#     nidaime-shigoto.ps1（紙 1930 の字 fb4e8025 ＋紙 1923：台の設定を読む・番号の無い紙は kami-in で一台だけが取る・人数は設定の n（無ければ 12））
#     nidaime-iki.ps1（紙 1930 の字 1d8c94a3 ＋紙 1923：omosa-kazoe.js --dai を設定の daiNo（無ければ 2））
#     sagyouba.ps1（紙 1930 の字 f55bd16c ＋紙 1923：紙の枝の頭を設定の edaMae（無ければ nidaime/w））
#     hataraki-dai.ps1（新しい・紙 1923 の字の n の既定 8 → 12・n は 1〜12）・kami-in.js（新しい・紙 1923 の字そのまま）
#     omosa-kazoe.js・kumo-set.ps1・hooks-w1166\byou-tasu.js・hooks-w1166\block-wait.js（ireru22 の後の字そのまま）
#   受ける「前の形」＝ ireru20 の後（＝ireru21 の前）・ireru21 の後・ireru22 の後のどれかの字（一つずつ見る・混ざっていてもよい）。
#     新しい二つ（hataraki-dai.ps1・kami-in.js）は「無い」だけを受ける（紙 1923 の字が置かれた家は受けない＝何も変えない）。
#   替えないが同じ字であるのを見る物（$MIRU）：push-mine.ps1・hooks-w1166\mae-timeout.js・hataraki-dai.json が無い事。違えば何も変えない。
#   中でやる事（ireru22 と同じ）：
#     1 -Commit の版から w1945-haru/ato/ の九つを取り、SHA256 を下の決めた字（$ATO）と比べる。一つでも違えば何も変えずに終わる。
#     2 家の今の指紋を見る。九つのどれかが受ける字でない、か $MIRU が違えば何も変えずに終わる。九つとも後なら「もう入っている」。
#     3 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#       60 分で動いたままなら入れずに終わる。待ち終わった所から終わりまで押しの錠を持つ。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w1945-<刻>\ と %TEMP%\ireru23-<刻>\mae\・無かった物は「無い」と控える）。
#     5 九つを置き替える（hataraki-dai.ps1・kami-in.js・byou-tasu.js を、それを引く物より先に置く）。
#     6 九つの字と ps1 の構文・js の構文（node --check）を見る。一つでも違う・途中で落ちた時は、写しから戻す（前に在った物は字ごと戻す。
#       前に無かった物は消さずに残す＝戻った形はそれを引かない）。掴まれていれば 1 秒おきに 30 秒まで試す。
#   結果は <Ie>\ireru23.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1945-ireru23.md（ireru22 と同じ道・家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。ファイルは消さない。nidaime-heiretsu.txt も触らない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1945-haru/ato/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（置いた後にわざと字を崩す）・naka（三つ目を置いた所で落とす）
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$NoKekka,
  [string]$LockName = 'Local\ClaudeGitPushGate',
  [double]$WaitStepSec = 10,
  [double]$WaitMaxMin = 60,
  [string]$Otosu = ''
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru23.log'
$KekkaMei = 'w1945-ireru23.md'
$NAI = '(無い)'
# 置く九つ（家での道 → GitHub の w1945-haru/ato/ の下の名）。並びが置く順（引かれる物が先：hataraki-dai.ps1・kami-in.js・byou-tasu.js）。
$OKI = [ordered]@{
  'hataraki-dai.ps1'           = 'hataraki-dai.ps1'
  'kami-in.js'                 = 'kami-in.js'
  'nidaime-iki.ps1'            = 'nidaime-iki.ps1'
  'nidaime-shigoto.ps1'        = 'nidaime-shigoto.ps1'
  'sagyouba.ps1'               = 'sagyouba.ps1'
  'omosa-kazoe.js'             = 'omosa-kazoe.js'
  'kumo-set.ps1'               = 'kumo-set.ps1'
  'hooks-w1166\byou-tasu.js'   = 'byou-tasu.js'
  'hooks-w1166\block-wait.js'  = 'block-wait.js'
}
# 後の字（commit に入った LF の字）
$ATO = @{
  'hataraki-dai.ps1'           = '0bed3128943a384c81c2810b344b4d2331c79cb533866c05a723839587907a15'
  'kami-in.js'                 = '29b3a62736ddd52794bae546bfe01f2d6c2d6d13c9748eacb65426fe9604073c'
  'nidaime-iki.ps1'            = '2aefa3a72a9a04473b0e954fc37f51c6813321de455a04ea82df901055bb7963'
  'nidaime-shigoto.ps1'        = '19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642'
  'sagyouba.ps1'               = '5d89ea48732fb31480d3a67c8f11e266b0be657df4ddce209fcbd29fceab40e2'
  'omosa-kazoe.js'             = '2f18de8351f87f2fe3452f208107957cbbe000e13257d5046188e36ae7df3454'
  'kumo-set.ps1'               = 'b10b0ac81a82424f6fc636da80cbade93866e37a16e3810b92816d6bd137f58f'
  'hooks-w1166\byou-tasu.js'   = 'ada39793dc6a3dc77425f7b2f0d01252d9435c531e4793611890f138d87f8b49'
  'hooks-w1166\block-wait.js'  = 'd25228c2e9f9833174d624e11b5ff61134047d36b632567207671e86fc0ae45e'
}
# 前の形として受ける字（後の字もいつも受ける・Get-Katachi）：ireru20 の後（＝ireru21 の前）・ireru21 の後・ireru22 の後・前に無かった物は「無い」・
#   kumo-set は今の字と、紙 1927 の一行が作業場の写し（CRLF）から入れた字
$MAE = @{
  'hataraki-dai.ps1'           = @($NAI)
  'kami-in.js'                 = @($NAI)
  'nidaime-iki.ps1'            = @('ca917696ccf465a2ab094790d2332c238063859182eb4b23b9ee9fefa1c313d5', '1d8c94a3e6d4048c43c3918a4b2a260cc39b08a2082a05bcba9e558b198efa98')
  'nidaime-shigoto.ps1'        = @('7d6120904c971e690a83629543cb098b93609fe70e4759af5bb083e49b9b1594', 'ecb19bb0b9b5786d83b8d3ad964862c8001c991ff5969c6e8f56ffeebd91a18f', 'fb4e8025786f19ae23df7e9cf18f45cd1092a2d868e696c934dd08e56ae6f974')
  'sagyouba.ps1'               = @('37d2405b91a7b45cf105a9d308c0b9fad4efaaffd169055fad7c9f7a5f9bb8e2', 'f55bd16cc993ea5a9eae6f73699f304333246107f7dad54d195d0a92575fc351')
  'omosa-kazoe.js'             = @('4aaf50b74d16e12a959be1c5c58f7dde181b6b805a03cebf4df7244f12b941c6')
  'kumo-set.ps1'               = @('75ec45ff0704d5aaf31b2666b547d9d4dfe98a4db2ab4bcc2af89db7bff562fb', '037e65ed730bfde530bf63948fed97ab0222b97507cde7c6e93a2c9f2e8b95b9')
  'hooks-w1166\byou-tasu.js'   = @($NAI)
  'hooks-w1166\block-wait.js'  = @('215c4ea5e5e992476b9d288dc28ad2d8b68b737e0245fd7128e0edcdfa3d1386', 'd0cf1563e5e6f873a2393c223fdc4aa90e61fafab939f41fe4ae0016bb313e68')
}
# 替えないが、この字でなければ入れない物（ireru22 の前提と同じ字・hataraki-dai.json は二代目には無い事）
$MIRU = [ordered]@{
  'push-mine.ps1'              = 'd783397e507cb49f7a35a221fd9aa9136798b37443a6150e1b04d9f0db2eca4a'
  'hooks-w1166\mae-timeout.js' = '014411334d2d7f8bd8e8c1f8617cb958f9aa52df17e8a1e0414c43d69963e074'
  'hataraki-dai.json'          = $NAI
}
$Names = @($OKI.Keys)

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
function Test-Parse([string]$p) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return ($e.Count -eq 0) }
function Test-NodeCheck([string]$p) {
  $nd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nd) { return $true }   # node が無い台では js の構文は見ない（字の SHA256 は見ている）
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $nd.Source; $psi.Arguments = ('--check "' + $p + '"')
  $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
  $pr = [Diagnostics.Process]::Start($psi)
  $null = $pr.StandardOutput.ReadToEndAsync(); $null = $pr.StandardError.ReadToEndAsync()
  if (-not $pr.WaitForExit(30000)) { try { $pr.Kill() } catch { }; return $false }
  return ($pr.ExitCode -eq 0)
}
function Get-Ima { $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $Ie $n) }; return $h }
function Get-Miru { $ng = @(); foreach ($n in $MIRU.Keys) { $h = Get-Sha (Join-Path $Ie $n); if ($h -ne $MIRU[$n]) { $ng += ($n + ' ' + (Short $h)) } }; return ($ng -join '・') }
function Get-Katachi($h) {
  $allAto = $true; $allMae = $true; $why = @()
  foreach ($n in $Names) {
    if ($h[$n] -ne $ATO[$n]) { $allAto = $false }
    if ($h[$n] -ne $ATO[$n] -and $MAE[$n] -notcontains $h[$n]) { $allMae = $false; $why += ($n + ' ' + (Short $h[$n])) }
  }
  if ($allAto) { return @{ k = 'ato'; why = '' } }
  if ($allMae) { return @{ k = 'mae'; why = '' } }
  return @{ k = 'chigau'; why = ($why -join '・') }
}
$script:shaMae = Get-Ima; $script:shaAto = @{}

# ireru20 の Invoke-Gh60・Put-Kekka20 と同じ道（gh の字は出さない・一つの gh は 60 秒で切る）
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
function Put-Kekka23([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru23.ps1 -Commit ' + $Commit + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru23-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  $script:shaAto = Get-Ima
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $line)
  foreach ($n in $Names) { $rows += ('  ' + $n + '  前 ' + $script:shaMae[$n] + '  後 ' + $script:shaAto[$n]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru23.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka23 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru23: ' + $line)
  exit $code
}
$script:gate = $null; $script:got = $false

try {
  # ---- 1 元の九つを取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru23-' + $stamp)
  $moto = Join-Path $work 'ato'
  [void](New-Item -ItemType Directory -Force -Path $moto)
  if ($Src) {
    foreach ($n in $Names) {
      $s = Join-Path $Src ('w1945-haru\ato\' + $OKI[$n])
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $OKI[$n] + '）。何も変えていない') 1 }
      Copy-Item -LiteralPath $s -Destination (Join-Path $moto $OKI[$n]) -Force
    }
  } else {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
    foreach ($n in $Names) {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1945-haru/ato/' + $OKI[$n]
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $moto $OKI[$n]) } catch { Write-End ('入れていない：元が取れない（w1945-haru/ato/' + $OKI[$n] + '）。何も変えていない') 1 }
    }
  }
  foreach ($n in $Names) {
    $h = Get-Sha (Join-Path $moto $OKI[$n])
    if ($h -ne $ATO[$n]) { Write-End ('入れていない：元の SHA256 が違う（w1945-haru/ato/' + $OKI[$n] + '・' + (Short $h) + '…）。何も変えていない') 1 }
  }

  # ---- 2 家の今の指紋 ----
  $k0 = Get-Katachi $script:shaMae
  if ($k0.k -eq 'ato') { Write-End '入れていない：もう入っている（九つとも後の字）。何も変えていない' 0 }
  if ($k0.k -ne 'mae') { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（' + $k0.why + '）。何も変えていない') 1 }
  $mr = Get-Miru
  if ($mr) { Write-End ('入れていない：替えない三つの指紋が前提と違う（' + $mr + '）。何も変えていない') 1 }

  # ---- 3 押しと紙の走りが動いていないか（10 秒おき・60 分まで・ireru20 の 3 の段と同じ）----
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
    if ($el -ge $WaitMaxMin) { Write-End ('入れていない：' + $WaitMaxMin + ' 分待っても動いたまま（' + $busy + '）。何も変えていない') 1 }
    $m = [int][math]::Floor($el)
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru23: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
    Start-Sleep -Milliseconds ([int]($WaitStepSec * 1000))
  }
  $waitSec = [int]((Get-Date) - $t0).TotalSeconds
  $waitTxt = $(if ($waited) { '・' + $waitSec + ' 秒待った' } else { '' })

  # ---- 4 待った後にもう一度指紋を見て、写しを二つ取る ----
  $script:shaMae = Get-Ima
  $k1 = Get-Katachi $script:shaMae
  if ($k1.k -eq 'ato') { Write-End ('入れていない：もう入っている（待つ間に入った）。何も変えていない' + $waitTxt) 0 }
  if ($k1.k -ne 'mae') { Write-End ('入れていない：待つ間に家の指紋が変わった（' + $k1.why + '）。何も変えていない' + $waitTxt) 1 }
  $mr = Get-Miru
  if ($mr) { Write-End ('入れていない：待つ間に替えない三つの指紋が変わった（' + $mr + '）。何も変えていない' + $waitTxt) 1 }
  $bkIe = Join-Path $Ie ('backup-w1945-' + $stamp)
  $mae = Join-Path $work 'mae'
  foreach ($d in @($bkIe, $mae)) {
    [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'hooks-w1166'))
    $mk = @()
    foreach ($n in $Names) {
      $f = Join-Path $Ie $n
      if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $d $n) -Force; $mk += ($n + "`t" + $script:shaMae[$n]) }
      else { $mk += ($n + "`t" + $NAI) }
    }
    [IO.File]::WriteAllText((Join-Path $d 'shimon.tsv'), (($mk -join "`n") + "`n"), $U8)
    foreach ($n in $Names) { if ($script:shaMae[$n] -ne $NAI -and (Get-Sha (Join-Path $d $n)) -ne $script:shaMae[$n]) { Write-End ('入れていない：写しの字が今の家と違う（' + $n + '）。何も変えていない' + $waitTxt) 1 } }
  }

  # ---- 5 九つを置き替える（並びの順：引かれる物が先）----
  $okiErr = ''; $i = 0
  try {
    foreach ($n in $Names) {
      $i++
      if ($Otosu -eq 'naka' -and $i -eq 3) { throw '試し：三つ目で落とす' }
      Copy-Item -LiteralPath (Join-Path $moto $OKI[$n]) -Destination (Join-Path $Ie $n) -Force
    }
  } catch { $okiErr = $_.Exception.Message }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText((Join-Path $Ie 'nidaime-shigoto.ps1'), '#otosu', $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 九つの字と構文を見て、駄目なら戻す ----
  $ima = Get-Ima
  $ng = @()
  foreach ($n in $Names) {
    if ($ima[$n] -ne $ATO[$n]) { $ng += ($n + ' 字 ' + (Short $ima[$n])) }
    elseif ($n -like '*.ps1' -and -not (Test-Parse (Join-Path $Ie $n))) { $ng += ($n + ' 構文') }
    elseif ($n -like '*.js' -and -not (Test-NodeCheck (Join-Path $Ie $n))) { $ng += ($n + ' 構文') }
  }
  if (-not $okiErr -and $ng.Count -eq 0) { Write-End ('入れた（九つとも後の字・ps1 と js の構文の誤り 0・写し ' + $bkIe + '）' + $waitTxt) 0 }
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
  # 前に在った物だけ字ごと戻す（前に無かった hataraki-dai.ps1・kami-in.js・byou-tasu.js は残す＝戻った形は引かない）
  $Modosu = @($Names | Where-Object { $script:shaMae[$_] -ne $NAI })
  $deadline = (Get-Date).AddSeconds(30); $modoshi = $false; $err = ''
  while ($true) {
    try {
      foreach ($n in $Modosu) { $b = Join-Path $mae $n; if (Test-Path -LiteralPath $b -PathType Leaf) { Copy-Item -LiteralPath $b -Destination (Join-Path $Ie $n) -Force } }
      $same = $true; foreach ($n in $Modosu) { if ((Get-Sha (Join-Path $Ie $n)) -ne $script:shaMae[$n]) { $same = $false } }
      if ($same) { $modoshi = $true; break }
    } catch { $err = $_.Exception.GetType().Name }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds 1
  }
  if ($modoshi) { Write-End ('入れていない：' + $why + '。前から在った物を入れる前の字に戻した（前に無かった物は消さずに残した・戻った形は読まない）' + $waitTxt) 1 }
  Write-End ('入れた後に落ち、戻しも 30 秒で済まなかった（' + $why + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
