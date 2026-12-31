# doji-2036.ps1 (w2036) -- 12 at once (doji-2033.ps1) against the w2036 script (KEEP ASCII):
#   powershell -NoProfile -ExecutionPolicy Bypass -File doji-2036.ps1 -Kai 1 [-NoTake]
#   Runs doji-2033.ps1 from a copy in %TEMP% (with doji-ko.ps1 beside it) where only two things are changed:
#     the .jsonl of the copy home gets a TIMED line 40 min old (the old one wrote '{}' and set only the file time,
#     which the w2036 script does not read), and the row goes to tameshi\kekka-doji-2036.tsv.
param([int]$Kai = 1, [string]$Script = '', [switch]$NoTake)
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'nidaime-jibun-saiki.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'doji-2033.ps1'))
$a = '[IO.File]::WriteAllText($jl, ''{}'');'
$b = '(Join-Path $PSScriptRoot ''kekka-doji-2033.tsv'')'
if (([regex]::Matches($src, [regex]::Escape($a))).Count -ne 1 -or ([regex]::Matches($src, [regex]::Escape($b))).Count -ne 1) { throw 'doji-2033.ps1 is not as read in w2036' }
$src = $src.Replace($a, '[IO.File]::WriteAllText($jl, (''{"type":"assistant","timestamp":"'' + $E0.AddSeconds($now - 2400).ToString("yyyy-MM-dd''T''HH:mm:ss.fff''Z''") + ''"}'' + "`n"));')
$src = $src.Replace($b, ("'" + (Join-Path $PSScriptRoot 'kekka-doji-2036.tsv') + "'"))
$d = Join-Path $env:TEMP ('w2036-doji-src-' + (Get-Date).ToString('HHmmssfff'))
New-Item -ItemType Directory -Force -Path $d | Out-Null
[IO.File]::WriteAllText((Join-Path $d 'doji-2033.ps1'), $src, $U8)
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'doji-ko.ps1') -Destination (Join-Path $d 'doji-ko.ps1')
if ($NoTake) { & (Join-Path $d 'doji-2033.ps1') -Kai $Kai -Script $Script -NoTake } else { & (Join-Path $d 'doji-2033.ps1') -Kai $Kai -Script $Script }
