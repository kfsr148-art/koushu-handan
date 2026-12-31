# 紙 2008：前に回した写しの家（%TEMP%\w2008-ninzu12-<Tag>-*）から、回し直さずに数だけ拾って kekka-ninzu12.txt に足す（ninzu12.ps1 -Miru・家は消さない）。
#   引数は ninzu12-zenbu.ps1 の形と同じ値（数の見出しに出すため・数え方は記録だけで決まる）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File ninzu12-miru.ps1 [-Dore A1,A2,...]
param([string[]]$Dore = @('A1', 'A2', 'B', 'C', 'M1', 'MC', 'I1', 'I2'))
$Dore = @($Dore | ForEach-Object { $_ -split ',' } | Where-Object { $_ })   # w2008: -File で渡すと「A1,A2」が一つの字になるので割る
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ato = Join-Path (Split-Path -Parent $here) 'ato\nidaime-shigoto.ps1'
$kekka = Join-Path $here 'kekka-ninzu12.txt'
$U8 = New-Object System.Text.UTF8Encoding($false)
$KATA = @{
  A1 = @('-Nemuru', 3, '-RunMax', 600); A2 = @('-Nemuru', 3, '-RunMax', 600); B = @('-Nemuru', 3, '-RunMax', 600, '-Otosu', 3)
  C = @('-Nemuru', 3, '-RunMax', 240, '-Usual', 40); M1 = @('-Nemuru', 3, '-RunMax', 600); MC = @('-Nemuru', 3, '-RunMax', 240, '-Usual', 40)
  I1 = @('-Kami', 12, '-Nemuru', 3, '-RunMax', 600, '-Mezasu', 4); I2 = @('-Kami', 12, '-Nemuru', 3, '-RunMax', 600, '-Mezasu', 4)
}
foreach ($k in $Dore) {
  $ie = @(Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter ('w2008-ninzu12-' + $k + '-*') -ErrorAction SilentlyContinue | Sort-Object Name | Select-Object -Last 1)
  if (-not $ie -or -not $KATA[$k]) { [IO.File]::AppendAllText($kekka, ('--- ' + $k + '：写しの家が無い' + "`n"), $U8); continue }
  [IO.File]::AppendAllText($kekka, ('--- ' + $k + '（記録から拾った・' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '）' + "`n"), $U8)
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $here 'ninzu12.ps1'), '-Shigoto', $ato, '-Tag', $k, '-Miru', $ie[0].FullName, '-Kekka', $kekka) + $KATA[$k]
  & powershell.exe @a | Out-Null
}
