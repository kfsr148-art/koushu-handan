# 紙 1993：ireru26.ps1 ＝ 12-31 朝に頼んだ五つの直し（紙 1980・1981・1982・1983・1984）を、本人の一回の貼りで二代目に入れる一本（ireru23.ps1 と同じ作り）。
#   入れる物（w1993-matome/ato/ の十九と settings.json の一組・家での置き場は $OKI）：
#     紙 1980：hooks-w1166\block-wait.js（d25228c2 → 5627ffe5・60 秒を超える一手を弾かずに 60 秒へ縮める）
#     紙 1981：hooks-w1166\sumi-gate.js（無い → 688e8c92）と settings.json の hooks.Stop の後ろに一組（w1993-matome/settings-tasu.js が字で足す）
#     紙 1982：kensan.js（無い → 93f1d020）
#     紙 1983：reboot-soon.js ほか十三（朝の刻の帯を外した字）
#     紙 1984：kami-matsu.js（無い → eba81d5f）・nidaime-iki.ps1（2aefa3a7 → 0a3ff4ce）
#     紙 1982＋1984：nidaime-shigoto.ps1（19e90426 → 0cd24d69＝紙 1982 の直し（7dba2b46）と紙 1984 の直し（7d8a5157）を重ねた一つの字）
#   受ける「前の形」：ファイルごとに、前の字・後の字のどちらか（混ざっていてよい）。nidaime-shigoto.ps1 は 19e90426 のほか、紙 1982 だけ（7dba2b46）・
#     紙 1984 だけ（7d8a5157）を先に貼った字も受ける（どれでも重ねた字に置き替える）。どれか一つの紙だけ先に貼られていても入る。
#     settings.json は hooks.Stop が前からの一組だけ（mae）か、sumi-gate の一組を足した形（ato）。
#   替えないが同じ字であるのを見る物（$MIRU）：push-mine.ps1・mae-timeout.js・byou-tasu.js・kami-in.js・hataraki-dai.ps1・hataraki-dai.json が無い事。違えば何も変えない。
#   中でやる事（ireru23 と同じ）：
#     1 -Commit の版から w1993-matome/ato/ の十九と settings-tasu.js を取り、SHA256 を下の決めた字（$ATO）と比べる。一つでも違えば何も変えずに終わる。
#     2 家の今の指紋を見る。どれかが受ける字でない、か $MIRU が違えば何も変えずに終わる。全部後なら「もう入っている」。
#       block-wait.js を替える時は、置く前に %TEMP% の写しの見張りで構文と四つの一手を見る（紙 1980 の ireru24 と同じ・家の記録には書かない）。
#     3 二代目の紙の走りが終わるまで 10 秒おきに 60 分まで待つ（押しの錠 Local\ClaudeGitPushGate・nidaime-shigoto.lock・nidaime-slot-<n>.lock の pid）。
#       60 分で動いたままなら入れずに終わる。待ち終わった所から終わりまで押しの錠を持つ。
#     4 待った後にもう一度指紋を見てから、写しを二つ取る（<家>\backup-w1993-<刻>\ と %TEMP%\ireru26-<刻>\mae\・無かった物は「無い」と控える）。
#     5 置き替える（同じ所に一時の名で書いてから一度に入れ替える）。引かれる物（kensan.js・kami-matsu.js・sumi-gate.js）が先、settings.json が最後。
#     6 字と構文（ps1 は Parser・js は node --check）と settings.json の形を見る。一つでも違う・途中で落ちた時は、写しから全部戻す
#       （前に在った物は字ごと戻す。前に無かった物は消さずに残す＝戻った形はそれを引かない）。掴まれていれば 1 秒おきに 30 秒まで試す。
#   戻す（-Modosu）：一番新しい <家>\backup-w1993-<刻>\ の字へ戻す（後の字の物だけ・settings.json は足した一組だけを字で抜く）。
#     前に無かった物は消さずに残す。後の字でも写しの字でもない物が一つでも在れば何も変えない。紙の走りは入れる時と同じく待つ。
#   結果は <Ie>\ireru26.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w1993-ireru26.md（ireru23 と同じ道・家の道は ~）。
#   .claude.json・kakari.js・許しの項目・予定の仕事・Defender は触らない。settings.json は hooks.Stop に一組足す／抜くだけ。ファイルは消さない。
#   引数：-Commit <7〜40 字>（元を GitHub のその commit から取る）／-Modosu（戻す）
#     試しだけ：-Src <道>（GitHub の代わりにその所の w1993-matome/ から取る）／-Ie <道>（写しの家・既定は ~/.claude）／-NoKekka／
#              -LockName・-WaitStepSec・-WaitMaxMin（待ちを縮める）／-Otosu ato（置いた後に nidaime-shigoto.ps1 の字を崩す）・naka（三つ目を置いた所で落とす）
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
$logF = Join-Path $Ie 'ireru26.log'
$KekkaMei = 'w1993-ireru26.md'
$NAI = '(無い)'
$SrcMei = 'w1993-matome'   # PowerShell の名は大小を見分けない（$script:moto とぶつけない）
# 置く十九（家での道 → GitHub の w1993-matome/ato/ の下の道）。並びが置く順（引かれる物が先）。settings.json はこの後に別に置く。
$OKI = [ordered]@{
  'kensan.js'                 = 'kensan.js'
  'kami-matsu.js'             = 'kami-matsu.js'
  'hooks-w1166\sumi-gate.js'  = 'hooks-w1166/sumi-gate.js'
  'reboot-soon.js'            = 'reboot-soon.js'
  'turn-mark.js'              = 'turn-mark.js'
  'hayaku-ban.js'             = 'hayaku-ban.js'
  'heiretsu-check.js'         = 'heiretsu-check.js'
  'idle-wake.js'              = 'idle-wake.js'
  'mimawari-w953.js'          = 'mimawari-w953.js'
  'queue-next.js'             = 'queue-next.js'
  'shadow-run.js'             = 'shadow-run.js'
  'stop-steps.js'             = 'stop-steps.js'
  'tsumari-ban.js'            = 'tsumari-ban.js'
  'push-plan.ps1'             = 'push-plan.ps1'
  'kumo-wait.ps1'             = 'kumo-wait.ps1'
  'jam-watch.ps1'             = 'jam-watch.ps1'
  'hooks-w1166\block-wait.js' = 'hooks-w1166/block-wait.js'
  'nidaime-iki.ps1'           = 'nidaime-iki.ps1'
  'nidaime-shigoto.ps1'       = 'nidaime-shigoto.ps1'
}
# 後の字（commit に入った LF の字）
$ATO = @{
  'kensan.js'                 = '93f1d020f73ae40f6fe1d1c306d22576f4af63ada1625ff9c9f3cbc818b7b4b5'
  'kami-matsu.js'             = 'eba81d5faa3fafcca0a5a037fd9139b391f2c7865e80c350cc8818080017a97e'
  'hooks-w1166\sumi-gate.js'  = '688e8c923c8cd434df0734419d627c7c0add314a7f4bd9796be506907e8b2009'
  'reboot-soon.js'            = '789a2fc660a4cc6b3a518d314d37701202aa39b50157c96c095eef28dd084eeb'
  'turn-mark.js'              = '2afbc89993ef40ab5aa7585650b2e82581bba2e48d5fc3b8da2ade78e435ba6e'
  'hayaku-ban.js'             = '8629289a00fdc0f3d95446f0b0e919643d2473955ae3b8d432c9d9f26bbe5740'
  'heiretsu-check.js'         = '7ba79781f4a25105e6a644d83d2addbf8680ddb5f9fd5713cb2a1bf14e22dbbe'
  'idle-wake.js'              = 'a12b61341042b769803c34e04117cb938e0f153fcb547319a71dd876ae8c1eb5'
  'mimawari-w953.js'          = 'fc6f58d789419e6e00a88b7525e20d52b2712672082f42522c934a88a465932d'
  'queue-next.js'             = '04f40975aa5cb3882f4eb4fda3ba3bbd64fb9172cac8158d0b8c76c8f8a3744b'
  'shadow-run.js'             = '7d5a3e25f5cc3e6329aea61ebce77dcd3171d9b1195bb6a375f711c1e3933c44'
  'stop-steps.js'             = '24672f58fab3b957ec18c1de807dbc91f0cfb7476038268413b786a1a91f39d0'
  'tsumari-ban.js'            = '9a0d42efa67a5c7c53ca9d6ddc3da711678d6c642708cdf61d3417bae91c0809'
  'push-plan.ps1'             = '2244f9da74f98c807b93f2c41b6c80c66213f5f330c1dd2b608cc628c58507d2'
  'kumo-wait.ps1'             = '88771279cdc2a5897035741080de0e87bfbcd3e46d9d61c120f51d05582e26fc'
  'jam-watch.ps1'             = '721fe7a2f5bdd8023835f9de456d75b7026d0995550c678ef6a00aa5918e94a9'
  'hooks-w1166\block-wait.js' = '5627ffe57928db83bb472083b03f080e42af3940ec9078f078b9f0e71a7d59c4'
  'nidaime-iki.ps1'           = '0a3ff4ce5605c59cc250175e24969d41289692f00ad4bd958ec9bf60009233d8'
  'nidaime-shigoto.ps1'       = '0cd24d6965b8a532fff2d529ebdef336819f337852ea4f97aa81bc4a7feab7d0'
}
# 前の形として受ける字（後の字もいつも受ける）。12-31 に二代目の本物で読んだ今の字・前に無かった物は「無い」。
#   nidaime-shigoto.ps1 は紙 1982 だけ・紙 1984 だけを先に貼った字も受ける。
$MAE = @{
  'kensan.js'                 = @($NAI)
  'kami-matsu.js'             = @($NAI)
  'hooks-w1166\sumi-gate.js'  = @($NAI)
  'reboot-soon.js'            = @('e01494bb2686d104194c6125aefc575ac6f642d7bbc9984a3aa1f77e3c0df5b2')
  'turn-mark.js'              = @('5d3d7ef3e41e2bd6aaed591d48095f27a6a5dc7e3cc5949f0acc831d7ce1c03c')
  'hayaku-ban.js'             = @('dc253582259d8fd3f8f78f98fdcf8e2b462b0541f8978ac319bd133278046fee')
  'heiretsu-check.js'         = @('8b9675fcea347ed56c388df25a18c37c2531d6b87dfac72429f7ddd6dc69aba6')
  'idle-wake.js'              = @('4d5961444653f7221b259a1680f0692086bec8d5ab6e1c3c6d2d886482965f76')
  'mimawari-w953.js'          = @('734da1806c8522243eacd237cd35ec8cc47c66b438ae5e620dccb8f880247506')
  'queue-next.js'             = @('e127bf15ba7216f23d1071a3ae1625ca4c63ff17660b67c01925fe9f443994e0')
  'shadow-run.js'             = @('05035da2c15060c940e72dd92fa14bbf9d0be6cc87a9dccf2194027061dcb3c0')
  'stop-steps.js'             = @('5033993715c63042f341167de5385135adf34f640706d772ab3633441cec97ff')
  'tsumari-ban.js'            = @('db7e75acb839bb9b0b4287ac381046a06f7dcd37ce57e0e5a2f01f53784fabac')
  'push-plan.ps1'             = @('14a6313237d28c97a2dbbefb4f0747f43c60a8cd23e1d20bfbaf1486a7dc475f')
  'kumo-wait.ps1'             = @('06d69c19887bbcea7fe44e48058a9e241be77604af3675419fbee53c6b20e04e')
  'jam-watch.ps1'             = @('d2bdb21e641f4aab22bd8ae0fb99f0d4b437ce5573ff71ec97b08fa8a930cc8b')
  'hooks-w1166\block-wait.js' = @('d25228c2e9f9833174d624e11b5ff61134047d36b632567207671e86fc0ae45e')
  'nidaime-iki.ps1'           = @('2aefa3a72a9a04473b0e954fc37f51c6813321de455a04ea82df901055bb7963')
  'nidaime-shigoto.ps1'       = @('19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642', '7dba2b465a0254360087babd71cc7ece3351c83e697123e64765271c9de57c3b', '7d8a5157ec702b1a4d59bba04d10b5d721cd5fb2d55d4399afca314143557df9')
}
$TASU = 'settings-tasu.js'
$TASU_SHA = '36494c1a6004f081f50dcead53e593b93fe6833e6923bf72e112d78c89214b64'
# 前の形の hooks.Stop（hooks-w1811\tome-issho.js の一組だけ）を JSON.stringify した字の SHA256（紙 1981 と同じ）
$STOP_MAE = '667410bf5151bbe58f8ecd415d29ca101208373d9f80b2b457265575b6ab7479'
$MIRU = [ordered]@{
  'push-mine.ps1'              = 'd783397e507cb49f7a35a221fd9aa9136798b37443a6150e1b04d9f0db2eca4a'
  'hooks-w1166\mae-timeout.js' = '014411334d2d7f8bd8e8c1f8617cb958f9aa52df17e8a1e0414c43d69963e074'
  'hooks-w1166\byou-tasu.js'   = 'ada39793dc6a3dc77425f7b2f0d01252d9435c531e4793611890f138d87f8b49'
  'kami-in.js'                 = '29b3a62736ddd52794bae546bfe01f2d6c2d6d13c9748eacb65426fe9604073c'
  'hataraki-dai.ps1'           = '0bed3128943a384c81c2810b344b4d2331c79cb533866c05a723839587907a15'
  'hataraki-dai.json'          = $NAI
}
$Names = @($OKI.Keys)
$SetF = Join-Path $Ie 'settings.json'
$GateArg = ((Join-Path $Ie 'hooks-w1166\sumi-gate.js') -replace '\\', '/')

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $NAI }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
function Short([string]$h) { if ($h -eq $NAI) { return $h }; return $h.Substring(0, [Math]::Min(8, $h.Length)) }
function Test-Parse([string]$p) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return ($e.Count -eq 0) }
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
function Get-SetKatachi([string]$f) {
  $r = Invoke-Node @((Join-Path $script:moto $TASU), 'katachi', $f, $STOP_MAE, $GateArg) '' $null
  if ($r.code -ne 0) { return ('chigau:settings-tasu が落ちた（' + $r.code + '）') }
  return $r.out
}
function Get-Ima { $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $Ie $n) }; $h['settings.json'] = Get-Sha $SetF; return $h }
function Get-Miru { $ng = @(); foreach ($n in $MIRU.Keys) { $h = Get-Sha (Join-Path $Ie $n); if ($h -ne $MIRU[$n]) { $ng += ($n + ' ' + (Short $h)) } }; return ($ng -join '・') }
# 入れる時の形：ato（全部後）・mae（どれも前か後）・chigau
function Get-Katachi($h, [string]$sk) {
  $allAto = ($sk -eq 'ato'); $why = @()
  foreach ($n in $Names) {
    if ($h[$n] -ne $ATO[$n]) { $allAto = $false }
    if ($h[$n] -ne $ATO[$n] -and $MAE[$n] -notcontains $h[$n]) { $why += ($n + ' ' + (Short $h[$n])) }
  }
  if ($sk -ne 'mae' -and $sk -ne 'ato') { $why += ('settings.json ' + $sk) }
  if ($why.Count) { return @{ k = 'chigau'; why = ($why -join '・') } }
  if ($allAto) { return @{ k = 'ato'; why = '' } }
  return @{ k = 'mae'; why = '' }
}
$script:shaMae = Get-Ima; $script:shaAto = @{}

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
function Put-Kekka26([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru26.ps1 -Commit ' + $Commit + $(if ($Modosu) { ' -Modosu' } else { '' }) + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru26-matome-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  $script:shaAto = Get-Ima
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $(if ($Modosu) { '[戻す] ' } else { '' }) + $line)
  foreach ($n in ($Names + @('settings.json'))) { $rows += ('  ' + $n + '  前 ' + $script:shaMae[$n] + '  後 ' + $script:shaAto[$n]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru26.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka26 $rows) }
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host ('ireru26: ' + $line)
  exit $code
}
# 同じ所に一時の名で書いてから一度に入れ替える（見張りが読む途中の半端な字を作らない）。掴まれていれば 1 秒おきに 30 秒まで。置いた字が $want なら真
function Put-One([string]$from, [string]$to, [string]$want) {
  $tmp = $to + '.ireru26-' + $stamp + '.tmp'
  $deadline = (Get-Date).AddSeconds(30)
  while ($true) {
    try {
      [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to))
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
  $sk = Get-SetKatachi $SetF
  if ($sk -eq 'ato') { $plan['settings.json'] = 'nuku' } elseif ($sk -eq 'mae') { $plan['settings.json'] = 'sumi' } else { $why += ('settings.json ' + $sk) }
  return @{ plan = $plan; why = ($why -join '・') }
}

try {
  if (-not $script:node) { Write-End '入れていない：node が無い（settings.json と js の字を確かめられない）。何も変えていない' 1 }
  # ---- 1 元の二十を取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru26-' + $stamp)
  $script:moto = Join-Path $work 'ato'
  [void](New-Item -ItemType Directory -Force -Path (Join-Path $script:moto 'hooks-w1166'))
  $want = [ordered]@{}; foreach ($n in $Names) { $want[('ato/' + $OKI[$n])] = $ATO[$n] }; $want[$TASU] = $TASU_SHA
  if (-not $Src) {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）が無い' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
  }
  foreach ($rel in $want.Keys) {
    $to = Join-Path $script:moto (($rel -replace '^ato/', '') -replace '/', '\')
    if ($Src) {
      $s = Join-Path $Src ($SrcMei + '\' + ($rel -replace '/', '\'))
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('入れていない：元が無い（' + $SrcMei + '/' + $rel + '）。何も変えていない') 1 }
      Copy-Item -LiteralPath $s -Destination $to -Force
    } else {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $SrcMei + '/' + $rel
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $to } catch { Write-End ('入れていない：元が取れない（' + $SrcMei + '/' + $rel + '）。何も変えていない') 1 }
    }
    $h = Get-Sha $to
    if ($h -ne $want[$rel]) { Write-End ('入れていない：元の SHA256 が違う（' + $SrcMei + '/' + $rel + '・' + (Short $h) + '…）。何も変えていない') 1 }
  }

  # ---- 2 家の今の指紋 ----
  $bkMoto = $null
  if ($Modosu) {
    $bkMoto = @(Get-ChildItem -LiteralPath $Ie -Directory -Filter 'backup-w1993-*' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^backup-w1993-[0-9]{8}-[0-9]{6}$' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'shimon.tsv')) } | Sort-Object Name | Select-Object -Last 1)
    if (-not $bkMoto) { Write-End '戻していない：入れた時の写し（backup-w1993-<刻>）が無い。何も変えていない' 1 }
    $bkMoto = $bkMoto[0].FullName
    $m0 = Get-Modoshi $bkMoto
    if ($m0.why) { Write-End ('戻していない：家の指紋が入れた形でも写しの形でもない（' + $m0.why + '）。何も変えていない') 1 }
    if (-not ($m0.plan.Values | Where-Object { $_ -eq 'modosu' -or $_ -eq 'nuku' })) { Write-End '戻していない：もう戻っている（写しの字・settings.json は前からの一組だけ）。何も変えていない' 0 }
  } else {
    $k0 = Get-Katachi $script:shaMae (Get-SetKatachi $SetF)
    if ($k0.k -eq 'ato') { Write-End '入れていない：もう入っている（十九とも後の字・settings.json の一組も在る）。何も変えていない' 0 }
    if ($k0.k -ne 'mae') { Write-End ('入れていない：家の指紋が前の形でも後の形でもない（' + $k0.why + '）。何も変えていない') 1 }
    $mr = Get-Miru
    if ($mr) { Write-End ('入れていない：替えない六つの指紋が前提と違う（' + $mr + '）。何も変えていない') 1 }

    # ---- 2-1 block-wait.js を替える時は、置く前に写しの見張りで構文と四つの一手を見る（紙 1980 の ireru24 と同じ・家の記録には書かない）----
    if ($script:shaMae['hooks-w1166\block-wait.js'] -ne $ATO['hooks-w1166\block-wait.js']) {
      $mi = Join-Path $work 'mihari'
      [void](New-Item -ItemType Directory -Force -Path $mi)
      foreach ($n in @('mae-timeout.js', 'byou-tasu.js', 'heavy-local.js')) { $f = Join-Path (Join-Path $Ie 'hooks-w1166') $n; if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $mi $n) -Force } }
      Copy-Item -LiteralPath (Join-Path $script:moto 'hooks-w1166\block-wait.js') -Destination (Join-Path $mi 'block-wait.js') -Force
      $miJs = @'
const cp = require('child_process'), path = require('path'), mi = process.argv[2], kabe = process.argv[3];
const K = [['node x.js', 120000, 'chijime'], ['git commit -m x', 120000, 'tome'], ['git status', 0, 'tasu'], ['sleep 120', 0, 'tome']];
const ng = [];
const ck = cp.spawnSync(process.execPath, ['--check', path.join(mi, 'block-wait.js')], { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (ck.status !== 0) ng.push('node --check → ' + ck.status);
for (const [c, tl, want] of K) {
  const ti = { command: c }; if (tl) ti.timeout = tl;
  const r = cp.spawnSync(process.execPath, [path.join(mi, 'block-wait.js')], { input: JSON.stringify({ session_id: 'ireru26', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti }), env: Object.assign({}, process.env, { W1806_KABE_DIR: kabe }), encoding: 'utf8', timeout: 20000, windowsHide: true });
  let u = null; try { u = JSON.parse(String(r.stdout).trim()).hookSpecificOutput.updatedInput; } catch (e) { }
  const ok = want === 'tome' ? r.status === 2 : want === 'chijime' ? (r.status === 0 && u && u.timeout === 60000 && u.command === c) : (r.status === 0 && u && u.timeout === 60000 && u.command === 'timeout 30 ' + c);
  if (!ok) ng.push(c + ' ' + (tl / 1000) + ' 秒 → ' + r.status);
}
process.stdout.write(ng.length ? ng.join('・') : 'ok');
'@
      $miF = Join-Path $work 'miru.js'
      [IO.File]::WriteAllText($miF, $miJs, $U8)
      $r = Invoke-Node @($miF, $mi, (Join-Path $work 'kabe')) '' $null
      if ($r.code -ne 0 -or $r.out -ne 'ok') { Write-End ('入れていない：写しの見張りで四つの一手が思った通りでない（' + $r.out + '・' + $r.code + '）。何も変えていない') 1 }
    }
  }

  # ---- 3 押しと紙の走りが動いていないか（10 秒おき・60 分まで・ireru23 の 3 の段と同じ）----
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
    if ($m -ne $lastSay) { $lastSay = $m; Write-Host ('ireru26: 待っている（' + $busy + '・あと ' + [int][math]::Ceiling($WaitMaxMin - $el) + ' 分）') }
    Start-Sleep -Milliseconds ([int]($WaitStepSec * 1000))
  }
  $waitSec = [int]((Get-Date) - $t0).TotalSeconds
  $waitTxt = $(if ($waited) { '・' + $waitSec + ' 秒待った' } else { '' })

  # ---- 4 待った後にもう一度指紋を見て、写しを二つ取る ----
  $script:shaMae = Get-Ima
  if ($Modosu) {
    $m1 = Get-Modoshi $bkMoto
    if ($m1.why) { Write-End ('戻していない：待つ間に家の指紋が変わった（' + $m1.why + '）。何も変えていない' + $waitTxt) 1 }
    if (-not ($m1.plan.Values | Where-Object { $_ -eq 'modosu' -or $_ -eq 'nuku' })) { Write-End ('戻していない：もう戻っている（待つ間に戻った）。何も変えていない' + $waitTxt) 0 }
    $plan = $m1.plan
  } else {
    $k1 = Get-Katachi $script:shaMae (Get-SetKatachi $SetF)
    if ($k1.k -eq 'ato') { Write-End ('入れていない：もう入っている（待つ間に入った）。何も変えていない' + $waitTxt) 0 }
    if ($k1.k -ne 'mae') { Write-End ('入れていない：待つ間に家の指紋が変わった（' + $k1.why + '）。何も変えていない' + $waitTxt) 1 }
    $mr = Get-Miru
    if ($mr) { Write-End ('入れていない：待つ間に替えない六つの指紋が変わった（' + $mr + '）。何も変えていない' + $waitTxt) 1 }
  }
  $bkIe = Join-Path $Ie ($(if ($Modosu) { 'backup-w1993-modosu-' } else { 'backup-w1993-' }) + $stamp)
  $maeDir = Join-Path $work 'mae'
  foreach ($d in @($bkIe, $maeDir)) {
    [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'hooks-w1166'))
    $mk = @()
    foreach ($n in ($Names + @('settings.json'))) {
      $f = Join-Path $Ie $n
      if (Test-Path -LiteralPath $f -PathType Leaf) { Copy-Item -LiteralPath $f -Destination (Join-Path $d $n) -Force }
      $mk += ($n + "`t" + $script:shaMae[$n])
    }
    [IO.File]::WriteAllText((Join-Path $d 'shimon.tsv'), (($mk -join "`n") + "`n"), $U8)
    foreach ($n in ($Names + @('settings.json'))) { if ($script:shaMae[$n] -ne $NAI -and (Get-Sha (Join-Path $d $n)) -ne $script:shaMae[$n]) { Write-End ('入れていない：写しの字が今の家と違う（' + $n + '）。何も変えていない' + $waitTxt) 1 } }
  }

  # ---- 5 新しい settings.json の字を作り、置き替える（引かれる物が先・settings.json が最後）----
  $newSet = Join-Path $work 'settings.new.json'
  $wantSet = $script:shaMae['settings.json']
  $doSet = $(if ($Modosu) { $plan['settings.json'] -eq 'nuku' } else { (Get-SetKatachi (Join-Path $maeDir 'settings.json')) -eq 'mae' })
  if ($doSet) {
    $r = Invoke-Node @((Join-Path $script:moto $TASU), $(if ($Modosu) { 'nuku' } else { 'tasu' }), (Join-Path $maeDir 'settings.json'), $STOP_MAE, $GateArg, $newSet) '' $null
    if ($r.code -ne 0 -or $r.out -notmatch '^ok [0-9a-f]{64}$') { Write-End ('入れていない：新しい settings.json の字を作れなかった（' + $r.out + '）。何も変えていない' + $waitTxt) 1 }
    $wantSet = $r.out.Substring(3)
  }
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
    if ($doSet) { if (-not (Put-One $newSet $SetF $wantSet)) { throw 'settings.json を置き替えられなかった' }; $oita += 'settings.json' }
  } catch { $okiErr = $_.Exception.Message }
  if ($Otosu -eq 'ato') { [IO.File]::AppendAllText((Join-Path $Ie 'nidaime-shigoto.ps1'), '#otosu', $U8) }   # 試しだけ：置いた後に崩す

  # ---- 6 字と構文と settings.json の形を見て、駄目なら写しから全部戻す ----
  $ng = @()
  if (-not $okiErr) {
    $ima = Get-Ima
    $jsF = @()
    foreach ($n in $Names) {
      $w = $(if ($Modosu) { $(if ($plan[$n] -eq 'nokosu') { $ATO[$n] } else { (Get-Sha (Join-Path $bkMoto $n)) }) } else { $ATO[$n] })
      if ($ima[$n] -ne $w) { $ng += ($n + ' 字 ' + (Short $ima[$n])) }
      elseif ($n -like '*.ps1' -and -not (Test-Parse (Join-Path $Ie $n))) { $ng += ($n + ' 構文') }
      elseif ($n -like '*.js' -and $w -ne $NAI) { $jsF += (Join-Path $Ie $n) }
    }
    if ($ima['settings.json'] -ne $wantSet) { $ng += ('settings.json 字 ' + (Short $ima['settings.json'])) }
    $sk = Get-SetKatachi $SetF
    if ($sk -ne $(if ($Modosu) { 'mae' } else { 'ato' })) { $ng += ('settings.json 形 ' + $sk) }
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
    if ($Modosu) { Write-End ('戻した（' + @($oita | Where-Object { $_ -ne 'settings.json' }).Count + ' のファイルを入れる前の字に戻した・settings.json は sumi-gate の一組だけ抜いた・前に無かった物は消さずに残した・写し ' + $bkIe + '）' + $waitTxt) 0 }
    Write-End ('入れた（十九とも後の字・settings.json の hooks.Stop の後ろに一組・ps1 と js の構文の誤り 0・置いた ' + $oita.Count + '・写し ' + $bkIe + '）' + $waitTxt) 0
  }
  $why = $(if ($okiErr) { '置く途中で落ちた：' + $okiErr } else { '置いた後の字が違う：' + ($ng -join '・') })
  # 前に在った物だけ字ごと戻す（前に無かった物は残す＝戻った形は引かない）
  $back = @(($Names + @('settings.json')) | Where-Object { $script:shaMae[$_] -ne $NAI })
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
  if ($modoshi) { Write-End ($head + $why + '。前から在った物を始める前の字に戻した（前に無かった物は消さずに残した・戻った形は読まない）' + $waitTxt) 1 }
  Write-End ('置いた後に落ち、戻しも 30 秒で済まなかった（' + $why + '・' + $err + '）。写し：' + $bkIe) 1
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
