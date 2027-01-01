# tameshi1284-ps.ps1 - paper w1284-jibun-kieru: the runner side. Takes Set-MatsuDake, Invoke-Kakari, Stop-Tree and J out of
#   the given nidaime-shigoto.ps1 (PowerShell AST, nothing else of it runs) and gives them answers. kakari.js is the real
#   one next to the ps1 (matsu-dake only reads the answer file and runs git status in the clone: no queue, no gh).
#   The clone is an empty git repo under %TEMP%. ASCII only.
#   Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tameshi1284-ps.ps1 [-Ps1 <nidaime-shigoto.ps1>]
param([string]$Ps1 = (Join-Path $HOME '.claude\nidaime-shigoto.ps1'))
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$t = $null; $e = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($Ps1, [ref]$t, [ref]$e)
$want = @('J', 'Stop-Tree', 'Quote-Args', 'Invoke-Kakari', 'Set-MatsuDake')
$fs = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $want -contains $n.Name }, $false)
if (@($fs).Count -lt 5) { 'FAIL functions found: ' + (@($fs | ForEach-Object { $_.Name }) -join ' '); exit 1 }
foreach ($f in $fs) { . ([scriptblock]::Create($f.Extent.Text)) }
$Root = Split-Path -Parent $Ps1
$Onaji = $true; $Slot = 'w1284t'; $KakariSec = 25
$tmp = Join-Path $env:TEMP ('tameshi1284-ps-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$HandanDir = Join-Path $tmp 'kura'; New-Item -ItemType Directory -Force -Path $HandanDir | Out-Null
& git -C $HandanDir init -q
$script:logs = @(); function Log([string]$s) { $script:logs += $s }
$Root0 = $Root; $Root = $tmp   # answer files and kakari out/err go to the temp folder; kakari.js is a copy of the real one
Copy-Item -LiteralPath (Join-Path $Root0 'kakari.js') -Destination (Join-Path $tmp 'kakari.js')
$mk = (J '\u6b8b\u308a\u306e\u7a2e\uff1a\u5f85\u3064\u3060\u3051')
$nokoriKumo = (J '## \u6b8b\u308a1\u4ef6') + "`n1. run 53067644173 " + (J '\u304c\u7d42\u308f\u308b\u306e\u3092\u898b\u308b') + "`n"
$nokoriHito = (J '## \u6b8b\u308a1\u4ef6') + "`n1. " + (J '\u76f4\u3057\u3092\u5165\u308c\u308b\uff08\u4eba\u624b\u5f85\u3061\uff09') + "`n"
$bad = 0
function Say([bool]$ok, [string]$s) { if (-not $ok) { $script:bad++ }; $(if ($ok) { 'OK   ' } else { 'FAIL ' }) + $s }
$a1 = "## x`n- pushed abc1234`n`n" + $nokoriKumo + $mk + "`n" + 'kakunin' + "`nMARK: TOCHUU"
$r1 = Set-MatsuDake 'w1601-matsu.md' $a1
Say ($r1.TrimEnd().EndsWith('MARK: OWARI') -and $r1 -notmatch 'MARK: TOCHUU') 'P1 wait-only answer -> ends MARK: OWARI (lock A looks next)'
$a2 = "## x`n`n" + $nokoriHito + $mk + "`nMARK: TOCHUU"
$r2 = Set-MatsuDake 'w1602-hito.md' $a2
Say ($r2 -ceq $a2) 'P2 hand needed (with the line) -> unchanged, TOCHUU'
$a3 = "## x`n`n" + $nokoriKumo + "MARK: TOCHUU"
Say ((Set-MatsuDake 'w1603.md' $a3) -ceq $a3) 'P3 no wait-only line -> unchanged, TOCHUU'
$a4 = "## x`n`n" + $nokoriKumo + $mk + "`nMARK: OWARI"
Say ((Set-MatsuDake 'w1604.md' $a4) -ceq $a4) 'P4 already OWARI -> unchanged'
[IO.File]::WriteAllText((Join-Path $HandanDir 'b.txt'), 'b', $U8)
Say ((Set-MatsuDake 'w1605.md' $a1) -ceq $a1) 'P5 the clone has an uncommitted file -> unchanged, TOCHUU'
$Onaji = $false
Say ((Set-MatsuDake 'w1606.md' $a1) -ceq $a1) 'P6 Onaji off -> unchanged'
'LOG: ' + ($script:logs -join ' | ')
'RESULT: ' + $(if ($bad) { 'FAIL ' + $bad } else { 'ALL OK' })
exit $bad
