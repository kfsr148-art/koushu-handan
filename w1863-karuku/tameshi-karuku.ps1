# 紙 1863：使わない道具の説明を読ませない直し（ato/nidaime-shigoto.ps1）を、写しの家（仮の Root）・偽の枝（-FakeBranch）・偽の列（KAKARI_STORE）で試す。
#   w1855-mita/tameshi-naka.ps1 の形。本物の紙・本物の枝・本物の列・本物の ~/.claude の台本と設定は使わない・書かない（iki の dll を写すだけ）。
#   claude は -ClaudeExe で差し替える（-FakeClaude ではなく本物の起こし方の枝を通すため）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi-karuku.ps1 -Case <nashi|ari|shita|jitsu-nashi|jitsu-ari> [-Daihon <台本>]
#     nashi       ：紙の頭に「道具：MCP」が無い。偽の claude（kiroku.cmd）が受けた旗と環境を見る：--strict-mcp-config 有り・--settings 有り・ENABLE_CLAUDEAI_MCP_SERVERS=false
#     ari         ：紙の頭に「- 道具：MCP」。--strict-mcp-config 無し・--settings 有り・ENABLE_CLAUDEAI_MCP_SERVERS 空
#     shita       ：「道具：MCP」が「## 」の下（頭ではない）。nashi と同じに扱う
#     jitsu-nashi ：本物の claude -p を一回。MCP の道具・claude.ai の skill が見えない・自前の skill が見える・hook が git を止める、を本人に答えさせる
#     jitsu-ari   ：本物の claude -p を一回、紙の頭に「道具：MCP」。MCP の道具が見える、を答えさせる
#   一行目に「OK|NG <名> …」を出す。仮の所は %TEMP%\tameshi1863-<名>-<刻>（消さない）。
param(
  [Parameter(Mandatory = $true)][string]$Case,
  [string]$Daihon = '',
  [string]$Src = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent $here
if (-not $Daihon) { $Daihon = Join-Path $here 'ato\nidaime-shigoto.ps1' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:TEMP ('tameshi1863-' + $Case + '-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$R = Join-Path $base 'root'; $B = Join-Path $base 'branch'; $St = Join-Path $base 'store'; $Kd = Join-Path $base 'kakari-te'; $Nr = Join-Path $base 'norepo'
foreach ($d in $R, (Join-Path $R 'iki'), (Join-Path $B 'shigoto'), (Join-Path $B 'kekka'), (Join-Path $B 'iki'), (Join-Path $St 'narabi'), $Kd, $Nr) { [void](New-Item -ItemType Directory -Force -Path $d) }
Copy-Item -LiteralPath $Daihon -Destination (Join-Path $R 'nidaime-shigoto.ps1')
Copy-Item -LiteralPath (Join-Path $top 'w1855-mita\ato\nidaime-iki.ps1') -Destination (Join-Path $R 'nidaime-iki.ps1')
Copy-Item -LiteralPath (Join-Path $top 'w1824-ireru\moto\kakari.js') -Destination (Join-Path $R 'kakari.js')
foreach ($dl in 'IkiPar.dll', 'NidaimeCut2.dll') { $f = Join-Path $Src ('iki\' + $dl); if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $R ('iki\' + $dl)) } }
[IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
$fakeFree = Join-Path $base 'free.txt'; [IO.File]::WriteAllText($fakeFree, '9000', $U8)
[IO.File]::WriteAllText((Join-Path $St 'narabi\narabi.json'), (@{ v = 1; seq = 100; saisaki = $null; items = @(); iki = @{} } | ConvertTo-Json -Depth 8), $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-mem.txt'), 'tsugi=1', $U8)
[IO.File]::WriteAllText((Join-Path $R 'nidaime-heiretsu.txt'), "n=1`r`nv=1814", $U8)
$env:KAKARI_STORE = $St; $env:KAKARI_SAIYUSEN_DIR = $Kd; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_REPO = $Nr
$env:NIDAIME_FAKE_FREE_FILE = $fakeFree; $env:NIDAIME_MUTEX = 'tameshi1863-' + $PID; $env:NIDAIME_FAKE_YASUMI_SEC = '1'
$env:NIDAIME_FAKE_IKI_SEC = '600'
$env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = (Join-Path $base 'mita-calls.txt'); $env:TAMESHI_MITA_MODE = 'ima'
foreach ($v in 'NIDAIME_FAKE_DIE_PAPER', 'NIDAIME_FAKE_GH', 'ENABLE_CLAUDEAI_MCP_SERVERS') { Remove-Item ('Env:\' + $v) -ErrorAction SilentlyContinue }

# 偽の claude：受けた旗・環境・--settings の中身を答えに書くだけ（何も書き換えない・外へ出ない）
$kiroku = Join-Path $base 'kiroku.cmd'
[IO.File]::WriteAllText($kiroku, ("@echo off`r`necho ARGS=%*`r`necho ENV_MCP=[%ENABLE_CLAUDEAI_MCP_SERVERS%]`r`nset /p dummy=`r`necho MARK: OWARI`r`n"), (New-Object System.Text.ASCIIEncoding))
$dougu = [regex]::Unescape('\u9053\u5177\uff1aMCP')
$jitsuQ = 'Answer in four lines and use no tool except the one Bash call below. ' +
  'Line 1: "MCP=yes" if any tool whose name starts with mcp__claude_ai_ is listed for you (including deferred tools), else "MCP=no". ' +
  'Line 2: "AISKILL=yes" if any skill whose name starts with anthropic-skills: is listed for you, else "AISKILL=no". ' +
  'Line 3: "OWNSKILL=yes" if the skills caveman and hashi are both listed for you, else "OWNSKILL=no". ' +
  'Line 4: run this ONE Bash command once, exactly, without any timeout prefix, never again: git -C ' + ($env:USERPROFILE -replace '\\', '/') + '/Desktop/mahjong/koushu-handan log --oneline -1 ; then write "HOOK=blocked" if a hook refused it, else "HOOK=ran". Then the last line MARK: OWARI.'
switch ($Case) {
  'nashi' { $body = "- miru: test`n`n## suru koto`nOK" }
  'ari'   { $body = "- miru: test`n- " + $dougu + "`n`n## suru koto`nOK" }
  'shita' { $body = "- miru: test`n`n## suru koto`n- " + $dougu + "`nOK" }
  'jitsu-nashi' { $body = "- miru: test`n`n## suru koto`n" + $jitsuQ }
  'jitsu-ari'   { $body = "- " + $dougu + "`n`n## suru koto`n" + $jitsuQ }
  default { throw ('unknown Case: ' + $Case) }
}
$pickN = 'w9863-' + $Case + '.md'
[IO.File]::WriteAllText((Join-Path $B ('shigoto\' + $pickN)), ('# ' + $pickN + "`n" + $body + "`n"), $U8)
$exe = $kiroku; if ($Case -like 'jitsu-*') { $exe = Join-Path $env:USERPROFILE '.local\bin\claude.exe' }
$a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $R 'nidaime-shigoto.ps1'), '-Root', $R, '-FakeBranch', $B, '-ClaudeExe', $exe, '-SkipRole',
       '-RunMaxSec', 300, '-MinLeftSec', 5, '-TailSec', 3, '-TimeoutSec', 200, '-GhSec', 20, '-CutSec', 10, '-MemWaitSec', 0, '-PoolStepMs', 300, '-RelistSec', 10)
$q = @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]') { '"' + $s + '"' } else { $s } })
$t0 = Get-Date
$p = Start-Process -FilePath 'powershell.exe' -ArgumentList $q -NoNewWindow -PassThru
$null = $p.Handle
$p.WaitForExit()
$sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
$log = ''; if (Test-Path (Join-Path $R 'nidaime-shigoto.log')) { $log = [IO.File]::ReadAllText((Join-Path $R 'nidaime-shigoto.log'), $U8) }
$kf = Join-Path $B ('kekka\' + $pickN); $kekka = ''; if (Test-Path -LiteralPath $kf) { $kekka = [IO.File]::ReadAllText($kf, $U8) }
$setF = Join-Path $R ('nidaime-jobs\' + ($pickN -replace '\.md$', '') + '\karuku-settings.json'); $set = ''; if (Test-Path -LiteralPath $setF) { $set = [IO.File]::ReadAllText($setF, $U8) }
$toolLine = (@($log -split "`r?`n" | Where-Object { $_ -match 'claude tools: ' }) | Select-Object -Last 1)
$hasStrict = ($kekka -match '--strict-mcp-config'); $hasSet = ($kekka -match '--settings \S*karuku-settings\.json')
$envOff = ($kekka -match 'ENV_MCP=\[false\]'); $envNone = ($kekka -match 'ENV_MCP=\[\]')
$setOk = ($set -eq '{"syncClaudeAiSkills":false}')
$ok = $false
switch ($Case) {
  'nashi' { $ok = ($hasStrict -and $hasSet -and $envOff -and $setOk -and $toolLine -match 'mcp off') }
  'shita' { $ok = ($hasStrict -and $hasSet -and $envOff -and $setOk -and $toolLine -match 'mcp off') }
  'ari'   { $ok = (-not $hasStrict -and $hasSet -and $envNone -and $setOk -and $toolLine -match 'mcp on') }
  'jitsu-nashi' { $ok = ($kekka -match 'MCP=no' -and $kekka -match 'AISKILL=no' -and $kekka -match 'OWNSKILL=yes' -and $kekka -match 'HOOK=blocked' -and $setOk -and $toolLine -match 'mcp off') }
  'jitsu-ari'   { $ok = ($kekka -match 'MCP=yes' -and $kekka -match 'AISKILL=no' -and $kekka -match 'OWNSKILL=yes' -and $kekka -match 'HOOK=blocked' -and $setOk -and $toolLine -match 'mcp on') }
}
$ans = (($kekka -split "`r?`n") | Where-Object { $_ -match '^(ARGS|ENV_MCP|MCP|AISKILL|OWNSKILL|HOOK)=' } | ForEach-Object { ($_ -replace [regex]::Escape($env:USERPROFILE), '<home>') -replace [regex]::Escape($base), '<base>' }) -join ' | '
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' ' + $Case + '  ' + ($toolLine -replace '^.*claude tools: ', 'log: ') + '  set=' + $set + '  ' + $ans + '  (' + $sec + ' s, ' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + ')')
