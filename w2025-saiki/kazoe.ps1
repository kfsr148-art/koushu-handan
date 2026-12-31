# kazoe.ps1 (w2025) -- count the restarts of nidaime-jibun-saiki.ps1 in the day after the install (KEEP ASCII).
#   powershell -NoProfile -ExecutionPolicy Bypass -File <Root>\w2025-saiki\kazoe.ps1 [-Root <home>] [-Hours 24] [-NoPut]
#   Reads only <Root>\nidaime-jibun-saiki.log and <Root>\w2025-saiki\ireta.txt (the install time, JST "yyyy-MM-dd HH:mm:ss").
#   restarts = rows "saiki" from the install to +Hours.
#   idle second restart (want 0) = a "saiki" row whose previous "saiki" row (after the install) has no "kieta"
#     row (a paper taken, once mark removed) between them.
#   Writes <Root>\w2025-saiki\kazoe-<time>.md and puts it on koushu-state branch nidaime as kekka/w2025-kazoe-<time>.md
#   (-NoPut: not put; env W2025_FAKE_PUT=<dir>: written there instead). Changes nothing else.
param([string]$Root = (Join-Path $env:USERPROFILE '.claude'), [double]$Hours = 24, [switch]$NoPut)
$ErrorActionPreference = 'Stop'
if ($env:W2025_UTSUSHI) { $Root = $env:W2025_UTSUSHI }
$U8 = New-Object System.Text.UTF8Encoding($false)
$wd = Join-Path $Root 'w2025-saiki'
$fmt = 'yyyy-MM-dd HH:mm:ss'
$ci = [Globalization.CultureInfo]::InvariantCulture
$kara = [DateTime]::ParseExact(([IO.File]::ReadAllText((Join-Path $wd 'ireta.txt'))).Trim(), $fmt, $ci)
$made = $kara.AddHours($Hours)
$rows = @()
$lf = Join-Path $Root 'nidaime-jibun-saiki.log'
if (Test-Path -LiteralPath $lf) { $rows = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$sai = 0; $muda = 0; $kie = 0; $prevSaiki = $false; $kietaSince = $false; $list = @()
foreach ($r in $rows) {
  $f = $r -split "`t"
  if ($f.Count -lt 2) { continue }
  $t = [DateTime]::MinValue
  if (-not [DateTime]::TryParseExact($f[0], $fmt, $ci, [Globalization.DateTimeStyles]::None, [ref]$t)) { continue }
  if ($t -lt $kara -or $t -gt $made) { continue }
  if ($f[1] -eq 'kieta') { $kie++; $kietaSince = $true }
  elseif ($f[1] -eq 'saiki') {
    $sai++
    $m = ($prevSaiki -and -not $kietaSince)
    if ($m) { $muda++ }
    $list += ('- ' + $f[0] + ' ' + $(if ($m) { 'IDLE SECOND' } elseif ($prevSaiki) { 'after a paper' } else { 'first' }) + ' / ' + $(if ($f.Count -gt 2) { $f[2] } else { '' }))
    $prevSaiki = $true; $kietaSince = $false
  }
}
$now = Get-Date
$L = @(
  ('# w2025 kazoe: restarts in the ' + $Hours + ' h after the install'),
  '',
  ('- from ' + $kara.ToString($fmt) + ' to ' + $made.ToString($fmt) + ' (counted at ' + $now.ToString($fmt) + $(if ($now -lt $made) { ', NOT the whole span yet' } else { '' }) + ')'),
  ('- restarts: ' + $sai),
  ('- idle second restarts (want 0): ' + $muda),
  ('- once marks removed by a paper (kieta): ' + $kie),
  ''
) + $list
$st = $now.ToString('yyyyMMdd-HHmmss')
$md = Join-Path $wd ('kazoe-' + $st + '.md')
[IO.File]::WriteAllText($md, (($L -join "`n") + "`n"), $U8)
Write-Output ($L -join "`n")
if (-not $NoPut) {
  $dest = 'kekka/w2025-kazoe-' + $st + '.md'
  if ($env:W2025_FAKE_PUT) { $p = Join-Path $env:W2025_FAKE_PUT ($dest -replace '/', '\'); New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p) | Out-Null; Copy-Item -LiteralPath $md -Destination $p; Write-Output ('put (fake) ' + $dest) }
  else {
    $body = @{ message = 'w2025 kazoe'; branch = 'nidaime'; content = [Convert]::ToBase64String([IO.File]::ReadAllBytes($md)) } | ConvertTo-Json -Compress
    $bf = Join-Path $wd ('put-' + $PID + '.json'); [IO.File]::WriteAllText($bf, $body, $U8)
    $o = (& gh api -X PUT ('repos/kfsr148-art/koushu-state/contents/' + $dest) --input $bf 2>&1 | Out-String)
    $rc = $LASTEXITCODE; Remove-Item -LiteralPath $bf -Force -ErrorAction SilentlyContinue
    Write-Output $(if ($rc -eq 0) { 'put ' + $dest } else { 'not put (rc ' + $rc + ')' })
  }
}
