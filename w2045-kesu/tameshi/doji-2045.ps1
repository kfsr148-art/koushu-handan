# doji-2045.ps1 (w2045) -- 12 at once (w2025-saiki/tameshi/doji-2033.ps1, the way doji-2036.ps1 runs it) against the
#   w2045 script (KEEP ASCII):  powershell -NoProfile -ExecutionPolicy Bypass -File doji-2045.ps1 -Kai 1 [-Script <ps1>]
#   Same two changes as doji-2036.ps1 (a TIMED line 40 min old in the .jsonl of the copy home), and the row goes to
#   w2045-kesu\tameshi\kekka-doji-2045.tsv. Nothing in w2025-saiki is written. The real ~/.claude is never touched.
param([int]$Kai = 1, [string]$Script = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'ato\nidaime-jibun-saiki.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$t = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'w2025-saiki\tameshi'
$src = [IO.File]::ReadAllText((Join-Path $t 'doji-2033.ps1'))
$a = '[IO.File]::WriteAllText($jl, ''{}'');'
$b = '(Join-Path $PSScriptRoot ''kekka-doji-2033.tsv'')'
if (([regex]::Matches($src, [regex]::Escape($a))).Count -ne 1 -or ([regex]::Matches($src, [regex]::Escape($b))).Count -ne 1) { throw 'doji-2033.ps1 is not as read in w2045' }
$src = $src.Replace($a, '[IO.File]::WriteAllText($jl, (''{"type":"assistant","timestamp":"'' + $E0.AddSeconds($now - 2400).ToString("yyyy-MM-dd''T''HH:mm:ss.fff''Z''") + ''"}'' + "`n"));')
$src = $src.Replace($b, ("'" + (Join-Path $PSScriptRoot 'kekka-doji-2045.tsv') + "'"))
$d = Join-Path $env:TEMP ('w2045-doji-src-' + (Get-Date).ToString('HHmmssfff'))
New-Item -ItemType Directory -Force -Path $d | Out-Null
[IO.File]::WriteAllText((Join-Path $d 'doji-2033.ps1'), $src, $U8)
Copy-Item -LiteralPath (Join-Path $t 'doji-ko.ps1') -Destination (Join-Path $d 'doji-ko.ps1')
& (Join-Path $d 'doji-2033.ps1') -Kai $Kai -Script $Script
