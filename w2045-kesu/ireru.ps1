# ireru.ps1 (w2045) -- put the six scripts of paper 2045 (conditions the owner did not say, taken off) into the second
#   machine with ONE paste (KEEP ASCII).
#   What it does (nothing else):
#     1. fetch the six new texts from GitHub at -Ref (or copy them from -Src <clone dir>) into <Root>\w2045-kesu\tmp,
#        compare each SHA256 with ATO below; one differs -> stop (exit 5), NOTHING is changed.
#     2. each must pass its check (.ps1: the PowerShell parser, .js: node --check), else exit 6, NOTHING is changed.
#     3. each script now in <Root> must be MAE (as read in w2045) or already ATO; one is neither -> stop (exit 4),
#        NOTHING is changed.
#     4. for each MAE one: keep the old text in <Root>\w2045-kesu\mae\<name>.<time>, write the new one through
#        <name>.w2045-new and a replace, read it back (SHA256 ATO; if not, the old text is put back: exit 8).
#        -Modosu: the old texts back from the newest kept copies (only for scripts that are ATO now).
#     5. write the result to <Root>\w2045-kesu\ireru-kekka-<time>.md.
#   Never restarts, never touches settings.json, hooks, scheduled tasks, Defender or keys. Deletes nothing it did not make.
#   Proof runs only: env W2045_UTSUSHI=<a copy home> stands for -Root.
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Ref = '',
  [string]$Src = '',
  [switch]$Modosu
)
$ErrorActionPreference = 'Stop'
if ($env:W2045_UTSUSHI) { $Root = $env:W2045_UTSUSHI }
$U8 = New-Object System.Text.UTF8Encoding($false)
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
# name, MAE (the text read in w2045 on the second machine), ATO (the w2045 text in w2045-kesu/ato)
$FILES = @(
  @('mimawari-w953.js',        'fc6f58d789419e6e00a88b7525e20d52b2712672082f42522c934a88a465932d', '2646e0e6c0d4bb7f5805adefa0eeb1acb8a3c87c0782ea4580c0ccb79bb5c4fe'),
  @('push-plan.ps1',           '2244f9da74f98c807b93f2c41b6c80c66213f5f330c1dd2b608cc628c58507d2', '349f4367fbc44ab719ebf04b8fb5456f1f07aeb1f29a879f7ef5982d10931b36'),
  @('tsumari-ban.js',          '9a0d42efa67a5c7c53ca9d6ddc3da711678d6c642708cdf61d3417bae91c0809', 'e28c1acfec458ed6591ca2dd2a01d376f0b71b1d453e66630106768827d6fd30'),
  @('heavy-beat.ps1',          '08e276bf2f87f5234a80ba00fd04c60e65e1d2deb1a8e8d516c1ae0b1a66f185', '716ceef83811d0fa767862cddd1fa4a9afb8b011cdf5c1dfa360b15f931d8692'),
  @('nidaime-jibun-saiki.ps1', '4c9080313a3b17227da8aa3ec4ddb860e040636129a4a426864f501e7e60063d', '0a706bb506fbbc70302f380fbe5df95f8eb5757b5c156b96dd9f4ec975f1a074'),
  @('after-reboot.ps1',        'e3df2663db6abe0bed5dd9c0616337952859a95b09b4ff574905aeb779be8c81', 'e7950c2631cc95a924c94b9cf76c53a078da29d0eb3c0c67d40dae095cf52d23')
)
$wd = Join-Path $Root 'w2045-kesu'
$tmp = Join-Path $wd 'tmp'
$maeD = Join-Path $wd 'mae'
$stamp = (Get-Date).ToString('yyyyMMdd-HHmmss-fff')
$log = New-Object System.Collections.Generic.List[string]
function Say([string]$s) { $log.Add($s); Write-Host $s }
function Sha([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function Checks([string]$p) {
  if ($p -like '*.ps1') { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return (@($e).Count -eq 0) }
  $ErrorActionPreference = 'Continue'
  $null = (& node --check $p 2>&1 | Out-String)
  return ($LASTEXITCODE -eq 0)
}
function Kind([string]$h, $x) { if (-not $h) { return '(none)' } elseif ($h -eq $x[1]) { return 'MAE' } elseif ($h -eq $x[2]) { return 'ATO' } else { return 'neither' } }
$code = 1
try {
  if (-not (Test-Path -LiteralPath $Root)) { throw ('no Root: ' + $Root) }
  foreach ($d in $wd, $tmp, $maeD) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
  Say ('# w2045 ireru.ps1 ' + $(if ($Modosu) { '-Modosu' } else { 'ireru' }) + ' / ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss') + ' / ref ' + $(if ($Ref) { $Ref } else { '(none)' }) + $(if ($Src) { ' / src local' } else { '' }))
  Say ''
  Say '## before'
  $now0 = @{}
  foreach ($x in $FILES) {
    $p = Join-Path $Root $x[0]; $h = ''; if (Test-Path -LiteralPath $p) { $h = Sha $p }
    $now0[$x[0]] = $h
    Say ('- ' + $x[0] + ' ' + $(if ($h) { $h.Substring(0, 12) } else { '' }) + ' = ' + (Kind $h $x))
  }
  if (-not $Modosu) {
    if (-not $Src -and -not $Ref) { throw 'give -Ref (or -Src)' }
    Say ''
    Say '## SHA256 and checks'
    $bad = 0
    foreach ($x in $FILES) {
      $d = Join-Path $tmp $x[0]
      if ($Src) { Copy-Item -LiteralPath (Join-Path $Src ('w2045-kesu\ato\' + $x[0])) -Destination $d -Force }
      else { Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Ref + '/w2045-kesu/ato/' + $x[0]) -OutFile $d -UseBasicParsing }
      $h = Sha $d
      if ($h -eq $x[2]) { Say ('- ok ' + $x[0] + ' ' + $h.Substring(0, 12)) } else { $bad++; Say ('- DIFFERS ' + $x[0] + ' now ' + $h.Substring(0, 12) + ' want ' + $x[2].Substring(0, 12)) }
    }
    if ($bad -gt 0) { $code = 5; throw ('SHA256 differs in ' + $bad + ' file(s): nothing changed') }
    foreach ($x in $FILES) { if (-not (Checks (Join-Path $tmp $x[0]))) { $code = 6; throw ('does not pass its check: ' + $x[0]) } }
    Say '- checks: all six ok'
    $ne = @($FILES | Where-Object { (Kind $now0[$_[0]] $_) -ne 'MAE' -and (Kind $now0[$_[0]] $_) -ne 'ATO' })
    if ($ne.Count) { $code = 4; throw ('not as read in w2045: ' + (($ne | ForEach-Object { $_[0] }) -join ', ') + ': nothing changed') }
    Say ''
    Say '## ireru'
    $done = @()
    foreach ($x in $FILES) {
      $dst = Join-Path $Root $x[0]
      if ((Kind $now0[$x[0]] $x) -eq 'ATO') { Say ('- ' + $x[0] + ' already in'); continue }
      $keep = Join-Path $maeD ($x[0] + '.' + $stamp)
      Copy-Item -LiteralPath $dst -Destination $keep
      if ((Sha $keep) -ne $x[1]) { $code = 7; throw ('the kept copy of ' + $x[0] + ' differs: stopped here') }
      $nw = $dst + '.w2045-new'
      Copy-Item -LiteralPath (Join-Path $tmp $x[0]) -Destination $nw -Force
      [IO.File]::Replace($nw, $dst, (Join-Path $tmp ('replaced-' + $stamp + '-' + $x[0])))
      $h2 = Sha $dst
      if ($h2 -ne $x[2]) { Copy-Item -LiteralPath $keep -Destination $dst -Force; $code = 8; throw ('read back of ' + $x[0] + ' is ' + $h2.Substring(0, 12) + ', not ATO: its old text was put back') }
      Say ('- ' + $x[0] + ' is ATO now (old text kept: w2045-kesu\mae\' + $x[0] + '.' + $stamp + ')')
      $done += $x[0]
    }
    $it = Join-Path $wd 'ireta.txt'
    if ($done.Count -and -not (Test-Path -LiteralPath $it)) { [IO.File]::WriteAllText($it, (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'), $U8) }
    $code = 0
  } else {
    Say ''
    Say '## modosu'
    foreach ($x in $FILES) {
      $dst = Join-Path $Root $x[0]
      if ((Kind $now0[$x[0]] $x) -ne 'ATO') { Say ('- ' + $x[0] + ' is not ATO: left as it is'); continue }
      $k = @(Get-ChildItem -LiteralPath $maeD -Filter ($x[0] + '.*') -File | Sort-Object Name | Select-Object -Last 1)
      if (-not $k.Count -or (Sha $k[0].FullName) -ne $x[1]) { Say ('- ' + $x[0] + ': no kept copy with MAE, left as it is'); continue }
      $nw = $dst + '.w2045-new'
      Copy-Item -LiteralPath $k[0].FullName -Destination $nw -Force
      [IO.File]::Replace($nw, $dst, (Join-Path $tmp ('replaced-' + $stamp + '-' + $x[0])))
      if ((Sha $dst) -ne $x[1]) { $code = 8; throw ('read back of ' + $x[0] + ' is not MAE') }
      Say ('- ' + $x[0] + ' old text back (from ' + $k[0].Name + ')')
    }
    $code = 0
  }
  Say ''
  Say '## after'
  foreach ($x in $FILES) { $p = Join-Path $Root $x[0]; $h = ''; if (Test-Path -LiteralPath $p) { $h = Sha $p }; Say ('- ' + $x[0] + ' ' + $(if ($h) { $h.Substring(0, 12) } else { '' }) + ' = ' + (Kind $h $x)) }
} catch {
  Say ('STOP: ' + ($_.Exception.Message -replace [regex]::Escape($env:USERPROFILE), '~'))
}
Say ''
Say ('exit ' + $code)
try {
  $md = Join-Path $wd ('ireru-kekka-' + $stamp + '.md')
  [IO.File]::WriteAllText($md, ((($log | ForEach-Object { $_ -replace [regex]::Escape($env:USERPROFILE), '~' }) -join "`n") + "`n"), $U8)
  Write-Host ('result: ' + ($md -replace [regex]::Escape($env:USERPROFILE), '~'))
} catch { Write-Host ('result not written: ' + $_.Exception.Message) }
Write-Host ''
Write-Host ('w2045 ireru: exit ' + $code + $(if ($code -eq 0) { ' (done)' } elseif ($code -eq 4) { ' (a script differs: nothing changed)' } elseif ($code -eq 5) { ' (SHA256 differs: nothing changed)' } else { '' }))
exit $code
