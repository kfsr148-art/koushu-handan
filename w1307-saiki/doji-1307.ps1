# doji-1307.ps1 (w1307) -- many runs at once on one copy home, restart / take / sumi on top of each other (KEEP ASCII).
#   pwsh -NoProfile -File doji-1307.ps1 -Kai 1 [-Hito 12] [-Script <ps1>] [-Na jibun-saiki.ps1]
#   The real ~/.claude is never touched: a copy home in the temp folder, -Root, -NowEpoch and a fake shutdown (a .ps1:
#   the first call while no restart is pending writes "pending" and exits 0 = a restart; a call while one is pending
#   exits 1190, like shutdown.exe). "The PC comes up" = the pending file is put aside. No real restart.
#   Steps (minutes from t; Hito runs start together at each look):
#     a  t+0   stopped 40 min, no marks                       -> 1 restart
#     b  t+5   after it came up, nothing new                  -> 0
#     c  t+10  a paper is taken (run mark, a timed line); look at t+11 -> 0
#     d  t+20  the paper is sumi (the last timed line); look at t+51  -> 1 restart
#     e  t+60, t+120, t+180 nothing new                        -> 0 each
#   Want: restarts 2 in all (extra restarts 0), no yomenai row, the once mark there and not empty, no timeout.
param([int]$Kai = 1, [int]$Hito = 12, [string]$Script = '', [string]$Na = 'jibun-saiki.ps1', [string]$Out = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path $PSScriptRoot 'jibun-saiki.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$t = [long]1798815600
$h = Join-Path ([IO.Path]::GetTempPath()) ('w1307-doji-' + $Kai + '-' + (Get-Date).ToString('HHmmssfff') + '-' + $PID)
foreach ($d in @('projects', 'nidaime-run', 'okiba')) { New-Item -ItemType Directory -Force -Path (Join-Path $h $d) | Out-Null }
New-Item -ItemType Directory -Force -Path (Join-Path (Join-Path $h 'projects') 'p') | Out-Null
$sdTxt = Join-Path $h 'sd.txt'; $pend = Join-Path $h 'pending'
$sdPs = Join-Path $h 'fake-shutdown.ps1'
$fk = @(
  '$rc = 0',
  ('try { $fs = [IO.File]::Open(''' + $pend + ''', [IO.FileMode]::CreateNew); $fs.Dispose() } catch { $rc = 1190 }'),
  ('for ($i = 0; $i -lt 20; $i++) { try { [IO.File]::AppendAllText(''' + $sdTxt + ''', ([string]$rc + " " + ($args -join " ") + "`n")); break } catch { Start-Sleep -Milliseconds 20 } }'),
  'exit $rc'
) -join "`r`n"
[IO.File]::WriteAllText($sdPs, $fk + "`r`n")
$sp = Join-Path $h $Na; $me = [IO.Path]::GetFileNameWithoutExtension($Na); Copy-Item -LiteralPath $Script -Destination $sp
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-shigoto.txt'), "w2000-mae.md`r`n", $U8)
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-kekka.txt'), "w2000-mae.md`r`n", $U8)
[IO.File]::WriteAllText((Join-Path $h 'inbox.txt'), "[x] 2026-12-01 00:00:00  mae no waku`r`n", $U8)
function At([int]$m) { return $E0.AddSeconds($t + 60 * $m) }
$jl = Join-Path (Join-Path (Join-Path $h 'projects') 'p') 'a.jsonl'
function Add-Line([int]$m) { [IO.File]::AppendAllText($jl, ('{"type":"assistant","timestamp":"' + (At $m).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'") + '"}' + "`n"), $U8); [IO.File]::SetLastWriteTimeUtc($jl, (At $m)) }
[IO.File]::WriteAllText($jl, '', $U8); Add-Line -40
$exe = (Get-Process -Id $PID).Path
$rest = 0; $tmo = 0; $rows = @()
function Look([int]$m, [string]$step, [int]$want) {
  $b0 = @(Get-Content -LiteralPath $sdTxt -ErrorAction SilentlyContinue | Where-Object { $_ -like '0 *' }).Count
  $ps = @()
  for ($i = 0; $i -lt $Hito; $i++) {
    $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $sp, '-Root', $h, '-NowEpoch', [string]($t + 60 * $m + 5), '-SdExe', $sdPs)
    if ($IsWindows -or $env:OS -eq 'Windows_NT') { $ps += Start-Process -FilePath $exe -ArgumentList $a -WindowStyle Hidden -PassThru }
    else { $ps += Start-Process -FilePath $exe -ArgumentList $a -PassThru }
  }
  foreach ($p in $ps) { if (-not $p.WaitForExit(60000)) { $script:tmo++ } }
  $b1 = @(Get-Content -LiteralPath $sdTxt -ErrorAction SilentlyContinue | Where-Object { $_ -like '0 *' }).Count
  $n = $b1 - $b0; $script:rest += $n
  $script:rows += ($step + ' ' + $n + '/' + $want)
  if (Test-Path -LiteralPath $pend) { Move-Item -LiteralPath $pend -Destination (Join-Path (Join-Path $h 'okiba') ('pending-' + $m)) }
}
Look 0 'a' 1
Look 5 'b' 0
$rf = Join-Path (Join-Path $h 'nidaime-run') 'w2999-atarashii.md.txt'; [IO.File]::WriteAllText($rf, '1|1'); [IO.File]::SetLastWriteTimeUtc($rf, (At 10)); Add-Line 10
Look 11 'c' 0
Add-Line 20
Look 51 'd' 1
Look 60 'e60' 0
Look 120 'e120' 0
Look 180 'e180' 0
$lg = @(); $lf = Join-Path $h ($me + '.log'); if (Test-Path -LiteralPath $lf) { $lg = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$err = @($lg | Where-Object { ($_ -split "`t")[1] -eq 'yomenai' }).Count
$dF = Join-Path $h ($me + '-done.txt'); $dn = $false
if (Test-Path -LiteralPath $dF) { $dn = ([IO.File]::ReadAllText($dF).Trim() -match '^[0-9]+$') }
$c1190 = @(Get-Content -LiteralPath $sdTxt -ErrorAction SilentlyContinue | Where-Object { $_ -like '1190 *' }).Count
$ok = ($rest -eq 2) -and ($err -eq 0) -and $dn -and ($tmo -eq 0)
$sh = (Get-FileHash -LiteralPath $Script -Algorithm SHA256).Hash.Substring(0, 12).ToLower()
$row = 'kai ' + $Kai + "`t" + $Na + "`thito " + $Hito + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`trestarts " + $rest + ' (want 2, extra ' + ($rest - 2) + '), rc1190 ' + $c1190 + ', yomenai rows ' + $err + ', once mark ' + $dn + ', timeouts ' + $tmo + "`t" + ($rows -join ', ') + "`tscript " + $sh
if ($Out) { [IO.File]::AppendAllText($Out, $row + "`r`n", $U8) }
Write-Output $row
if (-not $ok) { exit 1 }
