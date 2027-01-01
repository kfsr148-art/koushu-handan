# ireru-1259.ps1 (w1259 step 4): put the w1259 "let go after a restart" into ~/.claude of THIS machine.
#   KEEP THIS FILE ASCII-ONLY. PowerShell 5.1. The same script for both machines (the first machine runs it too).
#   powershell -NoProfile -ExecutionPolicy Bypass -File ireru-1259.ps1 [-Root <dir>] [-Karauchi]
#     -Root     : where to put it (default ~/.claude). -Karauchi: only look and say what would be done.
#   Order (so the work running now is never let go by the install itself):
#     1. node --check ato/tebanasu.js; the two ato .ps1 parse with no error.
#     2. each of nidaime-shigoto.ps1 / pick-resume.ps1 in Root: SHA256 = the mae one -> replaced; = the ato one ->
#        already in; anything else (a text this script does not know) -> NOT replaced, said in its row (nothing else
#        is done to that file). A file that is not there is not made.
#     3. tebanasu.js is copied to Root (an older different one is kept as tebanasu.js.backup-w1259 first).
#     4. node Root/tebanasu.js --ima-wa-sumi: the boot the machine is in now counts as done (the install does not let
#        go of the work of this boot). Not 0 -> stop here (the two .ps1 are not replaced).
#     5. each file to replace: kept as <name>.backup-w1259 first (never overwritten when it is already there), then
#        copied, then its SHA256 is read again.
#   Nothing is removed. Settings, tasks, permissions and hooks are not touched.
param([string]$Root = (Join-Path $env:USERPROFILE '.claude'), [switch]$Karauchi)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ato = Join-Path $here 'ato'; $mae = Join-Path $here 'mae'
function Sha([string]$p) { if (-not (Test-Path -LiteralPath $p)) { return '' }; return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant() }
function Row([string]$a, [string]$b) { Write-Output ($a + "`t" + $b) }
$bad = $false
# 1
$nd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $nd) { Row 'stop' 'node not found'; exit 2 }
& $nd.Source --check (Join-Path $ato 'tebanasu.js'); if ($LASTEXITCODE -ne 0) { Row 'stop' 'node --check tebanasu.js fell'; exit 2 }
Row 'check' 'node --check tebanasu.js ok'
foreach ($n in @('nidaime-shigoto.ps1', 'pick-resume.ps1')) {
  $e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile((Join-Path $ato $n), [ref]$null, [ref]$e)
  if ($e.Count) { Row 'stop' ('parse errors in ato/' + $n + ': ' + $e.Count); exit 2 }
  Row 'check' ('parse ato/' + $n + ' ok')
}
# 2
$todo = @()
foreach ($n in @('nidaime-shigoto.ps1', 'pick-resume.ps1')) {
  $cur = Sha (Join-Path $Root $n); $m = Sha (Join-Path $mae $n); $a = Sha (Join-Path $ato $n)
  if (-not $cur) { Row 'skip' ($n + ': not in ' + $Root + ' (not made)') }
  elseif ($cur -eq $a) { Row 'already' ($n + ': ' + $a.Substring(0, 8)) }
  elseif ($cur -eq $m) { Row 'will' ($n + ': ' + $m.Substring(0, 8) + ' -> ' + $a.Substring(0, 8)); $todo += $n }
  else { Row 'NOT-REPLACED' ($n + ': ' + $cur.Substring(0, 8) + ' is neither mae ' + $m.Substring(0, 8) + ' nor ato ' + $a.Substring(0, 8) + ' (this machine has another text; put the w1259 change in by hand)'); $bad = $true }
}
if ($Karauchi) { Row 'karauchi' 'nothing written'; exit 0 }
# 3
$tj = Join-Path $Root 'tebanasu.js'; $ta = Sha (Join-Path $ato 'tebanasu.js')
if ((Sha $tj) -ne $ta) {
  if ((Test-Path -LiteralPath $tj) -and -not (Test-Path -LiteralPath ($tj + '.backup-w1259'))) { Copy-Item -LiteralPath $tj -Destination ($tj + '.backup-w1259') }
  Copy-Item -LiteralPath (Join-Path $ato 'tebanasu.js') -Destination $tj -Force
}
if ((Sha $tj) -ne $ta) { Row 'stop' 'tebanasu.js copy does not match'; exit 2 }
Row 'put' ('tebanasu.js ' + $ta.Substring(0, 8))
# 4
$o = & $nd.Source $tj --ima-wa-sumi
if ($LASTEXITCODE -ne 0) { Row 'stop' ('tebanasu.js --ima-wa-sumi exit ' + $LASTEXITCODE + ': ' + $o); exit 2 }
Row 'mark' ([string]$o)
# 5
foreach ($n in $todo) {
  $p = Join-Path $Root $n
  if (-not (Test-Path -LiteralPath ($p + '.backup-w1259'))) { Copy-Item -LiteralPath $p -Destination ($p + '.backup-w1259') }
  Copy-Item -LiteralPath (Join-Path $ato $n) -Destination $p -Force
  $now = Sha $p
  if ($now -ne (Sha (Join-Path $ato $n))) { Row 'NG' ($n + ' does not match after the copy'); $bad = $true } else { Row 'put' ($n + ' ' + $now.Substring(0, 8) + ' (before kept as ' + $n + '.backup-w1259)') }
}
if ($bad) { exit 1 }
exit 0
