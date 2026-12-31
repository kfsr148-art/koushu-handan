# ireru.ps1 (w2025, w2031, w2033) -- put the new nidaime-jibun-saiki.ps1 into the second machine with ONE paste (KEEP ASCII).
#   What it does (nothing else):
#     1. fetch nidaime-jibun-saiki.ps1 and kazoe.ps1 from GitHub at -Commit into <Root>\w2025-saiki\tmp (or copy them
#        from -Src <dir>), compare each SHA256 with the list below; one differs -> stop (exit 5), NOTHING is changed.
#     2. both must parse as PowerShell (else exit 6). The script now at <Root>\nidaime-jibun-saiki.ps1 must be the
#        one read in w2025 (SHA256 MAE) or already the new one (NEW); otherwise stop (exit 4), NOTHING is changed.
#     3. keep the old text in <Root>\w2025-saiki\mae\nidaime-jibun-saiki.ps1.<time> (the old text = MAE), write the new
#        one through <Root>\nidaime-jibun-saiki.ps1.w2025-new and a replace, read it back (SHA256 NEW), and put kazoe.ps1
#        and ireta.txt (the install time) in <Root>\w2025-saiki. The every-minute task is not touched: its next run
#        reads the new text. -Modosu: the old text back from the newest kept copy (only when the script is NEW now).
#     4. write the result to <Root>\w2025-saiki\ireru-kekka-<time>.md and put it on koushu-state branch nidaime as
#        kekka/w2025-ireru-<time>.md (-NoPut: not put; env W2025_FAKE_PUT=<dir>: written there instead).
#   Never restarts, never touches settings.json, hooks, scheduled tasks, Defender or keys. Deletes nothing it did not make.
#   Proof runs only: env W2025_UTSUSHI=<a copy home> stands for -Root.
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Commit = '',
  [string]$Src = '',
  [switch]$Modosu,
  [switch]$NoPut
)
$ErrorActionPreference = 'Stop'
if ($env:W2025_UTSUSHI) { $Root = $env:W2025_UTSUSHI }
$U8 = New-Object System.Text.UTF8Encoding($false)
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
# w2033: MAE = the w2031 text (put in by paper 2031), NEW = the w2033 text (no rest condition; a paper that comes
#   pushes the 30 min only as the first one after a restart)
$MAE = '3e600020574977779ab4653b949f2091a3caab48c8bd99d7707a0f3b7dd89e78'
$NEW = 'eddc168a013777765c653914a6d04121757eaf45d3eb03e8132789da94441174'
$FILES = @(
  @('nidaime-jibun-saiki.ps1', 'w2025-saiki/nidaime-jibun-saiki.ps1', $NEW),
  @('kazoe.ps1',               'w2025-saiki/kazoe.ps1',               '804fae00874eb3deb450ed9ad01353423f4dc2af9ac1f61b5243ba3c7557fa09')
)
$wd = Join-Path $Root 'w2025-saiki'
$tmp = Join-Path $wd 'tmp'
$maeD = Join-Path $wd 'mae'
$dst = Join-Path $Root 'nidaime-jibun-saiki.ps1'
$stamp = (Get-Date).ToString('yyyyMMdd-HHmmss-fff')
$log = New-Object System.Collections.Generic.List[string]
function Say([string]$s) { $log.Add($s); Write-Host $s }
function Sha([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function Parses([string]$p) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return (@($e).Count -eq 0) }
function Tail3 { $lf = Join-Path $Root 'nidaime-jibun-saiki.log'; if (Test-Path -LiteralPath $lf) { foreach ($x in @(Get-Content -LiteralPath $lf -Encoding UTF8 -Tail 3)) { Say ('    ' + $x) } } else { Say '    (no log)' } }
$code = 1
try {
  if (-not (Test-Path -LiteralPath $Root)) { throw ('no Root: ' + $Root) }
  foreach ($d in $wd, $tmp, $maeD) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
  Say ('# w2025 ireru.ps1 ' + $(if ($Modosu) { '-Modosu' } else { 'ireru' }) + ' / ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss') + ' / commit ' + $(if ($Commit) { $Commit } else { '(none)' }) + $(if ($Src) { ' / src local' } else { '' }))
  Say ''
  Say '## before'
  $now0 = ''; if (Test-Path -LiteralPath $dst) { $now0 = Sha $dst }
  Say ('- nidaime-jibun-saiki.ps1 now ' + $(if ($now0) { $now0.Substring(0, 12) } else { '(none)' }) + $(if ($now0 -eq $MAE) { ' = MAE (as read in w2025)' } elseif ($now0 -eq $NEW) { ' = NEW (already in)' } else { ' = neither' }))
  $dn = Join-Path $Root 'nidaime-jibun-saiki-done.txt'
  Say ('- once mark nidaime-jibun-saiki-done.txt: ' + $(if (Test-Path -LiteralPath $dn) { "'" + ([IO.File]::ReadAllText($dn)).Trim() + "'" } else { '(none)' }))
  Say '- last 3 rows of nidaime-jibun-saiki.log:'; Tail3
  if (-not $Modosu) {
    if (-not $Src -and -not $Commit) { throw 'give -Commit (or -Src)' }
    Say ''
    Say '## SHA256'
    $bad = 0
    foreach ($x in $FILES) {
      $d = Join-Path $tmp $x[0]
      if ($Src) { Copy-Item -LiteralPath (Join-Path $Src ($x[1] -replace '/', '\')) -Destination $d -Force }
      else { Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $x[1]) -OutFile $d -UseBasicParsing }
      $h = Sha $d
      if ($h -eq $x[2]) { Say ('- ok ' + $x[1] + ' ' + $h.Substring(0, 12)) } else { $bad++; Say ('- DIFFERS ' + $x[1] + ' now ' + $h.Substring(0, 12) + ' want ' + $x[2].Substring(0, [Math]::Min(12, $x[2].Length))) }
    }
    if ($bad -gt 0) { $code = 5; throw ('SHA256 differs in ' + $bad + ' file(s): nothing changed') }
    foreach ($x in $FILES) { if (-not (Parses (Join-Path $tmp $x[0]))) { $code = 6; throw ('does not parse: ' + $x[0]) } }
    Say '- parse: both ok'
    Say ''
    Say '## ireru'
    if ($now0 -eq $NEW) { Say '- already in: nothing changed'; $code = 0 }
    elseif ($now0 -ne $MAE) { $code = 4; throw 'the script now is not the one read in w2025: nothing changed' }
    else {
      $keep = Join-Path $maeD ('nidaime-jibun-saiki.ps1.' + $stamp)
      Copy-Item -LiteralPath $dst -Destination $keep
      if ((Sha $keep) -ne $MAE) { $code = 7; throw 'the kept copy differs: nothing changed' }
      Say ('- old text kept: w2025-saiki\mae\nidaime-jibun-saiki.ps1.' + $stamp + ' (' + $MAE.Substring(0, 12) + ')')
      $nw = $dst + '.w2025-new'
      Copy-Item -LiteralPath (Join-Path $tmp 'nidaime-jibun-saiki.ps1') -Destination $nw -Force
      [IO.File]::Replace($nw, $dst, (Join-Path $tmp ("replaced-" + $stamp + ".ps1")))
      $h2 = Sha $dst
      if ($h2 -ne $NEW) { Copy-Item -LiteralPath $keep -Destination $dst -Force; $code = 8; throw ('read back ' + $h2.Substring(0, 12) + ' is not NEW: the old text was put back') }
      Say ('- nidaime-jibun-saiki.ps1 is NEW now (' + $NEW.Substring(0, 12) + ')')
      $code = 0
    }
    if ($code -eq 0) {
      Copy-Item -LiteralPath (Join-Path $tmp 'kazoe.ps1') -Destination (Join-Path $wd 'kazoe.ps1') -Force
      $it = Join-Path $wd 'ireta.txt'
      if (-not (Test-Path -LiteralPath $it)) { [IO.File]::WriteAllText($it, (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'), $U8) }
      Say ('- kazoe.ps1 and ireta.txt (' + ([IO.File]::ReadAllText($it)).Trim() + ') in w2025-saiki')
    }
  } else {
    Say ''
    Say '## modosu'
    if ($now0 -ne $NEW) { $code = 4; throw 'the script now is not NEW: nothing to take back' }
    $k = @(Get-ChildItem -LiteralPath $maeD -Filter 'nidaime-jibun-saiki.ps1.*' -File | Sort-Object Name | Select-Object -Last 1)
    if (-not $k.Count -or (Sha $k[0].FullName) -ne $MAE) { $code = 4; throw 'no kept copy with MAE: nothing changed' }
    $nw = $dst + '.w2025-new'
    Copy-Item -LiteralPath $k[0].FullName -Destination $nw -Force
    [IO.File]::Replace($nw, $dst, (Join-Path $tmp ("replaced-" + $stamp + ".ps1")))
    if ((Sha $dst) -ne $MAE) { $code = 8; throw 'read back is not MAE' }
    Say ('- the old text is back (' + $MAE.Substring(0, 12) + ', from ' + $k[0].Name + ')')
    $code = 0
  }
  Say ''
  Say '## after'
  Say ('- nidaime-jibun-saiki.ps1 ' + (Sha $dst).Substring(0, 12))
} catch {
  Say ('STOP: ' + ($_.Exception.Message -replace [regex]::Escape($env:USERPROFILE), '~'))
}
Say ''
Say ('exit ' + $code)
try {
  $md = Join-Path $wd ('ireru-kekka-' + $stamp + '.md')
  $txt = (($log | ForEach-Object { $_ -replace [regex]::Escape($env:USERPROFILE), '~' }) -join "`n") + "`n"
  [IO.File]::WriteAllText($md, $txt, $U8)
  if (-not $NoPut) {
    $dest = 'kekka/w2025-ireru-' + $stamp + '.md'
    if ($env:W2025_FAKE_PUT) {
      $p = Join-Path $env:W2025_FAKE_PUT ($dest -replace '/', '\'); New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p) | Out-Null; Copy-Item -LiteralPath $md -Destination $p
      Write-Host ('put (fake) ' + $dest)
    } else {
      $body = @{ message = 'w2025 ireru'; branch = 'nidaime'; content = [Convert]::ToBase64String([IO.File]::ReadAllBytes($md)) } | ConvertTo-Json -Compress
      $bf = Join-Path $tmp ('put-' + $PID + '.json'); [IO.File]::WriteAllText($bf, $body, $U8)
      $ErrorActionPreference = 'Continue'
      $null = (& gh api -X PUT ('repos/kfsr148-art/koushu-state/contents/' + $dest) --input $bf 2>&1 | Out-String)
      $rc = $LASTEXITCODE; Remove-Item -LiteralPath $bf -Force -ErrorAction SilentlyContinue
      Write-Host $(if ($rc -eq 0) { 'put ' + $dest } else { 'not put (gh rc ' + $rc + '); the result is in ' + ($md -replace [regex]::Escape($env:USERPROFILE), '~') })
    }
  }
} catch { Write-Host ('result not written: ' + $_.Exception.Message) }
Write-Host ''
Write-Host ('w2025 ireru: exit ' + $code + $(if ($code -eq 0) { ' (done)' } elseif ($code -eq 4) { ' (the script differs: nothing changed)' } elseif ($code -eq 5) { ' (SHA256 differs: nothing changed)' } else { '' }))
exit $code
