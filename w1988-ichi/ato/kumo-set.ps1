# kumo-set.ps1 — 雲の走り待ちの台帳を書く手（2026-11-14・雲待ち-1）
#
# 使い方（Claude Code が呼ぶ）
#   ヨシを受けた直後 …  kumo-set.ps1 -State ack     -Mark y1114-1700 -Subj 件名
#   雲へ投げた直後   …  kumo-set.ps1 -State waiting -Mark y1114-1700 -Subj 件名 -Sha <押したcommitのsha> -Next 続きの指示（一行）
#   起きて続きを始める …  kumo-set.ps1 -State resumed
#   続きを終えた       …  kumo-set.ps1 -State clear
# ＊waiting は -Sha が要る（git rev-parse HEAD ではなく、**雲の台本を押した commit**）。-Workflow は既定 job.yml。
# ＊手で起こす job.yml・yt-yoyaku.yml・voice-m4a.yml は kumo-run.ps1 で起こす（-f mark=<印> を足して起こし、同じ印でこの waiting を呼ぶ・枠 972）。
param(
  [Parameter(Mandatory = $true)][ValidateSet('ack', 'waiting', 'resumed', 'clear')][string]$State,
  [string]$Mark = '', [string]$Subj = '', [string]$Sha = '', [string]$Next = '', [string]$Workflow = 'job.yml', [string]$Eta = '', [string]$Repo = '',
  [string]$Riyuu = ''   # 枠 1168 ウ：同じ種類が24時間に三回落ちた物をまた走らせる時の訳（10字以上）
)
$Root = 'C:\Users\user\.claude'
$KumoSrc = $Root; if ($env:KUMO_TEST_ROOT) { $Root = $env:KUMO_TEST_ROOT }   # 枠 1043：作り値の置き場（台帳・退け・記録をそこへ書く。本物の台帳に触らない試し）
. (Join-Path $KumoSrc 'kumo-wait.ps1')
# 枠 三百五十一：kumo-wait.ps1 の関数は、常駐（inbox-watch.ps1）が持つ Get-MailToken・Run-Quiet を前提にしている。窓から直に呼ぶこの台本には無いので、無い時だけ最小の物を置く。
if (-not (Get-Command Get-MailToken -ErrorAction SilentlyContinue)) {
  # 紙 1927：kumo-run.ps1 は $ErrorActionPreference='Stop' のままこの台本を呼ぶ。gh auth token は鍵と一緒に stderr へ「This token will expire…」を出し、PowerShell 5.1 は 2>$null の stderr も Stop で止めの誤りにするので、鍵が取れても空で返っていた（12-30 の「token が取れない」）。この関数の中だけ Continue にする
  function Get-MailToken() { if ($env:GH_TOKEN) { return [string]$env:GH_TOKEN }; $ErrorActionPreference = 'Continue'; try { $o = @(& gh auth token 2>$null); if ($o.Count -gt 0) { return ([string]$o[0]).Trim() } } catch { }; return '' }
}
if (-not (Get-Command Run-Quiet -ErrorAction SilentlyContinue)) {
  function Run-Quiet([string]$script, [string[]]$more) {
    $to = Join-Path $env:TEMP ('koushu-rc-' + [guid]::NewGuid().ToString('N').Substring(0, 6) + '.txt'); $r = ''
    try {
      $tp = Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -PassThru -RedirectStandardOutput $to -ArgumentList (@('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $Root $script) + '"')) + $more)
      if (-not $tp.WaitForExit(20000)) { try { $tp.Kill() } catch { } }
      if (Test-Path -LiteralPath $to) { $r = ((Get-Content -LiteralPath $to) -join ' ').Trim() }
    } catch { }
    return $r
  }
}
$now = Kumo-Now
$cur = Read-KumoWait
if ($State -eq 'clear') {
  # 枠 1007：待ちを閉じたら、その待ちの赤い行（wake-warn.txt＝止まっとるかも・起こせていません）も畳む。前は台帳が残っている間は消さず、clear の3秒後に次の待ちが立つと前の走りの字が残った（12-23 16:28 の 14:25:40 の字が 18:33 まで）
  Remove-Item -LiteralPath $WakeWarnPath -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $KumoPath -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $KumoNext -Force -ErrorAction SilentlyContinue
  Kumo-Log 'clear'
  # 枠 1043：別の印の登録で退けた待ちがあれば、一つ台帳へ戻す（済んだ物が先）。見張りが次の巡回で見て起こす
  try { $pk = Pop-KumoPark; if ($pk) { Restore-KumoPark $pk 'clear で台帳が空いた'; Write-Output ('clear（退けた待ち ' + [string]$pk['mark'] + ' を台帳へ戻した）'); exit 0 } } catch { Kumo-Log ('退けた待ちを戻すので例外：' + $_.Exception.Message) }
  Write-Output 'clear'; exit 0
}
# 枠 1007c（裏取り 2 回目）：ack は雲の走り待ち・済んだ待ち（waiting・ready・failed）の台帳を上書きしない（inbox-feed.ps1:315 と同じ形）。
#   訳：ack が waiting を上書きすると workflow が既定の job.yml になり、待っていた走りが見えないまま赤い行だけ残り、次の waiting が前の走りを見ずに字を畳んだ
if ($State -eq 'ack' -and $cur -and @('waiting', 'ready', 'failed') -contains [string]$cur['state']) {
  Kumo-Log ('ack は台帳を上書きしない（今は ' + [string]$cur['state'] + ' ' + [string]$cur['mark'] + '）'); Write-Output ('ack skipped ' + [string]$cur['state']); exit 0
}
$o = @{ state = $State; mark = $Mark; subj = $Subj; sha = $Sha; workflow = $Workflow; since = $now; at = $now }
if ($cur) {
  # 引数が空なら、前の台帳の値を引き継ぐ
  foreach ($k in @('mark', 'subj', 'sha', 'workflow', 'since')) { if (-not $o[$k] -and $cur.ContainsKey($k)) { $o[$k] = $cur[$k] } }
  if ($State -eq 'resumed' -or $State -eq 'ack') { if ($cur.ContainsKey('since') -and $cur['state'] -eq 'waiting') { $o['since'] = $cur['since'] } }
}
# 枠 1007：手元の待ちを名だけ（-Workflow local:w1002chk）で立てると、見張り（kumo-wait.ps1 の Get-KumoRun）は終わりの印を常駐の今の場所から探し、見つからず終わらなかった（12-23 の 14:25:40 は 15:51 に local-done-w1002chk.txt が出来ていたのに 16:28 に止まっとるかもが鳴った）。
#   名だけの時は local-run.ps1 の印の置き場（~/.claude/local-done-<名>.txt）に開いて台帳へ書く。道を渡された時は今まで通り
#   裏取り 1 回目（枠 1007b）：名を剥がさない。「local-done-<名>.txt」の形はそのファイルの名、ほかは local-done-<名>.txt
function Open-KumoLocalName([string]$wf) {
  if ($wf -notlike 'local:*') { return $wf }
  $n = $wf.Substring(6)
  if ($n -notmatch '^[A-Za-z0-9._-]+$') { return $wf }
  if ($n -match '^local-done-.+\.txt$') { return 'local:C:/Users/user/.claude/' + $n }
  return 'local:C:/Users/user/.claude/local-done-' + $n + '.txt'
}
if ($State -eq 'waiting' -and ([string]$o['workflow']) -like 'local:*') {
  $ln0 = ([string]$o['workflow']).Substring(6); $lw1 = Open-KumoLocalName ([string]$o['workflow'])
  if ($lw1 -ne [string]$o['workflow']) { $o['workflow'] = $lw1; Kumo-Log ('手元の待ちの名 ' + $ln0 + ' を終わりの印の道 ' + $lw1.Substring(6) + ' に開いた') }
}
# 枠 1007b：前の台帳が waiting の時、同じ走り（印と workflow が同じ）の立て直しなら起点（since）を引き継ぎ、赤い行も残す。
#   別の走りに替える時は、前の走りが済んだ（手元の印・時計で決まる）時だけ赤い行を畳む。雲の走りは決めずに残す（台帳は一本なので、上書きした後は誰も見ない）
$KumoSameRun = $false; $KumoPrevDone = $false
if ($State -eq 'waiting' -and $cur -and [string]$cur['state'] -eq 'waiting') {
  $cwf = Open-KumoLocalName ([string]$cur['workflow'])
  if ([string]$cur['mark'] -eq [string]$o['mark'] -and $cwf -eq [string]$o['workflow']) {
    $KumoSameRun = $true; if ([string]$cur['since']) { $o['since'] = [string]$cur['since'] }
  } elseif ($cwf -like 'local:*' -or $cwf -like 'clock:*') {
    try { $pr = @(Get-KumoRun @{ workflow = $cwf; mark = [string]$cur['mark'] }) | Where-Object { $_ -is [hashtable] } | Select-Object -Last 1; if ($pr -and [string]$pr.Status -eq 'completed') { $KumoPrevDone = $true } } catch { }
  }
} elseif ($State -eq 'waiting') {
  # 枠 1007c：畳むのは、台帳が無い（clear と同じ扱い）か、前の待ちが済んでいる（ready・failed・resumed）時だけ。
  #   前が ack か、台帳はあるのに読めない（ack の 900 秒・resumed の 5400 秒で Read-KumoWait が null を返す）時は、前の待ちが分からないので字を残す
  if (-not (Test-Path -LiteralPath $KumoPath)) { $KumoPrevDone = $true }
  elseif ($cur -and @('ready', 'failed', 'resumed') -contains [string]$cur['state']) { $KumoPrevDone = $true }
}
# 見込みの終わり（HH:mm・手元の時計）を epoch で台帳へ（2026-11-18）。resumed/ack では前の値を引き継ぐ。
if ($Eta -match '^([0-9]{1,2}):([0-9]{2})$') {
  $d = Get-Date -Hour ([int]$matches[1]) -Minute ([int]$matches[2]) -Second 0
  if ($d -lt (Get-Date)) { $d = $d.AddDays(1) }
  $o['eta'] = [int]($d.ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds
} elseif ($cur -and $cur.ContainsKey('eta') -and $State -ne 'waiting') { $o['eta'] = $cur['eta'] }
if ($State -eq 'waiting' -and -not $o['sha']) { Write-Error 'waiting には -Sha が要る'; exit 1 }
# 枠 1168 ウ（12-28・29 の過ち：三回落ちた物を、訳を並べずにまた走らせた）：同じ種類（手元＝走りの名・雲＝workflow と題、数字は見ない）が
#   24時間に三回以上落ちていれば、-Riyuu <訳（10字以上）> が無い waiting を台帳に書かずに断る（終了 4）。落ちの数は jou.js ochi-miru（ochita.json を写した履歴）。
#   錠は二件止めたら自分で外れる（jou.js の錠 u・掛け直らない）。jou.js が無い・読めない時は今まで通り。戻し方：この塊を消す。
if ($State -eq 'waiting') {
  $jouJs = Join-Path $PSScriptRoot 'jou.js'   # この台本の隣（入れた後は ~/.claude/jou.js）
  if (Test-Path -LiteralPath $jouJs) {
    $ju = $null
    try { $ju = ((& node $jouJs 'ochi-miru' $Root ([string]$o['workflow']) ([string]$o['subj']) 2>$null | Out-String).Trim() | ConvertFrom-Json) } catch { $ju = $null }
    if ($ju -and [int]$ju.n -ge 3) {
      $ry = ([string]$Riyuu).Trim()
      if ($ry.Length -ge 10) { Kumo-Log ('錠ウ：' + [string]$ju.kind + ' は24時間に ' + $ju.n + ' 回落ちている。訳つきで通した：' + $ry) }
      else {
        & node $jouJs 'on' 'u' 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) {
          $jt = $null; try { $jt = ((& node $jouJs 'tomete' 'u' ([string]$ju.kind) ([string]$o['mark']) 2>$null | Out-String).Trim() | ConvertFrom-Json) } catch { $jt = $null }
          $sr = ''; if ($jt) { $sr = [string]$jt.shiri }
          Kumo-Log ('錠ウ：' + [string]$ju.kind + ' は24時間に ' + $ju.n + ' 回落ちているので、訳の無い waiting を断った（' + [string]$o['mark'] + '）')
          Write-Output ('錠ウ（枠 1168）：同じ種類（' + [string]$ju.kind + '）が24時間に ' + $ju.n + ' 回落ちている。訳を並べずにまた走らせない。落ちた訳を三つ並べ、変えた所を -Riyuu "<訳>"（10字以上）で渡して登録し直す。台帳には書いていない' + $sr)
          exit 4
        } else { Kumo-Log ('錠ウは外れているので通した：' + [string]$ju.kind + ' ' + $ju.n + ' 回') }
      }
    }
  }
}
# 枠 557 三（2026-12-09）：登録より前に始まった走りも拾う（猶予 15分）。
#   訳：台帳は「登録より後（since−120秒）に始まった走り」か「窓の押した sha の走り」しか拾わなかった。
#     ①先に gh workflow run を起こして2分より後に登録すると、その走りは since の前なので外れた（12-08 21:28 の voice-m4a 48059920608）。
#     ②voice-m4a の collect が bot の commit の上で起こした check.yml は、渡した bot の sha が下の決め（枠 357）で窓の押しに替えられ、head_sha が噛み合わなかった（12-08 22:11 の check.yml 48067488792）。
#   直し：waiting を書く前に、渡された sha を頭に持つ走りを、今から 15分前までの間で探す。見つかれば、その走りの sha・runid を台帳へ書き、since をその走りの始まりに下げる（見張りの「since−120秒より後」の決めに入るように）。bot の sha への替えもしない。
#   作り値：環境変数 KUMO_FAKE_RUNS に走りの一覧の JSON（workflow_runs の形）の道を置くと、本物の API を引かずにそれを使う。
$KUMO_GRACE = 900
function Find-KumoEarlyRun($kw) {
  $sha0 = ([string]$kw['sha']).ToLower(); if ($sha0.Length -lt 7) { return $null }
  $wf = [string]$kw['workflow']; if (-not $wf) { $wf = 'job.yml' }
  $rp = [string]$kw['repo']; if ($rp -notmatch '^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$') { $rp = 'kfsr148-art/koushu-handan' }
  $runs = @()
  if ($env:KUMO_FAKE_RUNS) { $runs = @(((Get-Content -LiteralPath $env:KUMO_FAKE_RUNS -Raw -Encoding UTF8) | ConvertFrom-Json).workflow_runs) }
  else {
    $tok = Get-MailToken; if (-not $tok) { return $null }
    $r = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $rp + '/actions/workflows/' + $wf + '/runs?per_page=20') -Headers @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' } -TimeoutSec 20
    $runs = @($r.workflow_runs)
  }
  $runs = Select-KumoOwnRuns $runs ([string]$kw['mark'])   # 枠 992（裏取り 3 回目）：題の印で絞る（kumo-wait.ps1 の Get-KumoRun と同じ）。stall-<only> の走りを同じ sha の一番新しい走りとして取り違え、since が早まった（w993live1）
  $nowS = Kumo-Now; $best = $null; $bestAt = 0
  foreach ($x in $runs) {
    $hs = ([string]$x.head_sha).ToLower(); if (-not $hs.StartsWith($sha0)) { continue }
    $cAt = 0; try { $cAt = [int64](([datetimeoffset]::Parse([string]$x.created_at)).UtcDateTime - [datetime]'1970-01-01').TotalSeconds } catch { continue }
    # 枠 780（2026-12-16）：15分より前に始まった走りでも、まだ済んでいなければ拾う（15:13 に始まった voice-m4a を 15:33 に登録して「走りが拾えない」で落ちた）。済んだ古い走りは今まで通り拾わない
    if ((($cAt -lt ($nowS - $KUMO_GRACE)) -and ([string]$x.status -eq 'completed')) -or $cAt -le $bestAt) { continue }
    $sAt = $cAt; try { if ($x.run_started_at) { $sAt = [int64](([datetimeoffset]::Parse([string]$x.run_started_at)).UtcDateTime - [datetime]'1970-01-01').TotalSeconds } } catch { }
    $best = @{ RunId = [string]$x.id; HeadSha = [string]$x.head_sha; CreatedAt = $cAt; StartedAt = $sAt; Event = [string]$x.event }; $bestAt = $cAt
  }
  return $best
}
# 枠 972 の 2（2026-12-22・裏取り 8 回目・案A）：手で起こした走りは、題（display_title）に「（印 <印>）」が入っていれば、それをこの印の走りと見る。
#   起こす側が gh workflow run … -f mark=<印> で渡す（yt-yoyaku.yml・voice-m4a.yml・job.yml の run-name）。15分より前に始まって済んだ走りは拾わない。
#   題に印の入った走りがちょうど一本の時だけ返す（二本以上なら決めず、今までの sha の探し方に任せる）。見るのは workflow_dispatch の走りだけ（push の題は commit の文なので見ない）。
#   印つきで起こして待ちを立てるのは kumo-run.ps1 の一本（裏取り 9 回目）。
function Find-KumoMarkRun($kw) {
  $mk = [string]$kw['mark']; if (-not $mk) { return $null }
  $wf = [string]$kw['workflow']; if (-not $wf) { $wf = 'job.yml' }
  $rp = [string]$kw['repo']; if ($rp -notmatch '^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$') { $rp = 'kfsr148-art/koushu-handan' }
  $runs = @()
  if ($env:KUMO_FAKE_RUNS) { $runs = @(((Get-Content -LiteralPath $env:KUMO_FAKE_RUNS -Raw -Encoding UTF8) | ConvertFrom-Json).workflow_runs) }
  else {
    $tok = Get-MailToken; if (-not $tok) { return $null }
    $r = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $rp + '/actions/workflows/' + $wf + '/runs?per_page=30') -Headers @{ Authorization = ('Bearer ' + $tok); 'User-Agent' = 'koushu-watch'; Accept = 'application/vnd.github+json' } -TimeoutSec 20
    $runs = @($r.workflow_runs)
  }
  $mt = '（印 ' + $mk + '）'; $nowS = Kumo-Now; $hit = @()
  foreach ($x in $runs) {
    if ([string]$x.event -ne 'workflow_dispatch') { continue }   # 裏取り 9 回目：push の走りの題（commit の文）は見ない
    if (-not ([string]$x.display_title).Contains($mt)) { continue }
    $cAt = 0; try { $cAt = [int64](([datetimeoffset]::Parse([string]$x.created_at)).UtcDateTime - [datetime]'1970-01-01').TotalSeconds } catch { continue }
    if (($cAt -lt ($nowS - $KUMO_GRACE)) -and ([string]$x.status -eq 'completed')) { continue }
    $sAt = $cAt; try { if ($x.run_started_at) { $sAt = [int64](([datetimeoffset]::Parse([string]$x.run_started_at)).UtcDateTime - [datetime]'1970-01-01').TotalSeconds } } catch { }
    $hit += @{ RunId = [string]$x.id; HeadSha = [string]$x.head_sha; CreatedAt = $cAt; StartedAt = $sAt; Event = [string]$x.event }
  }
  if ($hit.Count -eq 1) { return $hit[0] }
  return $null
}
# 枠 739（2026-12-15）：-Repo が無い時は、押した sha を持つ倉から置き場を取る。
#   訳：10:36 に koushu-state の走り（deploy.yml）を -Repo なしで登録し、koushu-handan で探して「走りが拾えない」で落ちた。
#   koushu-handan の手元に無く koushu-state の手元にある sha なら kfsr148-art/koushu-state にする。どちらにも無ければ今まで通り。
if (-not $Repo -and $State -eq 'waiting' -and $o['sha'] -and ([string]$o['sha']) -match '^[0-9a-fA-F]{7,40}$') {
  $KumoHandanDir = 'C:/Users/user/Desktop/mahjong/koushu-handan'; $KumoStateDir = 'C:/Users/user/Desktop/mahjong/koushu-state'
  if ($env:KUMO_FAKE_REPODIRS) { $pp = $env:KUMO_FAKE_REPODIRS -split ';'; $KumoHandanDir = $pp[0]; $KumoStateDir = $pp[1] }
  & git -C $KumoHandanDir cat-file -e (([string]$o['sha']) + '^{commit}') 2>$null; $inHandan = ($LASTEXITCODE -eq 0)
  if (-not $inHandan -and (Test-Path -LiteralPath $KumoStateDir)) {
    & git -C $KumoStateDir cat-file -e (([string]$o['sha']) + '^{commit}') 2>$null
    if ($LASTEXITCODE -eq 0) { $Repo = 'kfsr148-art/koushu-state'; Kumo-Log ('-Repo なし：sha ' + ([string]$o['sha']) + ' は koushu-state の物なので置き場を koushu-state にした') }
  }
}
$early = $null
if ($State -eq 'waiting' -and $o['sha'] -and [string]$o['workflow'] -notlike 'clock:*' -and [string]$o['workflow'] -notlike 'local:*' -and ($env:KUMO_FAKE_RUNS -or -not $env:KUMO_FAKE)) {
  if ($Repo -match '^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$') { $o['repo'] = $Repo }
  try { $early = Find-KumoMarkRun $o; if ($early) { Kumo-Log ('題に印の入った走り ' + $early.RunId + ' を見つけた（' + $early.Event + '）') } } catch { Kumo-Log ('題に印の入った走りを探す試し：' + $_.Exception.Message) }   # 枠 972 の 2：印の入った走りを先に見る
  if (-not $early) { try { $early = Find-KumoEarlyRun $o } catch { Kumo-Log ('先に始まった走りを探す試し：' + $_.Exception.Message) } }
  if ($early) {
    $o['sha'] = $early.HeadSha; $o['runid'] = $early.RunId; $o['runat'] = [string]$early.StartedAt
    if ([int64]$early.CreatedAt -lt [int64]$o['since']) { $o['since'] = [string]$early.CreatedAt }
    Kumo-Log ('登録の前に始まった走り ' + $early.RunId + '（' + $early.Event + '・head ' + $early.HeadSha.Substring(0, 9) + '・始まり ' + ([datetime]'1970-01-01').AddSeconds([int64]$early.CreatedAt).ToLocalTime().ToString('HH:mm:ss') + '）を台帳に結んだ')
  }
}
# 枠 三百五十七（2026-11-26）：雲待ちは「自分が押した commit」の sha で待つ。渡された sha が bot の commit（post-publish-bot・card-relay などの自動の押し＝author 名が -bot で終わる）なら、走りが起きない commit なので、その手前の bot でない最新の commit（自分の押し）に替える。koushu-handan の置き場の時だけ。
if ($State -eq 'waiting' -and -not $early -and $o['sha'] -and (-not $Repo -or $Repo -eq 'kfsr148-art/koushu-handan') -and ([string]$o['workflow'] -eq 'check.yml' -or [string]$o['workflow'] -eq 'job.yml' -or [string]$o['workflow'] -eq 'state-deploy.yml')) {
  try {
    $an = (& git -C 'C:/Users/user/Desktop/mahjong/koushu-handan' log -1 --format=%an ([string]$o['sha']) 2>$null | Out-String).Trim()
    if ($an -match '-bot$') {
      $own = $null
      foreach ($ln in @(& git -C 'C:/Users/user/Desktop/mahjong/koushu-handan' log -40 --format='%H|%an' ([string]$o['sha']) 2>$null)) { $p = ([string]$ln).Split('|'); if ($p.Count -ge 2 -and $p[1] -notmatch '-bot$') { $own = $p[0]; break } }
      if ($own) { Kumo-Log ('渡された sha ' + ([string]$o['sha']).Substring(0, 9) + ' は bot の commit（' + $an + '）なので、自分の押し ' + $own.Substring(0, 9) + ' に替えて待つ'); $o['sha'] = $own }
    }
  } catch { }
}
# 枠 三百五十一（2026-11-26）：置き場（-Repo owner/name・既定は koushu-handan）を台帳へ。workflow が koushu-state の物なら -Repo kfsr148-art/koushu-state を付ける。
if ($Repo -match '^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$') { $o['repo'] = $Repo } elseif ($cur -and $cur.ContainsKey('repo') -and $State -ne 'waiting') { $o['repo'] = $cur['repo'] }
# 枠 三百五十一：waiting を書く時は、走りを始めた後に走りの一覧を（置き場・workflow・コミットで絞って）引き、runid を拾えるまで待ってから書く（最大約60秒）。
#   拾えない時は runid が空のまま台帳を書かず（404 を繰り返す元）、札を一通出して終わる（終了コード 3）。時計の待ち（clock:）・手元の待ち（local:）は走りが無いので対象外。
if ($State -eq 'waiting' -and -not $early -and -not $env:KUMO_FAKE -and [string]$o['workflow'] -notlike 'clock:*' -and [string]$o['workflow'] -notlike 'local:*') {
  $picked = $false
  for ($i = 0; $i -lt 7; $i++) {
    try { $mr = Find-KumoMarkRun $o; if ($mr) { $o['runid'] = [string]$mr.RunId; $o['runat'] = [string]$mr.StartedAt; $picked = $true; Kumo-Log ('題に印の入った走り ' + $mr.RunId + ' を拾った'); break } } catch { }   # 枠 972 の 2：起こしてすぐ一覧に出た印の走りを先に拾う
    try { $rr = Get-KumoRun $o; if ($rr.Found -and [string]$rr.RunId) { $o['runid'] = [string]$rr.RunId; $o['runat'] = [string]$rr.StartedAt; $picked = $true; break } } catch { Kumo-Log ('runid を拾う試し：' + $_.Exception.Message) }
    Start-Sleep -Seconds 9
  }
  if (-not $picked) {
    $why9 = [string]$script:KumoRunWhy; if (-not $why9) { $why9 = '拾えない元が分からない（走りを引く所まで行かなかった）' }   # 枠 992（棚 102）：拾えない元を訳に添える（sha が当たらない／題に別の印／一覧が読めない・token が取れない＝throw の道 など）
    try { & node (Join-Path $Root 'ochita.js') 'add' 'bango' ([string]$o['mark']) (([string]$o['subj']) -replace '"', '') ([string]$o['workflow'] + '・元：' + $why9 -replace '"', '') ('wf=' + [string]$o['workflow']) ('sha=' + [string]$o['sha']) ('repo=' + [string]$o['repo']) ('since=' + [string]$o['since']) 2>$null | Out-Null } catch { }   # 枠 918：異変にも出す。拾えた登録で消える。枠 972 の 2：sha・置き場・登録の刻も控え、見張り（Check-OchitaBango）が後で走りを引き直して外す
    Kumo-Log ('runid が拾えない：' + $o['mark'] + '（workflow=' + $o['workflow'] + '・repo=' + $o['repo'] + '・sha=' + $o['sha'] + '・元：' + $why9 + '）')
    try { Send-KumoNotice ('🪟 雲待ちに登録できません（走りが拾えない・' + $o['mark'] + '）') ('件名: ' + $o['subj'] + "`n走りの一覧を引いても、workflow=" + $o['workflow'] + '・repo=' + $(if ($o['repo']) { $o['repo'] } else { 'koushu-handan' }) + '・sha=' + $o['sha'] + " の走りが約60秒たっても見つかりませんでした。雲を起こしていないか、押した sha・workflow 名・置き場（-Repo）が違います。台帳には書いていません。") } catch { }
    Write-Output ('走りが拾えないので台帳を書かなかった：' + $o['mark']); exit 3
  }
}
# 枠 918（2026-12-19）：手元の検査・時計の待ちは雲の走りの番号が無いので、台帳の runid が空になっていた。何の走りかが分かる名を入れる（雲の走りで空のまま登録する道は無い：上の二つで拾い、拾えなければ書かずに終わる）
if ($State -eq 'waiting' -and -not [string]$o['runid']) {
  $w0 = [string]$o['workflow']
  if ($w0 -like 'local:*') { $o['runid'] = 'local:' + ([System.IO.Path]::GetFileNameWithoutExtension($w0.Substring(6)) -replace '^local-done-', '') } elseif ($w0 -like 'clock:*') { $o['runid'] = 'clock' }
}
if ($State -eq 'waiting' -and [string]$o['runid'] -match '^[0-9]+$') { try { & node (Join-Path $Root 'ochita.js') 'ok' 'bango' ([string]$o['mark']) 2>$null | Out-Null } catch { } }
# 枠 1007・1007b：窓が起きて続きを始めた時と、前の走りが済んでから別の待ちに替えた時だけ、前の待ちの赤い行（wake-warn.txt）を畳む。同じ走りの立て直し・前の走りが済んでいない時は残す
if ($State -eq 'resumed' -or ($State -eq 'waiting' -and -not $KumoSameRun -and $KumoPrevDone)) {
  if (Test-Path -LiteralPath $WakeWarnPath) { Remove-Item -LiteralPath $WakeWarnPath -Force -ErrorAction SilentlyContinue; Kumo-Log ('前の待ちの赤い行を畳んだ（' + $State + '）') }
}
# 枠 1043 の足し 8 の 2：台帳は一本なので、別の印の waiting で上書きする前に、前の待ち（waiting・ready・failed）を続きの指示ごと退け（kumo-wait-park.txt）へ覚える。
#   前は 12-25 02:10:37 の w1041-v376-pub が 02:09:48 の w1043-ato2b を上書きし、02:13 に終わった w1043-ato2b を誰も見なかった。同じ印で立て直す時は退けから外す
if ($State -eq 'waiting') {
  if ($cur -and @('waiting', 'ready', 'failed') -contains [string]$cur['state'] -and [string]$cur['mark'] -and [string]$cur['mark'] -ne [string]$o['mark']) {
    Add-KumoPark $cur (Get-KumoNextText)
    if (-not $Next) { Set-KumoNextText '' }   # 前の待ちの続きの指示を新しい待ちに付けない（退けの next= に移した）
    Kumo-Log ('前の待ち ' + [string]$cur['mark'] + '（' + [string]$cur['state'] + '）を退けへ覚えた（' + [string]$o['mark'] + ' を台帳に立てるため・枠 1043）')
  }
  if ([string]$o['mark']) { $rp0 = Remove-KumoPark ([string]$o['mark']); if ($rp0 -gt 0) { Kumo-Log ('退けにあった同じ印 ' + [string]$o['mark'] + ' を外した（立て直し）') } }
}
Write-KumoWait $o
if ($Next) { [System.IO.File]::WriteAllText($KumoNext, $Next, (New-Object System.Text.UTF8Encoding($true))) }
Kumo-Log ($State + ' ' + $o['mark'] + ' ' + $o['subj'])
Write-Output ($State + ' ' + $o['mark'])
