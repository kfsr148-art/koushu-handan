# 紙 1835：tameshi17.ps1 の 21 件を ireru18.ps1 で通し直し（入った後の形は紙 1835 の最後の形に読み替える：settings.json は 3b2596a8…・
#   hooks-w1811/issho.js は w1829 の写し・足した 11 個）、紙 1835 の分（Kumi 6・7）を足した物。moto には w1835-ireru/moto を w1835\ の名で足す。
#   Kumi 6：Q 入る（settings の替わりが決めた所だけ・本物の止めの記録を書かない）／R 二度目は何も変えない／Q2 Stop の物を写しの家で走らせ止めの記録を見る／
#           X 取り外しの一行（nuku）で ireru17 の後の形に戻る／V ireru17 が先に入っていたら何も変えない
#   Kumi 7：T9a〜T9e 紙 1835 のどの段で落ちても六つとも前の字・Stop も無い／T2 落ちた跡からもう一度走らせると入る
# 紙 1824：tameshi16.ps1（紙 1814）の 16 件を ireru17.ps1 で通し直し、紙 1824 の分（L〜P）を足した物。
#   元は w1811-ireru/moto の 19 個＋w1814-ireru/moto/nidaime-shigoto.ps1＋w1824-ireru/moto の二つ（nidaime-shigoto17.ps1 の名で置く w1824 の形と kakari.js）の仮の moto（%TEMP%）。
#   本物の ~/.claude は読むだけ（六つと machine-role.txt を写しの家へ写す）。台本には必ず -NoKekka を渡す（P だけは -Commit と偽の gh で上げる所を見る）。
#   使い方：powershell -NoProfile -ExecutionPolicy Bypass -File tameshi17.ps1 [-Kumi 1|2|3|4|5]（既定は全部）
#   紙 1811・1814 の決め（ireru16 の 16 件）：A・S1・I・B・S2・C（Kumi 1）／D・E・E2・F（2）／G・S3・H・S4（3）／J・K（4）。
#   紙 1824（Kumi 5）：L kakari.js が w1226 の形で入り node --check が通る／M 六つ目（kakari.js）で落ちたら六つとも前の字に戻る／
#     N 本物の kakari.js の字が違えば何も変えない／O w1824 の形の字が違えば何も変えない／P kekka を上げる所（偽の gh・家の道が出ない）。
param(
  [string]$Src = (Join-Path $env:USERPROFILE '.claude'),
  [string]$Moto = '',
  [string]$Daihon = '',
  [int]$Kumi = 0
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$w1811 = Join-Path (Split-Path -Parent $here) 'w1811-ireru'
$w1814 = Join-Path (Split-Path -Parent $here) 'w1814-ireru'
$w1824 = Join-Path (Split-Path -Parent $here) 'w1824-ireru'   # 紙 1835
if (-not $Daihon) { $Daihon = Join-Path $here 'ireru18.ps1' }
$root = Join-Path $env:TEMP ('ireru18-tameshi-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $Kumi)
[void](New-Item -ItemType Directory -Force -Path $root)
if (-not $Moto) {
  $Moto = Join-Path $root 'moto'; Copy-Item -LiteralPath (Join-Path $w1811 'moto') -Destination $Moto -Recurse
  Copy-Item -LiteralPath (Join-Path $w1814 'moto\nidaime-shigoto.ps1') -Destination (Join-Path $Moto 'nidaime-shigoto.ps1')
  Copy-Item -LiteralPath (Join-Path $w1824 'moto\nidaime-shigoto.ps1') -Destination (Join-Path $Moto 'nidaime-shigoto17.ps1')
  Copy-Item -LiteralPath (Join-Path $w1824 'moto\kakari.js') -Destination (Join-Path $Moto 'kakari.js')
  Copy-Item -LiteralPath (Join-Path $here 'moto') -Destination (Join-Path $Moto 'w1835') -Recurse   # 紙 1835
}
$Paths = 'settings.json', 'hooks-w1166\block-wait.js', 'hooks-w1166\grep-gate.js', 'push-mine.ps1', 'nidaime-shigoto.ps1', 'kakari.js'
$MAE = 'a699a683522ed935dd8d47e736773b0ff0fd76f1f1d9c5f479d0f0b786ac10e0', '6d68c1fa7398107e000ca7cd70d6c0872c20560ca22f6d16689c3b9d9a0327d3', 'a97bb32de8613f3728904518adf1e6972c38c01a66a2d7e0b13187238edfd850', 'a13476f8aeedc29757ba5854992a8d1a50645d5954906fec8a7d196164d0226a', 'd03b0518f4db58623b407f4db538b1f947179f961bf0f2da474494eb521ac8cb', '2724513397395019a713b750fece6afcb231c60dbd3779f79b5a507d5bf6edef'
$ATO = '3b2596a8ee91ea0afeff1da9bf53b4ebb2a90ba8a6700bc0f3f788e169207fa0', '215c4ea5e5e992476b9d288dc28ad2d8b68b737e0245fd7128e0edcdfa3d1386', '2283f179ba9a9879ce5a615f6e4de022b46419b4adeb8814530f2cad682cbced', 'c32870c29bcdd12416ae39cf46c1ff6eecaadc83858783504996a151c689a85a', 'ef206a0f3070083ad626e3f9570ccc13cfde220742570b95022681d3c114da63', '26c21e738a8ba1097c98cb9becc36abcaec29efc03da88116c7476c4565d98f1'
$Shin = @(Get-ChildItem -LiteralPath (Join-Path $Moto 'hooks-w1811') -Recurse -File | ForEach-Object { $_.FullName.Substring($Moto.Length + 1) })
$lockName = 'Local\ireru18-tameshi-' + $PID
$ATO17_SETTINGS = '2a5ee609fbb722084773f1a8730b88d647457c971746249045d59e33101b6c5a'   # 紙 1835：ireru17 の後の形
# 紙 1835：足した 11 個（写しの家の道 → moto の中の名）
$Shin18 = [ordered]@{ 'hooks-w1166\butsukari.js' = 'butsukari.js'; 'hooks-w1166\kan-no-shiri.js' = 'kan-no-shiri.js'; 'hooks-w1166\tome-kiroku.js' = 'tome-kiroku.js'; 'hooks-w1166\ireru18-settings.js' = 'ireru18-settings.js'; 'hooks-w1811\tome-issho.js' = 'tome-issho.js'; 'hooks-w1811\issho-w1811.js' = 'issho-w1811.js'; 'hooks-w1811\mada\stop-mada.js' = 'mada\stop-mada.js'; 'hooks-w1811\mada\lib\ban.js' = 'mada\lib\ban.js'; 'hooks-w1811\mada\lib\iikata.js' = 'mada\lib\iikata.js'; 'hooks-w1811\mada\lib\shouko.js' = 'mada\lib\shouko.js'; 'hooks-w1811\mada\LICENSE-still-true' = 'mada\LICENSE-still-true' }
function Get-Sha([string]$f) { if (-not (Test-Path -LiteralPath $f)) { return '(無い)' }; (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower() }
function New-Ie([string]$name) {
  $d = Join-Path $root $name
  [void](New-Item -ItemType Directory -Force -Path (Join-Path $d 'hooks-w1166'))
  foreach ($p in $Paths + 'machine-role.txt') { Copy-Item -LiteralPath (Join-Path $Src $p) -Destination (Join-Path $d $p) }
  return $d
}
function Get-Five([string]$d) { @($Paths | ForEach-Object { Get-Sha (Join-Path $d $_) }) -join ',' }
function Get-ShinOk([string]$d) { foreach ($s in $Shin) { $m = Join-Path $Moto $s; if ($s -eq 'hooks-w1811\issho.js') { $m = Join-Path $Moto 'w1835\issho.js' }; if ((Get-Sha (Join-Path $d $s)) -ne (Get-Sha $m)) { return $false } }; foreach ($k in $Shin18.Keys) { if ((Get-Sha (Join-Path $d $k)) -ne (Get-Sha (Join-Path $Moto ('w1835\' + $Shin18[$k])))) { return $false } }; return $true }   # 紙 1835：issho.js は w1829 の写し・足した 11 個も
function Get-ShinNai([string]$d) { -not (Test-Path -LiteralPath (Join-Path $d 'hooks-w1811')) }
function Get-StopN([string]$d) { $j = [IO.File]::ReadAllText((Join-Path $d 'settings.json')) | ConvertFrom-Json; if ($j.hooks.PSObject.Properties.Name -contains 'Stop') { return @($j.hooks.Stop).Count }; return 0 }
function Invoke-Daihon([string]$d, [string]$m, [string[]]$more) {
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $Daihon, '-Ie', $d, '-Moto', $m, '-LockName', $lockName, '-WaitStepSec', '1', '-WaitMaxMin', '0.05') + $more
  if (-not ($more -contains '-Commit')) { $a += '-NoKekka' }
  $out = & powershell.exe @a 2>&1 | ForEach-Object { [string]$_ }
  return @{ code = $LASTEXITCODE; out = @($out); last = [string](@($out)[-1]) }
}
$results = @()
function Add-Case([string]$name, [bool]$ok, $r, [string]$note) {
  $script:results += [pscustomobject]@{ name = $name; ok = $ok; code = $r.code; last = $r.last; note = $note }
}
$maeS = $MAE -join ','; $atoS = $ATO -join ','
$node = (Get-Command node).Source

if ($Kumi -eq 0 -or $Kumi -eq 1) {
  # A 全部通る（S1 Stop が一つ入る）
  $dA = New-Ie 'A'
  if ((Get-Five $dA) -ne $maeS) { throw '写しの元の六つが紙 1805（kakari.js は今の本物）の値と違う（試しの前提が崩れた）' }
  $r = Invoke-Daihon $dA $Moto @()
  $baks = @($Paths | ForEach-Object { Get-Sha (Join-Path $dA ($_ + '.bak-20261230-w1811')) }) -join ','
  $log = ''; if (Test-Path (Join-Path $dA 'ireru15.log')) { $log = [IO.File]::ReadAllText((Join-Path $dA 'ireru15.log')) }
  $okA = ($r.code -eq 0 -and $r.last -like '入った*' -and (Get-Five $dA) -eq $atoS -and $baks -eq $maeS -and (Get-ShinOk $dA) -and $log -like '*入った*' -and $log -like ('*' + $ATO[4] + '*') -and $log -like ('*' + $ATO[5] + '*') -and @($r.out).Count -eq 1)
  Add-Case 'A 全部通る' $okA $r ('後の六つ=' + ((Get-Five $dA) -eq $atoS) + '・控え=' + ($baks -eq $maeS) + '・hooks-w1811 13 個=' + (Get-ShinOk $dA) + '・画面の行=' + @($r.out).Count)
  Add-Case 'S1 Stop が一つ入る' ((Get-StopN $dA) -eq 1) $r ('Stop の数=' + (Get-StopN $dA))

  # I 写しの家の settings.json の Stop の物を字のとおりに走らせる
  $oe = [Console]::OutputEncoding; [Console]::OutputEncoding = [Text.Encoding]::UTF8
  $io = & $node (Join-Path $w1811 'tameshi15-stop.js') $dA 2>&1 | ForEach-Object { [string]$_ }
  [Console]::OutputEncoding = $oe
  $ri = @{ code = $LASTEXITCODE; out = @($io); last = [string](@($io)[-1]) }
  Add-Case 'I Stop を写しの家で走らせる' ($ri.code -eq 0) $ri (($io | Select-Object -First 3) -join ' ／ ')

  # B 二度目（S2 Stop は増えない）
  $r = Invoke-Daihon $dA $Moto @()
  Add-Case 'B 二度目を走らせても壊れない' ($r.last -like '*もう入っている*' -and (Get-Five $dA) -eq $atoS) $r ''
  Add-Case 'S2 二度目は Stop が入らない' ((Get-StopN $dA) -eq 1) $r ('Stop の数=' + (Get-StopN $dA))

  # C settings が前と違う
  $dC = New-Ie 'C'; [IO.File]::AppendAllText((Join-Path $dC 'settings.json'), "`n")
  $b = Get-Five $dC; $r = Invoke-Daihon $dC $Moto @()
  Add-Case 'C settings が前と違う' ($r.code -eq 1 -and $r.last -like '*今の本物の SHA256*settings.json*' -and (Get-Five $dC) -eq $b -and (Get-ShinNai $dC)) $r ''
}

if ($Kumi -eq 0 -or $Kumi -eq 2) {
  # D 元の一つが違う（hooks-w1811 の一つ）
  $dD = New-Ie 'D'; $mD = Join-Path $root 'moto-D'; Copy-Item -LiteralPath $Moto -Destination $mD -Recurse
  [IO.File]::AppendAllText((Join-Path $mD 'hooks-w1811\issho.js'), "// x`n")
  $r = Invoke-Daihon $dD $mD @()
  Add-Case 'D 元の一つが違う' ($r.code -eq 1 -and $r.last -like '*元の SHA256 が違う（hooks-w1811/issho.js）*' -and (Get-Five $dD) -eq $maeS -and (Get-ShinNai $dD)) $r ''

  # E 紙の走りの lock がある（生きている PID＝この試しの PID）
  $dE = New-Ie 'E'; [IO.File]::WriteAllText((Join-Path $dE 'nidaime-slot-1.lock'), [string]$PID)
  $r = Invoke-Daihon $dE $Moto @()
  Add-Case 'E 走りの lock がある' ($r.code -eq 1 -and $r.last -like '*動いたまま（nidaime-slot-1.lock）*' -and (@($r.out) -like '待っている（あと *').Count -ge 1 -and (Get-Five $dE) -eq $maeS) $r ('待ちの行=' + (@($r.out) -like '待っている*').Count)

  # E2 残った lock（PID が居ない）は待たない
  $dE2 = New-Ie 'E2'; [IO.File]::WriteAllText((Join-Path $dE2 'nidaime-shigoto.lock'), '999999')
  $r = Invoke-Daihon $dE2 $Moto @()
  Add-Case 'E2 PID の居ない lock は待たない' ($r.code -eq 0 -and $r.last -like '入った*' -and (Get-Five $dE2) -eq $atoS) $r ''

  # F 押しの錠を誰かが持っている
  $dF = New-Ie 'F'; $mx = New-Object System.Threading.Mutex($false, $lockName); [void]$mx.WaitOne(0)
  $r = Invoke-Daihon $dF $Moto @()
  $mx.ReleaseMutex(); $mx.Dispose()
  Add-Case 'F 押しの錠が持たれている' ($r.code -eq 1 -and $r.last -like '*動いたまま（押し）*' -and (Get-Five $dF) -eq $maeS) $r ''
}

if ($Kumi -eq 0 -or $Kumi -eq 3) {
  # G 途中で一つ失敗（nidaime-shigoto.ps1 を読み取り専用に → settings に Stop が入った後で入れ替えに失敗）＝S3
  $dG = New-Ie 'G'; $fG = Get-Item -LiteralPath (Join-Path $dG 'nidaime-shigoto.ps1'); $fG.IsReadOnly = $true
  $r = Invoke-Daihon $dG $Moto @()
  $fG.Refresh(); $fG.IsReadOnly = $false
  Add-Case 'G 途中で一つ失敗して全部戻る' ($r.code -eq 1 -and $r.last -like '*入れ替えに失敗（nidaime-shigoto.ps1*五つとも控えから戻した*' -and (Get-Five $dG) -eq $maeS) $r ''
  Add-Case 'S3 途中で落ちたら Stop も戻る' ((Get-StopN $dG) -eq 0 -and (Get-Sha (Join-Path $dG 'settings.json')) -eq $MAE[0]) $r ('Stop の数=' + (Get-StopN $dG))

  # H 役が second ではない
  $dH = New-Ie 'H'; [IO.File]::WriteAllText((Join-Path $dH 'machine-role.txt'), 'first')
  $r = Invoke-Daihon $dH $Moto @()
  Add-Case 'H 役が second ではない' ($r.code -eq 1 -and $r.last -like '*役が second ではない*' -and (Get-Five $dH) -eq $maeS) $r ''

  # S4 今ある Stop が残る（手伝いの make・check・hazusu を Stop が二つある settings で見る）
  $dS = Join-Path $root 'S4'; [void](New-Item -ItemType Directory -Force -Path $dS)
  $mk = Join-Path $w1811 'tameshi15-s4.js'
  $oe = [Console]::OutputEncoding; [Console]::OutputEncoding = [Text.Encoding]::UTF8
  $o4 = & $node $mk (Join-Path $Src 'settings.json') $Moto $dS 2>&1 | ForEach-Object { [string]$_ }
  [Console]::OutputEncoding = $oe
  $r4 = @{ code = $LASTEXITCODE; out = @($o4); last = [string](@($o4)[-1]) }
  Add-Case 'S4 今ある Stop が残る（消さず・順も同じ・外すと元どおり）' ($r4.code -eq 0) $r4 (($o4 | Select-Object -First 6) -join ' ／ ')
}

if ($Kumi -eq 0 -or $Kumi -eq 4) {
  # J w1814 の nidaime-shigoto.ps1 の字が違う → 何も変えない
  $dJ = New-Ie 'J'; $mJ = Join-Path $root 'moto-J'; Copy-Item -LiteralPath $Moto -Destination $mJ -Recurse
  [IO.File]::AppendAllText((Join-Path $mJ 'nidaime-shigoto.ps1'), "# x`n")
  $r = Invoke-Daihon $dJ $mJ @()
  Add-Case 'J w1814 の形の字が違う' ($r.code -eq 1 -and $r.last -like '*w1814 の nidaime-shigoto.ps1*' -and (Get-Five $dJ) -eq $maeS -and (Get-ShinNai $dJ)) $r ''
  # K 入った nidaime-shigoto.ps1 が w1824 の形と一字も違わず、構文が通り、1794・1814・1803 B・1226 の字が揃っている
  $dK = New-Ie 'K'; $r = Invoke-Daihon $dK $Moto @()
  $kf = Join-Path $dK 'nidaime-shigoto.ps1'; $tk = $null; $ek = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($kf, [ref]$tk, [ref]$ek)
  $sh = [IO.File]::ReadAllText($kf)
  $need = @("'--add-dir',`$HandanDir", 'CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD', '[int]$MaxSlots = 8', 'function Read-Yasumi', 'function Get-NoToru',
    "Invoke-Kakari @('toru-na', `$w0, '--kami', `$name)", 'if ($t.kamiSunda)', "Invoke-Kakari @(`$cmd, `$w, '--kami', `$name)", 'const nt17=')
  $miss = @($need | Where-Object { -not $sh.Contains($_) })
  Add-Case 'K 入った形が w1824 の形' ($r.code -eq 0 -and (Get-Sha $kf) -eq (Get-Sha (Join-Path $Moto 'nidaime-shigoto17.ps1')) -and $ek.Count -eq 0 -and $miss.Count -eq 0) $r ('構文の誤り ' + $ek.Count + '・無い字 ' + ($miss -join ' | '))
}

if ($Kumi -eq 0 -or $Kumi -eq 5) {
  # L kakari.js が w1226 の形で入り、node --check が通り、--kami を受ける（A と別の家で）
  $dL = New-Ie 'L'; $r = Invoke-Daihon $dL $Moto @()
  $kl = Join-Path $dL 'kakari.js'
  $null = & $node --check $kl 2>&1; $ckL = $LASTEXITCODE
  $kt = [IO.File]::ReadAllText($kl)
  Add-Case 'L kakari.js が w1226 の形で入る' ($r.code -eq 0 -and (Get-Sha $kl) -eq $ATO[5] -and $ckL -eq 0 -and $kt.Contains('function toruNa(st, who, waku, kami)') -and $kt.Contains('function ageru(')) $r ('node --check ' + $ckL)

  # M 六つ目（kakari.js）を読み取り専用に → 五つが入った後に入れ替えに失敗 → 六つとも前の字・Stop も無い
  $dM = New-Ie 'M'; $fM = Get-Item -LiteralPath (Join-Path $dM 'kakari.js'); $fM.IsReadOnly = $true
  $r = Invoke-Daihon $dM $Moto @()
  $fM.Refresh(); $fM.IsReadOnly = $false
  Add-Case 'M 六つ目で落ちたら六つとも前の字に戻る' ($r.code -eq 1 -and $r.last -like '*入れ替えに失敗（kakari.js*控えから戻した*' -and (Get-Five $dM) -eq $maeS -and (Get-StopN $dM) -eq 0) $r ('六つ=' + ((Get-Five $dM) -eq $maeS) + '・Stop の数=' + (Get-StopN $dM))

  # N 本物の kakari.js の字が違う（例：w1226-jou が先に入った）→ 何も変えない
  $dN = New-Ie 'N'; Copy-Item -LiteralPath (Join-Path $Moto 'kakari.js') -Destination (Join-Path $dN 'kakari.js') -Force
  $bN = Get-Five $dN; $r = Invoke-Daihon $dN $Moto @()
  Add-Case 'N 本物の kakari.js の字が違う' ($r.code -eq 1 -and $r.last -like '*今の本物の SHA256*kakari.js*' -and (Get-Five $dN) -eq $bN -and (Get-ShinNai $dN)) $r ''

  # O w1824 の形の字が違う → 何も変えない
  $dO = New-Ie 'O'; $mO = Join-Path $root 'moto-O'; Copy-Item -LiteralPath $Moto -Destination $mO -Recurse
  [IO.File]::AppendAllText((Join-Path $mO 'nidaime-shigoto17.ps1'), "# x`n")
  $r = Invoke-Daihon $dO $mO @()
  Add-Case 'O w1824 の形の字が違う' ($r.code -eq 1 -and $r.last -like '*w1824 の nidaime-shigoto.ps1*' -and (Get-Five $dO) -eq $maeS -and (Get-ShinNai $dO)) $r ''

  # P kekka を上げる所：-Commit を付け、偽の gh（gh.cmd・引数を控えて番号 0）を PATH の頭に置く。本物の gh・GitHub は使わない
  $dP = New-Ie 'P'; $fg = Join-Path $root 'nisegh'; [void](New-Item -ItemType Directory -Force -Path $fg)
  $argF = Join-Path $fg 'args.txt'
  [IO.File]::WriteAllText((Join-Path $fg 'gh.cmd'), ("@echo off`r`necho %* >> `"" + $argF + "`"`r`nexit /b 0`r`n"), [Text.Encoding]::ASCII)
  $oldPath = $env:PATH; $env:PATH = $fg + ';' + $env:PATH
  $t0 = Get-Date
  $r = Invoke-Daihon $dP $Moto @('-Commit', '0123456789abcdef0123456789abcdef01234567')
  $env:PATH = $oldPath
  $ga = ''; if (Test-Path -LiteralPath $argF) { $ga = [IO.File]::ReadAllText($argF) }
  $bf = @(Get-ChildItem -LiteralPath $env:TEMP -Filter 'ireru18-kekka-*.json' -File | Where-Object { $_.LastWriteTime -ge $t0.AddSeconds(-1) } | Sort-Object LastWriteTime | Select-Object -Last 1)
  $body = ''; $hasHome = $true
  if ($bf.Count -eq 1) { $j = [IO.File]::ReadAllText($bf[0].FullName) | ConvertFrom-Json; $body = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($j.content)); $hasHome = $body.Contains($env:USERPROFILE) -or $body.Contains($root) }
  Add-Case 'P kekka を上げる所（偽の gh）' ($r.code -eq 0 -and $r.last -like '入った*kekka/w1835-ireru18.md に上げた*' -and $ga -match 'PUT' -and $ga -match 'kekka/w1835-ireru18.md' -and $ga -match 'nidaime' -and $body -like '*入った*' -and -not $hasHome) $r ('gh の呼び ' + @($ga -split "`n" | Where-Object { $_.Trim() }).Count + '・家の道が出た=' + $hasHome)
}

function Get-Pre([string]$d) { $j = [IO.File]::ReadAllText((Join-Path $d 'settings.json')) | ConvertFrom-Json; return @($j.hooks.PreToolUse).Count }
function Get-Bak([string]$d) { @(Get-ChildItem -LiteralPath $d -Recurse -File | Where-Object { $_.Name -like '*.bak-*' }).Count }
if ($Kumi -eq 0 -or $Kumi -eq 6) {
  # Q 入る：六つ・hooks-w1811・足した 11 個が最後の形。settings の替わりが決めた所だけ（ireru15-settings make → ireru18-settings make18 を別に当てた字と同じで、check18 も通る）。本物の止めの記録は書かない
  $dQ = New-Ie 'Q'; $r = Invoke-Daihon $dQ $Moto @()
  $sw = Join-Path $root 'Q-kata'; [void](New-Item -ItemType Directory -Force -Path $sw)
  $null = & $node (Join-Path $Moto 'ireru15-settings.js') make (Join-Path $Src 'settings.json') (Join-Path $Moto 'kakoi.json') (Join-Path $Moto 'kakoi-stop.json') (Join-Path $sw 's17.json') 2>&1
  $null = & $node (Join-Path $Moto 'w1835\ireru18-settings.js') make18 (Join-Path $sw 's17.json') (Join-Path $sw 's18.json') 2>&1
  $null = & $node (Join-Path $Moto 'w1835\ireru18-settings.js') check18 (Join-Path $sw 's17.json') (Join-Path $dQ 'settings.json') 2>&1; $c18 = $LASTEXITCODE
  $same = ((Get-Sha (Join-Path $sw 's18.json')) -eq (Get-Sha (Join-Path $dQ 'settings.json')))
  $s17 = Get-Sha (Join-Path $sw 's17.json')
  $j = [IO.File]::ReadAllText((Join-Path $dQ 'settings.json')) | ConvertFrom-Json
  $pre = @($j.hooks.PreToolUse); $post = @($j.hooks.PostToolUse); $stp = @($j.hooks.Stop)
  $kata = ($pre.Count -eq 3 -and $pre[0].hooks[0].args[-1] -like '*block-wait.js' -and $pre[1].hooks[0].args[-1] -like '*grep-gate.js' -and $pre[2].hooks[0].args[1] -eq 'matome' -and $pre[2].hooks[0].args[2] -like '*butsukari.js' -and $pre[2].hooks[0].args[3] -like '*kan-no-shiri.js' -and $post.Count -eq 1 -and $stp.Count -eq 1 -and $stp[0].hooks[0].args[-1] -like '*hooks-w1811/tome-issho.js')
  $noReal = -not (Test-Path -LiteralPath (Join-Path $dQ 'mihari-tome')) -and -not (Test-Path -LiteralPath (Join-Path $dQ 'butsukari'))
  Add-Case 'Q 入る（settings の替わりが決めた所だけ）' ($r.code -eq 0 -and $r.last -like '入った*紙 1835 の三つ*' -and (Get-Five $dQ) -eq $atoS -and (Get-ShinOk $dQ) -and $c18 -eq 0 -and $same -and $s17 -eq $ATO17_SETTINGS -and $kata -and $noReal -and @($r.out).Count -eq 1) $r ('check18=' + $c18 + '・別に当てた字と同じ=' + $same + '・並び=' + $kata + '・本物の記録を書かない=' + $noReal)
  # Q2 Stop の物（tome-issho.js）を写しの家で字のとおりに走らせる（#150・#172 が止め、止めの記録に二行）
  $oe = [Console]::OutputEncoding; [Console]::OutputEncoding = [Text.Encoding]::UTF8
  $io = & $node (Join-Path $here 'tameshi18-stop.js') $dQ 2>&1 | ForEach-Object { [string]$_ }
  [Console]::OutputEncoding = $oe
  $rq = @{ code = $LASTEXITCODE; out = @($io); last = [string](@($io)[-1]) }
  Add-Case 'Q2 Stop を写しの家で走らせる（止めの記録）' ($rq.code -eq 0) $rq (($io | Select-Object -First 6) -join ' ／ ')
  # R 二度目は何も変えない（SHA256・控えの数・settings の並びが同じ）
  $b5 = Get-Five $dQ; $bb = Get-Bak $dQ; $bs = Get-Sha (Join-Path $dQ 'settings.json')
  $r = Invoke-Daihon $dQ $Moto @()
  Add-Case 'R 二度目は何も変えない' ($r.code -eq 0 -and $r.last -like '*もう入っている*' -and (Get-Five $dQ) -eq $b5 -and (Get-Bak $dQ) -eq $bb -and (Get-ShinOk $dQ) -and (Get-Sha (Join-Path $dQ 'settings.json')) -eq $bs) $r ('控えの数 ' + $bb + '→' + (Get-Bak $dQ))
  # X 取り外しの一行（nuku）：settings は ireru17 の後の形・issho.js は紙 1811 の字。ほかは触らない
  $dX = New-Ie 'X'; $r = Invoke-Daihon $dX $Moto @()
  $o5 = @($Paths | Select-Object -Skip 1 | ForEach-Object { Get-Sha (Join-Path $dX $_) }) -join ','
  $ox = & $node (Join-Path $dX 'hooks-w1166\ireru18-settings.js') nuku $dX 2>&1 | ForEach-Object { [string]$_ }; $cx = $LASTEXITCODE
  $n5 = @($Paths | Select-Object -Skip 1 | ForEach-Object { Get-Sha (Join-Path $dX $_) }) -join ','
  $okX = ($cx -eq 0 -and (Get-Sha (Join-Path $dX 'settings.json')) -eq $ATO17_SETTINGS -and (Get-Sha (Join-Path $dX 'hooks-w1811\issho.js')) -eq '030bc7ebcedb154e8986784a44dc94335cee1ea8324c8b9acd9b2b7c0127ed8d' -and $o5 -eq $n5 -and (Get-StopN $dX) -eq 1)
  Add-Case 'X 取り外しの一行で ireru17 の後の形に戻る' $okX @{ code = $cx; last = [string](@($ox)[-1]) } ('settings=' + ((Get-Sha (Join-Path $dX 'settings.json')) -eq $ATO17_SETTINGS) + '・ほかの五つ同じ=' + ($o5 -eq $n5))
  # V ireru17 が先に入っていた → ireru18 は何も変えない
  $dV = New-Ie 'V'
  $null = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $w1824 'ireru17.ps1') -Ie $dV -Moto $Moto -LockName $lockName -WaitStepSec 1 -WaitMaxMin 0.05 -NoKekka 2>&1
  $bV = Get-Five $dV; $r = Invoke-Daihon $dV $Moto @()
  Add-Case 'V ireru17 が先に入っていたら何も変えない' ($r.code -eq 1 -and $r.last -like '*ireru17 の形がもう入っている*' -and (Get-Five $dV) -eq $bV -and -not (Test-Path -LiteralPath (Join-Path $dV 'hooks-w1166\butsukari.js'))) $r ''
}
if ($Kumi -eq 0 -or $Kumi -eq 7) {
  # T9a〜T9e 紙 1835 のどの段で落ちても、六つとも前の字・Stop も無い・足した PreToolUse も無い
  foreach ($dan in '9a', '9b', '9c', '9d', '9e') {
    $dT = New-Ie ('T' + $dan); $r = Invoke-Daihon $dT $Moto @('-Otosu', $dan)
    Add-Case ('T' + $dan + ' 紙 1835 の ' + $dan + ' で落ちても全部前の字') ($r.code -eq 1 -and $r.last -like ('*試しで ' + $dan + ' を落とした*控えから戻した*') -and (Get-Five $dT) -eq $maeS -and (Get-StopN $dT) -eq 0 -and (Get-Pre $dT) -eq 2) $r ('六つ=' + ((Get-Five $dT) -eq $maeS) + '・Stop=' + (Get-StopN $dT) + '・PreToolUse=' + (Get-Pre $dT))
  }
  # T2 9e で落ちた跡（置いた物が残っている家）からもう一度走らせると入る
  $r = Invoke-Daihon $dT $Moto @()
  Add-Case 'T2 落ちた跡からもう一度走らせると入る' ($r.code -eq 0 -and $r.last -like '入った*' -and (Get-Five $dT) -eq $atoS -and (Get-ShinOk $dT)) $r ''
  # T3 9a の新しく置く所で違う字のファイルが在る → 何も変えない
  $dU = New-Ie 'U'; [void](New-Item -ItemType Directory -Force -Path (Join-Path $dU 'hooks-w1166')); [IO.File]::WriteAllText((Join-Path $dU 'hooks-w1166\butsukari.js'), '// x')
  $bU = Get-Five $dU; $r = Invoke-Daihon $dU $Moto @()
  Add-Case 'T3 足す先に違う字のファイルが在れば何も変えない' ($r.code -eq 1 -and $r.last -like '*違う字のファイルがもう在る（hooks-w1166\butsukari.js）*' -and (Get-Five $dU) -eq $bU -and (Get-ShinNai $dU)) $r ''
}

foreach ($x in $results) { Write-Output ((@('NG', 'OK')[[int]$x.ok]) + '  ' + $x.name + '  [番号 ' + $x.code + '] ' + $x.last + $(if ($x.note) { '  （' + $x.note + '）' } else { '' })) }
$ng = @($results | Where-Object { -not $_.ok }).Count
Write-Output ('試し ' + $results.Count + ' 件・通らず ' + $ng + ' 件・写しの家 ' + ($root -replace [regex]::Escape($env:USERPROFILE), '<home>'))
if ($ng -gt 0) { exit 1 }
