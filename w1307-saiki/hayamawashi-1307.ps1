# hayamawashi-1307.ps1 (w1307) -- fast-forward count for jibun-saiki.ps1, before and after (KEEP ASCII).
#   powershell -NoProfile -ExecutionPolicy Bypass -File hayamawashi-1307.ps1 -Sc N -Script <ps1> [-Out <tsv>] [-Na jibun-saiki.ps1]
#   A copy home in the temp folder, -NowEpoch, -Root and a fake shutdown (a .ps1 that only appends to sd.txt and
#   exits with the rc in sd-rc.txt, else 0). The real ~/.claude is never read or written. No real restart.
#   Minutes: the work ends at 0 (a timed line every minute from -11 to 0, an inbox line at -4). The same count
#   for both texts: restarts that fall in 0..30, 0..60, 0..120, 0..180 (the idle time after the work).
#   A run that starts at m looks at the world of m; a slow run (-D) reaches shutdown at m+D and sees the world of
#   m+D there (the after text looks again there; the before text does not). A restart at f: the next run starts
#   at f+3 (the PC comes up). -Dup: with every restart one more run (started at m+1, it never saw the once mark)
#   reaches shutdown too and gets rc 1190 (the 1-2 night: 02:44 and 02:50).
#   H  runs fast (D 0), no dup
#   O  runs fast, dup (rc 1190)
#   N  the 1-2 night: stopped 60 min before -12 with no once mark, the first run that ends starts at -12, D 12, dup
#   I  like H, a new inbox line (next work) at 100: the 30 min count again from there
param([string]$Sc = 'H', [string]$Script = '', [string]$Out = '', [string]$Na = 'jibun-saiki.ps1', [string]$Label = '')
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$T0 = [long]1798815600
$tmpR = [IO.Path]::GetTempPath()
$h = Join-Path $tmpR ('w1307-hy-' + $Sc + '-' + (Get-Date).ToString('HHmmssfff') + '-' + $PID)
foreach ($d in @('projects', 'nidaime-run', 'okiba')) { New-Item -ItemType Directory -Force -Path (Join-Path $h $d) | Out-Null }
New-Item -ItemType Directory -Force -Path (Join-Path (Join-Path $h 'projects') 'p') | Out-Null
$sdTxt = Join-Path $h 'sd.txt'; $sdRc = Join-Path $h 'sd-rc.txt'
$sdPs = Join-Path $h 'fake-shutdown.ps1'
[IO.File]::WriteAllText($sdPs, ('[IO.File]::AppendAllText(''' + $sdTxt + ''', (($args -join '' '') + "`n")); $rc = 0; if (Test-Path -LiteralPath ''' + $sdRc + ''') { $rc = [int]([IO.File]::ReadAllText(''' + $sdRc + ''').Trim()) }; exit $rc' + "`r`n"))
$sp = Join-Path $h $Na
Copy-Item -LiteralPath $Script -Destination $sp
$me = [IO.Path]::GetFileNameWithoutExtension($Na)
$hasAto = ([IO.File]::ReadAllText($Script)) -match 'AtoCmd'
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-shigoto.txt'), "w2000-mae.md`r`n", $U8)
[IO.File]::WriteAllText((Join-Path $h 'nidaime-list-kekka.txt'), "w2000-mae.md`r`n", $U8)
function At([int]$m) { return $E0.AddSeconds($T0 + 60 * $m) }
function Jst([int]$m) { return (At $m).AddHours(9).ToString('yyyy-MM-dd HH:mm:ss') }
$lines = @(); $inb = @()
$D = 0; $dup = $false; $start = -11; $end = 183
for ($m = -11; $m -le 0; $m++) { $lines += $m }
$inb += -4
switch ($Sc) {
  'H' { }
  'O' { $dup = $true }
  'N' { $lines = @(-72) + $lines; $D = 12; $dup = $true; $start = -12 }
  'I' { $inb += 100 }
  default { throw ('no scenario ' + $Sc) }
}
$jl = Join-Path (Join-Path (Join-Path $h 'projects') 'p') 'a.jsonl'
$ibF = Join-Path $h 'inbox.txt'
$built = @{}
function Build-World([int]$m, [string]$jp, [string]$ip) {
  $sig = [string]@($lines | Where-Object { $_ -le $m }).Count + '/' + @($inb | Where-Object { $_ -le $m }).Count
  if ($built[$jp] -eq $sig -and (Test-Path -LiteralPath $jp)) { return }
  $built[$jp] = $sig
  $sb = New-Object Text.StringBuilder; $top = -100000
  foreach ($x in $lines) { if ($x -le $m) { [void]$sb.Append('{"type":"assistant","timestamp":"' + (At $x).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'") + '"}' + "`n"); if ($x -gt $top) { $top = $x } } }
  [IO.File]::WriteAllText($jp, $sb.ToString(), $U8)
  if ($top -gt -100000) { [IO.File]::SetLastWriteTimeUtc($jp, (At $top)) }
  $ib = '[x] ' + (Jst -600) + "  mae no waku`r`n"
  foreach ($x in $inb) { if ($x -le $m) { $ib += '[ ] ' + (Jst $x) + "  waku`r`n" } }
  [IO.File]::WriteAllText($ip, $ib, $U8)
}
# the move-on file for the second look (after text only): the world of m+D is put in place
$atoPs = Join-Path $h 'ato-cmd.ps1'
[IO.File]::WriteAllText($atoPs, ('Copy-Item -LiteralPath ''' + $jl + '.next'' -Destination ''' + $jl + ''' -Force; [IO.File]::SetLastWriteTimeUtc(''' + $jl + ''', [IO.File]::GetLastWriteTimeUtc(''' + $jl + '.next'')); Copy-Item -LiteralPath ''' + $ibF + '.next'' -Destination ''' + $ibF + ''' -Force' + "`r`n"))
$doneF = Join-Path $h ($me + '-done.txt')
$fires = @(); $m = $start; $hide = 0
function Invoke-Run([int]$m, [int]$rc) {
  Build-World $m $jl $ibF
  Build-World ($m + $D) ($jl + '.next') ($ibF + '.next')
  if ($rc) { [IO.File]::WriteAllText($sdRc, [string]$rc) } elseif (Test-Path -LiteralPath $sdRc) { Move-Item -LiteralPath $sdRc -Destination (Join-Path (Join-Path $h 'okiba') ('rc-' + $m + '-' + (Get-Random))) }
  $b0 = 0; if (Test-Path -LiteralPath $sdTxt) { $b0 = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($hasAto) { $null = & $sp -Root $h -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdPs -AtoEpoch ($T0 + 60 * ($m + $D) + 5) -AtoCmd $atoPs }
  else { $null = & $sp -Root $h -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdPs }
  if ($hasAto -and $D -gt 0) { $built[$jl] = '' }
  $b1 = 0; if (Test-Path -LiteralPath $sdTxt) { $b1 = @(Get-Content -LiteralPath $sdTxt).Count }
  return ($b1 -gt $b0)
}
$dupN = 0
while ($m -le $end) {
  $fired = Invoke-Run $m 0
  if ($fired) {
    $f = $m + $D; $fires += $f
    if ($dup) {
      # the run that started at m+1 never saw the once mark: it is put aside (the later write replaces it)
      if (Test-Path -LiteralPath $doneF) { $hide++; Move-Item -LiteralPath $doneF -Destination (Join-Path (Join-Path $h 'okiba') ('done-' + $hide)) }
      $null = Invoke-Run ($m + 1) 1190; $dupN++
    }
    $m = $f + 3
  } else { $m++ }
}
function Count-In([int]$w) { return @($fires | Where-Object { $_ -ge 0 -and $_ -le $w }).Count }
$c = @((Count-In 30), (Count-In 60), (Count-In 120), (Count-In 180))
$pre = @($fires | Where-Object { $_ -lt 0 }).Count
$sh = (Get-FileHash -LiteralPath $Script -Algorithm SHA256).Hash.Substring(0, 12).ToLower()
$lg = @(); $lf = Join-Path $h ($me + '.log'); if (Test-Path -LiteralPath $lf) { $lg = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$kinds = (@($lg | ForEach-Object { $q = $_ -split "`t"; $q[0].Substring(11, 5) + ' ' + $q[1] }) -join ' / ')
$row = $Label + "`t" + $Sc + "`t" + $Na + "`tidle 30/60/120/180 min: " + ($c -join '/') + "`trestarts at min " + ($fires -join ',') + "`tbefore the work ended " + $pre + "`tdup runs " + $dupN + "`tscript " + $sh + "`t" + $kinds
if ($Out) { [IO.File]::AppendAllText($Out, $row + "`r`n", $U8) }
Write-Output $row
