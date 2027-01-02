# hataraki-dai.ps1 - w1923 (w1945: n 8 -> 12, the second machine form of w1930): the ONE place where the worker scripts read which machine they run on.
#   Dot-sourced by nidaime-shigoto.ps1 and nidaime-iki.ps1 (ASCII only: Windows PowerShell 5.1 reads a
#   file without a BOM in the ANSI code page).
#
#   Reads <Root>\hataraki-dai.json (UTF-8, one JSON object). No file / unreadable / a key missing ->
#   the value the second machine has used up to now (so the second machine runs exactly as before
#   without the file). Keys (all optional):
#     dai      : 'ichidai' | 'nidaime'  name on the queue (kakari.js / kami-in.js KAKARI_ME)
#     daiNo    : 1 | 2                  omosa-kazoe.js --dai
#     machine  : 'first' | 'second'     word in the head of every kekka ("/ machine: <word>")
#     n        : 1..12                  workers at once (also the number of work places <sgbBase>\1..n)
#     yukaMB   : free MB under which no new worker is started (MEM_YUKA_MB; nidaime-mem.txt yuka= still wins)
#     sgbBase  : the folder of the work places, relative to the home (or a full path)
#     edaMae   : the head of the branch cut for a paper ('nidaime/w' -> nidaime/w<paper>)
#     ikiOki   : the folder on branch nidaime the alive sheets go to ('iki' -> iki/iki.json)
#     yotei    : the name of the scheduled task (only written in the log; nothing registers it here)
#     kotoba   : the first words of the rules line given to claude ("this is the ... machine")
# w1325: the numbers of the rules are read from ONE sheet, <Root>\kimari.json (env KIMARI_JSON: proof runs only).
#   Get-Kimari <Root> <key> <now value> [min] [max] -> the sheet's atai when it is a number in [min, max];
#   no sheet / unreadable / no key / out of range -> the now value (the machine never stops on it).
function Get-Kimari([string]$Root, [string]$Kagi, $Ima, [double]$Min = 0, [double]$Max = [double]::MaxValue) {
  $f = $env:KIMARI_JSON; if (-not $f) { $f = Join-Path $Root 'kimari.json' }
  if ($script:kimariF -ne $f) {
    $script:kimariF = $f; $script:kimariJ = $null
    try { if (Test-Path -LiteralPath $f) { $script:kimariJ = [IO.File]::ReadAllText($f, (New-Object System.Text.UTF8Encoding($false))).TrimStart([char]0xFEFF) | ConvertFrom-Json } } catch { $script:kimariJ = $null }
  }
  if ($null -eq $script:kimariJ -or $null -eq $script:kimariJ.kimari) { return $Ima }
  $r = $script:kimariJ.kimari.$Kagi
  if ($null -eq $r -or $null -eq $r.atai) { return $Ima }
  $v = $r.atai
  if (-not ($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal])) { return $Ima }
  if ([double]$v -lt $Min -or [double]$v -gt $Max) { return $Ima }
  if ($Ima -is [int]) { return [int]$v }
  return $v
}
function Get-HatarakiDai([string]$Root) {
  $d = [ordered]@{
    dai = 'nidaime'; daiNo = 2; machine = 'second'; n = (Get-Kimari $Root 'dai.n' 12 1 12); yukaMB = (Get-Kimari $Root 'dai.yukaMB' 1500 0 99999)
    sgbBase = 'Desktop\mahjong\wt'; edaMae = 'nidaime/w'; ikiOki = 'iki'; yotei = 'ClaudeNidaime'
    kotoba = 'this is the second machine, and it works the SAME as the first machine (w1166)'
    from = 'default (no hataraki-dai.json)'
  }
  $f = Join-Path $Root 'hataraki-dai.json'
  if (-not (Test-Path -LiteralPath $f)) { return $d }
  try {
    $j = [IO.File]::ReadAllText($f, (New-Object System.Text.UTF8Encoding($false))) | ConvertFrom-Json
  } catch { $d.from = 'default (hataraki-dai.json unreadable: ' + $_.Exception.Message + ')'; return $d }
  $bad = @()
  if ($j.dai) { if ([string]$j.dai -match '^(ichidai|nidaime)$') { $d.dai = [string]$j.dai } else { $bad += 'dai' } }
  if ($j.daiNo) { if ([string]$j.daiNo -match '^[12]$') { $d.daiNo = [int]$j.daiNo } else { $bad += 'daiNo' } }
  if ($j.machine) { if ([string]$j.machine -match '^(first|second)$') { $d.machine = [string]$j.machine } else { $bad += 'machine' } }
  if ($j.n) { if ([string]$j.n -match '^([1-9]|1[0-2])$') { $d.n = [int]$j.n } else { $bad += 'n' } }
  if ($j.yukaMB) { if ([string]$j.yukaMB -match '^[0-9]{3,5}$') { $d.yukaMB = [int]$j.yukaMB } else { $bad += 'yukaMB' } }
  if ($j.sgbBase) { $d.sgbBase = [string]$j.sgbBase }
  if ($j.edaMae) { if ([string]$j.edaMae -match '^[A-Za-z0-9._-]+/w$') { $d.edaMae = [string]$j.edaMae } else { $bad += 'edaMae' } }
  if ($j.ikiOki) { if ([string]$j.ikiOki -match '^[A-Za-z0-9._-]+$') { $d.ikiOki = [string]$j.ikiOki } else { $bad += 'ikiOki' } }
  if ($j.yotei) { $d.yotei = [string]$j.yotei }
  if ($j.kotoba) { $d.kotoba = [string]$j.kotoba }
  $d.from = 'hataraki-dai.json' + $(if ($bad.Count) { ' (kept the default of: ' + ($bad -join ',') + ')' } else { '' })
  return $d
}
function Get-HatarakiBase($d) {
  $b = [string]$d.sgbBase
  if ([IO.Path]::IsPathRooted($b)) { return $b }
  return (Join-Path $env:USERPROFILE $b)
}
