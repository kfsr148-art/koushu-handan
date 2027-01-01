# tebanasu-1257.ps1 (w1257, from w2053 hayamawashi-2053.ps1) -- the w2053 let-go on jibun-saiki.ps1 under both names (KEEP ASCII).
#   powershell -NoProfile -ExecutionPolicy Bypass -File tebanasu-1257.ps1 -Sc T120 -Na jibun-saiki.ps1 -Me ichidai   (or -Na nidaime-jibun-saiki.ps1 -Me nidaime)
#   The way of w2045-kesu/tameshi/hayamawashi-2045.ps1 (a copy home in %TEMP%, -NowEpoch, -Root, a fake shutdown that
#   only appends to sd.txt, no sender in the copy home), and a copy queue: env KAKARI_STORE=<copy home>\store (kakari.js
#   dirStore, the same sha rule), kakari.js copied from ~/.claude (read only). The real ~/.claude and the real queue
#   (GitHub) are never read or written: the run stops before anything when KAKARI_STORE is not the copy store.
#   Queue at minute 0: 9001 taken by nidaime, 9002 taken by ichidai, 9003 sumi (taken by nidaime), 9004 not taken.
#   One timed line at minute 0, then nothing; minutes 0..120 (30 min, 1 hour, 2 hours).
#     T120  -> 1 restart at 30; 9001 let go at 30 and still let go (in the queue, not taken) at 60, 90, 120;
#              one "tebanasu" line in kiroku; 9002, 9003, 9004 as they were; one tebanashita row
#     H120  like T120 but nothing taken by nidaime (9001 not taken) -> 1 restart at 30, the queue text not changed,
#              one tebanashita row "none held"
#     F120  like T120, the fake shutdown fails (rc 1) -> no restart taken, 9001 still taken at 30 and at 45, no
#           tebanasu line (minutes 0..45 only: a failing shutdown is called every minute and 0..120 passes 50 s here)
#   The first three letters of the row are what the script did; "ok" = what the owner's words want.
param([string]$Sc = '', [string]$Na = 'nidaime-jibun-saiki.ps1', [string]$Me = 'nidaime', [string]$Script = '', [string]$Out = '')
$ErrorActionPreference = 'Stop'
if (-not $Script) { $Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'jibun-saiki.ps1' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot 'kekka-tebanasu-1257.tsv' }
$U8 = New-Object System.Text.UTF8Encoding($false)
$E0 = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$T0 = [long]1798815600   # 2027-01-02 00:00:00 JST (a fixed start)
$home2 = Join-Path $env:TEMP ('w1257-tb-' + $Sc + '-' + (Get-Date).ToString('HHmmssfff'))
foreach ($d in 'projects\p', 'nidaime-run', 'iki', 'store\narabi') { New-Item -ItemType Directory -Force -Path (Join-Path $home2 $d) | Out-Null }
$store = Join-Path $home2 'store'
$Ot = 'ichidai'; if ($Me -eq 'ichidai') { $Ot = 'nidaime' }; $env:KAKARI_ME = ''   # w1257: the name comes from machine-role.txt beside kakari.js (second -> nidaime, none -> ichidai)
$env:KAKARI_STORE = $store; $env:KAKARI_SAIYUSEN_DIR = $home2; $env:KAKARI_FREE_MB = '4000'
if ($env:KAKARI_STORE -ne $store -or -not $env:KAKARI_STORE.StartsWith($env:TEMP)) { throw 'not the copy store' }
Copy-Item -LiteralPath (Join-Path $env:USERPROFILE '.claude\kakari.js') -Destination (Join-Path $home2 'kakari.js')
if ($Me -eq 'nidaime') { [IO.File]::WriteAllText((Join-Path $home2 'machine-role.txt'), "second`r`n") }
$sdTxt = Join-Path $home2 'sd.txt'
$sdCmd = Join-Path $home2 'fake-shutdown.cmd'
$rc = 0; if ($Sc -eq 'F120') { $rc = 1 }
[IO.File]::WriteAllText($sdCmd, "@echo %*>>`"$sdTxt`"`r`n@exit /b $rc`r`n")
$sp = Join-Path $home2 $Na
Copy-Item -LiteralPath $Script -Destination $sp
if (Test-Path -LiteralPath (Join-Path $home2 'nidaime-mihari-okuri.ps1')) { throw 'the copy home has the sender' }
$ik = Join-Path $home2 'iki\iki.json'
[IO.File]::WriteAllText($ik, '{"matsu":0}'); [IO.File]::SetLastWriteTimeUtc($ik, $E0.AddSeconds($T0 - 86400))
[IO.File]::WriteAllText((Join-Path $home2 'nidaime-list-shigoto.txt'), "w2001-a.md`r`nw9001-a.md`r`nw9004-a.md`r`n")
[IO.File]::WriteAllText((Join-Path $home2 'nidaime-list-kekka.txt'), "w2001-a.md`r`n")
$t9001 = '{"by":"nidaime","at":' + ($T0 - 600) + '}'; if ($Sc -eq 'H120') { $t9001 = 'null' }
$q = '{"v":1,"seq":4,"saisaki":null,"items":[' +
  '{"waku":"9001","tier":2,"seq":1,"taken":' + $t9001 + ',"kami":["w9001-a.md"],"hashiru":[{"kami":"w9001-a.md","by":"nidaime","at":' + ($T0 - 600) + '}]},' +
  '{"waku":"9002","tier":0,"seq":2,"taken":{"by":"ichidai","at":' + ($T0 - 300) + '}},' +
  '{"waku":"9003","tier":0,"seq":3,"taken":{"by":"nidaime","at":' + ($T0 - 900) + '},"sumi":{"at":' + ($T0 - 100) + '}},' +
  '{"waku":"9004","tier":0,"seq":4,"taken":null}],"iki":{"nidaime":{"at":' + ($T0 - 60) + '},"ichidai":{"at":' + ($T0 - 60) + '}},"kiroku":[]}' + "`n"
if ($Me -eq 'ichidai') { $q = $q.Replace('"nidaime"', '"@X@"').Replace('"ichidai"', '"nidaime"').Replace('"@X@"', '"ichidai"') }
$qf = Join-Path $store 'narabi\narabi.json'
[IO.File]::WriteAllText($qf, $q, $U8)
$jl = Join-Path $home2 'projects\p\a.jsonl'
function At([int]$m) { return $E0.AddSeconds($T0 + 60 * $m) }
function TLine([int]$m) { return ('{"type":"assistant","timestamp":"' + (At $m).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'") + '","message":{"x":1}}' + "`n") }
[IO.File]::WriteAllText($jl, (TLine 0), $U8); [IO.File]::SetLastWriteTimeUtc($jl, (At 0))
function By([string]$w) { $d = ([IO.File]::ReadAllText($qf)) | ConvertFrom-Json; $x = @($d.items | Where-Object { $_.waku -eq $w })[0]; if ($x.taken) { return [string]$x.taken.by } else { return '-' } }
$at = @(); $seen = @{}
$end = 120; if ($Sc -eq 'F120') { $end = 45 }
for ($m = 0; $m -le $end; $m++) {
  $before = 0; if (Test-Path -LiteralPath $sdTxt) { $before = @(Get-Content -LiteralPath $sdTxt).Count }
  $env:KAKARI_NOW = [string]($T0 + 60 * $m + 5)
  $null = & $sp -Root $home2 -NowEpoch ($T0 + 60 * $m + 5) -SdExe $sdCmd
  $after = 0; if (Test-Path -LiteralPath $sdTxt) { $after = @(Get-Content -LiteralPath $sdTxt).Count }
  if ($after -gt $before) { $at += $m }
  if (29, 30, 45, 60, 90, 120 -contains $m) { $seen[$m] = By '9001' }
}
$env:KAKARI_NOW = ''
$d = ([IO.File]::ReadAllText($qf)) | ConvertFrom-Json
$tb = @($d.kiroku | Where-Object { $_.ji -eq 'tebanasu' })
$n = 0; if (Test-Path -LiteralPath $sdTxt) { $n = @(Get-Content -LiteralPath $sdTxt).Count }
$logT = @(); $lf = Join-Path $home2 ([IO.Path]::GetFileNameWithoutExtension($Na) + '.log'); if (Test-Path -LiteralPath $lf) { $logT = @(Get-Content -LiteralPath $lf -Encoding UTF8) }
$tbRows = @($logT | Where-Object { ($_ -split "`t")[1] -eq 'tebanashita' })
$tbNg = @($logT | Where-Object { ($_ -split "`t")[1] -eq 'tebanasu-dekinai' }).Count
$x1 = @($d.items | Where-Object { $_.waku -eq '9001' })[0]
$others = (By '9002') + ',' + (By '9003') + ',' + (By '9004')
$seenT = '29 ' + $seen[29] + ' / 30 ' + $seen[30] + ' / 45 ' + $seen[45] + ' / 60 ' + $seen[60] + ' / 90 ' + $seen[90] + ' / 120 ' + $seen[120]
switch ($Sc) {
  'T120' { $ok = ($n -eq 1 -and ($at -join ',') -eq '30' -and $seen[29] -eq $Me -and $seen[30] -eq '-' -and $seen[60] -eq '-' -and $seen[90] -eq '-' -and $seen[120] -eq '-' -and $tb.Count -eq 1 -and $tb[0].waku -eq '9001' -and @($x1.hashiru).Count -eq 0 -and $others -eq ($Ot + ',' + $Me + ',-') -and $tbRows.Count -eq 1 -and $tbNg -eq 0 -and -not $x1.sumi) }
  'H120' { $ok = ($n -eq 1 -and ($at -join ',') -eq '30' -and $tb.Count -eq 0 -and ([IO.File]::ReadAllText($qf)) -ceq $q -and $tbRows.Count -eq 1 -and $tbRows[0] -like '*none held*' -and $tbNg -eq 0) }
  'F120' { $ok = ($seen[30] -eq $Me -and $seen[45] -eq $Me -and $tb.Count -eq 0 -and $tbRows.Count -eq 0 -and $tbNg -eq 0 -and ([IO.File]::ReadAllText($qf)) -ceq $q) }
  default { throw ('no scenario ' + $Sc) }
}
$kinds = (@($logT | ForEach-Object { $f = $_ -split "`t"; $f[0].Substring(11, 5) + ' ' + $f[1] }) -join ' / ')
$tbWhy = ''; if ($tbRows.Count) { $tbWhy = (($tbRows[0] -split "`t") | Select-Object -Last 1) }
$sh = (Get-FileHash -LiteralPath $Script -Algorithm SHA256).Hash.Substring(0, 12).ToLower()
$row = $Sc + "`t" + $Na + ' ' + $Me + "`t" + $(if ($ok) { 'ok' } else { 'NG' }) + "`tshutdown calls " + $n + ' at min ' + ($at -join ',') + "`t9001 taken by: " + $seenT + "`ttebanasu lines " + $tb.Count + "`t9002,9003,9004: " + $others + "`tscript " + $sh + "`ttebanashita row: " + $tbWhy + "`t" + $kinds
[IO.File]::AppendAllText($Out, $row + "`r`n", $U8)
Write-Output $row
