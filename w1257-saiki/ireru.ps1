# ireru.ps1 (w1257) -- put jibun-saiki.ps1 (the one restart text of both machines) into THIS machine (KEEP ASCII).
#   First machine:  powershell -NoProfile -ExecutionPolicy Bypass -File ireru.ps1 -Ref main -Na jibun-saiki.ps1
#   Second machine: powershell -NoProfile -ExecutionPolicy Bypass -File ireru.ps1 -Ref main -Na nidaime-jibun-saiki.ps1
#   What it does (nothing else):
#     1. fetch w1257-saiki/jibun-saiki.ps1 from GitHub at -Ref (or copy it from -Src <clone dir>) into
#        <Root>\w1257-saiki\tmp; its SHA256 must be ATO below (else exit 5) and it must pass the PowerShell parser
#        (else exit 6). NOTHING is changed before both are ok.
#     2. <Root>\<Na> must be there (the task runs it; else exit 4, nothing changed). If it is ATO already: done.
#     3. keep its text in <Root>\w1257-saiki\mae\<Na>.<time>; the marks of the old text (<Me>-done.txt,
#        <Me>-ugoki.txt, <Me>-kita.txt) that are not in the form of the new text are MOVED (not deleted) beside it
#        (a mark the new text cannot read would stop it for good).
#     4. write the new text through <Na>.w1257-new and a replace, read it back (SHA256 ATO; if not, the old text is
#        put back: exit 8).
#     5. write the result to <Root>\w1257-saiki\ireru-kekka-<time>.md.
#     -Modosu: the old text back from the newest kept copy (only when <Na> is ATO now).
#   Never restarts, never touches settings.json, hooks, scheduled tasks, Defender or keys. Deletes nothing.
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Ref = '',
  [string]$Src = '',
  [string]$Na = '',
  [switch]$Modosu
)
$ErrorActionPreference = 'Stop'
$ATO = 'ebaf1fa882d6c8bf5c4dc809056da4304eb227855ff95ff8d942b74c9f05f36c'
$U8 = New-Object System.Text.UTF8Encoding($false)
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
$wd = Join-Path $Root 'w1257-saiki'
$tmp = Join-Path $wd 'tmp'
$maeD = Join-Path $wd 'mae'
$stamp = (Get-Date).ToString('yyyyMMdd-HHmmss-fff')
$log = New-Object System.Collections.Generic.List[string]
function Say([string]$s) { $log.Add($s); Write-Host $s }
function Sha([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function Short([string]$p) { if (Test-Path -LiteralPath $p) { return (Sha $p).Substring(0, 12) } else { return '(none)' } }
$code = 1
try {
  if ($Na -ne 'jibun-saiki.ps1' -and $Na -ne 'nidaime-jibun-saiki.ps1') { throw 'give -Na jibun-saiki.ps1 (first machine) or -Na nidaime-jibun-saiki.ps1 (second machine)' }
  if (-not (Test-Path -LiteralPath $Root)) { throw ('no Root: ' + $Root) }
  foreach ($d in $wd, $tmp, $maeD) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
  $dst = Join-Path $Root $Na
  $me = [IO.Path]::GetFileNameWithoutExtension($Na)
  Say ('# w1257 ireru.ps1 ' + $(if ($Modosu) { '-Modosu' } else { 'ireru' }) + ' / ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss') + ' / ' + $Na + ' / ref ' + $(if ($Ref) { $Ref } else { '(none)' }) + $(if ($Src) { ' / src local' } else { '' }))
  Say ('- before: ' + $Na + ' ' + (Short $dst) + $(if ((Test-Path -LiteralPath $dst) -and (Sha $dst) -eq $ATO) { ' = ATO' } else { '' }))
  if (-not $Modosu) {
    if (-not $Src -and -not $Ref) { throw 'give -Ref (or -Src)' }
    $nf = Join-Path $tmp 'jibun-saiki.ps1'
    if ($Src) { Copy-Item -LiteralPath (Join-Path $Src 'w1257-saiki\jibun-saiki.ps1') -Destination $nf -Force }
    else { Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $Ref + '/w1257-saiki/jibun-saiki.ps1') -OutFile $nf -UseBasicParsing }
    $h = Sha $nf
    if ($h -ne $ATO) { $code = 5; throw ('SHA256 of the new text is ' + $h.Substring(0, 12) + ', not ' + $ATO.Substring(0, 12) + ': nothing changed') }
    $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($nf, [ref]$t, [ref]$e)
    if (@($e).Count) { $code = 6; throw 'the new text does not pass the parser: nothing changed' }
    Say ('- new text ok: SHA256 ' + $h.Substring(0, 12) + ', parser errors 0')
    if (-not (Test-Path -LiteralPath $dst)) { $code = 4; throw ($Na + ' is not there: nothing changed') }
    if ((Sha $dst) -eq $ATO) { Say ('- ' + $Na + ' is ATO already: nothing to do'); $code = 0 }
    else {
      $keep = Join-Path $maeD ($Na + '.' + $stamp)
      Copy-Item -LiteralPath $dst -Destination $keep
      if ((Sha $keep) -ne (Sha $dst)) { $code = 7; throw 'the kept copy differs: stopped here, nothing changed' }
      Say ('- old text kept: w1257-saiki\mae\' + $Na + '.' + $stamp)
      foreach ($mk in @(@('-done.txt', '^[0-9]*$'), @('-ugoki.txt', '^[0-9]*$'), @('-kita.txt', '^([^\t\r\n]+\t[0-9]+(\r?\n|$))*$'))) {
        $mp = Join-Path $Root ($me + $mk[0])
        if (-not (Test-Path -LiteralPath $mp)) { continue }
        $mt = [IO.File]::ReadAllText($mp)
        $fits = $mt -match $mk[1]; if ($mk[0] -ne '-kita.txt') { $fits = $mt.Trim() -match $mk[1] }
        if ($fits) { Say ('- mark ' + $me + $mk[0] + ' fits the new text: left'); continue }
        Move-Item -LiteralPath $mp -Destination (Join-Path $maeD ($me + $mk[0] + '.' + $stamp))
        Say ('- mark ' + $me + $mk[0] + ' not in the new form: moved to w1257-saiki\mae\' + $me + $mk[0] + '.' + $stamp)
      }
      $nw = $dst + '.w1257-new'
      Copy-Item -LiteralPath $nf -Destination $nw -Force
      [IO.File]::Replace($nw, $dst, (Join-Path $tmp ('replaced-' + $stamp + '-' + $Na)))
      $h2 = Sha $dst
      if ($h2 -ne $ATO) { Copy-Item -LiteralPath $keep -Destination $dst -Force; $code = 8; throw ('read back is ' + $h2.Substring(0, 12) + ', not ATO: the old text was put back') }
      Say ('- ' + $Na + ' is ATO now')
      $code = 0
    }
  } else {
    if (-not (Test-Path -LiteralPath $dst) -or (Sha $dst) -ne $ATO) { Say ('- ' + $Na + ' is not ATO: left as it is'); $code = 0 }
    else {
      $k = @(Get-ChildItem -LiteralPath $maeD -Filter ($Na + '.*') -File | Sort-Object Name | Select-Object -Last 1)
      if (-not $k.Count) { $code = 4; throw 'no kept copy: left as it is' }
      $nw = $dst + '.w1257-new'
      Copy-Item -LiteralPath $k[0].FullName -Destination $nw -Force
      $want = Sha $k[0].FullName
      [IO.File]::Replace($nw, $dst, (Join-Path $tmp ('replaced-' + $stamp + '-' + $Na)))
      if ((Sha $dst) -ne $want) { $code = 8; throw 'read back is not the kept copy' }
      Say ('- old text back (from ' + $k[0].Name + ')')
      $code = 0
    }
  }
  Say ('- after: ' + $Na + ' ' + (Short $dst) + $(if ((Sha $dst) -eq $ATO) { ' = ATO' } else { '' }))
} catch {
  Say ('STOP: ' + ($_.Exception.Message -replace [regex]::Escape($env:USERPROFILE), '~'))
}
Say ('exit ' + $code)
try {
  $md = Join-Path $wd ('ireru-kekka-' + $stamp + '.md')
  [IO.File]::WriteAllText($md, ((($log | ForEach-Object { $_ -replace [regex]::Escape($env:USERPROFILE), '~' }) -join "`n") + "`n"), $U8)
  Write-Host ('result: ' + ($md -replace [regex]::Escape($env:USERPROFILE), '~'))
} catch { Write-Host ('result not written: ' + $_.Exception.Message) }
exit $code
