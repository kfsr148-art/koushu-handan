# tameshi-ps1.ps1 -- paper 1909 step 4 (the second machine's claude wait), run on COPIES only.
#   Loads the "w1909 begin .. end" block of ato/nidaime-shigoto.ps1 (the patched copy) and runs the same
#   wait-loop shape as the copy (lines "while ($true) ..." of the claude wait) with a fake claude
#   (powershell that writes rows to a fake session .jsonl). Root, log and the job folder are in %TEMP%.
#   Cases: A slow but the output grows -> not cut / B the output stops, past 2 x -> cut /
#          C past 2 x with no output but rebase-merge in the clone -> not cut / D Get-UsualSec / E take gate.
param([string]$Copy = (Join-Path $PSScriptRoot '..\ato\nidaime-shigoto.ps1'))
$ErrorActionPreference = 'Stop'
$src = [IO.File]::ReadAllText((Resolve-Path $Copy))
$a = $src.IndexOf('# ---- w1909 begin'); $b = $src.IndexOf('# ---- w1909 end')
if ($a -lt 0 -or $b -lt 0) { throw 'w1909 block not found' }
. ([scriptblock]::Create($src.Substring($a, $b - $a)))
$U8 = New-Object Text.UTF8Encoding($false)
$T = Join-Path $env:TEMP ('w1909-tameshi-' + [guid]::NewGuid().ToString('N').Substring(0, 8)); New-Item -ItemType Directory $T | Out-Null
$Root = $T; $log = Join-Path $T 'nidaime-shigoto.log'
function Get-Tree($top, $since, [switch]$Keep) { return @{ Procs = @() } }   # stub: no tree (case C uses the clone marks)
$res = @()
function Run-Case([string]$name, [string]$body, [double]$usual, [string]$gitDir, [int]$stallSec, [string]$want) {
  $job = Join-Path $T ('job-' + $name); New-Item -ItemType Directory $job | Out-Null
  $pd = Join-Path $Root ('projects\' + ($job -replace '[^A-Za-z0-9]', '-')); New-Item -ItemType Directory $pd -Force | Out-Null
  $jl = Join-Path $pd 's.jsonl'; $out = Join-Path $job 'out.txt'; $err = Join-Path $job 'err.txt'
  $ps1 = Join-Path $job 'fake.ps1'; [IO.File]::WriteAllText($ps1, ('$jl = ''' + $jl + '''' + "`r`n" + $body), $U8)
  $p = Start-Process powershell.exe -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + $ps1 + '"') -PassThru -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err
  $since = (Get-Date).AddSeconds(-1)
  # the same shape as the copy's claude wait
  $limMs = [long](2000 * $usual); $hardMs = [long]60000; $stallMs = [long]($stallSec * 1000)
  $stepMs = [Math]::Min(15000, [Math]::Max(500, [int]([Math]::Min($stallMs, $limMs) / 4)))
  $sw = [Diagnostics.Stopwatch]::StartNew(); $lastSize = -1; $lastMove = 0; $ended = $false; $why = ''; $held = ''
  while ($true) {
    if ($p.WaitForExit($stepMs)) { $ended = $true; break }
    $ms = $sw.ElapsedMilliseconds
    $size = Get-DashiSize $job @($out, $err)
    if ($size -ne $lastSize) { $lastSize = $size; $lastMove = $ms }
    $toch = ''; if ($ms -ge $limMs -and ($ms - $lastMove) -ge $stallMs) { $toch = Test-Tochuu $p $since $gitDir }
    if ($toch) { $held = $toch }
    $why = Get-KiruWhy $ms $limMs $hardMs $lastMove $stallMs $toch
    if ($why) { break }
  }
  $secs = [Math]::Round($sw.Elapsed.TotalSeconds, 1)
  if (-not $ended) { try { $p.Kill() } catch {}; [void]$p.WaitForExit(5000) }
  $got = $(if ($ended) { 'not cut (ended by itself)' } else { 'cut' })
  $ok = $(if ($got.StartsWith($want)) { 'PASS' } else { 'FAIL' })
  $script:res += ($ok + "`t" + $name + "`t" + $got + "`t" + $secs + ' s' + "`t" + '2x=' + ($limMs / 1000) + ' s stall=' + $stallSec + ' s' + "`t" + $(if ($why) { $why } elseif ($held) { 'held: ' + $held } else { '' }))
}
# A: 8 s, a row every second; usual 1 s (2 x = 2 s), stall 3 s -> the output grows: never cut
Run-Case 'A-osoi-fueru' 'for ($i = 0; $i -lt 8; $i++) { Add-Content -LiteralPath $jl -Value (''{"i":'' + $i + ''}''); Start-Sleep 1 }' 1 '' 3 'not cut'
# B: 2 rows, then 25 s still; usual 1 s, stall 3 s -> cut about 3 s after the last row
Run-Case 'B-tomaru' 'Add-Content -LiteralPath $jl -Value 1; Start-Sleep 1; Add-Content -LiteralPath $jl -Value 2; Start-Sleep 25' 1 '' 3 'cut'
# C: no output for 7 s, the clone has rebase-merge -> past 2 x and stalled, but an integration: not cut
$gd = Join-Path $T 'clone.git'; New-Item -ItemType Directory (Join-Path $gd 'rebase-merge') -Force | Out-Null
Run-Case 'C-torikomi' 'Start-Sleep 7' 1 $gd 3 'not cut'
# D: Get-UsualSec on a fake log (kind mimi3: 3 rows 10,12,14 min -> 720 s; kind kotoba 1 row -> all rows' middle)
[IO.File]::WriteAllText($log, ("2026-12-30 10:00:00 pool: worker 1 ended: sumi 1881-mimi3-a.md (10.0 min, exit 0)`r`n" +
  "2026-12-30 10:00:00 pool: worker 1 ended: sumi 1882-mimi3-b.md (12.0 min, exit 0)`r`n" +
  "2026-12-30 10:00:00 pool: worker 1 ended: timeout 1883-mimi3-c.md (50.0 min, exit 0)`r`n" +
  "2026-12-30 10:00:00 pool: worker 1 ended: sumi 1884-mimi3-d.md (14.0 min, exit 0)`r`n" +
  "2026-12-30 10:00:00 pool: worker 2 ended: sumi 1700-kotoba-x.md (1.0 min, exit 0)`r`n"), $U8)
$u1 = Get-UsualSec '1890-mimi3-hakata.md'; $u2 = Get-UsualSec '1891-kotoba-y.md'; $u3 = Get-UsualSec '1892-shinki.md'
$res += ($(if ($u1 -eq 720 -and $u2 -eq 660 -and $u3 -eq 660) { 'PASS' } else { 'FAIL' }) + "`tD-usual`tmimi3=" + $u1 + ' s kotoba(1 row -> all)=' + $u2 + ' s new kind=' + $u3 + ' s (want 720 / 660 / 660)')
# E: the take gate of the copy: need = max(MinLeftSec 480, min(69 min, 2 x usual + TailSec 240))
$need = [int][Math]::Max(480, [Math]::Min(69 * 60, 2 * $u1 + 240)); $needBig = [int][Math]::Max(480, [Math]::Min(69 * 60, 2 * 3000 + 240))
$res += ($(if ($need -eq 1680 -and $needBig -eq 4140) { 'PASS' } else { 'FAIL' }) + "`tE-toru`tmimi3 needs " + $need + ' s left (want 1680); a 50-min kind needs ' + $needBig + ' s (want 4140 = 69 min cap)')
$res | ForEach-Object { $_ }
'(the try folder is left in place, nothing is deleted: ' + $T + ')'
