# 紙 1981：ireru25.ps1 ＝ 検査に通らないと「済んだ」と終われない仕組み（sumi-gate・紙 1861 の写しを紙 1981 で今の形に合わせ直した字）を、
#   二代目に一行で入れる一本（ireru23.ps1 と同じ作り）。紙 1980 の ireru24 は、この台本を書いた時に main に無かったので入れていない。
#   入れる物：
#     hooks-w1166\sumi-gate.js（w1981-sumi/sumi-gate.js の字）を置く。
#     settings.json の hooks.Stop の後ろに一組だけ足す（前からの組は消さない・ほかの字は一字も変えない）：
#       {"hooks":[{"type":"command","command":"node","args":["<家>/hooks-w1166/sumi-gate.js"],"timeout":60,"statusMessage":"sumi gate"}]}
#     差し込みは w1981-sumi/settings-tasu.js（node）が字で行い、足した所の外で前と後の字が一字も違わない事を確かめてから置き替える。
#   受ける「前の形」＝ sumi-gate.js が無い（か後の字）・settings.json の hooks.Stop が前からの一組（指紋 $STOP_MAE）だけ。違えば何も変えない。
#   中でやる事（ireru23 と同じ）：
#     1 -Commit の版から w1981-sumi/ の二つを取り、SHA256 を下の決めた字（$ATO）と比べる。一つでも違えば何も変えずに終わる。
#     2 家の今の指紋を見る（sumi-gate.js・settings.json の hooks.Stop）。前の形でも後の形でもなければ何も変えずに終わる。後の形なら「もう入っている」。
#     3 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w1981-<刻>\ と %TEMP%\ireru25-<刻>\mae\・無かった物は「無い」と控える）。
#     5 sumi-gate.js を置き、settings.json を字を一組足した物に置き替える（引かれる sumi-gate.js が先）。
#     6 二つの字と js の構文（node --check）と hooks.Stop の形を見る。一つでも違う・途中で落ちた時は settings.json を写しの字に戻す
#       （前に無かった sumi-gate.js は消さずに残す＝戻った settings.json はそれを引かない）。掴まれていれば 1 秒おきに 30 秒まで試す。
#   戻す（-Modosu）：settings.json から足した一組だけを字で抜く（前の字と一字も違わない形に戻る）。sumi-gate.js は消さずに残す（引かれなくなる）。待たない。
#   結果は <Ie>\ireru25.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1981-ireru25.md（ireru23 と同じ道・家の道は ~）。
#   .claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。settings.json は hooks.Stop に一組足す／抜くだけ。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）／-Modosu（戻す）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1981-sumi/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（置いた後に settings.json の字を崩す）・naka（sumi-gate.js を置いた所で落とす）
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$Modosu,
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
$KekkaMei = 'w1981-ireru25.md'
$NAI = '(無い)'
$GateRel = 'hooks-w1166\sumi-gate.js'
$GateF = Join-Path $Ie $GateRel
$SetF = Join-Path $Ie 'settings.json'
$GateArg = ($GateF -replace '\\', '/')
# 取る二つ（GitHub の w1981-sumi/ の下の名 → 後の字の SHA256・commit に入った LF の字）
$ATO = [ordered]@{
  'sumi-gate.js'     = '688e8c923c8cd434df0734419d627c7c0add314a7f4bd9796be506907e8b2009'
  'settings-tasu.js' = '36494c1a6004f081f50dcead53e593b93fe6833e6923bf72e112d78c89214b64'
}
# 前の形の hooks.Stop（12-31 に二代目の settings.json で読んだ前からの一組＝hooks-w1811\tome-issho.js）を JSON.stringify した字の SHA256
$STOP_MAE = '667410bf5151bbe58f8ecd415d29ca101208373d9f80b2b457265575b6ab7479'

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
$script:node = Get-Command node -ErrorAction SilentlyContinue
function Invoke-Node([string[]]$a) {
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $script:node.Source
  $psi.Arguments = (@($a | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' ')
  $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = $U8
  $pr = [Diagnostics.Process]::Start($psi)
  $so = $pr.StandardOutput.ReadToEndAsync(); $null = $pr.StandardError.ReadToEndAsync()
  if (-not $pr.WaitForExit(30000)) { try { $pr.Kill() } catch { }; return @{ code = -1; out = '' } }
  return @{ code = $pr.ExitCode; out = $so.Result.Trim() }
}
function Get-Katachi([string]$setF) {
  $r = Invoke-Node @((Join-Path $script:moto 'settings-tasu.js'), 'katachi', $setF, $STOP_MAE, $GateArg)
  if ($r.code -ne 0) { return ('chigau:settings-tasu が落ちた（' + $r.code + '）') }
  return $r.out
}
$script:shaMae = @{ gate = (Get-Sha $GateF); set = (Get-Sha $SetF) }; $script:shaAto = @{}

# ireru23 の Invoke-Gh60・Put-Kekka23 と同じ道（gh の字は出さない・一つの gh は 60 秒で切る）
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
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru25.ps1 -Commit ' + $Commit + $(if ($Modosu) { ' -Modosu' } else { '' }) + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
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
  $script:shaAto = @{ gate = (Get-Sha $GateF); set = (Get-Sha $SetF) }
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $(if ($Modosu) { '[戻す] ' } else { '' }) + $line)
  $rows += ('  ' + $GateRel + '  前 ' + $script:shaMae.gate + '  後 ' + $script:shaAto.gate)
  $rows += ('  settings.json  前 ' + $script:shaMae.set + '  後 ' + $script:shaAto.set)
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru25.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka25 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru25: ' + $line)
  exit $code
}
function Copy-Retry([string]$from, [string]$to, [string]$want) {
  # 掴まれていれば 1 秒おきに 30 秒まで試す。置いた後の字が $want なら真
  $deadline = (Get-Date).AddSeconds(30)
  while ($true) {
    try { Copy-Item -LiteralPath $from -Destination $to -Force; if ((Get-Sha $to) -eq $want) { return $true } } catch { }
    if ((Get-Date) -ge $deadline) { return $false }
    Start-Sleep -Seconds 1
  }
}
$script:gate = $null; $script:got = $false

try {
  if (-not $script:node) { Write-End '入れていない：node が無い（settings.json の字を確かめられない）。何も変えていない' 1 }
  # ---- 1 元の二つを取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru25-' + $stamp)
  $script:moto = Join-Path $work 'ato'
  [void](New-Item -ItemType Directory -Force -Path $script:moto)
  foreach ($n in $ATO.Keys) {
    if ($Src) {
      $s = Join-Path $Src ('w1981-sumi\' + $n)
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $n + '）。何も変えていない') 1 }
      Copy-Item -LiteralPath $s -Destination (Join-Path $script:moto $n) -Force
    } else {
      if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
      try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1981-sumi/' + $n
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $script:moto $n) } catch { Write-End ('入れていない：元が取れない（w1981-sumi/' + $n + '）。何も変えていない') 1 }
    }
    $h = Get-Sha (Join-Path $script:moto $n)
    if ($h -ne $ATO[$n]) { Write-End ('入れていない：元の SHA256 が違う（w1981-sumi/' + $n + '・' + (Short $h) + '…）。何も変えていない') 1 }
  }

  # ---- 2 家の今の指紋 ----
  $k0 = Get-Katachi $SetF
  $g0 = $script:shaMae.gate
  if ($Modosu) {
    if ($k0 -eq 'mae') { Write-End '戻していない：もう戻っている（hooks.Stop は前からの一組だけ）。何も変えていない' 0 }
    if ($k0 -ne 'ato') { Write-End ('戻していない：settings.json の指紋が入った形でない（' + $k0 + '）。何も変えていない') 1 }
  } else {
    if ($k0 -eq 'ato' -and $g0 -eq $ATO['sumi-gate.js']) { Write-End '入れていない：もう入っている（sumi-gate.js と hooks.Stop の一組とも後の字）。何も変えていない' 0 }
    if ($k0 -ne 'mae' -or ($g0 -ne $NAI -and $g0 -ne $ATO['sumi-gate.js'])) { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（settings.json ' + $k0 + '・sumi-gate.js ' + (Short $g0) + '）。何も変えていない') 1 }
  }

  # ---- 3 押しと紙の走りが動いていないか（10 秒おき・60 分まで・ireru23 の 3 の段と同じ）。戻す時は待たない ----
  $waitTxt = ''
  if (-not $Modosu) {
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

    # ---- 4 待った後にもう一度指紋を見る ----
    $script:shaMae = @{ gate = (Get-Sha $GateF); set = (Get-Sha $SetF) }
    $k1 = Get-Katachi $SetF; $g1 = $script:shaMae.gate
    if ($k1 -eq 'ato' -and $g1 -eq $ATO['sumi-gate.js']) { Write-End ('入れていない：もう入っている（待つ間に入った）。何も変えていない' + $waitTxt) 0 }
    if ($k1 -ne 'mae' -or ($g1 -ne $NAI -and $g1 -ne $ATO['sumi-gate.js'])) { Write-End ('入れていない：待つ間に家の指紋が変わった（settings.json ' + $k1 + '・sumi-gate.js ' + (Short $g1) + '）。何も変えていない' + $waitTxt) 1 }
  }

  # ---- 4 写しを二つ取る ----
  $bkIe = Join-Path $Ie ('backup-w1981-' + $stamp)
  $mae = Join-Path $work 'mae'
  foreach ($d in @($bkIe, $mae)) {
    [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'hooks-w1166'))
    $mk = @()
    foreach ($pair in @(@($GateRel, $script:shaMae.gate), @('settings.json', $script:shaMae.set))) {
      $f = Join-Path $Ie $pair[0]
      if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $d $pair[0]) -Force }
      $mk += ($pair[0] + "`t" + $pair[1])
      if ($pair[1] -ne $NAI -and (Get-Sha (Join-Path $d $pair[0])) -ne $pair[1]) { Write-End ('入れていない：写しの字が今の家と違う（' + $pair[0] + '）。何も変えていない' + $waitTxt) 1 }
    }
    [IO.File]::WriteAllText((Join-Path $d 'shimon.tsv'), (($mk -join "`n") + "`n"), $U8)
  }

  # ---- 5 新しい settings.json の字を作り、置き替える（入れる時は sumi-gate.js が先）----
  $newSet = Join-Path $work 'settings.new.json'
  $r = Invoke-Node @((Join-Path $script:moto 'settings-tasu.js'), $(if ($Modosu) { 'nuku' } else { 'tasu' }), (Join-Path $mae 'settings.json'), $STOP_MAE, $GateArg, $newSet)
  if ($r.code -ne 0 -or $r.out -notmatch '^ok [0-9a-f]{64}$') { Write-End ('入れていない：新しい settings.json の字を作れなかった（' + $r.out + '）。何も変えていない' + $waitTxt) 1 }
  $wantSet = $r.out.Substring(3)
  $okiErr = ''
  try {
    if (-not $Modosu) {
      [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $GateF))
      if (-not (Copy-Retry (Join-Path $script:moto 'sumi-gate.js') $GateF $ATO['sumi-gate.js'])) { throw 'sumi-gate.js を置けなかった' }
      if ($Otosu -eq 'naka') { throw '試し：sumi-gate.js を置いた所で落とす' }
    }
    if (-not (Copy-Retry $newSet $SetF $wantSet)) { throw 'settings.json を置き替えられなかった' }
  } catch { $okiErr = $_.Exception.Message }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText($SetF, '#otosu', $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 字と構文と hooks.Stop の形を見て、駄目なら settings.json を戻す ----
  $ng = @()
  if (-not $okiErr) {
    if ((Get-Sha $SetF) -ne $wantSet) { $ng += ('settings.json 字 ' + (Short (Get-Sha $SetF))) }
    $kk = Get-Katachi $SetF
    if ($kk -ne $(if ($Modosu) { 'mae' } else { 'ato' })) { $ng += ('settings.json 形 ' + $kk) }
    if (-not $Modosu) {
      if ((Get-Sha $GateF) -ne $ATO['sumi-gate.js']) { $ng += ('sumi-gate.js 字 ' + (Short (Get-Sha $GateF))) }
      elseif ((Invoke-Node @('--check', $GateF)).code -ne 0) { $ng += 'sumi-gate.js 構文' }
    }
  }
  if (-not $okiErr -and $ng.Count -eq 0) {
    if ($Modosu) { Write-End ('戻した（settings.json の hooks.Stop から sumi-gate の一組を抜いた・前からの組は残した・sumi-gate.js は消さずに残した・写し ' + $bkIe + '）') 0 }
    Write-End ('入れた（sumi-gate.js を置き、settings.json の hooks.Stop の後ろに一組足した・前からの組とほかの字はそのまま・js の構文の誤り 0・写し ' + $bkIe + '）' + $waitTxt) 0
  }
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
  # settings.json だけ字ごと戻す（前に無かった sumi-gate.js は残す＝戻った settings.json は引かない。前に在った sumi-gate.js は同じ字のまま）
  if (Copy-Retry (Join-Path $mae 'settings.json') $SetF $script:shaMae.set) { Write-End ('入れていない：' + $why + '。settings.json を前の字に戻した（sumi-gate.js は消さずに残した・戻った settings.json は引かない）' + $waitTxt) 1 }
  Write-End ('置いた後に落ち、戻しも 30 秒で済まなかった（' + $why + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
