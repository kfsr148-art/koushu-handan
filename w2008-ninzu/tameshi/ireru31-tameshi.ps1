# 紙 2008：ireru31.ps1 を写しの家（%TEMP% の下・消さない）で通す。本物の ~/.claude には当てない。gh は呼ばない（-FakeOut＝偽の送り手）。
#   入る・二度入れる・戻す・二度戻す・指紋違い・置いた後に崩れる・置く前に落ちる・紙が走っている間は待つ（縮めた待ち）、
#   と、数え（枠 1250 足し1・30 分は 0 分に縮めた）：一人に絞った時に異変が一回出て、12 人で働く時は出ない。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File ireru31-tameshi.ps1 [-Kekka <足す所>]
param([string]$Kekka = '')
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent (Split-Path -Parent $here)     # koushu-handan（-Src に渡す所）
$ire = Join-Path (Split-Path -Parent $here) 'ireru31.ps1'
$mae = Join-Path (Split-Path -Parent $here) 'mae\nidaime-shigoto.ps1'
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:TEMP ('w2008-ireru31-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
[void](New-Item -ItemType Directory -Force -Path $base)
function Get-ShaLf([string]$f) { if (-not (Test-Path -LiteralPath $f)) { return '(無い)' }; $b = [IO.File]::ReadAllBytes($f); $ms = New-Object IO.MemoryStream; foreach ($x in $b) { if ($x -ne 13) { $ms.WriteByte($x) } }; $sh = [Security.Cryptography.SHA256]::Create(); return (-join ($sh.ComputeHash($ms.ToArray()) | ForEach-Object { $_.ToString('x2') })).Substring(0, 8) }
function New-Ie([string]$name, [switch]$Crlf) {
  $d = Join-Path $base $name; [void](New-Item -ItemType Directory -Force -Path $d)
  $t = [IO.File]::ReadAllText($mae, $U8); if ($Crlf) { $t = $t.Replace("`n", "`r`n") }
  [IO.File]::WriteAllText((Join-Path $d 'nidaime-shigoto.ps1'), $t, $U8)
  return $d
}
function Invoke-Ire([string]$ie, [string[]]$more) {
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ire, '-Src', $top, '-Ie', $ie, '-LockName', ('Local\w2008-ireru31-' + $PID), '-WaitStepSec', 0.5, '-WaitMaxMin', 0.05, '-NoKazoe') + $more
  $o = & powershell.exe @a 2>&1 | Out-String
  return @{ code = $LASTEXITCODE; out = ($o.Trim() -replace [regex]::Escape($env:USERPROFILE), '<home>') }
}
$rows = @(); $okN = 0; $all = 0
function Add-Row([string]$name, [bool]$ok, [string]$what) { $script:all++; if ($ok) { $script:okN++ }; $script:rows += ((@('NG', 'ok')[[int]$ok]) + ' ' + $name + '：' + $what) }
$ATO8 = Get-ShaLf (Join-Path (Split-Path -Parent $here) 'ato\nidaime-shigoto.ps1')
# 1 入る（家の字は CRLF）
$ie = New-Ie 'ie1' -Crlf
$r = Invoke-Ire $ie @(); Add-Row '入る（CRLF の家）' ($r.code -eq 0 -and (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')) -eq $ATO8) ('rc ' + $r.code + '・後 ' + (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')))
$r = Invoke-Ire $ie @(); Add-Row '二度入れる' ($r.code -eq 0 -and $r.out -match 'もう入っている') ('rc ' + $r.code)
$r = Invoke-Ire $ie @('-Modosu'); Add-Row '戻す' ($r.code -eq 0 -and (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')) -eq '0cd24d69') ('rc ' + $r.code + '・後 ' + (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')))
$r = Invoke-Ire $ie @('-Modosu'); Add-Row '二度戻す' ($r.code -eq 0 -and $r.out -match 'もう戻っている') ('rc ' + $r.code)
# 2 指紋違い
$ie = New-Ie 'ie2'; [IO.File]::AppendAllText((Join-Path $ie 'nidaime-shigoto.ps1'), "# x`n", $U8); $h0 = Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')
$r = Invoke-Ire $ie @(); Add-Row '指紋違い' ($r.code -eq 1 -and (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')) -eq $h0) ('rc ' + $r.code + '・字はそのまま')
# 3 置いた後に崩れる／置く前に落ちる
$ie = New-Ie 'ie3'; $r = Invoke-Ire $ie @('-Otosu', 'ato'); Add-Row '置いた後に崩れる' ($r.code -eq 1 -and (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')) -eq '0cd24d69') ('rc ' + $r.code + '・前の字に戻った')
$ie = New-Ie 'ie4'; $r = Invoke-Ire $ie @('-Otosu', 'naka'); Add-Row '置く前に落ちる' ($r.code -eq 1 -and (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')) -eq '0cd24d69') ('rc ' + $r.code)
# 4 紙が走っている（slot の錠に生きた pid＝この試しの pid）→ 待ち切って入れない
$ie = New-Ie 'ie5'; [IO.File]::WriteAllText((Join-Path $ie 'nidaime-slot-3.lock'), [string]$PID, $U8)
$r = Invoke-Ire $ie @(); Add-Row '紙が走っている' ($r.code -eq 1 -and $r.out -match '動いたまま' -and (Get-ShaLf (Join-Path $ie 'nidaime-shigoto.ps1')) -eq '0cd24d69') ('rc ' + $r.code)
# 5 数え（-Kazoe・30 分は 0 分に縮めた・空きは 20000 MB の偽）
function New-KazoeIe([string]$name, [int]$hito) {
  $d = Join-Path $base $name; [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'nidaime-run'))
  $ps = @(1..24 | ForEach-Object { 'w9208-kazoe-' + $_.ToString('00') + '.md' })
  [IO.File]::WriteAllText((Join-Path $d 'nidaime-list-shigoto.txt'), (($ps -join "`r`n") + "`r`n"), $U8)
  [IO.File]::WriteAllText((Join-Path $d 'nidaime-list-kekka.txt'), "w9208-kazoe-01.md`r`n", $U8)
  for ($i = 1; $i -le $hito; $i++) {
    [IO.File]::WriteAllText((Join-Path $d ('nidaime-slot-' + $i + '.lock')), [string]$PID, $U8)
    [IO.File]::WriteAllText((Join-Path $d ('nidaime-run\' + $ps[$i] + '.txt')), ([string]$PID + '|0'), $U8)
  }
  return $d
}
foreach ($c in @(@{ n = 'kazoe-hitori'; h = 1; want = $true }, @{ n = 'kazoe-12'; h = 12; want = $false })) {
  $d = New-KazoeIe $c.n $c.h; $fo = Join-Path $d 'okurite'
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ire, '-Kazoe', '-Ie', $d, '-KazoeMin', 0, '-FakeOut', $fo, '-FakeFreeMb', 20000)
  $sw = [Diagnostics.Stopwatch]::StartNew(); $o = & powershell.exe @a 2>&1 | Out-String; $ms = $sw.ElapsedMilliseconds
  $ih = Test-Path -LiteralPath (Join-Path $fo 'w2008-ninzu-ihen.md'); $kz = Test-Path -LiteralPath (Join-Path $fo 'w2008-kazoe30.md')
  $ihN = @(Get-Content -LiteralPath (Join-Path $d 'ireru31.log') -Encoding UTF8 | Where-Object { $_ -match '^異変' }).Count
  Add-Row ('数え（働く ' + $c.h + ' 人・待つ紙 ' + (23 - $c.h) + '）') ($kz -and ($ih -eq $c.want) -and $ihN -eq [int]$c.want) ('数えの kekka ' + $kz + '・異変の kekka ' + $ih + '・異変の行 ' + $ihN + '・' + $ms + ' ms・' + (($o.Trim() -split "`n")[-1] -replace '^ireru31: ', ''))
}
# 6 入れた時に数えを切り離して起こす（数え 0.05 分＝3 秒・家の窓は待たずに終わる）
$ie = New-Ie 'ie6'; $fo = Join-Path $ie 'okurite'
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ire, '-Src', $top, '-Ie', $ie, '-LockName', ('Local\w2008-ireru31-' + $PID), '-NoKekka', '-KazoeMin', 0.05, '-FakeOut', $fo, '-FakeFreeMb', 20000)
$sw = [Diagnostics.Stopwatch]::StartNew(); $o = & powershell.exe @a 2>&1 | Out-String; $s1 = [Math]::Round($sw.Elapsed.TotalSeconds, 1)
$dl = (Get-Date).AddSeconds(20); while (-not (Test-Path -LiteralPath (Join-Path $fo 'w2008-kazoe30.md')) -and (Get-Date) -lt $dl) { Start-Sleep -Milliseconds 500 }
$s2 = [Math]::Round($sw.Elapsed.TotalSeconds, 1)
Add-Row '入れた後に数えを切り離す' ($o -match '切り離して起こした' -and (Test-Path -LiteralPath (Join-Path $fo 'w2008-kazoe30.md'))) ('入れる一行は ' + $s1 + ' 秒で終わった・数えの kekka は ' + $s2 + ' 秒目に在った（待つ紙 0 なので異変無し）')
$out = @('ireru31 の試し（' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '・後の字 ' + $ATO8 + '）：' + $okN + ' / ' + $all + ' ok') + $rows + @('  家：' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>'))
$out | ForEach-Object { Write-Output $_ }
if ($Kekka) { [IO.File]::AppendAllText($Kekka, (($out -join "`n") + "`n"), $U8) }
