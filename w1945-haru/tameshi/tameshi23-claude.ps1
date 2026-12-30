# 紙 1945：偽の claude（試しだけ・w1814-ireru/tameshi16-claude.ps1 の形に「変更を一つ作って main へ押す」を足した物）。
#   標準入力の紙の字から紙の名（一行目の "# <名>"）と NEMURU=<秒> を読み、眠ってから、今の所（働き手の作業場）に
#   （決まりの行の「own clone of koushu-handan: <道>」）kawari/<名>.txt を一つ書いて commit し、仮の倉の main へ押す（取り込み→押しを 30 回まで繰り返す）。
#   仮の倉（試しの bare）の外へは出ない。最後の行 MARK: OWARI。
$t = [Console]::In.ReadToEnd()
$name = 'nanashi'; if ($t -match '#[ ]+(w[0-9]+-[A-Za-z0-9._-]+?)(\.md)?[\r\n ]') { $name = $Matches[1] }
if ($t -match 'NEMURU=([0-9]+)') { Start-Sleep -Seconds ([int]$Matches[1]) }
$ErrorActionPreference = 'Continue'
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false')
$here = (Get-Location).Path
if ($t -match 'own clone of koushu-handan: ([^ ]+?) \(') { $here = $Matches[1] }   # 働き手の作業場（決まりの行に書かれた道）
[void](New-Item -ItemType Directory -Force -Path (Join-Path $here 'kawari'))
[IO.File]::WriteAllText((Join-Path $here ('kawari\' + $name + '.txt')), ($name + ' ' + $env:KAKARI_ME + "`n"))
& git.exe @gc -C $here sparse-checkout add kawari 2>$null | Out-Null
& git.exe @gc -C $here add -A 2>&1 | Out-Null
& git.exe @gc -C $here commit -q -m ('tameshi ' + $name) 2>&1 | Out-Null
$ok = $false
for ($i = 1; $i -le 30 -and -not $ok; $i++) {
  & git.exe @gc -C $here pull -q --rebase origin main 2>&1 | Out-Null
  & git.exe @gc -C $here push -q origin HEAD:main 2>&1 | Out-Null
  if ($LASTEXITCODE -eq 0) { $ok = $true } else { Start-Sleep -Milliseconds (200 + (Get-Random -Maximum 800)) }
}
[Console]::Out.WriteLine('tameshi23 ' + $name + ' push ' + $(if ($ok) { 'ok' } else { 'NG' }))
[Console]::Out.WriteLine('MARK: OWARI')
exit 0
