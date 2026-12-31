# 紙 2008：ninzu12.ps1 の試しを全部、順に一本ずつ回し、結果を kekka-ninzu12.txt に足す（窓が切り離して回す物・一回り 3〜5 分、全部で 25〜35 分の見込み）。
#   直した後（../ato）：A1・A2＝12 人同時で二回／B＝途中で 3 人落とす／C＝回し手の残りが少ない（RunMax 240・いつもの長さ 40 秒）。
#   直す前（../mae）：M1＝A と同じ形（24 枚が終わるまでの秒を並べる）／MC＝C と同じ形。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File ninzu12-zenbu.ps1 [-Dore A1,A2,B,C,M1,MC]
#   一代目（枠 1250 足し2）：I1・I2＝-IchiIe に ireru30-ninzu.sh が入れた写しの家を渡すと、その家の字で四人が続けて起きるかを二回（譲る 600 秒は 5 秒に縮める）。
param([string[]]$Dore = @('A1', 'A2', 'B', 'C', 'M1', 'MC'), [string]$IchiIe = '')
$Dore = @($Dore | ForEach-Object { $_ -split ',' } | Where-Object { $_ })   # w2008: -File で渡すと「A1,A2」が一つの字になるので割る
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ato = Join-Path (Split-Path -Parent $here) 'ato\nidaime-shigoto.ps1'
$mae = Join-Path (Split-Path -Parent $here) 'mae\nidaime-shigoto.ps1'
$kekka = Join-Path $here 'kekka-ninzu12.txt'
$U8 = New-Object System.Text.UTF8Encoding($false)
$KATA = [ordered]@{
  A1 = @{ s = $ato; a = @('-Nemuru', 3, '-RunMax', 600) }
  A2 = @{ s = $ato; a = @('-Nemuru', 3, '-RunMax', 600) }
  B  = @{ s = $ato; a = @('-Nemuru', 3, '-RunMax', 600, '-Otosu', 3) }
  C  = @{ s = $ato; a = @('-Nemuru', 3, '-RunMax', 240, '-Usual', 40) }
  M1 = @{ s = $mae; a = @('-Nemuru', 3, '-RunMax', 600) }
  MC = @{ s = $mae; a = @('-Nemuru', 3, '-RunMax', 240, '-Usual', 40) }
}
if ($IchiIe) {
  $ichi = Join-Path (Split-Path -Parent (Split-Path -Parent $here)) 'w2002-ichi\ato\nidaime-shigoto.ps1'
  foreach ($k in 'I1', 'I2') { $KATA[$k] = @{ s = $ichi; a = @('-Kami', 12, '-Nemuru', 3, '-RunMax', 600, '-IeMoto', $IchiIe, '-Yuzuru', 5, '-Mezasu', 4) } }
  if (-not $PSBoundParameters.ContainsKey('Dore')) { $Dore = @($Dore) + @('I1', 'I2') }
}
foreach ($k in $Dore) {
  $x = $KATA[$k]; if (-not $x) { continue }
  [IO.File]::AppendAllText($kekka, ('--- ' + $k + ' ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`n"), $U8)
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $here 'ninzu12.ps1'), '-Shigoto', $x.s, '-Tag', $k, '-WaitSec', 900, '-Kekka', $kekka) + $x.a
  & powershell.exe @a | Out-Null
}
[IO.File]::AppendAllText($kekka, ('--- owari ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`n"), $U8)
