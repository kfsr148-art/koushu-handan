# 紙 1980：ireru24.ps1 ＝ 二代目の見張り hooks-w1166\block-wait.js を、道具の時間切れが 60 秒を超える一手を弾かずに 60 秒へ縮めて通す字にする一本（ireru23.ps1 と同じ作り）。
#   入れる物（一つ）：hooks-w1166\block-wait.js ← GitHub の w1945-haru/w1980/ato/block-wait.js（ireru23 の後の字 d25228c2 ＋紙 1980 の直し）。
#   受ける「前の形」＝ ireru23 の後の字（d25228c2）だけ。後の字なら「もう入っている」。ほかの字なら何も変えない。
#   替えないが同じ字であるのを見る物（$MIRU）：hooks-w1166\byou-tasu.js・hooks-w1166\mae-timeout.js（直した見張りが引く二つ）。違えば何も変えない。
#   中でやる事：
#     1 -Commit の版から block-wait.js を取り、SHA256 を下の決めた字（$ATO）と比べる。違えば何も変えずに終わる。
#     2 家の今の指紋を見る（前・後・ほか）と $MIRU。
#     3 置く前に、取った字を %TEMP% の写しの見張り（家の hooks-w1166\*.js の写し）で四つの一手に掛けて見る（家の記録には書かない）：
#       node x.js（道具 120 秒）→ 60 秒に縮めて通す／git commit -m x（道具 120 秒）→ 弾く／git status（前置き無し）→ timeout 30 を足し 60 秒／sleep 120 → 弾く。
#     4 写しを二つ取る（<家>\backup-w1980-<刻>\hooks-w1166\block-wait.js と %TEMP%\ireru24-<刻>\mae\）。
#     5 置き替える：同じ所に一時の名で書いてから [IO.File]::Replace で一度に入れ替える（見張りが読む途中の半端な字を作らない）。掴まれていれば 1 秒おきに 30 秒まで。
#       一つの hook の字を替えるだけなので、ireru23 の「紙の走りが終わるまで 60 分待つ」は無い（走っている会話は次の一手から新しい字を読む）。
#     6 置いた字の SHA256 を見て（構文は 3 で同じ字に node --check を掛けてある）、違えば写しから戻す。
#   結果は <Ie>\ireru24.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1980-ireru24.md（ireru23 と同じ道・家の道は ~）。
#   settings.json・.claude.json・kakari.js・許しの項目・予定の仕事・Defender・ほかの見張りは触らない。ファイルは消さない（一時の名の字は Replace で無くなる）。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1945-haru/w1980/ato/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／-Otosu ato（置いた後にわざと字を崩す）
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [switch]$NoKekka,
  [string]$Otosu = ''
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru24.log'
$KekkaMei = 'w1980-ireru24.md'
$NAI = '(無い)'
$NAME = 'hooks-w1166\block-wait.js'
$MOTO_MEI = 'w1945-haru/w1980/ato/block-wait.js'
$ATO = '5627ffe57928db83bb472083b03f080e42af3940ec9078f078b9f0e71a7d59c4'
$MAE = @('d25228c2e9f9833174d624e11b5ff61134047d36b632567207671e86fc0ae45e')
$MIRU = [ordered]@{
  'hooks-w1166\byou-tasu.js'   = 'ada39793dc6a3dc77425f7b2f0d01252d9435c531e4793611890f138d87f8b49'
  'hooks-w1166\mae-timeout.js' = '014411334d2d7f8bd8e8c1f8617cb958f9aa52df17e8a1e0414c43d69963e074'
}
$dest = Join-Path $Ie $NAME

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
function Invoke-Node([string[]]$nArgs, [string]$inText, [hashtable]$envAdd) {
  $nd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nd) { return @{ code = -2; out = ''; err = 'node が無い' } }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $nd.Source; $psi.Arguments = (@($nArgs | ForEach-Object { '"' + $_ + '"' }) -join ' ')
  $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.RedirectStandardInput = $true; $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = $U8; $psi.StandardErrorEncoding = $U8
  if ($envAdd) { foreach ($k in $envAdd.Keys) { $psi.EnvironmentVariables[$k] = $envAdd[$k] } }
  $pr = [Diagnostics.Process]::Start($psi)
  $so = $pr.StandardOutput.ReadToEndAsync(); $se = $pr.StandardError.ReadToEndAsync()
  $bw = New-Object System.IO.StreamWriter($pr.StandardInput.BaseStream, $U8); $bw.Write($inText); $bw.Close()
  if (-not $pr.WaitForExit(30000)) { try { $pr.Kill() } catch { }; return @{ code = -1; out = ''; err = '30 秒で終わらない' } }
  return @{ code = $pr.ExitCode; out = $so.Result; err = $se.Result }
}
function Test-NodeCheck([string]$p) { $r = Invoke-Node @('--check', $p) '' $null; return ($r.code -eq 0 -or $r.code -eq -2) }
$script:shaMae = Get-Sha $dest; $script:shaAto = ''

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
  $script:shaAto = Get-Sha $dest
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $line, ('  ' + $NAME + '  前 ' + $script:shaMae + '  後 ' + $script:shaAto))
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru24.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka24 $rows) }
  Write-Host ('ireru24: ' + $line)
  exit $code
}

try {
  # ---- 1 元を取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru24-' + $stamp)
  $moto = Join-Path $work 'ato'
  [void](New-Item -ItemType Directory -Force -Path $moto)
  $motoF = Join-Path $moto 'block-wait.js'
  if ($Src) {
    $s = Join-Path $Src ($MOTO_MEI -replace '/', '\')
    if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $MOTO_MEI + '）。何も変えていない') 1 }
    Copy-Item -LiteralPath $s -Destination $motoF -Force
  } else {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
    $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $MOTO_MEI
    try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $motoF } catch { Write-End ('入れていない：元が取れない（' + $MOTO_MEI + '）。何も変えていない') 1 }
  }
  $h = Get-Sha $motoF
  if ($h -ne $ATO) { Write-End ('入れていない：元の SHA256 が違う（' + $MOTO_MEI + '・' + (Short $h) + '…）。何も変えていない') 1 }

  # ---- 2 家の今の指紋 ----
  if ($script:shaMae -eq $ATO) { Write-End '入れていない：もう入っている（block-wait.js は後の字）。何も変えていない' 0 }
  if ($MAE -notcontains $script:shaMae) { Write-End ('入れていない：block-wait.js が前の形（ireru23 の後の字 d25228c2）でない（' + (Short $script:shaMae) + '）。何も変えていない') 1 }
  $ng = @(); foreach ($n in $MIRU.Keys) { $x = Get-Sha (Join-Path $Ie $n); if ($x -ne $MIRU[$n]) { $ng += ($n + ' ' + (Short $x)) } }
  if ($ng.Count) { Write-End ('入れていない：替えない二つの指紋が前提と違う（' + ($ng -join '・') + '）。何も変えていない') 1 }

  # ---- 3 置く前に写しの見張りで四つの一手を見る（家の記録には書かない）----
  $mi = Join-Path $work 'mihari'
  [void](New-Item -ItemType Directory -Force -Path $mi)
  foreach ($n in @('mae-timeout.js', 'byou-tasu.js', 'heavy-local.js')) { $f = Join-Path (Join-Path $Ie 'hooks-w1166') $n; if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $mi $n) -Force } }   # 直した見張りが引く三つ
  Copy-Item -LiteralPath $motoF -Destination (Join-Path $mi 'block-wait.js') -Force
  # 構文（node --check）と四つを一つの node で回す（PowerShell から node を起こすのは一度に数秒かかるので、node の中から起こす）。
  #   置いた後は SHA256 が $ATO と同じ事を見る（ここで構文を見た字と一字も違わない）。
  $miJs = @'
const cp = require('child_process'), path = require('path'), mi = process.argv[2], kabe = process.argv[3];
const K = [['node x.js', 120000, 'chijime'], ['git commit -m x', 120000, 'tome'], ['git status', 0, 'tasu'], ['sleep 120', 0, 'tome']];
const ng = [];
const ck = cp.spawnSync(process.execPath, ['--check', path.join(mi, 'block-wait.js')], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (ck.status !== 0) ng.push('node --check → ' + ck.status);
for (const [c, tl, want] of K) {
  const ti = { command: c }; if (tl) ti.timeout = tl;
  const r = cp.spawnSync(process.execPath, [path.join(mi, 'block-wait.js')], { input: JSON.stringify({ session_id: 'ireru24', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti }), env: Object.assign({}, process.env, { W1806_KABE_DIR: kabe }), encoding: 'utf8', timeout: 20000, windowsHide: true });
  let u = null; try { u = JSON.parse(String(r.stdout).trim()).hookSpecificOutput.updatedInput; } catch (e) { }
  const ok = want === 'tome' ? r.status === 2 : want === 'chijime' ? (r.status === 0 && u && u.timeout === 60000 && u.command === c) : (r.status === 0 && u && u.timeout === 60000 && u.command === 'timeout 30 ' + c);
  if (!ok) ng.push(c + ' ' + (tl / 1000) + ' 秒 → ' + r.status);
}
process.stdout.write(ng.length ? ng.join('・') : 'ok');
'@
  $miF = Join-Path $work 'miru.js'
  [IO.File]::WriteAllText($miF, $miJs, $U8)
  $r = Invoke-Node @($miF, $mi, (Join-Path $work 'kabe')) '' $null
  if ($r.code -ne 0 -or $r.out.Trim() -ne 'ok') { Write-End ('入れていない：写しの見張りで四つの一手が思った通りでない（' + $r.out.Trim() + '・' + $r.code + '）。何も変えていない') 1 }

  # ---- 4 写しを二つ ----
  $bkIe = Join-Path $Ie ('backup-w1980-' + $stamp)
  $mae = Join-Path $work 'mae'
  foreach ($d in @($bkIe, $mae)) {
    [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'hooks-w1166'))
    Copy-Item -LiteralPath $dest -Destination (Join-Path $d $NAME) -Force
    [IO.File]::WriteAllText((Join-Path $d 'shimon.tsv'), ($NAME + "`t" + $script:shaMae + "`n"), $U8)
    if ((Get-Sha (Join-Path $d $NAME)) -ne $script:shaMae) { Write-End ('入れていない：写しの字が今の家と違う。何も変えていない') 1 }
  }

  # ---- 5 置き替える（一時の名に書いてから一度に入れ替える）----
  $tmp = $dest + '.ireru24-' + $stamp + '.tmp'
  $okiErr = ''
  $deadline = (Get-Date).AddSeconds(30)
  while ($true) {
    try {
      Copy-Item -LiteralPath $motoF -Destination $tmp -Force
      [IO.File]::Replace($tmp, $dest, [NullString]::Value)   # $null は PowerShell で '' になり「パスの形式が無効」になる
      $okiErr = ''; break
    } catch { $okiErr = $_.Exception.Message }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds 1
  }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText($dest, '//otosu', $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 字と構文を見て、駄目なら戻す ----
  $ima = Get-Sha $dest
  $ng = ''
  if ($okiErr) { $ng = '置けなかった：' + $okiErr }
  elseif ($ima -ne $ATO) { $ng = '置いた後の字が違う（' + (Short $ima) + '）' }
  if (-not $ng) { Write-End ('入れた（block-wait.js は後の字・node --check 通る・写しの見張りで四つの一手が思った通り・写し ' + $bkIe + '）') 0 }
  $deadline = (Get-Date).AddSeconds(30); $modoshi = $false; $err = ''
  while ($true) {
    try {
      Copy-Item -LiteralPath (Join-Path $mae $NAME) -Destination $dest -Force
      if ((Get-Sha $dest) -eq $script:shaMae) { $modoshi = $true; break }
    } catch { $err = $_.Exception.GetType().Name }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Seconds 1
  }
  if ($modoshi) { Write-End ('入れていない：' + $ng + '。入れる前の字に戻した') 1 }
  Write-End ('入れた後に落ち、戻しも 30 秒で済まなかった（' + $ng + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
