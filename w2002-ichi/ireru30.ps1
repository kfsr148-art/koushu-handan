# 紙 2003：ireru30.ps1 ＝ 一代目を四人にする物を、本人が一回貼るだけで全部入れる一本（ireru28 → ireru29 → 予定表の順に呼ぶ）。
#   1 -Commit の版から w1988-ichi/ireru28.ps1 と w2002-ichi/ireru29.ps1 を取り、CR を抜いた字の SHA256 を下の決めた字と比べる。違えば何もしない。
#   2 ireru28 を呼ぶ（push-mine・omosa-kazoe・kumo-set・block-wait の四つと人数の hataraki-dai.json）。
#     四つがもう ireru28 の後の字で hataraki-dai.json も在る家では呼ばない（「もう入っている」と数える）。
#     ireru29 の後の json は ireru28 から見ると知らない字なので、二度目に ireru28 を呼ぶと止まる。その json は ireru29 が見る。
#   3 ireru29 を呼ぶ（働き手の台本七つと台の設定 hataraki-dai.json）。
#   4 2 と 3 がどちらも「入れた」か「もう入っている」（終わりの番号 0）の時だけ、予定表に ClaudeIchidaiHataraki を登録する
#     （3 分おき・Interactive・IgnoreNew・1 時間 15 分で切る・w2002-ichi/README.md 5 と同じ形）。もう在れば触らない（状態だけ書く）。
#   どこかで止まれば、そこで終わり、何が入って何が入っていないかを一行で出す（前に入った物は戻さない：ireru28 だけ入った家は今の窓だけで動く）。
#   -Modosu：逆の順。予定表を止める（Disable・消さない）→ ireru29 -Modosu → ireru28 -Modosu。
#     入れた時の写し（backup-w2002-*・backup-w2001-*）が無い方は「入っていない」と数えて飛ばす。予定表が止められなければ何も戻さない。
#   -Ninzuu 1〜4：ireru28 と ireru29 へ渡す。渡さなければ ireru28 は 4、ireru29 は今の json の n のまま。
#   終わりの番号：0 全部入った（戻した）／1 ireru28・ireru29 か前の確かめで止まった／2 二つは入ったが予定表に登録できなかった（戻す時は止められなかった）。
#   結果は <Ie>\ireru30.log と、-Commit の時は koushu-state 枝 nidaime の kekka/w2003-ireru30.md（ireru28・29 もそれぞれ自分の kekka を上げる）。
#   settings.json・.claude.json・kakari.js・許し・Defender は触らない。ファイルは消さない。
#   引数：-Commit <7〜40 字>／-Ninzuu <1〜4>／-Modosu／-ClaudeExe <道>（ireru29 と予定表の行へ渡す）
#     試しだけ：-Src <道>（GitHub の代わりにその所から取る・ireru28・29 にも渡す）／-Ie／-Clone／-NoKekka／-LockName・-WaitStepSec・-WaitMaxMin／
#              -YoteiMane <道>（本物の予定表の代わりにその所へ控えを書く。そこに kotowaru が在れば登録を断る）。
#              -Ie を既定の家から替えた時は -YoteiMane が要る（写しの試しで本物の予定表に登録しない）。
param(
  [string]$Commit = '',
  [string]$Src = '',
  [string]$Ie = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Clone = (Join-Path $env:USERPROFILE 'Desktop\mahjong\koushu-handan'),
  [string]$ClaudeExe = (Join-Path $env:USERPROFILE '.local\bin\claude.exe'),
  [int]$Ninzuu = 0,
  [switch]$Modosu,
  [switch]$NoKekka,
  [string]$LockName = 'Local\ClaudeGitPushGate',
  [double]$WaitStepSec = 10,
  [double]$WaitMaxMin = 60,
  [string]$YoteiMane = '',
  # 紙 2008（枠 1250 足し1）：入れて 30 分目の数え。-NoKazoe（起こさない）／-Kazoe（数えだけを今ここで）／-KazoeMin（既定 30 分・試しでは縮める）／
  #   -FakeOut <所>（kekka を gh で出さずにその所へ書く＝偽の送り手）／-FakeFreeMb（空きメモリの代わり）
  [switch]$NoKazoe,
  [switch]$Kazoe,
  [double]$KazoeMin = 30,
  [string]$FakeOut = '',
  [int]$FakeFreeMb = -1
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$L1 = [Text.Encoding]::GetEncoding(28591)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logF = Join-Path $Ie 'ireru30.log'
$KekkaMei = 'w2003-ireru30.md'
$TaskName = 'ClaudeIchidaiHataraki'
$DAI = [ordered]@{
  'ireru28' = @('w1988-ichi/ireru28.ps1', 'f1bc11fcb13b9598ae2e9d7377aeba06f49e4a848339c7dffb8645948fcbb0ef')
  'ireru29' = @('w2002-ichi/ireru29.ps1', 'dc08a8677c5466fdedc4c04be73d7ede06b95c332d8af7984a1d2afd94e26999')
}
# ireru28 の後の四つ（ireru29 の $MIRU と同じ字）
$ATO28 = [ordered]@{
  'push-mine.ps1'  = '455c31bcf4152014c42483bac939a416d16bc2f9c2254e85d81fa693ad83084c'
  'omosa-kazoe.js' = '97c697d1f06705263ad8d3fa0ad0dc302b51c856c82ffa50846c29e28f8db807'
  'kumo-set.ps1'   = '534e34bc57a8cd86c18173a251b4b63dfb21ebdab04a9c1215a920cc95d634ff'
  'block-wait.js'  = '176d35b95db9baf99cabfa03c2db7da8ad80c27db587e5f98f030a0dec497b89'
}
$script:rows = @()
$script:jou = [ordered]@{ 'ireru28' = '呼んでいない'; 'ireru29' = '呼んでいない'; 'yotei' = '触っていない' }

function Get-ShaF([string]$f) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return '(無い)' }
  $b = $L1.GetBytes($L1.GetString([IO.File]::ReadAllBytes($f)).Replace("`r", ''))
  $s = [Security.Cryptography.SHA256]::Create(); try { return (-join ($s.ComputeHash($b) | ForEach-Object { $_.ToString('x2') })) } finally { $s.Dispose() }
}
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
function Put-Kekka30([string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $KekkaMei + "`n`n" + 'ireru30.ps1 -Commit ' + $Commit + $(if ($Ninzuu -gt 0) { ' -Ninzuu ' + $Ninzuu } else { '' }) + $(if ($Modosu) { ' -Modosu' } else { '' }) + ' / machine: first' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $KekkaMei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $KekkaMei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru30-kekka-' + $stamp + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $KekkaMei + ' に上げた）') }
    return ('（kekka/' + $KekkaMei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $KekkaMei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Write-End([string]$line, [int]$code) {
  $jt = @(); foreach ($k in $script:jou.Keys) { $jt += ($(if ($k -eq 'yotei') { '予定表 ' + $TaskName } else { $k }) + '：' + $script:jou[$k]) }
  $line = $line + '［' + ($jt -join '・') + '］'
  $all = @((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $(if ($Modosu) { '[戻す] ' } else { '[入れる] ' }) + $line) + $script:rows
  try { New-Item -ItemType Directory -Force -Path $Ie | Out-Null; [IO.File]::AppendAllText($logF, (($all -join "`n") + "`n"), $U8) } catch { $line = $line + '（ireru30.log に書けなかった）' }
  if ($Commit -and -not $NoKekka) { $line = $line + (Put-Kekka30 $all) }
  Write-Host ('ireru30: ' + $line)
  exit $code
}
# 子の台本を呼ぶ。出は一行ずつそのまま見せ、終わりの一行（ireru2N: で始まる）と終わりの番号を返す
function Invoke-Ko([string]$name, [string]$f, [string[]]$a) {
  $pse = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $last = ''
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  & $pse -NoProfile -ExecutionPolicy Bypass -File $f @a 2>&1 | ForEach-Object {
    $s = [string]$_
    Write-Host $s
    if ($s -like ($name + ':*')) { $last = $s }
  }
  $code = $LASTEXITCODE
  $ErrorActionPreference = $old
  if (-not $last) { $last = $name + ': （終わりの一行が無い）' }
  $script:rows += ('  ' + $last + '  (exit ' + $code + ')')
  return @{ code = $code; line = $last }
}
function Get-Yotei {
  if ($YoteiMane) {
    $f = Join-Path $YoteiMane ($TaskName + '.txt')
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return $null }
    $st = 'Ready'; foreach ($l in [IO.File]::ReadAllLines($f, $U8)) { if ($l -like 'State=*') { $st = $l.Substring(6) } }
    return @{ State = $st }
  }
  $t = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if (-not $t) { return $null }
  return @{ State = [string]$t.State }
}
function New-Yotei {
  $vbs = Join-Path $Ie 'run-hidden.vbs'; $shigoto = Join-Path $Ie 'nidaime-shigoto.ps1'
  $pse = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $arg = '//B //Nologo "' + $vbs + '" "' + $pse + '" -NoProfile -ExecutionPolicy Bypass -File "' + $shigoto + '"'
  if ($PSBoundParameters_ClaudeExe) { $arg = $arg + ' -ClaudeExe "' + $ClaudeExe + '"' }
  $a = New-ScheduledTaskAction -Execute (Join-Path $env:WINDIR 'System32\wscript.exe') -Argument $arg
  $t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 3)
  $s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1 -Minutes 15) -StartWhenAvailable
  $p = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive
  if ($YoteiMane) {
    if (Test-Path -LiteralPath (Join-Path $YoteiMane 'kotowaru')) { throw (New-Object UnauthorizedAccessException('アクセスが拒否されました。（試しの断り）')) }
    $rows = @(('TaskName=' + $TaskName), ('Execute=' + $a.Execute), ('Argument=' + $a.Arguments), ('Interval=' + $t.Repetition.Interval), ('MultipleInstances=' + $s.MultipleInstances),
      ('ExecutionTimeLimit=' + $s.ExecutionTimeLimit), ('StartWhenAvailable=' + $s.StartWhenAvailable), ('UserId=' + $p.UserId), ('LogonType=' + $p.LogonType), 'State=Ready')
    [IO.File]::WriteAllText((Join-Path $YoteiMane ($TaskName + '.txt')), (($rows -join "`n") + "`n"), $U8)
    return
  }
  Register-ScheduledTask -TaskName $TaskName -Action $a -Trigger $t -Settings $s -Principal $p | Out-Null
}
function Stop-Yotei {
  if ($YoteiMane) {
    if (Test-Path -LiteralPath (Join-Path $YoteiMane 'kotowaru')) { throw (New-Object UnauthorizedAccessException('アクセスが拒否されました。（試しの断り）')) }
    $f = Join-Path $YoteiMane ($TaskName + '.txt')
    $t = [IO.File]::ReadAllText($f, $U8) -replace 'State=[A-Za-z]+', 'State=Disabled'
    [IO.File]::WriteAllText($f, $t, $U8)
    return
  }
  Disable-ScheduledTask -TaskName $TaskName | Out-Null
}
$PSBoundParameters_ClaudeExe = $PSBoundParameters.ContainsKey('ClaudeExe')

# ---- 紙 2008（枠 1250 足し1）：入れて 30 分目の数え（一回きり・軽い読みだけ・人も紙も止めない）----
#   待つ紙・働く人数・空きメモリを一度だけ数え、kekka/w2008-kazoe30-ichidai.md へ出す。紙が待ち、空きが起こす線（yukaMB＋slot・既定 1500＋1000 MB）
#   より多いのに、働く人数が決め（hataraki-dai.json の n・一代目は 4）より少なければ、異変として kekka/w2008-ninzu-ihen-ichidai.md を一回だけ出す。
#   一代目は紙を二代目に譲る（yuzuruSec・600 秒）ので、nidaime-yuzuri.tsv で初めて見てから yuzuruSec たっていない紙は「待つ紙」に数えない。
function Put-KekkaMei([string]$mei, [string[]]$rows) {
  try {
    $txt = ($rows -join "`n")
    foreach ($hd in @($env:USERPROFILE, (Split-Path -Parent $Ie))) { if ($hd) { $txt = $txt.Replace($hd, '~') } }
    $txt = '# kekka ' + $mei + "`n`n" + 'ireru30.ps1 -Kazoe -Commit ' + $Commit + ' / machine: first' + "`n`n" + '```' + "`n" + $txt + "`n" + '```' + "`n"
    if ($FakeOut) { [void](New-Item -ItemType Directory -Force -Path $FakeOut); [IO.File]::WriteAllText((Join-Path $FakeOut $mei), $txt, $U8); return ('（偽の送り手へ kekka/' + $mei + ' を書いた）') }
    $p = ('repos/kfsr148-art/koushu-state/contents/kekka/' + $mei)
    $old = $null
    $g = Invoke-Gh60 @('api', ($p + '?ref=nidaime'), '--jq', '.sha')
    if ($g.code -eq 0 -and $g.out.Trim() -match '^[0-9a-f]{40}$') { $old = $g.out.Trim() }
    $body = @{ message = ('kekka ' + $mei); branch = 'nidaime'; content = [Convert]::ToBase64String($U8.GetBytes($txt)) }
    if ($old) { $body.sha = $old }
    $bf = Join-Path $env:TEMP ('ireru30-kazoe-' + $stamp + '-' + $PID + '.json')
    [IO.File]::WriteAllText($bf, ($body | ConvertTo-Json -Compress), $U8)
    $r = Invoke-Gh60 @('api', '-X', 'PUT', $p, '--input', $bf)
    if ($r.code -eq 0) { return ('（kekka/' + $mei + ' に上げた）') }
    return ('（kekka/' + $mei + ' に上げられなかった・gh ' + $r.code + '）')
  } catch { return ('（kekka/' + $mei + ' に上げられなかった・' + $_.Exception.GetType().Name + '）') }
}
function Test-LivePid([string]$s) { return ($s -match '^[0-9]+$' -and [bool](Get-Process -Id ([int]$s) -ErrorAction SilentlyContinue)) }
function Read-Lines([string]$f) { if (Test-Path -LiteralPath $f -PathType Leaf) { try { return @([IO.File]::ReadAllLines($f, $U8) | ForEach-Object { $_.Trim() } | Where-Object { $_ }) } catch { } }; return @() }
function Invoke-Kazoe {
  if ($KazoeMin -gt 0) { Start-Sleep -Milliseconds ([int]($KazoeMin * 60000)) }
  $at = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  $nKime = 4; $yuka = 1500; $slot = 1000; $yuzuru = 0
  try { $hj = Join-Path $Ie 'hataraki-dai.json'; if (Test-Path -LiteralPath $hj) { $j = [IO.File]::ReadAllText($hj, $U8) | ConvertFrom-Json; if ($j.n) { $nKime = [int]$j.n }; if ($j.yukaMB) { $yuka = [int]$j.yukaMB }; if ($j.yuzuruSec) { $yuzuru = [int]$j.yuzuruSec } } } catch { }
  try { $mf = Join-Path $Ie 'nidaime-mem.txt'; if (Test-Path -LiteralPath $mf) { $ml = [IO.File]::ReadAllText($mf); if ($ml -match 'slot\s*=\s*([0-9]+)') { $slot = [int]$Matches[1] }; if ($ml -match 'yuka\s*=\s*([0-9]+)') { $yuka = [int]$Matches[1] } } } catch { }
  $line = $yuka + $slot
  $hito = 0
  foreach ($l in @(Get-ChildItem -LiteralPath $Ie -Filter 'nidaime-slot-*.lock' -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^nidaime-slot-[0-9]+\.lock$' })) {
    $o = ''; try { $o = ([IO.File]::ReadAllText($l.FullName)).Trim() } catch { continue }
    if (((Get-Date) - $l.LastWriteTime).TotalMinutes -lt 80 -and (Test-LivePid $o)) { $hito++ }
  }
  $now = [long][Math]::Floor(([DateTime]::UtcNow - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds)
  $seen = @{}; foreach ($ln in @(Read-Lines (Join-Path $Ie 'nidaime-yuzuri.tsv'))) { $p = $ln.Split("`t"); if ($p.Count -ge 2 -and $p[1] -match '^[0-9]+$') { $v = [long]$p[1]; if (-not $seen.ContainsKey($p[0]) -or $v -lt $seen[$p[0]]) { $seen[$p[0]] = $v } } }
  $ps = @(Read-Lines (Join-Path $Ie 'nidaime-list-shigoto.txt') | Where-Object { $_ -like '*.md' })
  $ks = @(Read-Lines (Join-Path $Ie 'nidaime-list-kekka.txt')) + @(Read-Lines (Join-Path $Ie 'nidaime-fin.txt'))
  $matsu = 0; $yuzN = 0
  foreach ($n in $ps) {
    if ($ks -contains $n) { continue }
    $mk = Join-Path $Ie ('nidaime-run\' + $n + '.txt')
    if (Test-Path -LiteralPath $mk) { $o = ''; try { $o = (([IO.File]::ReadAllText($mk)).Trim() -split '\|')[0] } catch { }; if (Test-LivePid $o) { continue } }
    if ($yuzuru -gt 0 -and $seen.ContainsKey($n) -and ($now - $seen[$n]) -lt $yuzuru) { $yuzN++; continue }
    $matsu++
  }
  $free = $FakeFreeMb
  if ($free -lt 0) { try { Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction Stop; $free = [int]([double](New-Object Microsoft.VisualBasic.Devices.ComputerInfo).AvailablePhysicalMemory / 1MB) } catch { $free = -1 } }
  $ihen = ($matsu -gt 0 -and $free -gt $line -and $hito -lt $nKime)
  $row = $at + ' 入れて ' + $KazoeMin + ' 分目の数え：待つ紙 ' + $matsu + '（二代目に譲っている間の紙 ' + $yuzN + ' は除いた・譲る ' + $yuzuru + ' 秒）・働く人数 ' + $hito + '・決め ' + $nKime + '・空き ' + $free + ' MB・起こす線 ' + $line + ' MB・異変 ' + $(if ($ihen) { 'あり' } else { '無し' })
  try { [IO.File]::AppendAllText($logF, ($row + "`n"), $U8) } catch { }
  $r1 = ''; if ($Commit -or $FakeOut) { $r1 = Put-KekkaMei 'w2008-kazoe30-ichidai.md' @($row) }
  $r2 = ''
  if ($ihen) {
    $ir = @($row, ('異変：紙が ' + $matsu + ' 枚待ち、空き ' + $free + ' MB が起こす線 ' + $line + ' MB より多いのに、働く人数 ' + $hito + ' が決め ' + $nKime + ' より少ない（一回だけ出す・人も紙も止めていない）'))
    try { [IO.File]::AppendAllText($logF, ($ir[1] + "`n"), $U8) } catch { }
    if ($Commit -or $FakeOut) { $r2 = Put-KekkaMei 'w2008-ninzu-ihen-ichidai.md' $ir }
  }
  Write-Host ('ireru30: ' + $row + $r1 + $r2)
  exit 0
}
if ($Kazoe) { Invoke-Kazoe }
# 入れた後に、この台本を -Kazoe で切り離して起こす（窓の一行は待たずに終わる）
function Start-Kazoe {
  if ($NoKazoe -or $Modosu) { return '' }
  try {
    $ka = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $PSCommandPath, '-Kazoe', '-Ie', $Ie, '-KazoeMin', $KazoeMin)
    if ($Commit) { $ka += @('-Commit', $Commit) }
    if ($FakeOut) { $ka += @('-FakeOut', $FakeOut) }
    if ($FakeFreeMb -ge 0) { $ka += @('-FakeFreeMb', $FakeFreeMb) }
    $q = @($ka | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
    $kp = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -WindowStyle Hidden -PassThru
    return ('・' + $KazoeMin + ' 分目の数えを切り離して起こした（pid ' + $kp.Id + '）')
  } catch { return ('・数えを起こせなかった（' + $_.Exception.GetType().Name + '）') }
}

try {
  if ($Ninzuu -lt 0 -or $Ninzuu -gt 4) { Write-End ('止まった：-Ninzuu は 1〜4（' + $Ninzuu + '）。何も入れていない') 1 }
  $ieMoto = Join-Path $env:USERPROFILE '.claude'
  if (-not $YoteiMane -and ([IO.Path]::GetFullPath($Ie).TrimEnd('\') -ne [IO.Path]::GetFullPath($ieMoto).TrimEnd('\'))) { Write-End '止まった：-Ie を替えた時は -YoteiMane が要る（写しの家で本物の予定表に登録しない）。何も入れていない' 1 }
  if ($YoteiMane) { New-Item -ItemType Directory -Force -Path $YoteiMane | Out-Null }
  # ---- 1 ireru28・ireru29 を取って字を比べる ----
  $work = Join-Path $env:TEMP ('ireru30-' + $stamp)
  New-Item -ItemType Directory -Force -Path $work | Out-Null
  if (-not $Src) {
    if ($Commit -notmatch '^[0-9a-f]{7,40}$') { Write-End '止まった：-Commit（7〜40 字）が無い。何も入れていない' 1 }
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
  }
  $fk = @{}
  foreach ($k in $DAI.Keys) {
    $rel = $DAI[$k][0]; $to = Join-Path $work ($k + '.ps1')
    if ($Src) {
      $s = Join-Path $Src ($rel -replace '/', '\')
      if (-not (Test-Path -LiteralPath $s -PathType Leaf)) { Write-End ('止まった：' + $rel + ' が無い。何も入れていない') 1 }
      Copy-Item -LiteralPath $s -Destination $to -Force
    } else {
      $u = 'https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $rel
      try { Invoke-WebRequest -UseBasicParsing -Uri $u -OutFile $to } catch { Write-End ('止まった：' + $rel + ' が取れない。何も入れていない') 1 }
    }
    $h = Get-ShaF $to
    if ($h -ne $DAI[$k][1]) { Write-End ('止まった：' + $rel + ' の SHA256 が違う（' + $h.Substring(0, 8) + '…）。何も入れていない') 1 }
    $fk[$k] = $to
  }
  $kyotsu = @('-Ie', $Ie, '-Clone', $Clone, '-LockName', $LockName, '-WaitStepSec', [string]$WaitStepSec, '-WaitMaxMin', [string]$WaitMaxMin)
  if ($Src) { $kyotsu += @('-Src', $Src) } else { $kyotsu += @('-Commit', $Commit) }
  if ($NoKekka) { $kyotsu += '-NoKekka' }
  $a29 = $kyotsu + @('-ClaudeExe', $ClaudeExe)

  if ($Modosu) {
    # ---- 戻す：予定表を止める → ireru29 → ireru28 ----
    $y = Get-Yotei
    if ($null -eq $y) { $script:jou['yotei'] = '無い（触っていない）' }
    elseif ($y.State -eq 'Disabled') { $script:jou['yotei'] = 'もう止まっている（消していない）' }
    else {
      try { Stop-Yotei; $script:jou['yotei'] = '止めた（消していない）' }
      catch { $script:jou['yotei'] = ('止められなかった（' + $_.Exception.Message + '）'); Write-End '止まった：予定表を止められなかったので、ireru29・ireru28 は戻していない' 2 }
    }
    foreach ($k in @('ireru29', 'ireru28')) {
      $bp = $(if ($k -eq 'ireru29') { 'backup-w2002-2*' } else { 'backup-w2001-2*' })
      if (-not (Get-ChildItem -LiteralPath $Ie -Directory -Filter $bp -ErrorAction SilentlyContinue)) { $script:jou[$k] = '入っていない（写しが無いので飛ばした）'; continue }
      $a = $(if ($k -eq 'ireru29') { $a29 } else { $kyotsu }) + '-Modosu'
      $r = Invoke-Ko $k $fk[$k] $a
      if ($r.code -ne 0) { $script:jou[$k] = '戻していない'; Write-End ('止まった（' + $k + ' -Modosu で・' + $r.line + '）') 1 }
      $script:jou[$k] = $(if ($r.line -like '*もう戻っている*') { 'もう戻っている' } else { '戻した' })
    }
    Write-End '戻した（逆の順・ファイルは消していない）' 0
  }

  # ---- 2 ireru28 ----
  $sumi28 = $true
  foreach ($n in $ATO28.Keys) { if ((Get-ShaF (Join-Path $Ie $n)) -ne $ATO28[$n]) { $sumi28 = $false } }
  if (-not (Test-Path -LiteralPath (Join-Path $Ie 'hataraki-dai.json') -PathType Leaf)) { $sumi28 = $false }
  if ($sumi28) {
    $script:jou['ireru28'] = 'もう入っている（四つが後の字・json が在るので呼んでいない）'
    $script:rows += '  ireru28: 呼んでいない（四つが後の字・hataraki-dai.json が在る）'
  } else {
    $r = Invoke-Ko 'ireru28' $fk['ireru28'] ($kyotsu + @('-Ninzuu', [string]$(if ($Ninzuu -gt 0) { $Ninzuu } else { 4 })))
    if ($r.code -ne 0) { $script:jou['ireru28'] = '入っていない'; $script:jou['ireru29'] = '入っていない（呼んでいない）'; $script:jou['yotei'] = '登録していない'; Write-End ('止まった（ireru28 で・' + $r.line + '）') 1 }
    $script:jou['ireru28'] = $(if ($r.line -like '*もう入っている*') { 'もう入っている' } else { '入った' })
  }
  # ---- 3 ireru29 ----
  $a = $a29; if ($Ninzuu -gt 0) { $a = $a + @('-Ninzuu', [string]$Ninzuu) }
  $r = Invoke-Ko 'ireru29' $fk['ireru29'] $a
  if ($r.code -ne 0) { $script:jou['ireru29'] = '入っていない'; $script:jou['yotei'] = '登録していない'; Write-End ('止まった（ireru29 で・' + $r.line + '）') 1 }
  $script:jou['ireru29'] = $(if ($r.line -like '*もう入っている*') { 'もう入っている' } else { '入った' })
  # ---- 4 予定表 ----
  $y = Get-Yotei
  if ($null -ne $y) {
    $script:jou['yotei'] = ('もう在る（状態 ' + $y.State + '・触っていない）')
    if ($y.State -eq 'Disabled') { Write-End ('入った（予定表は止まったまま。動かすのは本人の Enable-ScheduledTask -TaskName ' + $TaskName + '）') 0 }
    Write-End ('入った（全部入っている）' + (Start-Kazoe)) 0
  }
  try { New-Yotei } catch { $script:jou['yotei'] = ('登録できなかった（' + $_.Exception.Message + '）'); Write-End '止まった（予定表の登録で。ireru28・ireru29 は入ったまま＝働き手は起きない・今の窓は前のまま動く）' 2 }
  $y = Get-Yotei
  if ($null -eq $y) { $script:jou['yotei'] = '登録したが見えない'; Write-End '止まった（予定表に登録したが見えない）' 2 }
  $script:jou['yotei'] = '登録した（3 分おき・Interactive）'
  Write-End ('入った（全部入った）' + (Start-Kazoe)) 0
} catch {
  Write-End ('止まった（' + $_.Exception.GetType().Name + '：' + $_.Exception.Message + '）') 1
}
