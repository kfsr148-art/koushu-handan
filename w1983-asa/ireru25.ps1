# 紙 1983：ireru25.ps1 ＝ やめた朝の再起動（ClaudeDailyReboot・ClaudeNidaimeReboot は無効）の刻の帯で、待つ・始めない・黙る所を外した
#   十三の台本を一度に入れる一本（ireru23.ps1 と同じ作り・w1983-asa/ato/）。外したのは刻の条件だけ。
#   残す物：30 分止まったら再起動する仕組み（nidaime-jibun-saiki.ps1・JibunSaiki）・遅い時の再起動・再起動の途中は切らない決め（quiet-band.ps1 の
#     出来事で立つ静かな帯）・走っている仕事を守る錠（押しの錠・nidaime-*.lock）・使用量の止まり（reboot-hold.js --usage-only）。どれも替えない。
#   入れる物（家での置き場＝w1983-asa/ato/ の名）：
#     reboot-soon.js（①05:00〜05:30 ②05:30〜07:00 ③05:20 越えの三つの帯を外し、いつも始めてよい）・turn-mark.js（05:20〜07:00 に下請けを区切らせる帯）
#     hayaku-ban.js・heiretsu-check.js・idle-wake.js（三か所）・mimawari-w953.js・queue-next.js（二か所）・shadow-run.js・stop-steps.js・
#     tsumari-ban.js（band()）・push-plan.ps1・kumo-wait.ps1（二か所）・jam-watch.ps1 の 05:25〜06:15 の「再起動の帯」
#   local-run.ps1 は替えない（刻の判じは reboot-soon.js を引くだけなので、reboot-soon.js の直しで断らなくなる）。
#   受ける「前の形」＝ 12-31 に二代目で読んだ今の字だけ。後の字なら「もう入っている」。ほかの字なら何も変えない。
#   中でやる事（ireru23 と同じ）：
#     1 -Commit の版から w1983-asa/ato/ の十三を取り、SHA256 を下の決めた字（$ATO）と比べる。一つでも違えば何も変えずに終わる。
#     2 家の今の指紋を見る。十三のどれかが受ける字でなければ何も変えずに終わる。十三とも後なら「もう入っている」。
#     3 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#       60 分で動いたままなら入れずに終わる。待ち終わった所から終わりまで押しの錠を持つ。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w1983-<刻>\ と %TEMP%\ireru25-<刻>\mae\）。
#     5 十三を置き替える。
#     6 十三の字と ps1 の構文・js の構文（node --check）を見る。一つでも違う・途中で落ちた時は、写しから字ごと戻す（30 秒まで試す）。
#   結果は <Ie>\ireru25.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1983-ireru25.md（ireru23 と同じ道・家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1983-asa/ato/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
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
$logF = Join-Path $Ie 'ireru25.log'
$KekkaMei = 'w1983-ireru25.md'
$NAI = '(無い)'
# 置く十三（家での道 → GitHub の w1983-asa/ato/ の下の名）
$OKI = [ordered]@{
  'reboot-soon.js'       = 'reboot-soon.js'
  'turn-mark.js'         = 'turn-mark.js'
  'hayaku-ban.js'        = 'hayaku-ban.js'
  'heiretsu-check.js'    = 'heiretsu-check.js'
  'idle-wake.js'         = 'idle-wake.js'
  'mimawari-w953.js'     = 'mimawari-w953.js'
  'queue-next.js'        = 'queue-next.js'
  'shadow-run.js'        = 'shadow-run.js'
  'stop-steps.js'        = 'stop-steps.js'
  'tsumari-ban.js'       = 'tsumari-ban.js'
  'push-plan.ps1'        = 'push-plan.ps1'
  'kumo-wait.ps1'        = 'kumo-wait.ps1'
  'jam-watch.ps1'        = 'jam-watch.ps1'
}
# 後の字（commit に入った字・.gitattributes が * -text）
$ATO = @{
  'reboot-soon.js'       = '789a2fc660a4cc6b3a518d314d37701202aa39b50157c96c095eef28dd084eeb'
  'turn-mark.js'         = '2afbc89993ef40ab5aa7585650b2e82581bba2e48d5fc3b8da2ade78e435ba6e'
  'hayaku-ban.js'        = '8629289a00fdc0f3d95446f0b0e919643d2473955ae3b8d432c9d9f26bbe5740'
  'heiretsu-check.js'    = '7ba79781f4a25105e6a644d83d2addbf8680ddb5f9fd5713cb2a1bf14e22dbbe'
  'idle-wake.js'         = 'a12b61341042b769803c34e04117cb938e0f153fcb547319a71dd876ae8c1eb5'
  'mimawari-w953.js'     = 'fc6f58d789419e6e00a88b7525e20d52b2712672082f42522c934a88a465932d'
  'queue-next.js'        = '04f40975aa5cb3882f4eb4fda3ba3bbd64fb9172cac8158d0b8c76c8f8a3744b'
  'shadow-run.js'        = '7d5a3e25f5cc3e6329aea61ebce77dcd3171d9b1195bb6a375f711c1e3933c44'
  'stop-steps.js'        = '24672f58fab3b957ec18c1de807dbc91f0cfb7476038268413b786a1a91f39d0'
  'tsumari-ban.js'       = '9a0d42efa67a5c7c53ca9d6ddc3da711678d6c642708cdf61d3417bae91c0809'
  'push-plan.ps1'        = '2244f9da74f98c807b93f2c41b6c80c66213f5f330c1dd2b608cc628c58507d2'
  'kumo-wait.ps1'        = '88771279cdc2a5897035741080de0e87bfbcd3e46d9d61c120f51d05582e26fc'
  'jam-watch.ps1'        = '721fe7a2f5bdd8023835f9de456d75b7026d0995550c678ef6a00aa5918e94a9'
}
# 前の形として受ける字（12-31 に二代目で読んだ今の字）
$MAE = @{
  'reboot-soon.js'       = @('e01494bb2686d104194c6125aefc575ac6f642d7bbc9984a3aa1f77e3c0df5b2')
  'turn-mark.js'         = @('5d3d7ef3e41e2bd6aaed591d48095f27a6a5dc7e3cc5949f0acc831d7ce1c03c')
  'hayaku-ban.js'        = @('dc253582259d8fd3f8f78f98fdcf8e2b462b0541f8978ac319bd133278046fee')
  'heiretsu-check.js'    = @('8b9675fcea347ed56c388df25a18c37c2531d6b87dfac72429f7ddd6dc69aba6')
  'idle-wake.js'         = @('4d5961444653f7221b259a1680f0692086bec8d5ab6e1c3c6d2d886482965f76')
  'mimawari-w953.js'     = @('734da1806c8522243eacd237cd35ec8cc47c66b438ae5e620dccb8f880247506')
  'queue-next.js'        = @('e127bf15ba7216f23d1071a3ae1625ca4c63ff17660b67c01925fe9f443994e0')
  'shadow-run.js'        = @('05035da2c15060c940e72dd92fa14bbf9d0be6cc87a9dccf2194027061dcb3c0')
  'stop-steps.js'        = @('5033993715c63042f341167de5385135adf34f640706d772ab3633441cec97ff')
  'tsumari-ban.js'       = @('db7e75acb839bb9b0b4287ac381046a06f7dcd37ce57e0e5a2f01f53784fabac')
  'push-plan.ps1'        = @('14a6313237d28c97a2dbbefb4f0747f43c60a8cd23e1d20bfbaf1486a7dc475f')
  'kumo-wait.ps1'        = @('06d69c19887bbcea7fe44e48058a9e241be77604af3675419fbee53c6b20e04e')
  'jam-watch.ps1'        = @('d2bdb21e641f4aab22bd8ae0fb99f0d4b437ce5573ff71ec97b08fa8a930cc8b')
}
# 替えないが見る物は無い（ireru23 の $MIRU の形だけ残す）
$MIRU = [ordered]@{}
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
function Put-Kekka25([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru25.ps1 -Commit ' + $Commit + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru25-kekka-' + $stamp + '.json')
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
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru25.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka25 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru25: ' + $line)
  exit $code
}
$script:gate = $null; $script:got = $false

try {
  # ---- 1 元の十三を取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru25-' + $stamp)
  $moto = Join-Path $work 'ato'
  [void](New-Item -ItemType Directory -Force -Path $moto)
  if ($Src) {
    foreach ($n in $Names) {
      $s = Join-Path $Src ('w1983-asa\ato\' + $OKI[$n])
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $OKI[$n] + '）。何も変えていない') 1 }
      Copy-Item -LiteralPath $s -Destination (Join-Path $moto $OKI[$n]) -Force
    }
  } else {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
    foreach ($n in $Names) {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1983-asa/ato/' + $OKI[$n]
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $moto $OKI[$n]) } catch { Write-End ('入れていない：元が取れない（w1983-asa/ato/' + $OKI[$n] + '）。何も変えていない') 1 }
    }
  }
  foreach ($n in $Names) {
    $h = Get-Sha (Join-Path $moto $OKI[$n])
    if ($h -ne $ATO[$n]) { Write-End ('入れていない：元の SHA256 が違う（w1983-asa/ato/' + $OKI[$n] + '・' + (Short $h) + '…）。何も変えていない') 1 }
  }

  # ---- 2 家の今の指紋 ----
  $k0 = Get-Katachi $script:shaMae
  if ($k0.k -eq 'ato') { Write-End '入れていない：もう入っている（十三とも後の字）。何も変えていない' 0 }
  if ($k0.k -ne 'mae') { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（' + $k0.why + '）。何も変えていない') 1 }
  $mr = Get-Miru
  if ($mr) { Write-End ('入れていない：替えない物の指紋が前提と違う（' + $mr + '）。何も変えていない') 1 }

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
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru25: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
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
  if ($mr) { Write-End ('入れていない：待つ間に替えない物の指紋が変わった（' + $mr + '）。何も変えていない' + $waitTxt) 1 }
  $bkIe = Join-Path $Ie ('backup-w1983-' + $stamp)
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

  # ---- 5 十三を置き替える（並びの順：引かれる物が先）----
  $okiErr = ''; $i = 0
  try {
    foreach ($n in $Names) {
      $i++
      if ($Otosu -eq 'naka' -and $i -eq 3) { throw '試し：三つ目で落とす' }
      Copy-Item -LiteralPath (Join-Path $moto $OKI[$n]) -Destination (Join-Path $Ie $n) -Force
    }
  } catch { $okiErr = $_.Exception.Message }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText((Join-Path $Ie 'kumo-wait.ps1'), '#otosu', $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 十三の字と構文を見て、駄目なら戻す ----
  $ima = Get-Ima
  $ng = @()
  foreach ($n in $Names) {
    if ($ima[$n] -ne $ATO[$n]) { $ng += ($n + ' 字 ' + (Short $ima[$n])) }
    elseif ($n -like '*.ps1' -and -not (Test-Parse (Join-Path $Ie $n))) { $ng += ($n + ' 構文') }
    elseif ($n -like '*.js' -and -not (Test-NodeCheck (Join-Path $Ie $n))) { $ng += ($n + ' 構文') }
  }
  if (-not $okiErr -and $ng.Count -eq 0) { Write-End ('入れた（十三とも後の字・ps1 と js の構文の誤り 0・写し ' + $bkIe + '）' + $waitTxt) 0 }
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
  # 前に在った物だけ字ごと戻す（十三とも前から在る＝戻った形は引かない）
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
