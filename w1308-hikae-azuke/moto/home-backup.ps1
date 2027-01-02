# ~/.claude を非公開リポジトリへ押す。**一日一回まとめて**（2026-08-26）。
#
#   押す先 … （名は伏せた） （**非公開**）
#   枝     … master
#
# なぜ別の一本か
#   ・git-push.ps1 の Git-CommitPush は枝が main 固定で、道を名指しして拾う作り。
#     こちらは枝が master で、拾うのは「.gitignore に載っていない全部」。形が違う。
#   ・押す口（Git-Run / Git-Note）は git-push.ps1 のものをそのまま使う。
#     時間の上限も記録の畳み方も同じ手に揃える。
#
# 一日一回の担保
#   ・home-backup-last.txt に「押した日付」を一行持つ。同じ日なら何もせず返る。
#   ・変更が無い日も日付は刻む。刻まないと、変更の無い日に毎回 git を起こすことになる。
#
# **鍵の混入検査を通ってからでないと押さない。**
#   ・人が見ていない経路なので、.gitignore を素通りした鍵・話題名がそのまま外へ出る。
#   ・拾った顔ぶれを、話題名の実文字列と鍵らしい字面で走査する。**一件でも当たれば押さない。**
#     そのときは記録に残して返り、次の回も同じ所で止まる（黙って通さない）。
#
# 2026-11-22 枠 八十五（四）：落ちたら30分後に一度だけ打ち直す。
#   ＊拾い・push が落ちて日付を刻めなかった回は、予定表 ClaudeHomeBackupRetry（一度きり・StartWhenAvailable）を
#     今から30分後に立てる。打ち直しの回は -Retry で起き、そこでも落ちたらもう立てない（鎖にしない）。
#   ＊打ち直しも同じ台本なので、その間に誰かが押せていれば一日一回の関門で何もせず返る。
#   ＊作り値：HB_RETRY_TASK（立てる予定表の名）・HB_RETRY_MIN（何分後）・HB_NO_RETRY_TASK=1（立てない）。
param([switch]$Retry)
$__rp = Join-Path $PSScriptRoot 'role.ps1'; if (Test-Path -LiteralPath $__rp) { . $__rp; if (Test-SecondMachine) { exit 0 } }   # 枠 1008：二台目は控えを押さない（番号 0 で戻る）。role.ps1 が無い時は first（今のまま）

$Root = 'C:\Users\user\.claude'
try { . (Join-Path $Root 'git-push.ps1') } catch { throw '押し出しの共通の手が読めない' }

$StampPath = Join-Path $Root 'home-backup-last.txt'
$TopicPath = Join-Path $Root 'rc-ntfy-topic.txt'
$Who       = 'home-backup'

$today = Get-Date -Format 'yyyy-MM-dd'

# 落ちた回の打ち直しを予定表に立てる。
# 枠 1308（1-2）：1-1 04:12 の打ち直しと 1-2 03:30 の回は、途中で再起動（jibun-saiki の shutdown.exe・1-1 04:18／1-2 03:34）に切られ、
#   台本の終わりまで来ないので打ち直しが立たず、次は明日になっていた（最後の結果 1073807364）。
#   関門を越えたらすぐ、押す前に打ち直しを一つ立てておく（押せた後に起きても一日一回の関門で何もせず返る）。打ち直しの回も同じく立てる。
#   鎖が伸び続けないよう、一日に起きる回を home-backup-try.txt（「日付 回」）で数え、HB_MAX_TRY（既定 6）回目では立てない。写し home-backup.ps1.w1308-mae
$HBMaxTry = 6; try { if ($env:HB_MAX_TRY) { $HBMaxTry = [int]$env:HB_MAX_TRY } } catch { }
$HBTryPath = Join-Path $Root 'home-backup-try.txt'
$script:hbTry = 0
function Set-HBRetryTask([string]$why, [string]$kind = '落ちた') {
  if ($script:hbTry -ge $HBMaxTry) { Git-Note $Who ($kind + '（' + $why + '）。きょう ' + $script:hbTry + ' 回目なので、もう立てない。次は明日の 03:30'); return }
  if ($env:HB_NO_RETRY_TASK -eq '1') { return }
  $tn = 'ClaudeHomeBackupRetry'; if ($env:HB_RETRY_TASK) { $tn = $env:HB_RETRY_TASK }
  $min = 30; try { if ($env:HB_RETRY_MIN) { $min = [int]$env:HB_RETRY_MIN } } catch { }
  try {
    $at  = (Get-Date).AddMinutes($min)
    $arg = '//B //Nologo "' + (Join-Path $Root 'run-hidden.vbs') + '" "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $Root 'home-backup.ps1') + '" -Retry'
    $act = New-ScheduledTaskAction -Execute 'C:\Windows\System32\wscript.exe' -Argument $arg
    $trg = New-ScheduledTaskTrigger -Once -At $at
    $set = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    [void](Register-ScheduledTask -TaskName $tn -Action $act -Trigger $trg -Settings $set -Description '控えの預けが落ちた回の打ち直し（一度きり・home-backup.ps1 が立てる）' -Force -ErrorAction Stop)
    Git-Note $Who ($kind + '（' + $why + '）。' + $at.ToString('HH:mm') + ' に打ち直す（予定表 ' + $tn + '・きょう ' + $script:hbTry + ' 回目）')
  } catch {
    Git-Note $Who ('打ち直しの予定表を立てられなかった：' + $_.Exception.Message)
  }
}

# ---- HB の手（枠 1216）----
function HB-PrioUp() {
  # 枠 1216（12-30 01:4x）：予定表の回は優先度 7（BelowNormal）で起きる。CPU が 100% の時は、同じ鍵の検査（試しの倉・16 綴り）が
  #   前面の Normal で 1.1 秒・予定表の起こし方で 48.7 秒（powershell が CPU を 1 秒しか貰えず、git を起こすまでに 38 秒）。
  #   02:02 の回は検査だけ上げた形で、拾い（BelowNormal のまま）が 300 秒で切れた。
  #   一日一回の関門を越えたらすぐ自分を Normal に上げ、拾い・検査・reset・commit・押しの全部をその優先度で回す（このあと起こす git も Normal を継ぐ）。
  #   台本の終わり（どの return でも）は powershell が終わるので、上げた優先度はそこで消える。上げられない時は今のまま。
  $script:hbPrioWas = $null
  try {
    $me = [System.Diagnostics.Process]::GetCurrentProcess()
    $pc = [string]$me.PriorityClass
    if ($pc -eq 'BelowNormal' -or $pc -eq 'Idle') { $me.PriorityClass = [System.Diagnostics.ProcessPriorityClass]::Normal; $script:hbPrioWas = $pc; Git-Note $Who ('優先度を ' + $pc + ' から Normal に上げた（台本の終わりまで）') }
  } catch { Git-Note $Who ('優先度を上げられなかった（今のまま回す）：' + $_.Exception.Message) }
}
function HB-StopTree($p, [string]$what) {
  # 枠 1216（12-30 02:07）：時間切れで $p.Kill() すると包みの git.exe（cmd\git.exe）だけが死に、中の git（mingw64\bin\git.exe・PID 8776）が錠を持ったまま残った。
  #   この台本が自分で起こした $p の木（$p と、その子・孫で $p より後に生まれた物）だけを、子から先に Stop-Process で止める。ほかの git には触らない。
  #   止めた後に残った錠は消さない（次の回は錠の無い札へ回る・今の形どおり）。
  if (-not $p) { return }
  $rootId = 0; $t0 = $null
  try { $rootId = [int]$p.Id } catch { return }
  try { $t0 = $p.StartTime.AddSeconds(-1) } catch { }
  $ids = New-Object 'System.Collections.Generic.List[int]'; $ids.Add($rootId)
  $stopped = New-Object 'System.Collections.Generic.List[int]'
  # 探して止めるを二度回す（一度目の写しに間に合わなかった子・止める間に生まれた子も拾う。親が死んでも子の ParentProcessId は残るので辿れる）
  for ($pass = 0; $pass -lt 2; $pass++) {
    try {
      $all = @(Get-CimInstance -ClassName Win32_Process -ErrorAction Stop | Select-Object ProcessId, ParentProcessId, CreationDate)
      for ($i = 0; $i -lt $ids.Count; $i++) {
        $cur = $ids[$i]
        foreach ($x in $all) {
          $xid = [int]$x.ProcessId
          if ([int]$x.ParentProcessId -ne $cur -or $xid -eq $PID -or $ids.Contains($xid)) { continue }
          if ($t0 -and $x.CreationDate -and $x.CreationDate -lt $t0) { continue }   # 同じ番号を使い回した古い物は木に入れない
          $ids.Add($xid)
        }
      }
    } catch { Git-Note $Who ('子の git を探せなかった：' + $_.Exception.Message) }
    for ($k = $ids.Count - 1; $k -ge 0; $k--) {
      if ($stopped.Contains($ids[$k])) { continue }
      try { Stop-Process -Id $ids[$k] -Force -ErrorAction Stop; $stopped.Add($ids[$k]) } catch { }
    }
  }
  Git-Note $Who ('時間切れの git の木を止めた（' + $what + '・PID ' + ($stopped -join ',') + '）')
}
function HB-GitRun([string[]]$argv, [int]$ms, [string]$who) {
  # git-push.ps1 の Git-Run と同じ（返す番号・記録の形も同じ）。違いは時間切れの時に HB-StopTree で木ごと止める所だけ。
  $p = $null
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'git.exe'
    $psi.Arguments = (($argv | ForEach-Object { Git-Q $_ }) -join ' ')
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    [void]$p.StandardOutput.ReadToEndAsync()
    $errTask = $p.StandardError.ReadToEndAsync()
    if (-not $p.WaitForExit($ms)) {
      HB-StopTree $p ('git ' + $argv[2])
      Git-Note $who ('時間切れで切った（' + [int]($ms / 1000) + '秒）: git ' + ($argv -join ' '))
      return -1
    }
    $c = [int]$p.ExitCode
    if ($c -ne 0) {
      $e = ''
      try { $e = ($errTask.Result -replace '\s+', ' ').Trim() } catch { }
      if ($e.Length -gt 160) {
        $tail = ''
        try {
          $ls = @(($errTask.Result -split "`n") | ForEach-Object { $_.Trim() } | Where-Object { $_ })
          if ($ls.Count -gt 0) { $tail = $ls[$ls.Count - 1] }
          if ($tail.Length -gt 160) { $tail = $tail.Substring(0, 160) }
        } catch { }
        $e = $e.Substring(0, 160) + $(if ($tail) { ' … 末尾：' + $tail } else { '' })
        try {
          $GitFullLog = Join-Path $Root 'git-push-full.log'
          if ((Test-Path -LiteralPath $GitFullLog) -and ((Get-Item -LiteralPath $GitFullLog).Length -gt 2MB)) { Move-Item -LiteralPath $GitFullLog -Destination ($GitFullLog + '.1') -Force }
          Add-Content -LiteralPath $GitFullLog -Encoding UTF8 -Value ('==== ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t" + $who + "`t" + '終了コード ' + $c + "`t" + 'git ' + ($argv -join ' ') + "`r`n" + ([string]$errTask.Result).TrimEnd())
          $e = $e + ' （全文は git-push-full.log）'
        } catch { }
      }
      if ($e) { Git-Note $who ('終了コード ' + $c + '：' + $e) }
    }
    return $c
  } catch {
    Git-Note $who ('起こせなかった: ' + $_.Exception.Message)
    return -2
  } finally {
    if ($p) { try { $p.Dispose() } catch { } }
  }
}
function HB-RunText([string[]]$argv, [int]$ms) {
  # git を時間の上限つきで起こし、出した字を UTF-8 で返す。切れた・落ちた時は $null。
  $p = $null
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'git.exe'
    $psi.Arguments = (($argv | ForEach-Object { Git-Q $_ }) -join ' ')
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $p = [System.Diagnostics.Process]::Start($psi)
    $ot = $p.StandardOutput.ReadToEndAsync(); [void]$p.StandardError.ReadToEndAsync()
    if (-not $p.WaitForExit($ms)) { HB-StopTree $p 'git diff --cached'; Git-Note $Who ('時間切れで切った（' + [int]($ms / 1000) + '秒）: git ' + ($argv -join ' ')); return $null }
    $p.WaitForExit()
    if ($p.ExitCode -ne 0) { Git-Note $Who ('git ' + ($argv -join ' ') + ' が落ちた（' + $p.ExitCode + '）'); return $null }
    return [string]$ot.Result
  } catch { Git-Note $Who ('git を起こせなかった：' + $_.Exception.Message); return $null } finally { if ($p) { $p.Dispose() } }
}
# ---- HB の手ここまで ----

# ---- 一日一回の関門 ----
$last = ''
if (Test-Path -LiteralPath $StampPath) {
  try { $last = ((Get-Content -LiteralPath $StampPath -Raw -Encoding UTF8) -replace '^\uFEFF', '').Trim() } catch { }
}
if ($last -eq $today) { return }
HB-PrioUp   # 枠 1216：関門を越えたらすぐ上げる（拾い・検査・reset・commit・押しの全部）
# 枠 1308：きょう何回目かを数え、上限に来ていれば起きずに返る。まだなら、途中で切られた時の打ち直しを先に立てる。
try {
  $tl = ''; if (Test-Path -LiteralPath $HBTryPath) { $tl = ((Get-Content -LiteralPath $HBTryPath -Raw -Encoding UTF8) -replace '^\uFEFF', '').Trim() }
  if ($tl -match ('^' + [regex]::Escape($today) + ' ([0-9]+)$')) { $script:hbTry = [int]$matches[1] }
} catch { }
if ($script:hbTry -ge $HBMaxTry) { Git-Note $Who ('きょうはもう ' + $script:hbTry + ' 回起きた。次は明日の 03:30'); return }
$script:hbTry++
try { Set-Content -LiteralPath $HBTryPath -Value ($today + ' ' + $script:hbTry) -Encoding UTF8 } catch { }
Set-HBRetryTask '途中で再起動などに切られた時' '備え'

# ---- 拾いは控え専用の索引で回す（2026-12-22 枠 961）----
#   ＊12-22 04:31 は拾いが 120 秒で切られ、中の git が .git/index.lock を残したまま死んだ。以後の回は全部この錠で落ちた。
#     錠は消さない（ファイルを消すをしない・12-15 枠 733 の決め：錠が残ったら刻と名を札に出すだけ）。
#   ＊代わりに控えは自分だけの索引（.git/index-hb-1〜3）を GIT_INDEX_FILE で使う。錠のついた札は飛ばして次を使う。
#     三つとも錠つきなら、錠には触らず次の回へ持ち越す。前の回の索引を使い回すので、毎回の読み直しも軽い。
#   ＊作り値：HB_GITDIR（.git の置き場）。
$hbGit = Join-Path $Root '.git'; if ($env:HB_GITDIR) { $hbGit = $env:HB_GITDIR }
# 枠 1216（12-29）：1〜3 の三つが 12-22・12-25・12-26 の錠で全部埋まり、12-23 から一度も控えが入らなかった。
#   札の番号を 3 で止めず、錠の無い札が無ければ、在る札の一番大きい番号の次を新しく使う（錠は今まで通り消さない・触らない）。写し home-backup.ps1.bak-20261229-w1216
$hbNos = @(1, 2, 3) + @(Get-ChildItem -LiteralPath $hbGit -Filter 'index-hb-*' -ErrorAction SilentlyContinue | ForEach-Object { if ($_.Name -match '^index-hb-([0-9]+)(\.lock)?$') { [int]$matches[1] } })
$hbNos = @($hbNos | Sort-Object -Unique)
$hbSlots = @($hbNos | ForEach-Object { Join-Path $hbGit ('index-hb-' + $_) } | Where-Object { -not (Test-Path -LiteralPath ($_ + '.lock')) })
if ($hbSlots.Count -eq 0) { $hbNext = ([int]($hbNos | Measure-Object -Maximum).Maximum) + 1; Git-Note $Who ('控えの索引が全部錠つき（錠には触らない）。新しい札 index-hb-' + $hbNext + ' を使う'); $hbSlots = @(Join-Path $hbGit ('index-hb-' + $hbNext)) }
if ($hbSlots.Count -eq 0) {
  Git-Note $Who '控えの索引（index-hb-1〜3）が三つとも錠つき。錠には触らず、次の回に持ち越す'
  Set-HBRetryTask '索引の錠'
  return
}
$hbSlot = @($hbSlots | Where-Object { Test-Path -LiteralPath $_ } | Sort-Object { (Get-Item -LiteralPath $_).LastWriteTime } -Descending) + $hbSlots | Select-Object -First 1
if (-not (Test-Path -LiteralPath $hbSlot)) {
  try { Copy-Item -LiteralPath (Join-Path $hbGit 'index') -Destination $hbSlot -ErrorAction Stop } catch { }
}
$env:GIT_INDEX_FILE = $hbSlot
if (Test-Path -LiteralPath (Join-Path $hbGit 'index.lock')) { Git-Note $Who ('.git/index.lock が残っている（' + (Get-Item -LiteralPath (Join-Path $hbGit 'index.lock')).LastWriteTime.ToString('MM-dd HH:mm') + '・触らない）。拾いは ' + (Split-Path $hbSlot -Leaf) + ' で回す') }

# ---- 前の回が commit した後に切られて、押せていない控えが残っていれば、索引へ戻して今日の分とまとめ直す（枠 1308）----
#   ＊写しの試しで踏んだ：commit の後・押しの前に切られると、次の回は「変更なし」で日付だけ刻み、その控えは押されずに残った。
#   ＊まだ遠くに無い commit が全部この台本の控え（「控え: 」）の時だけ、遠くに在る所まで --soft で戻す（作業場も綴りも触らない）。
#     戻した分は下の拾い・鍵の混入検査・commit・門を今日の分と一緒に通る（検査は飛ばさない）。控えでない commit が混じる時は戻さない。
function HB-SoftBack() {
  $up = HB-RunText @('-C', $Root, 'log', '--format=%H%x09%s', 'HEAD', '--not', '--remotes') 30000
  if ($null -eq $up) { return 0 }
  $ul = @($up -split "`n" | Where-Object { $_ })
  if ($ul.Count -eq 0) { return 0 }
  if (@($ul | Where-Object { ($_ -split "`t", 2)[1] -notlike '控え: *' }).Count -gt 0) { Git-Note $Who ('まだ遠くに無い commit に控えでない物が混じる（' + $ul.Count + ' 個）。戻さない'); return -1 }
  $base = HB-RunText @('-C', $Root, 'rev-parse', '--verify', '-q', ((($ul[$ul.Count - 1]) -split "`t", 2)[0] + '^')) 20000
  if (-not $base) { return -1 }
  $script:hbBase = $base.Trim()
  if ((HB-GitRun @('-C', $Root, 'reset', '-q', '--soft', $script:hbBase) 30000 $Who) -ne 0) { return -1 }
  return $ul.Count
}
$hbBack = HB-SoftBack
if ($hbBack -gt 0) { Git-Note $Who ('押せていない控え ' + $hbBack + ' 個を索引へ戻し、今日の分とまとめ直す') }

# ---- 変更があるか ----
$dirty = @()
try { $dirty = @(& git -C $Root status --porcelain 2>$null | Where-Object { $_ }) } catch { }
if ($dirty.Count -eq 0) {
  Git-Note $Who '変更なし。押さない'
  try { Set-Content -LiteralPath $StampPath -Value $today -Encoding UTF8 } catch { }
  return
}

# ---- 拾う前に、記録の中の鍵の実体だけを伏せ字にする（2026-11-25・枠 二百九十四）----
#   ＊11-24 10:21 に窓へ貼られた鍵が frames-in.jsonl に残り、05:00 の鍵の検査が毎朝止めていた。検査は弱めず、鍵の字面だけを伏せてから拾う。
#   ＊伏せるのは frames-in.jsonl・orders-full.jsonl・inbox.txt の三つの記録の、鍵の字面（gh?_ / github_pat_ / sk-ant-）だけ。
foreach ($mn in @('frames-in.jsonl','orders-full.jsonl','inbox.txt')) {
  try {
    $mp = Join-Path $Root $mn
    if (Test-Path -LiteralPath $mp) {
      $mt = [System.IO.File]::ReadAllText($mp, [System.Text.Encoding]::UTF8)
      $mu = [regex]::Replace($mt, 'gh[posru]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-ant-[A-Za-z0-9_-]{20,}', '[REDACTED-KEY]')
      if ($mu -ne $mt) { [System.IO.File]::WriteAllText($mp, $mu, (New-Object System.Text.UTF8Encoding($false))); Git-Note $Who ('鍵の字面を伏せた：' + $mn) }
    }
  } catch { }
}
# ---- 拾う ----
#   ＊**拾いが落ちた回は、日付を刻まずに返る**（2026-09-21・控えの押し残し-1）。
#     前は戻り値を捨てていたので、`add` が 128 で落ちても**何も拾えていないまま**下へ進み、
#     「commit するものが無かった」で**日付だけ刻んで終わっていた**。
#     09-20 03:30 がこれで、**止まっていることすら記録に出なくなった**（229件が14日ぶん滞留）。
# 2026-11-22 枠 八十五：上限を30秒→120秒。11-22 05:00 は一度目が30秒で切られた（朝5時は見張りが忙しく、拾いに30秒を超えた）。
#   ＊切ると git.exe（包み）だけが死に、中の git が index.lock を持ったまま残ることがある（11-19 05:00 の index.lock）。
# 枠 1216（12-29 22:2x）：一度目から --ignore-errors・上限 300 秒。21:17・21:52・22:10 は一度目が 90 秒前後で書き続けの綴り（ihen-hold.json）に当たって落ち、
#   打ち直し（150 秒）が頭から拾い直して時間切れになった（拾う 175MB・7664 綴り）。飛ばした綴りは次の回に拾う。写し home-backup.ps1.bak-w1216b
# 枠 1216（12-30 02:1x）：上限を 300→270 秒。通った拾いの実測は 174 秒（01:20:34→01:23:28）と 204 秒（22:54:13→22:57:37）で、どちらも BelowNormal の回
#   （今は HB-PrioUp で Normal に上げてから拾うので、これより短い見込み）。204 秒の 1.3 倍で 270 秒。予定表の上限 600 秒の内訳：起き 60＋拾い 270＋名の一覧 60＋流し 180＝570 秒
#   （commit・押しはふだん数十秒。ここまでで重くなった日は 600 秒で予定表が切る）。
$ac = HB-GitRun @('-C', $Root, 'add', '-A', '--ignore-errors') 270000 $Who
if ($ac -eq 1) { Git-Note $Who '一度目で、読んでいる間に変わった綴りを飛ばして拾えた（飛ばした分は次の回）'; $ac = 0 }
# 2026-11-21 枠 四十四（四十・乙）：拾いが落ちたら、少し置いて一度だけ打ち直す。
#   ＊11-21 05:00 は `fatal: updating files failed`（一瞬だけ誰かが綴りを掴んでいた見込み）。index.lock は消さない（消すのは枠の外）。
#   ＊置く秒は HB_RETRY_WAIT（作り値用）。既定 45秒。予定表の上限は10分なので収まる。
#   ＊それでも落ちたら今までどおり日付を刻まずに返る。知らせは home-backup-check.ps1（予定表 ClaudeHomeBackupCheck・05:45）が外から出す。
#   一度目が時間切れ（-1）の時は打ち直さない（切られた git の錠が残り、打ち直しは錠で落ちるだけ・22:15:49）
if ($ac -ne 0 -and $ac -ne -1) {
  $hbWait = 45; try { if ($env:HB_RETRY_WAIT) { $hbWait = [int]$env:HB_RETRY_WAIT } } catch { }
  Git-Note $Who ('拾いが落ちた（終了コード ' + $ac + '）。' + $hbWait + '秒置いて一度だけ打ち直す')
  Start-Sleep -Seconds $hbWait
  # 枠 1216（12-29）：落ちの多くは見張りが書き続ける綴りの「short read while indexing」（12-23・12-25・12-29 の wait-oldest.json）。
  #   打ち直しは --ignore-errors で、読んでいる間に変わった綴りだけ飛ばして残りを拾う（飛ばした綴りは次の回に拾う）。飛ばした時の git の終了は 1、致命は 128 のまま
  $ac = HB-GitRun @('-C', $Root, 'add', '-A', '--ignore-errors') 150000 $Who
  if ($ac -eq 1) { Git-Note $Who '打ち直しで、読んでいる間に変わった綴りを飛ばして拾えた（飛ばした分は次の回）'; $ac = 0 }
  elseif ($ac -eq 0) { Git-Note $Who '打ち直しで拾えた' }
}
if ($ac -ne 0) {
  Git-Note $Who ('拾いが落ちた（終了コード ' + $ac + '）。日付は刻まず、次の回に持ち越す')
  [void](HB-GitRun @('-C', $Root, 'reset', '-q') 20000 $Who)
  Set-HBRetryTask ('拾い ' + $ac)
  return
}

# ---- 鍵の混入検査。**当たれば押さず、拾ったものも戻す** ----
# 枠 1216（12-29 23:1x）：拾いが 7600 綴り・175MB になり、綴りを一つずつ Get-Content -Raw で開く検査が commit へ進まなくなった
#   （手元の測りで 25 秒に 1600〜2000 綴り＝一つ開くのに 12ms 前後・時々 1〜8 秒。開く手間で詰まる）。
#   案：一 git grep --cached（索引の中身を git に探させる）…写しの索引で 28 秒を超えても終わらず捨てた。
#       二 [IO.File]::ReadAllText で読む … 開く手間は同じで 25 秒に 2000 綴り。捨てた。
#       三 git cat-file --batch 一本で、拾った中身（索引の blob）を流して .NET の正規表現で見る … 6123 個・122MB が 13 秒。これを取る。
#   ＊見るのは作業場の綴りでなく「commit される中身そのもの」（拾った後に書き換わった綴りも、拾った時の中身で見る）。
#   ＊字面は前と同じ三つ・前と同じく大小を区別しない（-match と同じ）。中身は前と同じく UTF-8（BOM があればその字）で読む。二進の綴りも見る。
#   ＊名前の形 $SECRET_RE は前と同じく、拾った名（消した名は除く）で中身が空でない物に掛ける。
#   ＊上限の時間：名の一覧 60 秒・中身の流し 180 秒。切れた・落ちた時は検査が済んでいないので、拾いを戻して押さず、日付も刻まない。
#   写し：local-only/w1216/home-backup.ps1.orig（直す前）
function HB-ScanBlobs([string[]]$oids, [string]$pattern, [int]$ms, [string]$cachePath = '') {
  # git cat-file --batch 一本で blob を一つずつ流し、字面に当たった blob の名（oid）を返す。中身が空でない oid は $script:hbNonEmpty に足す。
  # 切れた・落ちた時は $null。読みは一つずつ ReadAsync の Wait で上限を守る（止まった git を待ち続けない）。
  # 枠 1216（12-30 01:2x）：本物の 01:20 の回は 180 秒で切れた。元は機械の重さ：CPU 100%（claude 72%・MsMpEng 41%）の中で、
  #   予定表の回は優先度 7（BelowNormal）で起き、拾いたての loose の綴り（.git/objects に 5544 個）を一つずつ開く度に遅れた
  #   （同じ流しを 01:33 に前面の Normal で回しても 22 秒で 5540 個中 269 個。23 時台の試しは 4359 個が 21.7 秒だった。読みと書きの詰まりではない＝git は遅れながら返し続けていた）。
  #   直しは二つ：一 検査の間だけ優先度を Normal に上げる（HB-PrioUp・元の主）。二 重い日が続いても前へ進むよう、「見て当たらなかった中身」の oid を .git/hb-key-clean.txt に控え、次の回はそれを流さない。oid は中身そのものの名なので、
  #   同じ oid の中身は一字も違わず、同じ字面で見た結果は変わらない（控えの頭に字面の鍵を書き、字面が変われば控えは使わない）。
  #   切れた回も、そこまでに見て当たらなかった分は控えに残す（押さない・刻まないは今まで通り）。次の回は残りだけを流すので、重い日が続いても前へ進む。
  #   当たった中身は控えない（毎回見て毎回止める）。控えが壊れても、40 桁の形でない行は使わないので、見ずに通る物は出ない（見直しが増えるだけ）。
  $re = New-Object System.Text.RegularExpressions.Regex($pattern, ([System.Text.RegularExpressions.RegexOptions]::IgnoreCase -bor [System.Text.RegularExpressions.RegexOptions]::CultureInvariant))
  $hits = New-Object System.Collections.Generic.List[string]
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $p = $null
  $emptyOid = 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391'
  $ckHead = ''
  try { $ckHead = '# hb-key-clean ' + ([System.BitConverter]::ToString((New-Object System.Security.Cryptography.SHA1Managed).ComputeHash([System.Text.Encoding]::UTF8.GetBytes($pattern + '|IgnoreCase|CultureInvariant|UTF8'))) -replace '-', '').ToLower() } catch { $cachePath = '' }
  $ckOld = New-Object 'System.Collections.Generic.HashSet[string]'
  $ckNew = New-Object 'System.Collections.Generic.List[string]'
  if ($cachePath -and (Test-Path -LiteralPath $cachePath)) {
    try {
      $cl = [System.IO.File]::ReadAllLines($cachePath)
      if ($cl.Count -gt 0 -and $cl[0] -eq $ckHead) { for ($q = 1; $q -lt $cl.Count; $q++) { if ($cl[$q] -match '^[0-9a-f]{40}$') { [void]$ckOld.Add($cl[$q]) } } }
    } catch { $ckOld.Clear() }
  }
  $ckSkip = 0
  $todo = New-Object 'System.Collections.Generic.List[string]'
  foreach ($o in $oids) {
    if ($ckOld.Contains($o)) { $ckSkip++; if ($o -ne $emptyOid) { [void]$script:hbNonEmpty.Add($o) }; continue }
    $todo.Add($o)
  }
  $oids = $todo.ToArray()
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'git.exe'; $psi.Arguments = '-C ' + (Git-Q $Root) + ' cat-file --batch'
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    [void]$p.StandardError.ReadToEndAsync()
    # 渡しは BaseStream へ ASCII のバイトで書く。StandardInput の口は頭に BOM を付けることがあり、一つ目の oid が missing になった（試しで踏んだ）ので、下で空の一行を先に送る
    $inp = $p.StandardInput.BaseStream; $out = $p.StandardOutput.BaseStream
    $buf = New-Object byte[] 1048576; $have = 0; $pos = 0
    # 頭に空の一行を一つ送る：口が BOM を付けても付けなくても、git はそれを「… missing」の一行で返すので、それを読み捨てる。
    #   渡しは 48 個ずつまとめて書く（2KB で管の溜め 4KB に収まり、書きで詰まらない）。一つずつ渡して待つ形は手元の測りで 25 秒に 352 個しか進まず、
    #   全部を WriteAsync で背に書かせる形は git diff を先に起こした後だと書きが進まず止まった（試しで踏んだ）。
    $all = @('') + $oids
    $bn = 48
    for ($j = 0; $j -lt $all.Count; $j++) {
      $oid = $all[$j]
      if (($j % $bn) -eq 0) {
        $chunk = $all[$j..([Math]::Min($j + $bn, $all.Count) - 1)]
        $ib = [System.Text.Encoding]::ASCII.GetBytes((($chunk | ForEach-Object { $_ + "`n" }) -join ''))
        $inp.Write($ib, 0, $ib.Length); $inp.Flush()
      }
      # 頭の一行（"<oid> <type> <size>" か "<oid> missing"）
      $hdr = $null
      while ($true) {
        $nl = -1; if ($pos -lt $have) { $nl = [System.Array]::IndexOf($buf, [byte]10, $pos, $have - $pos) }
        if ($nl -ge 0) { $hdr = [System.Text.Encoding]::ASCII.GetString($buf, $pos, $nl - $pos); $pos = $nl + 1; break }
        if ($pos -gt 0) { [System.Array]::Copy($buf, $pos, $buf, 0, $have - $pos); $have -= $pos; $pos = 0 }
        $left = $ms - [int]$sw.ElapsedMilliseconds; if ($left -le 0) { throw 'hb-timeout' }
        $t = $out.ReadAsync($buf, $have, $buf.Length - $have); if (-not $t.Wait($left)) { throw 'hb-timeout' }
        if ($t.Result -le 0) { throw 'cat-file が途中で終わった' }; $have += $t.Result
      }
      if ($oid -eq '') { if ($hdr -notmatch 'missing$') { throw ('頭の一行が思った形でない：' + $hdr) }; continue }
      $f = $hdr -split ' '
      if ($f[0] -ne $oid) { throw ('頭の一行の oid が違う：' + $hdr) }
      if ($f.Count -lt 3) { throw ('中身が読めない：' + $hdr) }   # missing は見ずに通さない（gitlink は名の一覧の所で除いてある）
      $size = [long]$f[2]
      # 中身（size バイト）＋末尾の改行一つ
      $ms2 = New-Object System.IO.MemoryStream
      $need = $size + 1
      while ($need -gt 0) {
        if ($pos -lt $have) { $k = [int][Math]::Min([long]($have - $pos), $need); $ms2.Write($buf, $pos, $k); $pos += $k; $need -= $k; continue }
        $pos = 0; $have = 0
        $left = $ms - [int]$sw.ElapsedMilliseconds; if ($left -le 0) { throw 'hb-timeout' }
        $t = $out.ReadAsync($buf, 0, $buf.Length); if (-not $t.Wait($left)) { throw 'hb-timeout' }
        if ($t.Result -le 0) { throw 'cat-file が途中で終わった' }; $have = $t.Result
      }
      if ($f[1] -ne 'blob' -or $size -le 0) { continue }
      [void]$script:hbNonEmpty.Add($oid)
      $ms2.SetLength($size); $ms2.Position = 0
      $sr = New-Object System.IO.StreamReader($ms2, [System.Text.Encoding]::UTF8, $true)
      $txt = $sr.ReadToEnd(); $sr.Dispose()
      if ($re.IsMatch($txt)) { $hits.Add($oid) } else { $ckNew.Add($oid) }
    }
    $inp.Close()
    if (-not $p.WaitForExit([Math]::Max(1000, $ms - [int]$sw.ElapsedMilliseconds))) { throw 'hb-timeout' }
    return ,$hits.ToArray()
  } catch {
    try { if ($p -and -not $p.HasExited) { HB-StopTree $p 'git cat-file --batch' } } catch { }
    if ([string]$_.Exception.Message -match 'hb-timeout') { Git-Note $Who ('時間切れで切った（' + [int]($ms / 1000) + '秒）: git cat-file --batch（鍵の混入検査）。流す ' + $oids.Count + ' 個のうち ' + $ckNew.Count + ' 個を見て当たらず控えた（控えから飛ばした ' + $ckSkip + ' 個）。次の回は残りだけ流す') }
    else { Git-Note $Who ('鍵の混入検査の git cat-file が落ちた：' + $_.Exception.Message) }
    return $null
  } finally {
    if ($p) { $p.Dispose() }
    # 控えを書き直す：今の拾いに在る控え済み＋この回に見て当たらなかった分（今の拾いに無い古い oid は落とす＝控えは膨らまない）
    if ($cachePath -and $ckNew.Count -gt 0) {
      try {
        $sb = New-Object System.Text.StringBuilder
        [void]$sb.Append($ckHead + "`n")
        $seen = New-Object 'System.Collections.Generic.HashSet[string]'
        foreach ($o in $ckOld) { if ($script:hbNonEmpty.Contains($o) -and $seen.Add($o)) { [void]$sb.Append($o + "`n") } }
        foreach ($o in $ckNew) { if ($seen.Add($o)) { [void]$sb.Append($o + "`n") } }
        [System.IO.File]::WriteAllText($cachePath, $sb.ToString(), (New-Object System.Text.UTF8Encoding($false)))
      } catch { Git-Note $Who ('鍵の検査の控えを書けなかった（次の回は見直すだけ）：' + $_.Exception.Message) }
    }
  }
}

# 拾った名と中身の oid。--no-renames で名を変えた物も「新しい名・新しい中身」で出す。-z なので日本語の名も引用されない（枠 961 の引用の落とし穴を踏まない）。
$staged = @(); $hbOidOf = @{}
$hbRaw = HB-RunText @('-C', $Root, '-c', 'core.quotepath=off', 'diff', '--cached', '--raw', '--no-renames', '--no-abbrev', '-z') 60000
if ($null -eq $hbRaw) {
  [void](HB-GitRun @('-C', $Root, 'reset', '-q') 20000 $Who)
  Git-Note $Who '押さない：拾った名の一覧が取れず、鍵の混入検査ができない。日付は刻まず、次の回に持ち越す'
  Set-HBRetryTask '鍵の検査の名の一覧'
  return
}
$hbParts = $hbRaw.Split([char]0)
for ($i = 0; $i + 1 -lt $hbParts.Count; $i += 2) {
  $hd = $hbParts[$i].Trim(); $nm = $hbParts[$i + 1]
  if (-not $hd.StartsWith(':') -or -not $nm) { continue }
  $hf = $hd.Substring(1) -split ' '
  if ($hf.Count -lt 5) { continue }
  $no = $hf[3]
  if ($no -match '^0+$') { continue }   # 消した名（前の作りの Test-Path で飛ばしていた物と同じ）
  if ($hf[1] -eq '160000') { continue } # gitlink（中の倉の commit で、中身の綴りは無い・前の作りでも中身は読めなかった）
  $staged += $nm; $hbOidOf[$nm] = $no
}

$topic = ''
try { $topic = ((Get-Content -LiteralPath $TopicPath -Raw -Encoding UTF8) -replace '^\uFEFF', '').Trim() } catch { }

# ---- 話題名の検査は、**鍵と話題名の綴りだけ**に掛ける（2026-09-21・控えの押し残し-1）----
#   ＊前は拾った全部の中身を見ていたので、**台帳（orders-open.tsv）に話題名が載っているだけ**で
#     毎晩止まっていた（09-17〜09-19 の三晩）。台帳は仕事の記録なので、話題名が出るのは当たり前。
#   ＊押す先は**非公開の蔵**なので、台帳に話題名が載ること自体は許す。
#     止めるのは「**鍵・話題名そのものの綴りが、除外をすり抜けて拾われた**」ときだけ。
#   ＊**鍵の字面（gh… / github_pat_ / sk-ant-）の検査は今までどおり全部に掛ける。**
#     こちらは非公開でも外へ出してはならない物なので、緩めない。
$SECRET_RE = '(^|/)(\.credentials\.json|rc-ntfy-[^/]*|rc-endpoints[^/]*|[^/]*token[^/]*|[^/]*credential[^/]*|[^/]*\.pem|[^/]*\.key)$'
$bad = @()
# 鍵の**実体**だけを拾う。'accessToken' のような名前は本文に出るので数えない。字面は前と同じ三つ（gh[posru]_… / github_pat_… / sk-ant-…）。
$KEY_RE = 'gh[posru]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-ant-[A-Za-z0-9_-]{20,}'
$script:hbNonEmpty = New-Object 'System.Collections.Generic.HashSet[string]'
$hbOids = @($hbOidOf.Values | Sort-Object -Unique)
$hbHits = HB-ScanBlobs $hbOids $KEY_RE 180000 (Join-Path $hbGit 'hb-key-clean.txt')   # 枠 1216：見て当たらなかった中身の控え（.git の中・押されない）
if ($null -eq $hbHits) {
  [void](HB-GitRun @('-C', $Root, 'reset', '-q') 20000 $Who)
  Git-Note $Who '押さない：鍵の混入検査が済まなかった。日付は刻まず、次の回に持ち越す'
  Set-HBRetryTask '鍵の検査'
  return
}
$hbHitSet = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($h in $hbHits) { [void]$hbHitSet.Add($h) }
foreach ($rel in $staged) {
  $oid = $hbOidOf[$rel]
  if (-not $script:hbNonEmpty.Contains($oid)) { continue }   # 中身が空（前の作りの「$txt が空なら飛ばす」と同じ）
  if ($rel -match $SECRET_RE) { $bad += ($rel + '（鍵か話題名の綴りそのもの）'); continue }
  if ($hbHitSet.Contains($oid)) { $bad += ($rel + '（鍵らしい字面）') }
}

if ($bad.Count -gt 0) {
  [void](HB-GitRun @('-C', $Root, 'reset', '-q') 20000 $Who)
  Git-Note $Who ('押さない：鍵か話題名が混じっている → ' + ($bad -join ' / '))
  try { Set-Content -LiteralPath $HBTryPath -Value ($today + ' ' + $HBMaxTry) -Encoding UTF8 } catch { }   # 枠 1308：立てた打ち直しはきょうはもう起きない
  return
}

# ---- commit して押す ----
$msg = '控え: ' + $today + '（' + $dirty.Count + '件の変更）'
# 枠 961：30秒では 1016 件の commit が切られ（12-17・12-22）、切られたのに下の push へ進み「押した」と日付を刻んでいた。
#   上限を180秒に（予定表の上限10分：拾い150＋待ち45＋拾い150＋commit180＋push60＝585秒）。0・1 以外は押さず刻まない。
$cc  = HB-GitRun @('-C', $Root, 'commit', '--no-verify', '-q', '-m', $msg) 180000 $Who
if ($cc -ne 0 -and $cc -ne 1) {
  Git-Note $Who ('commit が落ちた（' + $cc + '）。押さず、日付は刻まず、次の回に持ち越す')
  Set-HBRetryTask ('commit ' + $cc)
  return
}
if ($cc -eq 1) {
  Git-Note $Who 'commit するものが無かった'
  try { Set-Content -LiteralPath $StampPath -Value $today -Encoding UTF8 } catch { }
  return
}

# ---- 押す前に秘密の字の門（枠 1216 足し2・12-30：本人の答え「控えの押しにも、秘密の字の門を掛ける」）----
#   ＊push-mine.ps1 と同じ secret-gate.js --unpushed を、同じ見分けで通す：1＝見つけた → 押さない・日付は刻まない／
#     それ以外（2＝見られなかった・時間切れ・起こせない）→ 一行言って押す（push-mine の「秘密の見張りが動かなかった（N）。見ずに押す」と同じ）。
#   ＊見つけた時は commit を戻さない（押していないだけ）。次の回も同じ commit が「まだ遠くに無い」ので同じ所で止まる（黙って通さない）。
#   ＊場所（ファイル・行・種類）だけを記録に書く。秘密の字は secret-gate.js が出さない。
#   ＊上限は予定表 600 秒の残り（540 秒から使った分を引く・60〜300 秒・枠 1216 足し3）。時間切れは HB-StopTree で木ごと止める。写し home-backup.ps1.bak-20261230-w1216b2・.bak-20261230-w1216c
function HB-SecretGate([int]$ms) {
  $sg = Join-Path $Root 'secret-gate.js'
  if (-not (Test-Path -LiteralPath $sg)) { return -3 }
  $p = $null
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'node.exe'
    $psi.Arguments = (Git-Q $sg) + ' --unpushed ' + (Git-Q $Root)
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8; $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
    $p = [System.Diagnostics.Process]::Start($psi)
    [void]$p.StandardOutput.ReadToEndAsync()
    $errTask = $p.StandardError.ReadToEndAsync()
    if (-not $p.WaitForExit($ms)) { HB-StopTree $p 'node secret-gate.js'; Git-Note $Who ('時間切れで切った（' + [int]($ms / 1000) + '秒）: node secret-gate.js --unpushed'); return -1 }
    $p.WaitForExit()
    $sgc = [int]$p.ExitCode
    $script:hbSgErr = ''; try { $script:hbSgErr = [string]$errTask.Result } catch { }
    if ($sgc -eq 1) {
      $wh = ''
      try { $wh = ((@(([string]$errTask.Result -split "`n") | ForEach-Object { $_.Trim() } | Where-Object { $_ }) | Select-Object -First 11) -join ' ／ ') } catch { }
      if ($wh) { Git-Note $Who ('秘密の見張り：' + $wh) }
    }
    return $sgc
  } catch { Git-Note $Who ('秘密の見張りを起こせなかった：' + $_.Exception.Message); return -2 } finally { if ($p) { try { $p.Dispose() } catch { } } }
}
# 枠 1216（12-30 足し3）：上限 60 秒では大きい夜に切れて「見ずに押す」になっていた。
#   測り：02:32 に押した控え（6431 綴り・足し 5912）で、門と同じ git log -p -U0 が 50 秒で 18MB を出してもまだ終わらなかった。
#   同じ物の中身の大きさの一覧（git cat-file --batch-check）だけで 27 秒＝拾いたての loose の綴りを一つずつ開く手間（鍵の検査の 180 秒切れと同じ元）。
#   案：一 上限を据え置く（大きい夜は毎回見ずに押す・門の意味が無い）。二 門の見方を台本の流し（cat-file）に移す（secret-gate.js の字と形を二か所に持つ）。
#       三 予定表の上限 600 秒の残りを門に渡す（台本の起きからの秒で数え、押しの上限 60 秒を残す＝540 秒から引く・下は 60 秒・上は 300 秒）。三を取る：門は一つのまま、軽い夜は今まで通り、重い夜は見られるだけ見る。
#   切れた時の見分け（見ずに押す）は今まで通り。写し home-backup.ps1.bak-20261230-w1216c
$hbSgMs = 60000
try {
  $hbUsed = ((Get-Date) - [System.Diagnostics.Process]::GetCurrentProcess().StartTime).TotalMilliseconds
  $hbSgMs = [int][Math]::Max(60000, [Math]::Min(300000, 540000 - $hbUsed))
} catch { }
$sgc = HB-SecretGate $hbSgMs
# 枠 1308（1-2）：12-31 22:24 の控え 1f7a35ae は門に止められ（bridge-now.xml・bridge-read.xml の再生リストのリンクの形・orders-open.tsv の写し二つの話題名）、
#   commit を戻さないので、その後の回は毎回その commit で止まり、12-30 から一度も押せなかった。
#   門は弱めない（見る物も見方もそのまま）。門が場所を挙げた綴りだけを預けから外す：まだ遠くに無い commit が全部この台本の控え（「控え: 」）の時だけ、
#   その下（遠くに在る所）まで --soft で戻し（作業場も綴りも触らない）、挙がった綴りの索引を戻した所の中身に戻して（新しい綴りは索引から外すだけ・消さない）、一つの控えに作り直して門に掛け直す。
#   三度まで。控えでない commit が混じる・綴りが読めない・三度でも止まる時は、今までどおり押さずに止まる。写し home-backup.ps1.w1308-mae
$hbSgRound = 0; $hbNothing = $false
while ($sgc -eq 1 -and $hbSgRound -lt 3) {
  $hbSgRound++
  $hbFiles = New-Object 'System.Collections.Generic.List[string]'
  foreach ($ln in @(([string]$script:hbSgErr) -split "`n")) {
    if ($ln -notmatch '^\s+[0-9a-f]{4,40} (.+):[0-9]+（') { continue }
    $fp = $matches[1]
    if ($fp.StartsWith('"') -and $fp.EndsWith('"')) {
      # git の引用（\343\201… の八進）を UTF-8 の名に戻す
      $bs = New-Object 'System.Collections.Generic.List[byte]'; $s = $fp.Substring(1, $fp.Length - 2); $q = 0
      while ($q -lt $s.Length) {
        $ch = $s[$q]
        if ($ch -eq '\' -and $q + 1 -lt $s.Length) {
          $nx = $s[$q + 1]
          if ($q + 3 -lt $s.Length -and $s.Substring($q + 1, 3) -match '^[0-7]{3}$') { $bs.Add([Convert]::ToByte($s.Substring($q + 1, 3), 8)); $q += 4; continue }
          $map = @{ 'n' = 10; 't' = 9; '"' = 34; '\' = 92 }
          if ($map.ContainsKey([string]$nx)) { $bs.Add([byte]$map[[string]$nx]); $q += 2; continue }
        }
        foreach ($b in [System.Text.Encoding]::UTF8.GetBytes([string]$ch)) { $bs.Add($b) }
        $q++
      }
      $fp = [System.Text.Encoding]::UTF8.GetString($bs.ToArray())
    }
    if ($fp.StartsWith('b/')) { $fp = $fp.Substring(2) }
    if ($fp -and -not $hbFiles.Contains($fp)) { $hbFiles.Add($fp) }
  }
  if ($hbFiles.Count -eq 0) { Git-Note $Who '門が挙げた綴りの名が読めない。外さずに止まる'; break }
  $hbN = HB-SoftBack
  if ($hbN -le 0) { Git-Note $Who '作り直さずに止まる'; break }
  if ((HB-GitRun (@('-C', $Root, '-c', 'core.quotepath=off', 'reset', '-q', $script:hbBase, '--') + @($hbFiles | ForEach-Object { ':(literal)' + $_ })) 60000 $Who) -gt 1) { break }
  Git-Note $Who ('門が挙げた ' + $hbFiles.Count + ' 綴りを預けから外し、まだ遠くに無い控え ' + $hbN + ' 個を一つに作り直す（綴りは消さない）：' + ($hbFiles -join ' / '))
  $msg = $msg + '（門に掛かった ' + $hbFiles.Count + ' 綴りは外した）'
  $cc = HB-GitRun @('-C', $Root, 'commit', '--no-verify', '-q', '-m', $msg) 180000 $Who
  if ($cc -eq 1) { Git-Note $Who '外した後に commit するものが無かった'; $sgc = 0; $hbNothing = $true; break }
  if ($cc -ne 0) { Git-Note $Who ('作り直しの commit が落ちた（' + $cc + '）。押さず、日付は刻まず、次の回に持ち越す'); Set-HBRetryTask ('commit ' + $cc); return }
  $sgc = HB-SecretGate 120000
}
if ($sgc -eq 1) {
  Git-Note $Who '押さない：秘密の字か形が押す commit に入っている（場所は上・記録は secret-gate.log）。日付は刻まず、次の回も同じ所で止まる'
  try { Set-Content -LiteralPath $HBTryPath -Value ($today + ' ' + $HBMaxTry) -Encoding UTF8 } catch { }   # 枠 1308：立てた打ち直しはきょうはもう起きない
  return
}
if ($hbNothing) {
  # 外したら何も残らなかった（遠くと同じ）：押す物は無い。日付を刻んで返る
  try { Set-Content -LiteralPath $StampPath -Value $today -Encoding UTF8 } catch { }
  return
}
if ($sgc -ne 0) { Git-Note $Who ('秘密の見張りが動かなかった（' + $sgc + '）。見ずに押す') }

$c = HB-GitRun @('-C', $Root, 'push', '--no-verify', '-q', 'origin', 'master') 60000 $Who
if ($c -eq 0) {
  Git-Note $Who ('押した：' + $msg)
  try { Set-Content -LiteralPath $StampPath -Value $today -Encoding UTF8 } catch { }
  # 枠 961：押せたら、続けて押せなかった日の異変（ochita の local-home-backup）を自分で消す
  try { & node (Join-Path $Root 'ochita.js') ok local-home-backup | Out-Null } catch { }
  return
}

# 通らなかったときは日付を刻まない。**次の回でもう一度試させる。**
Git-Note $Who ('push が通らなかった（' + $c + '）。日付は刻まず、次の回に持ち越す')
Set-HBRetryTask ('push ' + $c)
