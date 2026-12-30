# 押し出しの共通の手。三つの台本（watch-notify / inbox-watch / notify-record）が読み込む。
#
# なぜ要るか（2026-08-25 の調べ）
#   ・押す口は三つあり、どれも同じ手元のリポジトリを使う。同時に押しに行くと
#     あとの側が弾かれる（remote rejected: cannot lock ref）。中身は失われないが、
#     その回は届かない。押し直しの仕掛けがどこにも無かった。
#   ・時間の上限は usage の push にしか付いていなかった。通信が詰まると、
#     残る二つはその回ごと固まる（見張りの穴の作り方と同じ）。
#   ・commit を引数なしで呼ぶと index に載っているものを**全部**拾う。
#     人が add した途中の変更が「usage: 更新」に呑まれる。呼ぶ側で必ず道を名指しすること。
#
# 使い方
#   . (Join-Path $PSScriptRoot 'git-push.ps1')
#   Git-CommitPush -Repo $repo -Paths @('usage.json') -Message 'usage: 更新' -Who 'usage'

$GitPushLog = Join-Path $PSScriptRoot 'git-push.log'

# 押し出しの錠（2026-08-28）。働き手が関門つきで押しているあいだ、見張りは押さずに見送る。
#
# なぜ要るか
#   ・関門（.githooks/pre-push が回す check-all --fast）は**約5分**かかる。
#     その5分のあいだに見張りが押すと遠くの先が動き、働き手の push は必ず弾かれる
#     （remote rejected: cannot lock ref）。2026-08-28 に四回続けて踏んだ。
#   ・見張りの押し出しは 06:00〜07:06 の65.6分で37回＝平均1分46秒ごと。
#     5分静かな間はこの一時間に一度しか無かったので、待っても当たらない。
#
# 決まり
#   ・錠があるあいだ、見張りは **commit までは済ませ、push だけを見送る**。
#     中身は次の回に届くので、失うものは無い。
#   ・錠には**置いた時刻**を書く。$PushLockMaxSec を過ぎた錠は**無効**として押す。
#     外し忘れで見張りが止まり続けることを防ぐ。
$PushLockPath   = Join-Path $PSScriptRoot 'push-lock.txt'
$PushLockMaxSec = 600      # 錠の効く上限（10分）。関門の約5分に対して倍の余裕を取る。
$PushGateSec    = 15       # 押す順番を待つ上限（秒）。取れなければこの回は見送り、次の回が出し直す
#   ＊45秒から縮めた（2026-09-04・見張りの×-1）。長く待つと**巡回が一分を超え**、
#     次の一分の起こしが「既に走っているので見送り」になる。見送りは task の結果に
#     0x800710E0 を残し、定時がそれを読むと「見張り×」に見える。待ちは短く。

# ---- 壊れた .git を自分で直す（2026-11-28・枠 四百十八）----
#   ブルースクリーンや急な電源断で、書きかけの .git の物が中身ゼロで残る（11-28 14:26 は koushu-state の index、09-09 は index と refs）。
#   壊れたままだと add も commit も全部 128 で落ち、押し直しても通らない（11-28 は 284 回落ちて、パネル・digest・写しが止まった）。
#   ＊index の頭4バイトが DIRC でなければ、控えに退けて今の HEAD から作り直す（作業中のファイルには触れない）。
#   ＊今の枝の控え（refs/heads/…）が40桁でなければ、origin の控えが読める時だけそれで書き戻す。
#   ＊index.lock がある間は触らない（git が書いている最中かもしれない）。
function Repair-GitBroken([string]$Repo, [string]$Who) {
  try {
    $gd = Join-Path $Repo '.git'
    if (-not (Test-Path -LiteralPath $gd -PathType Container)) { return }
    if (Test-Path -LiteralPath (Join-Path $gd 'index.lock')) { return }
    $hd = ''; try { $hd = [System.IO.File]::ReadAllText((Join-Path $gd 'HEAD')).Trim() } catch { }
    if ($hd -match '^ref: (refs/heads/[^ ]+)$') {
      $ref = $matches[1]; $rp = Join-Path $gd ($ref -replace '/', '\')
      if (Test-Path -LiteralPath $rp) {
        $rv = [System.IO.File]::ReadAllText($rp).Trim()
        if ($rv -notmatch '^[0-9a-f]{40}$') {
          $op = Join-Path $gd (($ref -replace '^refs/heads/', 'refs/remotes/origin/') -replace '/', '\')
          $ov = ''; if (Test-Path -LiteralPath $op) { $ov = [System.IO.File]::ReadAllText($op).Trim() }
          if ($ov -match '^[0-9a-f]{40}$') { Copy-Item -LiteralPath $rp -Destination ($rp + '.corrupt-' + (Get-Date -Format 'yyyyMMdd-HHmmss')) -Force; [System.IO.File]::WriteAllText($rp, $ov + [char]10); Git-Note $Who ('壊れた枝の控え ' + $ref + ' を origin の控えで書き戻した（枠 四百十八）') }
          else { Git-Note $Who ('壊れた枝の控え ' + $ref + ' は直せない（origin の控えも読めない）') }
        }
      }
    }
    $ix = Join-Path $gd 'index'
    if (-not (Test-Path -LiteralPath $ix)) { return }
    $b = New-Object byte[] 4; $fsx = [System.IO.File]::Open($ix, 'Open', 'Read', 'ReadWrite')
    try { $n = $fsx.Read($b, 0, 4) } finally { $fsx.Dispose() }
    if ($n -ge 4 -and [System.Text.Encoding]::ASCII.GetString($b) -eq 'DIRC') { return }
    $kept = $ix + '.corrupt-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
    Move-Item -LiteralPath $ix -Destination $kept -Force
    & git -C $Repo read-tree HEAD 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { Git-Note $Who ('壊れた index を作り直した（控え ' + (Split-Path -Leaf $kept) + '・枠 四百十八）') }
    else { Git-Note $Who ('index の作り直しが落ちた（' + $LASTEXITCODE + '）。控えは ' + (Split-Path -Leaf $kept)) }
  } catch { Git-Note $Who ('壊れた .git を直せなかった: ' + $_.Exception.Message) }
}

function Git-Note([string]$who, [string]$m) {
  try {
    Add-Content -LiteralPath $GitPushLog -Encoding UTF8 `
      -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t" + $who + "`t" + $m)
    # 記録が太らないよう、たまに古い行を落とす。
    $ln = @(Get-Content -LiteralPath $GitPushLog -Encoding UTF8)
    if ($ln.Count -gt 4000) {
      Set-Content -LiteralPath $GitPushLog -Value $ln[($ln.Count - 2000)..($ln.Count - 1)] -Encoding UTF8
    }
  } catch { }
}

# 一語を Windows の引数の書き方へ包む。空白や引用符を含む語だけ包む。
#   ＊commit の本文には空白も日本語も入る。包まないと語が割れる。
function Git-Q([string]$a) {
  if ($a -eq '') { return '""' }
  if ($a -notmatch '[\s"]') { return $a }
  $b = $a -replace '(\\*)"', '$1$1\"'      # 引用符の前の \ を倍にして \" にする
  $b = $b -replace '(\\+)$', '$1$1'        # 末尾の \ も倍にする（閉じ引用符を食わせない）
  return '"' + $b + '"'
}

# git を時間の上限つきで起こす。返すのは終了コード。
#   -1 … 時間切れで切った   -2 … 起こせなかった   -3 … 終了コードが読めなかった
# ＊**Start-Process -PassThru では ExitCode が読めない**（2026-08-25 実測。毎回 -3 になった）。
#   元の実装が「終了コード （空）」を記録していたのも同じ理由。
#   System.Diagnostics.Process を直に起こせば、WaitForExit のあとで確実に読める。
# ＊出はけを読み捨てないと、出力が多いときにパイプが詰まって終わらない。先に非同期で受ける。
function Git-Run([string[]]$argv, [int]$ms, [string]$who) {
  $p = $null
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName  = 'git.exe'
    $psi.Arguments = (($argv | ForEach-Object { Git-Q $_ }) -join ' ')
    $psi.UseShellExecute        = $false
    $psi.CreateNoWindow         = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError  = $true
    # 紙 1909（案 362）：押し・取り込み（push・pull・fetch）は、git 自身に「出し（送り受けの量）が 60 秒増えなければ止める」を渡す
    #   （http.lowSpeedLimit／lowSpeedTime・git が自分で止めるので錠も跡も残らない）。
    $vb = ''; for ($vi = 0; $vi -lt $argv.Count; $vi++) { if ($argv[$vi] -eq '-C') { $vi++; continue }; if ($argv[$vi] -notlike '-*') { $vb = $argv[$vi]; break } }
    if (@('push', 'pull', 'fetch') -contains $vb) { $psi.Arguments = '-c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60 ' + $psi.Arguments }
    $p = [System.Diagnostics.Process]::Start($psi)
    [void]$p.StandardOutput.ReadToEndAsync()
    $errTask = $p.StandardError.ReadToEndAsync()
    if (-not $p.WaitForExit($ms)) {
      # 紙 1909：書き込みの git（add・rm・commit・push・pull・rebase・fetch・reset）は時間で切らない（切ると index.lock・rebase-merge が残る。
      #   09-24 の commit 20 秒切りは 426 回の落ちを生んだ）。時間を過ぎたら一行控えて、終わるまで待つ。読むだけの git は今までどおり切る。
      if (@('add', 'rm', 'commit', 'push', 'pull', 'rebase', 'fetch', 'reset') -contains $vb) {
        Git-Note $who ('時間を過ぎたが書き込みの途中なので切らずに待つ（' + [int]($ms / 1000) + '秒）: git ' + ($argv -join ' '))
        $p.WaitForExit()
      } else {
        try { $p.Kill() } catch { }
        Git-Note $who ('時間切れで切った（' + [int]($ms / 1000) + '秒）: git ' + ($argv -join ' '))
        return -1
      }
    }
    $c = [int]$p.ExitCode
    if ($c -ne 0) {
      $e = ''
      try { $e = ($errTask.Result -replace '\s+', ' ').Trim() } catch { }
      # ＊長い言い分は**頭だけでなく尻も残す**（2026-09-21・控えの押し残し-1）。
      #   git の本当の訳（`fatal: …`）は**最後の行**に出る。頭160字だけ残すと、
      #   前に並ぶ「LF will be replaced by CRLF」の警告で埋まって訳が消える。
      #   09-20 03:30 の 128 がこれで、記録からは何が起きたのか分からなかった。
      if ($e.Length -gt 160) {
        $tail = ''
        try {
          $ls = @(($errTask.Result -split "`n") | ForEach-Object { $_.Trim() } | Where-Object { $_ })
          if ($ls.Count -gt 0) { $tail = $ls[$ls.Count - 1] }
          if ($tail.Length -gt 160) { $tail = $tail.Substring(0, 160) }
        } catch { }
        $e = $e.Substring(0, 160) + $(if ($tail) { ' … 末尾：' + $tail } else { '' })
        # 2026-11-21 枠 四十四（四十・丁）：切った言い分の全文を git-push-full.log に残す（どの綴りで落ちたかが記録に残らなかった・11-21 05:00 の home-backup）。
        #   ＊git-push.log の一行は今までどおり頭160字＋末尾（一覧が読めるように）。全文は別の記録へ。2MB を超えたら .1 へ回す。
        try {
          $GitFullLog = Join-Path $PSScriptRoot 'git-push-full.log'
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

# 押しが通らない印（2026-09-26・公開の止まり-2）。~/.claude/push-stuck.txt に「最初に落ちた刻<TAB>押し手<TAB>訳」。
#   ＊落ちた回に無ければ書く（あれば刻は動かさない）。どれかの押しが通れば消す。
#   ＊watch-notify はこの印が10分より古い間、終わりの札の全文を ntfy にも載せる（公開側の札が読めないため）。
function Set-PushStuck([bool]$ok, [string]$who, [string]$why) {
  $sp = Join-Path $env:USERPROFILE '.claude\push-stuck.txt'
  try {
    if ($ok) { if (Test-Path -LiteralPath $sp) { Remove-Item -LiteralPath $sp -Force -ErrorAction SilentlyContinue } ; return }
    if (-not (Test-Path -LiteralPath $sp)) {
      Set-Content -LiteralPath $sp -Encoding UTF8 -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t" + $who + "`t" + $why)
    }
  } catch { }
}

# 名指しした道だけを commit し、押す。弾かれたら pull --rebase して**一度だけ**押し直す。
#   ＊commit には必ず -- <道> を付ける。付けないと index の他人の分まで拾う。
#   ＊押し直しは一度きり。二度目も駄目なら記録に残して諦める（次の回が出し直す）。
# 返り値 … 0 なら届いた。それ以外は届いていない。
function Git-CommitPush {
  param(
    [Parameter(Mandatory = $true)][string]$Repo,
    [Parameter(Mandatory = $true)][string[]]$Paths,
    [Parameter(Mandatory = $true)][string]$Message,
    [string]$Who = 'push'
  )
  $__rp = Join-Path $PSScriptRoot 'role.ps1'; if (Test-Path -LiteralPath $__rp) { . $__rp; if (Test-SecondMachine) { Git-Note $Who '二台目（machine-role.txt が second）なので押さない'; return 0 } }   # 枠 1008：二台目は押さない（Git-CommitPush は番号 0 で戻る）。role.ps1 が無い時は first（今のまま）
  # ---- 空きが乏しい回は押さない（2026-09-12・見張りの止まり-1 ㉒）----
  #   ＊空き物理メモリが 1.5GB を切っている間は、push も commit もしない。
  #     控え（state.json・札）の書き出しは今までどおり続くので、値は次の回で運ばれる。
  #   ＊見送った回は heavy-skip.log に一行残す（黙って見送らない）。返すのは -6。
  #   ＊この日（09-12）の押しは、空き不足で外から殺された（背後の push が killed）。
  #   ＊**小さな押しは関門から外す**（2026-09-12 に足した）。state.json・札・板・訴え・使用量は
  #     数KBで1秒ほどなので、空きが乏しくても通す。止めるとパネルの最終確認が凍り、
  #     「見張りが止まっている」ように見える（12:24 のご指摘がこれ——見張りは動いていて、
  #     公開側の state.json だけが 10:58 で止まっていた）。
  # ---- 札と状態は小さい別の置き場 koushu-state へ押す（2026-11-19・本人の決め「丙」の続き）----
  #   ＊本体のリポジトリへ押すと、押すたびに本体の配信（約2分46秒・荷 748MB）が走り、パネルが3〜4分遅れた。
  #   ＊書く場所は今のまま（本体のリポジトリの直下）。押す時にここで koushu-state の写しへ写し、そちらへ押す。本体へは押さない。
  #   ＊それ以外の道（reports/ 等）が混ざっていれば、その分は今までどおり本体へ押す。
  $STATE_REPO = 'C:/Users/user/Desktop/mahjong/koushu-state'
  $STATE_NAMES = @('state.json', 'notices.json', 'notices-archive.json', 'archive-count.txt', 'latest-name.txt', 'seen.json', 'board.json', 'usage.json', 'pipe-warn.json', 'ntfy-sent.json', 'ntfy-latest.txt', 'status.md', 'estimates.json', 'last-reply.txt', 'vaio-snap.md', 'senko-vaio-snap.md')
  if (($Repo -replace '[\\/]+$', '') -match 'koushu-handan$' -and (Test-Path -LiteralPath (Join-Path $STATE_REPO '.git'))) {
    $toState = @(); $rest = @()
    foreach ($pp in $Paths) { $bn = [System.IO.Path]::GetFileName(([string]$pp).Replace('/', [char]92)); if (($STATE_NAMES -contains $bn) -or ($bn -like 'notices-*.json')) { $toState += $bn } else { $rest += $pp } }
    if ($toState.Count -gt 0) {
      # 2026-11-23 枠 二百二十三：雲の走りが koushu-state の notices.json へ足した札（eid が cloud-）を、VAIO の写しで上書きされる前に、VAIO の notices.json へ取り込む（adopt-cloud.js・読むだけの fetch は60秒に一度・失敗しても押しは止めない）。
      #   ＊取り込めば、次の押しで koushu-state へそのまま戻り（消えない）、digest-make.js もこの notices.json を読むので senko/digest.md にも載る。
      try { if (($toState -contains 'state.json') -or ($toState -contains 'notices.json')) { & node 'C:/Users/user/.claude/adopt-cloud.js' ($Repo.Replace([string][char]92, '/')) $STATE_REPO 2>$null | Out-Null } } catch { }
      # 2026-11-23 枠 百八十：センコ用の一枚 senko/digest.md（状態の一行＋読み印より後の札だけ）を、state.json・notices.json を押す時に書き直して一緒に運ぶ（digest-make.js・失敗しても押しは止めない）
      try { if (($toState -contains 'state.json') -or ($toState -contains 'notices.json')) { & node 'C:/Users/user/.claude/digest-make.js' ($Repo.Replace([string][char]92, '/')) 2>$null | Out-Null; if ((Test-Path -LiteralPath (Join-Path $Repo 'senko-digest.md')) -and ($toState -notcontains 'senko-digest.md')) { $toState += 'senko-digest.md' }; if ((Test-Path -LiteralPath (Join-Path $Repo 'senko-genjou.md')) -and ($toState -notcontains 'senko-genjou.md')) { $toState += 'senko-genjou.md' }; if ((Test-Path -LiteralPath (Join-Path $Repo 'senko-trouble.md')) -and ($toState -notcontains 'senko-trouble.md')) { $toState += 'senko-trouble.md' }; if ((Test-Path -LiteralPath (Join-Path $Repo 'senko-yoten.md')) -and ($toState -notcontains 'senko-yoten.md')) { $toState += 'senko-yoten.md' } } } catch { }   # 枠 941：YouTube の要点と見分け（yt-yoten.js が組む）も senko/yoten.md へ
      # 枠 974：枠ごとの「鈴・受領・始まり・札」の刻の一枚（tashikame-make.js が組む・中身が同じ間は840秒に一度だけ書き直す）も senko/tashikame.md へ。失敗しても押しは止めない
      #   裏取り 1 回目の直し（枠 974）：落ちを捨てない。終了コードが 0 でなければ git-push.log に一行（訳は tashikame-make.js が tashikame-fail.log に書く）
      try { if (($toState -contains 'state.json') -or ($toState -contains 'notices.json')) { & node 'C:/Users/user/.claude/tashikame-make.js' ($Repo.Replace([string][char]92, '/')) 2>$null | Out-Null; $tkEc = $LASTEXITCODE; if ($tkEc -ne 0) { Git-Note $Who ('tashikame-make.js が落ちた（終了コード ' + $tkEc + '・訳は tashikame-fail.log）') }; if ((Test-Path -LiteralPath (Join-Path $Repo 'senko-tashikame.md')) -and ($toState -notcontains 'senko-tashikame.md')) { $toState += 'senko-tashikame.md' } } } catch { Git-Note $Who ('tashikame-make.js を呼べなかった: ' + $_.Exception.Message) }
      $sp = @()
      foreach ($bn in $toState) { $src = Join-Path $Repo $bn; if (Test-Path -LiteralPath $src) { $dn = $(if ($bn -eq 'senko-digest.md') { 'senko/digest.md' } elseif ($bn -eq 'senko-genjou.md') { 'senko/genjou.md' } elseif ($bn -eq 'senko-trouble.md') { 'senko/trouble.md' } elseif ($bn -eq 'senko-yoten.md') { 'senko/yoten.md' } elseif ($bn -eq 'senko-tashikame.md') { 'senko/tashikame.md' } elseif ($bn -eq 'senko-vaio-snap.md') { 'senko/vaio-snap.md' } else { $bn }); $dd = Join-Path $STATE_REPO $dn; $ddir = Split-Path -Parent $dd; if (-not (Test-Path -LiteralPath $ddir)) { New-Item -ItemType Directory -Force -Path $ddir | Out-Null }; Copy-Item -LiteralPath $src -Destination $dd -Force; $sp += $dn } }   # senko-digest.md だけ koushu-state の senko/digest.md へ（枠 百八十）
      $ecS = 0
      if ($sp.Count -gt 0) { $ecS = Git-CommitPush -Repo $STATE_REPO -Paths $sp -Message $Message -Who $Who }
      if ($rest.Count -eq 0) { return $ecS }
      $Paths = $rest
    }
  }
  $SMALL_WHO = @('state', 'notices', 'board', 'pipe', 'usage', 'ready', 'status')
  # ---- 関門を二段にする（2026-09-14・関門の二段-1）----
  #   ＊軽い側（敷居 500MB・2026-09-18 に 768 から下げた）… 控えと札だけを触る押し。数KBで1秒ほどなので、空きが乏しくても通す。
  #     名指しは notices.json・notices-archive.json・state.json・board.json・usage.json・
  #     pipe-warn.json・ntfy-sent.json・ntfy-latest.txt と、末尾が -count.txt の綴り。
  #   ＊ntfy-latest.txt は頂いた名簿に無かったが足した。ntfy-sent の押しは
  #     ntfy-latest.txt と ntfy-sent.json を**必ず二つ一組**で運ぶので、片方が名簿の外だと
  #     「混ざる押し」として重い側へ落ち、二段にした意味がそのまま消える（この押しが
  #     いちばん凍っていた相手でもある）。中身は数KBの控えで、他の軽い綴りと同じ質。
  #   ＊重い側（敷居 1024MB・2026-09-18 に 1536 から下げた）… 本体・panel・check.js・ワークフロー・絵など、それ以外を含む押し。
  #   ＊**両方が混ざる押しは重い側**。一つでも軽い名簿に無い道があれば重い側で扱う。
  #   ＊見分けるのは押し手の名（$Who）ではなく**押す物の道**。名は付け間違えても道は嘘をつかない。
  #   ＊押し直しの印（push-pending.tsv）と毎分の巡回は今までのまま。
  $LIGHT_NAMES = @('notices.json', 'notices-archive.json', 'state.json', 'board.json',
                   'usage.json', 'pipe-warn.json', 'ntfy-sent.json', 'ntfy-latest.txt')
  $allLight = $true
  foreach ($pp in $Paths) {
    $bn = [System.IO.Path]::GetFileName(([string]$pp).Replace('/', [char]92))
    if (($LIGHT_NAMES -notcontains $bn) -and -not ($bn -like '*-count.txt')) { $allLight = $false; break }
  }
  # ---- 敷居を下げた（2026-09-18・押しの敷居-2）----
  #   ＊押し一回が実際に使う量を測ったら、**git-remote-https は最大9MB、git は合わせて最大26MB**。
  #     押しの間の空きの底も 998MB で、敷居の 768MB を割ってさえいなかった。
  #     つまり 768／1536MB は**実測の30〜40倍**の余裕で、守っている物に見合っていない。
  #   ＊今日の見送り三回（712MB・668MB・358MB）のうち、**500MB なら二回は通っていた**。
  #   ＊軽い側 768→500MB、重い側 1536→1024MB。**重い側の見送りは記録に一度も無い**ので、
  #     こちらは将来の重い押し（本体・絵）に備えた余裕を残したまま下げるだけ。
  $gateMb = $(if ($allLight) { 500 } else { 1024 })
  try {
    # 枠 898（2026-12-18）：空きは直に測らず free-mem.txt の控えを読む。控えが古い・無い時は -1 で、空きで見送らずに押す
    . 'C:\Users\user\.claude\free-mem-read.ps1'
    $freeMb = Get-FreeMemNote
    if ($freeMb -ge 0 -and $freeMb -lt $gateMb -and ($SMALL_WHO -notcontains $Who)) {
      try {
        Add-Content -LiteralPath (Join-Path $env:USERPROFILE '.claude\heavy-skip.log') -Encoding UTF8 `
          -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $Who.PadRight(10) + ' 空きが乏しいので押しを見送る（空き ' + $freeMb + 'MB・敷居 ' + $gateMb + 'MB・' + $(if ($allLight) { '軽い側' } else { '重い側' }) + '）：' + $Message)
      } catch { }
      Git-Note $Who ('空きが乏しいので押しを見送る（空き ' + $freeMb + 'MB・敷居 ' + $gateMb + 'MB・' + $(if ($allLight) { '軽い側' } else { '重い側' }) + '）')
      # ---- 押し直すための印を置く（2026-09-14・公開の遅れ-2）----
      #   ＊見送った押しは、いままで**そのまま捨てられていた**。この機械の空きは常に
      #     750〜990MB なので、関門の外に居ない押し手は一度も通らず、公開側が凍る
      #     （ntfy-sent が41時間古かったのがこれ）。
      #   ＊印は押し手ごとに一件だけ持つ（同じ押し手の古い印は入れ替える）。
      #     道と覚え書きも控え、次に空いた回へそのまま渡す。押し直すのは push-retry.ps1。
      try {
        $pend = Join-Path $env:USERPROFILE '.claude\push-pending.tsv'
        $keep = @()
        if (Test-Path -LiteralPath $pend) {
          foreach ($ln in (Get-Content -LiteralPath $pend -Encoding UTF8)) {
            if ($ln.Trim().Length -eq 0) { continue }
            if ((($ln -split "`t")[1]) -eq $Who) { continue }
            $keep += $ln
          }
        }
        $keep += ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t" + $Who + "`t" + $Message + "`t" + ($Paths -join ';'))
        Set-Content -LiteralPath $pend -Value $keep -Encoding UTF8
      } catch { }
      return -6
    }
  } catch { }

  # 錠を見る（2026-08-28・位置は commit の**前**）。
  #   ＊はじめは push の直前で見ていたが、それだと commit までは走ってしまう。
  #     働き手の側で「commit → 錠」の順に踏むと、その隙に見張りが押して**枝ごと**運び、
  #     錠が効いたかを確かめられない（2026-08-28 07:16:10 の commit を 16秒後の
  #     見張りが運んでしまい、こちらの push が Everything up-to-date になった）。
  #   ＊錠があるあいだは add も commit もしない。この回は丸ごと見送る。
  #     控えるはずだった中身は次の回で拾うので、失うものは無い。
  #   ＊上限（$PushLockMaxSec）を過ぎた錠は無効。外し忘れで見張りが止まり続けない。
  # 2026-11-22 枠 七十六：この錠は koushu-handan の関門つきの押しを守る物。置き場の別な koushu-state の押しは止めない（止めると state.json が錠の間ずっと届かない）。
  if ((Test-Path -LiteralPath $PushLockPath) -and -not (($Repo -replace '[\\/]+$', '') -match 'koushu-state$')) {
    $live = $false
    try {
      $head = @(Get-Content -LiteralPath $PushLockPath -Encoding UTF8)
      $at = [datetime]::Parse((($head[0]) -replace '^﻿', '').Trim())
      $age = [int]((Get-Date) - $at).TotalSeconds
      if ($age -lt $PushLockMaxSec) {
        $live = $true
        Git-Note $Who ('錠があるので、この回は丸ごと見送る（置いてから' + $age + '秒）')
      } else {
        Git-Note $Who ('錠が古い（' + $age + '秒・上限' + $PushLockMaxSec + '秒）。無効として進む')
      }
    } catch {
      Git-Note $Who '錠の時刻が読めない。無効として進む'
    }
    if ($live) { return 0 }
  }

  # ---- 押す者を一度に一人にする（2026-09-04・機械の詰まり-1 ③）----
  #   ＊この手を呼ぶ者は四人いる（board ／ notices ／ ntfy-sent ／ usage）。
  #     揃って走ると、**一巡回のうちに網ごしの押しが二度も三度も重なる**。
  #     固まりが「知らせの判定を終えた」の直後に集中するのは、
  #     その段で notices の押しが走り、続く使用量の段で usage の押しが走るため。
  #   ＊作りは変えない。**順番だけ**を付ける——名前つきの錠で、押すのは一度に一人。
  #     待つのは最大 $PushGateSec 秒。取れなければ**この回は見送り**、次の回が出し直す
  #     （呼ぶ側はもともと「届かなかった」を扱える）。
  #   ＊錠は add / commit も含めて掛ける。commit だけ先に走ると、
  #     待っている側が押すときに枝ごと運んでしまい、順番を付けた意味が薄れる。
  $gate = $null; $gotGate = $false
  try {
    # 名は `Local\ClaudeGitPushGate`。**`\` を落とさない**（2026-09-10・作法34 の型）。
    #   ＊落ちると `LocalClaudeGitPushGate` という**別の錠**になり、push-mine.ps1 と
    #     heavy-push.ps1 の錠と噛み合わない。常駐の四人は互いに待つが、手押し・重い押しとは
    #     待たなくなり、2026-09-04 の「24.7分の詰まり」の直しが半分しか効かない。
    # 2026-11-22 枠 七十六：koushu-state（札と状態の小さい置き場）への押しは別の錠にする。
    #   03:20:41〜03:39:56 に窓の手押し（koushu-handan・push-mine が同じ錠を握る）が19分続き、その間 state の押しが
    #   錠を15秒待って見送り（-4）続け、koushu-state への書き込みが 03:20:17〜03:38:19 の18分止まった。置き場が別なので、互いに待つ訳が無い。
    #   koushu-state の押し手（state・notices・usage・board・turn など）同士は、この別の錠で今までどおり一人ずつ。
    $gateName = 'Local\ClaudeGitPushGate'
    if (($Repo -replace '[\\/]+$', '') -match 'koushu-state$') { $gateName = 'Local\ClaudeGitPushGateState' }
    $gate = New-Object System.Threading.Mutex($false, $gateName)
    try { $gotGate = $gate.WaitOne($PushGateSec * 1000) }
    catch [System.Threading.AbandonedMutexException] { $gotGate = $true }
  } catch { $gate = $null; $gotGate = $true }   # 錠が作れない造りでは、今までどおり進む
  if (-not $gotGate) {
    Git-Note $Who ('ほかの押しが続いているので、この回は見送る（' + $PushGateSec + '秒待った）')
    return -4
  }
  try {

  # ---- 置き去りの index.lock を片付ける（2026-09-26・公開の止まり-2）----
  #   ＊git を時間の上限で切ると（Git-Run の Kill）、git が作った .git/index.lock が消えずに残る。
  #     以後の add / commit は全部「Unable to create '…/index.lock': File exists」で落ち、何も公開へ出ない。
  #     2026-09-24 15:32:33 に board の commit が20秒で切られ、15:32:13 の錠が残った。
  #     09-26 11:30 に見つけるまで約44時間、426回落ち続けた。
  #   ＊錠（押しの順番）を握っているこの時だけ、**押しの前**に見る。常駐（inbox-watch）の押しもみなここを通る。
  #     git.exe が一本も走っておらず、錠が**5分より古ければ**外して記録に一行残す（2026-09-26・再挑戦 1/3 で2分→5分）。
  #     走っている git が居る・錠が新しい回は触らない（本当に使っている錠を外さないため）。
  #   ＊作り値：$script:LockFakeGits に数を入れると、走っている git の数をその値とみなす。
  try {
    $lk = Join-Path $Repo '.git\index.lock'
    if (Test-Path -LiteralPath $lk) {
      $age = ((Get-Date) - (Get-Item -LiteralPath $lk).LastWriteTime).TotalMinutes
      $gits = $(if ($null -ne $script:LockFakeGits) { [int]$script:LockFakeGits } else { @(Get-Process -Name git -ErrorAction SilentlyContinue).Count })
      if ($age -ge 5 -and $gits -eq 0) {
        Remove-Item -LiteralPath $lk -Force -ErrorAction Stop
        Git-Note $Who ('置き去りの index.lock を外した（' + [int]$age + '分前の錠・走っている git 0本）')
      } else {
        Git-Note $Who ('index.lock はあるが触らない（' + [int]$age + '分前の錠・走っている git ' + $gits + '本）')
      }
    }
  } catch { Git-Note $Who ('index.lock を片付けられなかった: ' + $_.Exception.Message) }

  # 壊れた index・枝の控えは、押す前に直す（枠 四百十八）
  Repair-GitBroken $Repo $Who

  # ---- git が知らない道は、はじめから渡さない（2026-09-10・公開の止まり-1）----
  #   ＊notify-record は「消した写し（notices-*.json）」の名も道に混ぜる。公開側からも消すため。
  #     ところが commit が一度でも落ちると、その写しは**追跡されないまま**次の巡回で消される。
  #     以後 `git add` が `fatal: pathspec … did not match any files` で**丸ごと**止まり、
  #     続く commit も終了コード1（`error: pathspec … known to git`）を返す。
  #     ところが 1 は「commit するものが無い」と同じ番号で、下の判定が**成功として飲み込む**。
  #     こうして 2026-09-09 19:44 から 17時間半、notices.json が公開へ出なかった。
  #   ＊直しは二つ。①無い＋追跡もされていない道を落とす（下）。②pathspec の誤りを
  #     「何も無い」と取り違えない（下の $cc の判定）。
  #   ＊追跡の一覧は**一度だけ**引く。道ごとに git を起こすと、外した道の数だけ
  #     git-push.log が誤りで埋まる。
  $tracked = @()
  # ＊「追跡されている」は **HEAD にあるか**で見る（2026-09-28・notices の pathspec-1）。
  #   前は ls-files（索引）で見ていた。時間切れの add は包み（cmd\git.exe）だけが殺され、中の git は
  #   走り続けて**commit の後で**写しを索引に積む。その写しは HEAD に無いまま索引にだけ残り、
  #   後の片付けで消されると「追跡されている」と見なされて道に残る。add が索引から落とし、
  #   commit が pathspec で落ちる（09-28 03:44 の add 時間切れ → 09:00:18 に notices-1790534676.json で落ちた）。
  #   HEAD に無く手元にも無い道は外し、索引にだけ残っていれば索引からも降ろす。
  $tracked = @(); $staged = @()
  try { $tracked = @(& git.exe -C $Repo ls-tree -r --name-only HEAD) } catch { }
  try { $staged = @(& git.exe -C $Repo ls-files) } catch { }
  $keep = @(); $dropped = @()
  foreach ($p in $Paths) {
    if (Test-Path -LiteralPath (Join-Path $Repo $p)) { $keep += $p; continue }
    if ($tracked -contains $p) { $keep += $p; continue }   # HEAD にある＝消したことを記録できる
    $dropped += $p
  }
  if ($dropped.Count -gt 0) { Git-Note $Who ('git が知らない道を外した（' + $dropped.Count + '件）：' + ($dropped -join ' ')) }
  $unstage = @($dropped | Where-Object { $staged -contains $_ })
  if ($unstage.Count -gt 0) {
    [void](Git-Run (@('-C', $Repo, 'rm', '--cached', '-q', '--ignore-unmatch', '--') + $unstage) 15000 $Who)
    Git-Note $Who ('索引にだけ残っていた道を降ろした（' + $unstage.Count + '件）：' + ($unstage -join ' '))
  }
  if ($keep.Count -eq 0) { Git-Note $Who '渡せる道が残らなかった。この回は見送る'; return 0 }
  $Paths = $keep

  # ---- 枠 1071（2026-12-25）：公開へ出す字の中の、使う人の名の入った道を ~ に替えてから add する ----
  #   ＊C:\Users\名\・C:/Users/名/・/c/Users/名/・JSON の \\ の形。一代目・二代目・三代目のどの名でも。
  #   ＊字の書き物（json・md・txt・tsv・log）だけ。頭の BOM は残す。替えた道は記録に一行。
  #   ＊ここで落ちても押しは止めない（記録に一行残して、その書き物は今のまま）。
  foreach ($hp in $Paths) {
    try {
      $hf = [string]$hp; if (-not [System.IO.Path]::IsPathRooted($hf)) { $hf = Join-Path $Repo $hf }
      if (-not (Test-Path -LiteralPath $hf -PathType Leaf)) { continue }
      if ([System.IO.Path]::GetExtension($hf) -notmatch '^[.](json|md|txt|tsv|log)$') { continue }
      $hb = [System.IO.File]::ReadAllBytes($hf)
      $hbom = ($hb.Length -ge 3 -and $hb[0] -eq 0xEF -and $hb[1] -eq 0xBB -and $hb[2] -eq 0xBF)
      $hs = [System.Text.Encoding]::UTF8.GetString($hb); if ($hbom) { $hs = $hs.Substring(1) }
      $hn = [regex]::Replace($hs, '(?i)(?:[a-z]:|/[a-z])?(?:\\\\|\\|/)Users(?:\\\\|\\|/)[^\\/"''\s:*?<>|]+', '~')
      if ($hn -ne $hs) {
        [System.IO.File]::WriteAllText($hf, $hn, (New-Object System.Text.UTF8Encoding($hbom)))
        Git-Note $Who ('使う人の名の入った道を ~ に替えた：' + $hp)
      }
    } catch { Git-Note $Who ('名を伏せる所で落ちた（そのまま押す）：' + $hp + ' ' + $_.Exception.Message) }
  }

  $add = @('-C', $Repo, 'add') + $Paths
  [void](Git-Run $add 15000 $Who)
  # commit は -- で道を名指しする。ここが今回の眼目。
  # 2026-11-23 枠 百八十三：センコ用の一枚 senko/digest.md を押す commit は、説明文の本文に digest.md の中身を丸ごと入れる（一行目は今の件名のまま・list_commits で全文が読める）。命令行の上限を避けるため -F（ファイル）で渡す。
  $msgArgs = @('-m', $Message)
  try {
    if ($Paths -contains 'senko/digest.md') {
      $dp = Join-Path $Repo 'senko/digest.md'
      if (Test-Path -LiteralPath $dp) {
        $dg = [System.IO.File]::ReadAllText($dp, [System.Text.Encoding]::UTF8); if ($dg.Length -gt 90000) { $dg = $dg.Substring(0, 90000) + '…（長いので切った）' }
        $mf = Join-Path $env:TEMP ('koushu-commitmsg-' + [guid]::NewGuid().ToString('N') + '.txt')
        [System.IO.File]::WriteAllText($mf, ($Message + "`n`n" + $dg), (New-Object System.Text.UTF8Encoding($false)))
        $msgArgs = @('-F', $mf)
        try { Get-ChildItem -LiteralPath $env:TEMP -Filter 'koushu-commitmsg-*.txt' -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt (Get-Date).AddHours(-1) } | Remove-Item -Force -ErrorAction SilentlyContinue } catch { }
      }
    }
  } catch { }
  $com = @('-C', $Repo, 'commit', '--no-verify', '-q') + $msgArgs + @('--') + $Paths
  $cc = Git-Run $com 1500000 $Who   # 枠 1017・1018（12-24）：commit の上限を 20 秒から 25 分に（今朝 20 秒で切られ錠が残った）。写し git-push.ps1.bak-20261224-1017
  # ＊0・1 以外（128 の index.lock、-1 の時間切れなど）は commit が落ちている（2026-09-26・公開の止まり-2）。
  #   前はそのまま push へ進み、「押すものが無い」push が 0 を返して**成功として飲み込んでいた**。
  #   09-24 15:32〜09-26 11:30 の約44時間、何も出ていないのに押し手はどれも「届いた」と数えていた。
  if ($cc -ne 0 -and $cc -ne 1) {
    Git-Note $Who ('commit が落ちた（' + $cc + '）。この回は何も出ない')
    Set-PushStuck $false $Who ('commit ' + $cc)
    return $cc
  }
  # ＊1 は「commit するものが無い」。押すものも無いので、そのまま終える。
  #   ただし**押すべき commit が既に手元にあるなら**、それは運ぶ（前の回で commit だけ
  #   済んで push が落ちた形。飲み込むと永久に出ない）。
  if ($cc -eq 1) {
    $ahead = -1
    try {
      $o = (& git.exe -C $Repo rev-list --count 'origin/main..HEAD') | Select-Object -First 1
      $ahead = [int]([string]$o).Trim()
    } catch { }
    if ($ahead -le 0) { Set-PushStuck $true $Who ''; return 0 }
    Git-Note $Who ('commit するものは無いが、押していない commit が ' + $ahead + '件ある。押す')
  }

  # ---- 2026-12-22 枠 954：押す前に、まだ遠くに無い commit の足した行を secret-gate.js で見る（--no-verify で pre-push を通らない道なので、ここで見る）。
  #   1＝秘密の形が在った：押さずに戻る（場所と種類だけ secret-gate.log へ・字は出さない）。2＝見られなかった：一行言って押す。
  try {
    & node.exe (Join-Path $PSScriptRoot 'secret-gate.js') --unpushed $Repo | Out-Null
    $sg = $LASTEXITCODE
    if ($sg -eq 1) { Git-Note $Who '押さなかった：まだ押していない commit に秘密の形が在った（枠 954・場所は secret-gate.log）'; Set-PushStuck $false $Who 'secret-gate'; return 1 }
    if ($sg -eq 2) { Git-Note $Who 'secret-gate が見られなかったので、見ずに押す（枠 954）' }
  } catch { Git-Note $Who ('secret-gate を起こせなかったので、見ずに押す（枠 954）：' + $_.Exception.Message) }

  $push = @('-C', $Repo, 'push', '--no-verify', '-q', 'origin', 'main')
  $c = Git-Run $push 20000 $Who
  if ($c -eq 0) { Set-PushStuck $true $Who ''; return 0 }

  # ---- 2026-12-04 枠 503：koushu-state への押しは、弾かれたら最大5回まで押し直す ----
  #   ＊一回ごと：pull --rebase --autostash → 落ちたら必ず rebase --abort → 2〜8秒の揺らぎを置いて押し直す。
  #   ＊雲の走り（advice-sample・hotspots・senko-watch・order-in）も同じ形で押すので、同時に弾かれても揺らぎでずれる。
  #   ＊錠（ClaudeGitPushGateState）を握ったまま回るので、新しい回を始めるのは最初の押しから120秒以内に限る。
  #   ＊5回とも通らず、最後の pull --rebase も落ちていた時だけ、今までどおり古い写しを捨てて origin/main へ合わせる。
  if (($Repo -replace '[\\/]+$', '') -match 'koushu-state$') {
    $pull = @('-C', $Repo, 'pull', '--rebase', '--autostash', '-q', 'origin', 'main')
    $t0 = Get-Date; $lastPc = 0
    Git-Note $Who ('koushu-state：push が通らなかった（1/5・' + $c + '）。pull --rebase して押し直す')
    for ($i = 2; $i -le 5; $i++) {
      if (((Get-Date) - $t0).TotalSeconds -gt 120) { Git-Note $Who ('koushu-state：120秒を過ぎたので押し直しを打ち切る（' + ($i - 1) + '回押した）'); break }
      $lastPc = Git-Run $pull 90000 $Who
      if ($lastPc -ne 0) {
        $ab = Git-Run @('-C', $Repo, 'rebase', '--abort') 30000 $Who
        Git-Note $Who ('koushu-state：pull --rebase が通らなかった（' + $lastPc + '）。rebase --abort を打った（' + $ab + '）')
      }
      # 2026-12-07 枠 537 三：間を空けて出し直す（3・6・12・24秒＋揺らぎ0〜2秒。前は毎回2〜8秒）。120秒の打ち切りはそのまま。
      $w = [int](3000 * [math]::Pow(2, $i - 2)) + (Get-Random -Minimum 0 -Maximum 2000)
      Git-Note $Who ('koushu-state：' + $w + 'ms 待って押し直す（' + $i + '/5）')
      Start-Sleep -Milliseconds $w
      $c = Git-Run $push 20000 $Who
      if ($c -eq 0) { Git-Note $Who ('koushu-state：押し直しで通った（' + $i + '/5）'); Set-PushStuck $true $Who ''; return 0 }
      Git-Note $Who ('koushu-state：押し直しても通らなかった（' + $i + '/5・' + $c + '）')
    }
    if ($lastPc -ne 0) {
      # 2026-11-23 枠 二百二十三の逃げ道（最後の段だけに残す）：載せ直せない時は古い写しを捨てて origin/main へ合わせる。次の巡回で書き直して押す。
      $null = Git-Run @('-C', $Repo, 'fetch', '-q', 'origin', 'main') 60000 $Who
      $rs = Git-Run @('-C', $Repo, 'reset', '-q', '--hard', 'origin/main') 60000 $Who
      Git-Note $Who ('koushu-state：載せ直せなかったので古い写しを捨てて origin/main へ合わせた（' + $rs + '）。次の巡回で書き直して押す')
    }
    Git-Note $Who ('koushu-state：押し直しても通らなかった（' + $c + '）。次の回に持ち越す')
    Set-PushStuck $false $Who ('push ' + $c)
    return $c
  }

  Git-Note $Who ('push が通らなかった（' + $c + '）。pull --rebase して一度だけ押し直す')
  # --autostash を必ず付ける（2026-08-26）。
  #   ＊付けないと、手元に commit していない変更（report-latest.md など）があるだけで
  #     「error: cannot pull with rebase: You have unstaged changes.」で 128 になり、
  #     **押し直しが一度も成功しない**。2026-08-25 22:09（notices）と 22:16（usage）で実際に空振りした。
  #   ＊--autostash は退避と戻しを git がやる。人の作業中の変更には触れない。
  $pull = @('-C', $Repo, 'pull', '--rebase', '--autostash', '-q', 'origin', 'main')
  $pc = Git-Run $pull 90000 $Who
  if ($pc -ne 0) {
    # 途中で切れた rebase を残さない（2026-11-18）：残ると以後の自動 commit が切り離し HEAD に積まれ、push が全部弾かれてパネルが接続不良になる。
    $ab = Git-Run @('-C', $Repo, 'rebase', '--abort') 30000 $Who
    Git-Note $Who ('rebase --abort を打った（' + $ab + '）')
    # 2026-11-23 枠 二百二十三：koushu-state は雲の走りも書く（state.json の rl・notices.json の札・senko/cards）。VAIO の古い写しの commit が雲の commit と state.json でぶつかると、rebase が毎回落ちて VAIO の押しが止まり続ける（23:49 に6件積んで止まった）。
    #   ＊この置き場の中身（state・usage・digest）は VAIO が毎分丸ごと書き直す物なので、載せ直せない時は古い写しを捨てて origin/main へ合わせる（次の巡回で新しく書いて押す）。雲の札・rl は origin/main の側にあるので失わない。
    if (($Repo -replace '[\\/]+$', '') -match 'koushu-state$') {
      $null = Git-Run @('-C', $Repo, 'fetch', '-q', 'origin', 'main') 60000 $Who
      $rs = Git-Run @('-C', $Repo, 'reset', '-q', '--hard', 'origin/main') 60000 $Who
      Git-Note $Who ('koushu-state：載せ直せなかったので古い写しを捨てて origin/main へ合わせた（' + $rs + '）。次の巡回で書き直して押す')
    }
    Git-Note $Who ('pull --rebase が通らなかった（' + $pc + '）。押し直さない')
    Set-PushStuck $false $Who ('pull ' + $pc)
    return $pc
  }
  $c2 = Git-Run $push 20000 $Who
  if ($c2 -eq 0) { Git-Note $Who '押し直しで通った'; Set-PushStuck $true $Who '' }
  else { Git-Note $Who ('押し直しても通らなかった（' + $c2 + '）。次の回に持ち越す'); Set-PushStuck $false $Who ('push ' + $c2) }
  return $c2

  } finally {
    # 錠は必ず戻す。戻し忘れると、ほかの押し手が $PushGateSec 秒ずつ待たされる。
    if ($gate -and $gotGate) { try { $gate.ReleaseMutex() } catch { } }
    if ($gate) { try { $gate.Dispose() } catch { } }
  }
}
