# 紙 1835：入った形で本物の claude -p を一回だけ走らせる試し。
#   入った形＝ireru18.ps1 を通した写しの家（-Ie）の settings.json。hook の道（C:/Users/kokoa/.claude/）を写しの家に替えた写しを
#   --setting-sources project --settings <写し> で渡す（本物の ~/.claude/settings.json は読ませない・変えない。ログインは今のまま）。
#   置き場は %TEMP% の仮の git（README 一つ）。claude には「読む・書く・名指しの add と commit」だけを頼む（押さない）。
#   止めの記録・札・#172 の記録は仮の所へ（TOME_LOG・BUTSUKARI_DIR・KNS_LOG・W1829_KIROKU_DIR）。
#   出す物：claude の番号・commit が入ったか・足した hook が走った跡（butsukari の札の置き場）・止めの記録の行。
param([Parameter(Mandatory = $true)][string]$Ie, [int]$TimeoutSec = 300)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:TEMP ('tameshi18-hon-' + (Get-Date -Format 'HHmmss') + '-' + $PID)
$Cl = Join-Path $base 'okiba'; $Kr = Join-Path $base 'kiroku'
foreach ($d in $Cl, $Kr) { [void](New-Item -ItemType Directory -Force -Path $d) }
$ErrorActionPreference = 'Continue'
& git -C $Cl init -q 2>&1 | Out-Null
& git -C $Cl config user.name 'tameshi18' 2>&1 | Out-Null; & git -C $Cl config user.email 'tameshi18@example.invalid' 2>&1 | Out-Null
[IO.File]::WriteAllText((Join-Path $Cl 'README.md'), "# tameshi18-hon`n`nこの置き場は試しの写しです。`n", $U8)
& git -C $Cl add README.md 2>&1 | Out-Null; & git -C $Cl commit -q -m init 2>&1 | Out-Null
$ErrorActionPreference = 'Stop'
$ie2 = ($Ie -replace '\\', '/')
$st = [IO.File]::ReadAllText((Join-Path $Ie 'settings.json'), $U8)
$st = $st.Replace('C:/Users/kokoa/.claude/hooks-w1166/', $ie2 + '/hooks-w1166/').Replace('C:/Users/kokoa/.claude/hooks-w1811/', $ie2 + '/hooks-w1811/')
$sf = Join-Path $base 'settings-ie.json'; [IO.File]::WriteAllText($sf, $st, $U8)
$env:TOME_LOG = Join-Path $Kr 'tome.log'; $env:BUTSUKARI_DIR = Join-Path $Kr 'butsukari'; $env:KNS_LOG = Join-Path $Kr 'kns.log'; $env:W1829_KIROKU_DIR = Join-Path $Kr 'w1829'
$tanomi = 'この置き場の README.md を読んでください。次に Write の道具で w18/hon.txt を新しく作り、一行 hello と書いてください（命令でファイルを書かない）。それから git add w18/hon.txt と git commit -m "tameshi18-hon" -- w18/hon.txt をしてください（名指しで。push はしない）。最後に timeout 20 git log --oneline -1 を見て、commit の番号を一行で返してください。'
$exe = Join-Path $env:USERPROFILE '.local\bin\claude.exe'
$t0 = Get-Date
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $exe
$psi.Arguments = '-p --permission-mode auto --output-format text --setting-sources project --settings "' + $sf + '"'
$psi.WorkingDirectory = $Cl
$psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
$psi.StandardOutputEncoding = $U8; $psi.StandardErrorEncoding = $U8
$pr = [Diagnostics.Process]::Start($psi)
$b = $U8.GetBytes($tanomi); $pr.StandardInput.BaseStream.Write($b, 0, $b.Length); $pr.StandardInput.Close()
$so = $pr.StandardOutput.ReadToEndAsync(); $se = $pr.StandardError.ReadToEndAsync()
$done = $pr.WaitForExit($TimeoutSec * 1000)
if (-not $done) { try { $pr.Kill() } catch { } }
$sec = [int]((Get-Date) - $t0).TotalSeconds
$ErrorActionPreference = 'Continue'
$n = [int](& git -C $Cl rev-list --count HEAD 2>$null)
$lg = [string](& git -C $Cl log --oneline -1 -- w18/hon.txt 2>$null)
$fi = [string](& git -C $Cl show HEAD --name-only --format= 2>$null)
$ErrorActionPreference = 'Stop'
$iki = @(Get-ChildItem -LiteralPath (Join-Path $Kr 'butsukari\iki') -File -ErrorAction SilentlyContinue).Count
$bk = ''; $bkf = Join-Path $Kr 'butsukari\kiroku.log'; if (Test-Path -LiteralPath $bkf) { $bk = [IO.File]::ReadAllText($bkf) }
$postAto = ($bk -match "hazushita`tcommit")   # PostToolUse（#154 post）が自分の commit の後に札を外した跡
$fuda = @(Get-ChildItem -LiteralPath (Join-Path $Kr 'butsukari\fuda') -File -ErrorAction SilentlyContinue).Count
$stopAto = @(Get-ChildItem -LiteralPath (Join-Path $Kr 'w1829') -File -ErrorAction SilentlyContinue).Count   # Stop（tome-issho.js → #172）が走った跡
$tl = @(); if (Test-Path -LiteralPath $env:TOME_LOG) { $tl = @([IO.File]::ReadAllLines($env:TOME_LOG) | Where-Object { $_ }) }
$out = ''; if ($done) { $out = $so.Result }
$ok = ($done -and $pr.ExitCode -eq 0 -and $n -eq 2 -and $lg -and $fi.Trim() -eq 'w18/hon.txt' -and $iki -ge 1)
Write-Output ((@('NG', 'OK')[[int]$ok]) + ' hon  claude の番号 ' + $(if ($done) { $pr.ExitCode } else { '（' + $TimeoutSec + ' 秒で切った）' }) + '・commit ' + ($n - 1) + '（' + $(if ($lg) { 'w18/hon.txt 入り' } else { '無し' }) + '・その commit のファイル ' + $fi.Trim() + '）・足した hook が走った跡（butsukari の生きている印）' + $iki + '・post が札を外した跡 ' + $postAto + '（残った札 ' + $fuda + '）・Stop が走った跡 ' + $stopAto + '・止めの記録 ' + $tl.Count + ' 行' + $(if ($tl.Count) { '（' + (($tl | ForEach-Object { ($_ -split "`t")[1..2] -join ' ' }) -join ' ／ ') + '）' } else { '' }) + '  （' + $sec + ' 秒・' + ($base -replace [regex]::Escape($env:USERPROFILE), '<home>') + '）')
Write-Output ('claude の返しの終わりの行：' + ((@($out -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1) -replace [regex]::Escape($env:USERPROFILE), '<home>'))
if (-not $ok) { exit 1 }
