# ireru.ps1 (w2028) -- ONE paste on the second machine puts in paper 2028 and paper 2025 (KEEP ASCII).
#   What it does (nothing else):
#     1. fetch the files below from GitHub at -Commit into <Root>\w2028-ana\tmp (or copy them from -Src <dir>), and paper 2025's
#        installer w2025-saiki/ireru.ps1 at commit W2025C; compare every SHA256 with the list below. One differs -> exit 5, NOTHING changed.
#        .js must pass node --check, .py must parse (python ast), .ps1 must parse (else exit 6, nothing changed).
#     2. every hook file now in <Root>\hooks-w1811 must be the text read in w2028 (MAE) or already the new one (NEW); shimasu.js may be
#        missing. settings.json must be readable 2-space JSON (deny.js miru). Otherwise exit 4, NOTHING changed.
#     3. keep the old texts in <Root>\w2028-ana\mae\<name>.<time> (hooks and settings.json), write each new text through <file>.w2028-new
#        and a replace, read it back (SHA256 NEW). settings.json: deny.js adds only the three permissions.deny rows (Edit/Write on
#        .claude/settings*.json and karuku-settings.json), read back (deny.js miru: aru 3). Any read back wrong -> all old texts put back, exit 8.
#        kazoe.js and ireta.txt (install time) go to <Root>\w2028-ana.
#     4. only when 1-3 ended with exit 0: run paper 2025's installer (it checks its own SHA256s and the old script, and puts its own result).
#     5. write the result to <Root>\w2028-ana\ireru-kekka-<time>.md and put it on koushu-state branch nidaime as kekka/w2028-ireru-<time>.md
#        (-NoPut: not put; env W2028_FAKE_PUT=<dir>: written there instead).
#   -Modosu: hooks back from the newest kept copies (only files that are NEW now) and the three deny rows taken out (deny.js nuku).
#     Paper 2025 is NOT taken back here (it has its own -Modosu). shimasu.js is left (the old stop-mada.js does not read it).
#   Never restarts, never touches hooks other than the four files and shimasu.js, scheduled tasks, Defender or keys. Deletes nothing.
#   Proof runs only: env W2028_UTSUSHI=<a copy home .claude> stands for -Root (it is passed on to paper 2025 as W2025_UTSUSHI).
param(
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Commit = '',
  [string]$Src = '',
  [switch]$Modosu,
  [switch]$NoPut
)
$ErrorActionPreference = 'Stop'
if ($env:W2028_UTSUSHI) { $Root = $env:W2028_UTSUSHI }
$U8 = New-Object System.Text.UTF8Encoding($false)
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
$W2025C = 'ab37bee4930668f617419cfe1c4fcbc754b36c18'
$W2025H = '0023b3db96609392caf4e1a2129ef1d79bd04fefbf8e9305b548bcbb8e7b7683'
# hook files: local path under Root, repo path, MAE (as read in w2028; '' = may be missing), NEW
$HOOKS = @(
  @('hooks-w1811\issho.js',              'w2028-ana/hooks-w1811/issho.js',              '9e50bba299992329b86e88680472febe1f388a2b8ed31f13be9f177690c8f7aa', '89cd9ba75d0f4da539003b3aa84b48710f49bec3b8e55252f1ef09df9052e13b'),
  @('hooks-w1811\tome-issho.js',         'w2028-ana/hooks-w1811/tome-issho.js',         '93240aad1663688f69fc531a1b3ac180269b71f2e17adcab5a6432330699e60b', 'cea360d061b13b0b0336dad9ab383230d63c55c4e3e6150920d65ef6e29d6467'),
  @('hooks-w1811\151\completion-hook.py','w2028-ana/hooks-w1811/151/completion-hook.py','57895382ad1d3f313488e78673a145f0e1159fc507ce423165e865a7c7f4af00', '95b08dc8cfcd4b04311481be2dee6563298814f7b28f92832db573a83cc857cf'),
  @('hooks-w1811\mada\stop-mada.js',     'w2028-ana/hooks-w1811/mada/stop-mada.js',     '80a303c39e14da16d83a70f7b9e3d55e188be8bf1dc26e55b65ba6af561551f4', '397d08de0fe2abb28f67c7841afaa057fd021918f26f112026d3dda4f95b74ab'),
  @('hooks-w1811\mada\lib\shimasu.js',   'w2028-ana/hooks-w1811/mada/lib/shimasu.js',   '',                                                                 'b836c0f3e4cf4beb3493efcb061cc370a96dd081e967481e714da05d279b8d1a')
)
$TOOLS = @(
  @('deny.js',  'w2028-ana/deny.js',  'b25f5cf5c52b6ca65ca1000207e6e9a0fa791bfca0986f10933779d5feb83235'),
  @('kazoe.js', 'w2028-ana/kazoe.js', '4877a535327a022170570291221dcb63dee3fc4567156c0a1b62761bb1a31670')
)
$wd = Join-Path $Root 'w2028-ana'
$tmp = Join-Path $wd 'tmp'
$maeD = Join-Path $wd 'mae'
$set = Join-Path $Root 'settings.json'
$stamp = (Get-Date).ToString('yyyyMMdd-HHmmss-fff')
$log = New-Object System.Collections.Generic.List[string]
function Say([string]$s) { $log.Add($s); Write-Host $s }
function Sha([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function Short([string]$h) { if ($h) { return $h.Substring(0, [Math]::Min(12, $h.Length)) } else { return '(none)' } }
function PsParses([string]$p) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return (@($e).Count -eq 0) }
function Run([string]$exe, [string[]]$a) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  $o = (& $exe @a 2>&1 | Out-String); $rc = $LASTEXITCODE
  $ErrorActionPreference = $old
  return @($rc, $o.Trim())
}
function Fetch([string]$repoPath, [string]$commit, [string]$dst) {
  if ($Src) { Copy-Item -LiteralPath (Join-Path $Src ($repoPath -replace '/', '\')) -Destination $dst -Force }
  else { Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $commit + '/' + $repoPath) -OutFile $dst -UseBasicParsing }
}
function PutIn([string]$from, [string]$dst) {
  $nw = $dst + '.w2028-new'
  Copy-Item -LiteralPath $from -Destination $nw -Force
  if (Test-Path -LiteralPath $dst) { [IO.File]::Replace($nw, $dst, (Join-Path $tmp ('replaced-' + (Split-Path -Leaf $dst) + '-' + $stamp))) }
  else { Move-Item -LiteralPath $nw -Destination $dst }
}
$code = 1
$kept = New-Object System.Collections.Generic.List[object]
try {
  if (-not (Test-Path -LiteralPath $Root)) { throw ('no Root: ' + $Root) }
  foreach ($d in $wd, $tmp, $maeD) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
  Say ('# w2028 ireru.ps1 ' + $(if ($Modosu) { '-Modosu' } else { 'ireru' }) + ' / ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss') + ' / commit ' + $(if ($Commit) { $Commit } else { '(none)' }) + $(if ($Src) { ' / src local' } else { '' }))
  Say ''
  Say '## before'
  $now = @{}
  foreach ($x in $HOOKS) {
    $p = Join-Path $Root $x[0]; $h = ''; if (Test-Path -LiteralPath $p) { $h = Sha $p }
    $now[$x[0]] = $h
    Say ('- ' + $x[0] + ' ' + (Short $h) + $(if ($h -eq $x[3]) { ' = NEW' } elseif (-not $h -and -not $x[2]) { ' (may be missing)' } elseif ($h -eq $x[2]) { ' = MAE' } else { ' = neither' }))
  }
  if (-not (Test-Path -LiteralPath $set)) { $code = 4; throw 'no settings.json: nothing changed' }
  $setSha0 = Sha $set
  Say ('- settings.json ' + (Short $setSha0))
  $denyJs = Join-Path $tmp 'deny.js'
  if (-not $Modosu) {
    if (-not $Src -and -not $Commit) { throw 'give -Commit (or -Src)' }
    Say ''
    Say '## SHA256'
    $bad = 0
    $all = @()
    foreach ($x in $HOOKS) { $all += ,@((Split-Path -Leaf $x[0]), $x[1], $x[3], $Commit) }
    foreach ($x in $TOOLS) { $all += ,@($x[0], $x[1], $x[2], $Commit) }
    $all += ,@('w2025-ireru.ps1', 'w2025-saiki/ireru.ps1', $W2025H, $W2025C)
    foreach ($x in $all) {
      $d = Join-Path $tmp $x[0]
      if ($x[0] -eq 'w2025-ireru.ps1' -and $Src -and $env:W2028_SRC2025) { Copy-Item -LiteralPath (Join-Path $env:W2028_SRC2025 'ireru.ps1') -Destination $d -Force }
      elseif ($x[0] -eq 'w2025-ireru.ps1' -and $Src) { Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/kfsr148-art/koushu-handan/' + $x[3] + '/' + $x[1]) -OutFile $d -UseBasicParsing }
      else { Fetch $x[1] $x[3] $d }
      $h = Sha $d
      if ($h -eq $x[2]) { Say ('- ok ' + $x[1] + ' ' + (Short $h)) } else { $bad++; Say ('- DIFFERS ' + $x[1] + ' now ' + (Short $h) + ' want ' + (Short $x[2])) }
    }
    if ($bad -gt 0) { $code = 5; throw ('SHA256 differs in ' + $bad + ' file(s): nothing changed') }
    foreach ($x in $all) {
      $d = Join-Path $tmp $x[0]
      if ($d -like '*.js') { $r = Run 'node' @('--check', $d); if ($r[0] -ne 0) { $code = 6; throw ('node --check fails: ' + $x[0]) } }
      elseif ($d -like '*.py') { $r = Run 'python' @('-I', '-B', '-c', 'import ast,sys;ast.parse(open(sys.argv[1],encoding=''utf-8'').read())', $d); if ($r[0] -ne 0) { $code = 6; throw ('python does not parse: ' + $x[0]) } }
      elseif ($d -like '*.ps1') { if (-not (PsParses $d)) { $code = 6; throw ('does not parse: ' + $x[0]) } }
    }
    Say '- node --check / python parse / PowerShell parse: all ok'
    Say ''
    Say '## ireru'
    $todo = @()
    foreach ($x in $HOOKS) {
      $h = $now[$x[0]]
      if ($h -eq $x[3]) { continue }
      if ($h -eq $x[2]) { $todo += ,$x; continue }
      $code = 4; throw ($x[0] + ' is neither the text read in w2028 nor the new one: nothing changed')
    }
    $r = Run 'node' @($denyJs, 'miru', $set)
    if ($r[0] -ne 0) { $code = 4; throw ('settings.json cannot be read by deny.js (' + $r[1] + '): nothing changed') }
    Say ('- settings.json deny rows now: ' + (($r[1] -split "`n")[0]))
    $setNew = $set + '.w2028-new'
    $rr = Run 'node' @($denyJs, 'ireru', $set, $setNew)
    if ($rr[0] -ne 0) { $code = 4; throw ('deny.js ireru stopped (' + $rr[1] + '): nothing changed') }
    # keep the old texts
    foreach ($x in $todo) {
      $p = Join-Path $Root $x[0]
      if (Test-Path -LiteralPath $p) {
        $k = Join-Path $maeD ((Split-Path -Leaf $x[0]) + '.' + $stamp)
        Copy-Item -LiteralPath $p -Destination $k
        if ((Sha $k) -ne $x[2]) { $code = 7; throw 'a kept copy differs: nothing changed' }
        $kept.Add(@($p, $k))
      }
    }
    $addSet = ($rr[1] -match '(?m)^added ')
    if ($addSet) {
      $ks = Join-Path $maeD ('settings.json.' + $stamp)
      Copy-Item -LiteralPath $set -Destination $ks
      if ((Sha $ks) -ne $setSha0) { $code = 7; throw 'the kept settings.json differs: nothing changed' }
      $kept.Add(@($set, $ks))
    }
    if ($todo.Count -or $addSet) { Say ('- old texts kept in w2028-ana\mae (' + $kept.Count + ' file(s), .' + $stamp + ')') }
    try {
      foreach ($x in $todo) {
        $p = Join-Path $Root $x[0]
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p) | Out-Null
        PutIn (Join-Path $tmp (Split-Path -Leaf $x[0])) $p
        if ((Sha $p) -ne $x[3]) { throw ('read back of ' + $x[0] + ' is not NEW') }
        Say ('- ' + $x[0] + ' is NEW now (' + (Short $x[3]) + ')')
      }
      if ($addSet) {
        [IO.File]::Replace($setNew, $set, (Join-Path $tmp ('replaced-settings.json-' + $stamp)))
        $r = Run 'node' @($denyJs, 'miru', $set)
        if ($r[0] -ne 0 -or -not (($r[1] -split "`n")[0] -match '^aru 3 nai 0')) { throw ('read back of settings.json: ' + $r[1]) }
        Say ('- settings.json: 3 deny rows added (' + (Short (Sha $set)) + ')')
        foreach ($l in ($rr[1] -split "`n")) { if ($l -match '^\+') { Say ('    ' + $l.Trim()) } }
      } else { Say '- settings.json: the 3 deny rows were already in' }
    } catch {
      $why = $_.Exception.Message
      foreach ($k in $kept) { Copy-Item -LiteralPath $k[1] -Destination $k[0] -Force }
      $code = 8; throw ($why + ': the old texts were put back')
    }
    if (-not $todo.Count) { Say '- hooks: already in' }
    foreach ($x in $TOOLS) { if ($x[0] -eq 'kazoe.js') { Copy-Item -LiteralPath (Join-Path $tmp $x[0]) -Destination (Join-Path $wd $x[0]) -Force } }
    $it = Join-Path $wd 'ireta.txt'
    if (-not (Test-Path -LiteralPath $it)) { [IO.File]::WriteAllText($it, (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'), $U8) }
    Say ('- kazoe.js and ireta.txt (' + ([IO.File]::ReadAllText($it)).Trim() + ') in w2028-ana')
    $code = 0
  } else {
    Say ''
    Say '## modosu'
    $denyJs = Join-Path $wd 'deny.js'
    if (-not (Test-Path -LiteralPath $denyJs)) { $denyJs = Join-Path $tmp 'deny.js' }
    if (-not (Test-Path -LiteralPath $denyJs)) { $code = 4; throw 'no deny.js (was w2028 put in?): nothing changed' }
    $n = 0
    foreach ($x in $HOOKS) {
      if (-not $x[2]) { continue }
      $p = Join-Path $Root $x[0]
      if ($now[$x[0]] -ne $x[3]) { continue }
      $k = @(Get-ChildItem -LiteralPath $maeD -Filter ((Split-Path -Leaf $x[0]) + '.*') -File | Sort-Object Name | Select-Object -Last 1)
      if (-not $k.Count -or (Sha $k[0].FullName) -ne $x[2]) { $code = 4; throw ('no kept copy with MAE for ' + $x[0] + ': stopped (files before this one are back)') }
      PutIn $k[0].FullName $p
      if ((Sha $p) -ne $x[2]) { $code = 8; throw ('read back of ' + $x[0] + ' is not MAE') }
      Say ('- ' + $x[0] + ' is MAE again (' + (Short $x[2]) + ')'); $n++
    }
    $setNew = $set + '.w2028-new'
    $r = Run 'node' @($denyJs, 'nuku', $set, $setNew)
    if ($r[0] -ne 0) { $code = 4; throw ('deny.js nuku stopped: ' + $r[1]) }
    if ($r[1] -match '(?m)^taken ') {
      Copy-Item -LiteralPath $set -Destination (Join-Path $maeD ('settings.json.before-modosu.' + $stamp))
      [IO.File]::Replace($setNew, $set, (Join-Path $tmp ('replaced-settings.json-' + $stamp)))
      Say '- settings.json: the 3 deny rows taken out'
    } else { Say '- settings.json: the 3 deny rows were not there' }
    Say ('- hooks put back: ' + $n)
    $code = 0
  }
  Say ''
  Say '## after'
  foreach ($x in $HOOKS) { $p = Join-Path $Root $x[0]; $h = ''; if (Test-Path -LiteralPath $p) { $h = Sha $p }; Say ('- ' + $x[0] + ' ' + (Short $h) + $(if ($h -eq $x[3]) { ' = NEW' } elseif ($h -eq $x[2]) { ' = MAE' } else { '' })) }
  Say ('- settings.json ' + (Short (Sha $set)))
} catch {
  Say ('STOP: ' + ($_.Exception.Message -replace [regex]::Escape($env:USERPROFILE), '~'))
}
# paper 2025 (only when paper 2028's part ended with exit 0; not with -Modosu)
$code25 = ''
if ($code -eq 0 -and $Modosu) { Say ''; Say '## paper 2025: not taken back here (use the -Modosu of w2025-saiki/ireru.ps1)' }
if ($code -eq 0 -and -not $Modosu) {
  Say ''
  Say '## paper 2025 (nidaime-jibun-saiki.ps1)'
  $f25 = Join-Path $tmp 'w2025-ireru.ps1'
  if ((Sha $f25) -ne $W2025H) { Say '- the w2025 installer differs now: not run'; $code25 = '5' }
  else {
    $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $f25, '-Commit', $W2025C)
    if ($NoPut) { $a += '-NoPut' }
    if ($env:W2028_UTSUSHI) { $env:W2025_UTSUSHI = $Root }
    if ($env:W2028_FAKE_PUT) { $env:W2025_FAKE_PUT = $env:W2028_FAKE_PUT }
    $r = Run 'powershell' $a
    $code25 = [string]$r[0]
    foreach ($l in ($r[1] -split "`r?`n")) { if ($l -match '^(- |exit |STOP|put|not put|w2025 ireru)') { Say ('    ' + $l) } }
    Say ('- w2025 exit ' + $code25)
  }
}
Say ''
Say ('exit ' + $code + $(if ($code25 -ne '') { ' / w2025 exit ' + $code25 } else { '' }))
try {
  $md = Join-Path $wd ('ireru-kekka-' + $stamp + '.md')
  $txt = (($log | ForEach-Object { $_ -replace [regex]::Escape($env:USERPROFILE), '~' }) -join "`n") + "`n"
  [IO.File]::WriteAllText($md, $txt, $U8)
  if (-not $NoPut) {
    $dest = 'kekka/w2028-ireru-' + $stamp + '.md'
    if ($env:W2028_FAKE_PUT) {
      $p = Join-Path $env:W2028_FAKE_PUT ($dest -replace '/', '\'); New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p) | Out-Null; Copy-Item -LiteralPath $md -Destination $p
      Write-Host ('put (fake) ' + $dest)
    } else {
      $body = @{ message = 'w2028 ireru'; branch = 'nidaime'; content = [Convert]::ToBase64String([IO.File]::ReadAllBytes($md)) } | ConvertTo-Json -Compress
      $bf = Join-Path $tmp ('put-' + $PID + '.json'); [IO.File]::WriteAllText($bf, $body, $U8)
      $ErrorActionPreference = 'Continue'
      $null = (& gh api -X PUT ('repos/kfsr148-art/koushu-state/contents/' + $dest) --input $bf 2>&1 | Out-String)
      $rc = $LASTEXITCODE; Remove-Item -LiteralPath $bf -Force -ErrorAction SilentlyContinue
      Write-Host $(if ($rc -eq 0) { 'put ' + $dest } else { 'not put (gh rc ' + $rc + '); the result is in ' + ($md -replace [regex]::Escape($env:USERPROFILE), '~') })
    }
  }
} catch { Write-Host ('result not written: ' + $_.Exception.Message) }
Write-Host ''
Write-Host ('w2028 ireru: exit ' + $code + $(if ($code -eq 0) { ' (done)' } elseif ($code -eq 4) { ' (a file differs: nothing changed)' } elseif ($code -eq 5) { ' (SHA256 differs: nothing changed)' } else { '' }) + $(if ($code25 -ne '') { ' / w2025 exit ' + $code25 } else { '' }))
exit $code
