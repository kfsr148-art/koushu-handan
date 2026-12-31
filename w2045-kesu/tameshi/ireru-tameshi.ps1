# ireru-tameshi.ps1 (w2045) -- proof of ireru.ps1 in a copy home only (KEEP ASCII). The real ~/.claude is never touched.
#   powershell -NoProfile -ExecutionPolicy Bypass -File ireru-tameshi.ps1
#   Cases: ireru (want 0, all ATO) / ireru again (want 0, already in) / modosu (want 0, all MAE) / one script changed
#   by hand (want 4, all left as they were) / a new text that differs (want 5, nothing changed). Rows to kekka-ireru.tsv.
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$kesu = Split-Path -Parent $PSScriptRoot
$clone = Split-Path -Parent $kesu
$ir = Join-Path $kesu 'ireru.ps1'
$out = Join-Path $PSScriptRoot 'kekka-ireru.tsv'
$names = @('mimawari-w953.js', 'push-plan.ps1', 'tsumari-ban.js', 'heavy-beat.ps1', 'nidaime-jibun-saiki.ps1', 'after-reboot.ps1')
function Sha([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function State([string]$h) {
  return (($names | ForEach-Object {
    $p = Join-Path $h $_; $s = Sha $p
    if ($s -eq (Sha (Join-Path $kesu ('mae\' + $_)))) { 'M' } elseif ($s -eq (Sha (Join-Path $kesu ('ato\' + $_)))) { 'A' } else { 'x' }
  }) -join '')
}
function Run([string]$h, [string[]]$a) {
  $env:W2045_UTSUSHI = $h
  $null = & powershell -NoProfile -ExecutionPolicy Bypass -File $ir @a 2>&1
  $c = $LASTEXITCODE
  $env:W2045_UTSUSHI = ''
  return $c
}
$h = Join-Path $env:TEMP ('w2045-ireru-' + (Get-Date).ToString('HHmmssfff'))
New-Item -ItemType Directory -Force -Path $h | Out-Null
foreach ($n in $names) { Copy-Item -LiteralPath (Join-Path $kesu ('mae\' + $n)) -Destination (Join-Path $h $n) }
$rows = @()
$c = Run $h @('-Src', $clone);              $s = State $h; $rows += ('ireru' + "`t" + $(if ($c -eq 0 -and $s -eq 'AAAAAA') { 'ok' } else { 'NG' }) + "`texit " + $c + "`t" + $s)
$c = Run $h @('-Src', $clone);              $s = State $h; $rows += ('ireru again' + "`t" + $(if ($c -eq 0 -and $s -eq 'AAAAAA') { 'ok' } else { 'NG' }) + "`texit " + $c + "`t" + $s)
$c = Run $h @('-Modosu');                   $s = State $h; $rows += ('modosu' + "`t" + $(if ($c -eq 0 -and $s -eq 'MMMMMM') { 'ok' } else { 'NG' }) + "`texit " + $c + "`t" + $s)
[IO.File]::AppendAllText((Join-Path $h 'push-plan.ps1'), "# changed by hand`r`n")
$c = Run $h @('-Src', $clone);              $s = State $h; $rows += ('one changed' + "`t" + $(if ($c -eq 4 -and $s -eq 'MxMMMM') { 'ok' } else { 'NG' }) + "`texit " + $c + "`t" + $s)
Copy-Item -LiteralPath (Join-Path $kesu 'mae\push-plan.ps1') -Destination (Join-Path $h 'push-plan.ps1') -Force
$fs = Join-Path $env:TEMP ('w2045-src-' + (Get-Date).ToString('HHmmssfff'))
New-Item -ItemType Directory -Force -Path (Join-Path $fs 'w2045-kesu\ato') | Out-Null
foreach ($n in $names) { Copy-Item -LiteralPath (Join-Path $kesu ('ato\' + $n)) -Destination (Join-Path $fs ('w2045-kesu\ato\' + $n)) }
[IO.File]::AppendAllText((Join-Path $fs 'w2045-kesu\ato\tsumari-ban.js'), "// changed`r`n")
$c = Run $h @('-Src', $fs);                 $s = State $h; $rows += ('new text differs' + "`t" + $(if ($c -eq 5 -and $s -eq 'MMMMMM') { 'ok' } else { 'NG' }) + "`texit " + $c + "`t" + $s)
$st = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
foreach ($r in $rows) { [IO.File]::AppendAllText($out, ($st + "`t" + $r + "`r`n"), $U8); Write-Output $r }
