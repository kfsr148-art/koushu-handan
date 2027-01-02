# 枠 1316：push-mine.ps1 の Repair-Autostash だけを取り出し、写しの倉で stash が残るか・残すかを見る（git push は打たない）
#   powershell -NoProfile -File repair1316.ps1 -Ps1 <push-mine.ps1> -Root <写しの置き場>
param([string]$Ps1, [string]$Root)
$ErrorActionPreference = 'Stop'
$t = $null; $e = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($Ps1, [ref]$t, [ref]$e)
$fn = $ast.FindAll({ param($a) $a -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $a.Name -eq 'Repair-Autostash' }, $true) | Select-Object -First 1
if (-not $fn) { Write-Output 'NO-FUNC'; exit 1 }
. ([scriptblock]::Create($fn.Extent.Text))
function New-Kura([string]$d) {
  New-Item -ItemType Directory -Force $d | Out-Null
  & git.exe -C $d init -q -b main; & git.exe -C $d config user.email t@t; & git.exe -C $d config user.name t; & git.exe -C $d config core.autocrlf false
  Set-Content -LiteralPath (Join-Path $d 'state.json') -Value 's0' -NoNewline
  Set-Content -LiteralPath (Join-Path $d 'b.txt') -Value 'b0' -NoNewline
  & git.exe -C $d add -A; & git.exe -C $d commit -q -m hajime
}
$ErrorActionPreference = 'Continue'
# 一：常駐が state.json を書き換え、b.txt は stash の字へ戻る。全部戻せるので stash は落ちるはず
$d1 = Join-Path $Root 'r1'; New-Kura $d1
Set-Content -LiteralPath (Join-Path $d1 'state.json') -Value 's1' -NoNewline
Set-Content -LiteralPath (Join-Path $d1 'b.txt') -Value 'b1' -NoNewline
& git.exe -C $d1 stash -q
Set-Content -LiteralPath (Join-Path $d1 'state.json') -Value 's2' -NoNewline
$r = Repair-Autostash $d1 0 @()
$n1 = @(& git.exe -C $d1 stash list).Count
$b1 = Get-Content -LiteralPath (Join-Path $d1 'b.txt') -Raw; $s1 = Get-Content -LiteralPath (Join-Path $d1 'state.json') -Raw
Write-Output ('ichi ok=' + $r.Ok + ' stash=' + $n1 + ' b=' + $b1 + ' state=' + $s1 + ' msg=' + ($r.Msgs -join '|'))
# 二：書き換えられたファイルが先に入った commit（Theirs）と重なる。stash は残すはず
$d2 = Join-Path $Root 'r2'; New-Kura $d2
Set-Content -LiteralPath (Join-Path $d2 'state.json') -Value 's1' -NoNewline
Set-Content -LiteralPath (Join-Path $d2 'b.txt') -Value 'b1' -NoNewline
& git.exe -C $d2 stash -q
Set-Content -LiteralPath (Join-Path $d2 'state.json') -Value 's2' -NoNewline
$r = Repair-Autostash $d2 0 @('state.json')
Write-Output ('ni ok=' + $r.Ok + ' stash=' + @(& git.exe -C $d2 stash list).Count + ' msg=' + ($r.Msgs -join '|'))
# 三：戻せない（b.txt が Theirs に在り、今は HEAD の字）。偽で stash は残すはず
$d3 = Join-Path $Root 'r3'; New-Kura $d3
Set-Content -LiteralPath (Join-Path $d3 'b.txt') -Value 'b1' -NoNewline
& git.exe -C $d3 stash -q
$r = Repair-Autostash $d3 0 @('b.txt')
Write-Output ('san ok=' + $r.Ok + ' stash=' + @(& git.exe -C $d3 stash list).Count + ' msg=' + ($r.Msgs -join '|'))
# 四：前から stash が一つ在り、この取り込みで二つ増えた（増えたのが一つでない）。残すはず
$d4 = Join-Path $Root 'r4'; New-Kura $d4
Set-Content -LiteralPath (Join-Path $d4 'b.txt') -Value 'bx' -NoNewline; & git.exe -C $d4 stash -q
Set-Content -LiteralPath (Join-Path $d4 'b.txt') -Value 'by' -NoNewline; & git.exe -C $d4 stash -q
Set-Content -LiteralPath (Join-Path $d4 'state.json') -Value 's1' -NoNewline
Set-Content -LiteralPath (Join-Path $d4 'b.txt') -Value 'b1' -NoNewline
& git.exe -C $d4 stash -q
Set-Content -LiteralPath (Join-Path $d4 'state.json') -Value 's2' -NoNewline
$r = Repair-Autostash $d4 1 @()
Write-Output ('yon ok=' + $r.Ok + ' stash=' + @(& git.exe -C $d4 stash list).Count + ' msg=' + ($r.Msgs -join '|'))
