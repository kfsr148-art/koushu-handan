# 紙 1982：ato/nidaime-shigoto.ps1 から Test-Kensan・Push-Kensan・J と紙の決まりの一行（$K1〜$K3・$rulesKensan）だけを
#   字の木（AST）で取り出し、写しの Root で走らせる。本物の ~/.claude には触らない。Put-Text は偽（写しのファイルに書くだけ）。
#   powershell -NoProfile -ExecutionPolicy Bypass -File tameshi-shigoto.ps1 -Shigoto <ato の shigoto> -Root <写しの Root> -Clone <clone> -Kumi <返りの組>
param([string]$Shigoto, [string]$Root, [string]$Clone, [string]$Kumi)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$e = $null; $t = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($Shigoto, [ref]$t, [ref]$e)
foreach ($fn in @('J', 'Test-Kensan', 'Push-Kensan')) {
  $f = $ast.Find({ param($a) $a -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $a.Name -eq $fn }, $true)
  if (-not $f) { throw ('関数が無い：' + $fn) }
  . ([scriptblock]::Create($f.Extent.Text))
}
$asg = $ast.FindAll({ param($a) $a -is [System.Management.Automation.Language.AssignmentStatementAst] -and $a.Left.Extent.Text -in @('$K1', '$K2', '$K3', '$rulesKensan') }, $true)
foreach ($a in $asg) { . ([scriptblock]::Create($a.Extent.Text)) }
$script:logL = New-Object System.Collections.Generic.List[string]
function Log([string]$m) { $script:logL.Add($m) }
$script:puts = 0
function Put-Text([string]$p, [string]$txt, [string]$msg) { $script:puts++; [IO.File]::WriteAllText((Join-Path $Root ('put-' + ($p -replace '/', '_'))), $txt, $U8); return $true }
$DAI = @{ ikiOki = 'iki' }
$Slot = 3
$HandanDir = $Clone
[void](New-Item -ItemType Directory -Force -Path (Join-Path $Root 'iki'))
$rows = @()
foreach ($n in @('au', 'awanai', 'katanashi')) {
  $f = Join-Path $Kumi ($n + '.txt')
  $ans = $(if (Test-Path -LiteralPath $f) { [IO.File]::ReadAllText($f, $U8) } else { "kotae dake`nMARK: OWARI`n" })
  $sw = [Diagnostics.Stopwatch]::StartNew()
  Test-Kensan ('tameshi-' + $n + '.md') $ans
  $rows += ($n + "`t" + $sw.ElapsedMilliseconds + ' ms')
}
# kensan.js が無い Root では何もしない
$Root0 = $Root; $Root = Join-Path $Root0 'nai'; [void](New-Item -ItemType Directory -Force -Path $Root)
$n0 = $script:logL.Count; Test-Kensan 'tameshi-nai.md' "x`nMARK: OWARI"; $rows += ('kensan.js 無し：log の行 ' + ($script:logL.Count - $n0))
$Root = $Root0
Push-Kensan; $p1 = $script:puts
Push-Kensan; $p2 = $script:puts
'--- 秒'; $rows
'--- log'; $script:logL
'--- put（一回目 ' + $p1 + '・新しくない二回目の後 ' + $p2 + '）'
'--- kensan-hi.json'; [IO.File]::ReadAllText((Join-Path $Root 'iki\kensan-hi.json'), $U8)
'--- rulesKensan'; $rulesKensan
