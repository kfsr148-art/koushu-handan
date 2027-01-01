# tameshi1261-nt.ps1 — 紙 w1261：回り（nidaime-shigoto.ps1）の Get-NoToru を、直した後の字のまま抜き出して写しの列で走らせる（本物の列・gh は触らない）
#   使い方：powershell -NoProfile -File tameshi1261-nt.ps1 <nidaime-shigoto.ps1 の道> <kakari.js の在る dir>
#   列（%TEMP% の手元の置き場）：
#     4001 二代目が 5 分前に「やれない」と残した枠        → 数えない（no）
#     4002 二代目が 20 分前に「やれない」と残した枠       → 数える（15 分を過ぎたので見直しに取りに来る）
#     4003 二代目と一代目が同じ道が無いと残した枠         → 数える（どちらにも無い＝これから作る物）
#     4004 前の kakari が ichidaiDake を付けた枠          → 数える（台の名の印は見ない）
#     4005 最後の段・dai:ichidai、ほかが残っている        → 数えない（最後の段はほかが済むまで）
param([string]$Ps1, [string]$KDir)
$ErrorActionPreference = 'Stop'
$t = $null; $e = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($Ps1, [ref]$t, [ref]$e)
if ($e.Count) { 'parse errors ' + $e.Count; exit 1 }
$fn = $ast.FindAll({ param($a) $a -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $a.Name -eq 'Get-NoToru' }, $true) | Select-Object -First 1
if (-not $fn) { 'Get-NoToru not found'; exit 1 }
. ([scriptblock]::Create($fn.Extent.Text))
function Log([string]$m) { Write-Host ('log: ' + $m) }
$Root = $KDir; $FakeBranch = $null; $NtKeepSec = 0; $NtCutSec = 20; $U8 = New-Object System.Text.UTF8Encoding($false)
$script:ntKey = ''; $script:ntAt = Get-Date '2000-01-01'; $script:ntVal = $null
$st = Join-Path $env:TEMP ('tameshi1261-nt-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force (Join-Path $st 'narabi') | Out-Null
$now = 1800000000
$d = @{ v = 1; seq = 5; saisaki = $null; iki = @{ ichidai = @{ at = $now } }; items = @(
  @{ waku = '4001'; tier = 2; seq = 1; at = 1; taken = $null; sumi = $null; kami = @('w4001-a.md'); yarenai = @{ nidaime = @{ nai = @('~/.claude/a.js'); at = ($now - 300) } } },
  @{ waku = '4002'; tier = 2; seq = 2; at = 1; taken = $null; sumi = $null; kami = @('w4002-a.md'); yarenai = @{ nidaime = @{ nai = @('~/.claude/a.js'); at = ($now - 1200) } } },
  @{ waku = '4003'; tier = 2; seq = 3; at = 1; taken = $null; sumi = $null; kami = @('w4003-a.md'); yarenai = @{ nidaime = @{ nai = @('~/.claude/n.js'); at = ($now - 60) }; ichidai = @{ nai = @('~/.claude/n.js'); at = ($now - 30) } } },
  @{ waku = '4004'; tier = 0; seq = 4; at = 1; taken = $null; sumi = $null; kami = @('w4004-a.md'); ichidaiDake = 1 },
  @{ waku = '4005'; tier = -1; seq = 5; at = 1; taken = $null; sumi = $null; kami = @('w4005-a.md'); ichidaiDake = 1; dai = 'ichidai' }
) }
[IO.File]::WriteAllText((Join-Path $st 'narabi/narabi.json'), ($d | ConvertTo-Json -Depth 8), $U8)
$env:KAKARI_STORE = $st; $env:KAKARI_NOW = [string]$now
$h = Get-NoToru @('w4001-a.md', 'w4002-a.md', 'w4003-a.md', 'w4004-a.md', 'w4005-a.md') -Fresh
$env:KAKARI_STORE = $null; $env:KAKARI_NOW = $null
if ($null -eq $h) { 'Get-NoToru gave null'; exit 1 }
$want = @{ 'w4001-a.md' = $true; 'w4002-a.md' = $false; 'w4003-a.md' = $false; 'w4004-a.md' = $false; 'w4005-a.md' = $true }
$bad = 0
foreach ($k in @($want.Keys | Sort-Object)) {
  $got = $h.ContainsKey($k)
  $ok = ($got -eq $want[$k]); if (-not $ok) { $bad++ }
  $(if ($ok) { '合 ' } else { '落 ' }) + $k + '：' + $(if ($got) { '数えない（no）' } else { '数える' }) + '（はず：' + $(if ($want[$k]) { '数えない' } else { '数える' }) + '）'
}
$(if ($bad) { '落ちた ' + $bad + ' 件' } else { '全部合格' })
exit $bad
