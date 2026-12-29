# 紙 1808：ireru14.ps1 を写しの家（%TEMP% の仮のフォルダ）だけで試す。本物の ~/.claude は読むだけ（五つと machine-role.txt を写す）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi.ps1
#   見張りに入力を流す試しはしない（紙 1808：断られた試しは外す）。
param(
  [string]$Src = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Moto = (Join-Path $PSScriptRoot 'moto'),
  [string]$Daihon = (Join-Path $PSScriptRoot 'ireru14.ps1')
)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:TEMP ('ireru14-tameshi-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
[void](New-Item -ItemType Directory -Force -Path $root)
$Paths = 'settings.json', 'hooks-w1166\block-wait.js', 'hooks-w1166\grep-gate.js', 'push-mine.ps1', 'nidaime-shigoto.ps1'
$MAE = 'a699a683522ed935dd8d47e736773b0ff0fd76f1f1d9c5f479d0f0b786ac10e0', '6d68c1fa7398107e000ca7cd70d6c0872c20560ca22f6d16689c3b9d9a0327d3', 'a97bb32de8613f3728904518adf1e6972c38c01a66a2d7e0b13187238edfd850', 'a13476f8aeedc29757ba5854992a8d1a50645d5954906fec8a7d196164d0226a', 'd03b0518f4db58623b407f4db538b1f947179f961bf0f2da474494eb521ac8cb'
$ATO = '005f567c69ff08cfc030aae6b0148465454067ff4b75d5d8073e1705ed373ade', '45ea54bea6370a5dd4e5a48d8964642883a0003590b858ee204ba1bdb70c016d', '2283f179ba9a9879ce5a615f6e4de022b46419b4adeb8814530f2cad682cbced', 'c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a', '1c33046bb935dcb05b8ff3dcba1bfbb922b9b1d09f30c7a01cfbb2c57487ede5'
$lockName = 'Local\ireru14-tameshi-' + $PID
function Get-Sha([string]$f) { if (-not (Test-Path -LiteralPath $f)) { return '(無い)' }; (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower() }
function New-Ie([string]$name) {
  $d = Join-Path $root $name
  [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'hooks-w1166'))
  foreach ($p in $Paths + 'machine-role.txt') { Copy-Item -LiteralPath (Join-Path $Src $p) -Destination (Join-Path $d $p) }
  return $d
}
function Get-Five([string]$d) { @($Paths | ForEach-Object { Get-Sha (Join-Path $d $_) }) -join ',' }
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

# A 全部通る
$dA = New-Ie 'A'
if ((Get-Five $dA) -ne $maeS) { throw '写しの元の五つが紙 1805 の値と違う（試しの前提が崩れた）' }
$r = Invoke-Daihon $dA $Moto @()
$baks = @($Paths | ForEach-Object { Get-Sha (Join-Path $dA ($_ + '.bak-20261229-w1805')) }) -join ','
$log = ''; if (Test-Path (Join-Path $dA 'ireru14.log')) { $log = [IO.File]::ReadAllText((Join-Path $dA 'ireru14.log')) }
$okA = ($r.code -eq 0 -and $r.last -like '入った*' -and (Get-Five $dA) -eq $atoS -and $baks -eq $maeS -and $log -like '*入った*' -and $log -like ('*' + $ATO[4] + '*') -and @($r.out).Count -eq 1)
Add-Case 'A 全部通る' $okA $r ('後の五つ=' + ((Get-Five $dA) -eq $atoS) + '・控え=' + ($baks -eq $maeS) + '・画面の行=' + @($r.out).Count)

# B 二度目（A の家でもう一度）
$r = Invoke-Daihon $dA $Moto @()
Add-Case 'B 二度目を走らせても壊れない' ($r.last -like '*もう入っている*' -and (Get-Five $dA) -eq $atoS) $r ''

# C settings が前と違う
$dC = New-Ie 'C'; [IO.File]::AppendAllText((Join-Path $dC 'settings.json'), "`n")
$b = Get-Five $dC; $r = Invoke-Daihon $dC $Moto @()
Add-Case 'C settings が前と違う' ($r.code -eq 1 -and $r.last -like '*今の本物の SHA256*settings.json*' -and (Get-Five $dC) -eq $b) $r ''

# D 元の一つが違う
$dD = New-Ie 'D'; $mD = Join-Path $root 'moto-D'; Copy-Item -LiteralPath $Moto -Destination $mD -Recurse
[IO.File]::AppendAllText((Join-Path $mD 'grep-gate.js'), "// x`n")
$r = Invoke-Daihon $dD $mD @()
Add-Case 'D 元の一つが違う' ($r.code -eq 1 -and $r.last -like '*元の SHA256 が違う（grep-gate.js）*' -and (Get-Five $dD) -eq $maeS) $r ''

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

# G 途中で一つ失敗（最後の nidaime-shigoto.ps1 を読み取り専用に → 前の四つを入れた後で入れ替えに失敗）
$dG = New-Ie 'G'; $fG = Get-Item -LiteralPath (Join-Path $dG 'nidaime-shigoto.ps1'); $fG.IsReadOnly = $true
$r = Invoke-Daihon $dG $Moto @()
$fG.Refresh(); $fG.IsReadOnly = $false
Add-Case 'G 途中で一つ失敗して五つとも戻る' ($r.code -eq 1 -and $r.last -like '*入れ替えに失敗（nidaime-shigoto.ps1*五つとも控えから戻した*' -and (Get-Five $dG) -eq $maeS) $r ''

# H 役が second ではない
$dH = New-Ie 'H'; [IO.File]::WriteAllText((Join-Path $dH 'machine-role.txt'), 'first')
$r = Invoke-Daihon $dH $Moto @()
Add-Case 'H 役が second ではない' ($r.code -eq 1 -and $r.last -like '*役が second ではない*' -and (Get-Five $dH) -eq $maeS) $r ''

foreach ($x in $results) { Write-Output ((@('NG', 'OK')[[int]$x.ok]) + '  ' + $x.name + '  [番号 ' + $x.code + '] ' + $x.last + $(if ($x.note) { '  （' + $x.note + '）' } else { '' })) }
$ng = @($results | Where-Object { -not $_.ok }).Count
Write-Output ('試し ' + $results.Count + ' 件・通らず ' + $ng + ' 件・写しの家 ' + $root)
if ($ng -gt 0) { exit 1 }
