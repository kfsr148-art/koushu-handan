# 紙 1814：tameshi15.ps1（紙 1811）の 14 件を ireru16.ps1 で通し直し、紙 1814 の分（J・K）を足した物。
#   元は w1811-ireru/moto の 19 個に w1814-ireru/moto/nidaime-shigoto.ps1 を足した仮の moto（%TEMP%）。
# 紙 1811：ireru15.ps1 を写しの家（%TEMP% の仮のフォルダ）だけで試す。本物の ~/.claude は読むだけ（五つと machine-role.txt を写す）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi15.ps1 [-Kumi 1|2|3]（既定は全部。前面の時間を短くするため三つに割れる）
#   紙 1808 の 9 件（A〜H・E2）に、Stop の分（S1 入る／S2 二度目は入らない／S3 途中で落ちたら全部戻る／S4 今ある Stop が残る）と、
#   写しの家の settings.json に入った Stop の物を字のとおりに走らせる試し（tameshi15-stop.js）を足した。見張りに入力を流す試しはしない。
param(
  [string]$Src = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Moto = '',
  [string]$Daihon = '',
  [int]$Kumi = 0
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$w1811 = Join-Path (Split-Path -Parent $here) 'w1811-ireru'
if (-not $Daihon) { $Daihon = Join-Path $here 'ireru16.ps1' }
$root = Join-Path $env:TEMP ('ireru16-tameshi-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $Kumi)
[void](New-Item -ItemType Directory -Force -Path $root)
if (-not $Moto) {
  # 仮の moto：w1811 の 19 個＋w1814 の nidaime-shigoto.ps1
  $Moto = Join-Path $root 'moto'; Copy-Item -LiteralPath (Join-Path $w1811 'moto') -Destination $Moto -Recurse
  Copy-Item -LiteralPath (Join-Path $here 'moto\nidaime-shigoto.ps1') -Destination (Join-Path $Moto 'nidaime-shigoto.ps1')
}
$Paths = 'settings.json', 'hooks-w1166\block-wait.js', 'hooks-w1166\grep-gate.js', 'push-mine.ps1', 'nidaime-shigoto.ps1'
$MAE = 'a699a683522ed935dd8d47e736773b0ff0fd76f1f1d9c5f479d0f0b786ac10e0', '6d68c1fa7398107e000ca7cd70d6c0872c20560ca22f6d16689c3b9d9a0327d3', 'a97bb32de8613f3728904518adf1e6972c38c01a66a2d7e0b13187238edfd850', 'a13476f8aeedc29757ba5854992a8d1a50645d5954906fec8a7d196164d0226a', 'd03b0518f4db58623b407f4db538b1f947179f961bf0f2da474494eb521ac8cb'
$ATO = '2a5ee609fbb722084773f1a8730b88d647457c971746249045d59e33101b6c5a', '215c4ea5e5e992476b9d288dc28ad2d8b68b737e0245fd7128e0edcdfa3d1386', '2283f179ba9a9879ce5a615f6e4de022b46419b4adeb8814530f2cad682cbced', 'c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a', 'dd26731673f15645b225aa3a3bdd9b4e4d691a3e98624ba7c5f988e5d781125c'
$Shin = @(Get-ChildItem -LiteralPath (Join-Path $Moto 'hooks-w1811') -Recurse -File | ForEach-Object { $_.FullName.Substring($Moto.Length + 1) })
$lockName = 'Local\ireru16-tameshi-' + $PID
function Get-Sha([string]$f) { if (-not (Test-Path -LiteralPath $f)) { return '(無い)' }; (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower() }
function New-Ie([string]$name) {
  $d = Join-Path $root $name
  [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'hooks-w1166'))
  foreach ($p in $Paths + 'machine-role.txt') { Copy-Item -LiteralPath (Join-Path $Src $p) -Destination (Join-Path $d $p) }
  return $d
}
function Get-Five([string]$d) { @($Paths | ForEach-Object { Get-Sha (Join-Path $d $_) }) -join ',' }
function Get-ShinOk([string]$d) { foreach ($s in $Shin) { if ((Get-Sha (Join-Path $d $s)) -ne (Get-Sha (Join-Path $Moto $s))) { return $false } }; return $true }
function Get-ShinNai([string]$d) { -not (Test-Path -LiteralPath (Join-Path $d 'hooks-w1811')) }
function Get-StopN([string]$d) { $j = [IO.File]::ReadAllText((Join-Path $d 'settings.json')) | ConvertFrom-Json; if ($j.hooks.PSObject.Properties.Name -contains 'Stop') { return @($j.hooks.Stop).Count }; return 0 }
function Invoke-Daihon([string]$d, [string]$m, [string[]]$more) {
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $Daihon, '-Ie', $d, '-Moto', $m, '-LockName', $lockName, '-WaitStepSec', '1', '-WaitMaxMin', '0.05') + $more
  $out = & powershell.exe @a 2>&1 | ForEach-Object { [string]$_ }
  return @{ code = $LASTEXITCODE; out = @($out); last = [string](@($out)[-1]) }
}
$results = @()
function Add-Case([string]$name, [bool]$ok, $r, [string]$note) {
  $script:results += [pscustomobject]@{ name = $name; ok = $ok; code = $r.code; last = $r.last; note = $note }
}
$maeS = $MAE -join ','; $atoS = $ATO -join ','
$node = (Get-Command node).Source

if ($Kumi -eq 0 -or $Kumi -eq 1) {
  # A 全部通る（S1 Stop が一つ入る）
  $dA = New-Ie 'A'
  if ((Get-Five $dA) -ne $maeS) { throw '写しの元の五つが紙 1805 の値と違う（試しの前提が崩れた）' }
  $r = Invoke-Daihon $dA $Moto @()
  $baks = @($Paths | ForEach-Object { Get-Sha (Join-Path $dA ($_ + '.bak-20261230-w1811')) }) -join ','
  $log = ''; if (Test-Path (Join-Path $dA 'ireru15.log')) { $log = [IO.File]::ReadAllText((Join-Path $dA 'ireru15.log')) }
  $okA = ($r.code -eq 0 -and $r.last -like '入った*' -and (Get-Five $dA) -eq $atoS -and $baks -eq $maeS -and (Get-ShinOk $dA) -and $log -like '*入った*' -and $log -like ('*' + $ATO[4] + '*') -and @($r.out).Count -eq 1)
  Add-Case 'A 全部通る' $okA $r ('後の五つ=' + ((Get-Five $dA) -eq $atoS) + '・控え=' + ($baks -eq $maeS) + '・hooks-w1811 13 個=' + (Get-ShinOk $dA) + '・画面の行=' + @($r.out).Count)
  Add-Case 'S1 Stop が一つ入る' ((Get-StopN $dA) -eq 1) $r ('Stop の数=' + (Get-StopN $dA))

  # I 写しの家の settings.json の Stop の物を字のとおりに走らせる（嘘は止まり直れば通る・本当は止まらない）
  $oe = [Console]::OutputEncoding; [Console]::OutputEncoding = [Text.Encoding]::UTF8
  $io = & $node (Join-Path $w1811 'tameshi15-stop.js') $dA 2>&1 | ForEach-Object { [string]$_ }
  [Console]::OutputEncoding = $oe
  $ri = @{ code = $LASTEXITCODE; out = @($io); last = [string](@($io)[-1]) }
  Add-Case 'I Stop を写しの家で走らせる' ($ri.code -eq 0) $ri (($io | Select-Object -First 3) -join ' ／ ')

  # B 二度目（S2 Stop は増えない）
  $r = Invoke-Daihon $dA $Moto @()
  Add-Case 'B 二度目を走らせても壊れない' ($r.last -like '*もう入っている*' -and (Get-Five $dA) -eq $atoS) $r ''
  Add-Case 'S2 二度目は Stop が入らない' ((Get-StopN $dA) -eq 1) $r ('Stop の数=' + (Get-StopN $dA))

  # C settings が前と違う
  $dC = New-Ie 'C'; [IO.File]::AppendAllText((Join-Path $dC 'settings.json'), "`n")
  $b = Get-Five $dC; $r = Invoke-Daihon $dC $Moto @()
  Add-Case 'C settings が前と違う' ($r.code -eq 1 -and $r.last -like '*今の本物の SHA256*settings.json*' -and (Get-Five $dC) -eq $b -and (Get-ShinNai $dC)) $r ''
}

if ($Kumi -eq 0 -or $Kumi -eq 2) {
  # D 元の一つが違う（hooks-w1811 の一つ）
  $dD = New-Ie 'D'; $mD = Join-Path $root 'moto-D'; Copy-Item -LiteralPath $Moto -Destination $mD -Recurse
  [IO.File]::AppendAllText((Join-Path $mD 'hooks-w1811\issho.js'), "// x`n")
  $r = Invoke-Daihon $dD $mD @()
  Add-Case 'D 元の一つが違う' ($r.code -eq 1 -and $r.last -like '*元の SHA256 が違う（hooks-w1811/issho.js）*' -and (Get-Five $dD) -eq $maeS -and (Get-ShinNai $dD)) $r ''

  # E 紙の走りの lock がある（生きている PID＝この試しの PID）
  $dE = New-Ie 'E'; [IO.File]::WriteAllText((Join-Path $dE 'nidaime-slot-1.lock'), [string]$PID)
  $r = Invoke-Daihon $dE $Moto @()
  Add-Case 'E 走りの lock がある' ($r.code -eq 1 -and $r.last -like '*動いたまま（nidaime-slot-1.lock）*' -and (@($r.out) -like '待っている（あと *').Count -ge 1 -and (Get-Five $dE) -eq $maeS) $r ('待ちの行=' + (@($r.out) -like '待っている*').Count)

  # E2 残った lock（PID が居ない）は待たない
  $dE2 = New-Ie 'E2'; [IO.File]::WriteAllText((Join-Path $dE2 'nidaime-shigoto.lock'), '999999')
  $r = Invoke-Daihon $dE2 $Moto @()
  Add-Case 'E2 PID の居ない lock は待たない' ($r.code -eq 0 -and $r.last -like '入った*' -and (Get-Five $dE2) -eq $atoS) $r ''

  # F 押しの錠を誰かが持っている
  $dF = New-Ie 'F'; $mx = New-Object System.Threading.Mutex($false, $lockName); [void]$mx.WaitOne(0)
  $r = Invoke-Daihon $dF $Moto @()
  $mx.ReleaseMutex(); $mx.Dispose()
  Add-Case 'F 押しの錠が持たれている' ($r.code -eq 1 -and $r.last -like '*動いたまま（押し）*' -and (Get-Five $dF) -eq $maeS) $r ''
}

if ($Kumi -eq 0 -or $Kumi -eq 3) {
  # G 途中で一つ失敗（最後の nidaime-shigoto.ps1 を読み取り専用に → settings に Stop が入った後で入れ替えに失敗）＝S3
  $dG = New-Ie 'G'; $fG = Get-Item -LiteralPath (Join-Path $dG 'nidaime-shigoto.ps1'); $fG.IsReadOnly = $true
  $r = Invoke-Daihon $dG $Moto @()
  $fG.Refresh(); $fG.IsReadOnly = $false
  Add-Case 'G 途中で一つ失敗して五つとも戻る' ($r.code -eq 1 -and $r.last -like '*入れ替えに失敗（nidaime-shigoto.ps1*五つとも控えから戻した*' -and (Get-Five $dG) -eq $maeS) $r ''
  Add-Case 'S3 途中で落ちたら Stop も戻る' ((Get-StopN $dG) -eq 0 -and (Get-Sha (Join-Path $dG 'settings.json')) -eq $MAE[0]) $r ('Stop の数=' + (Get-StopN $dG))

  # H 役が second ではない
  $dH = New-Ie 'H'; [IO.File]::WriteAllText((Join-Path $dH 'machine-role.txt'), 'first')
  $r = Invoke-Daihon $dH $Moto @()
  Add-Case 'H 役が second ではない' ($r.code -eq 1 -and $r.last -like '*役が second ではない*' -and (Get-Five $dH) -eq $maeS) $r ''

  # S4 今ある Stop が残る（台本は紙 1805 の settings だけを受けるので、手伝いの make・check・hazusu を Stop が二つある settings で見る）
  $dS = Join-Path $root 'S4'; [void](New-Item -ItemType Directory -Force -Path $dS)
  $mk = Join-Path $w1811 'tameshi15-s4.js'
  $oe = [Console]::OutputEncoding; [Console]::OutputEncoding = [Text.Encoding]::UTF8
  $o4 = & $node $mk (Join-Path $Src 'settings.json') $Moto $dS 2>&1 | ForEach-Object { [string]$_ }
  [Console]::OutputEncoding = $oe
  $r4 = @{ code = $LASTEXITCODE; out = @($o4); last = [string](@($o4)[-1]) }
  Add-Case 'S4 今ある Stop が残る（消さず・順も同じ・外すと元どおり）' ($r4.code -eq 0) $r4 (($o4 | Select-Object -First 6) -join ' ／ ')
}

if ($Kumi -eq 0 -or $Kumi -eq 4) {
  # J 紙 1814：w1814 の nidaime-shigoto.ps1 の字が違う → 何も変えない
  $dJ = New-Ie 'J'; $mJ = Join-Path $root 'moto-J'; Copy-Item -LiteralPath $Moto -Destination $mJ -Recurse
  [IO.File]::AppendAllText((Join-Path $mJ 'nidaime-shigoto.ps1'), "# x`n")
  $r = Invoke-Daihon $dJ $mJ @()
  Add-Case 'J w1814 の形の字が違う' ($r.code -eq 1 -and $r.last -like '*w1814 の nidaime-shigoto.ps1*' -and (Get-Five $dJ) -eq $maeS -and (Get-ShinNai $dJ)) $r ''
  # K 紙 1814：入った nidaime-shigoto.ps1 が w1814 の形と一字も違わず、PowerShell の構文が通る
  $dK = New-Ie 'K'; $r = Invoke-Daihon $dK $Moto @()
  $kf = Join-Path $dK 'nidaime-shigoto.ps1'; $tk = $null; $ek = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($kf, [ref]$tk, [ref]$ek)
  $sh = [IO.File]::ReadAllText($kf)
  Add-Case 'K 入った形が w1814 の形' ($r.code -eq 0 -and (Get-Sha $kf) -eq (Get-Sha (Join-Path $Moto 'nidaime-shigoto.ps1')) -and $ek.Count -eq 0 -and $sh.Contains("'--add-dir',`$HandanDir") -and $sh.Contains('CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD') -and $sh.Contains('[int]$MaxSlots = 8')) $r ('構文の誤り ' + $ek.Count)
}

foreach ($x in $results) { Write-Output ((@('NG', 'OK')[[int]$x.ok]) + '  ' + $x.name + '  [番号 ' + $x.code + '] ' + $x.last + $(if ($x.note) { '  （' + $x.note + '）' } else { '' })) }
$ng = @($results | Where-Object { -not $_.ok }).Count
Write-Output ('試し ' + $results.Count + ' 件・通らず ' + $ng + ' 件・写しの家 ' + $root)
if ($ng -gt 0) { exit 1 }
