# 紙 1983：ireru25.ps1 を写しの家（%TEMP%）だけで通す試し。本物の ~/.claude は読むだけ（写しを作る元）。
#   通す物：入る／もう入っている／戻る（置いた後に崩す・途中で落とす）／指紋違い（家の字が前でも後でもない）／元の字違い
#   引数：-Repo <w1983-asa の在る倉>  -Mae <前の十三が在る所（既定は本物の ~/.claude）>
param([Parameter(Mandatory = $true)][string]$Repo, [string]$Mae = (Join-Path $env:USERPROFILE '.claude'), [string]$Ban = '123456', [string]$Root = '')
$ErrorActionPreference = 'Stop'
$names = @('reboot-soon.js', 'turn-mark.js', 'hayaku-ban.js', 'heiretsu-check.js', 'idle-wake.js', 'mimawari-w953.js', 'queue-next.js', 'shadow-run.js', 'stop-steps.js', 'tsumari-ban.js', 'push-plan.ps1', 'kumo-wait.ps1', 'jam-watch.ps1')
$ir = Join-Path $Repo 'w1983-asa\ireru25.ps1'
$root = $(if ($Root) { $Root } else { Join-Path $env:TEMP ('tameshi25-' + (Get-Date -Format 'yyyyMMdd-HHmmss')) })
function New-Ie([string]$n) { $d = Join-Path $root $n; [void](New-Item -ItemType Directory -Force -Path $d); foreach ($f in $names) { Copy-Item -LiteralPath (Join-Path $Mae $f) -Destination (Join-Path $d $f) }; return $d }
function Sha([string]$f) { (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower() }
function Same([string]$a, [string]$b) { foreach ($f in $names) { if ((Sha (Join-Path $a $f)) -ne (Sha (Join-Path $b $f))) { return $false } }; return $true }
function Run([string]$ie, [string[]]$more, [string]$src = $Repo) {
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ir, '-Src', $src, '-Ie', $ie, '-NoKekka', '-LockName', 'Local\Tameshi1983', '-WaitStepSec', '0.2', '-WaitMaxMin', '0.05') + $more
  $o = (& powershell.exe @a 2>&1 | Out-String).Trim()
  return @{ code = $LASTEXITCODE; out = $o }
}
$ato = Join-Path $Repo 'w1983-asa\ato'
$kekka = @()
if ($Ban.Contains('1')) {
$ie1 = New-Ie 'hairu'
$r = Run $ie1 @()
$kekka += ('1 入る：rc=' + $r.code + '・後の字と同じ=' + (Same $ie1 $ato) + '・' + ($r.out -split "`n")[-1])
}
if ($Ban.Contains('2')) {
$ie1 = Join-Path $root 'hairu'
$r = Run $ie1 @()
$kekka += ('2 もう入っている：rc=' + $r.code + '・' + ($r.out -split "`n")[-1])
}
if ($Ban.Contains('3')) {
$ie3 = New-Ie 'modoru-ato'
$r = Run $ie3 @('-Otosu', 'ato')
$kekka += ('3 戻る（置いた後に崩す）：rc=' + $r.code + '・前の字と同じ=' + (Same $ie3 $Mae) + '・' + ($r.out -split "`n")[-1])
}
if ($Ban.Contains('4')) {
$ie4 = New-Ie 'modoru-naka'
$r = Run $ie4 @('-Otosu', 'naka')
$kekka += ('4 戻る（三つ目で落とす）：rc=' + $r.code + '・前の字と同じ=' + (Same $ie4 $Mae) + '・' + ($r.out -split "`n")[-1])
}
if ($Ban.Contains('5')) {
$ie5 = New-Ie 'shimon-chigai'
[IO.File]::AppendAllText((Join-Path $ie5 'idle-wake.js'), "`n// chigau`n")
$h5 = Sha (Join-Path $ie5 'idle-wake.js')
$r = Run $ie5 @()
$kawaranai = ((Sha (Join-Path $ie5 'idle-wake.js')) -eq $h5) -and ((Sha (Join-Path $ie5 'reboot-soon.js')) -eq (Sha (Join-Path $Mae 'reboot-soon.js')))
$kekka += ('5 指紋違い：rc=' + $r.code + '・家は変わらない=' + $kawaranai + '・' + ($r.out -split "`n")[-1])
}
if ($Ban.Contains('6')) {
$src6 = Join-Path $root 'moto-chigai'
[void](New-Item -ItemType Directory -Force -Path (Join-Path $src6 'w1983-asa\ato'))
foreach ($f in $names) { Copy-Item -LiteralPath (Join-Path $ato $f) -Destination (Join-Path $src6 ('w1983-asa\ato\' + $f)) }
[IO.File]::AppendAllText((Join-Path $src6 'w1983-asa\ato\tsumari-ban.js'), "`n// chigau`n")
$ie6 = New-Ie 'moto-chigai-ie'
$r = Run $ie6 @() $src6
$kekka += ('6 元の字違い：rc=' + $r.code + '・前の字と同じ=' + (Same $ie6 $Mae) + '・' + ($r.out -split "`n")[-1])
}
$kekka += ('写しの家：' + $root)
$kekka -join "`n"
