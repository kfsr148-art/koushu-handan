# 紙 1998：ireru27.ps1 ＝ 見張りの間違い止めを減らす直し（紙 1985・1992・1996）と、待ちの登録・つなぎ方を見張りが直して通す直し（紙 1994・1997）を、
#   本人の一回の貼りで二代目に入れる一本（w1993-matome/ireru26.ps1 と同じ作り）。
#   入れる物（w1998-matome/ato/ の六つ・家での置き場は $OKI）：
#     hooks-w1166\kugiri.js（無い → 43ec967b・区切りごとに走らせる頭と台本を見る・紙 1985／1992／1996）
#     hooks-w1811\kai\lib\shouko.js（6649b780（家の字は CRLF の 97c9f714）→ 8eb4154d・#150 押しを打ったを走らせる頭で見る）
#     hooks-w1811\151\completion-hook.py（46d8579e → 57895382・#151 不合格を合格と取らない）
#     hooks-w1166\butsukari.js（2d04e848 → 891d008e・#154 二代目の枠の番号が同じ札は自分の物）
#     hooks-w1166\block-wait.js（5627ffe5 → 536954b5・名の決めを kugiri で見る（紙 1992）＋待ちの登録とつなぎ方を足して通す（紙 1994・1997））
#     hooks-w1166\kan-no-shiri.js（8e9932c6 → a8ffea26・pipefailTasu を持ち、足せる形は止めない）
#   settings.json は替えない（六つとも今の hook から引かれている：block-wait は PreToolUse の一つ目・butsukari と kan-no-shiri は tome-kiroku.js の matome、
#     butsukari は PostToolUse、shouko と completion-hook は Stop の一つ目の issho.js から。kugiri.js は block-wait.js と shouko.js が引く）。
#   受ける「前の形」：ファイルごとに、前の字・後の字のどちらか（混ざっていてよい）。
#   替えないが同じ字であるのを見る物（$MIRU）：mae-timeout.js・byou-tasu.js・heavy-local.js（block-wait が引く）・tome-kiroku.js・hooks-w1811\issho.js（引く側）。違えば何も変えない。
#   中でやる事（ireru26 と同じ）：
#     1 -Commit の版から w1998-matome/ato/ の六つを取り、SHA256 を下の決めた字（$ATO）と比べる。一つでも違えば何も変えずに終わる。
#     2 家の今の指紋を見る。どれかが受ける字でない、か $MIRU が違えば何も変えずに終わる。全部後なら「もう入っている」。
#       block-wait.js か kan-no-shiri.js を替える時は、置く前に %TEMP% の写しの見張りで構文と八つの一手を見る（家の記録には書かない）。
#     3 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#       60 分で動いたままなら入れずに終わる。待ち終わった所から終わりまで押しの錠を持つ。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w1998-<刻>\ と %TEMP%\ireru27-<刻>\mae\・無かった物は「無い」と控える）。
#     5 置き替える（同じ所に一時の名で書いてから一度に入れ替える）。引かれる kugiri.js が先、block-wait.js の次に kan-no-shiri.js（入れ替えの間は止める側に倒れる並び）。
#     6 字と構文（js は node --check）を見る。一つでも違う・途中で落ちた時は、写しから全部戻す
#       （前に在った物は字ごと戻す。前に無かった kugiri.js は消さずに残す＝戻った字はそれを引かない）。掴まれていれば 1 秒おきに 30 秒まで試す。
#   戻す（-Modosu）：一番新しい <家>\backup-w1998-<刻>\ の字へ戻す（後の字の物だけ）。前に無かった物は消さずに残す。
#     後の字でも写しの字でもない物が一つでも在れば何も変えない。紙の走りは入れる時と同じく待つ。
#   結果は <Ie>\ireru27.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1998-ireru27.md（ireru26 と同じ道・家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）／-Modosu（戻す）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1998-matome/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（置いた後に kan-no-shiri.js の字を崩す）・naka（三つ目を置いた所で落とす）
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
$logF = Join-Path $Ie 'ireru27.log'
$KekkaMei = 'w1998-ireru27.md'
$NAI = '(無い)'
$SrcMei = 'w1998-matome'   # PowerShell の名は大小を見分けない（$script:moto とぶつけない）
# 置く六つ（家での道 → GitHub の w1998-matome/ato/ の下の道）。並びが置く順。
$OKI = [ordered]@{
  'hooks-w1166\kugiri.js'              = 'hooks-w1166/kugiri.js'
  'hooks-w1811\kai\lib\shouko.js'      = 'hooks-w1811/kai/lib/shouko.js'
  'hooks-w1811\151\completion-hook.py' = 'hooks-w1811/151/completion-hook.py'
  'hooks-w1166\butsukari.js'           = 'hooks-w1166/butsukari.js'
  'hooks-w1166\block-wait.js'          = 'hooks-w1166/block-wait.js'
  'hooks-w1166\kan-no-shiri.js'        = 'hooks-w1166/kan-no-shiri.js'
}
# 後の字（commit に入った LF の字）
$ATO = @{
  'hooks-w1166\kugiri.js'              = '43ec967b55cf33440c35e40cd7b40a22325377ed021ff77088ac6d945db75210'
  'hooks-w1811\kai\lib\shouko.js'      = '8eb4154d60abf260a84f9c1c7d53c1867ff7513292ea5a741185226d56b6f85a'
  'hooks-w1811\151\completion-hook.py' = '57895382ad1d3f313488e78673a145f0e1159fc507ce423165e865a7c7f4af00'
  'hooks-w1166\butsukari.js'           = '891d008e4abf1d6dae0201e85520da4eac1e78e80ccb15ff68f4409b1d760991'
  'hooks-w1166\block-wait.js'          = '536954b5ff3dc970608c6736619512aef8dc76a13e9eec1421401ed750423c70'
  'hooks-w1166\kan-no-shiri.js'        = 'a8ffea26cd46774f899ea99de2ffb80c445756c07501f54b70bac15149b34328'
}
# 前の形として受ける字（後の字もいつも受ける）。12-31 11:4x に二代目の本物で読んだ今の字・前に無かった物は「無い」。
#   block-wait.js は 10:51 に ireru26 で入った字。shouko.js は家の字（CRLF）と、同じ字を LF で取った物の二つを受ける。
$MAE = @{
  'hooks-w1166\kugiri.js'              = @($NAI)
  'hooks-w1811\kai\lib\shouko.js'      = @('97c9f7144a0083b9f2a26cb2d8b2c7de0d82ea81ea641e82e0828516f19e827c', '6649b780bee4839d6631708ec50791981bed42d26999bf60628d7001f59f8621')
  'hooks-w1811\151\completion-hook.py' = @('46d8579ee0e62e5a3a9037bfd8ce2d4f982f54bb51abb59b81579f6a9b980697')
  'hooks-w1166\butsukari.js'           = @('2d04e8482efd7e9fa475297808bc5cad53a21928bbd1c469737382020c678f74')
  'hooks-w1166\block-wait.js'          = @('5627ffe57928db83bb472083b03f080e42af3940ec9078f078b9f0e71a7d59c4')
  'hooks-w1166\kan-no-shiri.js'        = @('8e9932c637430928aaa6f12153341bb36e91b292f1f8447a0bbf3c3e0e79a644')
}
$MIRU = [ordered]@{
  'hooks-w1166\mae-timeout.js' = '014411334d2d7f8bd8e8c1f8617cb958f9aa52df17e8a1e0414c43d69963e074'
  'hooks-w1166\byou-tasu.js'   = 'ada39793dc6a3dc77425f7b2f0d01252d9435c531e4793611890f138d87f8b49'
  'hooks-w1166\heavy-local.js' = '0793989ca352ace24becce08b510764e1b4f3f9413f8cbfd6c887385865d2c91'
  'hooks-w1166\tome-kiroku.js' = '6b275d9b6d2f1d5a54aad7dd40e0165b43b879aa6a3dbce2646f191a58a16086'
  'hooks-w1811\issho.js'       = '9e50bba299992329b86e88680472febe1f388a2b8ed31f13be9f177690c8f7aa'
}
$Names = @($OKI.Keys)

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
function New-Parent([string]$f) { [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $f)) }
$script:node = Get-Command node -ErrorAction SilentlyContinue
function Invoke-Node([string[]]$nArgs, [string]$inText, [hashtable]$envAdd) {
  if (-not $script:node) { return @{ code = -2; out = ''; err = 'node が無い' } }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $script:node.Source; $psi.Arguments = (@($nArgs | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' ')
  $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.RedirectStandardInput = $true; $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = $U8; $psi.StandardErrorEncoding = $U8
  if ($envAdd) { foreach ($k in $envAdd.Keys) { $psi.EnvironmentVariables[$k] = $envAdd[$k] } }
  $pr = [Diagnostics.Process]::Start($psi)
  $so = $pr.StandardOutput.ReadToEndAsync(); $se = $pr.StandardError.ReadToEndAsync()
  $bw = New-Object System.IO.StreamWriter($pr.StandardInput.BaseStream, $U8); $bw.Write($inText); $bw.Close()
  if (-not $pr.WaitForExit(60000)) { try { $pr.Kill() } catch { }; return @{ code = -1; out = ''; err = '60 秒で終わらない' } }
  return @{ code = $pr.ExitCode; out = $so.Result.Trim(); err = $se.Result }
}
function Get-Ima { $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $Ie $n) }; return $h }
function Get-Miru { $ng = @(); foreach ($n in $MIRU.Keys) { $h = Get-Sha (Join-Path $Ie $n); if ($h -ne $MIRU[$n]) { $ng += ($n + ' ' + (Short $h)) } }; return ($ng -join '・') }
# 入れる時の形：ato（全部後）・mae（どれも前か後）・chigau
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
$script:shaMae = Get-Ima; $script:shaAto = @{}

# ireru26 の Invoke-Gh60・Put-Kekka26 と同じ道（gh の字は出さない・一つの gh は 60 秒で切る）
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
function Put-Kekka27([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru27.ps1 -Commit ' + $Commit + $(if ($Modosu) { ' -Modosu' } else { '' }) + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru27-matome-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  $script:shaAto = Get-Ima
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $(if ($Modosu) { '[戻す] ' } else { '' }) + $line)
  foreach ($n in $Names) { $rows += ('  ' + $n + '  前 ' + $script:shaMae[$n] + '  後 ' + $script:shaAto[$n]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru27.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka27 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru27: ' + $line)
  exit $code
}
# 同じ所に一時の名で書いてから一度に入れ替える（見張りが読む途中の半端な字を作らない）。掴まれていれば 1 秒おきに 30 秒まで。置いた字が $want なら真
function Put-One([string]$from, [string]$to, [string]$want) {
  $tmp = $to + '.ireru27-' + $stamp + '.tmp'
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
# 戻す時の形：一番新しい写しの shimon.tsv と今の字を比べ、ファイルごとに modosu（後の字→写しの字）・sumi（もう写しの字）・nokosu（前に無かった物）を決める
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
  if (-not $script:node) { Write-End '入れていない：node が無い（js の字を確かめられない）。何も変えていない' 1 }
  # ---- 1 元の六つを取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru27-' + $stamp)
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
  }

  # ---- 2 家の今の指紋 ----
  $bkMoto = $null
  if ($Modosu) {
    $bkMoto = @(Get-ChildItem -LiteralPath $Ie -Directory -Filter 'backup-w1998-*' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^backup-w1998-[0-9]{8}-[0-9]{6}$' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'shimon.tsv')) } | Sort-Object Name | Select-Object -Last 1)
    if (-not $bkMoto) { Write-End '戻していない：入れた時の写し（backup-w1998-<刻>）が無い。何も変えていない' 1 }
    $bkMoto = $bkMoto[0].FullName
    $m0 = Get-Modoshi $bkMoto
    if ($m0.why) { Write-End ('戻していない：家の指紋が入れた形でも写しの形でもない（' + $m0.why + '）。何も変えていない') 1 }
    if (-not ($m0.plan.Values | Where-Object { $_ -eq 'modosu' })) { Write-End '戻していない：もう戻っている（写しの字）。何も変えていない' 0 }
  } else {
    $k0 = Get-Katachi $script:shaMae
    if ($k0.k -eq 'ato') { Write-End '入れていない：もう入っている（六つとも後の字）。何も変えていない' 0 }
    if ($k0.k -ne 'mae') { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（' + $k0.why + '）。何も変えていない') 1 }
    $mr = Get-Miru
    if ($mr) { Write-End ('入れていない：替えない五つの指紋が前提と違う（' + $mr + '）。何も変えていない') 1 }

    # ---- 2-1 block-wait.js か kan-no-shiri.js を替える時は、置く前に写しの見張りで構文と八つの一手を見る（家の記録には書かない）----
    if ($script:shaMae['hooks-w1166\block-wait.js'] -ne $ATO['hooks-w1166\block-wait.js'] -or $script:shaMae['hooks-w1166\kan-no-shiri.js'] -ne $ATO['hooks-w1166\kan-no-shiri.js']) {
      $mi = Join-Path $work 'mihari'
      [void](New-Item -ItemType Directory -Force -Path $mi)
      foreach ($n in @('mae-timeout.js', 'byou-tasu.js', 'heavy-local.js')) { $f = Join-Path (Join-Path $Ie 'hooks-w1166') $n; if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $mi $n) -Force } }
      foreach ($n in @('kugiri.js', 'block-wait.js', 'kan-no-shiri.js')) { Copy-Item -LiteralPath (Join-Path $script:moto ('hooks-w1166\' + $n)) -Destination (Join-Path $mi $n) -Force }
      $miJs = @'
const cp = require('child_process'), path = require('path'), mi = process.argv[2], kabe = process.argv[3];
// [命令, 道具の時間切れ, 見込み]：chijime＝60 秒に縮めて通す・tome＝弾く・tasu＝秒を足して通す・touroku＝待ちの登録を足して通す・toosu＝字を変えずに通す・pipefail＝つなぎ方を足して通す
const K = [['node x.js', 120000, 'chijime'], ['git commit -m x', 120000, 'tome'], ['git status', 0, 'tasu'], ['sleep 120', 0, 'tome'],
  ["KUMO_MARK=w1 KUMO_SUBJ='a b' KUMO_SHA=abc1234 gh workflow run job.yml", 0, 'touroku'], ['node --check panel-check.js', 0, 'toosu'],
  ['npm test | tail -5; echo "rc=$?"', 0, 'pipefail'], ["A='x y' sleep 40", 0, 'tome']];
const ng = [];
for (const f of ['block-wait.js', 'kan-no-shiri.js', 'kugiri.js']) { const ck = cp.spawnSync(process.execPath, ['--check', path.join(mi, f)], { encoding: 'utf8', timeout: 20000, windowsHide: true }); if (ck.status !== 0) ng.push(f + ' node --check → ' + ck.status); }
function hook(f, ti) {
  const r = cp.spawnSync(process.execPath, [path.join(mi, f)], { input: JSON.stringify({ session_id: 'ireru27', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti }), env: Object.assign({}, process.env, { W1806_KABE_DIR: kabe, KNS_LOG: path.join(kabe, 'kns.log') }), encoding: 'utf8', timeout: 20000, windowsHide: true });
  let u = null; try { u = JSON.parse(String(r.stdout).trim()).hookSpecificOutput.updatedInput; } catch (e) { }
  return { st: r.status, u };
}
for (const [c, tl, want] of K) {
  const ti = { command: c }; if (tl) ti.timeout = tl;
  const b = hook('block-wait.js', ti), k = hook('kan-no-shiri.js', ti), u = b.u;
  let ok;
  if (want === 'tome') ok = b.st === 2;
  else if (want === 'chijime') ok = b.st === 0 && u && u.timeout === 60000 && u.command === c;
  else if (want === 'tasu') ok = b.st === 0 && u && u.timeout === 60000 && u.command === 'timeout 30 ' + c;
  else if (want === 'touroku') ok = b.st === 0 && u && u.command.indexOf(c + ' && powershell ') === 0 && /kumo-set\.ps1 -State waiting -Mark 'w1' /.test(u.command);
  else if (want === 'pipefail') ok = b.st === 0 && u && u.command === 'set -o pipefail; ' + c;
  else ok = b.st === 0 && !u;
  if (want !== 'tome' && k.st !== 0) ok = false;
  if (!ok) ng.push(c.slice(0, 24) + ' → ' + b.st + '/' + k.st);
}
process.stdout.write(ng.length ? ng.join('・') : 'ok');
'@
      $miF = Join-Path $work 'miru.js'
      [IO.File]::WriteAllText($miF, $miJs, $U8)
      $kabe = Join-Path $work 'kabe'; [void](New-Item -ItemType Directory -Force -Path $kabe)
      $r = Invoke-Node @($miF, $mi, $kabe) '' $null
      if ($r.code -ne 0 -or $r.out -ne 'ok') { Write-End ('入れていない：写しの見張りで八つの一手が思った通りでない（' + $r.out + '・' + $r.code + '）。何も変えていない') 1 }
    }
  }

  # ---- 3 押しと紙の走りが動いていないか（10 秒おき・60 分まで・ireru26 の 3 の段と同じ）----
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
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru27: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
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
    $mr = Get-Miru
    if ($mr) { Write-End ('入れていない：待つ間に替えない五つの指紋が変わった（' + $mr + '）。何も変えていない' + $waitTxt) 1 }
  }
  $bkIe = Join-Path $Ie ($(if ($Modosu) { 'backup-w1998-modosu-' } else { 'backup-w1998-' }) + $stamp)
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

  # ---- 5 置き替える（kugiri.js が先・block-wait.js の次に kan-no-shiri.js）----
  $okiErr = ''; $i = 0; $oita = @()
  try {
    foreach ($n in $Names) {
      if ($Modosu) {
        if ($plan[$n] -ne 'modosu') { continue }
        $i++; if ($Otosu -eq 'naka' -and $i -eq 3) { throw '試し：三つ目で落とす' }
        if (-not (Put-One (Join-Path $bkMoto $n) (Join-Path $Ie $n) (Get-Sha (Join-Path $bkMoto $n)))) { throw ($n + ' を戻せなかった') }
      } else {
        if ($script:shaMae[$n] -eq $ATO[$n]) { continue }
        $i++; if ($Otosu -eq 'naka' -and $i -eq 3) { throw '試し：三つ目で落とす' }
        if (-not (Put-One (Join-Path $script:moto $n) (Join-Path $Ie $n) $ATO[$n])) { throw ($n + ' を置けなかった') }
      }
      $oita += $n
    }
  } catch { $okiErr = $_.Exception.Message }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText((Join-Path $Ie 'hooks-w1166\kan-no-shiri.js'), '#otosu', $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 字と構文を見て、駄目なら写しから全部戻す ----
  $ng = @()
  if (-not $okiErr) {
    $ima = Get-Ima
    $jsF = @()
    foreach ($n in $Names) {
      $w = $(if ($Modosu) { $(if ($plan[$n] -eq 'nokosu') { $ATO[$n] } else { (Get-Sha (Join-Path $bkMoto $n)) }) } else { $ATO[$n] })
      if ($ima[$n] -ne $w) { $ng += ($n + ' 字 ' + (Short $ima[$n])) }
      elseif ($n -like '*.js' -and $w -ne $NAI) { $jsF += (Join-Path $Ie $n) }
    }
    if ($jsF.Count) {
      # js の構文は一つの node の中から node --check を起こして見る（PowerShell から node を起こすのは一度に数秒かかる）
      $ckJs = "const cp=require('child_process');const ng=[];for(const f of process.argv.slice(2)){const r=cp.spawnSync(process.execPath,['--check',f],{timeout:30000,windowsHide:true});if(r.status!==0)ng.push(require('path').basename(f));}process.stdout.write(ng.length?ng.join(','):'ok');"
      $ckF = Join-Path $work 'check.js'
      [IO.File]::WriteAllText($ckF, $ckJs, $U8)
      $r = Invoke-Node (@($ckF) + $jsF) '' $null
      if ($r.code -ne 0 -or $r.out -ne 'ok') { $ng += ('js 構文 ' + $r.out) }
    }
  }
  if (-not $okiErr -and $ng.Count -eq 0) {
    if ($Modosu) { Write-End ('戻した（' + $oita.Count + ' のファイルを入れる前の字に戻した・前に無かった kugiri.js は消さずに残した・settings.json は触っていない・写し ' + $bkIe + '）' + $waitTxt) 0 }
    Write-End ('入れた（六つとも後の字・js の構文の誤り 0・置いた ' + $oita.Count + '・settings.json は触っていない・写し ' + $bkIe + '）' + $waitTxt) 0
  }
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
  # 前に在った物だけ字ごと戻す（前に無かった物は残す＝戻った字は引かない）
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
  if ($modoshi) { Write-End ($head + $why + '。前から在った物を始める前の字に戻した（前に無かった物は消さずに残した・戻った字は引かない）' + $waitTxt) 1 }
  Write-End ('置いた後に落ち、戻しも 30 秒で済まなかった（' + $why + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
