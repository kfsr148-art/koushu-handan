# ireru31.ps1 (w2012) -- put the five dug-out watches (w2005-wa, w2006-saikaku, w2007-akashi, w2010-kimari, w2011-nokori)
#   into the second machine with ONE paste. KEEP THIS FILE ASCII-ONLY (PowerShell 5.1 reads a file without BOM as ANSI).
#   What it does (nothing else):
#     1. fetch the nine files of the five (and itsutsu.js / ireru.js) from GitHub at -Commit into <Root>\itsutsu\ireru-tmp
#        (or copy them from -Src <a koushu-handan tree>), and compare each SHA256 with the list below; one differs -> stop.
#     2. node --check each .js; ireru.js miru: the three scripts it adds to must be as read in w2012 (or already done);
#        otherwise stop: NOTHING is changed.
#     3. copy the files to <Root>\itsutsu\ and run ireru.js ireru (-Modosu: ireru.js modosu = back to the saved text).
#     4. write the result to <Root>\itsutsu\ireru-kekka-<time>.md and put it on koushu-state branch nidaime
#        kekka/itsutsu-2012-ireta-<time>.md (itsutsu.js put; -NoPut: do not put; env ITSUTSU_FAKE_PUT=<dir>: write there).
#   Never touches settings.json, hooks lists, scheduled tasks, Defender or keys. No new resident process.
#   Proof runs only: env ITSUTSU_UTSUSHI=<a copy of .claude> stands for -Root.
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Commit = '',
  [string]$Src = '',
  [switch]$Modosu,
  [switch]$NoPut
)
$ErrorActionPreference = 'Stop'
if ($env:ITSUTSU_UTSUSHI) { $Root = $env:ITSUTSU_UTSUSHI }
$U8 = New-Object System.Text.UTF8Encoding($false)
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
$FILES = @(
  @('itsutsu.js',  'w2012-matome/itsutsu.js',  'a9be0adaa4704f68fd49813caadb37a54c1ddc9609762df13e8d4af487dbbc51'),
  @('ireru.js',    'w2012-matome/ireru.js',    '40b73f659d10a74bb805110f0a7cf8876ddecf112d74a8b781ea7b0d6a6e23ec'),
  @('machi-wa.js', 'w2005-wa/machi-wa.js',     'ec35e5be399232ac7ae32626cd7d48c3ca55d9eae6332ea6be86390c1d54cf05'),
  @('saikaku.js',  'w2006-saikaku/saikaku.js', '2b78d1b3c48e5517c2b398a079dc0f56a520f6646d874732f641d7151527d4fc'),
  @('kime.json',   'w2006-saikaku/kime.json',  '95674b627eada1e6bdbb676edd856aeb2cb673f592b0b165ea6486b2d090d71d'),
  @('kensan.js',   'w2006-saikaku/kensan.js',  '93f1d020f73ae40f6fe1d1c306d22576f4af63ada1625ff9c9f3cbc818b7b4b5'),
  @('akashi.js',   'w2007-akashi/akashi.js',   '9cea8e1b03ed664011c57d7ad50d241ce27bfaa4a7366980ed5fb9fab111f741'),
  @('kimari.js',   'w2010-kimari/kimari.js',   'ad6cadd2a4cfd6b9f029fcaea7a314a28f837fa4b61d0d77bc2cd730e8c1d6a0'),
  @('nokori.js',   'w2011-nokori/nokori.js',   '5c8569fa1325e6f671d79c4389dac5ae6bfda5dce99f6535e558ea8993138bd6')
)
$it = Join-Path $Root 'itsutsu'
$tmp = Join-Path $it 'ireru-tmp'
$stamp = (Get-Date).ToString('yyyyMMdd-HHmmss-fff')
$log = New-Object System.Collections.Generic.List[string]
function Say([string]$s) { $log.Add($s); Write-Host $s }
function Run-Node([string[]]$a) {
  $o = Join-Path $tmp ('node-out-' + $PID + '.txt'); $e = Join-Path $tmp ('node-err-' + $PID + '.txt')
  $q = @($a | ForEach-Object { if ($_ -match '[ "]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } })
  $p = Start-Process -FilePath $script:nd -ArgumentList $q -NoNewWindow -Wait -PassThru -RedirectStandardOutput $o -RedirectStandardError $e
  $t = ''; try { $t = [IO.File]::ReadAllText($o, $U8) + [IO.File]::ReadAllText($e, $U8) } catch {}
  return @{ Code = $p.ExitCode; Out = $t.TrimEnd() }
}
$code = 1
$okFiles = $false
try {
  $ndc = Get-Command node.exe -ErrorAction SilentlyContinue
  if (-not $ndc) { throw 'node.exe not found' }
  $script:nd = $ndc.Source
  if (-not (Test-Path -LiteralPath $Root)) { throw ('no Root: ' + $Root) }
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  Say ('# w2012 ireru31.ps1 ' + $(if ($Modosu) { '-Modosu' } else { 'ireru' }) + ' / ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss') + ' / commit ' + $(if ($Commit) { $Commit } else { '(none)' }) + $(if ($Src) { ' / src local' } else { '' }))
  if (-not $Modosu) {
    if (-not $Src -and -not $Commit) { throw 'give -Commit (or -Src)' }
    Say ''
    Say '## SHA256'
    $bad = 0
    foreach ($x in $FILES) {
      $d = Join-Path $tmp $x[0]
      if ($Src) { Copy-Item -LiteralPath (Join-Path $Src ($x[1] -replace '/', '\')) -Destination $d -Force }
      else { Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Commit + '/' + $x[1]) -OutFile $d -UseBasicParsing }
      $h = (Get-FileHash -LiteralPath $d -Algorithm SHA256).Hash.ToLower()
      if ($h -eq $x[2]) { Say ('- ok ' + $x[1] + ' ' + $h.Substring(0, 12)) } else { $bad++; Say ('- DIFFERS ' + $x[1] + ' now ' + $h.Substring(0, 12) + ' want ' + $x[2].Substring(0, 12)) }
    }
    if ($bad -gt 0) { $code = 5; throw ('SHA256 differs in ' + $bad + ' file(s): nothing changed') }
    $okFiles = $true
    foreach ($x in $FILES) { if ($x[0] -like '*.js') { $r = Run-Node @('--check', (Join-Path $tmp $x[0])); if ($r.Code -ne 0) { $code = 6; throw ('node --check failed: ' + $x[0] + ' ' + $r.Out) } } }
    Say '- node --check: all ok'
    Say ''
    Say '## before (ireru.js miru)'
    $r = Run-Node @((Join-Path $tmp 'ireru.js'), 'miru', '--root', $Root); Say $r.Out
    if ($r.Out -match '\t(chigau|nai)\t') { $code = 4; throw 'a script is not as read in w2012: nothing changed' }
    foreach ($x in $FILES) { Copy-Item -LiteralPath (Join-Path $tmp $x[0]) -Destination (Join-Path $it $x[0]) -Force }
    Say ('- copied ' + $FILES.Count + ' files to itsutsu\')
    Say ''
    Say '## ireru.js ireru'
    $na = @((Join-Path $it 'ireru.js'), 'ireru', '--root', $Root); if ($Commit) { $na += @('--commit', $Commit) }
    $r = Run-Node $na; Say $r.Out; $code = $r.Code
  } else {
    if (-not (Test-Path -LiteralPath (Join-Path $it 'ireru.js'))) { $code = 4; throw 'nothing to take back (no itsutsu\ireru.js)' }
    $okFiles = $true
    Say ''
    Say '## ireru.js modosu'
    $r = Run-Node @((Join-Path $it 'ireru.js'), 'modosu', '--root', $Root); Say $r.Out; $code = $r.Code
  }
  Say ''
  Say '## after (ireru.js miru)'
  $iru = Join-Path $it 'ireru.js'; if (-not (Test-Path -LiteralPath $iru)) { $iru = Join-Path $tmp 'ireru.js' }
  $r = Run-Node @($iru, 'miru', '--root', $Root); Say $r.Out
} catch {
  Say ('STOP: ' + ($_.Exception.Message -replace [regex]::Escape($env:USERPROFILE), '~'))
}
Say ''
Say ('exit ' + $code)
$md = Join-Path $it ('ireru-kekka-' + $stamp + '.md')
try {
  New-Item -ItemType Directory -Force -Path $it | Out-Null
  $txt = (($log | ForEach-Object { $_ -replace [regex]::Escape($env:USERPROFILE), '~' }) -join "`n") + "`n"
  [IO.File]::WriteAllText($md, $txt, $U8)
  if (-not $NoPut) {
    $put = Join-Path $it 'itsutsu.js'
    if (-not $okFiles -or -not (Test-Path -LiteralPath $put)) { $put = Join-Path $tmp 'itsutsu.js'; if (-not $okFiles) { $put = '' } }
    if ($put -and (Test-Path -LiteralPath $put)) {
      $r = Run-Node @($put, 'put', $md, ('kekka/itsutsu-2012-ireta-' + $stamp + '.md'), 'itsutsu ireru31')
      Write-Host ('put kekka/itsutsu-2012-ireta-' + $stamp + '.md: ' + $r.Out)
    } else { Write-Host ('not put (the files did not pass SHA256); the result is in ' + $md) }
  }
} catch { Write-Host ('result not written: ' + $_.Exception.Message) }
exit $code
