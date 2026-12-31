# kumo-wait.ps1 — 雲（Actions）の走り待ちの台帳と見張り（2026-11-14・雲待ち-1）
#
# 決まり
#   ＊雲へ仕事を投げて「走り終わり次第〜する」と言った回は、次の指示待ちで寝ない。
#     kumo-set.ps1 で台帳（kumo-wait.txt）に「待ち」を立て、続きの指示（kumo-next.txt）を置いて終える。
#     常駐（inbox-watch.ps1）が数分おきにこの台帳を見て、走りが終わったら Claude Code を起こして続きを任せる。
#   ＊状態は五つ。パネルの現況の題はこれを見て出す（Get-KumoOverlay）。
#       ack     … ヨシを受けた。印を出して着手した（15分で消える）
#       waiting … 雲の走り待ち。何の件・始まって何分
#       ready   … 走りが成功で終わった。起こす順番待ち（窓が仕事の最中なら次の巡回で起こす）
#       failed  … 走りが落ちた（または始まらない）。知らせて、起こす順番待ち
#       resumed … 終わって自分で起きて続きを始めた（90分で消える。続きの終わりに kumo-set.ps1 -State clear）
#   ＊走りは「押した commit の sha」で探す（job.yml の run のうち head_sha が合うもの）。
#   ＊作り値（検査用）… 環境変数 KUMO_FAKE=completed:success / completed:failure / none / running を置くと、
#     本物の API を叩かず、その値を走りの結果とみなす。KUMO_NOSEND=1 で、起こしも知らせも本物へは出さない
#     （起こす・知らせる手の呼びを kumo-wait.log へ書くだけ。作法14）。
#
# ＊このファイルは必ず BOM 付きの UTF-8 で保存すること。

if (-not $Root) { $Root = 'C:\Users\kokoa\.claude' }
$KumoPath = Join-Path $Root 'kumo-wait.txt'
$KumoNext = Join-Path $Root 'kumo-next.txt'
$KumoLog  = Join-Path $Root 'kumo-wait.log'
$KumoRepo = 'kfsr148-art/koushu-handan'
$KUMO_EVERY = 180      # 何秒おきに走りを見るか
$KUMO_NORUN = 900      # 押してから走りが一つも見つからないまま、何秒で「始まらない」と判ずるか
$script:KumoLastAt = 0
$KUMO_STALE = 900      # ready／failed のまま起こせない時間（秒）。超えたら訴える（2026-11-18）
$KUMO_RETRY = 30       # ready／failed の間は、窓の仕事が終わったらすぐ続きへ進むため、この秒おきに起こしを試す（2026-11-18）
$WakeWarnPath  = Join-Path $Root 'wake-warn.txt'
$WakeAlertPath = Join-Path $Root 'wake-alerted.txt'
$OverHourPath  = Join-Path $Root 'over1h-alerted.txt'

# パネルの赤い行（state.json の warn）に出す一行。無ければ ''。
#   ①雲待ちが ready のまま起こせない（wake-warn.txt）／③作業中が終了予定を1時間過ぎても変わらない（一度だけ鳴らす）
# 2026-11-20 本人の枠：止まっとるかもは「始まりから、同じ種類の前5回の中央値の2倍」を過ぎた時だけ鳴らす（前が5回未満なら鳴らさない）。
#   ＊窓の仕事の履歴は work-history.tsv（始まり・終わり・種類・題）。Record-WorkTick が窓の見張りの巡回ごとに「いまの仕事」(work-cur.txt) を見て、始まりが替わるか作業中でなくなったら一行足す。
#   ＊種類は、その仕事の間に変えたファイルで決める（本体＝koushu-handan.html など／パネル＝panel.html など／それ以外＝報告）。仕事の途中は、ここまでの commit と未 commit の変更で見る。
$WorkHistPath = Join-Path $Root 'work-history.tsv'; $WorkCurPath = Join-Path $Root 'work-cur.txt'
function Get-GitNames([string]$argLine, [int]$ms) {   # git の出す名の一覧を上限つきで取る。切れたら自分が立てた git だけを落として空を返す（錠は取らせない）
  $p = $null
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'git.exe'; $psi.Arguments = $argLine; $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $psi.EnvironmentVariables['GIT_OPTIONAL_LOCKS'] = '0'
    $p = [System.Diagnostics.Process]::Start($psi)
    $o = $p.StandardOutput.ReadToEndAsync(); [void]$p.StandardError.ReadToEndAsync()
    if (-not $p.WaitForExit($ms)) { try { $p.Kill() } catch { }; Kumo-Log ('仕事の種類を見る git を ' + [int]($ms / 1000) + '秒で切った'); return @() }
    if (-not $o.Wait(2000)) { return @() }
    return @($o.Result -split "`r?`n" | Where-Object { $_ })
  } catch { return @() }
}
# 枠 918（2026-12-19）：走りが落ちた／成功したを ochita.js に控える。パネルの異変と様子の「③ 落ちた走り」が同じ控えを読む（前は手元の検査が落ちても、どちらにも出なかった）
function Note-Ochita($kw, [bool]$good, [string]$why) {
  try {
    $wf = [string]$kw['workflow']; if ($wf -like 'clock:*') { return }
    $k = $wf; $rn = [string]$kw['runid']
    if ($wf -like 'local:*') { $k = 'local'; $rn = 'local:' + ([System.IO.Path]::GetFileNameWithoutExtension($wf.Substring(6)) -replace '^local-done-', '') } elseif (-not $k) { $k = 'job.yml' }
    if ($good) { & node (Join-Path $Root 'ochita.js') 'ok' $k 2>$null | Out-Null }
    else { & node (Join-Path $Root 'ochita.js') 'add' $k $rn (([string]$kw['subj']) -replace '"', '') $why 2>$null | Out-Null }
  } catch { }
}
# 枠 972 の 2（2026-12-22・棚 102）：番号が拾えない赤（ochita.json の bango）を、見張りの巡回ごとに引き直す。
#   元：kumo-set.ps1 は番号を約60秒引いても拾えないと bango を書き、台帳を書かずに終わる。台帳の無い印は見張りが見ないので、走りが後で始まって終わっても赤が24時間残った。
#   直し：bango の行の workflow・sha・置き場・登録の刻で、登録の前後に始まった走りの一覧を引き（Get-BangoRuns）、その印の走りを決めて、済んで成功なら外す・済んで落ちていれば「落ちた走り」に替える・見つからない／走り中なら残す。
#   同じ行は $KUMO_EVERY（3分）より短く引かない。一巡で引くのは4行まで。token が取れない・例外の時は何もしない。
$script:BangoLastAt = @{}
$script:BangoSaid = @{}   # 印ごとに、残した訳を最後に記録へ書いた字（同じ訳を3分おきに書き重ねない）
# 枠 972 の 2（裏取り 3 回目）：bango の印の走りを探すための一覧。始まりが［$lo, $hi］（epoch 秒）の走りを、Get-KumoRun と同じ API で引く（job.yml・check.yml は head_sha でも絞る）。
#   返すのは @{ RunId; Status; Conclusion; CreatedAt; HeadSha } の並び。token が取れない時は throw（呼ぶ側は何もしない）
function Get-BangoRuns($kw, [int64]$lo, [int64]$hi, [bool]$anySha = $false) {   # 裏取り 8 回目：$anySha＝head_sha で絞らない（題の印で探す時。手で起こした走りの head_sha は登録の sha と違う事がある）
  $rp = [string]$kw['repo']; if ($rp -notmatch '^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$') { $rp = 'kfsr148-art/koushu-handan' }
  $wf = [string]$kw['workflow']; if (-not $wf) { $wf = 'job.yml' }
  $tok = Get-MailToken; if (-not $tok) { throw 'token が取れない' }
  $sha = [string]$kw['sha']
  if ($sha -and $sha.Length -lt 40) { try { $full = (& git -C 'C:/Users/kokoa/Desktop/mahjong/koushu-handan' rev-parse $sha 2>$null | Out-String).Trim(); if ($full -match '^[0-9a-f]{40}$') { $sha = $full } } catch { } }
  $e0 = [datetime]'1970-01-01'
  $uri = 'https://api.github.com/repos/' + $rp + '/actions/workflows/' + $wf + '/runs?per_page=100&created=' + $e0.AddSeconds($lo).ToString('yyyy-MM-ddTHH:mm:ssZ') + '..' + $e0.AddSeconds($hi).ToString('yyyy-MM-ddTHH:mm:ssZ')
  if (-not $anySha -and $sha.Length -eq 40 -and ($wf -eq 'job.yml' -or $wf -eq 'check.yml')) { $uri += '&head_sha=' + $sha }
  $r = Invoke-RestMethod -Uri $uri -Headers @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' } -TimeoutSec 20
  $o = @()
  foreach ($x in @($r.workflow_runs)) {
    $cAt = 0; try { $cAt = [int64](([datetimeoffset]::Parse([string]$x.created_at)).UtcDateTime - $e0).TotalSeconds } catch { continue }
    $o += @{ RunId = [string]$x.id; Status = [string]$x.status; Conclusion = [string]$x.conclusion; CreatedAt = $cAt; HeadSha = [string]$x.head_sha; Event = [string]$x.event; Title = [string]$x.display_title }
  }
  return $o
}
function Check-OchitaBango() {
  $rows = @()
  try { $j = (& node (Join-Path $Root 'ochita.js') 'list' '--json' 'bango' 2>$null | Out-String).Trim(); if ($j) { $p = ($j | ConvertFrom-Json); $rows = @($p | ForEach-Object { $_ }) } } catch { return }   # 5.1 の ConvertFrom-Json は配列を一つの物で返すので、流してほどく
  $now = Kumo-Now; $n = 0; $repo0 = $script:KumoRepo
  try {
    foreach ($x in $rows) {
      $mk = [string]$x.run; if (-not $mk) { continue }
      $wf = [string]$x.wf; if (-not $wf) { $wf = ([string]$x.why -split '・')[0] }   # 枠 992：訳に「・元：…」が付くので頭だけ
      if (-not $wf -or $wf -like 'clock:*' -or $wf -like 'local:*') { continue }
      $sha = [string]$x.sha
      $noSha = ($sha.Length -lt 7)   # 裏取り 5 回目：sha の無い行は sha の道では一意に決められない（裏取り 8 回目：題に印の入った走りがあれば、そちらで決める）
      $sn = [string]$x.since; if (-not $sn) { $sn = [string]([int64]$x.at - 180) }
      if ($now -le ([int64]$sn + 1800)) { continue }   # 裏取り 6・7 回目：窓［since−120, since+900］が閉じてから、さらに15分（同じ sha の遅れた走りが出ないかを見る間）たつまでは何もしない。訳：見回りの刻（3分おきの位相）で答えが替わらないよう、決めるのを since+1800 より後に揃えた（w941-retry14 の走りは登録の14〜22分後）
      if ($script:BangoLastAt.ContainsKey($mk) -and ($now - [int64]$script:BangoLastAt[$mk]) -lt $KUMO_EVERY) { continue }
      if ($n -ge 4) { break }
      $n++; $script:BangoLastAt[$mk] = $now
      # 枠 972 の 2（裏取り 5 回目・窓の決め）：推しで外さない。一意に決まる時だけ外す・替える。
      #   その印の走りと見るのは、控えの sha と head_sha が合う走りが、窓［since−120, since+900］の中にちょうど一本だけあり、
      #   かつ同じ sha の走りが窓の外（登録の24時間前から今まで）に一本も無い時だけ。sha の合わない走りは候補にしない。
      #   訳：本物の走りと別の回を見分ける手がかりは sha しか無い。本数と始まりの刻で推すと、同じ sha の別の回（yt-yoyaku の予定表の回）や、
      #   本物が遅れて始まる時（w941-retry14 は約14分後）に先に済んだ別の一本で外れ、本物が後で落ちても赤が出なかった。
      #   同じ sha で何本も走る workflow（手で起こす yt-yoyaku など）は自動では外れず、窓が数字の番号で登録し直した時（kumo-set.ps1:134）か24時間で外れる。
      #   push で走る job.yml・check.yml は、その sha の走りが一本なら自動で外れる（job.yml は workflow_dispatch もあるので、手で同じ sha を二度起こすと二本になり、その時は残る）。Get-KumoRun は台帳の待ちの道が使うので変えない
      #   決めるのは窓が閉じた後（now > since+900）だけ。取りこぼし（一枚目が100本で埋まる）がある時も決めない
      $lo = [int64]$sn - 120; $hi = [int64]$sn + 900
      $kw = @{ mark = $mk; workflow = $wf; sha = $sha; repo = [string]$x.repo }
      $shaOf = { param($r) ([string]$r.HeadSha).ToLower().StartsWith($sha.ToLower()) }
      # 枠 972 の 2（裏取り 8 回目・案A）：手で起こした走りは、題（display_title）に「（印 <印>）」が入っていれば、それを印の走りと見る（印は起こす側が -f mark=<印> で渡す。yt-yoyaku・voice-m4a・job.yml の run-name）。
      #   登録の 15 分前（kumo-set の猶予）から今までに workflow_dispatch で始まった走りのうち、題に印が入った物を全部見る（一本以上・一つの待ちで何本も起こす時は全部）。全部済むまで待ち、全部で決める（一本でも落ちれば落ちた走りの赤、cancelled などがあれば残す、全部成功なら外す）。一枚目が 100 本で埋まる時は決めない。
      #   印の入った走りが無い時は、下の sha の道（push の一本だけ）へ進む。予定表など印を渡さない起こし方の走りは、題に印が入らないので印の走りにならない
      $run = $null; $why0 = ''
      $mt = '（印 ' + $mk + '）'
      $all = @()
      try { $all = @(Get-BangoRuns $kw ([int64]$sn - 1020) $now $true) } catch { continue }
      $mm = @($all | Where-Object { $_ -and [string]$_.Event -eq 'workflow_dispatch' -and ([string]$_.Title).Contains($mt) -and [int64]$_.CreatedAt -ge ([int64]$sn - 1020) })   # 裏取り 9 回目：push の走りの題（commit の文）は見ない。commit の題に「（印 X）」があっても印の走りにしない
      if ($all.Count -ge 100) { $why0 = '登録の15分前から今までの走りが一枚目（100 本）で埋まり、印の入った走りを取りこぼし得るので決められない' }
      elseif ($mm.Count -ge 1) {
        # 題に印の入った走りは、その待ちの走り（一つの待ちで何本も起こす時は全部・w941-retry14 は 14 本）。全部が済むまで待ち、一本でも落ちていれば落ちた走りに替え、全部成功なら外す
        if (@($mm | Where-Object { [string]$_.Status -ne 'completed' }).Count -gt 0) { continue }
        $bad = @($mm | Where-Object { [string]$_.Conclusion -eq 'failure' }); $oth = @($mm | Where-Object { [string]$_.Conclusion -ne 'failure' -and [string]$_.Conclusion -ne 'success' })
        if ($bad.Count -gt 0) { $run = $bad[0] } elseif ($oth.Count -gt 0) { $run = $oth[0] } else { $run = $mm[0] }
        if ($mm.Count -ge 2) { Kumo-Log ('題に印の入った走りが ' + $mm.Count + ' 本（落ち ' + $bad.Count + '・成功でも落ちでもない ' + $oth.Count + '）：' + $mk) }
      }
      elseif ($noSha) { $why0 = 'sha の控えが無く、題に印の入った走りも無いので決められない' }
      else {
        $runs = @()
        try { $runs = @(Get-BangoRuns $kw $lo $hi) } catch { continue }
        $sm = @($runs | Where-Object { $_ -and [int64]$_.CreatedAt -ge $lo -and [int64]$_.CreatedAt -le $hi -and (& $shaOf $_) })
        $why0 = ''
        if ($runs.Count -ge 100) { $why0 = '窓の中の走りが一枚目（100 本）で埋まり、取りこぼしがあり得るので決められない' }   # 裏取り 6 回目：per_page=100 で取りこぼす時は決めない
        elseif ($sm.Count -eq 0) { $why0 = 'sha の合う走りが窓の中に無い' }
        elseif ($sm.Count -ge 2) { $why0 = 'sha の合う走りが窓の中に ' + $sm.Count + ' 本あって決められない' }
        # 裏取り 7 回目：push で起きた走りだけを印の走りと見る。workflow_dispatch などは、窓・下請け・予定表のどれが起こしても同じ人の名で同じ sha になり、
        #   本物と別の回を見分けられない（M2：手で起こす yt-yoyaku の予定表の一回・job.yml が paths で走らず下請けが同じ sha で dispatch した一本）。その形は外さない側に倒す
        elseif ([string]$sm[0].Event -ne 'push') { $why0 = '走り ' + [string]$sm[0].RunId + ' は push でなく ' + $(if ([string]$sm[0].Event) { [string]$sm[0].Event } else { '起こし方の分からない形' }) + ' で起きたので、本物と見分けられない' }
        else {
          $out = @()
          try { $out = @(Get-BangoRuns $kw ($lo - 86400) $now) } catch { continue }
          $so = @($out | Where-Object { $_ -and ([int64]$_.CreatedAt -lt $lo -or [int64]$_.CreatedAt -gt $hi) -and (& $shaOf $_) })
          if ($out.Count -ge 100) { $why0 = '登録の24時間前から今までの走りが一枚目（100 本）で埋まり、取りこぼしがあり得るので決められない' }
          elseif ($so.Count -gt 0) { $why0 ='同じ sha の走りが窓の外にも ' + $so.Count + ' 本あり、同じ sha で何本も走る workflow と見た' }
        }
      }
      if ($why0) { if ([string]$script:BangoSaid[$mk] -ne $why0) { $script:BangoSaid[$mk] = $why0; Kumo-Log ('番号の拾えない赤を残す：' + $mk + '（' + $why0 + '・workflow=' + $wf + '）') }; continue }
      if (-not $run) { $run = $sm[0] }
      if ([string]$run.Status -ne 'completed') { continue }
      if ([string]$run.Conclusion -ne 'success' -and [string]$run.Conclusion -ne 'failure') {
        # 裏取り 4 回目：cancelled などは落ちた走りの赤に替えない。ochita.js の rows は ura-cloud.json（新しい10本）に載る走りの行を飛ばし、cancelled を数えないので、替えると赤が表から消えた
        $why1 = '走り ' + [string]$run.RunId + ' が ' + [string]$run.Conclusion + ' で済んだ'
        if ([string]$script:BangoSaid[$mk] -ne $why1) { $script:BangoSaid[$mk] = $why1; Kumo-Log ('番号の拾えない赤を残す：' + $mk + '（' + $why1 + '・workflow=' + $wf + '）') }
        continue
      }
      if ([string]$run.Conclusion -eq 'success') {
        & node (Join-Path $Root 'ochita.js') 'ok' 'bango' $mk 2>$null | Out-Null
        Kumo-Log ('番号の拾えない赤を外した：' + $mk + '（走り ' + [string]$run.RunId + ' が成功で済んでいた・workflow=' + $wf + '）')
      } else {
        $why = '落ちた'
        & node (Join-Path $Root 'ochita.js') 'add' $wf ([string]$run.RunId) (([string]$x.subj) -replace '"', '') $why 2>$null | Out-Null
        # add（落ちた走りの赤）が書けたのを確かめてから bango を外す。書けなかった時は bango を残す（赤を消さない）
        $addOk = ($LASTEXITCODE -eq 0)
        if ($addOk) { $addOk = $false; try { $j2 = (& node (Join-Path $Root 'ochita.js') 'list' '--json' $wf 2>$null | Out-String).Trim(); if ($j2) { $p2 = ($j2 | ConvertFrom-Json); foreach ($y in @($p2 | ForEach-Object { $_ })) { if ([string]$y.run -eq [string]$run.RunId) { $addOk = $true } } } } catch { } }
        if (-not $addOk) { Kumo-Log ('番号の拾えない赤を「落ちた走り」に替えられなかった（落ちた走りの赤が書けない）ので残す：' + $mk + '（走り ' + [string]$run.RunId + '）'); continue }
        & node (Join-Path $Root 'ochita.js') 'ok' 'bango' $mk 2>$null | Out-Null
        Kumo-Log ('番号の拾えない赤を「落ちた走り」に替えた：' + $mk + '（走り ' + [string]$run.RunId + '・' + [string]$run.Conclusion + '・workflow=' + $wf + '）')
      }
    }
  } catch { } finally { $script:KumoRepo = $repo0 }
}
function Get-WorkKind([int64]$st, [int64]$en) {
  $kind = 'report'
  try {
    $a = ([datetime]'1970-01-01').AddSeconds($st).ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss'); $b = ([datetime]'1970-01-01').AddSeconds($en).ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss')
    $repo = 'C:/Users/kokoa/Desktop/mahjong/koushu-handan'
    # 2026-12-19（詰まり番・枠 891 の知らせ）：前は作業場の全部を git diff HEAD で見ていて、古い声 35,662本の分で平時でも 15秒、重い時は常駐の Publish-Status ごと止まった（06:14〜06:24 の 633秒と見る）。
    #   種類を決めるのは下の名のファイルだけなので、git にもその名だけを見させ、10秒で切る（切れたら 'report'）。
    $names = ' -- koushu-handan.html check.js adv-check.js check-all.js ver.txt panel.html panel-check.js panel-ver.txt'
    $fn = @(Get-GitNames ('-C "' + $repo + '" log "--since=' + $a + '" "--until=' + $b + '" --name-only --pretty=format:' + $names) 10000) + @(Get-GitNames ('-C "' + $repo + '" diff HEAD --name-only' + $names) 10000)
    $fn = @($fn | ForEach-Object { ([string]$_).Trim() } | Where-Object { $_ })
    if (@($fn | Where-Object { @('koushu-handan.html', 'check.js', 'adv-check.js', 'check-all.js', 'ver.txt') -contains $_ }).Count -gt 0) { $kind = 'honta' }
    elseif (@($fn | Where-Object { @('panel.html', 'panel-check.js', 'panel-ver.txt') -contains $_ }).Count -gt 0) { $kind = 'panel' }
  } catch { }
  return $kind
}
function Get-WorkLimit([int64]$st, [int64]$nowS) {   # 戻り＝@(鳴らす刻, 中央値の分, 種類)。前が5回未満なら刻は 0（鳴らさない）
  $kind = Get-WorkKind $st $nowS; $d = @()
  try { if (Test-Path -LiteralPath $WorkHistPath) { foreach ($l in @(Get-Content -LiteralPath $WorkHistPath -Encoding UTF8)) { $p = ($l -replace [string][char]0xFEFF, '').Split([char]9); if ($p.Count -ge 3 -and $p[2] -eq $kind -and $p[0] -match '^[0-9]+$' -and $p[1] -match '^[0-9]+$' -and [int64]$p[0] -ne $st) { $d += ([int64]$p[1] - [int64]$p[0]) } } } } catch { }
  $d = @($d | Select-Object -Last 5)
  if ($d.Count -lt 5) { return @(($st + 3600), 0, $kind) }   # 前5回に満たない間は、前の決め（始まりから60分）で鳴らす（2026-11-20）
  $med = Get-Median ([int64[]]$d)
  return @(($st + 2 * $med), [int][math]::Max(1, [math]::Floor($med / 60)), $kind)
}
function Record-WorkTick([string]$stat, [string]$startedAt, [int64]$nowS) {
  $cs = 0; $ce = 0
  if (Test-Path -LiteralPath $WorkCurPath) { try { $z = (Get-Content -LiteralPath $WorkCurPath -Raw -Encoding UTF8).Trim().Split([char]9); $cs = [int64]$z[0]; $ce = [int64]$z[1] } catch { } }
  $nowSt = 0; if ($stat -eq '作業中' -and $startedAt -match '^[0-9]+$') { $nowSt = [int64]$startedAt }
  if ($cs -gt 0 -and $cs -ne $nowSt) {   # 前の仕事が終わった（始まりが替わった・作業中でなくなった）
    if ($ce - $cs -ge 60) { try { Add-Content -LiteralPath $WorkHistPath -Value ([string]$cs + [char]9 + [string]$ce + [char]9 + (Get-WorkKind $cs ($ce + 300))) -Encoding UTF8 } catch { } }
    try { Remove-Item -LiteralPath $WorkCurPath -Force -ErrorAction SilentlyContinue } catch { }
    $cs = 0
  }
  if ($nowSt -gt 0) { try { [System.IO.File]::WriteAllText($WorkCurPath, ([string]$nowSt + [char]9 + [string]$nowS), (New-Object System.Text.UTF8Encoding($false))) } catch { } }
}
function Get-WarnLine([string]$stat, [string]$startedAt, [string]$mikomi, [string]$mikomiAt = '') {
  $w = ''
  try {
    if ((Test-Path -LiteralPath $WakeWarnPath) -and (Test-Path -LiteralPath $KumoPath)) { $w = (Get-Content -LiteralPath $WakeWarnPath -Raw -Encoding UTF8).Trim() }
    elseif (Test-Path -LiteralPath $WakeWarnPath) { Remove-Item -LiteralPath $WakeWarnPath -Force -ErrorAction SilentlyContinue }
  } catch { }
  # 止まっとるかも（2026-11-18・見張りの仕組み）：5分おきに作業中を見て、見込みを過ぎたら ntfy とパネルへ。
  #   見込み不明のまま60分過ぎた時も同じ。札の無いまま裏で動く仕事（claude -p）も同じ知らせ。
  #   出した知らせは stuck-alert.txt に残す。2026-11-19 14:05 本人の枠：「新しい指示まで消さない」（作法39③）はやめ、
  #   窓が作業中でなくなったら（その仕事の段が全部済み・手待ち・雲待ちなど）自分で消す。見込みを過ぎても窓が動いている間だけ出す。
  try {
    $SA = Join-Path $Root 'stuck-alert.txt'
    if (-not $script:StuckLast) { $script:StuckLast = 0 }
    $nowS = Kumo-Now
    # 2026-11-20 枠P：最後の合図が道具か指示の合図（UserPromptSubmit・PreToolUse・PostToolUse）で3分以内なら、窓は動いている＝止まっとるかもは鳴らさず、赤い行も出さない（16:38 の空鳴りは、最後の合図が 16:37:54 で動いていた）。
    $busyFresh = $false; try { $bzF = (Get-Content -LiteralPath (Join-Path $Root 'busy.txt') -Raw -Encoding UTF8) | ConvertFrom-Json; if (@('UserPromptSubmit', 'PreToolUse', 'PostToolUse') -contains [string]$bzF.ev -and ($nowS - [int64]$bzF.evAt) -le 180) { $busyFresh = $true } } catch { }
    $lo = 0; try { $lo = [int64]((Get-Item -LiteralPath (Join-Path $Root 'last-order.txt') -ErrorAction Stop).LastWriteTimeUtc - [datetime]'1970-01-01').TotalSeconds } catch { }
    if (Test-Path -LiteralPath $SA) {
      $sa0 = (Get-Content -LiteralPath $SA -Encoding UTF8 -TotalCount 3)
      $saAt = 0; try { $saAt = [int64]$sa0[1] } catch { }
      $sdSt = ''; try { $sdO = (& node 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/state-decide.js' '--alive' '1' 2>$null | Out-String).Trim(); if ($sdO) { $sdSt = [string](($sdO | ConvertFrom-Json).stat) } } catch { }
      if ($lo -gt $saAt) { Remove-Item -LiteralPath $SA -Force -ErrorAction SilentlyContinue; Kumo-Log '止まっとるかもの知らせを畳んだ（本人の新しい指示が来た）' }
      elseif ($sdSt -and $sdSt -ne '作業中') { Remove-Item -LiteralPath $SA -Force -ErrorAction SilentlyContinue; Kumo-Log ('止まっとるかもの知らせを畳んだ（窓が作業中でなくなった：' + $sdSt + '）') }
      elseif ($busyFresh) { Remove-Item -LiteralPath $SA -Force -ErrorAction SilentlyContinue; Kumo-Log '止まっとるかもの知らせを畳んだ（最後の合図が3分以内＝窓は動いている）' }
    }
    try { Record-WorkTick ([string]$stat) ([string]$startedAt) ([int64]$nowS) } catch { }
    if (($nowS - $script:StuckLast) -ge 300) {
      $script:StuckLast = $nowS
      $stx = ''; $skey = ''
      # 仕事の名前は、始まり（startedAt）と同じ仕事から取る（2026-11-18）。
      #   ＊work-started.txt の題は「いちばん新しい枠」の物。その at が startedAt と同じ時だけ使う。
      #   ＊雲待ちの上書き中は startedAt が台帳の since なので、台帳の印と題を名前にする。どちらでも合わなければ名前は出さない。
      $subjS = ''; $wsSubj = ''; $wsAt = 0
      try { foreach ($l in (Get-Content -LiteralPath (Join-Path $Root 'work-started.txt') -Encoding UTF8 -ErrorAction Stop)) { $z = ($l -replace [string][char]0xFEFF, ''); if ($z -match '^subj=(.*)$') { $wsSubj = $matches[1].Trim() }; if ($z -match '^at=([0-9]+)$') { $wsAt = [int64]$matches[1] } } } catch { }
      try {
        $kwN = Read-KumoWait
        if ($kwN -and ([string]$kwN['state'] -eq 'waiting' -or [string]$kwN['state'] -eq 'ready') -and $startedAt -match '^[0-9]+$' -and [int64]$kwN['since'] -eq [int64]$startedAt) { $subjS = '雲の走り待ち ' + [string]$kwN['mark'] + '：' + [string]$kwN['subj'] }
        elseif ($kwN -and [string]$kwN['state'] -eq 'resumed' -and $startedAt -match '^[0-9]+$' -and [int64]$kwN['at'] -eq [int64]$startedAt) { $subjS = '雲が終わって続き ' + [string]$kwN['mark'] + '：' + [string]$kwN['subj'] }   # 続き（resumed）の始まりは台帳の at（2026-11-18）
        elseif ($startedAt -match '^[0-9]+$' -and $wsAt -eq [int64]$startedAt) { $subjS = $wsSubj }
      } catch { }
      if (-not $subjS) { $subjS = '（作業名不明）' }
      $sdNow = ''; try { $sdO2 = (& node 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/state-decide.js' '--alive' '1' 2>$null | Out-String).Trim(); if ($sdO2) { $sdNow = [string](($sdO2 | ConvertFrom-Json).stat) } } catch { }
      if ($stat -eq '作業中' -and ($sdNow -eq '' -or $sdNow -eq '作業中') -and $startedAt -match '^[0-9]+$' -and [int64]$startedAt -gt 0) {   # 窓が動いている間だけ（状態の決め所が作業中の時だけ）出す
        $st0 = [int64]$startedAt; $mi = -1
        if ($mikomi -match '^([0-9]+)分') { $mi = [int]$matches[1] }
        $wl = Get-WorkLimit $st0 $nowS; $medM = [int]$wl[1]; $kindW = [string]$wl[2]
        $limS = [int64]$wl[0]   # 前5回があれば2倍・無ければ始まりから60分
        # 2026-11-20 枠P：窓が自分で見込み（N分）を出している仕事は、始まり＋見込みの刻を過ぎるまで鳴らさない。前5回の中央値の2倍（無ければ60分）は、見込みが無い時だけ使う。
        # 2026-11-22 本人の枠 八十三（作法25 の裁定）：窓の見込みは「見込みを書いた刻」（state.json の mikomiAt・inbox-watch.ps1 が渡す）から数える。無い時（古い呼び）だけ始まりから。
        #   始まり（$st0）は「前5回の中央値の2倍」の元として残す（見込みの数えには使わない）。
        $mkA0 = 0; if ($mikomiAt -match '^[0-9]+$') { $mkA0 = [int64]$mikomiAt }
        $miSet = $false; if ($mi -ge 0) { $limS = $(if ($mkA0 -gt 0) { $mkA0 } else { $st0 }) + $mi * 60; $miSet = $true }
        # 2026-11-19 13:45 本人の枠：雲の走りを待っている間（kumo-wait.txt が waiting／ack）は鳴らさない。見込みに雲の終了予定（eta）＋5分を足す
        try { $kwS = Read-KumoWait; if ($kwS -and ([string]$kwS['state'] -eq 'waiting' -or [string]$kwS['state'] -eq 'ack')) { $kEtaS = 0; try { $kEtaS = [int64]$kwS['eta'] } catch { }; if ($kEtaS -gt 0) { if ($kEtaS + 300 -gt $limS) { $limS = $kEtaS + 300 } } else { $limS = $nowS + 1 } } } catch { }
        if ($nowS -gt $limS -and -not $busyFresh) {
          $overM = [int](($nowS - $limS) / 60)
          $stH = ([datetime]'1970-01-01').AddSeconds($st0).ToLocalTime().ToString('HH:mm')
          $miT = if ($mi -ge 0) { ([datetime]'1970-01-01').AddSeconds($limS).ToLocalTime().ToString('HH:mm') } else { '見込み不明（60分で判定）' }
          $stx = '止まっとるかも：' + $subjS + '・始まり ' + $stH + $(if ($miSet) { '・窓が出した見込み ' + $miT + ' を ' + $overM + '分過ぎた' } elseif ($medM -gt 0) { '・前5回の中央値 ' + $medM + '分（' + $kindW + '）の2倍を ' + $overM + '分過ぎた' } else { '・始まりから60分を ' + $overM + '分過ぎた（同じ種類（' + $kindW + '）の前5回に満たない間の決め）' })
          $skey = 'over|' + $st0
        }
      }
      elseif ($stat -ne '作業中') {
        $bg = @(Get-CimInstance Win32_Process -Filter "Name='claude.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match '[ ]-p[ ]' -and $_.CreationDate -and (((Get-Date) - $_.CreationDate).TotalMinutes -ge 3) })   # 2026-11-19 21:00：起きて3分未満の claude -p（使用限度の書き手 shiyou-docs は上限120秒）は数えない。17:49 の赤い行は10秒の書き手を拾った誤報
        $kwOn = Test-Path -LiteralPath $KumoPath
        if ($bg.Count -gt 0 -and -not $kwOn) {
          $stx = '止まっとるかも：札が立たないまま裏で動いている仕事があります（claude -p が ' + $bg.Count + ' 本・状態は ' + $stat + '）'
          $skey = 'bg|' + $bg[0].ProcessId
        }
      }
      # 公開が止まっていないか（接続不良の元・2026-11-18）：rebase の取り残し、または origin/main の最新が20分以上前（状態の写しは数分おきに押される）
      if (-not $stx) {
        try {
          $gd = 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/.git'
          $rb = (Test-Path -LiteralPath ($gd + '/rebase-merge')) -or (Test-Path -LiteralPath ($gd + '/rebase-apply'))
          $oct = 0; $og = 'C:/Users/kokoa/Desktop/mahjong/koushu-state/.git/refs/remotes/origin/main'   # 2026-11-19：状態と札は koushu-state へ押すので、そちらの押しの刻を見る
          if (Test-Path -LiteralPath $og) { $oct = [int64]((Get-Item -LiteralPath $og).LastWriteTimeUtc - [datetime]'1970-01-01').TotalSeconds }
          $ssAge = 0; try { $ssAge = $nowS - [int64]((Get-Item -LiteralPath 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/state.json').LastWriteTimeUtc - [datetime]'1970-01-01').TotalSeconds } catch { }
          if ($rb) { $stx = '止まっとるかも：公開が止まっています（git の rebase が途中のまま。パネルは接続不良になります）'; $skey = 'rebase' }
          elseif ($oct -gt 0 -and ($nowS - $oct) -ge 1200 -and $ssAge -lt 600) { $stx = '止まっとるかも：公開が ' + [int](($nowS - $oct) / 60) + ' 分押せていません（パネルは接続不良・連絡なしになります）'; $skey = 'pubstall' }
        } catch { }
      }
      if ($stx) {
        $prevKey = ''; $prevAt = 0
        if (Test-Path -LiteralPath $SA) { $p0 = (Get-Content -LiteralPath $SA -Encoding UTF8 -TotalCount 4); try { $prevKey = [string]$p0[2]; $prevAt = [int64]$p0[3] } catch { } }
        $firstAt = $nowS; if ($prevKey -eq $skey -and (Test-Path -LiteralPath $SA)) { try { $firstAt = [int64]((Get-Content -LiteralPath $SA -Encoding UTF8 -TotalCount 2)[1]) } catch { } }
        if ($prevKey -ne $skey -or ($nowS - $prevAt) -ge 1800) {
          Send-KumoNotice ('🪟 ' + $stx) ($stx + "`n窓が動き止めば自分で消えます（それまでパネルの赤い行に残ります）。")
          $prevAt = $nowS
          Kumo-Log ('止まっとるかもを鳴らした：' + $stx)
        }
        try { [System.IO.File]::WriteAllText($SA, ($stx + "`n" + $firstAt + "`n" + $skey + "`n" + $prevAt), (New-Object System.Text.UTF8Encoding($false))) } catch { }
      }
    }
    if (Test-Path -LiteralPath $SA) {
      $sw = ((Get-Content -LiteralPath $SA -Encoding UTF8 -TotalCount 1) -replace '^﻿', '').Trim()
      if ($sw) { if ($w) { $w = $w + '／' + $sw } else { $w = $sw } }
    }
  } catch { Kumo-Log ('止まっとるかもの見張りで例外：' + $_.Exception.Message) }
  return $w
}

function Kumo-Now() { return [int]((Get-Date).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds }
function Kumo-Log([string]$m) {
  try { Add-Content -LiteralPath $KumoLog -Value ((Get-Date -Format 'MM-dd HH:mm:ss') + ' ' + $m) -Encoding UTF8 } catch { }
}

# 台帳を読む。無い・消えた状態なら $null。
function Read-KumoWait() {
  if (-not (Test-Path -LiteralPath $KumoPath)) { return $null }
  $o = @{}
  try {
    foreach ($l in (Get-Content -LiteralPath $KumoPath -Encoding UTF8)) {
      $z = ($l -replace '^\uFEFF', '').Trim()
      $i = $z.IndexOf('=')
      if ($i -gt 0) { $o[$z.Substring(0, $i)] = $z.Substring($i + 1) }
    }
  } catch { return $null }
  if (-not $o.ContainsKey('state') -or -not $o['state']) { return $null }
  $at = 0; try { $at = [int]$o['at'] } catch { }
  $o['age'] = (Kumo-Now) - $at
  if ($o['state'] -eq 'ack' -and $o['age'] -gt 900) { return $null }
  if ($o['state'] -eq 'resumed' -and $o['age'] -gt 5400) { return $null }
  return $o
}

function Write-KumoWait($o) {
  $lines = @()
  foreach ($k in @('state', 'mark', 'subj', 'sha', 'workflow', 'since', 'at', 'eta', 'etasrc', 'runid', 'runat', 'repo', 'etaall', 'vprog')) {   # 枠 495：etaall（声づくりが何回の走りに分かれる時の、全部が終わる刻）・vprog（声の作った本数/残り本数の始めの数）
    $v = ''; if ($o.ContainsKey($k)) { $v = [string]$o[$k] }
    $v = ($v -replace "[\r\n]+", ' ')
    $lines += ($k + '=' + $v)
  }
  [System.IO.File]::WriteAllText($KumoPath, (($lines -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($true)))
}

# パネルへ出す現況の上書き。返すのは @{ Subj; StartedAt; ClearMikomi } か $null。
#   $key は watch-state.txt の一行目（run: / wait: / done: …）。
function Get-KumoOverlay($kw, [string]$key) {
  if (-not $kw) { return $null }
  $mk = [string]$kw['mark']; $sj = [string]$kw['subj']
  $st = [string]$kw['state']
  if ($st -eq 'ack') {
    # 窓が走っている間だけ出す（手待ちに戻ったのに「作業中」を出し続けないため）。
    if ($key -like 'run:*') { return @{ Subj = ($mk + '（ヨシを受けた・着手）'); StartedAt = 0; ClearMikomi = $false } }
    return $null
  }
  if ($st -eq 'waiting' -or $st -eq 'ready') {
    $since = 0; try { $since = [int]$kw['since'] } catch { }
    # 台帳に見込みの終わり（eta・epoch）があれば、見張りへ渡す（2026-11-18）。無ければ従来どおり空にする。
    $etaS = 0; try { $etaS = [int64]$kw['eta'] } catch { }
    # ready（走りは終わった・窓が続きを始めるのを待っている）は、まだ「待ち」と出さず別の字にする（2026-11-18）。
    $lbl = $(if ($st -eq 'ready') { '雲は終わった・続きを始める待ち ' } else { '雲の走り待ち ' })
    if (([string]$kw['workflow']) -like 'local:*') { $lbl = $(if ($st -eq 'ready') { '待ちが終わった・続きを始める ' } else { '待ち（手元） ' }) }   # 手元の待ち（時計・local-run）は「雲」と言わない（2026-11-18）
    if ($etaS -gt 0 -and $since -gt 0 -and $etaS -gt $since) { return @{ Subj = ($lbl + $mk + '：' + $sj); StartedAt = $since; ClearMikomi = $false; Mikomi = ([string][int](($etaS - $since) / 60) + '分') } }
    return @{ Subj = ($lbl + $mk + '：' + $sj); StartedAt = $since; ClearMikomi = $true }
  }
  if ($st -eq 'failed') {
    return @{ Subj = ('雲の走りが落ちた ' + $mk + '：' + $sj); StartedAt = 0; ClearMikomi = $true }
  }
  if ($st -eq 'resumed') {
    # 続きの見込みを消さない（2026-11-18）：札に見込みがあればそれ、無ければ 15分 を、続きを始めた時刻（at）から数える。
    $atR = 0; try { $atR = [int64]$kw['at'] } catch { }
    if ($key -like 'run:*') { return @{ Subj = ($mk + '（雲が終わって続き）' + $sj); StartedAt = 0; ClearMikomi = $false; MikomiDefault = '15分'; ResumeAt = $atR } }
    return $null
  }
  return $null
}

# ---- 雲の作業の札（2026-11-15・y1115-33）----
#   台帳（kumo-wait.txt）を立てずに、背後の見張りが雲の仕事を順に回している間（方言の声の雲づくりなど）も、パネルは「作業中」の猫を出す。
#   見張りが cloud-work.txt（subj／since／at／progress の4行）を書き、約1分ごとに at だけ打ち直す。15分打ち直しが無ければ無いものとして扱う。
#   台帳が立っている間は台帳が先（こちらは使わない）。progress（「2回目・1,000/4,069本」など）は state.json の cloud に載り、パネルが作業中の字の横へ添える。
$CloudWorkPath = Join-Path $Root 'cloud-work.txt'
function Read-CloudWork() {
  if (-not (Test-Path -LiteralPath $CloudWorkPath)) { return $null }
  $o = @{}
  try {
    foreach ($l in (Get-Content -LiteralPath $CloudWorkPath -Encoding UTF8)) {
      $z = ($l -replace '^\uFEFF', '').Trim()
      $i = $z.IndexOf('=')
      if ($i -gt 0) { $o[$z.Substring(0, $i)] = $z.Substring($i + 1) }
    }
  } catch { return $null }
  $at = 0; try { $at = [int]$o['at'] } catch { }
  if ($at -le 0 -or ((Kumo-Now) - $at) -gt 900) { return $null }
  return $o
}
function Get-CloudOverlay() {
  $c = Read-CloudWork
  if (-not $c) { return $null }
  $since = 0; try { $since = [int]$c['since'] } catch { }
  return @{ Subj = ('雲で作業中 ' + [string]$c['subj']); StartedAt = $since; ClearMikomi = $true; Cloud = [string]$c['progress'] }
}

# 枠 992（2026-12-23・裏取りの不合格 A）：待ちの走りを題の印で絞る。stall-heavy.js が main の先頭に job.yml を「雲で回す（印 stall-<only>）」で起こすので、
#   head_sha だけで絞って一番新しい一本を取ると、待ちと同じ sha の別の走りを取り違え、成功・失敗を間違えて決めた。
#   決め（案1）：題に「（印 X）」の入った走りは、印 X の待ちの物。待ちに印があり、題にその印の入った走りがあれば、それだけを見る。
#   それ以外は、題に「（印 …）」の入った走りを外す（別の待ちの物）。印を見るのは push でない走りだけ（push の題は commit の文なので印にしない・Check-OchitaBango と同じ）。
#   比べた案：案2＝始まりの刻（since−120 より後）だけで絞る → stall-heavy が登録の後に起こすと同じ窓に入り外せない。案3＝API で題を絞る → GitHub の一覧に題の絞りが無い。
function Select-KumoOwnRuns($runs, [string]$mk) {
  $runs = @($runs | Where-Object { $_ })
  $isMarked = { param($r) ([string]$r.event -ne 'push') -and ([string]$r.display_title -match '（印 [^）]+）') }
  if ($mk) {
    $mt = '（印 ' + $mk + '）'
    $own = @($runs | Where-Object { (& $isMarked $_) -and ([string]$_.display_title).Contains($mt) })
    if ($own.Count -gt 0) { return ,$own }
  }
  $rest = @($runs | Where-Object { -not (& $isMarked $_) })
  if ($rest.Count -lt $runs.Count) { $script:KumoRunWhy = '題に別の印の入った走り ' + ($runs.Count - $rest.Count) + ' 本は待ちの物でないので外した' }
  return ,$rest
}
# 枠 992（棚 102 の済みの条件・B）：走りが拾えない時の元を一言で残す（kumo-set.ps1 が番号の拾えない赤の訳に添える）。throw の道でも throw の前に書く
$script:KumoRunWhy = ''
# その台帳の走りを探す。返すのは @{ Found; Status; Conclusion }。
function Get-KumoRun($kw) {
  $script:KumoRunWhy = ''
  # 枠 三百五十一（2026-11-26）：台帳の repo（owner/name）の走りを見る。無ければ koushu-handan。koushu-state の走りを handan の番地で訊いて 404 を繰り返した（12:39〜13:02）。
  $kr0 = [string]$kw['repo']; if ($kr0 -match '^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$') { $script:KumoRepo = $kr0 } else { $script:KumoRepo = 'kfsr148-art/koushu-handan' }
  if ($env:KUMO_FAKE) {
    $f = [string]$env:KUMO_FAKE
    if ($f -eq 'none') { return @{ Found = $false; Status = ''; Conclusion = '' } }
    $p = $f.Split(':')
    return @{ Found = $true; Status = $p[0]; Conclusion = $(if ($p.Count -gt 1) { $p[1] } else { '' }) }
  }
  # 手元の長い仕事（2026-11-18）：workflow が local:<終わりの印のファイル> の時は、そのファイルが出来たら終わり。
  #   ＊run_in_background の完了の知らせが Windows で出ない不具合（anthropics/claude-code #21048・#91503）を避けるため、
  #     長い仕事は local-run.ps1 で切り離して走らせ、終わりの印のファイルをここで見て、受信箱へ一行入れて起こす。
  #   ＊印のファイルの一行目が FAIL で始まれば failure、そうでなければ success。ファイルが無い間は in_progress。
  $wf0 = [string]$kw['workflow']
  # 2026-11-20 枠 三：時計の待ち（workflow が clock:<起きる刻の epoch>）。起きる刻を過ぎたら終わり（success）＝ready にして窓を起こす。前はここが無く、GitHub の workflow 名として引いて 404 → 「走りを見るので例外」で毎回戻り、起きる刻 19:48 を過ぎても台帳が waiting のまま・窓は20:21 まで起きなかった。
  if ($wf0 -like 'clock:*') {
    $ce = 0; try { $ce = [int64]$wf0.Substring(6) } catch { }
    if ($ce -gt 0 -and (Kumo-Now) -ge $ce) { return @{ Found = $true; Status = 'completed'; Conclusion = 'success' } }
    return @{ Found = $true; Status = 'in_progress'; Conclusion = '' }
  }
  if ($wf0 -like 'local:*') {
    $df = $wf0.Substring(6)
    if (Test-Path -LiteralPath $df) {
      $l1 = ''; try { $l1 = [string](Get-Content -LiteralPath $df -Encoding UTF8 -TotalCount 1) } catch { }
      return @{ Found = $true; Status = 'completed'; Conclusion = $(if ($l1 -match '^FAIL') { 'failure' } else { 'success' }) }
    }
    return @{ Found = $true; Status = 'in_progress'; Conclusion = '' }
  }
  $tok = Get-MailToken
  if (-not $tok) { $script:KumoRunWhy = 'token が取れない'; throw 'token が取れない' }
  $wf = [string]$kw['workflow']; if (-not $wf) { $wf = 'job.yml' }
  $sha = [string]$kw['sha']; $mk0 = [string]$kw['mark']
  $uri = 'https://api.github.com/repos/' + $KumoRepo + '/actions/workflows/' + $wf + '/runs?per_page=10'
  # 短い sha（8桁など）は API の head_sha に当たらない（2026-11-19：y1118-2336 が走りを見つけられず failed になった）。40桁に開く
  if ($sha -and $sha.Length -lt 40) { try { $full = (& git -C 'C:/Users/kokoa/Desktop/mahjong/koushu-handan' rev-parse $sha 2>$null | Out-String).Trim(); if ($full -match '^[0-9a-f]{40}$') { $sha = $full } } catch { } }
  if ($sha -and ($wf -eq 'job.yml' -or $wf -eq 'check.yml')) { $uri += '&head_sha=' + $sha }   # 手で起こす voice-m4a.yml などは head_sha が台帳の物と合わない（2026-11-18）
  try { $r = Invoke-RestMethod -Uri $uri -Headers @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' } -TimeoutSec 20 } catch { $script:KumoRunWhy = '走りの一覧が読めない（' + $wf + '・' + $_.Exception.Message + '）'; throw }
  $runs = Select-KumoOwnRuns @($r.workflow_runs) $mk0
  if ($runs.Count -eq 0 -and -not $script:KumoRunWhy) { $script:KumoRunWhy = $(if ($sha -and ($wf -eq 'job.yml' -or $wf -eq 'check.yml')) { 'sha ' + $sha.Substring(0, [Math]::Min(8, $sha.Length)) + ' の当たる走りが無い' } else { $wf + ' の走りが一覧に無い' }) }
  # 2026-11-22 枠 五十九の四：sha で一本も当たらず、台帳を立てて3分たった時は、台帳を立てた後に始まった走りで引き直す。
  #   ＊窓が押す前（commit の前・rebase の前）の sha を渡すと、押した後の head_sha と合わず、15分「走りが見つからない」→ failed まで札が止まった（00:35 の y1122-0026・押した head は fc0850db）。
  if ($runs.Count -eq 0 -and $sha -and ($wf -eq 'job.yml' -or $wf -eq 'check.yml')) {
    $sn0 = 0; try { $sn0 = [int64]$kw['since'] } catch { }
    if ($sn0 -gt 0 -and ((Kumo-Now) - $sn0) -gt 180) {
      try { $r2 = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/actions/workflows/' + $wf + '/runs?per_page=10') -Headers @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' } -TimeoutSec 20 } catch { $script:KumoRunWhy = '走りの一覧が読めない（' + $wf + '・sha の当たらない時の引き直し・' + $_.Exception.Message + '）'; throw }
      $w1 = $script:KumoRunWhy
      $runs = Select-KumoOwnRuns @(@($r2.workflow_runs) | Where-Object { [int64](([datetime]$_.created_at).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds -ge ($sn0 - 120) }) $mk0   # 枠 992：引き直しも題の印で絞る
      if ($runs.Count -eq 0) { $script:KumoRunWhy = $w1 + '・登録の後に始まった走りも無い' + $(if ($script:KumoRunWhy -ne $w1) { '（' + $script:KumoRunWhy + '）' } else { '' }) }
      if ($runs.Count -gt 0 -and [string]$kw['runid'] -ne [string]$runs[0].id) { try { Kumo-Log ('sha ' + $sha.Substring(0, [Math]::Min(8, $sha.Length)) + ' の走りが無いので、台帳の後に始まった走り ' + [string]$runs[0].id + '（head ' + ([string]$runs[0].head_sha).Substring(0, 8) + '）で待つ') } catch { } }
    }
  }
  if ($wf -ne 'job.yml' -and $wf -ne 'check.yml') { $sn = 0; try { $sn = [int]$kw['since'] } catch { }; $runs = @($runs | Where-Object { [int64](([datetime]$_.created_at).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds -ge ($sn - 120) }) }   # 台帳を立てた後に始まった走りだけ（前の走りで ready にしない）
  if ($runs.Count -eq 0) {
    if ($wf -ne 'job.yml' -and $wf -ne 'check.yml' -and $script:KumoRunWhy -notlike '*登録の後*') { $script:KumoRunWhy = $wf + ' の走りが登録の後に始まっていない' + $(if ($script:KumoRunWhy -like '題に*') { '（' + $script:KumoRunWhy + '）' } else { '' }) }
    elseif ($sha -and $script:KumoRunWhy -notlike '*登録の後*') { $script:KumoRunWhy += '（登録から3分たつまで、登録の後に始まった走りでは引き直さない）' }
    return @{ Found = $false; Status = ''; Conclusion = '' }
  }
  # いちばん新しい走り。
  $run = $runs[0]
  $concl = [string]$run.conclusion
  # check.yml の走りが cancelled の時：検査（check の段）が success で、配信の段だけが新しい走りに取って代わられて取り下げられた形なら、検査は通ったので success と読む（2026-11-18）。
  #   ＊同じ配信の群れは新しい一本だけを待たせ、古い待ちを取り下げる。検査が通っても「落ちた」と誤報していた（19:55・y1118-1940）。
  if ($wf -eq 'check.yml' -and $concl -eq 'cancelled') {
    try {
      $jr = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/actions/runs/' + [string]$run.id + '/jobs') -Headers @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' } -TimeoutSec 20
      $ck = @($jr.jobs | Where-Object { $_.name -like 'check*' -and $_.name -notlike '*パネルとウィジェット*' })
      if ($ck.Count -gt 0 -and [string]$ck[0].conclusion -eq 'success') { $concl = 'success' }
    } catch { }
  }
  $cAt = 0; try { $cAt = [int64](([datetime]$run.created_at).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds } catch { }
  # 2026-11-19 16:20 本人の枠：パネルの「進行中（N分）」の起点は今待っている走りの run_started_at（無ければ created_at）
  $sAt = 0; try { if ($run.run_started_at) { $sAt = [int64](([datetime]$run.run_started_at).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds } } catch { }; if ($sAt -le 0) { $sAt = $cAt }
  return @{ Found = $true; Status = [string]$run.status; Conclusion = $concl; CreatedAt = $cAt; StartedAt = $sAt; RunId = [string]$run.id; HeadSha = [string]$run.head_sha }
}

# 2026-11-19 11:35 本人の枠：雲の走りの終了予定＝今の走りの開始（created_at）＋同じ workflow の前5回（成功）の所要（updated_at − created_at）の中央値。前の回が無ければ 0（見込み不明）。
# 2026-11-20 00:30 本人の枠：検査（check.yml）の見込みは、同じ種類の回だけの前5回（成功）の所要の中央値で出す。
#   ＊種類は、その回の commit が触ったファイルで決める：honta（本体替え：koushu-handan.html・check.js・adv-check.js・check-all.js・ver.txt）／
#     panel（パネル替え：panel.html・panel-check.js・panel-ver.txt）／report（それ以外＝報告だけ）。本体を触っていれば本体替えが先。
#   ＊実測：パネルの版を上げた回は10〜16分（v178 15分54秒・v179 10分35秒）、報告だけの回は約3分。混ぜると3分に引きずられて見込みが外れる。
#   ＊同じ種類が一つも見つからない時は 0（見込みなし）。混ぜた中央値へは戻さない。
#   ＊種類の答えは kumo-kind.tsv（sha<TAB>種類）に控え、同じ commit は二度引かない。
#   ＊赤い「起きる刻を過ぎた」（inbox-watch.ps1）は台帳の eta を見る。eta はここで出すので、同じ見込みで判じられる。
$KumoKindPath = Join-Path $Root 'kumo-kind-jobs.tsv'   # 2026-11-20：sha<TAB>種類<TAB>出所（jobs＝走りの仕事の名／files＝古い走り＝commit の差を scope-pick に通した物）
# 2026-11-20 本人の枠「雲の検査を速くする」：差がパネルとウィジェットの物だけの回は本体の検査（約10分）を飛ばして速くなった。パネルの種類の見込みは、この刻より後に始まった走りだけで取る
#   （前の長い回＝本体の検査が入っていた回に引きずられない）。後の走りが無い間は既定 7分（速くなった後の見込み）を使う。check.yml を変えた回は全部の回なので本体替えに数える（Get-RunKind）。
$KumoPanelFastAt = [datetimeoffset]::Parse('2026-11-20T06:35:00Z').UtcDateTime; $KumoPanelFastDefault = 420
# 2026-11-20 本人の枠：種類は見張りが当てるのでなく、雲の scope の答えで決める。
#   ＊scope（scope-pick.js）が honta／panel／report を出し、check.yml が仕事の名に「check（種類:…）」「deploy（種類:…）」と載せる。見張りは待っている走りの jobs からそれを読む。
#   ＊読めるまで（scope がまだ終わらない・名が評価されていない）は '' を返す。呼ぶ側（Get-RunKindCur）が一番長い種類（honta）の値を使い、見込みは読めた後に出し直す。
#   ＊この仕組みが入る前の走り（名に種類が無い）は、commit の差を scope-pick.js に通して決める（終わった走りだけ・出所 files）。
function Get-RunKind([string]$sha, $hdr, [string]$runId = '', [bool]$done = $false) {
  if (-not $sha -or $sha.Length -lt 40) { return '' }
  try {
    if (Test-Path -LiteralPath $KumoKindPath) {
      foreach ($l in (Get-Content -LiteralPath $KumoKindPath -Encoding UTF8)) { $p = ($l -replace '^\uFEFF', '').Split("`t"); if ($p.Count -ge 3 -and $p[0] -eq $sha) { return $p[1] } }
    }
  } catch { }
  $kind = ''; $src = ''
  if ($runId) {
    try {
      $jr = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/actions/runs/' + $runId + '/jobs') -Headers $hdr -TimeoutSec 20
      foreach ($j in @($jr.jobs)) { if ([string]$j.name -match '種類:(honta|panel|report)') { $kind = $matches[1]; $src = 'jobs'; break } }
    } catch { }
  }
  if (-not $kind -and $done) {
    $c = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/commits/' + $sha) -Headers $hdr -TimeoutSec 20
    $fn = @(@($c.files) | ForEach-Object { [string]$_.filename })
    $sp = ''; try { $sp = (($fn -join "`n") | & node 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/scope-pick.js' 2>$null | Out-String) } catch { }
    if ($sp -match 'kind=(honta|panel|report)') { $kind = $matches[1]; $src = 'files' }
  }
  if ($kind) { try { Add-Content -LiteralPath $KumoKindPath -Value ($sha + "`t" + $kind + "`t" + $src) -Encoding UTF8 } catch { } }
  return $kind
}
# 待っている今の走り用：読めた時はその種類、読めない間は一番長い種類（honta）。読めたかは $script:LastKindRead（読めていない間は見込みを出し直す・前5回の中央値も控えない）。
function Get-RunKindCur([string]$sha, $hdr, [string]$runId) {
  $k = ''; try { $k = Get-RunKind $sha $hdr $runId $false } catch { }
  if ($k) { $script:LastKindRead = $true; return $k }
  $script:LastKindRead = $false; return 'honta'
}
function Get-Median([int64[]]$d) {
  $s = @($d | Sort-Object)
  if ($s.Count -eq 0) { return 0 }
  if ($s.Count % 2 -eq 1) { return $s[[int](($s.Count - 1) / 2)] }
  return [int64](($s[$s.Count / 2 - 1] + $s[$s.Count / 2]) / 2)
}
# 2026-11-20 本人の枠：雲の走りの止まっとるかもも「始まりから、同じ種類の前5回（成功）の中央値の2倍」。過去の回は GitHub の走りの一覧（run_started_at・updated_at）から今すぐ読む（記録が貯まるのを待たない）。
#   ＊check.yml だけ種類別（Get-RunKind）。ほかの workflow・前が5回に満たない時は従来の40分。戻り＝@(中央値の秒, 本数, 種類の名前)。走りごとに一度だけ読む（$script:CloudMedCache）。
function Get-CloudRunMedian($kw, [string]$headSha, [string]$runId) {
  $script:LastKindRead = $true
  $key = [string]$kw['workflow'] + '|' + $runId
  if (-not $script:CloudMedCache) { $script:CloudMedCache = @{} }
  if ($script:CloudMedCache.ContainsKey($key)) { return $script:CloudMedCache[$key] }
  $res = @(0, 0, '')
  try {
    $wf = [string]$kw['workflow']
    $tok = Get-MailToken
    if ($wf -eq 'check.yml' -and $headSha -and $tok) {
      $hdr = @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' }
      $kind = Get-RunKindCur $headSha $hdr $runId
      if ($kind) {
        $names = @{ honta = '本体替え'; panel = 'パネル替え'; report = '報告だけ' }
        $r = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/actions/workflows/' + $wf + '/runs?status=success&per_page=40') -Headers $hdr -TimeoutSec 20
        $d = @()
        foreach ($x in @($r.workflow_runs)) {
          if ($d.Count -ge 5) { break }
          if ([string]$x.head_sha -eq $headSha) { continue }
          $k = ''; try { $k = Get-RunKind ([string]$x.head_sha) $hdr ([string]$x.id) $true } catch { continue }
          if ($k -ne $kind) { continue }
          if ($kind -eq 'panel' -and ([datetimeoffset]::Parse([string]$x.created_at).UtcDateTime) -lt $KumoPanelFastAt) { continue }   # 速くなる前の長いパネルの回は使わない
          $a0 = $x.run_started_at; if (-not $a0) { $a0 = $x.created_at }
          $sec = [int64](([datetime]$x.updated_at) - ([datetime]$a0)).TotalSeconds
          if ($sec -gt 0) { $d += $sec }
        }
        $res = @((Get-Median ([int64[]]$d)), $d.Count, [string]$names[$kind])
        if ($kind -eq 'panel' -and $d.Count -lt 5) { $pm = $(if ($d.Count -gt 0) { Get-Median ([int64[]]$d) } else { [int64]$KumoPanelFastDefault }); $res = @($pm, 5, 'パネル替え・速くなった後が5回に満たない間は ' + [int]($pm / 60) + '分') }   # 前の長い回は使わず、速くなった後の分だけ（無ければ既定）で敷居を決める
      }
    }
  } catch { Kumo-Log ('雲の走りの前5回を読めない：' + $_.Exception.Message) }
  if ($script:LastKindRead) { $script:CloudMedCache[$key] = $res }   # 種類を読めていない間（一番長い種類で出した間）は控えない＝読めた後に出し直す
  return $res
}
function Get-KumoEta($kw, [int64]$createdAt, [string]$headSha = '', [string]$runId = '') {
  $script:LastKindRead = $true
  $wf = [string]$kw['workflow']; if (-not $wf -or $wf -like 'local:*' -or $wf -like 'clock:*' -or $createdAt -le 0) { return 0 }
  $tok = Get-MailToken; if (-not $tok) { return 0 }
  $hdr = @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' }
  # check.yml は回の種類別（パネル替え・本体替え・報告だけ）。ほかの workflow は従来どおり（直近5回の成功の中央値）
  if ($wf -eq 'check.yml' -and $headSha) {
    $kind = Get-RunKindCur $headSha $hdr $runId
    if ($kind) {
      $names = @{ honta = '本体替え'; panel = 'パネル替え'; report = '報告だけ' }
      $r = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/actions/workflows/' + $wf + '/runs?status=success&per_page=40') -Headers $hdr -TimeoutSec 20
      $d = @()
      foreach ($x in @($r.workflow_runs)) {
        if ($d.Count -ge 5) { break }
        if ([string]$x.head_sha -eq $headSha) { continue }
        $k = ''; try { $k = Get-RunKind ([string]$x.head_sha) $hdr ([string]$x.id) $true } catch { continue }
        if ($k -ne $kind) { continue }
        if ($kind -eq 'panel' -and ([datetimeoffset]::Parse([string]$x.created_at).UtcDateTime) -lt $KumoPanelFastAt) { continue }   # 速くなる前の長いパネルの回は使わない
        $sec = [int64](([datetime]$x.updated_at) - ([datetime]$x.created_at)).TotalSeconds
        if ($sec -gt 0) { $d += $sec }
      }
      if ($d.Count -eq 0 -and $kind -eq 'panel') { Kumo-Log ('見込み：パネル替えの速くなった後の成功がまだ無い → 既定 ' + [int]($KumoPanelFastDefault / 60) + '分'); return ($createdAt + $KumoPanelFastDefault) }
      if ($d.Count -eq 0) { Kumo-Log ('見込み：' + $wf + ' の ' + $names[$kind] + ' の成功が直近40回に無い → 見込みなし（混ぜた中央値へは戻さない）'); return 0 }
      $m = Get-Median $d
      Kumo-Log ('見込み：' + $wf + ' の ' + $names[$kind] + ' だけの前' + $d.Count + '回（成功）の所要 ' + (($d | ForEach-Object { [string][int]($_ / 60) + '分' + [string]([int]$_ % 60) + '秒' }) -join '・') + ' の中央値 ' + [int]($m / 60) + '分' + [string]([int]$m % 60) + '秒')
      return ($createdAt + $m)
    }
  }
  $r = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/actions/workflows/' + $wf + '/runs?status=success&per_page=5') -Headers $hdr -TimeoutSec 20
  $d = @(@($r.workflow_runs) | ForEach-Object { [int64](([datetime]$_.updated_at) - ([datetime]$_.created_at)).TotalSeconds } | Where-Object { $_ -gt 0 } | Sort-Object)
  if ($d.Count -eq 0) { return 0 }
  $m = Get-Median $d
  Kumo-Log ('見込み：' + $wf + ' の前' + $d.Count + '回（成功）の所要 ' + (($d | ForEach-Object { [string][int]($_ / 60) + '分' }) -join '・') + ' の中央値 ' + [int]($m / 60) + '分')
  return ($createdAt + $m)
}

# 枠 495（2026-12-03）：声づくり（voice-m4a.yml）の見込みは本数で出す。前の走りの所要の中央値（本数の少ない走りが多く約4分）は、何千本の走り（約30分）に合わない。
#   ＊材料：各分担（10本）が commit の状態（文脈 voice-m4a/s<N>）に置く一行（tools/voice-m4a.js の progress：r=走り ok=作った f=失敗 mine=残り el=作り始めからの秒 t0=作り始め max=区切り e=終わり）。
#   ＊一本の秒：分担ごとに el÷ok（20本以上作った後）。まだなら今の走りの中央値、それも無ければ voice-rate.txt（前の走りで覚えた値。初めは 2.2 秒＝走り 45705447208 の8分担の 100本ごとの記録の中央値 2.16 秒）。
#   ＊分担の終わり＝最後の一行の刻＋残り×一本の秒（区切り max 秒で切る）。走りの終わり＝一番遅い分担＋まとめ（collect）。
#   ＊区切りで残る本数があれば、同じ命令を続けて起こした時の全部の終わり（etaall）＝走りの終わり＋（起こすまで60秒＋立ち上がり＋min(残り, 区切りで作れる本数)×一本の秒＋まとめ）を回の数だけ足す。
#   ＊一行がまだ一つも無い時は $null（呼ぶ側は前の走りの中央値のまま）。
function Get-VoiceEta($kw, $run) {
  $sha = [string]$run.HeadSha; $rid = [string]$run.RunId; if (-not $sha -or -not $rid) { return $null }
  $tok = Get-MailToken; if (-not $tok) { return $null }
  $hdr = @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' }
  $now = [int64](Kumo-Now); $rs = [int64]$run.StartedAt; if ($rs -le 0) { $rs = [int64]$run.CreatedAt }
  $rate0 = 2.2; $st0 = [int64]120; $col = [int64]150; $nSh = 10
  $rf = Join-Path $Root 'voice-rate.txt'
  try { if (Test-Path -LiteralPath $rf) { foreach ($l in (Get-Content -LiteralPath $rf -Encoding UTF8)) { $l = ($l -replace '^﻿', ''); if ($l -match '^rate=([0-9.]+)') { $rate0 = [double]$matches[1] } elseif ($l -match '^startup=([0-9]+)') { $st0 = [int64]$matches[1] } elseif ($l -match '^collect=([0-9]+)') { $col = [int64]$matches[1] } } } } catch { }
  $r = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $KumoRepo + '/commits/' + $sha + '/status?per_page=100') -Headers $hdr -TimeoutSec 20
  $sh = @{}
  foreach ($x in @($r.statuses)) {
    $c = [string]$x.context; if ($c -notmatch '^voice-m4a/s([0-9]+)$') { continue }; $n = [int]$matches[1]
    $d = [string]$x.description; if ($d -notmatch ('(^| )r=' + $rid + '( |$)')) { continue }
    $g = @{}; foreach ($kv in $d.Split(' ')) { $i = $kv.IndexOf('='); if ($i -gt 0) { $g[$kv.Substring(0, $i)] = $kv.Substring($i + 1) } }
    $g['at'] = $now; try { $g['at'] = [int64]([datetimeoffset]::Parse([string]$x.updated_at).ToUnixTimeSeconds()) } catch { }
    $sh[$n] = $g
  }
  if ($sh.Count -eq 0) { return $null }
  $num = { param($g, $k) $v = 0; try { $v = [double]$g[$k] } catch { }; return $v }
  $rl = @(); $stl = @(); $mineSum = 0; $doneR = @()
  foreach ($g in $sh.Values) {
    $ok = & $num $g 'ok'; $el = & $num $g 'el'; $t0 = & $num $g 't0'; $mineSum += (& $num $g 'mine')
    if ($t0 -gt 0 -and $ok -ge 20 -and $el -gt 0) { $rl += ($el / $ok); if ((& $num $g 'e') -eq 1 -and $ok -ge 50) { $doneR += ($el / $ok) } }
    if ($t0 -gt 0) { $stl += [int64]([int64]$t0 - $rs) }
  }
  $med = { param($a) $s = @($a | Sort-Object); if ($s.Count -eq 0) { return 0 }; if ($s.Count % 2 -eq 1) { return $s[[int](($s.Count - 1) / 2)] }; return (($s[$s.Count / 2 - 1] + $s[$s.Count / 2]) / 2) }
  $rateM = $(if ($rl.Count -gt 0) { [double](& $med $rl) } else { $rate0 })
  $st = $(if ($stl.Count -gt 0) { [int64](& $med $stl) } else { $st0 }); if ($st -lt 0) { $st = $st0 }
  $avgMine = [double]$mineSum / $sh.Count
  $maxFin = $now; $done = 0; $total = 0; $leftAll = 0; $lefts = @(); $maxSec = 1380
  for ($s = 0; $s -lt $nSh; $s++) {
    if (-not $sh.ContainsKey($s)) {
      $mine = [int][math]::Round($avgMine); $start = [math]::Max($now, $rs + $st)
      $fin = $start + [math]::Min($mine * $rateM, $maxSec); $left = [math]::Max(0, $mine - [math]::Floor($maxSec / $rateM))
    } else {
      $g = $sh[$s]; $mine = [int](& $num $g 'mine'); $ok = [int](& $num $g 'ok'); $f = [int](& $num $g 'f'); $t0 = [int64](& $num $g 't0'); $el = & $num $g 'el'
      $mx = [int64](& $num $g 'max'); if ($mx -gt 0) { $maxSec = $mx }
      $done += $ok; $rem = [math]::Max(0, $mine - $ok - $f)
      if ((& $num $g 'e') -eq 1) { $fin = [int64]$g['at']; $left = $rem }
      elseif ($t0 -le 0) { $start = [math]::Max($now, $rs + $st); $fin = $start + [math]::Min($rem * $rateM, $maxSec); $left = [math]::Max(0, $rem - [math]::Floor($maxSec / $rateM)) }
      else {
        $rate = $(if ($ok -ge 20 -and $el -gt 0) { $el / $ok } else { $rateM })
        $at = [int64]$g['at']
        $fin = [math]::Min($at + $rem * $rate, $t0 + $maxSec + $rate); if ($fin -lt $now) { $fin = $now }
        $left = [math]::Max(0, $rem - [math]::Floor([math]::Max(0, $t0 + $maxSec - $at) / $rate))
      }
    }
    $total += $mine; $leftAll += $left; $lefts += $left; if ($fin -gt $maxFin) { $maxFin = $fin }
  }
  $eta = [int64]$maxFin + $col
  $all = [int64]0; $runs = 0
  if ($leftAll -gt 0) {
    $cap = [math]::Max(1, [math]::Floor($maxSec / $rateM)); $mL = [double](($lefts | Measure-Object -Maximum).Maximum); $all = $eta
    while ($mL -gt 0 -and $runs -lt 20) { $runs++; $all += 60 + $st + [int64]([math]::Min($mL, $cap) * $rateM) + $col; $mL -= $cap }
  }
  # 終わった分担が3つ以上あれば、一本の秒と立ち上がりを覚える（次の走りの始めの見込みに使う）
  if ($doneR.Count -ge 3) { try { [System.IO.File]::WriteAllText($rf, ('rate=' + ([double](& $med $doneR)).ToString('0.00', [System.Globalization.CultureInfo]::InvariantCulture) + "`r`nstartup=" + $st + "`r`ncollect=" + $col + "`r`nfrom=" + $rid + "`r`n"), (New-Object System.Text.UTF8Encoding($false))) } catch { } }
  $hm = { param($e) ([datetime]'1970-01-01').AddSeconds([int64]$e).ToLocalTime().ToString('HH:mm') }
  Kumo-Log ('見込み（声・本数）：分担 ' + $sh.Count + '/' + $nSh + ' が報告・作った ' + $done + '/' + $total + '本・一本 ' + ([double]$rateM).ToString('0.00') + '秒・立ち上がり ' + $st + '秒 → この走りの終わり ' + (& $hm $eta) + $(if ($all -gt 0) { '・区切りで残る ' + $leftAll + '本 → あと' + $runs + '回・全部の終わり ' + (& $hm $all) } else { '' }))
  return @{ Eta = $eta; All = $all; Done = $done; Total = $total; Left = $leftAll; Runs = $runs }
}

function Wake-KumoClaude([string]$prompt) {
  if ($env:KUMO_NOSEND) { Kumo-Log ('（作り値）起こす呼び：' + $prompt.Substring(0, [Math]::Min(60, $prompt.Length))); return (-not $env:KUMO_WAKEFAIL) }
  return ((Wake-Claude -Custom $prompt) -eq $true)
}
function Send-KumoNotice([string]$title, [string]$body) {
  if ($env:KUMO_NOSEND) { Kumo-Log ('（作り値）知らせる呼び：' + $title); return }
  try {
    $bf = Join-Path $env:TEMP ('koushu-kumo-' + [guid]::NewGuid().ToString('N').Substring(0, 6) + '.txt')
    [System.IO.File]::WriteAllText($bf, $body, (New-Object System.Text.UTF8Encoding($false)))
    [void](Run-Quiet 'ntfy-say.ps1' @('-Title', ('"' + $title + '"'), '-BodyFile', ('"' + $bf + '"')))
    Remove-Item -LiteralPath $bf -Force -ErrorAction SilentlyContinue
  } catch { Kumo-Log ('知らせで例外：' + $_.Exception.Message) }
}

# 巡回から呼ぶ。数分おきに走りを見て、終わっていたら起こす。
# ---- 窓を起こす待ち手が居ない（2026-11-19 22:45 本人の枠・二段目④）----
#   ＊窓が手待ち（合図が作業中の三つでないか、最後の合図から3分過ぎ）で、受信箱に [ ] の行があるか雲待ちが ready／failed なのに、
#     待ち手（node の rewake.js）が0本——これが巡回二回続いたら 🪟 を一度だけ鳴らす。条件が崩れたら数え直す。
$script:WakerGapN = 0; $script:WakerGapAlerted = $false; $script:NudgeKey = ''; $script:NudgeN = 0
# 2026-11-20 本人の枠：🪟の前に、見張りが窓へ ASCII の一言（next）を送って起こす。
#   ＊一言は frame-work.ps1 が「合図（next）」と読む（仕事に数えず・台帳に行を作らず・次の枠が有る間は札も出さない）。
#   ＊送らない時：使用量の止まり（StopFailure・使用量の待ち）・再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））・入力欄に字がある時。戻り＝送らない訳（空なら送った）。
#   ＊同じ未処理（受信箱の件数・雲待ちの状態・先頭の行）には三度まで。だめなら 🪟。
function Send-WakeNudge([string]$ev) {
  if ($env:KUMO_NUDGE_FAKE) { return $(if ($env:KUMO_NUDGE_FAKE -eq 'sent') { '' } else { [string]$env:KUMO_NUDGE_FAKE }) }
  try {
    if ($ev -eq 'StopFailure') { return '使用量の止まり（StopFailure）' }
    $uh = ''; try { $uh = (& node (Join-Path $Root 'reboot-hold.js') '--usage-only' 2>$null | Out-String).Trim() } catch { }
    if ($uh) { return '使用量の止まり' }
    $hm = (Get-Date).Hour * 60 + (Get-Date).Minute
    # 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
    $io = (& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Root 'input-stall.ps1') -Mode read 2>$null | Out-String).Trim()
    # 2026-12-07 枠 531：入力欄に字が残っていても手を引かない。残った字をそのまま送る（Enter 一つ）。次の巡回で、まだ手待ちなら next を送る
    if ($io -match '^input-b64=([A-Za-z0-9+/=]+)') {
      $er = (& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Root 'input-stall.ps1') -Mode enter 2>$null | Out-String).Trim()
      Kumo-Log ('入力欄に残った字をそのまま送った（枠 531・' + $er.Substring(0, [Math]::Min(30, $er.Length)) + '）')
      return ''
    }
    $r = (& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Root 'send-text.ps1') -Text 'next' 2>$null | Out-String).Trim()
    if ($r -match 'no-|none|fail|error') { return ('送れなかった（' + $r.Substring(0, [Math]::Min(40, $r.Length)) + '）') }
    return ''
  } catch { return ('例外：' + $_.Exception.Message) }
}
# 2026-12-07 枠 529：番の逆向き。watch-notify（毎2分・inbox-watch を起こし直す側）の足跡が6分より古ければ、予定の仕事を起こし直し、受信箱と記録に一行。
#   ＊同じ止まりで起こすのは10分に一度まで。再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））は見ない。
$script:WnReviveAt = 0
function Check-WatchNotifyAlive() {
  $hm = (Get-Date).Hour * 60 + (Get-Date).Minute
  # 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した
  # 枠 892：再起動が 05:30 から 06:00・06:30 にずれた日も、daily-reboot が立てた静かな帯（quiet-band.txt）の間は見ない
  try { if ((Get-Command Test-QuietBand -ErrorAction SilentlyContinue) -and (Test-QuietBand)) { return } } catch { }
  $f = Join-Path $Root 'watch-status.log'
  if (-not (Test-Path -LiteralPath $f)) { return }
  $age = ((Get-Date) - (Get-Item -LiteralPath $f).LastWriteTime).TotalMinutes
  if ($age -lt 6) { return }
  $nowW = Kumo-Now
  if (($nowW - $script:WnReviveAt) -lt 600) { return }
  $script:WnReviveAt = $nowW
  # 枠 557：Start-ScheduledTask は WMI（schedprov）を通り、WMI が詰まると常駐の巡回ごと止まる。schtasks.exe（予定表の RPC）で起こす
  $r = 'ok'; try { [void](& schtasks.exe /Run /TN 'ClaudeWatchNotify' 2>&1 | Out-String); if ($LASTEXITCODE -ne 0) { $r = 'schtasks ' + $LASTEXITCODE } } catch { $r = $_.Exception.Message }
  Kumo-Log ('毎分の見張り（watch-notify）の足跡が ' + [int]$age + '分止まっていたので起こし直した（枠 529・' + $r + '）')
  try { Add-Content -LiteralPath (Join-Path $Root 'inbox.txt') -Encoding UTF8 -Value ('[ ] ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  見張りの番：watch-notify が ' + [int]$age + '分止まっていたので起こし直した（' + $r + '）。札に一行書いて続けよ（枠 529）') } catch { }
}
# 2026-12-07 枠 532：段の台帳に［決］（本人の決め待ち）があるのに、パネルに出るヨシ待ち（問いの札＋印）が一つも無い時は、窓へ一行入れる（枠 757：作法50 一に揃え、--ask で問えとは言わず、止まらない側を選んで札に一行と言う）。
#   ＊訳：窓がチャットの返事だけで訊くと印が立たず、パネルは「ヨシ待ち なし」のまま（12-07 18:5x に踏んだ）。同じ［決］の並びには一度だけ。
$script:KetsuWarned = ''
function Check-KetsuShown() {
  $sp = Join-Path $Root 'job-steps.txt'
  if (-not (Test-Path -LiteralPath $sp)) { return }
  $k = @(Get-Content -LiteralPath $sp -Encoding UTF8 | Where-Object { $_ -like '`[決`]*' })
  if ($k.Count -eq 0) { return }
  $sig = ($k -join '|')
  if ($sig -eq $script:KetsuWarned) { return }
  $n = 0; try { $ys = (& node (Join-Path $Root 'yoshi-shown.js') 2>$null | Out-String).Trim(); if ($ys -match '^[0-9]+$') { $n = [int]$ys } } catch { }
  if ($n -gt 0) { return }
  $script:KetsuWarned = $sig
  Kumo-Log ('［決］が ' + $k.Count + ' 件あるのにパネルのヨシ待ちが0（枠 532）')
  try { Add-Content -LiteralPath (Join-Path $Root 'inbox.txt') -Encoding UTF8 -Value ('[ ] ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ［決］が ' + $k.Count + ' 件ある。作法50 一でヨシ待ちは立てない（card-out --ask は使わない）：本体と声に触らない側・元に戻せる側・やらない側を選んで止まらず進め、決めた事と訳を札に一行（枠 532・757）') } catch { }
}
function Check-WakerGap() {
  $nowG = Kumo-Now
  $ev = ''; $evAt = 0
  try { $bk = (Get-Content -LiteralPath (Join-Path $Root 'busy.txt') -Raw -Encoding UTF8) | ConvertFrom-Json; $ev = [string]$bk.ev; $evAt = [int64]$bk.evAt } catch { }
  $working = (@('UserPromptSubmit', 'PreToolUse', 'PostToolUse') -contains $ev) -and (($nowG - $evAt) -le 180)
  $inboxN = 0
  try { $inboxN = @(Get-Content -LiteralPath (Join-Path $Root 'inbox.txt') -Encoding UTF8 -ErrorAction Stop | Where-Object { ($_ -replace '^\uFEFF', '').StartsWith('[ ] ') }).Count } catch { }
  $kst = ''; try { $kg = Read-KumoWait; if ($kg) { $kst = [string]$kg['state'] } } catch { }
  $pending = ($inboxN -gt 0) -or ($kst -eq 'ready') -or ($kst -eq 'failed')
  # 2026-11-20 枠 三：起きる刻（clock:<epoch>）を過ぎた時計の待ちは、台帳が waiting のままでも「起こす物がある」と数える
  try { if (-not $pending -and $kg -and [string]$kg['workflow'] -like 'clock:*' -and $nowG -ge [int64]($kg['workflow'].Substring(6))) { $pending = $true; $kst = 'clock-due' } } catch { }
  $waiters = 0
  if ($env:KUMO_FAKE_WAITERS) { $waiters = [int]$env:KUMO_FAKE_WAITERS }
  else { try { $waiters = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction Stop | Where-Object { [string]$_.CommandLine -like '*rewake.js*' }).Count } catch { $waiters = -1 } }
  if ((-not $working) -and $pending -and ($waiters -eq 0)) {
    $script:WakerGapN++
    Kumo-Log ('待ち手が居ない（' + $script:WakerGapN + '回目・合図 ' + $ev + '・受信箱の未処理 ' + $inboxN + '・雲待ち ' + $(if ($kst) { $kst } else { 'なし' }) + '）')
    # 同じ未処理（件数・雲待ちの状態・先頭の行）かを見て、一言は三度まで
    $first1 = ''; try { $first1 = [string](@(Get-Content -LiteralPath (Join-Path $Root 'inbox.txt') -Encoding UTF8 -ErrorAction Stop | Where-Object { ($_ -replace '^\uFEFF', '').StartsWith('[ ] ') }) | Select-Object -First 1) } catch { }
    $nkey = [string]$inboxN + '|' + $kst + '|' + $first1
    if ($script:NudgeKey -ne $nkey) { $script:NudgeKey = $nkey; $script:NudgeN = 0 }
    $nudgeBlocked = $false; $nudgedNow = $false
    if ($script:NudgeN -lt 3) {
      $nwhy = Send-WakeNudge $ev
      if (-not $nwhy) { $script:NudgeN++; $nudgedNow = $true; Kumo-Log ('窓へ一言（next）を送って起こした（' + $script:NudgeN + '/3・同じ未処理に三度まで）') }
      else { $nudgeBlocked = $true; Kumo-Log ('起こしの一言は送らない（' + $nwhy + '）') }
    }
    if ($script:WakerGapN -ge 2 -and -not $script:WakerGapAlerted -and -not $nudgedNow -and ($nudgeBlocked -or $script:NudgeN -ge 3)) {
      $gtx = '窓を起こす待ち手が居ません（窓は手待ち・受信箱の未処理 ' + $inboxN + '件・雲待ち ' + $(if ($kst) { $kst } else { 'なし' }) + '）'
      Send-KumoNotice ('🪟 ' + $gtx) ($gtx + "`n巡回二回続けて、未処理があるのに rewake の待ちが0本でした。" + $(if ($script:NudgeN -ge 3) { '窓へ一言（next）を三度送りましたが起きません。' } else { '一言を送れない訳があります（使用量の止まり・再起動の帯・入力欄に字がある など）。' }))
      $script:WakerGapAlerted = $true
      Kumo-Log ('待ち手が居ないのを鳴らした：' + $gtx)
    }
  } else {
    if ($script:WakerGapN -gt 0) { Kumo-Log ('待ち手が居ない形が解けた（' + $(if ($working) { '窓が作業中' } elseif (-not $pending) { '未処理なし' } else { '待ち手 ' + $waiters + '本' }) + '）') }
    $script:WakerGapN = 0; $script:WakerGapAlerted = $false
  }
}
function Check-KumoWait() {
  $now = Kumo-Now
  # ready／failed の間は短い間隔で見る（窓の仕事が終わったら、すぐ続きへ）。それ以外は従来どおり
  $every = $KUMO_EVERY
  try { $k1 = Read-KumoWait; if ($k1 -and ([string]$k1['state'] -eq 'ready' -or [string]$k1['state'] -eq 'failed')) { $every = $KUMO_RETRY } } catch { }
  # 枠 558 三・四：窓の止まりの三つの預け（push-plan.ps1 の win-stall-hold.json）がある間は、巡回ごとに関門を進める
  #   （起こし直し＝Send-WakeNudge を5分あけて二度・二度目から5分戻らなければ「オヌシが…」の一通）。push-plan の決めは子の場で読む（常駐の場を汚さない）。
  if (Test-Path -LiteralPath (Join-Path $Root 'win-stall-hold.json')) {
    try {
      & {
        . (Join-Path $Root 'push-plan.ps1')
        $gr = Step-WinStallGate -Revive { param($n) $evx = ''; try { $evx = [string](((Get-Content -LiteralPath (Join-Path $Root 'busy.txt') -Raw -Encoding UTF8) -replace '^﻿', '') | ConvertFrom-Json).ev } catch { }; Send-WakeNudge $evx } -Notify { param($t, $b) Send-KumoNotice $t $b }
        if ($gr) { Kumo-Log ('窓の止まりの関門（枠 558）：' + $gr) }
      }
    } catch { Kumo-Log ('窓の止まりの関門で例外：' + $_.Exception.Message) }
  }
  if (($now - $script:KumoLastAt) -lt $every) { return }
  $script:KumoLastAt = $now
  try { Check-WakerGap } catch { Kumo-Log ('待ち手の見張りで例外：' + $_.Exception.Message) }
  try { Check-WatchNotifyAlive } catch { Kumo-Log ('毎分の見張りの番で例外：' + $_.Exception.Message) }
  try { Check-KetsuShown } catch { Kumo-Log ('［決］の見張りで例外：' + $_.Exception.Message) }
  # 2026-12-07 橋の枠 535：手伝い（下請け）の台帳と出し直し（落ちた手伝いを受信箱へ・二度で赤・済みも受信箱へ）。組む所は helper-watch.js 一つ
  try { & node 'C:/Users/kokoa/.claude/helper-watch.js' 2>$null | Out-Null } catch { Kumo-Log ('手伝いの見張りで例外：' + $_.Exception.Message) }
  try { Check-OchitaBango } catch { Kumo-Log ('番号の拾えない赤の引き直しで例外：' + $_.Exception.Message) }   # 枠 972 の 2：台帳が無くても回す（bango の印は台帳を持たない）
  try {
    $kw = Read-KumoWait
    if (-not $kw) { return }
    $st = [string]$kw['state']
    # ack と resumed は、窓が手待ちに戻って時間が経ったら台帳ごと畳む（消し忘れの置き残しを残さない）。
    if ($st -eq 'ack' -or $st -eq 'resumed') {
      $k0 = ''
      try { $k0 = ((Get-Content -LiteralPath (Join-Path $Root 'watch-state.txt') -Encoding UTF8 -TotalCount 1) -replace '^﻿', '').Trim() } catch { }
      if ($k0 -like 'done:*' -and $kw['age'] -gt 300) { Remove-Item -LiteralPath $KumoPath -Force -ErrorAction SilentlyContinue; Kumo-Log ('畳んだ（' + $st + '・窓は手待ち）'); return }
      return
    }
    $mk = [string]$kw['mark']; $sj = [string]$kw['subj']
    $next = ''
    try { if (Test-Path -LiteralPath $KumoNext) { $next = ((Get-Content -LiteralPath $KumoNext -Raw -Encoding UTF8) -replace '^\uFEFF', '').Trim() } } catch { }

    if ($st -eq 'waiting') {
      $since = 0; try { $since = [int]$kw['since'] } catch { }
      $run = $null
      try { $run = Get-KumoRun $kw; try { Remove-Item -LiteralPath 'C:/Users/kokoa/.claude/kumo-exc.txt' -Force -ErrorAction SilentlyContinue } catch { } } catch {
        Kumo-Log ('走りを見るので例外：' + $_.Exception.Message)
        # 枠 三百五十一：同じ例外が続く時は、404 を繰り返すだけで黙らず、5回目（約15分）に札を一通だけ出す（同じ待ちの印では二度出さない）
        try {
          $ef = 'C:/Users/kokoa/.claude/kumo-exc.txt'; $en = 0; $em = ''
          if (Test-Path -LiteralPath $ef) { $e0 = (Get-Content -LiteralPath $ef -Encoding UTF8 -TotalCount 2); $em = [string]$e0[0]; $en = [int]$e0[1] }
          if ($em -ne [string]$kw['mark']) { $en = 0 }
          $en++
          [System.IO.File]::WriteAllText($ef, ([string]$kw['mark'] + "`n" + [string]$en), (New-Object System.Text.UTF8Encoding($false)))
          if ($en -eq 5) { Send-KumoNotice ('🪟 雲待ちの走りが見られません（' + [string]$kw['mark'] + '）') ('件名: ' + [string]$kw['subj'] + "`n走りを見るのに" + $en + '回続けて失敗しました：' + $_.Exception.Message + "`n待ちの番地（workflow=" + [string]$kw['workflow'] + '・repo=' + [string]$kw['repo'] + '）が合っているか確かめてください。') }
        } catch { }
        return
      }
      if ($run.Found -and [string]$run.RunId -and ([string]$kw['runid'] -ne [string]$run.RunId -or [string]$kw['runat'] -ne [string]$run.StartedAt)) { $kw['runid'] = [string]$run.RunId; $kw['runat'] = [string]$run.StartedAt; try { & node (Join-Path $Root 'ochita.js') 'ok' 'bango' ([string]$kw['mark']) 2>$null | Out-Null } catch { }; $kw['etaall'] = ''; $kw['vprog'] = ''; Write-KumoWait $kw; Kumo-Log ('待っている走り ' + [string]$run.RunId + '・始まり ' + ([datetime]'1970-01-01').AddSeconds([int64]$run.StartedAt).ToLocalTime().ToString('HH:mm:ss')) }   # 走りが替われば起点も替える
      # 枠 495：声づくりは巡回のたびに本数で見込みを出し直す（各分担の進み具合から）。出せた後は前の走りの中央値へ戻さない
      if ($run.Found -and $run.Status -ne 'completed' -and [string]$kw['workflow'] -eq 'voice-m4a.yml') { try { $ve = Get-VoiceEta $kw $run; if ($ve) { $kw['eta'] = [string]$ve.Eta; $kw['etasrc'] = 'voice:' + [string]$run.CreatedAt; $kw['etaall'] = $(if ([int64]$ve.All -gt 0) { [string]$ve.All } else { '' }); $kw['vprog'] = [string]$ve.Done + '/' + [string]$ve.Total; Write-KumoWait $kw } } catch { Kumo-Log ('声の見込み（本数）を出すので例外：' + $_.Exception.Message) } }
      if ($run.Found -and $run.Status -ne 'completed' -and [int64]$run.CreatedAt -gt 0 -and [string]$kw['etasrc'] -ne ('median:' + [string]$run.CreatedAt + ':k') -and [string]$kw['etasrc'] -ne ('voice:' + [string]$run.CreatedAt)) { try { $e = Get-KumoEta $kw ([int64]$run.CreatedAt) ([string]$run.HeadSha) ([string]$run.RunId); $kw['eta'] = $(if ($e -gt 0) { [string]$e } else { '' }); $kw['etasrc'] = 'median:' + [string]$run.CreatedAt + $(if ($script:LastKindRead) { ':k' } else { ':u' }); Write-KumoWait $kw } catch { Kumo-Log ('見込みを出すので例外：' + $_.Exception.Message) } }   # 終了予定（2026-11-19 本人の枠）
      if (-not $run.Found) {
        if (($now - $since) -gt $KUMO_NORUN) { $kw['state'] = 'failed'; $kw['at'] = $now; $kw['age'] = 0; Write-KumoWait $kw; $nf = '走りが見つからない' + $(if ([string]$script:KumoRunWhy) { '・元：' + [string]$script:KumoRunWhy } else { '' }); Kumo-Log ($nf + '（' + [int](($now - $since) / 60) + '分）→ failed'); $st = 'failed'; Note-Ochita $kw $false $nf }   # 枠 992（裏取り 3 回目）：元（KumoRunWhy）を赤と記録に付ける
        else { return }
      }
      elseif ($run.Status -eq 'completed') {
        if ($run.Conclusion -eq 'success') { $kw['state'] = 'ready' } else { $kw['state'] = 'failed' }
        $kw['at'] = $now; $kw['age'] = 0; Write-KumoWait $kw
        Kumo-Log ('走りが終わった：' + $run.Conclusion + ' → ' + $kw['state'])
        $st = [string]$kw['state']; Note-Ochita $kw ($st -eq 'ready') $(if ($run.Conclusion -eq 'failure') { '落ちた' } else { [string]$run.Conclusion })
        if ($st -eq 'failed') { Send-KumoNotice ('☁️ 雲の走りが落ちた（' + $mk + '）') ('件名: ' + $sj + "`n結果: " + $run.Conclusion + "`n印: " + $mk) }
      }
      else {
        # 走りが始まって40分たっても終わらない時は、止まっているとして知らせる（2026-11-18・voice-m4a は上限23分＋まとめ）。一つの走りにつき一度。
        try {
          $runStart = $since; try { if ([int64]$run.CreatedAt -gt 0) { $runStart = [int64]$run.CreatedAt } } catch { }
          $runMin = [int](($now - $runStart) / 60)
          $cm = Get-CloudRunMedian $kw ([string]$run.HeadSha) ([string]$run.RunId)
          $limMin = 40; $limTx = '見込みの40分（同じ種類の前5回に満たない）'
          if ([int]$cm[1] -ge 5 -and [int64]$cm[0] -gt 0) { $limMin = [int]([math]::Ceiling(2 * [int64]$cm[0] / 60)); $limTx = '前5回の中央値 ' + [int]([int64]$cm[0] / 60) + '分（' + [string]$cm[2] + '）の2倍の ' + $limMin + '分' }
          $OvK = Join-Path $Root 'run-over-alerted.txt'
          $okk = ''; if (Test-Path -LiteralPath $OvK) { $okk = (Get-Content -LiteralPath $OvK -Raw -Encoding UTF8).Trim() }
          if ($runMin -ge $limMin -and $okk -ne ($mk + '|' + $since)) {
            Send-KumoNotice ('🪟 止まっとるかも：雲の走りが ' + $runMin + ' 分たっても終わりません（' + $mk + '）') ('件名: ' + $sj + "`n走りは " + $limTx + "を過ぎています。gh run view で確かめてください。窓が動き止めば自分で消えます。")
            [System.IO.File]::WriteAllText($OvK, ($mk + '|' + $since), (New-Object System.Text.UTF8Encoding($false)))
            $stx2 = '止まっとるかも：雲の走りが ' + $runMin + '分たっても終わらない（' + $mk + '・' + $limTx + '）'
            [System.IO.File]::WriteAllText($WakeWarnPath, $stx2, (New-Object System.Text.UTF8Encoding($false)))
            Kumo-Log ('走りの超過を鳴らした：' + $stx2)
          }
        } catch { }
        return
      }
    }
    elseif ($st -eq 'failed' -and $kw['age'] -lt 0) { return }

    if ($st -eq 'ready' -or $st -eq 'failed') {
      $min = 0; try { $min = [int](($now - [int]$kw['since']) / 60) } catch { }
      if ($st -eq 'ready') {
        $p = '雲の走り（印 ' + $mk + '・' + $sj + '）が成功で終わりました（始まってから' + $min + '分）。' +
             'この走りを待っていた続きの作業を、あなたが自分で始めてください。続きの指示： ' + $next +
             ' 。始める前に ~/.claude/kumo-set.ps1 -State resumed を実行し、続きを全部終えたら kumo-set.ps1 -State clear を実行すること。' +
             '止まる前に ~/.claude/work-note.txt へ「件名:」と「待ち:」か「完了:」を書き、報告は印ごとに reports/ へ残してください。'
      } else {
        $p = '雲の走り（印 ' + $mk + '・' + $sj + '）が落ちたか、始まりませんでした。' +
             'Actions の走りの綴り（gh run list）を読んで原因を確かめ、報告してください（直せるなら直して雲へ投げ直してよい）。続きの指示は： ' + $next +
             ' 。始める前に ~/.claude/kumo-set.ps1 -State resumed を実行し、終えたら kumo-set.ps1 -State clear を実行すること。' +
             '止まる前に ~/.claude/work-note.txt へ「件名:」と「待ち:」か「完了:」を書いてください。'
      }
      if (Wake-KumoClaude $p) {
        $kw['state'] = 'resumed'; $kw['at'] = $now; $kw['age'] = 0; Write-KumoWait $kw
        Remove-Item -LiteralPath $WakeWarnPath -Force -ErrorAction SilentlyContinue
        Kumo-Log ('起こした → resumed（' + $mk + '）')
      } else {
        Kumo-Log ('起こせなかった（窓が仕事の最中など）。次の巡回で再び試す')
        # ready／failed のまま15分起こせなければ、一度だけ訴え、パネルの赤い行（wake-warn.txt）にも出す（2026-11-18）
        $ag = [int]$kw['age']
        if ($ag -ge $KUMO_STALE) {
          $wmin = [int]($ag / 60)
          $wtx = '雲待ち ' + $mk + ' が ' + $st + ' のまま ' + $wmin + '分、起こせていません（窓が仕事の最中）'
          try { [System.IO.File]::WriteAllText($WakeWarnPath, $wtx, (New-Object System.Text.UTF8Encoding($false))) } catch { }
          $wkey = $mk + '|' + $kw['at']
          $done = ''; try { if (Test-Path -LiteralPath $WakeAlertPath) { $done = (Get-Content -LiteralPath $WakeAlertPath -Raw -Encoding UTF8).Trim() } } catch { }
          # 自分で立ち直る（2026-11-18）：窓の仕事を一打止め（Esc）し、続きの指示を受信箱へ入れ直す。雲の走りは止めない。
          #   5分おきに最大3回。三回やっても起こせない時だけ、下の🪟で知らせて止まる。
          $EscPath = Join-Path $Root 'kumo-esc.txt'
          $ekey = $mk + '|' + $kw['at']; $ecnt = 0; $elast = 0
          try { if (Test-Path -LiteralPath $EscPath) { $ep = (Get-Content -LiteralPath $EscPath -Raw -Encoding UTF8).Trim().Split('|'); if ($ep.Count -ge 4 -and ($ep[0] + '|' + $ep[1]) -eq $ekey) { $ecnt = [int]$ep[2]; $elast = [int]$ep[3] } } } catch { }
          if ($ecnt -lt 3 -and ($now - $elast) -ge 300) {
            try {
              $ts = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
              $line = '[ ] ' + $ts + '  ' + ($p -replace '[\r\n]+', ' ')
              # 2026-11-20 枠L：窓を切らない（Esc を送らない）・受信箱へ同じ指示を入れ直さない。前は 14:37:51 に、落ちた直後の窓の手番を Esc で切り（Stop が鳴らず待ち手も掛からず窓が止まった）、同じ指示を重ねて入れていた。窓を起こすのは rewake（待ち手）と、待ち手が0本の時の一言（Check-WakerGap の next）。
              Kumo-Log '起こせないまま15分以上：窓は切らない（起こしは待ち手と一言 next に任せる）'
              $ecnt++
              [System.IO.File]::WriteAllText($EscPath, ($ekey + '|' + $ecnt + '|' + $now), (New-Object System.Text.UTF8Encoding($false)))
              Kumo-Log ('窓を一打止めし、続きを受信箱へ入れ直した（' + $ecnt + '回目）')
            } catch { Kumo-Log ('一打止めで例外：' + $_.Exception.Message) }
          }
          if ($ecnt -ge 3 -and $done -ne $wkey) {
            Send-KumoNotice ('🪟 雲待ちが起こせない（' + $mk + '・' + $wmin + '分）') ('件名: ' + $sj + "`n状態: " + $st + "`n窓が仕事の最中で続きを始められていません。窓の仕事が終わり次第、続きに進みます。")
            try { [System.IO.File]::WriteAllText($WakeAlertPath, $wkey, (New-Object System.Text.UTF8Encoding($false))) } catch { }
            Kumo-Log ('訴えを鳴らした：' + $wtx)
          }
        }
      }
    }
  } catch { Kumo-Log ('Check-KumoWait で例外：' + $_.Exception.Message) }
}
