# ireru33.ps1 (w2022) -- put the six (w2014-jou, w2015-okure, w2016-atari, w2017-shirushi, w2018-oshimae, w2019-furui)
#   into the second machine with ONE paste. KEEP THIS FILE ASCII-ONLY (PowerShell 5.1 reads a file without BOM as ANSI).
#   What it does (nothing else):
#     1. fetch the eight files below from GitHub at -Commit into <Root>\rokutsu\ireru-tmp (or copy them from -Src <dir>),
#        and compare each SHA256 with the list; one differs -> stop (exit 5), NOTHING is changed.
#     2. node --check each .js; ireru.js miru: the five scripts it changes must be as read in w2022 (or already done),
#        and the new files must be absent (or the same); otherwise stop (exit 4), NOTHING is changed.
#     3. ireru.js ireru: back up the five old texts to <Root>\rokutsu\mae\ (wx), write each through a copy and a rename.
#        -Modosu: ireru.js modosu = the five back to the saved text (the new files are left; nothing calls them then).
#     4. write the result to <Root>\rokutsu\ireru-kekka-<time>.md and put it on koushu-state branch nidaime
#        kekka/w2022-ireru33-<time>.md (-NoPut: do not put; env W2022_FAKE_PUT=<dir>: write there instead).
#     5. only when this run changed something: start ONE hidden child (node ireru.js kazoe --matsu 30 --put) that counts,
#        30 minutes later, the notices and the misses of each of the six into kekka/w2022-kazoe30-<time>.md, and ends.
#   Never touches settings.json, hooks lists, scheduled tasks, Defender, sagyouba.ps1 or keys. Deletes nothing.
#   Proof runs only: env W2022_UTSUSHI=<a copy of .claude> stands for -Root; -KazoeFun sets the minutes of step 5.
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Commit = '',
  [string]$Src = '',
  [switch]$Modosu,
  [switch]$NoPut,
  [double]$KazoeFun = 30
)
$ErrorActionPreference = 'Stop'
if ($env:W2022_UTSUSHI) { $Root = $env:W2022_UTSUSHI }
$U8 = New-Object System.Text.UTF8Encoding($false)
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
$FILES = @(
  @('ireru.js',       'w2022-matome/ireru.js',      '5b88385a2aafab4a5e3a736793a533d0895bd0273dd2dfead9289a6aafd6442a'),
  @('kawari.json',    'w2022-matome/kawari.json',   '71bd50db40db8e9d3d5bd87142ee0e702ac5e2985e5e22e3e50a4221c24dda1c'),
  @('okure.js',       'w2015-okure/okure.js',       '468742921ac6ac4ddd282d1e20948db264706fb928ffea4268a68443bce67bca'),
  @('atari.js',       'w2016-atari/atari.js',       '7b2867e921b516bb542c343f8da3d841c181a54b803999d5e13c0d9f3e900649'),
  @('jou.js',         'w2014-jou/jou.js',           '25cb9de913c39e0127109a65cecbb60f6524ce16e9c765838aadc43423f79c83'),
  @('kazoe-okure.js', 'w2015-okure/kazoe-okure.js', '6306576ea2c9488944e8f03e44e1ba637e11d30c2adac6203814dbe47044f836'),
  @('kazoe-ban.js',   'w2017-shirushi/kazoe-ban.js','9e1b6e1c56234e57e8c6d30be97b0471bbc02f4248e1bf27703cd36781402d5c'),
  @('kazoe-furui.js', 'w2019-furui/kazoe-furui.js', '43bc894b62d3596749f44e35ae91083b0216894843161c286074742a32a1ec46')
)
$rk = Join-Path $Root 'rokutsu'
$tmp = Join-Path $rk 'ireru-tmp'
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
$changed = $false
try {
  $ndc = Get-Command node.exe -ErrorAction SilentlyContinue
  if (-not $ndc) { throw 'node.exe not found' }
  $script:nd = $ndc.Source
  if (-not (Test-Path -LiteralPath $Root)) { throw ('no Root: ' + $Root) }
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  Say ('# w2022 ireru33.ps1 ' + $(if ($Modosu) { '-Modosu' } else { 'ireru' }) + ' / ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss') + ' / commit ' + $(if ($Commit) { $Commit } else { '(none)' }) + $(if ($Src) { ' / src local' } else { '' }))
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
      if ($h -eq $x[2]) { Say ('- ok ' + $x[1] + ' ' + $h.Substring(0, 12)) } else { $bad++; Say ('- DIFFERS ' + $x[1] + ' now ' + $h.Substring(0, 12) + ' want ' + $x[2].Substring(0, [Math]::Min(12, $x[2].Length))) }
    }
    if ($bad -gt 0) { $code = 5; throw ('SHA256 differs in ' + $bad + ' file(s): nothing changed') }
    $okFiles = $true
    foreach ($x in $FILES) { if ($x[0] -like '*.js') { $r = Run-Node @('--check', (Join-Path $tmp $x[0])); if ($r.Code -ne 0) { $code = 6; throw ('node --check failed: ' + $x[0] + ' ' + $r.Out) } } }
    Say '- node --check: all ok'
    Say ''
    Say '## ireru.js ireru (it reads all first; a text not as read in w2022 -> nothing changed)'
    $na = @((Join-Path $tmp 'ireru.js'), 'ireru', '--root', $Root, '--tmp', $tmp); if ($Commit) { $na += @('--commit', $Commit) }
    $r = Run-Node $na; Say $r.Out; $code = $r.Code
    $changed = ($code -eq 0 -and $r.Out -notmatch ([regex]::Unescape('\uff08\u3082\u3046\u5165\u3063\u3066\u3044\u308b\uff09')))
  } else {
    if (-not (Test-Path -LiteralPath (Join-Path $rk 'ireru.js'))) { $code = 4; throw 'nothing to take back (no rokutsu\ireru.js)' }
    $okFiles = $true
    Say ''
    Say '## ireru.js modosu'
    $r = Run-Node @((Join-Path $rk 'ireru.js'), 'modosu', '--root', $Root); Say $r.Out; $code = $r.Code
  }
  Say ''
  Say '## after (ireru.js miru)'
  $iru = Join-Path $rk 'ireru.js'; if (-not (Test-Path -LiteralPath $iru)) { $iru = Join-Path $tmp 'ireru.js' }
  if (Test-Path -LiteralPath $iru) { $r = Run-Node @($iru, 'miru', '--root', $Root); Say $r.Out }
} catch {
  Say ('STOP: ' + ($_.Exception.Message -replace [regex]::Escape($env:USERPROFILE), '~'))
}
if ($changed -and $KazoeFun -gt 0) {
  try {
    $kz = Join-Path $rk 'ireru.js'
    $kp = Start-Process -FilePath $script:nd -ArgumentList @(('"' + $kz + '"'), 'kazoe', '--root', ('"' + $Root + '"'), '--matsu', [string]$KazoeFun, '--put') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $rk ('kazoe-' + $stamp + '.out')) -RedirectStandardError (Join-Path $rk ('kazoe-' + $stamp + '.err'))
    Say ''
    Say ('- the count at minute ' + $KazoeFun + ' started apart (pid ' + $kp.Id + '): kekka/w2022-kazoe30-<time>.md')
  } catch { Say ('- the count at minute ' + $KazoeFun + ' did not start: ' + $_.Exception.Message) }
}
Say ''
Say ('exit ' + $code)
$md = Join-Path $rk ('ireru-kekka-' + $stamp + '.md')
try {
  New-Item -ItemType Directory -Force -Path $rk | Out-Null
  $txt = (($log | ForEach-Object { $_ -replace [regex]::Escape($env:USERPROFILE), '~' }) -join "`n") + "`n"
  [IO.File]::WriteAllText($md, $txt, $U8)
  if (-not $NoPut) {
    $put = Join-Path $rk 'ireru.js'
    if (-not (Test-Path -LiteralPath $put)) { $put = ''; if ($okFiles) { $put = Join-Path $tmp 'ireru.js' } }
    if ($put -and (Test-Path -LiteralPath $put)) {
      $r = Run-Node @($put, 'put', $md, ('kekka/w2022-ireru33-' + $stamp + '.md'), 'w2022 ireru33')
      Write-Host ('put kekka/w2022-ireru33-' + $stamp + '.md: ' + $r.Out)
    } else { Write-Host ('not put (the files did not pass SHA256); the result is in ' + $md) }
  }
} catch { Write-Host ('result not written: ' + $_.Exception.Message) }
Write-Host ''
Write-Host ('ireru33: exit ' + $code + $(if ($code -eq 0) { ' (done)' } elseif ($code -eq 4) { ' (a text differs: nothing changed)' } elseif ($code -eq 5) { ' (SHA256 differs: nothing changed)' } else { '' }))
exit $code
