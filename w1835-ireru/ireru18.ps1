# 紙 1835：ireru18.ps1 ＝ ireru17.ps1 の行を一つも消さず、見張り三つ（案 #154・#172・#235）と止めの記録を足した物。ireru17 をまだ貼っていない今の本物から、一回で最後の形まで行く。
#   入れ方：ireru17 の 1〜8（六つの入れ替え・hooks-w1811 の 13 個・確かめ）を今まで通り通し、確かめが全部通った所で 9 に進む：
#     9a 新しく置く 11 個（moto/w1835/：hooks-w1166 に butsukari.js・kan-no-shiri.js・tome-kiroku.js・ireru18-settings.js、
#        hooks-w1811 に tome-issho.js・issho-w1811.js・mada/ の 5 個）。無いか、入れた後の字の時だけ（違う字が在れば何も変えずに終わる）
#     9b hooks-w1811/issho.js を w1829 の写し（9e50bba2…）に替える（紙 1811 の字は issho-w1811.js に同じ字で残す）
#     9c node --check（新しい js 9 個と issho.js）
#     9d settings.json を ireru17 の後の形から ireru18-settings.js make18 の形（3b2596a8…）に替え、check18 で替わったのが決めた所だけかを見る
#        （PreToolUse に一つ（#154 と #235 をまとめた形・紙 1835 の 5）・PostToolUse に一つを一番後ろに足す／Stop の issho の一つの最後の args を tome-issho.js に。Stop の行は増やさない）
#     9e 足した四つを settings.json の字のとおりに走らせる（止めない命令で番号 0・止める命令で番号 2 と止めの記録に一行・Stop は 15 秒の内に番号 0）。
#        記録・札の置き場は work の中へ向ける（本物の止めの記録に試しの行を書かない）
#   9 のどこで落ちても、六つとも控えから戻す（settings が ireru17 の前の字に戻るので、置いた物は呼ばれない。ファイルは消さない）。
#   止めの記録：~/.claude/mihari-tome/tome.log に <刻>\t<見張りの名>\t<止めた訳の種類>（命令の字・返しの字・会話の番号は書かない）。
#   取り外し（三つだけ）：node "$env:USERPROFILE\.claude\hooks-w1166\ireru18-settings.js" nuku（README.md）。
#   結果は -Commit の時だけ kekka/w1835-ireru18.md へ上げる。
# 紙 1824：ireru17.ps1 ＝ ireru16.ps1 の中身を一字も減らさず、枠 1226（koushu-state 枝 nidaime の w1226-jou/・5749edcd7）の直しを足した物。
#   nidaime-shigoto.ps1 の後の形は w1824-ireru/moto/nidaime-shigoto.ps1（w1814 の形＋w1226 の四か所：説明の行・Invoke-Claim の
#     toru-na <枠> --kami <名>・kamiSunda で断る所・Close-Waku の sumi / kaesu <枠> --kami <名>＋Get-NoToru を kakari.js w1226 の
#     toru-na の決めに字のとおり合わせた nt17）。作り方：ireru16 の道で w1814 の形（dd267316…）まで確かめ、それを w1824 の形に置き替える。
#   入れる物に kakari.js（w1226-jou の形・26c21e73…）を足した（六つ目。前は本物の今の字 27245133…の時だけ）。控え・入れ替え・
#     入れた後の SHA256・node --check・戻しは五つと同じ道を通る（戻す時は六つとも控えから戻す）。
#   jou.js・block-wait.js・push-mine.ps1 は w1226-jou からは入れない（jou.js は本物と同じ字・block-wait.js と push-mine.ps1 は
#     ireru16 が入れる形の方が後の直し（紙 1797・1801・1804）で、w1226-jou の形＝本物の今の字の中身を全部持っている）。
#   結果は <Home>/ireru15.log のほかに、-Commit で走った時だけ koushu-state 枝 nidaime の kekka/w1824-ireru17.md へ自分で上げる
#     （gh api・鍵は出さない・家の道は ~ に替える・60 秒で切る・上げられなくても入れた物は戻さない）。-NoKekka で上げない。
# 紙 1814：ireru16.ps1 ＝ ireru15.ps1 の中身を一字も減らさず、nidaime-shigoto.ps1 の後の形だけを w1814-ireru/moto/nidaime-shigoto.ps1（紙 1814 の直し入り：
#   取れない紙を待ちに数えない・none で回りを止めない・上限 8・次を出す線は今の空き 1500＋1000MB・直前の一人から 60 秒）に替えた物。
#   作り方：紙 1803 の B の二か所を今まで通り当てて ireru15 の後の形（1c33046b…）になるのを確かめ、それを w1814 の形に置き替える。
#   w1814 の形は moto（-Moto の時はその中の nidaime-shigoto.ps1・-Commit の時は w1814-ireru/moto/ から取る）の SHA256 を比べてから使う。
# 紙 1811（紙 1808 の ireru14.ps1 の置き替え）：二代目に入れる物を一度に入れる台本。本人が青い PowerShell の窓に一行を一回貼って走らせる。
#   入れる物：
#     1 見張り：moto/block-wait.js（w1801-mihari の新しい写し＋#153 の「同じ所で 3 回」の包み）・moto/grep-gate.js → <Home>/hooks-w1166/
#     2 見張りの囲い：<Home>/settings.json の PreToolUse の二つの args を moto/kakoi.json の形に
#     3 押し直し：moto/push-mine.ps1（枝 nidaime の w1797-oshi/push-mine.ps1 と同じ字）→ <Home>/push-mine.ps1
#     4 決めの読み込み：<Home>/nidaime-shigoto.ps1 に紙 1803 の B の二か所（--add-dir $HandanDir と env の一行）
#     5 #150・#151：moto/hooks-w1811/ の 13 個 → <Home>/hooks-w1811/（新しく置く）。settings.json の Stop の終わりに issho.js を呼ぶ物を一つだけ足す
#       （moto/kakoi-stop.json・上限 15 秒・落ちた時と時間切れは通す・今ある Stop の物は消さず順も変えない）
#   確かめ（一つでも違えば何も変えずに終わるか、入れた後なら五つとも控えから戻す）：
#     役が second／元の 19 個の SHA256／押し（錠 Local\ClaudeGitPushGate）も紙の走り（lock）も動いていない（10 秒おき・20 分まで）／
#     今の本物の五つの SHA256（紙 1805 の値）と hooks-w1811 の 13 個（無いか、入れた後の値）／入れた後の SHA256／
#     settings.json が JSON として読め、変わったのが args の二つと Stop の一つだけ（moto/ireru15-settings.js check）／
#     node --check（見張り二つと hooks-w1811 の js 六つ）／python の構文（hooks-w1811 の py 五つ・python が在る時）／PowerShell の構文（push-mine.ps1・nidaime-shigoto.ps1）／
#     入れた Stop の物を settings.json の字のとおりに一回走らせ、15 秒の内に番号 0 で止めずに終わる（中身の無い Stop の入力で）。
#   戻す時：五つ（settings.json・見張り二つ・push-mine.ps1・nidaime-shigoto.ps1）を控えから戻す。hooks-w1811 は消さない（settings から呼ばれないので働かない）。
#   画面には終わりに一行だけ（待つ間は 1 分に一行）。<Home>/ireru15.log に同じ字と前と後の SHA256。kekka へは上げない。
#   取り外し（足した Stop だけを外す）は README.md の一行。
#   引数：-Commit <7〜40 字>（moto を GitHub のその commit から取る）／-Moto <道>（試し：手元の moto を使う）／-Ie <道>（試し：写しの家・既定は ~/.claude）／
#         -LockName・-WaitStepSec・-WaitMaxMin（試しで短くする）。許しの項目・Defender・予定の仕事は触らない。ファイルは消さない。
param(
  [switch]$NoKekka,   # 紙 1824：kekka/ へ上げない（試し）
  [string]$Otosu = '',   # 紙 1835：試しだけ（9a・9b・9c・9d・9e のその段でわざと落とす）。貼る一行では使わない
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
$logF = Join-Path $Ie 'ireru15.log'

$MOTO_SHA = [ordered]@{
  'block-wait.js'                             = '215c4ea5e5e992476b9d288dc28ad2d8b68b737e0245fd7128e0edcdfa3d1386'
  'grep-gate.js'                              = '2283f179ba9a9879ce5a615f6e4de022b46419b4adeb8814530f2cad682cbced'
  'kakoi.json'                                = '10cc39ceca18b67419e37f18c155e44612b9f25e59f3dd606d3c0e5592a4ef53'
  'kakoi-stop.json'                           = '7578c0b3bc0f18dfe7c2916cba11bc21f5b8cadbe38bb803681f967620283408'
  'push-mine.ps1'                             = 'c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a'
  'ireru15-settings.js'                       = '1a549481eb31955067ae478d45ca175462c61ff716d888d5f4fd8a91fbcfb5a7'
  'hooks-w1811/issho.js'                      = '030bc7ebcedb154e8986784a44dc94335cee1ea8324c8b9acd9b2b7c0127ed8d'
  'hooks-w1811/LICENSE-horkos'                = '3e08e00c1ac6dcc218128f43555e55cf364dd0770a24ef7ddfc35370fca829aa'
  'hooks-w1811/kai/hooks/stop.js'             = '898b822c1f00558e26bff50680ce94a711baab7b8fcddd41413c665348346f46'
  'hooks-w1811/kai/lib/claims-ja.js'          = '3722afed560c36cf8683859e50f5295c8952e6aa23419acff17af5d38dae722e'
  'hooks-w1811/kai/lib/kaisuu.js'             = '05003d8cf6d68861abbc4bbc833558ab3b33fb9cd4c5dc10b95c31b613b2992e'
  'hooks-w1811/kai/lib/kiroku.js'             = '0b44439ca678d5bddc43ed5abfd04f39aad3b815282707482d2fb542760c94d1'
  'hooks-w1811/kai/lib/shouko.js'             = '97c9f7144a0083b9f2a26cb2d8b2c7de0d82ea81ea641e82e0828516f19e827c'
  'hooks-w1811/151/LICENSE'                   = 'd591d73b7ed0093bf8ece0157afaf4847422946ffd5104696e1b05c3b8febc60'
  'hooks-w1811/151/completion-hook.py'        = '46d8579ee0e62e5a3a9037bfd8ce2d4f982f54bb51abb59b81579f6a9b980697'
  'hooks-w1811/151/hook_utils.py'             = '26cf41119206b1434e78b4c0d65dce14df2f0a21eca9bb28f78d79737464f2fb'
  'hooks-w1811/151/kaisuu.py'                 = 'd04aa5bec812fc4b3331ac793df1970b5ff274c094d91eac4483561b68b68e97'
  'hooks-w1811/151/project_classifier.py'     = '21b5bb1e60a93169a6d0d0c8eb2c3790ef9bbc3835fd906fd64b6d7b3fb7ffac'
  'hooks-w1811/151/test-delegation-detector.py' = '2b3a60025bda8b288f11f2f22bd507773d0d7770463865dce7eef9c90c84c91f'
}
# 本物の五つ：道（Home から）・前の SHA256（紙 1805 の返り）・後の SHA256
$Five = @(
  @{ k = 'settings.json';       p = 'settings.json';             mae = 'a699a683522ed935dd8d47e736773b0ff0fd76f1f1d9c5f479d0f0b786ac10e0'; ato = '2a5ee609fbb722084773f1a8730b88d647457c971746249045d59e33101b6c5a' },
  @{ k = 'block-wait.js';       p = 'hooks-w1166\block-wait.js'; mae = '6d68c1fa7398107e000ca7cd70d6c0872c20560ca22f6d16689c3b9d9a0327d3'; ato = '215c4ea5e5e992476b9d288dc28ad2d8b68b737e0245fd7128e0edcdfa3d1386' },
  @{ k = 'grep-gate.js';        p = 'hooks-w1166\grep-gate.js';  mae = 'a97bb32de8613f3728904518adf1e6972c38c01a66a2d7e0b13187238edfd850'; ato = '2283f179ba9a9879ce5a615f6e4de022b46419b4adeb8814530f2cad682cbced' },
  @{ k = 'push-mine.ps1';       p = 'push-mine.ps1';             mae = 'a13476f8aeedc29757ba5854992a8d1a50645d5954906fec8a7d196164d0226a'; ato = 'c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a' },
  @{ k = 'nidaime-shigoto.ps1'; p = 'nidaime-shigoto.ps1';       mae = 'd03b0518f4db58623b407f4db538b1f947179f961bf0f2da474494eb521ac8cb'; ato = 'dd26731673f15645b225aa3a3bdd9b4e4d691a3e98624ba7c5f988e5d781125c' }
)
# 紙 1814：ireru15 の後の形（紙 1803 の B の二か所を当てた所）と、置き替える w1814 の形
$ATO15_SHIGOTO = '1c33046bb935dcb05b8ff3dcba1bfbb922b9b1d09f30c7a01cfbb2c57487ede5'
$MOTO16_SHIGOTO = 'dd26731673f15645b225aa3a3bdd9b4e4d691a3e98624ba7c5f988e5d781125c'
# 紙 1824：w1824 の形（nidaime-shigoto.ps1）と w1226-jou の kakari.js。kakari.js を六つ目に足し、nidaime-shigoto.ps1 の後を w1824 の形にする
$MOTO17_SHIGOTO = 'ef206a0f3070083ad626e3f9570ccc13cfde220742570b95022681d3c114da63'
$MOTO17_KAKARI = '26c21e738a8ba1097c98cb9becc36abcaec29efc03da88116c7476c4565d98f1'
$Five += @{ k = 'kakari.js'; p = 'kakari.js'; mae = '2724513397395019a713b750fece6afcb231c60dbd3779f79b5a507d5bf6edef'; ato = $MOTO17_KAKARI }
$Five[4].ato = $MOTO17_SHIGOTO
foreach ($t in $Five) { $t.full = Join-Path $Ie $t.p }
# 新しく置く hooks-w1811 の 13 個（前は「無い」か、入れた後の値）
$Shin = @()
foreach ($n in $MOTO_SHA.Keys) { if ($n -like 'hooks-w1811/*') { $Shin += @{ k = $n; full = (Join-Path $Ie ($n -replace '/', '\')); ato = $MOTO_SHA[$n] } } }
# 紙 1835：moto/w1835/ の 13 個（GitHub では w1835-ireru/moto/）。d＝置く先（Home から・無ければ置かずに使うだけ）
$MOTO18 = [ordered]@{
  'butsukari.js'          = @{ sha = '2d04e8482efd7e9fa475297808bc5cad53a21928bbd1c469737382020c678f74'; d = 'hooks-w1166\butsukari.js' }
  'kan-no-shiri.js'       = @{ sha = '8e9932c637430928aaa6f12153341bb36e91b292f1f8447a0bbf3c3e0e79a644'; d = 'hooks-w1166\kan-no-shiri.js' }
  'tome-kiroku.js'        = @{ sha = '6b275d9b6d2f1d5a54aad7dd40e0165b43b879aa6a3dbce2646f191a58a16086'; d = 'hooks-w1166\tome-kiroku.js' }
  'ireru18-settings.js'   = @{ sha = '5f240570dded4955b7196b9aa45a8b2069b895193cd31772577f4f75bc620776'; d = 'hooks-w1166\ireru18-settings.js' }
  'tome-issho.js'         = @{ sha = '75fec3942c1dd106eaccce733d461b44bf325134772886393b650cb3b22b5810'; d = 'hooks-w1811\tome-issho.js' }
  'issho-w1811.js'        = @{ sha = '030bc7ebcedb154e8986784a44dc94335cee1ea8324c8b9acd9b2b7c0127ed8d'; d = 'hooks-w1811\issho-w1811.js' }
  'mada/stop-mada.js'     = @{ sha = '80a303c39e14da16d83a70f7b9e3d55e188be8bf1dc26e55b65ba6af561551f4'; d = 'hooks-w1811\mada\stop-mada.js' }
  'mada/lib/ban.js'       = @{ sha = 'be41bf302a23749f79f6779c28c14b6a89b32204e829ca033d014d9ddbf37e08'; d = 'hooks-w1811\mada\lib\ban.js' }
  'mada/lib/iikata.js'    = @{ sha = '672bff8794725d33fd6e5aac8f73ee8590fbc0ea84effe736101dd3c031a70dd'; d = 'hooks-w1811\mada\lib\iikata.js' }
  'mada/lib/shouko.js'    = @{ sha = '66fb05dc933544b523752270a14c27777c619f5c988cd132decc50b220f78d3a'; d = 'hooks-w1811\mada\lib\shouko.js' }
  'mada/LICENSE-still-true' = @{ sha = '98eb79c04053e70b3f2d9d91e50040d1bb24c490bc665ce8d73959a7ec83d031'; d = 'hooks-w1811\mada\LICENSE-still-true' }
  'issho.js'              = @{ sha = '9e50bba299992329b86e88680472febe1f388a2b8ed31f13be9f177690c8f7aa'; d = '' }
}
$ATO18_SETTINGS = '3b2596a8ee91ea0afeff1da9bf53b4ebb2a90ba8a6700bc0f3f788e169207fa0'   # 紙 1835：settings.json の最後の形
$ISSHO18 = $MOTO18['issho.js'].sha
$Shin18 = @()
foreach ($n in $MOTO18.Keys) { if ($MOTO18[$n].d) { $Shin18 += @{ k = 'w1835/' + $n; src = $n; full = (Join-Path $Ie $MOTO18[$n].d); ato = $MOTO18[$n].sha } } }
$KekkaMei = 'w1835-ireru18.md'
# node・python を走らせて終わりの番号だけ返す（PowerShell 5.1 は Stop のままだと stderr の字で止まるので、ここだけ Continue）
function Invoke-Node {
  $ErrorActionPreference = 'Continue'
  & $script:node @args 2>$null | Out-Null
  return $LASTEXITCODE
}
function Invoke-Py {
  $ErrorActionPreference = 'Continue'
  & $script:py @args 2>$null | Out-Null
  return $LASTEXITCODE
}

function Get-Sha([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return '(無い)' }
  return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
}
$script:shaMae = @{}; $script:shaAto = @{}
# 紙 1824：結果を koushu-state 枝 nidaime の kekka/w1824-ireru17.md へ上げる（gh api contents PUT・前の物が在ればその sha で上書き）。
#   家の道は ~ に替える。gh の字は出さない（鍵も出ない）。一つの gh は 60 秒で切る。返すのは画面の一行の後ろに付ける短い字だけ。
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
function Put-Kekka17([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru18.ps1 -Commit ' + $Commit + ' / machine: second' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru18-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  foreach ($t in $Five + $Shin + $Shin18) { $script:shaAto[$t.k] = Get-Sha $t.full }
  $rows = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $line)
  foreach ($t in $Five + $Shin + $Shin18) { $rows += ('  ' + $t.k + '  前 ' + $script:shaMae[$t.k] + '  後 ' + $script:shaAto[$t.k]) }
  try { [IO.File]::AppendAllText($logF, (($rows -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru15.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka17 $rows) }   # 紙 1824：kekka/w1824-ireru17.md へ上げる（-Commit の時だけ）
  if ($script:gate -and $script:got) { try { $script:gate.ReleaseMutex() } catch { } }
  Write-Host $line
  exit $code
}
foreach ($t in $Five + $Shin + $Shin18) { $script:shaMae[$t.k] = Get-Sha $t.full }
$script:gate = $null; $script:got = $false

try {
  # ---- 1 役 ----
  $roleF = Join-Path $Ie 'machine-role.txt'
  $role = ''; if (Test-Path -LiteralPath $roleF) { $role = ([IO.File]::ReadAllText($roleF)).Trim() }
  if ($role -ne 'second') { Write-End ('入れていない：役が second ではない（' + $role + '）') 1 }

  # ---- 2 元の 19 個（moto）----
  $work = Join-Path $env:TEMP ('ireru15-' + $stamp)
  [void](New-Item -ItemType Directory -Force -Path $work)
  if (-not $Moto) {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '入れていない：-Commit（7〜40 字）も -Moto も無い' 1 }
    $Moto = Join-Path $work 'moto'; [void](New-Item -ItemType Directory -Force -Path $Moto)
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
    foreach ($n in $MOTO_SHA.Keys) {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1811-ireru/moto/' + $n
      $dst = Join-Path $Moto ($n -replace '/', '\')
      [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst))
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $dst } catch { Write-End ('入れていない：元が取れない（' + $n + '）') 1 }
    }
    # 紙 1814：w1814 の形の nidaime-shigoto.ps1
    $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1814-ireru/moto/nidaime-shigoto.ps1'
    try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $Moto 'nidaime-shigoto.ps1') } catch { Write-End '入れていない：元が取れない（w1814-ireru/moto/nidaime-shigoto.ps1）' 1 }
    # 紙 1824：w1824 の形の nidaime-shigoto.ps1（moto の中では nidaime-shigoto17.ps1）と kakari.js
    $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1824-ireru/moto/nidaime-shigoto.ps1'
    try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $Moto 'nidaime-shigoto17.ps1') } catch { Write-End '入れていない：元が取れない（w1824-ireru/moto/nidaime-shigoto.ps1）' 1 }
    $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1824-ireru/moto/kakari.js'
    try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile (Join-Path $Moto 'kakari.js') } catch { Write-End '入れていない：元が取れない（w1824-ireru/moto/kakari.js）' 1 }
    # 紙 1835：w1835-ireru/moto/ の 12 個（moto の中では w1835\）
    foreach ($n in $MOTO18.Keys) {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/w1835-ireru/moto/' + $n
      $dst = Join-Path $Moto ('w1835\' + ($n -replace '/', '\'))
      [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst))
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $dst } catch { Write-End ('入れていない：元が取れない（w1835-ireru/moto/' + $n + '）') 1 }
    }
  }
  if ((Get-Sha (Join-Path $Moto 'nidaime-shigoto.ps1')) -ne $MOTO16_SHIGOTO) { Write-End '入れていない：元の SHA256 が違う（w1814 の nidaime-shigoto.ps1）' 1 }   # 紙 1814
  if ((Get-Sha (Join-Path $Moto 'nidaime-shigoto17.ps1')) -ne $MOTO17_SHIGOTO) { Write-End '入れていない：元の SHA256 が違う（w1824 の nidaime-shigoto.ps1）' 1 }   # 紙 1824
  if ((Get-Sha (Join-Path $Moto 'kakari.js')) -ne $MOTO17_KAKARI) { Write-End '入れていない：元の SHA256 が違う（w1824 の kakari.js）' 1 }   # 紙 1824
  foreach ($n in $MOTO_SHA.Keys) {
    $h = Get-Sha (Join-Path $Moto ($n -replace '/', '\'))
    if ($h -ne $MOTO_SHA[$n]) { Write-End ('入れていない：元の SHA256 が違う（' + $n + '）') 1 }
  }
  foreach ($n in $MOTO18.Keys) {   # 紙 1835
    $h = Get-Sha (Join-Path $Moto ('w1835\' + ($n -replace '/', '\')))
    if ($h -ne $MOTO18[$n].sha) { Write-End ('入れていない：元の SHA256 が違う（w1835/' + $n + '）') 1 }
  }
  $node = (Get-Command node -ErrorAction SilentlyContinue)
  if (-not $node) { Write-End '入れていない：node が見つからない' 1 }
  $script:node = $node.Source
  $py = (Get-Command python -ErrorAction SilentlyContinue)
  $script:py = ''; if ($py) { $script:py = $py.Source }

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

  # ---- 4 今の本物（五つと hooks-w1811 の 13 個）----
  foreach ($t in $Five + $Shin + $Shin18) { $script:shaMae[$t.k] = Get-Sha $t.full }
  # 紙 1835：もう最後の形まで入っているか（settings は ireru18 の形・hooks-w1811/issho.js は w1829 の写し・足した 11 個も入れた後の字）
  $all18 = ($script:shaMae['settings.json'] -eq $ATO18_SETTINGS)
  foreach ($t in $Five) { if ($t.k -ne 'settings.json' -and $script:shaMae[$t.k] -ne $t.ato) { $all18 = $false } }
  foreach ($t in $Shin) { $w = $t.ato; if ($t.k -eq 'hooks-w1811/issho.js') { $w = $ISSHO18 }; if ($script:shaMae[$t.k] -ne $w) { $all18 = $false } }
  foreach ($t in $Shin18) { if ($script:shaMae[$t.k] -ne $t.ato) { $all18 = $false } }
  if ($all18) { Write-End '入れていない：もう入っている（六つ・hooks-w1811 の 13 個・紙 1835 の 11 個とも最後の形の SHA256）' 0 }
  $allAto = $true; foreach ($t in $Five + $Shin) { if ($script:shaMae[$t.k] -ne $t.ato) { $allAto = $false } }
  if ($allAto) { Write-End '入れていない：ireru17 の形がもう入っている（ireru18 は ireru17 を貼る前の本物からだけ入れる）。何も変えていない' 1 }   # 紙 1835
  if ($allAto) { Write-End '入れていない：もう入っている（五つと hooks-w1811 の 13 個とも入れた後の SHA256）' 0 }
  foreach ($t in $Five) {
    if ($script:shaMae[$t.k] -ne $t.mae) { Write-End ('入れていない：今の本物の SHA256 が紙 1805 の時と違う（' + $t.k + '）') 1 }
  }
  foreach ($t in $Shin) {
    if ($script:shaMae[$t.k] -ne '(無い)' -and $script:shaMae[$t.k] -ne $t.ato -and -not ($t.k -eq 'hooks-w1811/issho.js' -and $script:shaMae[$t.k] -eq $ISSHO18)) { Write-End ('入れていない：hooks-w1811 に違う字のファイルがもう在る（' + $t.k + '）') 1 }   # 紙 1835：w1829 の issho.js（前に 9 まで来て戻した跡）は在ってよい
  }
  foreach ($t in $Shin18) {   # 紙 1835
    if ($script:shaMae[$t.k] -ne '(無い)' -and $script:shaMae[$t.k] -ne $t.ato) { Write-End ('入れていない：違う字のファイルがもう在る（' + $MOTO18[$t.src].d + '）') 1 }
  }

  # ---- 5 別名で作る（work の中）----
  $new = @{}
  foreach ($n in 'block-wait.js', 'grep-gate.js', 'push-mine.ps1') { $new[$n] = Join-Path $work ($n + '.new'); Copy-Item -LiteralPath (Join-Path $Moto $n) -Destination $new[$n] }
  $new['settings.json'] = Join-Path $work 'settings.json.new'
  if ((Invoke-Node (Join-Path $Moto 'ireru15-settings.js') make (Join-Path $Ie 'settings.json') (Join-Path $Moto 'kakoi.json') (Join-Path $Moto 'kakoi-stop.json') $new['settings.json']) -ne 0) { Write-End '入れていない：settings.json の新しい形が作れない' 1 }
  $sTxt = $U8.GetString([IO.File]::ReadAllBytes((Join-Path $Ie 'nidaime-shigoto.ps1')))
  $a1 = "`$args0 = @('-p','--permission-mode','auto','--output-format','text')"
  $a2 = "`n    `$p = Start-Process -FilePath `$exe -ArgumentList `$args0 "
  if (([regex]::Matches($sTxt, [regex]::Escape($a1))).Count -ne 1 -or ([regex]::Matches($sTxt, [regex]::Escape($a2))).Count -ne 1) { Write-End '入れていない：nidaime-shigoto.ps1 の直す所がちょうど一つずつではない' 1 }
  $sTxt = $sTxt.Replace($a1, "`$args0 = @('-p','--permission-mode','auto','--output-format','text','--add-dir',`$HandanDir)")
  $sTxt = $sTxt.Replace($a2, "`n    `$env:CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD = '1'" + $a2)
  $new['nidaime-shigoto.ps1'] = Join-Path $work 'nidaime-shigoto.ps1.new'
  [IO.File]::WriteAllBytes($new['nidaime-shigoto.ps1'], $U8.GetBytes($sTxt))
  # 紙 1814：ireru15 の後の形になったのを確かめてから、w1814 の形に置き替える
  if ((Get-Sha $new['nidaime-shigoto.ps1']) -ne $ATO15_SHIGOTO) { Write-End '入れていない：nidaime-shigoto.ps1 に B の二か所を当てた形が ireru15 の後の形と違う' 1 }
  Copy-Item -LiteralPath (Join-Path $Moto 'nidaime-shigoto.ps1') -Destination $new['nidaime-shigoto.ps1'] -Force
  # 紙 1824：w1814 の形まで来たのを確かめてから、w1824 の形に置き替える。kakari.js は w1226-jou の形を別名で
  if ((Get-Sha $new['nidaime-shigoto.ps1']) -ne $MOTO16_SHIGOTO) { Write-End '入れていない：nidaime-shigoto.ps1 が w1814 の形まで来ない' 1 }
  Copy-Item -LiteralPath (Join-Path $Moto 'nidaime-shigoto17.ps1') -Destination $new['nidaime-shigoto.ps1'] -Force
  $new['kakari.js'] = Join-Path $work 'kakari.js.new'
  Copy-Item -LiteralPath (Join-Path $Moto 'kakari.js') -Destination $new['kakari.js']
  foreach ($t in $Five) { if ((Get-Sha $new[$t.k]) -ne $t.ato) { Write-End ('入れていない：作った新しい形の SHA256 が違う（' + $t.k + '）') 1 } }

  # ---- 6 控え（五つとも）----
  $bakSuf = '.bak-20261230-w1811'
  foreach ($t in $Five) { if (Test-Path -LiteralPath ($t.full + $bakSuf)) { $bakSuf = '.bak-20261230-w1811-' + $stamp; break } }
  foreach ($t in $Five) {
    $t.bak = $t.full + $bakSuf
    Copy-Item -LiteralPath $t.full -Destination $t.bak
    if ((Get-Sha $t.bak) -ne $t.mae) { Write-End ('入れていない：控えが元と合わない（' + $t.k + '）') 1 }
  }

  # ---- 7 hooks-w1811 を置く（新しいファイルだけ・settings から呼ばれるまでは働かない）----
  foreach ($t in $Shin) {
    if ($script:shaMae[$t.k] -eq $t.ato) { continue }
    [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $t.full))
    Copy-Item -LiteralPath (Join-Path $Moto ($t.k -replace '/', '\')) -Destination $t.full
    if ((Get-Sha $t.full) -ne $t.ato) { Write-End ('入れていない：hooks-w1811 に置いた字が違う（' + $t.k + '）。settings と五つは変えていない') 1 }
  }
  foreach ($t in $Shin) {
    if ($t.k -like '*.js' -and (Invoke-Node '--check' $t.full) -ne 0) { Write-End ('入れていない：node --check が通らない（' + $t.k + '）。settings と五つは変えていない') 1 }
    if ($t.k -like '*.py' -and $script:py -and (Invoke-Py '-I' '-B' '-c' 'import ast,sys;ast.parse(open(sys.argv[1],encoding=''utf-8'').read())' $t.full) -ne 0) { Write-End ('入れていない：python の構文が通らない（' + $t.k + '）。settings と五つは変えていない') 1 }
  }
} catch {
  Write-End ('入れていない：入れる前に止まった（' + $_.Exception.Message + '）') 1
}

# ---- 8 入れ替え・入れた後の確かめ（違えば五つとも控えから戻す）----
$why = ''
try {
  foreach ($t in $Five) {
    try { [IO.File]::Replace($new[$t.k], $t.full, [NullString]::Value) } catch { $why = '入れ替えに失敗（' + $t.k + '・' + $_.Exception.Message + '）'; break }
  }
  if (-not $why) { foreach ($t in $Five) { if ((Get-Sha $t.full) -ne $t.ato) { $why = '入れた後の SHA256 が違う（' + $t.k + '）'; break } } }
  if (-not $why) {
    if ((Invoke-Node (Join-Path $Moto 'ireru15-settings.js') check ($Five[0].bak) ($Five[0].full) (Join-Path $Moto 'kakoi.json') (Join-Path $Moto 'kakoi-stop.json')) -ne 0) { $why = 'settings.json が JSON として読めないか、args の二つと Stop の一つのほかも変わった' }
  }
  if (-not $why) {
    foreach ($t in $Five[1], $Five[2]) { if ((Invoke-Node '--check' $t.full) -ne 0) { $why = 'node --check が通らない（' + $t.k + '）'; break } }
  }
  if (-not $why) {
    # 紙 1824：六つ目の kakari.js
    if ((Invoke-Node '--check' $Five[5].full) -ne 0) { $why = 'node --check が通らない（kakari.js）' }
  }
  if (-not $why) {
    foreach ($t in $Five[3], $Five[4]) {
      $tok = $null; $err = $null
      [void][System.Management.Automation.Language.Parser]::ParseFile($t.full, [ref]$tok, [ref]$err)
      if ($err -and $err.Count -gt 0) { $why = 'PowerShell の構文が通らない（' + $t.k + '）'; break }
    }
  }
  if (-not $why) {
    # 入れた Stop の物を settings.json の字のとおりに一回走らせる（道は Home の hooks-w1811 に替えて：試しの写しの家でも同じ形で走る）
    $sj = $U8.GetString([IO.File]::ReadAllBytes($Five[0].full)) | ConvertFrom-Json
    $h = @($sj.hooks.Stop)[-1].hooks[0]
    $hargs = @($h.args)
    $hargs[$hargs.Count - 1] = (Join-Path $Ie 'hooks-w1811\issho.js') -replace '\\', '/'
    $inF = Join-Path $work 'stop-kakunin.json'
    [IO.File]::WriteAllText($inF, '{"session_id":"ireru15-kakunin","transcript_path":"' + ((Join-Path $work 'nai.jsonl') -replace '\\', '/') + '","stop_hook_active":false,"hook_event_name":"Stop"}', $U8)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $script:node
    $psi.Arguments = (@($hargs | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' ')
    $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $pr = [Diagnostics.Process]::Start($psi)
    $pr.StandardInput.Write([IO.File]::ReadAllText($inF)); $pr.StandardInput.Close()
    $so = $pr.StandardOutput.ReadToEndAsync()
    if (-not $pr.WaitForExit([int]($h.timeout * 1000))) { try { $pr.Kill() } catch { }; $why = '入れた Stop の物が ' + $h.timeout + ' 秒で終わらない' }
    elseif ($pr.ExitCode -ne 0 -or $so.Result.Trim()) { $why = '入れた Stop の物が番号 0 で止めずに終わらない（番号 ' + $pr.ExitCode + '）' }
    $script:stopSec = [math]::Round($sw.Elapsed.TotalSeconds, 2)
  }
} catch { $why = '確かめの途中で止まった（' + $_.Exception.Message + '）' }

# ---- 9 紙 1835：見張り三つ（#154・#172・#235）と止めの記録（どこで落ちても下の「戻す」で六つとも控えから戻す）----
# settings.json の hook の物を字のとおりに一回走らせる（道は Home に替える）。返すのは番号・stdout・秒
function Invoke-Hook18($h, [string]$inJson) {
  $hm = 'C:/Users/kokoa/.claude'; $ie2 = ($Ie -replace '\\', '/')
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $script:node
  $psi.Arguments = (@(@($h.args) | ForEach-Object { '"' + (([string]$_).Replace($hm, $ie2) -replace '"', '\"') + '"' }) -join ' ')
  $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = $U8; $psi.StandardErrorEncoding = $U8
  foreach ($kv in @{ TOME_LOG = (Join-Path $work 'tome.log'); BUTSUKARI_DIR = (Join-Path $work 'butsukari'); KNS_LOG = (Join-Path $work 'kan-no-shiri.log'); W1829_KIROKU_DIR = (Join-Path $work 'w1829') }.GetEnumerator()) { $psi.EnvironmentVariables[$kv.Key] = $kv.Value }
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $pr = [Diagnostics.Process]::Start($psi)
  $bytes = $U8.GetBytes($inJson); $pr.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length); $pr.StandardInput.Close()
  $so = $pr.StandardOutput.ReadToEndAsync(); $se = $pr.StandardError.ReadToEndAsync()
  if (-not $pr.WaitForExit([int]($h.timeout * 1000))) { try { $pr.Kill() } catch { }; return @{ code = -1; out = ''; sec = $h.timeout } }
  return @{ code = $pr.ExitCode; out = $so.Result.Trim(); sec = [math]::Round($sw.Elapsed.TotalSeconds, 2) }
}
$script:sec18 = ''
if (-not $why) {
  try {
    $m18 = Join-Path $Moto 'w1835'
    # 9a 新しく置く 11 個（無い物だけ。在る物は 4 で入れた後の字と確かめてある）
    if ($Otosu -eq '9a') { throw '試しで 9a を落とした' }
    foreach ($t in $Shin18) {
      if ((Get-Sha $t.full) -eq $t.ato) { continue }
      [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $t.full))
      Copy-Item -LiteralPath (Join-Path $m18 ($t.src -replace '/', '\')) -Destination $t.full
      if ((Get-Sha $t.full) -ne $t.ato) { $why = '紙 1835 の置いた字が違う（' + $MOTO18[$t.src].d + '）'; break }
    }
    # 9b hooks-w1811/issho.js を w1829 の写しに（紙 1811 の字は issho-w1811.js に同じ字で在る）
    if (-not $why) {
      if ($Otosu -eq '9b') { throw '試しで 9b を落とした' }
      $ish = Join-Path $Ie 'hooks-w1811\issho.js'
      Copy-Item -LiteralPath (Join-Path $m18 'issho.js') -Destination $ish -Force
      if ((Get-Sha $ish) -ne $ISSHO18) { $why = 'hooks-w1811/issho.js が w1829 の字にならない' }
    }
    # 9c node --check
    if (-not $why) {
      if ($Otosu -eq '9c') { throw '試しで 9c を落とした' }
      foreach ($t in $Shin18) { if ($t.full -like '*.js' -and (Invoke-Node '--check' $t.full) -ne 0) { $why = 'node --check が通らない（' + $MOTO18[$t.src].d + '）'; break } }
      if (-not $why -and (Invoke-Node '--check' $ish) -ne 0) { $why = 'node --check が通らない（hooks-w1811/issho.js）' }
    }
    # 9d settings.json：ireru17 の後の形 → ireru18 の形
    if (-not $why) {
      $set18 = Join-Path $Ie 'hooks-w1166\ireru18-settings.js'
      $s17 = Join-Path $work 'settings17.json'
      Copy-Item -LiteralPath $Five[0].full -Destination $s17
      $s18 = Join-Path $work 'settings18.json.new'
      if ((Invoke-Node $set18 make18 $s17 $s18) -ne 0) { $why = 'settings.json の紙 1835 の形が作れない' }
      elseif ((Get-Sha $s18) -ne $ATO18_SETTINGS) { $why = '作った settings.json の SHA256 が紙 1835 の形と違う' }
      else {
        if ($Otosu -eq '9d') { throw '試しで 9d を落とした' }
        [IO.File]::Replace($s18, $Five[0].full, [NullString]::Value)
        if ((Get-Sha $Five[0].full) -ne $ATO18_SETTINGS) { $why = '入れた後の settings.json の SHA256 が紙 1835 の形と違う' }
        elseif ((Invoke-Node $set18 check18 $s17 $Five[0].full) -ne 0) { $why = 'settings.json の、足した三つと Stop の issho の一つのほかにも変わった所がある' }
      }
    }
    # 9e 足した四つを settings.json の字のとおりに走らせる（記録・札は work の中）
    if (-not $why) {
      if ($Otosu -eq '9e') { throw '試しで 9e を落とした' }
      $sj = $U8.GetString([IO.File]::ReadAllBytes($Five[0].full)) | ConvertFrom-Json
      $pre = @($sj.hooks.PreToolUse); $hB = $pre[$pre.Count - 1].hooks[0]; $hK = $hB   # 紙 1835 の 5：#154 と #235 は一つにまとめた形
      $hP = @($sj.hooks.PostToolUse)[-1].hooks[0]; $hS = @($sj.hooks.Stop)[-1].hooks[0]
      $cwd = ($work -replace '\\', '/')
      $ok1 = '{"session_id":"ireru18-kakunin","cwd":"' + $cwd + '","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ireru18"}}'
      $ng1 = '{"session_id":"ireru18-kakunin","cwd":"' + $cwd + '","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"false | tail -1 && git commit -m x"}}'
      $po1 = '{"session_id":"ireru18-kakunin","cwd":"' + $cwd + '","hook_event_name":"PostToolUse","tool_name":"Bash","tool_input":{"command":"echo ireru18"},"tool_response":{}}'
      $st1 = '{"session_id":"ireru18-kakunin","transcript_path":"' + ((Join-Path $work 'nai.jsonl') -replace '\\', '/') + '","stop_hook_active":false,"hook_event_name":"Stop"}'
      $rB = Invoke-Hook18 $hB $ok1; $rK = Invoke-Hook18 $hK $ok1; $rK2 = Invoke-Hook18 $hK $ng1; $rP = Invoke-Hook18 $hP $po1; $rS = Invoke-Hook18 $hS $st1
      $tl = ''; $tf = Join-Path $work 'tome.log'; if (Test-Path -LiteralPath $tf) { $tl = [IO.File]::ReadAllText($tf, $U8) }
      if ($rB.code -ne 0 -or $rB.out) { $why = '足した #154・#235 のまとめが止めない命令で番号 0 で通さない（番号 ' + $rB.code + '）' }
      elseif ($rK.code -ne 0) { $why = '足した #235 が止めない命令で番号 0 で通さない（番号 ' + $rK.code + '）' }
      elseif ($rK2.code -ne 2) { $why = '足した #235 が止める命令で番号 2 にならない（番号 ' + $rK2.code + '）' }
      elseif ($tl -notmatch "`t#235-kan-no-shiri`tand`n") { $why = '止めの記録に #235 の一行が残らない' }
      elseif ($rP.code -ne 0 -or $rP.out) { $why = '足した #154（post）が番号 0 で終わらない（番号 ' + $rP.code + '）' }
      elseif ($rS.code -ne 0 -or $rS.out) { $why = 'Stop の物（tome-issho.js）が ' + $hS.timeout + ' 秒の内に番号 0 で止めずに終わらない（番号 ' + $rS.code + '）' }
      $script:sec18 = '#154・#235 ' + $rB.sec + '／' + $rK2.sec + '・#154 post ' + $rP.sec + '・Stop ' + $rS.sec + ' 秒'
    }
  } catch { $why = '紙 1835 の段の途中で止まった（' + $_.Exception.Message + '）' }
}

if (-not $why) { Write-End ('入った（控えは ' + $bakSuf + '・Stop の一回 ' + $script:stopSec + ' 秒・紙 1835 の三つ：' + $script:sec18 + '）') 0 }   # 紙 1835
if (-not $why) { Write-End ('入った（控えは ' + $bakSuf + '・Stop の一回 ' + $script:stopSec + ' 秒）') 0 }

# 戻す（五つ。hooks-w1811 は消さない）
$bad = @()
foreach ($t in $Five) {
  if ((Get-Sha $t.full) -eq $t.mae) { continue }
  try { [IO.File]::Copy($t.bak, $t.full, $true) } catch { }
  if ((Get-Sha $t.full) -ne $t.mae) { $bad += $t.k }
}
if ($bad.Count -gt 0) { Write-End ('入れていない：' + $why + '。戻しにも失敗：' + ($bad -join '・') + '（控え ' + $bakSuf + ' から手で戻す）') 2 }
Write-End ('入れていない：' + $why + '。五つとも控えから戻した（hooks-w1811 は残したが settings から呼ばれない）') 1
