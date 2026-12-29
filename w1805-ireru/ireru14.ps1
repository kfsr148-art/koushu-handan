# 紙 1808（紙 1805 の続き）：二代目の直し四つを一度に入れる台本。本人が青い PowerShell の窓に一行を一回貼って走らせる。
#   入れる四つ：
#     1 見張り：moto/block-wait.js・moto/grep-gate.js → <Home>/hooks-w1166/
#     2 見張りの囲い：<Home>/settings.json の PreToolUse の二つの args だけを moto/kakoi.json の形に（moto/ireru14-settings.js）
#     3 押し直し：moto/push-mine.ps1（枝 nidaime の w1797-oshi/push-mine.ps1 と同じ字）→ <Home>/push-mine.ps1
#     4 決めの読み込み：<Home>/nidaime-shigoto.ps1 に紙 1803 の B の二か所（--add-dir $HandanDir と env の一行）
#   確かめ（一つでも違えば何も変えずに終わるか、入れた後なら五つとも控えから戻す）：
#     役が second／元の五つの SHA256／押し（錠 Local\ClaudeGitPushGate）も紙の走り（lock）も動いていない（10 秒おき・20 分まで）／
#     今の本物の五つの SHA256／入れた後の五つの SHA256／settings.json が JSON として読め、変わったのが args の二つだけ／
#     node --check（見張り二つ）／PowerShell の構文（push-mine.ps1・nidaime-shigoto.ps1）。
#   画面には終わりに一行だけ（待つ間は 1 分に一行）。<Home>/ireru14.log に同じ字と五つの前と後の SHA256。kekka へは上げない。
#   引数：-Commit <7〜40 字>（moto を GitHub のその commit から取る）／-Moto <道>（試し：手元の moto を使う）／-Ie <道>（試し：写しの家・既定は ~/.claude）／
#         -LockName・-WaitStepSec・-WaitMaxMin（試しで短くする）。許しの項目・Defender・予定の仕事は触らない。ファイルは消さない。
param(
  [string]$Commit = '',
  [string]$Moto = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [string]$LockName = 'Local\ClaudeGitPushGate',
  [double]$WaitStepSec = 10,
  [double]$WaitMaxMin = 20
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru14.log'

$MOTO_SHA = [ordered]@{
  'block-wait.js'       = '45ea54bea6370a5dd4e5a48d8964642883a0003590b858ee204ba1bdb70c016d'
  'grep-gate.js'        = '2283f179ba9a9879ce5a615f6e4de022b46419b4adeb8814530f2cad682cbced'
  'kakoi.json'          = '10cc39ceca18b67419e37f18c155e44612b9f25e59f3dd606d3c0e5592a4ef53'
  'push-mine.ps1'       = 'c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a'
  'ireru14-settings.js' = 'ce09bdd4dd6a32c160484dd0935949a8f31270f3da5197c5a7609441de0cbd0f'
}
# 本物の五つ：道（Home から）・前の SHA256（紙 1805 の返り）・後の SHA256
$Five = @(
  @{ k = 'settings.json';      p = 'settings.json';                 mae = 'a699a683522ed935dd8d47e736773b0ff0fd76f1f1d9c5f479d0f0b786ac10e0'; ato = '005f567c69ff08cfc030aae6b0148465454067ff4b75d5d8073e1705ed373ade' },
  @{ k = 'block-wait.js';      p = 'hooks-w1166\block-wait.js';     mae = '6d68c1fa7398107e000ca7cd70d6c0872c20560ca22f6d16689c3b9d9a0327d3'; ato = '45ea54bea6370a5dd4e5a48d8964642883a0003590b858ee204ba1bdb70c016d' },
  @{ k = 'grep-gate.js';       p = 'hooks-w1166\grep-gate.js';      mae = 'a97bb32de8613f3728904518adf1e6972c38c01a66a2d7e0b13187238edfd850'; ato = '2283f179ba9a9879ce5a615f6e4de022b46419b4adeb8814530f2cad682cbced' },
  @{ k = 'push-mine.ps1';      p = 'push-mine.ps1';                 mae = 'a13476f8aeedc29757ba5854992a8d1a50645d5954906fec8a7d196164d0226a'; ato = 'c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a' },
  @{ k = 'nidaime-shigoto.ps1'; p = 'nidaime-shigoto.ps1';          mae = 'd03b0518f4db58623b407f4db538b1f947179f961bf0f2da474494eb521ac8cb'; ato = '1c33046bb935dcb05b8ff3dcba1bfbb922b9b1d09f30c7a01cfbb2c57487ede5' }
)
foreach ($t in $Five) { $t.full = Join-Path $Ie $t.p }
# node を走らせて終わりの番号だけ返す（PowerShell 5.1 は Stop のままだと stderr の字で止まるので、ここだけ Continue）
function Invoke-Node {
  $ErrorActionPreference = 'Continue'
  & $script:node @args 2>$null | Out-Null
  return $LASTEXITCODE
}

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return '(無い)' }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
$script:shaMae = @{}; $script:shaAto = @{}
function Write-End([string]$line, [int]$code) {
  foreach ($t in $Five) { $script:shaAto[$t.k] = Get-Sha $t.full }
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $line)
  foreach ($t in $Five) { $rows += ('  ' + $t.k + '  前 ' + $script:shaMae[$t.k] + '  後 ' + $script:shaAto[$t.k]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru14.log に書けなかった）' }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host $line
  exit $code
}
foreach ($t in $Five) { $script:shaMae[$t.k] = Get-Sha $t.full }
$script:gate = $null; $script:got = $false

try {
  # ---- 1 役 ----
  $roleF = Join-Path $Ie 'machine-role.txt'
  $role = ''; if (Test-Path -LiteralPath $roleF) { $role = ([IO.File]::ReadAllText($roleF)).Trim() }
  if ($role -ne 'second') { Write-End ('入れていない：役が second ではない（' + $role + '）') 1 }

  # ---- 2 元の五つ（moto）----
  $work = Join-Path $env:TEMP ('ireru14-' + $stamp)
  [void](New-Item -ItemType Directory -Force -Path $work)
  if (-not $Moto) {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）も -Moto も無い' 1 }
    $Moto = Join-Path $work 'moto'; [void](New-Item -ItemType Directory -Force -Path $Moto)
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
    foreach ($n in $MOTO_SHA.Keys) {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1805-ireru/moto/' + $n
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $Moto $n) } catch { Write-End ('入れていない：元が取れない（' + $n + '）') 1 }
    }
  }
  foreach ($n in $MOTO_SHA.Keys) {
    $h = Get-Sha (Join-Path $Moto $n)
    if ($h -ne $MOTO_SHA[$n]) { Write-End ('入れていない：元の SHA256 が違う（' + $n + '）') 1 }
  }
  $node = (Get-Command node -ErrorAction SilentlyContinue)
  if (-not $node) { Write-End '入れていない：node が見つからない' 1 }
  $script:node = $node.Source

  # ---- 3 押しと紙の走りが動いていないか（10 秒おき・20 分まで）----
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
  $t0 = Get-Date; $lastSay = -1; $busy = ''
  while ($true) {
    $script:got = $false
    try { $script:got = $script:gate.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $script:got = $true }
    $busy = ''
    if (-not $script:got) { $busy = '押し' } else { $busy = Get-Busy }
    if (-not $busy) { break }
    if ($script:got) { try { $script:gate.ReleaseMutex() } catch { }; $script:got = $false }
    $el = ((Get-Date) - $t0).TotalMinutes
    if ($el -ge $WaitMaxMin) { Write-End ('入れていない：' + $WaitMaxMin + ' 分待っても動いたまま（' + $busy + '）') 1 }
    $m = [int][math]::Floor($el)
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('待っている（あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
    Start-Sleep -Milliseconds ([int]($WaitStepSec * 1000))
  }
  # ここから終わりまで押しの錠を持つ（その間は push-mine.ps1 が押さない）

  # ---- 4 今の本物の五つ ----
  foreach ($t in $Five) { $script:shaMae[$t.k] = Get-Sha $t.full }
  $allAto = $true; foreach ($t in $Five) { if ($script:shaMae[$t.k] -ne $t.ato) { $allAto = $false } }
  if ($allAto) { Write-End '入れていない：もう入っている（五つとも入れた後の SHA256）' 0 }
  foreach ($t in $Five) {
    if ($script:shaMae[$t.k] -ne $t.mae) { Write-End ('入れていない：今の本物の SHA256 が紙 1805 の時と違う（' + $t.k + '）') 1 }
  }

  # ---- 5 別名で作る（work の中）----
  $new = @{}
  foreach ($n in 'block-wait.js', 'grep-gate.js', 'push-mine.ps1') { $new[$n] = Join-Path $work ($n + '.new'); Copy-Item -LiteralPath (Join-Path $Moto $n) -Destination $new[$n] }
  $new['settings.json'] = Join-Path $work 'settings.json.new'
  if ((Invoke-Node (Join-Path $Moto 'ireru14-settings.js') make (Join-Path $Ie 'settings.json') (Join-Path $Moto 'kakoi.json') $new['settings.json']) -ne 0) { Write-End '入れていない：settings.json の新しい形が作れない' 1 }
  $sTxt = $U8.GetString([IO.File]::ReadAllBytes((Join-Path $Ie 'nidaime-shigoto.ps1')))
  $a1 = "`$args0 = @('-p','--permission-mode','auto','--output-format','text')"
  $a2 = "`n    `$p = Start-Process -FilePath `$exe -ArgumentList `$args0 "
  if (([regex]::Matches($sTxt, [regex]::Escape($a1))).Count -ne 1 -or ([regex]::Matches($sTxt, [regex]::Escape($a2))).Count -ne 1) { Write-End '入れていない：nidaime-shigoto.ps1 の直す所がちょうど一つずつではない' 1 }
  $sTxt = $sTxt.Replace($a1, "`$args0 = @('-p','--permission-mode','auto','--output-format','text','--add-dir',`$HandanDir)")
  $sTxt = $sTxt.Replace($a2, "`n    `$env:CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD = '1'" + $a2)
  $new['nidaime-shigoto.ps1'] = Join-Path $work 'nidaime-shigoto.ps1.new'
  [IO.File]::WriteAllBytes($new['nidaime-shigoto.ps1'], $U8.GetBytes($sTxt))
  foreach ($t in $Five) { if ((Get-Sha $new[$t.k]) -ne $t.ato) { Write-End ('入れていない：作った新しい形の SHA256 が違う（' + $t.k + '）') 1 } }

  # ---- 6 控え（五つとも）----
  $bakSuf = '.bak-20261229-w1805'
  foreach ($t in $Five) { if (Test-Path -LiteralPath ($t.full + $bakSuf)) { $bakSuf = '.bak-20261229-w1805-' + $stamp; break } }
  foreach ($t in $Five) {
    $t.bak = $t.full + $bakSuf
    Copy-Item -LiteralPath $t.full -Destination $t.bak
    if ((Get-Sha $t.bak) -ne $t.mae) { Write-End ('入れていない：控えが元と合わない（' + $t.k + '）') 1 }
  }
} catch {
  Write-End ('入れていない：入れる前に止まった（' + $_.Exception.Message + '）') 1
}

# ---- 7 入れ替え・入れた後の確かめ（違えば五つとも控えから戻す）----
$why = ''
try {
  foreach ($t in $Five) {
    try { [IO.File]::Replace($new[$t.k], $t.full, [NullString]::Value) } catch { $why = '入れ替えに失敗（' + $t.k + '・' + $_.Exception.Message + '）'; break }
  }
  if (-not $why) { foreach ($t in $Five) { if ((Get-Sha $t.full) -ne $t.ato) { $why = '入れた後の SHA256 が違う（' + $t.k + '）'; break } } }
  if (-not $why) {
    if ((Invoke-Node (Join-Path $Moto 'ireru14-settings.js') check ($Five[0].bak) ($Five[0].full) (Join-Path $Moto 'kakoi.json')) -ne 0) { $why = 'settings.json が JSON として読めないか、args の二つのほかも変わった' }
  }
  if (-not $why) {
    foreach ($t in $Five[1], $Five[2]) { if ((Invoke-Node '--check' $t.full) -ne 0) { $why = 'node --check が通らない（' + $t.k + '）'; break } }
  }
  if (-not $why) {
    foreach ($t in $Five[3], $Five[4]) {
      $tok = $null; $err = $null
      [void][System.Management.Automation.Language.Parser]::ParseFile($t.full, [ref]$tok, [ref]$err)
      if ($err -and $err.Count -gt 0) { $why = 'PowerShell の構文が通らない（' + $t.k + '）'; break }
    }
  }
} catch { $why = '確かめの途中で止まった（' + $_.Exception.Message + '）' }

if (-not $why) { Write-End ('入った（控えは ' + $bakSuf + '）') 0 }

# 戻す
$bad = @()
foreach ($t in $Five) {
  if ((Get-Sha $t.full) -eq $t.mae) { continue }
  try { [IO.File]::Copy($t.bak, $t.full, $true) } catch { }
  if ((Get-Sha $t.full) -ne $t.mae) { $bad += $t.k }
}
if ($bad.Count -gt 0) { Write-End ('入れていない：' + $why + '。戻しにも失敗：' + ($bad -join '・') + '（控え ' + $bakSuf + ' から手で戻す）') 2 }
Write-End ('入れていない：' + $why + '。五つとも控えから戻した') 1
