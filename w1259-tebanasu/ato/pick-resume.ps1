# pick-resume.ps1 — claude-loop が窓を立て直すとき、前の遠隔の会話へ繋ぎ直す引数を出す（2026-09-23・遠隔の繋ぎ直し-2）
#   ＊公式の説明：「--remote-control で始めた会話は claude --continue／--resume で戻せる。繋ぎ直すかどうか・どの遠隔の会話へかは、
#     その会話の繋ぎ直しの記録で決まる」。記録は会話の綴り（jsonl）の "bridge-session" の行。
#   ＊その行を持つ綴りのうち一番新しいものを選び、「--resume <会話の番号>」を一行出す。--continue は使わない
#     （同じ場所の一番新しい会話を拾うので、claude -p の会話（sdk-cli）を掴むことがある）。
#   ＊綴りが 20MB を超えていたら何も出さない＝新しい会話で立てる。09-21 に 60MB の会話を読み込んで固まり、
#     落とされてはまた読み込む輪になった（--continue を外した理由）。その輪を二度と作らないための上限。
#   ＊紙 1259（本人 1-1 09:41〜09:49「再起動かかった方は仕事を一回手放す」「戻した仕事はクリア」「ゼロからスタート」「例外はダメ」）：
#     窓を立てる前に tebanasu.js を一回呼ぶ（立ち上がりごとに一回だけ手放す・90秒で待つのをやめて窓は立てる）。
#     選んだ綴りの最後の書き込みが今の立ち上がりより前（＝再起動の前の会話）なら繋ぎ直さず新しく立てる（段の途中から続けない）。
#     同じ立ち上がりの中で窓が落ちて立て直す時は今まで通り繋ぎ直す。-Tebanasu／-BootEpoch は作り値のときだけ。
#   ＊-Dir と -Log は作り値のときだけ差し替える。何があっても落ちず、出せなければ空で返す（窓はいつもどおり立つ）。
param([string]$Dir = "C:/Users/kokoa/.claude/projects/C--Users-kokoa-Desktop-mahjong-koushu-handan",
      [string]$Log = "C:/Users/kokoa/.claude/pick-resume.log",
      [long]$MaxBytes = 20MB,
      [string]$Tebanasu = "C:/Users/kokoa/.claude/tebanasu.js",
      [long]$BootEpoch = -1)
function L([string]$m) { try { Add-Content -LiteralPath $Log -Encoding UTF8 -Value ((Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "  " + $m) } catch { } }
# 紙 1259：手放し（立ち上がりごとに一回）と今の立ち上がりの刻（epoch 秒・読めなければ 0＝比べない）
function Get-BootEpoch {
  if ($BootEpoch -ge 0) { return $BootEpoch }
  try { $b = & node -e "process.stdout.write(String(Math.floor(Date.now()/1000-require('os').uptime())))"; if ($b -match '^[0-9]+$') { return [long]$b } } catch { }
  return [long]0
}
try {
  if ($Tebanasu -and (Test-Path -LiteralPath $Tebanasu)) {
    $tp = Start-Process -FilePath 'node' -ArgumentList ('"' + $Tebanasu + '"') -NoNewWindow -PassThru -RedirectStandardOutput ($Log + '.tebanasu.out') -RedirectStandardError ($Log + '.tebanasu.err')
    if ($tp.WaitForExit(90000)) { $tl = ''; try { $tl = ((Get-Content -LiteralPath ($Log + '.tebanasu.out') -Encoding UTF8) | Select-Object -Last 1) } catch { }; if ($tl -notmatch '"mae":true') { L ("手放し（紙 1259）：終了 " + $tp.ExitCode + " " + $tl) } }
    else { L "手放し（紙 1259）：90秒で返らない・窓は立てる（手放しは続けて走る）" }
  }
} catch { L ("手放し（紙 1259）：呼べなかった " + $_.Exception.Message) }
$boot = Get-BootEpoch
try {
  foreach ($f in @(Get-ChildItem -LiteralPath $Dir -Filter *.jsonl | Sort-Object LastWriteTime -Descending | Select-Object -First 20)) {
    if (-not (Select-String -LiteralPath $f.FullName -SimpleMatch -Pattern '"type":"bridge-session"' -Quiet)) { continue }
    $id = $f.BaseName
    $fe = [long][Math]::Floor(($f.LastWriteTimeUtc - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds)
    if ($boot -gt 0 -and $fe -lt $boot) { L ("新しく立てる（" + $id + " は再起動の前の会話・紙 1259 ゼロから）"); exit 0 }
    if ($f.Length -gt $MaxBytes) { L ("新しく立てる（" + $id + " は " + [math]::Round($f.Length / 1MB, 1) + "MB で上限超え）"); exit 0 }
    L ("--resume " + $id + "（" + [math]::Round($f.Length / 1MB, 1) + "MB）")
    Write-Output ("--resume " + $id)
    exit 0
  }
  L "新しく立てる（繋ぎ直しの記録を持つ綴りが無い）"
} catch { L ("新しく立てる（誤り：" + $_.Exception.Message + "）") }
