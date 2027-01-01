# pick-resume.ps1 — claude-loop が窓を立て直すとき、前の遠隔の会話へ繋ぎ直す引数を出す（2026-09-23・遠隔の繋ぎ直し-2）
#   ＊公式の説明：「--remote-control で始めた会話は claude --continue／--resume で戻せる。繋ぎ直すかどうか・どの遠隔の会話へかは、
#     その会話の繋ぎ直しの記録で決まる」。記録は会話の綴り（jsonl）の "bridge-session" の行。
#   ＊その行を持つ綴りのうち一番新しいものを選び、「--resume <会話の番号>」を一行出す。--continue は使わない
#     （同じ場所の一番新しい会話を拾うので、claude -p の会話（sdk-cli）を掴むことがある）。
#   ＊綴りが 20MB を超えていたら何も出さない＝新しい会話で立てる。09-21 に 60MB の会話を読み込んで固まり、
#     落とされてはまた読み込む輪になった（--continue を外した理由）。その輪を二度と作らないための上限。
#   ＊-Dir と -Log は作り値のときだけ差し替える。何があっても落ちず、出せなければ空で返す（窓はいつもどおり立つ）。
param([string]$Dir = "C:/Users/kokoa/.claude/projects/C--Users-kokoa-Desktop-mahjong-koushu-handan",
      [string]$Log = "C:/Users/kokoa/.claude/pick-resume.log",
      [long]$MaxBytes = 20MB)
function L([string]$m) { try { Add-Content -LiteralPath $Log -Encoding UTF8 -Value ((Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "  " + $m) } catch { } }
try {
  foreach ($f in @(Get-ChildItem -LiteralPath $Dir -Filter *.jsonl | Sort-Object LastWriteTime -Descending | Select-Object -First 20)) {
    if (-not (Select-String -LiteralPath $f.FullName -SimpleMatch -Pattern '"type":"bridge-session"' -Quiet)) { continue }
    $id = $f.BaseName
    if ($f.Length -gt $MaxBytes) { L ("新しく立てる（" + $id + " は " + [math]::Round($f.Length / 1MB, 1) + "MB で上限超え）"); exit 0 }
    L ("--resume " + $id + "（" + [math]::Round($f.Length / 1MB, 1) + "MB）")
    Write-Output ("--resume " + $id)
    exit 0
  }
  L "新しく立てる（繋ぎ直しの記録を持つ綴りが無い）"
} catch { L ("新しく立てる（誤り：" + $_.Exception.Message + "）") }
