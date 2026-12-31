# tameshi25.ps1 — 紙 1981：ireru25.ps1 を写しの家（%TEMP% の下）で試す。本物の ~/.claude・settings.json には書かない（settings.json は読んで写すだけ）。
#   押しの錠は本物の名を使わない（-LockName は試しだけの名）。混んだ機で一手 30 秒に収まるよう、場合を -Case で一つか二つずつ流す。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi25.ps1 -Ie <家> -Case <名>[,<名>]
#     家は -Case ie で作る（本物の settings.json を写し、hooks-w1166 は空）。場合：ireru・nido・modosu・modosu2・mata・chigau-set・chigau-gate・naka・ato・matsu
#   -Line <貼る一行の字>：その一行を（終わりに -Ie <家> -NoKekka を足して）そのまま回す（GitHub から取る、頭から終わりまでの試し）。
param([string]$Ie = '', [string[]]$Case = @(), [string]$Line = '', [string]$Src = '')
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
if (-not $Src) { $Src = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$ps1 = Join-Path $Src 'w1981-sumi\ireru25.ps1'
$Real = Join-Path $env:USERPROFILE '.claude\settings.json'
$Lock = 'Local\tameshi25-' + $PID
function Sha([string]$f) { if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { return '(無い)' }; return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower().Substring(0, 8) }
function Run([string[]]$more) {
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ps1, '-Src', $Src, '-Ie', $Ie, '-NoKekka', '-LockName', $Lock, '-WaitStepSec', '0.5', '-WaitMaxMin', '0.05') + $more
  $o = & powershell @a 2>&1 | Out-String
  return @{ code = $LASTEXITCODE; out = $o.Trim() }
}
function Stops { $j = Get-Content -Raw -Encoding UTF8 (Join-Path $Ie 'settings.json') | ConvertFrom-Json; return @($j.hooks.Stop).Count }
function Show([string]$name, $r, [bool]$ok) {
  $line = $(if ($ok) { 'OK ' } else { 'NG ' }) + $name + '  番号 ' + $r.code + '  settings ' + (Sha (Join-Path $Ie 'settings.json')) + '  gate ' + (Sha (Join-Path $Ie 'hooks-w1166\sumi-gate.js')) + '  Stop ' + (Stops) + ' 組'
  Write-Host $line; Write-Host ('     ' + ($r.out -replace "`r?`n", ' / '))
  [IO.File]::AppendAllText((Join-Path $Ie 'tameshi25-rows.txt'), ($line + "`n"), $U8)
}
$S0 = Sha $Real
foreach ($c in @($Case | ForEach-Object { $_ -split "," } | Where-Object { $_ })) {
  $before = @{ s = (Sha (Join-Path $Ie 'settings.json')); g = (Sha (Join-Path $Ie 'hooks-w1166\sumi-gate.js')) }
  switch ($c) {
    'ie' {
      [void](New-Item -ItemType Directory -Force -Path (Join-Path $Ie 'hooks-w1166'))
      Copy-Item -LiteralPath $Real -Destination (Join-Path $Ie 'settings.json') -Force
      Copy-Item -LiteralPath $Real -Destination (Join-Path $Ie 'settings.orig.json') -Force
      Write-Host ('家を作った ' + $Ie + '  settings ' + (Sha (Join-Path $Ie 'settings.json')))
    }
    'ireru' { $r = Run @(); Show '入る（前の形の家）' $r ($r.code -eq 0 -and $r.out -match '入れた' -and (Stops) -eq 2 -and (Sha (Join-Path $Ie 'hooks-w1166\sumi-gate.js')) -ne '(無い)') }
    'nido' { $r = Run @(); Show '二度貼る（もう入っている・何も変えない）' $r ($r.code -eq 0 -and $r.out -match 'もう入っている' -and (Sha (Join-Path $Ie 'settings.json')) -eq $before.s) }
    'modosu' { $r = Run @('-Modosu'); Show '戻る（-Modosu・前の字と一字も違わない）' $r ($r.code -eq 0 -and $r.out -match '戻した' -and (Sha (Join-Path $Ie 'settings.json')) -eq (Sha (Join-Path $Ie 'settings.orig.json')) -and (Stops) -eq 1) }
    'modosu2' { $r = Run @('-Modosu'); Show '戻るを二度（もう戻っている・何も変えない）' $r ($r.code -eq 0 -and $r.out -match 'もう戻っている' -and (Sha (Join-Path $Ie 'settings.json')) -eq $before.s) }
    'mata' { $r = Run @(); Show '戻した後にまた入る（sumi-gate.js は後の字のまま在る）' $r ($r.code -eq 0 -and $r.out -match '入れた' -and (Stops) -eq 2) }
    'chigau-set' {
      $p = Join-Path $Ie 'settings.json'; $t = [IO.File]::ReadAllText($p, $U8)
      $t2 = $t.Replace('"timeout": 15,', '"timeout": 16,'); [IO.File]::WriteAllText($p, $t2, $U8); $b2 = Sha $p
      $r = Run @(); Show '指紋違い（前からの Stop の組の字が違う家・何も変えない）' $r ($r.code -eq 1 -and $r.out -match '指紋' -and (Sha $p) -eq $b2 -and (Sha (Join-Path $Ie 'hooks-w1166\sumi-gate.js')) -eq $before.g)
      [IO.File]::WriteAllText($p, $t, $U8)
    }
    'chigau-gate' {
      $g = Join-Path $Ie 'hooks-w1166\sumi-gate.js'; [IO.File]::WriteAllText($g, "// 別の字`n", $U8); $bg = Sha $g
      $r = Run @(); Show '指紋違い（sumi-gate.js が別の字・何も変えない）' $r ($r.code -eq 1 -and $r.out -match '指紋' -and (Sha $g) -eq $bg -and (Sha (Join-Path $Ie 'settings.json')) -eq $before.s)
    }
    'naka' { $r = Run @('-Otosu', 'naka'); Show '途中で落ちる（sumi-gate.js を置いた所）→ settings.json は前の字' $r ($r.code -eq 1 -and $r.out -match '戻した' -and (Sha (Join-Path $Ie 'settings.json')) -eq $before.s) }
    'ato' { $r = Run @('-Otosu', 'ato'); Show '置いた後に崩れる → settings.json を前の字に戻す' $r ($r.code -eq 1 -and $r.out -match '戻した' -and (Sha (Join-Path $Ie 'settings.json')) -eq $before.s) }
    'matsu' {
      $lk = Join-Path $Ie 'nidaime-slot-1.lock'; [IO.File]::WriteAllText($lk, [string]$PID, $U8)
      $r = Run @(); Show '紙が走っている（slot の錠・生きた pid）→ 待ち切って何も変えない' $r ($r.code -eq 1 -and $r.out -match '待っても動いたまま' -and (Sha (Join-Path $Ie 'settings.json')) -eq $before.s)
      [IO.File]::WriteAllText($lk, 'owari', $U8); (Get-Item $lk).LastWriteTime = (Get-Date).AddHours(-2)
    }
  }
}
if ($Line) {
  $before = Sha (Join-Path $Ie 'settings.json')
  $full = $Line + ' -Ie "' + $Ie + '" -NoKekka -LockName ' + $Lock
  $o = & powershell -NoProfile -Command $full 2>&1 | Out-String
  Write-Host ('一行：' + ($o.Trim() -replace "`r?`n", ' / ') + '  settings ' + $before + '→' + (Sha (Join-Path $Ie 'settings.json')) + '  Stop ' + (Stops) + ' 組')
}
if ((Sha $Real) -ne $S0) { Write-Host 'NG 本物の settings.json の字が変わった' } else { Write-Host ('本物の settings.json は前と同じ字（' + $S0 + '）') }
