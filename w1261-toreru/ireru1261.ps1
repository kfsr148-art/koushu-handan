# ireru1261.ps1 - paper w1261-toreru-ka (frame 1261): put the new kakari.js (and, where it is, the new
#   nidaime-shigoto.ps1) into ~/.claude of THIS machine. Written for the other machine (the first machine);
#   the second machine already has them (put by the worker of paper 1261).
#   What the new kakari.js does: toru / toru-na read the paper of the frame before they put a mark; a path under
#   the home folder named in the paper (~/..., C:/Users/<name>/..., %USERPROFILE%\..., $HOME/...) that this
#   machine does not have = a job this machine cannot do -> no mark, left in the queue, the next frame is looked
#   at. The marks that name a machine (ichidaiDake, dai) are not looked at any more.
# Steps (nothing is changed unless every check passes):
#   1. git fetch origin main in the clone (-Repo, default ~/Desktop/mahjong/koushu-handan; cut after 60 s)
#   2. take w1261-toreru/ato/kakari.js (and nidaime-shigoto.ps1) from origin/main and check their SHA256
#   3. ~/.claude/kakari.js must be the "before" text (SHA256 $KMae). Other text -> stop, nothing changed.
#      ~/.claude/nidaime-shigoto.ps1: put only when it is there AND is the "before" text ($NMae); other text or
#      not there -> left as it is (said on the screen; kakari.js alone carries the new rule).
#   4. copy the old files to <name>.w1261-mae (never removed), write the new ones, node --check kakari.js and
#      parse nidaime-shigoto.ps1. A check falls -> the old text is written back and it says so.
#   5. node kakari.js jun (read only) to see the new kakari.js reads the queue.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File <this file> [-Repo <clone>] [-DryRun] [-Ie <home for a proof run>]
param([string]$Repo = (Join-Path $HOME 'Desktop\mahjong\koushu-handan'), [switch]$DryRun, [string]$Ie = $HOME)   # -Ie: another home folder (for the proof run in a copy)
$ErrorActionPreference = 'Stop'
$KMae = '26c21e738a8ba1097c98cb9becc36abcaec29efc03da88116c7476c4565d98f1'
$KAto = '4d7e145793a5cc561adee97edf90e904ac4ad7df363547d88010bb5b33615d54'
$NMae = 'd4f9f6c22e011a9d989db67ad7b47d349c79a991744a1e2e04811259a2c51f8a'
$NAto = 'ddd63c25d61862aaf840dbf740f2ea6b6158abf52c3efc1e7940f460b85b8b55'
$Cl = Join-Path $Ie '.claude'
$tmp = Join-Path $env:TEMP ('ireru1261-' + (Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Force $tmp | Out-Null
function Sha([string]$f) { return (Get-FileHash -Algorithm SHA256 -LiteralPath $f).Hash.ToLower() }
function Run-Git([string[]]$a, [string]$outFile, [int]$sec) {
  $ef = Join-Path $tmp 'git.err'
  if (-not $outFile) { $outFile = Join-Path $tmp 'git.out' }
  $p = Start-Process -FilePath 'git' -ArgumentList $a -NoNewWindow -PassThru -RedirectStandardOutput $outFile -RedirectStandardError $ef
  $null = $p.Handle
  if (-not $p.WaitForExit($sec * 1000)) { try { $p.Kill() } catch {}; return 124 }
  $p.WaitForExit(); return $p.ExitCode
}
if (-not (Test-Path -LiteralPath (Join-Path $Repo '.git'))) { Write-Host ('STOP: no git clone at ' + $Repo + ' (give -Repo). Nothing changed.'); exit 2 }
$c = Run-Git @('-C', $Repo, 'fetch', '-q', 'origin', 'main') $null 60
if ($c -ne 0) { Write-Host ('STOP: git fetch origin main ended ' + $c + '. Nothing changed.'); exit 2 }
$kNew = Join-Path $tmp 'kakari.js'; $nNew = Join-Path $tmp 'nidaime-shigoto.ps1'
if ((Run-Git @('-C', $Repo, 'cat-file', 'blob', 'origin/main:w1261-toreru/ato/kakari.js') $kNew 30) -ne 0) { Write-Host 'STOP: w1261-toreru/ato/kakari.js is not on origin/main. Nothing changed.'; exit 2 }
if ((Run-Git @('-C', $Repo, 'cat-file', 'blob', 'origin/main:w1261-toreru/ato/nidaime-shigoto.ps1') $nNew 30) -ne 0) { Write-Host 'STOP: w1261-toreru/ato/nidaime-shigoto.ps1 is not on origin/main. Nothing changed.'; exit 2 }
if ((Sha $kNew) -ne $KAto) { Write-Host ('STOP: the new kakari.js from origin/main is not the text of paper 1261 (' + (Sha $kNew) + '). Nothing changed.'); exit 2 }
if ((Sha $nNew) -ne $NAto) { Write-Host ('STOP: the new nidaime-shigoto.ps1 from origin/main is not the text of paper 1261 (' + (Sha $nNew) + '). Nothing changed.'); exit 2 }
$kLive = Join-Path $Cl 'kakari.js'; $nLive = Join-Path $Cl 'nidaime-shigoto.ps1'
if (-not (Test-Path -LiteralPath $kLive)) { Write-Host 'STOP: ~/.claude/kakari.js is not there. Nothing changed.'; exit 2 }
$kCur = Sha $kLive
if ($kCur -eq $KAto) { Write-Host 'kakari.js: already the text of paper 1261.' }
elseif ($kCur -ne $KMae) { Write-Host ('STOP: ~/.claude/kakari.js is not the "before" text (' + $kCur + ', wanted ' + $KMae + '). Nothing changed.'); exit 3 }
$doN = $false
if (Test-Path -LiteralPath $nLive) {
  $nCur = Sha $nLive
  if ($nCur -eq $NAto) { Write-Host 'nidaime-shigoto.ps1: already the text of paper 1261.' }
  elseif ($nCur -eq $NMae) { $doN = $true }
  else { Write-Host ('nidaime-shigoto.ps1: not the "before" text (' + $nCur + '), left as it is.') }
} else { Write-Host 'nidaime-shigoto.ps1: not on this machine, left out.' }
$doK = ($kCur -eq $KMae)
if ($DryRun) { Write-Host ('DRY RUN: would put kakari.js=' + $doK + ' nidaime-shigoto.ps1=' + $doN + '. Nothing changed.'); exit 0 }
$nd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $nd) { Write-Host 'STOP: node not found. Nothing changed.'; exit 2 }
# node --check the new text BEFORE it is put (in the temp folder)
$p = Start-Process -FilePath $nd.Source -ArgumentList @('--check', $kNew) -NoNewWindow -PassThru -Wait
if ($p.ExitCode -ne 0) { Write-Host 'STOP: node --check fell on the new kakari.js. Nothing changed.'; exit 2 }
$pe = $null; $pt = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($nNew, [ref]$pt, [ref]$pe)
if ($pe.Count) { Write-Host 'STOP: the new nidaime-shigoto.ps1 does not parse. Nothing changed.'; exit 2 }
$put = @()
try {
  if ($doK) { Copy-Item -LiteralPath $kLive -Destination ($kLive + '.w1261-mae') -Force; Copy-Item -LiteralPath $kNew -Destination $kLive -Force; $put += 'kakari.js' }
  if ($doN) { Copy-Item -LiteralPath $nLive -Destination ($nLive + '.w1261-mae') -Force; Copy-Item -LiteralPath $nNew -Destination $nLive -Force; $put += 'nidaime-shigoto.ps1' }
  $p = Start-Process -FilePath $nd.Source -ArgumentList @('--check', $kLive) -NoNewWindow -PassThru -Wait
  if ($p.ExitCode -ne 0) { throw 'node --check fell on ~/.claude/kakari.js' }
  if ((Sha $kLive) -ne $KAto) { throw 'kakari.js is not the new text after the copy' }
  if ($doN -and (Sha $nLive) -ne $NAto) { throw 'nidaime-shigoto.ps1 is not the new text after the copy' }
} catch {
  Write-Host ('FELL: ' + $_.Exception.Message + ' -> writing the old text back')
  if ($put -contains 'kakari.js') { Copy-Item -LiteralPath ($kLive + '.w1261-mae') -Destination $kLive -Force }
  if ($put -contains 'nidaime-shigoto.ps1') { Copy-Item -LiteralPath ($nLive + '.w1261-mae') -Destination $nLive -Force }
  Write-Host ('back: kakari.js=' + (Sha $kLive) + $(if (Test-Path -LiteralPath $nLive) { ' nidaime-shigoto.ps1=' + (Sha $nLive) } else { '' }))
  exit 4
}
Write-Host ('PUT: ' + $(if ($put.Count) { $put -join ', ' } else { 'nothing new (already there)' }) + '. The old text is kept as <name>.w1261-mae.')
$jo = Join-Path $tmp 'jun.out'
$p = Start-Process -FilePath $nd.Source -ArgumentList @($kLive, 'jun') -NoNewWindow -PassThru -RedirectStandardOutput $jo -RedirectStandardError (Join-Path $tmp 'jun.err')
$null = $p.Handle
if ($p.WaitForExit(40000)) { Write-Host ('kakari jun (read only): ' + ([IO.File]::ReadAllText($jo)).Trim()) } else { try { $p.Kill() } catch {}; Write-Host 'kakari jun: no answer in 40 s (the files are put; the queue was not read)' }
exit 0
