# 紙 1982：ireru24.ps1 ＝ 返りの終わりの「確かめ：」を機械が走らせ直して照らす仕組み（記録だけ）を、二代目に一行で入れる一本（ireru23.ps1 と同じ作り）。
#   入れる物（w1982-kensan/ato/ の二つ・家での置き場は $OKI）：
#     kensan.js（新しい・紙 1890 の字＋紙 1982：--kiroku で iki\kensan.jsonl に一行・iki\kensan-hi.json に日ごとの数）
#     nidaime-shigoto.ps1（ireru23 の後の字 19e90426 ＋紙 1982：紙の決まりに確かめの二行と下請けにも同じ二行・Test-Kensan（記録だけ）・Push-Kensan）
#   受ける「前の形」＝ ireru23 の後（shigoto 19e90426・kensan.js は無い）。後の字ならいつも受ける（「もう入っている」）。
#   紙 1980・1981 の物は、この紙を作った時（12-31 09:0x）の origin/main に無かったので入れていない。
#   中でやる事（ireru23 と同じ）：
#     1 -Commit の版から w1982-kensan/ato/ の二つを取り、SHA256 を下の決めた字（$ATO）と比べる。一つでも違えば何も変えずに終わる。
#     2 家の今の指紋を見る。二つのどれかが受ける字でなければ何も変えずに終わる。二つとも後なら「もう入っている」。
#     3 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#       60 分で動いたままなら入れずに終わる。待ち終わった所から終わりまで押しの錠を持つ。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w1982-<刻>\ と %TEMP%\ireru24-<刻>\mae\・無かった物は「無い」と控える）。
#     5 二つを置き替える（kensan.js を、それを引く shigoto より先に置く）。
#     6 二つの字と構文（ps1 は字の木・js は node --check）を見る。違う・途中で落ちた時は、写しから戻す（前に在った shigoto は字ごと戻す。
#       前に無かった kensan.js は消さずに残す＝戻った shigoto はそれを引かない）。掴まれていれば 1 秒おきに 30 秒まで試す。
#   結果は <Ie>\ireru24.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1982-ireru24.md（ireru23 と同じ道・家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender・hook は触らない。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1982-kensan/ato/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（置いた後にわざと字を崩す）・naka（二つ目を置く所で落とす）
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
$logF = Join-Path $Ie 'ireru24.log'
$KekkaMei = 'w1982-ireru24.md'
$NAI = '(無い)'
$OKI = [ordered]@{
  'kensan.js'           = 'kensan.js'
  'nidaime-shigoto.ps1' = 'nidaime-shigoto.ps1'
}
$ATO = @{
  'kensan.js'           = '93f1d020f73ae40f6fe1d1c306d22576f4af63ada1625ff9c9f3cbc818b7b4b5'
  'nidaime-shigoto.ps1' = '7dba2b465a0254360087babd71cc7ece3351c83e697123e64765271c9de57c3b'
}
$MAE = @{
  'kensan.js'           = @($NAI)
  'nidaime-shigoto.ps1' = @('19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642')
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
  if (-not $nd) { return $true }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $nd.Source; $psi.Arguments = ('--check "' + $p + '"')
  $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
  $pr = [Diagnostics.Process]::Start($psi)
  $null = $pr.StandardOutput.ReadToEndAsync(); $null = $pr.StandardError.ReadToEndAsync()
  if (-not $pr.WaitForExit(30000)) { try { $pr.Kill() } catch { }; return $false }
  return ($pr.ExitCode -eq 0)
}
function Get-Ima { $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $Ie $n) }; return $h }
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
function Put-Kekka24([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru24.ps1 -Commit ' + $Commit + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru24-kekka-' + $stamp + '.json')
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
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru24.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka24 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru24: ' + $line)
  exit $code
}
$script:gate = $null; $script:got = $false

try {
  # ---- 1 元の二つを取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru24-' + $stamp)
  $moto = Join-Path $work 'ato'
  [void](New-Item -ItemType Directory -Force -Path $moto)
  if ($Src) {
    foreach ($n in $Names) {
      $s = Join-Path $Src ('w1982-kensan\ato\' + $OKI[$n])
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $OKI[$n] + '）。何も変えていない') 1 }
      Copy-Item -LiteralPath $s -Destination (Join-Path $moto $OKI[$n]) -Force
    }
  } else {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
    foreach ($n in $Names) {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1982-kensan/ato/' + $OKI[$n]
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $moto $OKI[$n]) } catch { Write-End ('入れていない：元が取れない（w1982-kensan/ato/' + $OKI[$n] + '）。何も変えていない') 1 }
    }
  }
  foreach ($n in $Names) {
    $h = Get-Sha (Join-Path $moto $OKI[$n])
    if ($h -ne $ATO[$n]) { Write-End ('入れていない：元の SHA256 が違う（w1982-kensan/ato/' + $OKI[$n] + '・' + (Short $h) + '…）。何も変えていない') 1 }
  }

  # ---- 2 家の今の指紋 ----
  $k0 = Get-Katachi $script:shaMae
  if ($k0.k -eq 'ato') { Write-End '入れていない：もう入っている（二つとも後の字）。何も変えていない' 0 }
  if ($k0.k -ne 'mae') { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（' + $k0.why + '）。何も変えていない') 1 }

  # ---- 3 押しと紙の走りが動いていないか（10 秒おき・60 分まで・ireru23 の 3 の段と同じ）----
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
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru24: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
    Start-Sleep -Milliseconds ([int]($WaitStepSec * 1000))
  }
  $waitSec = [int]((Get-Date) - $t0).TotalSeconds
  $waitTxt = $(if ($waited) { '・' + $waitSec + ' 秒待った' } else { '' })

  # ---- 4 待った後にもう一度指紋を見て、写しを二つ取る ----
  $script:shaMae = Get-Ima
  $k1 = Get-Katachi $script:shaMae
  if ($k1.k -eq 'ato') { Write-End ('入れていない：もう入っている（待つ間に入った）。何も変えていない' + $waitTxt) 0 }
  if ($k1.k -ne 'mae') { Write-End ('入れていない：待つ間に家の指紋が変わった（' + $k1.why + '）。何も変えていない' + $waitTxt) 1 }
  $bkIe = Join-Path $Ie ('backup-w1982-' + $stamp)
  $mae = Join-Path $work 'mae'
  foreach ($d in @($bkIe, $mae)) {
    [void](New-Item -ItemType Directory -Force -Path $d)
    $mk = @()
    foreach ($n in $Names) {
      $f = Join-Path $Ie $n
      if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $d $n) -Force; $mk += ($n + "`t" + $script:shaMae[$n]) }
      else { $mk += ($n + "`t" + $NAI) }
    }
    [IO.File]::WriteAllText((Join-Path $d 'shimon.tsv'), (($mk -join "`n") + "`n"), $U8)
    foreach ($n in $Names) { if ($script:shaMae[$n] -ne $NAI -and (Get-Sha (Join-Path $d $n)) -ne $script:shaMae[$n]) { Write-End ('入れていない：写しの字が今の家と違う（' + $n + '）。何も変えていない' + $waitTxt) 1 } }
  }

  # ---- 5 二つを置き替える（並びの順：引かれる kensan.js が先）----
  $okiErr = ''; $i = 0
  try {
    foreach ($n in $Names) {
      $i++
      if ($Otosu -eq 'naka' -and $i -eq 2) { throw '試し：二つ目で落とす' }
      Copy-Item -LiteralPath (Join-Path $moto $OKI[$n]) -Destination (Join-Path $Ie $n) -Force
    }
  } catch { $okiErr = $_.Exception.Message }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText((Join-Path $Ie 'nidaime-shigoto.ps1'), '#otosu', $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 二つの字と構文を見て、駄目なら戻す ----
  $ima = Get-Ima
  $ng = @()
  foreach ($n in $Names) {
    if ($ima[$n] -ne $ATO[$n]) { $ng += ($n + ' 字 ' + (Short $ima[$n])) }
    elseif ($n -like '*.ps1' -and -not (Test-Parse (Join-Path $Ie $n))) { $ng += ($n + ' 構文') }
    elseif ($n -like '*.js' -and -not (Test-NodeCheck (Join-Path $Ie $n))) { $ng += ($n + ' 構文') }
  }
  if (-not $okiErr -and $ng.Count -eq 0) { Write-End ('入れた（二つとも後の字・ps1 と js の構文の誤り 0・写し ' + $bkIe + '）' + $waitTxt) 0 }
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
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
  if ($modoshi) { Write-End ('入れていない：' + $why + '。前から在った物を入れる前の字に戻した（前に無かった kensan.js は消さずに残した・戻った shigoto は読まない）' + $waitTxt) 1 }
  Write-End ('入れた後に落ち、戻しも 30 秒で済まなかった（' + $why + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
