# 紙 1855：二代目の回りの中の印の書き直し（-IkiNaka）を本物の ~/.claude に入れる台本。紙 1835 の ireru18 が済んだ後の、別の紙で走らせる。
#   入れるのは二つ：nidaime-shigoto.ps1（今の本物が ef206a0f… の時だけ）と nidaime-iki.ps1（今の本物が ce41cd69… の時だけ）。
#   どちらか一つでも字が違えば何もしない。二代目の回りが走っている（nidaime-shigoto.lock の pid が生きている）間も何もしない。
#   使い方：
#     powershell -NoProfile -ExecutionPolicy Bypass -File ireru-1855.ps1            … 見るだけ（入れられるかを言う）
#     powershell -NoProfile -ExecutionPolicy Bypass -File ireru-1855.ps1 -Do        … 入れる（控え ~/.claude/backup-w1855-<刻>\ を取ってから）
#     powershell -NoProfile -ExecutionPolicy Bypass -File ireru-1855.ps1 -Modosu <控えの所>   … 戻す（今の本物が入れた字の時だけ）
#   入れた後に字（SHA256）か構文が違えば、その場で二つとも控えから戻す。settings.json・hook・見張り・kakari.js は触らない。
param(
  [switch]$Do,
  [string]$Modosu = '',
  [string]$Root = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Kaeru = @(
  @{ N = 'nidaime-shigoto.ps1'; Moto = 'ef206a0f3070083ad626e3f9570ccc13cfde220742570b95022681d3c114da63'; Ato = '9752fc0b1b7e91d2c2ae560904fc5352aec7f0f5e7336bc2749511e4f378c260' },
  @{ N = 'nidaime-iki.ps1';     Moto = 'ce41cd69a640bee15dc596285e6bb76d0b27f7d998b9a1302992812fab95d4b3'; Ato = '962854a4a3c9b0d6b3a5941286b8994d2375586da279bf8c9e1369af49bed027' }
)
function Get-Sha([string]$p) { if (-not (Test-Path -LiteralPath $p)) { return '' }; return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function Test-Parse([string]$p) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return ($e.Count -eq 0) }
function Say([string]$s) { Write-Output ('ireru-1855: ' + $s) }

# 入れる字（この台本の横の ato\）が決めた字か
foreach ($f in $Kaeru) { $a = Get-Sha (Join-Path $here ('ato\' + $f.N)); if ($a -ne $f.Ato) { Say ('ato\' + $f.N + ' の字が決めた字と違う（' + $a.Substring(0, [Math]::Min(8, $a.Length)) + '…）：何もしない'); exit 1 } }

if ($Modosu) {
  if (-not (Test-Path -LiteralPath $Modosu)) { Say '控えの所が無い：何もしない'; exit 1 }
  foreach ($f in $Kaeru) {
    $cur = Get-Sha (Join-Path $Root $f.N); $bk = Get-Sha (Join-Path $Modosu $f.N)
    if ($cur -ne $f.Ato) { Say ($f.N + ' は入れた字ではない（' + $cur.Substring(0, [Math]::Min(8, $cur.Length)) + '…）：何もしない'); exit 1 }
    if ($bk -ne $f.Moto) { Say ('控えの ' + $f.N + ' が元の字ではない：何もしない'); exit 1 }
  }
  foreach ($f in $Kaeru) { Copy-Item -LiteralPath (Join-Path $Modosu $f.N) -Destination (Join-Path $Root $f.N) -Force }
  $bad = @($Kaeru | Where-Object { (Get-Sha (Join-Path $Root $_.N)) -ne $_.Moto })
  if ($bad.Count) { Say ('戻した後の字が元と違う：' + (($bad | ForEach-Object { $_.N }) -join ',')); exit 1 }
  Say '二つとも元の字に戻した（ef206a0f… / ce41cd69…）'; exit 0
}

$st = @($Kaeru | ForEach-Object { $c = Get-Sha (Join-Path $Root $_.N); [pscustomobject]@{ N = $_.N; Cur = $c; Moto = ($c -eq $_.Moto); Ato = ($c -eq $_.Ato) } })
if (@($st | Where-Object { $_.Ato }).Count -eq $Kaeru.Count) { Say 'もう入っている（二つとも入れた字）：何もしない'; exit 0 }
$diff = @($st | Where-Object { -not $_.Moto })
if ($diff.Count) { Say ('今の本物の字が元と違う：' + (($diff | ForEach-Object { $_.N + '=' + $_.Cur.Substring(0, [Math]::Min(8, $_.Cur.Length)) + '…' }) -join '・') + '：何もしない'); exit 1 }
$lk = Join-Path $Root 'nidaime-shigoto.lock'
if (Test-Path -LiteralPath $lk) {
  $lp = ''; try { $lp = ([IO.File]::ReadAllText($lk)).Trim() } catch {}
  if ($lp -match '^[0-9]+$' -and (Get-Process -Id ([int]$lp) -ErrorAction SilentlyContinue)) { Say ('二代目の回りが走っている（pid ' + $lp + '）：何もしない（回りが終わってから走らせ直す）'); exit 2 }
}
if (-not $Do) { Say '入れられる（二つとも元の字・回りは止まっている）。-Do で入れる'; exit 0 }

$bkD = Join-Path $Root ('backup-w1855-' + (Get-Date -Format 'yyyyMMddHHmm'))
New-Item -ItemType Directory -Force -Path $bkD | Out-Null
foreach ($f in $Kaeru) { Copy-Item -LiteralPath (Join-Path $Root $f.N) -Destination (Join-Path $bkD $f.N) -Force }
$bbad = @($Kaeru | Where-Object { (Get-Sha (Join-Path $bkD $_.N)) -ne $_.Moto })
if ($bbad.Count) { Say '控えの字が元と違う：何もしない'; exit 1 }
foreach ($f in $Kaeru) { Copy-Item -LiteralPath (Join-Path $here ('ato\' + $f.N)) -Destination (Join-Path $Root $f.N) -Force }
$ng = @($Kaeru | Where-Object { ((Get-Sha (Join-Path $Root $_.N)) -ne $_.Ato) -or -not (Test-Parse (Join-Path $Root $_.N)) })
if ($ng.Count) {
  foreach ($f in $Kaeru) { Copy-Item -LiteralPath (Join-Path $bkD $f.N) -Destination (Join-Path $Root $f.N) -Force }
  $rb = @($Kaeru | Where-Object { (Get-Sha (Join-Path $Root $_.N)) -ne $_.Moto })
  Say ('入れた後の字か構文が違った（' + (($ng | ForEach-Object { $_.N }) -join ',') + '）：二つとも控えから戻した' + $(if ($rb.Count) { '・戻しも違う：' + (($rb | ForEach-Object { $_.N }) -join ',') } else { '（元の字）' }))
  exit 1
}
Say ('入れた（9752fc0b… / 962854a4…・構文の誤り 0）。控え：' + ($bkD -replace [regex]::Escape($env:USERPROFILE), '~') + '。戻すのは -Modosu <その所>')
exit 0
