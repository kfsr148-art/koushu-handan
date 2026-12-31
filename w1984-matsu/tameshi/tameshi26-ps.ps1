# w1984: the ps1 side. Takes Invoke-KamiMatsu / Invoke-Matsu / Hanasu-Matsu (and $MatsuRe) out of the real
#   nidaime-shigoto.ps1 by its syntax tree and runs them in a copy home (%TEMP%) with kami-matsu.js and a local
#   store (KAMI_MATSU_STORE). Nothing of ~/.claude is used. Args: -Shigoto <ps1> -Km <kami-matsu.js>
param([string]$Shigoto, [string]$Km)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$Root = Join-Path $env:TEMP ('w1984-ps-' + (Get-Date -Format 'HHmmssfff')); New-Item -ItemType Directory -Path $Root | Out-Null
Copy-Item -LiteralPath $Km -Destination (Join-Path $Root 'kami-matsu.js')
$env:KAMI_MATSU_STORE = Join-Path $Root 'st'; $env:KAKARI_ME = 'nidaime'
$Slot = 1; $KakariSec = 90; $script:logs = @()
function Log([string]$s) { $script:logs += $s }
function Quote-Args($a) { ($a | ForEach-Object { '"' + ([string]$_ -replace '"', '\"') + '"' }) -join ' ' }
function Stop-Tree($p, $t) { try { $p.Kill() } catch {} }
$script:texts = @{}
function Get-Text([string]$p) { $n = $p -replace '^shigoto/', ''; if ($script:texts.ContainsKey($n)) { return $script:texts[$n] }; return $null }
$ast = [System.Management.Automation.Language.Parser]::ParseFile($Shigoto, [ref]$null, [ref]$null)
foreach ($fn in @('Invoke-KamiMatsu', 'Invoke-Matsu', 'Hanasu-Matsu')) {
  $d = $ast.Find({ param($x) $x -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $x.Name -eq $fn }, $true)
  if (-not $d) { throw ('no ' + $fn) }
  . ([scriptblock]::Create($d.Extent.Text))
}
$as = $ast.Find({ param($x) $x -is [System.Management.Automation.Language.AssignmentStatementAst] -and $x.Left.Extent.Text -eq '$MatsuRe' }, $true)
. ([scriptblock]::Create($as.Extent.Text))
[IO.File]::WriteAllText((Join-Path $Root 'nidaime-list-shigoto.txt'), "7001-a.md`r`n7002-b.md`r`n7003-c.md`r`n", $U8)
[IO.File]::WriteAllText((Join-Path $Root 'nidaime-list-kekka.txt'), "", $U8)
$script:texts['7001-a.md'] = "# a`n- " + [char]0x89e6 + [char]0xff1a + "voice-user-dict.json`n"
$script:texts['7002-b.md'] = "# b`n- " + [char]0x89e6 + [char]0xff1a + "voice-user-dict.json`n"
$script:texts['7003-c.md'] = "# c`n- " + [char]0x7d9a + [char]0xff1a + "7001`n"
$script:texts['7004-d.md'] = "# d (no lines)`n"
$ng = 0
function Say([bool]$ok, [string]$what) { if ($ok) { 'ok ' + $what } else { $script:ng++; 'NG ' + $what } }
$script:pre = $null; $script:kamiHoka = $false; $t0 = Get-Date
$r = Invoke-Matsu '7004-d.md'; $ms0 = [int]((Get-Date) - $t0).TotalMilliseconds
Say ($r -and -not $script:kamiHoka -and $script:logs.Count -eq 0) ('no lines: yes, kami-matsu.js not called (' + $ms0 + ' ms)')
$script:pre = $null; $script:kamiHoka = $false
$r = Invoke-Matsu '7001-a.md'
Say ($r -and $script:matsuHeld -eq '7001-a.md') 'sawari A: yes, path marks held'
$keepA = $script:matsuHeld; $keepT = $script:matsuText; $script:matsuHeld = $null
$script:pre = $null; $script:kamiHoka = $false
$r = Invoke-Matsu '7002-b.md'
Say ((-not $r) -and $script:kamiHoka) 'sawari B: no, looked past (kamiHoka) while A runs'
$script:pre = $null; $script:kamiHoka = $false
$r = Invoke-Matsu '7003-c.md'
Say ((-not $r) -and $script:kamiHoka) 'tsuzuki C: no while 7001 has no kekka'
$script:matsuHeld = $keepA; $script:matsuText = $keepT
Hanasu-Matsu '7001-a.md'
Say ($null -eq $script:matsuHeld) 'Hanasu-Matsu A: marks free'
$script:pre = $null; $script:kamiHoka = $false
$r = Invoke-Matsu '7002-b.md'
Say $r 'sawari B after A: yes'
New-Item -ItemType Directory -Force -Path (Join-Path $Root 'st\kekka') | Out-Null
[IO.File]::WriteAllText((Join-Path $Root 'st\kekka\7001-a.md'), "x`n`nMARK: OWARI`n", $U8)
[IO.File]::WriteAllText((Join-Path $Root 'nidaime-list-kekka.txt'), "7001-a.md`r`n", $U8)
$script:pre = $null; $script:kamiHoka = $false
$r = Invoke-Matsu '7003-c.md'
Say $r 'tsuzuki C after 7001 OWARI: yes'
$script:logs | Select-Object -Last 3 | ForEach-Object { '  log: ' + $_ }
if ($ng) { 'NG ' + $ng; exit 1 } else { 'all ok (ps1 side)' }
