# push-plan.ps1 — 知らせを押す（ntfy）か・札にするかを決める所、そして ntfy へ送る所は、ここ一つ（2026-11-22・本人の枠 七十九・九十六・九十八）。
#
# 決まり：本人が手を動かす必要があるかで三つに分ける（Get-PushPlan）。
#   push  … 手が要る（ヨシ待ち・済んだ仕事の札〔本人がセンコに「パネルを見て」と言う〕・窓が落ちた／見張りが途切れた／公開の詰まり・
#            待ち手が居ない・止まっとるかも・合図と受領の食い違い〔手の「橋」が逃げ道〕・新しい線 など）。札を立て、押し通知を送る。
#   card  … 札は立てるが押さない（枠 九十六：延びています・点検・走り出し／終了予定／まだ回っている・定時の「順調」）。
#   quiet … 手が要らない（使用量の敷居・機械が自分で起こした／起こし直した・定時の再起動の知らせ・雲の走りの落ち〔窓は rewake が起こす〕・
#            届いた先の食い違いのうち panel の版／センコの読み印／まとめて写すの残り〔直すのは窓と見張り〕）。札も押しも出さない。
#   ＊card と quiet は記録 notice-quiet.tsv に一行だけ残す。分からない題は push（手が要る物を落とさない側へ倒す）。
#
# 送る所（枠 九十八）：ntfy.sh へ POST するのは **Send-PushNtfy 一つだけ**。
#   watch-notify.ps1（Push-Ntfy）・ntfy-say.ps1・heavy-gate.ps1・heavy-life.ps1・daily-notice.ps1 は、みなここを呼ぶ。
#   after-reboot.ps1・pipe-check.ps1・compare-dest.js・stop-gate.js・stop-steps.js・inbox-watch.ps1・kumo-wait.ps1 などは ntfy-say.ps1 を通る。
#   （after-reboot.ps1・pipe-check.ps1 の 'https://ntfy.sh/' は話題の無い根への GET＝生きているかの確かめで、送りではない）
#
# 例外（枠 百九十五・棚 #7・2026-11-23）：雲の check.yml の二か所（🚨 自動検査が落ちました／⚠ 公開の大きさ・800MB 以上）は、雲の中から ntfy へ直に送る。雲は VAIO の上限の数（ntfy-count.txt）も決めの置き場も読めないので、ここを通せない。
#   ＊二つの題は Get-PushPlan で『push』（手が要る）に当たる事を 2026-11-23 に確かめた（雲の直送が決めと食い違わない）。題を替える時は、ここで push のままかを確かめる。
#   ＊雲の直送は一日の数に数えない（少なくて、落ちた時・公開が膨らんだ時だけ）。release-stable.ps1 は VAIO の台本なので Send-PushNtfy を通した。
# 上限（枠 九十六 ③）：一日 20件（ntfy-count.txt＝日付<TAB>件数。送れた回だけ、どの道から送っても一つに数える）。
#   上限に達したら、**ヨシ待ち（題が 😼／🙋 で始まる、または -Yoshi）だけは止めずに押す**。ほかは押さず記録だけ（notice-quiet.tsv）。
#
# 作り値（作法14）：PUSH_FAKE_SEND＝送る代わりに一行書く置き場（本物の ntfy を叩かない）／PUSH_COUNT_PATH＝数の置き場／
#   PUSH_PLAN_LOG＝記録の置き場／PUSH_SENT_LOG＝送った記録の置き場。
#   ＊作法34：\d \s \w は使わない。
$PUSH_QUIET_RE = @(); $PUSH_QUIET_RE_W2054 = @(
  '使用量が [0-9]+% を越えました',
  '^🪟 届いた先の食い違い：(panel の版|センコの読み印|まとめて写すの残り)',
  '^🪟 自動の続きが止まった（起こした）',
  '^🪟 窓を起こし直しました',
  '^✅ 戻りました',
  '^📚 棚の出し入れ',   # 枠 百七十七：棚へ入れた・書き足しただけの札はまとめて写すにも押し通知にも出さない（記録だけ）
  '^🔁 落とします',
  '^⏭ 定時の再起動は見送った',
  '^☁️ 雲の走りが落ちた'
)
$PUSH_CARD_ONLY_RE = @(
  # 紙 2054：延びを押さない決め（枠96）を外した（前の字：'延びています'）
  '^😸 ',
  # 紙 2054：点検を押さない決め（枠96）を外した（前の字：'^✅ 再起動の後の点検'）
  # 紙 2054：点検を押さない決め（枠96）を外した（前の字：'点検（返事不要）'）
  '^😺 現在も順調',
  '^😺 今日の知らせのまとめ',   # 枠 515（棚 40）：一日一枚のまとめは札だけ（鳴らさない）
  '^😽 終わったにゃ'   # 枠 548（棚 40 案C）：済んだ仕事の知らせは札だけ（7日で42件鳴って動かれず）
)
$PUSH_YOSHI_RE = '^(😼|🙋)'
$PUSH_DAILY_MAX = 20

function Get-PushPlan([string]$Title) {
  $t = ([string]$Title).Trim()
  foreach ($re in $PUSH_QUIET_RE) { if ($t -match $re) { return 'quiet' } }
  foreach ($re in $PUSH_CARD_ONLY_RE) { if ($t -match $re) { return 'card' } }
  return 'push'
}
function Get-YoshiBtnKey { try { $kp = $(if ($env:PUSH_BTN_TOPIC_PATH) { $env:PUSH_BTN_TOPIC_PATH } else { 'C:/Users/user/.claude/yoshi-btn-topic.txt' }); if (Test-Path -LiteralPath $kp) { return (([string](Get-Content -LiteralPath $kp -Raw -Encoding UTF8)).TrimStart([char]0xFEFF).Trim()) } } catch { }; return '' }
function Test-PushYoshi([string]$Title) { return ([string]$Title).Trim() -match $PUSH_YOSHI_RE }
function Get-PushCountPath { if ($env:PUSH_COUNT_PATH) { return $env:PUSH_COUNT_PATH } else { return 'C:/Users/user/.claude/ntfy-count.txt' } }
function Get-PushCount {
  try {
    $cp = Get-PushCountPath
    if (Test-Path -LiteralPath $cp) {
      $p = (([string](Get-Content -LiteralPath $cp -Raw -Encoding UTF8)).TrimStart([char]0xFEFF).Trim()) -split "`t"
      if ($p.Count -ge 2 -and $p[0] -eq (Get-Date -Format 'yyyy-MM-dd')) { return [int]$p[1] }
    }
  } catch { }
  return 0
}
# 上限で止まるか（ヨシ待ちは止まらない）。送る前の早い見分けに使う。
function Test-PushCapped([string]$Title, [switch]$Yoshi) {
  if ($Yoshi -or (Test-PushYoshi $Title)) { return $false }
  return $false   # 紙 2054：一日20件の上限（枠96）を外した（前の字：return ((Get-PushCount) -ge $PUSH_DAILY_MAX)）
}
function Write-QuietNotice([string]$Title, [string]$Body, [string]$From) {
  try {
    $one = (([string]$Body) -replace '[\r\n\t]+', ' ').Trim(); if ($one.Length -gt 200) { $one = $one.Substring(0, 200) }
    $qp = $(if ($env:PUSH_PLAN_LOG) { $env:PUSH_PLAN_LOG } else { 'C:/Users/user/.claude/notice-quiet.tsv' })
    Add-Content -LiteralPath $qp -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t" + $From + "`t" + $Title + "`t" + $one) -Encoding UTF8
  } catch { }
}

# 枠 1037 足し 2（2026-12-24）：「合図と受領の食い違い」の知らせに、鈴を返した訳を一行足す（kurabe-ng.json＝kurabe-check.js が返した時に書く）。
#   ＊返していれば「返した訳：枠 N の鈴を返した（刻）・足りない枠：枠 M…／訳」、返していなければ「返した訳：返していない（比べ表は揃っていた）」。読めなければ足さない。
#   ＊作り値：PUSH_KURABE_NG＝kurabe-ng.json の置き場。
function Add-BellBackWhy([string]$Title, [string]$Body) {
  if (([string]$Title) -notmatch '食い違い：合図と受領') { return $Body }
  $kp = $(if ($env:PUSH_KURABE_NG) { $env:PUSH_KURABE_NG } else { 'C:/Users/user/.claude/kurabe-ng.json' })
  $line = ''
  try {
    $kj = ((([System.IO.File]::ReadAllText($kp)) -replace '^\uFEFF', '') | ConvertFrom-Json)
    if ($kj.ok -eq $false) {
      $no = '番号なし'; $mm = [regex]::Match([string]$kj.bell, '枠[ 　]*([0-9]+)'); if ($mm.Success) { $no = '枠 ' + $mm.Groups[1].Value }
      $at = [string]$kj.at; if ($at.Length -ge 16) { $at = $at.Substring(5, 11) }
      $ms = @($kj.missing | Where-Object { $_ -ne $null } | ForEach-Object { '枠 ' + $_ })
      $line = '返した訳：' + $no + ' の鈴を返した（' + $at + '）・足りない枠：' + $(if ($ms.Count) { $ms -join '・' } else { 'なし' }) + $(if ([string]$kj.why) { '／' + [string]$kj.why } else { '' })
    } elseif ($kj.ok -eq $true) { $line = '返した訳：返していない（比べ表は揃っていた）' }
  } catch { }
  if (-not $line) { return $Body }
  if ([string]$Body) { return ([string]$Body + "`n" + $line) }
  return $line
}

# ntfy へ送るただ一つの口。返り値：'200' など HTTP の数（送った）／'card'・'quiet'（決めで押さない）／'capped'（上限）／'notopic'。
function Send-PushNtfy {
  param(
    [string]$Title,
    [string]$Body = '',
    [string]$From = '',
    [string]$Priority = '3',
    [string]$Click = '',
    [string]$Icon = '',
    [string]$Actions = '',
    [switch]$Yoshi
  )
  $Body = Add-BellBackWhy $Title $Body
  $plan = Get-PushPlan $Title
  if ($plan -ne 'push') { Write-QuietNotice $Title $Body ($From + '（' + $plan + '）'); return $plan }
  $yo = ($Yoshi -or (Test-PushYoshi $Title))
  $n = Get-PushCount
  if ($false -and -not $yo -and $n -ge $PUSH_DAILY_MAX) { Write-QuietNotice $Title $Body ($From + '（上限 ' + $n + '/' + $PUSH_DAILY_MAX + '）'); return 'capped' }
  $code = ''
  if ($env:PUSH_FAKE_SEND) {
    try { Add-Content -LiteralPath $env:PUSH_FAKE_SEND -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t" + $From + "`t" + $Title + "`t" + $Priority + "`t" + $(if ($yo) { 'yoshi' } else { '' }) + "`t" + $(if ($yo -and -not $Click -and (Get-YoshiBtnKey)) { 'click:付く' } elseif ($Click) { 'click:渡された' } else { 'click:無し' })) -Encoding UTF8 } catch { }
    $code = '200'
  } else {
    $topic = ''
    try { $topic = (([string](Get-Content -LiteralPath 'C:/Users/user/.claude/rc-ntfy-topic.txt' -Raw -Encoding UTF8)).TrimStart([char]0xFEFF)).Trim() } catch { }
    if (-not $topic) { Write-QuietNotice $Title $Body ($From + '（話題名が読めない）'); return 'notopic' }
    $text = [string]$Body
    if (-not $text) { $text = [string][char]0x200B }   # 本文が空だと ntfy が "triggered" を入れるので幅ゼロ空白で潰す
    $tmp = [System.IO.Path]::GetTempFileName()
    try {
      [System.IO.File]::WriteAllText($tmp, $text, (New-Object System.Text.UTF8Encoding($false)))
      $enc = '=?UTF-8?B?' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Title)) + '?='
      $pr = [string][math]::Max(1, [math]::Min(5, [int]$Priority))
      $hx = @('-H', ('Title: ' + $enc), '-H', ('Priority: ' + $pr), '-H', 'Cache: no')
      # 2026-11-23 枠 二百八（棚 #10）：ヨシ待ちの知らせには、押すとパネルが開いて、# の後ろの鍵でヨシの釦の話題を覚える Click を付ける（# の後ろはサーバーへ送られない）。鍵は公開の所へ書かない。
      if ($yo -and -not $Click) { $bk = Get-YoshiBtnKey; if ($bk) { $Click = 'https://kfsr148-art.github.io/koushu-handan/panel.html#k=' + $bk } }
      if ($Click) { $hx += @('-H', ('Click: ' + $Click)) }
      if ($Icon) { $hx += @('-H', ('Icon: ' + $Icon)) }
      if ($Actions) { $hx += @('-H', ('Actions: ' + $Actions)) }
      $code = (& curl.exe -s -S --max-time 20 -w '%{http_code}' -o NUL @hx --data-binary ('@' + $tmp) ('https://ntfy.sh/' + $topic) 2>$null | Out-String).Trim()
    } catch { $code = '' }
    finally { try { [System.IO.File]::Delete($tmp) } catch { } }
  }
  if ($code -eq '200') {
    try { Set-Content -LiteralPath (Get-PushCountPath) -Value ((Get-Date -Format 'yyyy-MM-dd') + "`t" + ($n + 1)) -Encoding UTF8 } catch { }
  }
  try {
    $sp = $(if ($env:PUSH_SENT_LOG) { $env:PUSH_SENT_LOG } else { 'C:/Users/user/.claude/push-sent.tsv' })
    Add-Content -LiteralPath $sp -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "`t" + $From + "`t" + $Title + "`t" + $(if ($code) { $code } else { '応答なし' }) + "`t" + $(if ($code -eq '200') { [string]($n + 1) } else { [string]$n })) -Encoding UTF8
  } catch { }
  return $code
}
