# tsunagi.ps1 - w1923 proof: the wiring in ato\nidaime-shigoto.ps1 (ASCII only).
#   Takes the functions Invoke-KamiIn / Quote-Args / Stop-Tree out of the script by its syntax tree (the script
#   itself is not run), puts ato\kami-in.js + ato\hataraki-dai.ps1 in a COPY home, and checks:
#   (1) Get-HatarakiDai: no json = the second machine as before; the first machine's json; a bad value keeps the default
#   (2) the role gate lines: which (dai, machine-role) pairs run
#   (3) Invoke-KamiIn toru / hanasu for two machines (KAKARI_ME) on one copy store (KAMI_IN_STORE)
param([Parameter(Mandatory = $true)][string]$Tmp)
$ErrorActionPreference = 'Stop'
$ato = Join-Path (Split-Path -Parent $PSScriptRoot) 'ato'
$Root = Join-Path $Tmp ('home-' + [guid]::NewGuid().ToString('N').Substring(0, 8)); New-Item -ItemType Directory -Force -Path $Root | Out-Null
Copy-Item (Join-Path $ato 'kami-in.js') $Root; Copy-Item (Join-Path $ato 'hataraki-dai.ps1') $Root
$bad = 0
function Check([string]$what, [bool]$ok, $got) { if (-not $ok) { $script:bad++ }; ($(if ($ok) { 'OK ' } else { 'NG ' }) + $what + ' -> ' + ($got | ConvertTo-Json -Compress)) }

. (Join-Path $Root 'hataraki-dai.ps1')
$d0 = Get-HatarakiDai $Root
Check 'no json = second machine as before' ($d0.dai -eq 'nidaime' -and $d0.n -eq 8 -and $d0.edaMae -eq 'nidaime/w' -and $d0.ikiOki -eq 'iki' -and $d0.machine -eq 'second' -and $d0.daiNo -eq 2) $d0
$U8 = New-Object System.Text.UTF8Encoding($false)
$j1 = Join-Path $ato '..\dai-ichidai.json'
Copy-Item $j1 (Join-Path $Root 'hataraki-dai.json')
$d1 = Get-HatarakiDai $Root
Check 'dai-ichidai.json' ($d1.dai -eq 'ichidai' -and $d1.n -eq 4 -and $d1.yukaMB -eq 1500 -and $d1.edaMae -eq 'ichidai/w' -and $d1.ikiOki -eq 'iki-ichidai' -and $d1.machine -eq 'first' -and $d1.daiNo -eq 1 -and (Get-HatarakiBase $d1) -like '*\Desktop\mahjong\wt') $d1
[IO.File]::WriteAllText((Join-Path $Root 'hataraki-dai.json'), '{"dai":"sandaime","n":12,"edaMae":"main"}', $U8)
$d2 = Get-HatarakiDai $Root
Check 'bad values keep the default' ($d2.dai -eq 'nidaime' -and $d2.n -eq 8 -and $d2.edaMae -eq 'nidaime/w' -and $d2.from -like '*dai,n,edaMae*') $d2
[IO.File]::WriteAllText((Join-Path $Root 'hataraki-dai.json'), '{ not json', $U8)
$d3 = Get-HatarakiDai $Root
Check 'unreadable json = default' ($d3.dai -eq 'nidaime' -and $d3.from -like '*unreadable*') $d3

# (2) the role gate, the same lines as in ato\nidaime-shigoto.ps1
$src = [IO.File]::ReadAllText((Join-Path $ato 'nidaime-shigoto.ps1'))
Check 'the gate lines are in the script' ($src.Contains("if (Test-Path -LiteralPath `$r) { . `$r; `$isSecond = [bool](Test-SecondMachine) } elseif (`$DAI.dai -ne 'ichidai') { exit 0 }") -and $src.Contains("if ((`$DAI.dai -eq 'nidaime') -ne `$isSecond) { exit 0 }")) 'two lines'
function Test-Gate([string]$dai, [string]$role) {
  # $role: 'second' / 'first' / 'none' (no role.ps1). Returns 'run' or 'exit'
  $isSecond = $false
  if ($role -ne 'none') { $isSecond = ($role -eq 'second') } elseif ($dai -ne 'ichidai') { return 'exit' }
  if (($dai -eq 'nidaime') -ne $isSecond) { return 'exit' }
  return 'run'
}
$g = [ordered]@{}; foreach ($dai in 'nidaime', 'ichidai') { foreach ($role in 'second', 'first', 'none') { $g[$dai + '/' + $role] = Test-Gate $dai $role } }
Check 'gate: runs only on nidaime/second and ichidai/first|none' ($g['nidaime/second'] -eq 'run' -and $g['nidaime/first'] -eq 'exit' -and $g['nidaime/none'] -eq 'exit' -and $g['ichidai/second'] -eq 'exit' -and $g['ichidai/first'] -eq 'run' -and $g['ichidai/none'] -eq 'run') $g

# (3) Invoke-KamiIn from the script's own syntax tree
$ast = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $ato 'nidaime-shigoto.ps1'), [ref]$null, [ref]$null)
$want = 'Invoke-KamiIn', 'Quote-Args', 'Stop-Tree'
$fns = $ast.FindAll({ param($a) $a -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $want -contains $a.Name }, $true)
Check 'three functions found' (@($fns).Count -eq 3) (@($fns | ForEach-Object { $_.Name }))
foreach ($f in $fns) { . ([scriptblock]::Create($f.Extent.Text)) }
$script:logL = @(); function Log([string]$s) { $script:logL += $s }
$Slot = 1; $KakariSec = 20
$env:KAMI_IN_STORE = Join-Path $Tmp ('store-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$env:KAKARI_ME = 'ichidai'; $script:kamiInHeld = $null
$a1 = Invoke-KamiIn 'toru' 'tsunagi-1.md'
Check 'ichidai toru = yes, held' ($a1 -eq $true -and $script:kamiInHeld -eq 'tsunagi-1.md') $a1
$env:KAKARI_ME = 'nidaime'; $script:kamiInHeld = $null
$a2 = Invoke-KamiIn 'toru' 'tsunagi-1.md'
Check 'nidaime toru the same paper = no' ($a2 -eq $false -and -not $script:kamiInHeld) $a2
$env:KAKARI_ME = 'ichidai'; $script:kamiInHeld = 'tsunagi-1.md'
$a3 = Invoke-KamiIn 'hanasu' 'tsunagi-1.md'
Check 'ichidai hanasu = given back' ($a3 -eq $true -and -not $script:kamiInHeld) $a3
$env:KAKARI_ME = 'nidaime'
$a4 = Invoke-KamiIn 'toru' 'tsunagi-1.md'
Check 'nidaime toru after the give-back = yes' ($a4 -eq $true) $a4
Remove-Item Env:KAMI_IN_STORE; Remove-Item Env:KAKARI_ME
Rename-Item (Join-Path $Root 'kami-in.js') 'kami-in.js.nai'
$a5 = Invoke-KamiIn 'toru' 'tsunagi-2.md'
Check 'no kami-in.js = yes as before w1923' ($a5 -eq $true) $a5
'log: ' + ($script:logL -join ' | ')
'tsunagi ' + $(if ($bad) { 'NG ' + $bad } else { 'OK all' })
exit $bad
