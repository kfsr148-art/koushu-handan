# 紙 1930 の 2：写しの家で「head の段が来ない回」を 30 分ぶん作り、naka の段（5 分おき）だけで見張りの重さの数が出るかを見る。
#   前の形（本物の今の nidaime-iki.ps1 の写し）と後の形（w1930-haru/ato/nidaime-iki.ps1）を同じ手順で回す。
#   時計は進めず、段と段の間に iki\omosa.json・omosa.json.tmp・omosa.pid の刻を 5 分ずつ昔へずらして「5 分たった」を作る。
#   数え（omosa-kazoe.js）は偽の物（kazoe-nise.js：空の数を書いて呼ばれた刻を控えるだけ）・mita の読みは偽の gh（w1855-mita）。
#   本物の ~/.claude・枝・gh は使わない（本物の nidaime-iki.ps1 は -Iki で渡された写しを読むだけ）。
#   始めの形：21:32 の head で数が出た後と同じ（omosa.json は 3 分前・omosa.pid も 3 分前・数えは走っていない）。
#   使い方（前面 30 秒に収めるため段を割って回す）：
#     naka30.ps1 -Iki <nidaime-iki.ps1> -T <仮の所> -Kara 0 -Made 2   …   -Kara 6 -Made 6
#     naka30.ps1 -T <仮の所> -Matome
param([string]$Iki = '', [Parameter(Mandatory = $true)][string]$T, [int]$Kara = 0, [int]$Made = 6, [switch]$Matome)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$top = Split-Path -Parent (Split-Path -Parent $here)
$R = Join-Path $T 'root'; $ik = Join-Path $R 'iki'
$om = Join-Path $ik 'omosa.json'; $omT = $om + '.tmp'; $omP = Join-Path $ik 'omosa.pid'
$stF = Join-Path $T 'steps.tsv'; $calls = Join-Path $R 'kazoe-calls.txt'
function Get-Calls { if (Test-Path -LiteralPath $calls) { return @(Get-Content -LiteralPath $calls).Count }; return 0 }
function Shift-Old([double]$sec) { foreach ($f in $om, $omT, $omP) { if (Test-Path -LiteralPath $f) { $i = Get-Item -LiteralPath $f; $i.LastWriteTime = $i.LastWriteTime.AddSeconds(-$sec) } } }
function Age([string]$f) { if (-not (Test-Path -LiteralPath $f)) { return '無い' }; return ([Math]::Round(((Get-Date) - (Get-Item -LiteralPath $f).LastWriteTime).TotalMinutes, 1)).ToString() + '分' }
if ($Matome) {
  $rows = @(Get-Content -LiteralPath $stF -Encoding UTF8)
  $starts = @($rows | Where-Object { ($_ -split "`t")[2] -eq 'kazoe 始め' }).Count
  $moved = @($rows | Where-Object { ($_ -split "`t")[3] -eq 'omosa.json 新しく' }).Count
  $rows | ForEach-Object { Write-Output $_ }
  Write-Output ('まとめ：30 分（naka 7 回・head 0 回）で 数えの始め ' + $starts + ' 回・omosa.json が新しくなった ' + $moved + ' 回')
  exit 0
}
if ($Kara -eq 0) {
  foreach ($d in $R, $ik) { [void](New-Item -ItemType Directory -Force -Path $d) }
  Copy-Item -LiteralPath $Iki -Destination (Join-Path $R 'nidaime-iki.ps1') -Force
  Copy-Item -LiteralPath (Join-Path $here 'kazoe-nise.js') -Destination (Join-Path $R 'omosa-kazoe.js') -Force
  [IO.File]::WriteAllText((Join-Path $R 'machine-role.txt'), 'second', $U8)
  [IO.File]::WriteAllText($om, '{"v":1,"dai":2,"rows":[]}' + "`n", $U8)
  [IO.File]::WriteAllText($omP, '999999', $U8)
  Shift-Old 180
  [IO.File]::WriteAllText($stF, '', $U8)
}
$env:NIDAIME_FAKE_MITA_GH = Join-Path $top 'w1855-mita\tameshi-mita-gh.ps1'; $env:TAMESHI_MITA_LOG = (Join-Path $T 'mita-calls.txt'); $env:TAMESHI_MITA_MODE = 'ima'
for ($k = $Kara; $k -le $Made; $k++) {
  if ($k -gt 0) { Shift-Old 300 }   # 前の段から 5 分たった
  $c0 = Get-Calls; $m0 = $(if (Test-Path -LiteralPath $om) { (Get-Item -LiteralPath $om).LastWriteTimeUtc } else { [datetime]::MinValue })
  $sw = [Diagnostics.Stopwatch]::StartNew()
  & (Join-Path $R 'nidaime-iki.ps1') -Root $R -Stage naka -Matsu 3 -ListState ok -Hataraki 12 -NoTitle
  $ms = $sw.ElapsedMilliseconds
  $dl = (Get-Date).AddSeconds(5); while ((Get-Date) -lt $dl -and (Test-Path -LiteralPath $omP)) { $p = ''; try { $p = ([IO.File]::ReadAllText($omP)).Trim() } catch { }; if (-not ($p -match '^[0-9]+$' -and (Get-Process -Id ([int]$p) -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -eq 'node' }))) { break }; Start-Sleep -Milliseconds 200 }
  $c1 = Get-Calls; $m1 = $(if (Test-Path -LiteralPath $om) { (Get-Item -LiteralPath $om).LastWriteTimeUtc } else { [datetime]::MinValue })
  $row = @(('t=' + (5 * $k) + '分'), 'naka', $(if ($c1 -gt $c0) { 'kazoe 始め' } else { '-' }), $(if ($m1 -ne $m0) { 'omosa.json 新しく' } else { '-' }),
           ('段 ' + $ms + ' ms'), ('omosa.json ' + (Age $om)), ('tmp ' + (Age $omT)), ('pid ' + (Age $omP))) -join "`t"
  [IO.File]::AppendAllText($stF, $row + "`n", $U8)
  Write-Output $row
}
