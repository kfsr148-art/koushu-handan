# tameshi-push.ps1 -- paper 1946: a copy of w1909-tomari/tameshi/tameshi-push.ps1. Changed only: Old = the first machine's current
#   git-push.ps1 (w1242-ichi/git-push.ps1), New = w1946-ichi/ato/git-push.ps1, -Only old|new (one case per step, this box is slow),
#   and the try folder name (w1946-push-).
# Original: tameshi-push.ps1 -- paper 1909 step 4 (a push / commit is not cut), on COPIES only.
#   Takes the functions Git-Q, Git-Note, Git-Run from a git-push.ps1 (the real one is only READ, never run as a whole)
#   and runs a commit that takes about 4 s (a slow pre-commit hook in a throw-away repo) with a 1 s limit.
#   Old: killed -> .git/index.lock left (the 09-24 incident). New: not cut, the commit is made, no lock.
param([string]$Old = (Join-Path $PSScriptRoot '..\..\w1242-ichi\git-push.ps1'), [string]$New = (Join-Path $PSScriptRoot '..\ato\git-push.ps1'), [string]$Only = '')
$ErrorActionPreference = 'Continue'   # git writes to stderr; that is not a failure of the try
$T = Join-Path $env:TEMP ('w1946-push-' + [guid]::NewGuid().ToString('N').Substring(0, 8)); New-Item -ItemType Directory $T | Out-Null
function Load-Fns([string]$file) {
  $tok = $null; $er = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path $file), [ref]$tok, [ref]$er)
  $fns = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and @('Git-Q', 'Git-Note', 'Git-Run') -contains $n.Name }, $false)
  return (($fns | ForEach-Object { $_.Extent.Text }) -join "`n")
}
function Make-Repo([string]$name) {
  $r = Join-Path $T $name; New-Item -ItemType Directory $r | Out-Null
  $hk = Join-Path $r 'hk'; New-Item -ItemType Directory $hk | Out-Null
  [IO.File]::WriteAllText((Join-Path $hk 'pre-commit'), "#!/bin/sh`nsleep 4`nexit 0`n")
  & git -C $r init -q 2>$null; & git -C $r config user.name t; & git -C $r config user.email t@example.invalid; & git -C $r config core.hooksPath hk
  [IO.File]::WriteAllText((Join-Path $r 'a.txt'), 'a'); & git -C $r add a.txt 2>$null
  return $r
}
$out = @()
foreach ($c in @(@{ n = 'old'; f = $Old }, @{ n = 'new'; f = $New })) {
  if ($Only -and $c.n -ne $Only) { continue }
  $GitPushLog = Join-Path $T ($c.n + '-git-push.log')
  . ([scriptblock]::Create((Load-Fns $c.f)))
  $r = Make-Repo $c.n
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $rc = Git-Run @('-C', $r, 'commit', '-q', '-m', 'w1909') 1000 'tameshi'
  $s = [Math]::Round($sw.Elapsed.TotalSeconds, 1)
  $lock = Test-Path -LiteralPath (Join-Path $r '.git\index.lock')
  $n = (& git -C $r rev-list --count HEAD 2>$null); if (-not $n) { $n = 0 }
  $note = ''; try { $note = ((Get-Content -LiteralPath $GitPushLog -Encoding UTF8) -join ' / ') } catch {}
  $out += ($c.n + "`trc=" + $rc + "`t" + $s + ' s' + "`tindex.lock " + $(if ($lock) { 'LEFT' } else { 'none' }) + "`tcommits " + $n + "`t" + $note)
}
$out
'(the try folder is left in place, nothing is deleted: ' + $T + ')'
