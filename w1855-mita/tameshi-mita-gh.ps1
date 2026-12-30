# 紙 1855：偽の gh（試しだけ）。nidaime-iki.ps1 の mita の読み（NIDAIME_FAKE_MITA_GH）に立つ。
#   答え＝「<今の秒>`t<今の秒−100>」（state.json の at と panelView.sandaime.iki.at の形）。外へは出ない。
#   TAMESHI_MITA_MODE：ima＝毎回すぐ答える／osoi＝二度目からは 30 秒答えない／yomenai＝二度目からは番号 1 で終わる
#   TAMESHI_MITA_LOG：呼ばれた刻と答えを一行ずつ足す
$n = 0
$lf = $env:TAMESHI_MITA_LOG
if ($lf -and (Test-Path -LiteralPath $lf)) { $n = @(Get-Content -LiteralPath $lf).Count }
$now = [long][Math]::Floor(([DateTime]::UtcNow - [datetime]'1970-01-01').TotalSeconds)
$mode = [string]$env:TAMESHI_MITA_MODE
$what = 'ima'
if ($n -ge 1 -and $mode -eq 'osoi') { $what = 'osoi' }
if ($n -ge 1 -and $mode -eq 'yomenai') { $what = 'yomenai' }
if ($lf) { [IO.File]::AppendAllText($lf, ([string]$now + "`t" + $what + "`n")) }
if ($what -eq 'osoi') { Start-Sleep -Seconds 30 }
if ($what -eq 'yomenai') { [Console]::Error.WriteLine('HTTP 502 (tameshi)'); exit 1 }
[Console]::Out.WriteLine([string]$now + "`t" + [string]($now - 100))
exit 0
