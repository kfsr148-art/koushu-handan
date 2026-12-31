# github-tameshi.ps1 (w2028) -- paste ichigyou.txt as it is (Invoke-Expression) in a COPY home, from GitHub (KEEP ASCII).
#   -Ie <copy home .claude>  -Put <fake put dir>  [-Modosu] (adds -Modosu at the end)  [-BadSha] (one char of $h changed)
#   The real ~/.claude is never used: W2028_UTSUSHI and W2028_FAKE_PUT point the installer to the copy.
param([Parameter(Mandatory = $true)][string]$Ie, [Parameter(Mandatory = $true)][string]$Put, [switch]$Modosu, [switch]$BadSha)
$line = [IO.File]::ReadAllText((Join-Path $PSScriptRoot '..\ichigyou.txt')).Trim()
if ($Modosu) { $line = $line.Replace('-Commit $c}', '-Commit $c -Modosu}') }
if ($BadSha) { $line = $line -replace "\`$h='[0-9a-f]", "`$h='x" }
$env:W2028_UTSUSHI = $Ie
$env:W2028_FAKE_PUT = $Put
Invoke-Expression $line
