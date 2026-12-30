# 紙 1863：使わない道具の説明を読ませない直し（MCP は紙の頭に「道具：MCP」が在る時だけ・claude.ai の skill は出さない）を本物の ~/.claude に入れる台本。
#   紙 1855 の直し（回りの中の印の書き直し -IkiNaka）も一度に入れられる一本（w1855-mita/ireru-1855.ps1 の形）。紙 1835 の ireru18 が済んだ後の、別の紙で走らせる。
#   入れる前の本物が次のどちらかの時だけ入れる。それ以外は何もしない。二代目の回りが走っている（nidaime-shigoto.lock の pid が生きている）間も何もしない。
#     A（1855 も 1863 もまだ）：nidaime-shigoto.ps1 = ef206a0f…・nidaime-iki.ps1 = ce41cd69… → 二つとも入れる（1844fac5… / 962854a4…）
#     B（1855 だけ入っている）：nidaime-shigoto.ps1 = 9752fc0b…・nidaime-iki.ps1 = 962854a4… → nidaime-shigoto.ps1 だけ入れる（iki はそのまま）
#   使い方：
#     powershell -NoProfile -ExecutionPolicy Bypass -File ireru-1863.ps1            … 見るだけ（入れられるかを言う）
#     powershell -NoProfile -ExecutionPolicy Bypass -File ireru-1863.ps1 -Do        … 入れる（控え ~/.claude/backup-w1863-<刻>\ を取ってから）
#     powershell -NoProfile -ExecutionPolicy Bypass -File ireru-1863.ps1 -Modosu <控えの所>   … 戻す（今の本物が入れた字で、控えが A か B の字の時だけ）
#   入れた後に字（SHA256）か構文が違えば、その場で二つとも控えから戻す。settings.json・.claude.json・hook・見張り・kakari.js は触らない。
param(
  [switch]$Do,
  [string]$Modosu = '',
  [string]$Root = (Join-Path $env:USERPROFILE '.claude')
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Names = @('nidaime-shigoto.ps1', 'nidaime-iki.ps1')
$Ato = @{ 'nidaime-shigoto.ps1' = '1844fac5865bb3d61d05858078f48ee336a5b7ad8cff724aebdf8f4b4f172c19'; 'nidaime-iki.ps1' = '962854a4a3c9b0d6b3a5941286b8994d2375586da279bf8c9e1369af49bed027' }
$Moto = @(
  @{ Na = 'A'; 'nidaime-shigoto.ps1' = 'ef206a0f3070083ad626e3f9570ccc13cfde220742570b95022681d3c114da63'; 'nidaime-iki.ps1' = 'ce41cd69a640bee15dc596285e6bb76d0b27f7d998b9a1302992812fab95d4b3' },
  @{ Na = 'B'; 'nidaime-shigoto.ps1' = '9752fc0b1b7e91d2c2ae560904fc5352aec7f0f5e7336bc2749511e4f378c260'; 'nidaime-iki.ps1' = '962854a4a3c9b0d6b3a5941286b8994d2375586da279bf8c9e1369af49bed027' }
)
function Get-Sha([string]$p) { if (-not (Test-Path -LiteralPath $p)) { return '' }; return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function Test-Parse([string]$p) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$t, [ref]$e); return ($e.Count -eq 0) }
function Say([string]$s) { Write-Output ('ireru-1863: ' + $s) }
function Short([string]$h) { return $h.Substring(0, [Math]::Min(8, $h.Length)) + '…' }
function Get-State([string]$dir) {
  $h = @{}; foreach ($n in $Names) { $h[$n] = Get-Sha (Join-Path $dir $n) }
  foreach ($m in $Moto) { if ($h['nidaime-shigoto.ps1'] -eq $m['nidaime-shigoto.ps1'] -and $h['nidaime-iki.ps1'] -eq $m['nidaime-iki.ps1']) { return @{ Na = $m.Na; H = $h } } }
  if ($h['nidaime-shigoto.ps1'] -eq $Ato['nidaime-shigoto.ps1'] -and $h['nidaime-iki.ps1'] -eq $Ato['nidaime-iki.ps1']) { return @{ Na = 'ATO'; H = $h } }
  return @{ Na = ''; H = $h }
}

# 入れる字（この台本の横の ato\）が決めた字か
foreach ($n in $Names) { $a = Get-Sha (Join-Path $here ('ato\' + $n)); if ($a -ne $Ato[$n]) { Say ('ato\' + $n + ' の字が決めた字と違う（' + (Short $a) + '）：何もしない'); exit 1 } }

if ($Modosu) {
  if (-not (Test-Path -LiteralPath $Modosu)) { Say '控えの所が無い：何もしない'; exit 1 }
  $cur = Get-State $Root; $bk = Get-State $Modosu
  if ($cur.Na -ne 'ATO') { Say ('今の本物が入れた字ではない（' + (($Names | ForEach-Object { $_ + '=' + (Short $cur.H[$_]) }) -join '・') + '）：何もしない'); exit 1 }
  if ($bk.Na -ne 'A' -and $bk.Na -ne 'B') { Say '控えの二つが A（ef206a0f… / ce41cd69…）でも B（9752fc0b… / 962854a4…）でもない：何もしない'; exit 1 }
  foreach ($n in $Names) { Copy-Item -LiteralPath (Join-Path $Modosu $n) -Destination (Join-Path $Root $n) -Force }
  $af = Get-State $Root
  if ($af.Na -ne $bk.Na) { Say ('戻した後の字が控えと違う：' + (($Names | ForEach-Object { $_ + '=' + (Short $af.H[$_]) }) -join '・')); exit 1 }
  Say ('二つとも控えの字（' + $bk.Na + '）に戻した'); exit 0
}

$st = Get-State $Root
if ($st.Na -eq 'ATO') { Say 'もう入っている（1844fac5… / 962854a4…）：何もしない'; exit 0 }
if (-not $st.Na) { Say ('今の本物の字が A でも B でもない：' + (($Names | ForEach-Object { $_ + '=' + (Short $st.H[$_]) }) -join '・') + '：何もしない'); exit 1 }
$lk = Join-Path $Root 'nidaime-shigoto.lock'
if (Test-Path -LiteralPath $lk) {
  $lp = ''; try { $lp = ([IO.File]::ReadAllText($lk)).Trim() } catch {}
  if ($lp -match '^[0-9]+$' -and (Get-Process -Id ([int]$lp) -ErrorAction SilentlyContinue)) { Say ('二代目の回りが走っている（pid ' + $lp + '）：何もしない（回りが終わってから走らせ直す）'); exit 2 }
}
$kaeru = @($Names | Where-Object { $st.H[$_] -ne $Ato[$_] })
if (-not $Do) { Say ('入れられる（今は ' + $st.Na + '・入れるのは ' + ($kaeru -join '・') + '・回りは止まっている）。-Do で入れる'); exit 0 }

$bkD = Join-Path $Root ('backup-w1863-' + (Get-Date -Format 'yyyyMMddHHmm'))
New-Item -ItemType Directory -Force -Path $bkD | Out-Null
foreach ($n in $Names) { Copy-Item -LiteralPath (Join-Path $Root $n) -Destination (Join-Path $bkD $n) -Force }
if ((Get-State $bkD).Na -ne $st.Na) { Say '控えの字が今の本物と違う：何もしない'; exit 1 }
foreach ($n in $kaeru) { Copy-Item -LiteralPath (Join-Path $here ('ato\' + $n)) -Destination (Join-Path $Root $n) -Force }
$ng = @($Names | Where-Object { ((Get-Sha (Join-Path $Root $_)) -ne $Ato[$_]) -or -not (Test-Parse (Join-Path $Root $_)) })
if ($ng.Count) {
  foreach ($n in $Names) { Copy-Item -LiteralPath (Join-Path $bkD $n) -Destination (Join-Path $Root $n) -Force }
  $rb = Get-State $Root
  Say ('入れた後の字か構文が違った（' + ($ng -join ',') + '）：二つとも控えから戻した' + $(if ($rb.Na -ne $st.Na) { '・戻しも違う' } else { '（元の字 ' + $st.Na + '）' }))
  exit 1
}
Say ('入れた（' + $st.Na + ' → 1844fac5… / 962854a4…・入れた物 ' + ($kaeru -join '・') + '・構文の誤り 0）。控え：' + ($bkD -replace [regex]::Escape($env:USERPROFILE), '~') + '。戻すのは -Modosu <その所>')
exit 0
