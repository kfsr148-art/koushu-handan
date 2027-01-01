# yobiguchi-1259.ps1 (w1259): proof of the two call places, in a temp home only (ASCII only).
#   (1) nidaime-shigoto.ps1 Invoke-Tebanasu (taken out of ato/ by the parser, run with a fake tebanasu ps1):
#       exit 0 -> true (workers start), exit 2 / 3 -> false (no worker in this run), no tebanasu.js -> true.
#   (2) pick-resume.ps1: a conversation written before the boot -> nothing (new conversation),
#       written after the boot -> "--resume <id>" (as before).
param([string]$Ato, [string]$Out)
$ErrorActionPreference = 'Stop'
$home0 = Join-Path ([IO.Path]::GetTempPath()) ('w1259-yobi-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $home0 | Out-Null
$rows = New-Object System.Collections.Generic.List[string]
$rows.Add("ba`tnani`tdeta`thazu`tgoukaku")
function Rec($ba, $nani, $deta, $hazu) { $ok = $(if ([string]$deta -eq [string]$hazu) { 'ok' } else { 'NG' }); $rows.Add("$ba`t$nani`t$deta`t$hazu`t$ok") }
$ast = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $Ato 'nidaime-shigoto.ps1'), [ref]$null, [ref]$null)
$fn = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -in @('Invoke-Tebanasu', 'Quote-Args') }, $true)
foreach ($f in $fn) { . ([scriptblock]::Create($f.Extent.Text)) }
function Log([string]$m) { }
function Stop-Tree($p, $t) { try { $p.Kill() } catch { } }
$U8 = New-Object System.Text.UTF8Encoding($false); $TebanasuSec = 20; $Root = $home0
foreach ($c in @(0, 2, 3)) {
  $fk = Join-Path $home0 ('fake-' + $c + '.ps1')
  [IO.File]::WriteAllText($fk, ('Write-Output ''{"x":1}''; exit ' + $c))
  $env:NIDAIME_FAKE_TEBANASU = $fk
  Rec 'shigoto' ('tebanasu exit ' + $c) ([bool](Invoke-Tebanasu)) $(if ($c -eq 0) { 'True' } else { 'False' })
}
$env:NIDAIME_FAKE_TEBANASU = $null
Rec 'shigoto' 'no tebanasu.js' ([bool](Invoke-Tebanasu)) 'True'
# (2) pick-resume
$dir = Join-Path $home0 'proj'; New-Item -ItemType Directory -Path $dir | Out-Null
$jf = Join-Path $dir 'abc123.jsonl'
[IO.File]::WriteAllText($jf, '{"type":"bridge-session"}' + "`n")
$e0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$fe = [long][Math]::Floor(((Get-Item -LiteralPath $jf).LastWriteTimeUtc - $e0).TotalSeconds)
$pr = Join-Path $Ato 'pick-resume.ps1'; $lg = Join-Path $home0 'pick.log'
$a1 = @(& powershell -NoProfile -ExecutionPolicy Bypass -File $pr -Dir $dir -Log $lg -Tebanasu 'nai-tebanasu.js' -BootEpoch ($fe + 60)) -join ''
Rec 'pick-resume' 'conversation before the boot' $a1 ''
$a2 = @(& powershell -NoProfile -ExecutionPolicy Bypass -File $pr -Dir $dir -Log $lg -Tebanasu 'nai-tebanasu.js' -BootEpoch ($fe - 60)) -join ''
Rec 'pick-resume' 'conversation after the boot' $a2 '--resume abc123'
[IO.File]::WriteAllText($Out, (($rows -join "`n") + "`n"), $U8)
$ng = @($rows | Where-Object { $_ -match "`tNG$" }).Count
Write-Output ('rows ' + ($rows.Count - 1) + ' NG ' + $ng)
