# jam-watch.ps1 — 巡回が詰まった**現場**を押さえる（2026-09-04・機械の詰まり-1 ①）。
#
# なぜ要るか
#   ＊固まりは 🪟 で「起きたこと」は分かるが、**そのとき機械が何をしていたか**が残っていない。
#     2026-09-03 の五度（12:22／13:46／15:34／17:46／01:49）も、負荷もプロセスも記録が無い。
#   ＊この手は**見張りには触らない**。別の仕事として毎分回り、足跡（watch-step-log.txt）を
#     外から読んで「いま詰まっている」と見えたときだけ、現場を一枚撮る。
#
# 撮るもの … CPU・空きメモリ・ディスクの忙しさ／重いプロセスの上位／数えたい顔ぶれの本数
# 置き場 … jam-snap.log（一つの詰まりにつき一枚。同じ回で何枚も撮らない）
$ErrorActionPreference = 'Continue'
$Root = 'C:\Users\kokoa\.claude'
$Step = Join-Path $Root 'watch-step-log.txt'
$Snap = Join-Path $Root 'jam-snap.log'
$Seen = Join-Path $Root 'jam-seen.txt'
# ---- 枠 546（2026-12-08）：番を毎分ここで受け持つ（inbox-watch とも watch-notify とも別の予定の仕事なので、両方が止まっても効く）----
#   ① 常駐（inbox-watch）が一本も無ければ、すぐ起こし直す（前は watch-notify の2分おきの入口だけが起こしていた）。
#   ② 足跡が100秒黙っていて、90秒より古い watch-notify が居れば落とし、予定の走りをすぐ起こす。
#      12-07 23:39:58 の回は「開始」の前で詰まり、IgnoreNew で後続が10分の上限（23:50:03）まで全部見送られた。
#      最後の足跡が「完了」だったので、下の詰まりの写しにも掛からなかった。
#   ③ 何かした時は jam-revive.log に一行（刻・何をしたか・黙っていた秒）。再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））は見ない。
$RevLog = Join-Path $Root 'jam-revive.log'
# ---- 枠 557（2026-12-09）：番の道から WMI を抜く ----
#   ＊12-08 17:42〜17:53 は WMI（wmiprvse）の応答が数分ずつ遅れ、この番も Get-CimInstance（上限20秒は効かなかった）と
#     Start-ScheduledTask（これも WMI）で止まった。予定表の2分の上限で wscript だけが殺され、powershell は残って WMI 待ちに積み重なった
#     （17:43:45〜17:52:45 の jam-watch は四回とも 329＝上限切れ。起こし直しの記録は 17:49:59・17:53:17 と WMI が返った時にだけ出た）。
#   ① 一本だけ走る（名前つきの Mutex。前の回が残っていれば、すぐ返る＝積み重ならない）。
#   ② 居座りの watch-notify は、watch-notify が一番先に書く名札（wn-run\<pid>.txt＝起動の刻）と Get-Process だけで見つける。
#   ③ 起こすのは schtasks.exe /Run（予定表の RPC。WMI を通らない）。
#   ④ 常駐 inbox-watch の有無だけは命令の字が要るので WMI を引くが、別の runspace で20秒まで（返らなければ数えない＝起こさない）。
#   ⑤ 立ち上がりの分は TickCount（WMI を引かない）。
$jamMx = $null
try {
  $jamMx = New-Object System.Threading.Mutex($false, 'Local\ClaudeJamWatch')
  $gotJ = $false
  try { $gotJ = $jamMx.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $gotJ = $true }
  if (-not $gotJ) { return }
} catch { }
function Invoke-Bounded([scriptblock]$Sb, [int]$Ms) {
  try {
    $rs = [runspacefactory]::CreateRunspace([System.Management.Automation.Runspaces.InitialSessionState]::CreateDefault2())
    $rs.Open()
    $ps = [powershell]::Create(); $ps.Runspace = $rs
    [void]$ps.AddScript($Sb.ToString())
    $h = $ps.BeginInvoke()
    if ($h.AsyncWaitHandle.WaitOne($Ms)) { $r = @($ps.EndInvoke($h)); try { $ps.Dispose(); $rs.Dispose() } catch { }; return ,$r }
    return $null
  } catch { return $null }
}
# 名札から、いま生きている watch-notify の走り（pid・経った秒）を出す。死んだ走り・pid の使い回しの札は消す。
function Get-WnRuns([string]$Dir) {
  $out = @()
  if (-not (Test-Path -LiteralPath $Dir)) { return ,$out }
  foreach ($f in @(Get-ChildItem -LiteralPath $Dir -Filter '*.txt' -ErrorAction SilentlyContinue)) {
    $alive = $false
    try {
      $wp = [int]$f.BaseName
      $tk = [int64](([System.IO.File]::ReadAllText($f.FullName)).Trim())
      $pr = Get-Process -Id $wp -ErrorAction Stop
      if ($pr.StartTime.Ticks -eq $tk) { $alive = $true; $out += [pscustomobject]@{ Pid = $wp; Age = ((Get-Date) - $pr.StartTime).TotalSeconds } }
    } catch { }
    if (-not $alive) { try { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue } catch { } }
  }
  return ,$out
}
$hmJ = (Get-Date).Hour * 60 + (Get-Date).Minute
if ($true) {   # 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した（前は 05:25〜06:15 に見なかった）
  try {
    if (Test-Path -LiteralPath $Step) {
      $quietJ = ((Get-Date) - (Get-Item -LiteralPath $Step).LastWriteTime).TotalSeconds
      if ($quietJ -ge 100) {
        $wn = Get-WnRuns (Join-Path $Root 'wn-run')
        $k = 0
        foreach ($w in $wn) { if ($w.Age -gt 90) { try { Stop-Process -Id $w.Pid -Force -ErrorAction Stop; $k++ } catch { } } }
        if ($k -gt 0 -or ($wn.Count -eq 0 -and $quietJ -ge 150)) {
          $rr = ''; try { $rr = (& schtasks.exe /Run /TN 'ClaudeWatchNotify' 2>&1 | Out-String).Trim() } catch { $rr = $_.Exception.Message }
          Add-Content -LiteralPath $RevLog -Encoding UTF8 -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t足跡が " + [int]$quietJ + "秒黙っていた。居座り " + $k + "本を落として watch-notify を起こした（名札・schtasks：" + $LASTEXITCODE + "）")
        }
      }
    }
    $iwL = Invoke-Bounded { @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction Stop | ForEach-Object { [string]$_.CommandLine }) } 20000
    $upJ = [TimeSpan]::FromMilliseconds([double][BitConverter]::ToUInt32([BitConverter]::GetBytes([Environment]::TickCount), 0)).TotalMinutes
    if ($null -eq $iwL) {
      Add-Content -LiteralPath $RevLog -Encoding UTF8 -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`tWMI が20秒で返らない。常駐 inbox-watch の有無はこの回は数えない")
    } else {
      $iw = @($iwL | Where-Object { $_ -match '-File[ ]+"?[^"]*inbox-watch\.ps1"?[ ]*$' })
      if ($iw.Count -eq 0 -and $upJ -ge 3) {
        $vbs = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup\ClaudeInboxWatch.vbs'
        if (Test-Path -LiteralPath $vbs) { Start-Process -FilePath 'wscript.exe' -ArgumentList ('"' + $vbs + '"') }
        Add-Content -LiteralPath $RevLog -Encoding UTF8 -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t常駐 inbox-watch が居ないので起こした")
      }
    }
  } catch { try { Add-Content -LiteralPath $RevLog -Encoding UTF8 -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t例外：" + $_.Exception.Message) } catch { } }
}
# 番が済んだら Mutex を放す（下の写しが重くても、次の回の番を塞がない）
try { if ($jamMx) { $jamMx.ReleaseMutex() } } catch { }
# ---- 枠 564（2026-12-09）：詰まり番（tsumari-ban.js）を毎分ここから切り離して起こす ----
#   ＊番の Mutex を放した後・待たない（Start-Process に -Wait を付けない）。詰まり番は自分で一本だけ走り、WMI を引かない。
#   ＊再起動の帯も起こす（帯の間はキーを送らず鳴らさない決めは詰まり番の中）。戻し方：jam-watch.ps1.bak-20261209-564。
try {
  $nodeJ = 'node.exe'; try { $nodeJ = (Get-Command node -ErrorAction Stop).Source } catch { }
  Start-Process -FilePath $nodeJ -ArgumentList ('"' + (Join-Path $Root 'tsumari-ban.js') + '"') -NoNewWindow
} catch { try { Add-Content -LiteralPath $RevLog -Encoding UTF8 -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t詰まり番を起こせない：" + $_.Exception.Message) } catch { } }
$STUCK_SEC = 90      # 最後の段からこれだけ経ち、まだ「完了」でなければ詰まりとみなす

function Say([string]$m) {
  try { Add-Content -LiteralPath $Snap -Value $m -Encoding UTF8 } catch { }
}

# ---- いま詰まっているか（足跡を外から読むだけ）----
$last = $null
try { $last = (Get-Content -LiteralPath $Step -Encoding UTF8 -Tail 1) } catch { }
if (-not $last) { return }
$p = $last -split "`t"
if ($p.Count -lt 2) { return }
$when = $null
try { $when = [datetime]::ParseExact($p[0], 'yyyy-MM-dd HH:mm:ss', $null) } catch { return }
$age = ((Get-Date) - $when).TotalSeconds
if ($p[1] -eq '完了') { return }          # きれいに終わっている
if ($age -lt $STUCK_SEC) { return }       # まだ詰まりと言える長さではない

# 同じ詰まりで何枚も撮らない
$key = $p[0] + "`t" + $p[1]
$prev = ''
try { if (Test-Path -LiteralPath $Seen) { $prev = ((Get-Content -LiteralPath $Seen -Raw -Encoding UTF8) -replace '^﻿', '').Trim() } } catch { }
if ($prev -eq $key) { return }
try { Set-Content -LiteralPath $Seen -Value $key -Encoding UTF8 } catch { }

# ---- 現場を一枚 ----
Say ('=== ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  詰まり ' + [int]$age + '秒（段：' + $p[1] + '・その段の刻 ' + $p[0] + '） ===')

# 全体の負荷。Get-Counter は名前が土地ことばなので、英語名で当てて駄目なら飛ばす。
try {
  # 枠 557：Get-Counter も詰まる事があるので20秒まで
  $c = Invoke-Bounded { Get-Counter -Counter '\Processor(_Total)\% Processor Time', '\Memory\Available MBytes', '\PhysicalDisk(_Total)\% Disk Time' -ErrorAction Stop } 20000
  if ($null -eq $c -or @($c).Count -eq 0) { throw 'Get-Counter が20秒で返らない' }
  $c = @($c)[0]
  $v = @{}
  foreach ($s in $c.CounterSamples) { $v[$s.Path] = [Math]::Round($s.CookedValue, 1) }
  $cpu = ($v.Keys | Where-Object { $_ -like '*processor time*' } | ForEach-Object { $v[$_] }) -join ''
  $mem = ($v.Keys | Where-Object { $_ -like '*available mbytes*' } | ForEach-Object { $v[$_] }) -join ''
  $dsk = ($v.Keys | Where-Object { $_ -like '*disk time*' } | ForEach-Object { $v[$_] }) -join ''
  Say ('  全体 : CPU ' + $cpu + '% ／ 空きメモリ ' + $mem + 'MB ／ ディスク ' + $dsk + '%')
} catch { Say ('  全体 : 測れなかった（' + $_.Exception.Message + '）') }

# 重いプロセスの上位（CPU 時間の多い順）
try {
  $top = Get-Process -ErrorAction SilentlyContinue |
         Sort-Object CPU -Descending | Select-Object -First 8
  foreach ($t in $top) {
    Say ('  重い : ' + $t.ProcessName.PadRight(18) + ' pid=' + ([string]$t.Id).PadLeft(6) +
         ' CPU秒=' + [Math]::Round(([double]$t.CPU), 1) +
         ' メモリ=' + [int]($t.WorkingSet64 / 1MB) + 'MB')
  }
} catch { Say '  重い : 数えられなかった' }

# 顔ぶれの本数（詰まりの常連）
try {
  $names = @('claude', 'node', 'msedge', 'git', 'powershell', 'wscript', 'conhost')
  $line = @()
  foreach ($n in $names) {
    $k = @(Get-Process -Name $n -ErrorAction SilentlyContinue).Count
    if ($k -gt 0) { $line += ($n + '=' + $k) }
  }
  Say ('  顔ぶれ : ' + ($line -join ' / '))
} catch { }

# 記録が太りすぎないよう、古い分は落とす（400行だけ残す）
try {
  $ln = @(Get-Content -LiteralPath $Snap -Encoding UTF8)
  if ($ln.Count -gt 400) { Set-Content -LiteralPath $Snap -Value $ln[($ln.Count - 400)..($ln.Count - 1)] -Encoding UTF8 }
} catch { }
