# basho.ps1 <T> [-Tsukuru] - w1905 proof (w1922: 12 places): show each place wt\1..12 of the copy as sagyouba.ps1 sees it
#   (free and clean / why not / its mark). -Tsukuru makes the missing places first (the steady state:
#   on the real machine the 8 places are made once and used again). Read only otherwise. ASCII only.
param([string]$T, [switch]$Tsukuru)
$ErrorActionPreference = 'Continue'
. (Join-Path $T 'home\.claude\sagyouba.ps1')
$clone = Join-Path $T 'koushu-handan'; $base = Join-Path $T 'wt'
if (-not (Test-Path -LiteralPath $base)) { New-Item -ItemType Directory -Force -Path $base | Out-Null }
for ($i = 1; $i -le 12; $i++) {   # w1922: 8 -> 12
  $dir = Join-Path $base ([string]$i); $mark = $dir + '.tsukau'
  $sw = [Diagnostics.Stopwatch]::StartNew(); $made = ''
  if ($Tsukuru -and -not (Test-Path -LiteralPath $dir)) { $w = New-SgbPlace $clone $dir; $made = ' made in ' + $sw.ElapsedMilliseconds + ' ms' + $(if ($w) { ' (' + $w + ')' } else { '' }) }
  $why = $(if (Test-Path -LiteralPath $dir) { Get-SgbWhy $clone $dir } else { 'missing' })
  $mk = $(if (Test-Path -LiteralPath $mark) { ([IO.File]::ReadAllText($mark)).Trim() + $(if (Test-SgbMarkLive $mark) { ' (live)' } else { ' (not live)' }) } else { '-' })
  $br = $(if (Test-Path -LiteralPath $dir) { ((& git.exe -C $dir branch --show-current 2>$null) -join '') } else { '' })
  [Console]::WriteLine(([string]$i + "`t" + $(if ($why) { 'NOT USED: ' + $why } else { 'free+clean' }) + "`tbranch " + $br + "`tmark " + $mk + $made))
}
