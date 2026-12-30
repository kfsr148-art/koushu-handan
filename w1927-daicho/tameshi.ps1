# paper 1927 test: call Get-MailToken (the fallback in kumo-set.ps1) from the real one (before) and this copy (after)
# under the same ErrorActionPreference as kumo-run.ps1, and print only got/none (never the token itself).
# Touches no ledger, notice or cloud run (only the one function line is taken out and called).
param([string]$Old = 'C:\Users\kokoa\.claude\kumo-set.ps1', [string]$New = (Join-Path $PSScriptRoot 'kumo-set.ps1'))
function Get-Def([string]$p) { (Get-Content -LiteralPath $p -Encoding UTF8 | Where-Object { $_ -match '^\s*function Get-MailToken\(\)' } | Select-Object -First 1).Trim() }
$env:GH_TOKEN = ''
foreach ($eap in @('Continue', 'Stop')) {
  foreach ($side in @(@('before', $Old), @('after', $New))) {
    $def = Get-Def $side[1]
    $r = & {
      $ErrorActionPreference = $eap
      Invoke-Expression $def
      $t = Get-MailToken
      if ($t) { 'got' } else { 'none' }
    }
    Write-Output ('EAP=' + $eap + ' ' + $side[0] + ': ' + $r)
  }
}
