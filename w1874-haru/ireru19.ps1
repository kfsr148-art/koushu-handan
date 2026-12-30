# 紙 1874：ireru19.ps1 ＝ 紙 1855（回りの中でも見た刻を書き直す）と紙 1863（使わない道具の説明を読ませない）の直しを、本物の ~/.claude に一度に入れる一本。
#   中でやる事：
#     1 -Commit の版から w1863-karuku/ireru-1863.ps1 と w1863-karuku/ato/ の二つ（nidaime-shigoto.ps1・nidaime-iki.ps1）を取り、SHA256 を下の決めた字と比べる。
#       一つでも違えば何も変えずに終わる。
#     2 二代目の紙の走りが終わるまで 10 秒おきに 20 分まで待つ（ireru18.ps1 の 3 の段と同じ：押しの錠 Local\ClaudeGitPushGate を取れるか・
#       nidaime-shigoto.lock と人ごとの錠 nidaime-slot-<n>.lock の pid が生きているか）。20 分で動いたままなら入れずに終わる。
#       待ち終わった所から終わりまで押しの錠を持つ（その間は push-mine.ps1 が押さない）。
#     3 入れる前の二つを自分の控え（%TEMP%\ireru19-<刻>\mae\）にも取ってから、ireru-1863.ps1 -Do を一回だけ走らせる
#       （A：ef206a0f… / ce41cd69… なら二つとも・B：9752fc0b… / 962854a4… なら shigoto だけ・入っていれば「もう入っている」で何もしない）。
#     4 走らせた後、自分でも二つの字（1844fac5… / 962854a4…）と構文を見る。ireru-1863.ps1 が落ちた（途中で止まった・番号が 0 でない）か、
#       字か構文が違い、しかも入れる前と字が変わっていれば、自分の控えから二つとも戻す（掴まれていれば 1 秒おきに 30 秒まで試す）。
#   結果は <Ie>\ireru19.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1874-ireru19.md へ上げる（ireru18 の Put-Kekka17 と同じ道・家の道は ~ に替える）。
#   settings.json・.claude.json・hook・見張り・kakari.js・許しの項目・予定の仕事・Defender は触らない。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1863-karuku/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（入れた後にわざと字を崩して戻りを見る）
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$NoKekka,
  [string]$LockName = 'Local\ClaudeGitPushGate',
  [double]$WaitStepSec = 10,
  [double]$WaitMaxMin = 20,
  [string]$Otosu = ''
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru19.log'
$KekkaMei = 'w1874-ireru19.md'
# 取る三つ（GitHub では w1863-karuku/ の下）と決めた字（commit に入った LF の字）
$KOTEI = [ordered]@{
  'ireru-1863.ps1'          = '556410d6970b4479e5766323b3705dc2026fbe9dbce1a16af0d94c8d55719b61'
  'ato/nidaime-shigoto.ps1' = '1844fac5865bb3d61d05858078f48ee336a5b7ad8cff724aebdf8f4b4f172c19'
  'ato/nidaime-iki.ps1'     = '962854a4a3c9b0d6b3a5941286b8994d2375586da279bf8c9e1369af49bed027'
}
$Names = @('nidaime-shigoto.ps1', 'nidaime-iki.ps1')
$ATO = @{ 'nidaime-shigoto.ps1' = $KOTEI['ato/nidaime-shigoto.ps1']; 'nidaime-iki.ps1' = $KOTEI['ato/nidaime-iki.ps1'] }

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return '(無い)' }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
function Test-Parse([string]$p) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return ($e.Count -eq 0) }
$script:shaMae = @{}; $script:shaAto = @{}; $script:out1863 = @()
foreach ($n in $Names) { $script:shaMae[$n] = Get-Sha (Join-Path $Ie $n) }

# ireru18 の Invoke-Gh60・Put-Kekka17 と同じ道（gh の字は出さない・一つの gh は 60 秒で切る）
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
function Put-Kekka19([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru19.ps1 -Commit ' + $Commit + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru19-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  foreach ($n in $Names) { $script:shaAto[$n] = Get-Sha (Join-Path $Ie $n) }
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $line)
  foreach ($o in $script:out1863) { $rows += ('  ' + $o) }
  foreach ($n in $Names) { $rows += ('  ' + $n + '  前 ' + $script:shaMae[$n] + '  後 ' + $script:shaAto[$n]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru19.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka19 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru19: ' + $line)
  exit $code
}
$script:gate = $null; $script:got = $false

try {
  # ---- 1 元の三つを取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru19-' + $stamp)
  $w63 = Join-Path $work 'w1863-karuku'
  [void](New-Item -ItemType Directory -Force -Path (Join-Path $w63 'ato'))
  if ($Src) {
    foreach ($n in $KOTEI.Keys) {
      $s = Join-Path $Src ('w1863-karuku\' + ($n -replace '/', '\'))
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $n + '）') 1 }
      Copy-Item -LiteralPath $s -Destination (Join-Path $w63 ($n -replace '/', '\')) -Force
    }
  } else {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
    foreach ($n in $KOTEI.Keys) {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1863-karuku/' + $n
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $w63 ($n -replace '/', '\')) } catch { Write-End ('入れていない：元が取れない（w1863-karuku/' + $n + '）') 1 }
    }
  }
  foreach ($n in $KOTEI.Keys) {
    $h = Get-Sha (Join-Path $w63 ($n -replace '/', '\'))
    if ($h -ne $KOTEI[$n]) { Write-End ('入れていない：元の SHA256 が違う（w1863-karuku/' + $n + '・' + $h.Substring(0, [Math]::Min(8, $h.Length)) + '…）。何も変えていない') 1 }
  }

  # ---- 2 押しと紙の走りが動いていないか（10 秒おき・20 分まで・ireru18 の 3 の段と同じ）----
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
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru19: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
    Start-Sleep -Milliseconds ([int]($WaitStepSec * 1000))
  }
  $waitSec = [int]((Get-Date) - $t0).TotalSeconds
  $waitTxt = $(if ($waited) { '・' + $waitSec + ' 秒待った' } else { '' })

  # ---- 3 自分の控えを取ってから ireru-1863.ps1 -Do を一回 ----
  foreach ($n in $Names) { $script:shaMae[$n] = Get-Sha (Join-Path $Ie $n) }
  $mae = Join-Path $work 'mae'
  [void](New-Item -ItemType Directory -Force -Path $mae)
  foreach ($n in $Names) { $f = Join-Path $Ie $n; if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $mae $n) -Force } }
  foreach ($n in $Names) { if ($script:shaMae[$n] -ne '(無い)' -and (Get-Sha (Join-Path $mae $n)) -ne $script:shaMae[$n]) { Write-End ('入れていない：自分の控えの字が今の本物と違う（' + $n + '）。何も変えていない') 1 } }
  $code = -9
  $pr = $null
  try {
    $ErrorActionPreference = 'Continue'
    $script:out1863 = @(& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $w63 'ireru-1863.ps1') -Do -Root $Ie 2>&1 | ForEach-Object { [string]$_ })
    $code = $LASTEXITCODE
  } finally { $ErrorActionPreference = 'Stop' }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText((Join-Path $Ie 'nidaime-iki.ps1'), '#otosu', $U8) }   # 試しだけ：入れた後に崩す

  # ---- 4 自分でも確かめ、落ちていれば自分の控えから二つとも戻す ----
  $ima = @{}; foreach ($n in $Names) { $ima[$n] = Get-Sha (Join-Path $Ie $n) }
  $atoOk = $true; foreach ($n in $Names) { if ($ima[$n] -ne $ATO[$n] -or -not (Test-Parse (Join-Path $Ie $n))) { $atoOk = $false } }
  $kawatta = $false; foreach ($n in $Names) { if ($ima[$n] -ne $script:shaMae[$n]) { $kawatta = $true } }
  $say = ($script:out1863 -join ' / ')
  if ($code -eq 0 -and $atoOk) {
    if ($kawatta) { Write-End ('入れた（' + $say + '）' + $waitTxt) 0 }
    Write-End ('入れていない：もう入っている（' + $say + '）。何も変えていない' + $waitTxt) 0
  }
  if (-not $kawatta) { Write-End ('入れていない（ireru-1863 の番号 ' + $code + '・' + $say + '）。何も変えていない' + $waitTxt) 1 }
  $deadline = (Get-Date).AddSeconds(30); $modoshi = $false; $err = ''
  while ($true) {
    try {
      foreach ($n in $Names) { $b = Join-Path $mae $n; if (Test-Path -LiteralPath $b -PathType Leaf) { Copy-Item -LiteralPath $b -Destination (Join-Path $Ie $n) -Force } }
      $same = $true; foreach ($n in $Names) { if ((Get-Sha (Join-Path $Ie $n)) -ne $script:shaMae[$n]) { $same = $false } }
      if ($same) { $modoshi = $true; break }
    } catch { $err = $_.Exception.GetType().Name }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds 1
  }
  if ($modoshi) { Write-End ('入れた後に落ちた（ireru-1863 の番号 ' + $code + '・' + $say + '）：二つとも入れる前の字に戻した' + $waitTxt) 1 }
  Write-End ('入れた後に落ち、戻しも 30 秒で済まなかった（' + $err + '・ireru-1863 の番号 ' + $code + '・' + $say + '）。控え：' + $mae) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
