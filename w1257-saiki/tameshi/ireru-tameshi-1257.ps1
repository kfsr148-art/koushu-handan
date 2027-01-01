# ireru-tameshi-1257.ps1 (w1257) -- ireru.ps1 on copy homes in %TEMP% only (KEEP ASCII). The real ~/.claude is never touched.
#   powershell -NoProfile -ExecutionPolicy Bypass -File ireru-tameshi-1257.ps1 -Part A   (1-3; then -Part B for 4-6)
#   1 ireru (first machine name, an old text, an old done mark "machi 2027-01-01" and a good ugoki) -> exit 0, ATO,
#     done mark moved aside, ugoki left, the kept copy = the old text
#   2 ireru again -> exit 0, still ATO, one kept copy only
#   3 -Modosu -> exit 0, the old text back
#   4 a new text that differs (tampered -Src) -> exit 5, the old text unchanged
#   5 no <Na> in the home -> exit 4, nothing made
#   6 ireru with the second machine name -> exit 0, ATO
param([string]$Part = 'A')
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$w = Split-Path -Parent $PSScriptRoot
$src = Split-Path -Parent $w
$ir = Join-Path $w 'ireru.ps1'
$out = Join-Path $PSScriptRoot 'kekka-ireru-1257.tsv'
function Sha([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
$ato = Sha (Join-Path $w 'jibun-saiki.ps1')
function NewHome([string]$tag) { $h = Join-Path $env:TEMP ('w1257-ir-' + $tag + '-' + (Get-Date).ToString('HHmmssfff')); New-Item -ItemType Directory -Force -Path $h | Out-Null; return $h }
function Run([string]$h, [string[]]$a) { $null = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $ir -Root $h @a 2>&1; return $LASTEXITCODE }
$rows = @()
function Row([string]$n, [bool]$ok, [string]$s) { $script:rows += ($n + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`t" + $s) }
$old = "# old text`r`nexit 0`r`n"
if ($Part -eq 'A') {
$h = NewHome 'a'
[IO.File]::WriteAllText((Join-Path $h 'jibun-saiki.ps1'), $old, $U8)
[IO.File]::WriteAllText((Join-Path $h 'jibun-saiki-done.txt'), 'machi 2027-01-01', $U8)
[IO.File]::WriteAllText((Join-Path $h 'jibun-saiki-ugoki.txt'), '1798760000', $U8)
$oldSha = Sha (Join-Path $h 'jibun-saiki.ps1')
$c = Run $h @('-Src', $src, '-Na', 'jibun-saiki.ps1')
$kp = @(Get-ChildItem -LiteralPath (Join-Path $h 'w1257-saiki\mae') -Filter 'jibun-saiki.ps1.*' -File)
$mv = @(Get-ChildItem -LiteralPath (Join-Path $h 'w1257-saiki\mae') -Filter 'jibun-saiki-done.txt.*' -File)
Row '1 ireru' (($c -eq 0) -and ((Sha (Join-Path $h 'jibun-saiki.ps1')) -eq $ato) -and ($kp.Count -eq 1) -and ((Sha $kp[0].FullName) -eq $oldSha) -and ($mv.Count -eq 1) -and -not (Test-Path -LiteralPath (Join-Path $h 'jibun-saiki-done.txt')) -and (Test-Path -LiteralPath (Join-Path $h 'jibun-saiki-ugoki.txt'))) ('exit ' + $c + ', kept ' + $kp.Count + ', done mark moved ' + $mv.Count)
$c = Run $h @('-Src', $src, '-Na', 'jibun-saiki.ps1')
$kp = @(Get-ChildItem -LiteralPath (Join-Path $h 'w1257-saiki\mae') -Filter 'jibun-saiki.ps1.*' -File)
Row '2 again' (($c -eq 0) -and ((Sha (Join-Path $h 'jibun-saiki.ps1')) -eq $ato) -and ($kp.Count -eq 1)) ('exit ' + $c + ', kept ' + $kp.Count)
$c = Run $h @('-Modosu', '-Na', 'jibun-saiki.ps1')
Row '3 modosu' (($c -eq 0) -and ((Sha (Join-Path $h 'jibun-saiki.ps1')) -eq $oldSha)) ('exit ' + $c)
} else {
$h = NewHome 'b'
[IO.File]::WriteAllText((Join-Path $h 'jibun-saiki.ps1'), $old, $U8)
$oldSha = Sha (Join-Path $h 'jibun-saiki.ps1')
$bad = Join-Path $h 'badsrc\w1257-saiki'; New-Item -ItemType Directory -Force -Path $bad | Out-Null
[IO.File]::WriteAllText((Join-Path $bad 'jibun-saiki.ps1'), ([IO.File]::ReadAllText((Join-Path $w 'jibun-saiki.ps1')) + '# x'), $U8)
$c = Run $h @('-Src', (Join-Path $h 'badsrc'), '-Na', 'jibun-saiki.ps1')
Row '4 differs' (($c -eq 5) -and ((Sha (Join-Path $h 'jibun-saiki.ps1')) -eq $oldSha)) ('exit ' + $c)
$h = NewHome 'c'
$c = Run $h @('-Src', $src, '-Na', 'jibun-saiki.ps1')
Row '5 not there' (($c -eq 4) -and -not (Test-Path -LiteralPath (Join-Path $h 'jibun-saiki.ps1'))) ('exit ' + $c)
$h = NewHome 'd'
[IO.File]::WriteAllText((Join-Path $h 'nidaime-jibun-saiki.ps1'), $old, $U8)
$c = Run $h @('-Src', $src, '-Na', 'nidaime-jibun-saiki.ps1')
Row '6 second name' (($c -eq 0) -and ((Sha (Join-Path $h 'nidaime-jibun-saiki.ps1')) -eq $ato)) ('exit ' + $c)
}
[IO.File]::AppendAllText($out, (($rows -join "`r`n") + "`r`n"), $U8)
$rows
