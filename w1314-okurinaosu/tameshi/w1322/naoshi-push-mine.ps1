# push-mine.ps1 — **手で押すときも、常駐と同じ錠を通す**（2026-09-05・手押しの錠-1）。
#
# なぜ要るか
#   ＊常駐の押し（Git-CommitPush）は 2026-09-04 から名前つきの錠で一人ずつになった。
#     ところが**こちらが打つ `git push` は錠の外**で、しかも pre-push の検査が
#     この機械でいちばん重い（Edge を何枚も起こす）。
#     2026-09-04 12:24〜12:58、常駐の押しと重なって**24.7分の詰まり**を作った
#     （撮れた現場：ディスク 482.7%／msedge 5本／git 3本）。
#   ＊直しは「同じ錠を通す」だけ。**押しの中身は変えない**——`git push` をそのまま呼び、
#     pre-push の検査も今までどおり走る（`--no-verify` は付けない）。
#
# 使い方
#   powershell -NoProfile -ExecutionPolicy Bypass -File push-mine.ps1
#     -Repo <道>   … 既定は koushu-handan
#     -WaitSec <秒> … 錠を待つ上限（既定 600）。取れなければ押さずに終わる（次に押し直せばよい）
#   枠 1797：koushu-handan で「先を越された」で弾かれた時だけ、待って取り込んで押し直す（5 回まで）。
#     終わりの番号：6＝5 回とも先を越された／7＝先に入った commit と同じファイル（取り込まず）／8＝取り込みがぶつかった・戻せなかった
param(
  [string]$Repo = 'C:\Users\user\Desktop\mahjong\koushu-handan',
  [int]$WaitSec = 600,
  [int]$MaxRetry = 5,       # 枠 1797：追い越しで弾かれた時の押し直しの上限（koushu-handan の時だけ）
  [int]$RetryWaitSec = 30   # 枠 1797：弾かれてから取り込むまで待つ秒
)
# 枠 1166：二代目でも ~/.claude/onaji.txt の一行目が on の時だけ、この止めを通り越して一代目と同じ道（錠・secret-gate・git push と pre-push）を走る。何も飛ばさない・緩めない。一代目は Test-SecondMachine が偽なので今のまま。
#   元の行（枠 1008）：$__rp = Join-Path $PSScriptRoot 'role.ps1'; if (Test-Path -LiteralPath $__rp) { . $__rp; if (Test-SecondMachine) { exit 0 } }
$__rp = Join-Path $PSScriptRoot 'role.ps1'; if (Test-Path -LiteralPath $__rp) { . $__rp; if ((Test-SecondMachine) -and -not ((Test-Path -LiteralPath (Join-Path $PSScriptRoot 'onaji.txt')) -and ([string](@(Get-Content -LiteralPath (Join-Path $PSScriptRoot 'onaji.txt') -TotalCount 1 -Encoding UTF8 -ErrorAction SilentlyContinue))[0]).Trim() -ceq 'on')) { exit 0 } }   # 枠 1008：二台目はmain へ押さない（番号 0 で戻る）。role.ps1 が無い時は first（今のまま）
$ErrorActionPreference = 'Continue'

$gate = $null; $got = $false
try {
  $gate = New-Object System.Threading.Mutex($false, 'Local\ClaudeGitPushGate')
  $t0 = Get-Date
  try { $got = $gate.WaitOne($WaitSec * 1000) }
  catch [System.Threading.AbandonedMutexException] { $got = $true }
  $waited = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 1)
} catch { $gate = $null; $got = $true; $waited = 0 }

if (-not $got) {
  Write-Output ('錠が取れなかった（' + $WaitSec + '秒待った）。押していない。あとで押し直してください')
  exit 2
}
if ($waited -gt 1) { Write-Output ('錠を待った ' + $waited + '秒（常駐の押しが続いていた）') }

# 枠 1797：押しが「先に別の記録が入った」（追い越し）で弾かれた時だけ、待って・取り込んで・押し直す（koushu-handan の時だけ・5 回まで）。
#   錠は一度取ったまま。secret-gate・列の印（kakari oseru）・pre-push は押すたびに全部もう一度通す。
#   追い越し＝出た字に「遠くの commit（…）が手元に無く」か「fetch first」「non-fast-forward」があり、ほかの訳の字が一つも無く、
#   かつ fetch した後の origin/main に手元に無い commit が本当に在る時。ほかの訳が出た時は今と同じに git の番号で止まる。
#   弾かれたら：待つ（$RetryWaitSec 秒・Start-Sleep）→ fetch → 先に入った commit と自分の commit が触ったファイルを比べる
#   （一つでも同じなら取り込まずに 7 で止まる）→ git-heavy.sh で rebase -q --autostash origin/main（ぶつかれば rebase --abort で戻して 8）
#   → すぐ押し直す。5 回とも追い越されたら 6 で止まる（一代目だけ ntfy-say.ps1 で一通）。
function Get-PushReason([string[]]$Lines) {
  $t = ($Lines -join "`n")
  # 枠 1322：同じ刻に別の押しが先に入ると、遠くは「cannot lock ref 'refs/heads/…': is at … but expected …」
  #   「[remote rejected] … (incorrect old value provided)」で断る。これも追い越しに数え、その二行だけはほかの訳の字（remote rejected）に数えない
  $lockR = ($t -match "cannot lock ref 'refs/heads/[^']+': is at [0-9a-f]+ but expected [0-9a-f]+") -or ($t -match '\[remote rejected\] .*\(incorrect old value provided\)')
  $oikoshi = ($t -match '遠くの commit（[0-9a-f]+）が手元に無く') -or ($t -match 'fetch first') -or ($t -match 'non-fast-forward') -or $lockR
  if (-not $oikoshi) { return 'hoka' }
  $t2 = $t; if ($lockR) { $t2 = (@($Lines | Where-Object { $_ -notmatch "cannot lock ref 'refs/heads/[^']+': is at [0-9a-f]+ but expected|\[remote rejected\] .*\((incorrect old value provided|cannot lock ref)" }) -join "`n") }
  $hoka = @('(?m)^[ ]*NG ', 'NG [1-9][0-9]*件', 'ファイルが消える（', '台詞の二冊', '秘密の字か形', '構文が壊れている', '列の印', 'remote rejected', 'declined', 'Permission denied', 'Could not read from remote', '(?m)^fatal:')
  foreach ($p in $hoka) { if ($t2 -match $p) { return 'hoka' } }
  return 'oikoshi'
}
function Invoke-GitLines([string[]]$GitArgs) {
  # git の字（UTF-8）を化けさせずに受ける。受ける間だけ OutputEncoding を UTF-8 にして、出す前に戻す
  $oldEnc = $null
  try { $oldEnc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { $oldEnc = $null }
  $got = @(& git.exe @GitArgs 2>&1 | ForEach-Object { if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.Exception.Message } else { [string]$_ } })
  $rc = $LASTEXITCODE
  if ($oldEnc) { try { [Console]::OutputEncoding = $oldEnc } catch { } }
  return @{ Code = $rc; Lines = $got }
}
function Invoke-FetchRetry([string]$Repo) {
  # 紙 1911：押しの錠の中の fetch。作業場は倉の refs/remotes/origin/main を皆で分けるので、錠の外で誰かが同じ ref を
  #   書いていると「cannot lock ref」で落ちる。その字の時だけ 5 秒おいて 3 回まで取り直す（ほかの訳の落ちはそのまま返す）。
  $f = Invoke-GitLines @('-C', $Repo, 'fetch', '-q', 'origin')
  for ($i = 1; $i -le 3 -and $f.Code -ne 0 -and (($f.Lines -join "`n") -match 'cannot lock ref'); $i++) {
    Write-Output ('w1911 fetch retry ' + $i + '/3（cannot lock ref・5 秒おいて取り直す）：' + (($f.Lines | Select-Object -Last 1) -join ''))
    Start-Sleep -Seconds 5
    $f = Invoke-GitLines @('-C', $Repo, 'fetch', '-q', 'origin')
  }
  if ($f.Code -ne 0) { foreach ($l in $f.Lines) { Write-Output $l } }
  $global:LASTEXITCODE = $f.Code
}
function Restore-Dirty([string]$Repo, [hashtable]$Keep, [string[]]$Theirs = @()) {
  # 控えた作りかけと今の字を比べる。改行（CR）だけが違う時は控えの字に戻す。中身が違う・無い時は Bad
  # 枠 1314：先に入った commit が触っていないファイル（作りかけは取り込む前に $theirs と重ならないのを見てある）の中身が変わった時は、
  #   取り込みの間に常駐などが書き換えた字（state.json・ntfy-latest.txt）なので Bad にしない。今の字のまま残して押し進む
  $msgs = @(); $bad = $false
  $l1 = [System.Text.Encoding]::GetEncoding(28591)
  foreach ($f in @($Keep.Keys)) {
    $p = Join-Path $Repo $f
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { $msgs += ('作りかけのファイルが取り込みの後に無い（' + $f + '）'); $bad = $true; continue }
    $b0 = $Keep[$f]; $b1 = [System.IO.File]::ReadAllBytes($p)
    if ([System.Convert]::ToBase64String($b0) -ceq [System.Convert]::ToBase64String($b1)) { continue }
    if (($l1.GetString($b0) -replace "`r", '') -ceq ($l1.GetString($b1) -replace "`r", '')) {
      $tmp = $p + '.oshi1797.tmp'
      [System.IO.File]::WriteAllBytes($tmp, $b0)
      [System.IO.File]::Copy($tmp, $p, $true); Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
      $msgs += ('作りかけの改行を元の字に戻した（' + $f + '）')
    } elseif (-not ($Theirs -contains $f)) { $msgs += ('取り込みの間に別の手が書き換えた（' + $f + '）。今の字のまま') }
    else { $msgs += ('作りかけのファイルの字が取り込みで変わった（' + $f + '）'); $bad = $true }
  }
  return @{ Msgs = $msgs; Bad = $bad }
}
function Show-OshimaeYomi([string]$Repo) {
  # 紙 2018：取り込みの前に HEAD と origin/main を git merge-tree --write-tree で合わせてみて、ぶつかるファイルの名を一行ずつ出す（知らせるだけ）。
  #   merge-tree は木を倉に書くだけで、手元の木・索引・枝・HEAD は変えない。0＝ぶつかり無し・1＝在り。ほか（命令の無い古い git の 129 など）は黙って飛ばす。
  $keepRc = $global:LASTEXITCODE
  $t0 = Get-Date
  $m = Invoke-GitLines @('-C', $Repo, '-c', 'core.quotepath=false', 'merge-tree', '--write-tree', '--name-only', '--no-messages', 'HEAD', 'origin/main')
  $sec = [Math]::Round(((Get-Date) - $t0).TotalSeconds, 2)
  if ($m.Lines.Count -lt 1 -or ([string]$m.Lines[0]).Trim() -notmatch '^[0-9a-f]{40,64}$') { $global:LASTEXITCODE = $keepRc; return }   # 一行目が木の名でない（名の無い ref など）も黙って飛ばす
  if ($m.Code -eq 0) { Write-Output ('押す前の読み（紙 2018）：origin/main とのぶつかり無し（' + $sec + ' 秒）') }
  elseif ($m.Code -eq 1) {
    $names = @($m.Lines | Select-Object -Skip 1 | Where-Object { $_ } | Select-Object -Unique)
    Write-Output ('押す前の読み（紙 2018）：origin/main とぶつかるファイル ' + $names.Count + ' 本（知らせるだけ・取り込みは今までどおり・' + $sec + ' 秒）')
    foreach ($nm in $names) { Write-Output ('  ぶつかり：' + $nm) }
  }
  $global:LASTEXITCODE = $keepRc
}
function Repair-Autostash([string]$Repo, [int]$Stash0, [string[]]$Theirs = @()) {
  # 枠 1314：取り込みの間に常駐が作りかけのファイル（state.json・ntfy-latest.txt）を書き換えると、autostash が戻せずに stash に残る。
  #   そのファイルは常駐の新しい字のまま、ほかのファイルは stash の字へ戻す（戻し終えた stash@{0} は枠 1316 で落とす・下）。戻せなければ偽（今まで通り 8）
  $stash1 = @(& git.exe -C $Repo stash list).Count
  if ($stash1 -le $Stash0) { return @{ Ok = $true; Msgs = @() } }
  $hash0 = (& git.exe -C $Repo rev-parse -q --verify 'stash@{0}')
  $sf = @(& git.exe -C $Repo -c core.quotepath=false stash show --name-only 'stash@{0}' | Where-Object { $_ })
  $nowD = @(& git.exe -C $Repo -c core.quotepath=false diff --name-only HEAD | Where-Object { $_ })
  $kaki = @($sf | Where-Object { $nowD -contains $_ })
  $back = @($sf | Where-Object { -not ($nowD -contains $_) -and -not ($Theirs -contains $_) })
  $unm = @(& git.exe -C $Repo -c core.quotepath=false diff --name-only --diff-filter=U | Where-Object { $_ })
  $okS = ($sf.Count -gt 0) -and ($unm.Count -eq 0) -and (($kaki.Count + $back.Count) -eq $sf.Count)
  if ($okS -and $back.Count -gt 0) {
    & git.exe -C $Repo checkout 'stash@{0}' -- @back | Out-Null; if ($LASTEXITCODE -ne 0) { $okS = $false }
    & git.exe -C $Repo reset -q -- @back | Out-Null; if ($LASTEXITCODE -ne 0) { $okS = $false }
  }
  if (-not $okS) { return @{ Ok = $false; Msgs = @('autostash が戻せなかった（作りかけの変更は git stash に残っている）。押していない') } }
  # 枠 1316：全部戻せた（別の手が書き換えたファイルは今の字・ほかは stash の字）時は、この取り込みで増えた stash@{0} を一つだけ落とす。
  #   増えたのが一つでない・別の手の字のファイルが先に入った commit と重なる・stash@{0} が入れ替わった時は残す（戻せなかった変更の入った stash は残す）
  $drop = ($stash1 -eq ($Stash0 + 1)) -and (@($kaki | Where-Object { $Theirs -contains $_ }).Count -eq 0)
  if ($drop) {
    $h1 = (& git.exe -C $Repo rev-parse -q --verify 'stash@{0}')
    $bd = @(); if ($back.Count -gt 0) { $bd = @(& git.exe -C $Repo -c core.quotepath=false diff --name-only 'stash@{0}' -- @back | Where-Object { $_ }) }
    if (-not $h1 -or -not ($h1 -ceq $hash0) -or $bd.Count -gt 0) { $drop = $false }
  }
  if ($drop) { & git.exe -C $Repo stash drop -q 'stash@{0}' | Out-Null; if ($LASTEXITCODE -ne 0) { $drop = $false } }
  $nokoshi = '（stash@{0} は残した）'; if ($drop) { $nokoshi = '（戻し終えたので stash@{0} は落とした）' }
  return @{ Ok = $true; Msgs = @('autostash が戻せなかった（取り込みの間に別の手が書き換えた：' + (($kaki | Select-Object -First 5) -join '・') + '）。そのファイルは今の字のまま、ほか ' + $back.Count + ' 本は stash の字へ戻した' + $nokoshi) }
}
# 枠 1314：送れたら、送った commit の題の「紙 wNNNN-…」（「途中」の無い題だけ）を列（nidaime:narabi/narabi.json）で済みにする。
#   その枠の紙（x.kami）に在り・まだ済んでいない紙だけ。済みにするのは kakari.js の jouA と sumi（自分の取った紙でなければ sumi が断る）。
#   送れなかった押しの後で窓の sumi が錠アに断られ、後で送れても印が付かなかった（枠 1311 の紙）のを、送れた所で付ける
function Set-PushedSumi([string]$Repo, [string]$Kakari, [string[]]$Rows) {
  if (-not (Test-Path -LiteralPath $Kakari) -or -not $Rows -or $Rows.Count -eq 0) { return }
  $js = @'
const fs = require('fs'), path = require('path');
const K = require(process.argv[2]), repo = process.argv[3], rows = fs.readFileSync(process.argv[4], 'utf8').split(/\r?\n/).filter(Boolean);
process.env.KAKARI_NOFETCH = '1';
const st = process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : K.ghStore();
let who = process.env.KAKARI_ME || '';
if (!who) { try { who = fs.readFileSync(path.join(path.dirname(process.argv[2]), 'machine-role.txt'), 'utf8').trim().split(/\s+/)[0].toLowerCase() === 'second' ? 'nidaime' : 'ichidai'; } catch (e) { who = 'ichidai'; } }
const g = st.get('narabi/narabi.json'), d = g ? JSON.parse(g.text) : { items: [] }, seen = new Set();
for (const r of rows) {
  const i = r.indexOf('\t'), sha = r.slice(0, i), s = r.slice(i + 1);
  if (/\u9014\u4e2d/.test(s)) continue;
  for (const m of s.split('\uff08')[0].matchAll(/\bw[0-9]{4}-[0-9A-Za-z-]*[0-9A-Za-z]/g)) {
    const k = m[0] + '.md', w = K.wakuOfKami(k); if (!w || seen.has(k)) continue; seen.add(k);
    const x = d.items.find(y => y.waku === w);
    if (!x || x.sumi || !(x.kami || []).includes(k) || (x.kamiSumi || []).includes(k)) continue;
    const ja = K.jouA(w, { commits: [sha], since: 0, repo });
    if (ja.dame) { console.log('sumi-no ' + w + ' ' + k); continue; }
    const r2 = K.sumi(st, who, w, k);
    console.log('sumi ' + w + ' ' + k + ' ' + JSON.stringify(r2));
  }
}
'@
  $u8 = New-Object System.Text.UTF8Encoding($false)
  $jf = Join-Path ([System.IO.Path]::GetTempPath()) ('push-mine-1314-' + [guid]::NewGuid().ToString('N') + '.js')
  $rf = $jf + '.txt'
  try {
    [System.IO.File]::WriteAllText($jf, $js, $u8)
    [System.IO.File]::WriteAllText($rf, ($Rows -join "`n"), $u8)
    & node.exe $jf $Kakari $Repo $rf
    if ($LASTEXITCODE -ne 0) { Write-Output ('列の済みの印が付けられなかった（' + $LASTEXITCODE + '）。窓が kakari.js sumi で付ける') }
  } catch { Write-Output '列の済みの印が付けられなかった。窓が kakari.js sumi で付ける' }
  finally { Remove-Item -LiteralPath $jf, $rf -ErrorAction SilentlyContinue }
}

try {
  $isKH = ((Split-Path -Leaf $Repo.TrimEnd('\', '/')) -ieq 'koushu-handan')
  # 紙 1905：二代目の紙ごとの作業場（koushu-handan の worktree・枝 nidaime/w<紙>）を受ける。
  #   見分け：git dir と共通の git dir が違い、共通の git dir の親の名が koushu-handan。
  #   作業場では錠の中で fetch → origin/main が祖先でなければ取り込み（rebase）→ push origin HEAD:main。
  #   先を越されたら今と同じく 5 回まで。ほかの紙の commit と同じファイルでも取り込みに行き（作業場は紙一枚の物）、
  #   ぶつかれば rebase --abort で枝に残して 8。押せたら押した commit を一行出す（取り込みで名が変わるため）。
  $isWT = $false
  $rp = Invoke-GitLines @('-C', $Repo, 'rev-parse', '--path-format=absolute', '--git-common-dir', '--absolute-git-dir')
  if ($rp.Code -eq 0 -and $rp.Lines.Count -ge 2) {
    $cmn = ([string]$rp.Lines[0]).Trim() -replace '\\', '/'; $gdr = ([string]$rp.Lines[1]).Trim() -replace '\\', '/'
    if ($cmn.TrimEnd('/') -ine $gdr.TrimEnd('/') -and ((Split-Path -Leaf (Split-Path -Parent $cmn.TrimEnd('/'))) -ieq 'koushu-handan')) { $isWT = $true; $isKH = $true }
  }
  $bash = $null
  try { $bash = Join-Path (Split-Path (Split-Path (Get-Command git.exe -ErrorAction Stop).Source)) 'bin\bash.exe' } catch { $bash = $null }
  if (-not $bash -or -not (Test-Path -LiteralPath $bash)) { $bash = 'C:\Program Files\Git\bin\bash.exe' }
  $heavy = (Join-Path $PSScriptRoot 'git-heavy.sh') -replace '\\', '/'
  $repoF = $Repo -replace '\\', '/'
  if ($isWT) {
    Write-Output ('作業場（' + $Repo + '）から押す：fetch してから origin/main を取り込み、HEAD:main へ押す')
    Invoke-FetchRetry $Repo   # 紙 1911：錠の中・cannot lock ref は 5 秒おいて 3 回まで
    if ($LASTEXITCODE -ne 0) { Write-Output 'fetch が通らなかった。押していない'; exit 8 }
    & git.exe -C $Repo merge-base --is-ancestor origin/main HEAD
    if ($LASTEXITCODE -ne 0) {
      Show-OshimaeYomi $Repo   # 紙 2018：知らせるだけ
      if (-not (Test-Path -LiteralPath $bash) -or -not (Test-Path -LiteralPath $heavy)) { Write-Output 'git-heavy.sh か bash が無い。取り込まずに止めた。押していない'; exit 8 }
      # 枠 1322：作業場の初めの取り込みも、押し直しの取り込み（下の枠 1314）と同じに、常駐の書き換えで
      #   「cannot rebase: You have unstaged changes」で落ちた時は戻して取り込み直し（$MaxRetry 回まで）、戻せなかった autostash を戻す
      $theirsW = @(& git.exe -C $Repo -c core.quotepath=false diff --name-only 'HEAD...origin/main' | Where-Object { $_ })
      for ($w = 0; ; $w++) {
        $keepW = @{}
        foreach ($f in @(@(& git.exe -C $Repo -c core.quotepath=false diff --name-only HEAD) | Where-Object { $_ } | Sort-Object -Unique)) { $p = Join-Path $Repo $f; if (Test-Path -LiteralPath $p -PathType Leaf) { $keepW[$f] = [System.IO.File]::ReadAllBytes($p) } }
        $stash0W = @(& git.exe -C $Repo stash list).Count
        $oldEnc = $null
        try { $oldEnc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { $oldEnc = $null }
        $hvW = @(& $bash $heavy --repo $repoF -- rebase -q --autostash origin/main 2>&1 | ForEach-Object { [string]$_ })
        $rb = $LASTEXITCODE
        if ($oldEnc) { try { [Console]::OutputEncoding = $oldEnc } catch { } }
        $hvW | ForEach-Object { Write-Output $_ }
        if ($rb -eq 0) {
          $ra2 = Repair-Autostash $Repo $stash0W $theirsW; $ra2.Msgs | ForEach-Object { Write-Output $_ }
          if (-not $ra2.Ok) { exit 8 }
          $rd = Restore-Dirty $Repo $keepW $theirsW; $rd.Msgs | ForEach-Object { Write-Output $_ }
          if ($rd.Bad) { Write-Output '押していない'; exit 8 }
          break
        }
        $butsu = (($hvW -join "`n") -match 'CONFLICT')
        $yogore = (($hvW -join "`n") -match 'unstaged changes|uncommitted changes')
        $rm = (& git.exe -C $Repo rev-parse --git-path rebase-merge); $ra = (& git.exe -C $Repo rev-parse --git-path rebase-apply)
        $naka = ((Test-Path -LiteralPath (Join-Path $Repo $rm)) -or (Test-Path -LiteralPath (Join-Path $Repo $ra)) -or (Test-Path -LiteralPath $rm) -or (Test-Path -LiteralPath $ra))
        if ($naka) { & $bash $heavy --repo $repoF -- rebase --abort }
        if ($naka -or $yogore) {
          $ra2 = Repair-Autostash $Repo $stash0W $theirsW; $ra2.Msgs | ForEach-Object { Write-Output $_ }
          $rd = Restore-Dirty $Repo $keepW $theirsW; $rd.Msgs | ForEach-Object { Write-Output $_ }
          if ($ra2.Ok -and -not $rd.Bad -and -not $butsu -and $yogore -and $w -lt $MaxRetry) {
            Write-Output ('取り込みの間に別の手が作りかけを書き換えて取り込みが落ちた。元に戻して取り込み直す（' + ($w + 1) + '/' + $MaxRetry + '）'); continue
          }
        }
        if ($naka) { Write-Output ('取り込みがぶつかった（' + $rb + '）。rebase --abort で元に戻して止めた。commit は枝 ' + ((& git.exe -C $Repo branch --show-current) -join '') + ' に残っている。押していない') }
        else { Write-Output ('取り込みが始まらなかった（' + $rb + '）。押していない') }
        exit 8
      }
      Write-Output 'origin/main を取り込んだ（rebase）'
    }
  }
  $pushArgs = @('-C', $Repo, 'push'); if ($isWT) { $pushArgs = @('-C', $Repo, 'push', 'origin', 'HEAD:main') }
  $n = 0
  while ($true) {
    # 枠 954：pre-push の無い置き場（koushu-state など）でも、秘密の字と形を押す前に見る（字は出さない・場所だけ）。
    #   見つけた（1）時だけ押さずに終える。見張りが動かない（2）時は一行言って押す。
    $sg = Join-Path $PSScriptRoot 'secret-gate.js'
    if (Test-Path -LiteralPath $sg) {
      & node.exe $sg --unpushed $Repo
      $sgc = $LASTEXITCODE
      if ($sgc -eq 1) { Write-Output '秘密の字か形が押す commit に入っている。押していない（場所は上・記録は secret-gate.log）'; exit 3 }
      if ($sgc -ne 0) { Write-Output ('秘密の見張りが動かなかった（' + $sgc + '）。見ずに押す') }
    }
    # 枠 1173 ④：押す前に列で自分の印を見る（kakari.js oseru。見る枠＝KAKARI_WAKU と押す commit の題の「枠 N」「wN」）。
    #   外れていた（5）時だけ押さずに終える＝押さずに捨てて列に戻る。kakari.js が無い・見られない（5 以外）時は一行言って今まで通り押す。
    $kk = Join-Path $PSScriptRoot 'kakari.js'
    if (Test-Path -LiteralPath $kk) {
      & node.exe $kk oseru $Repo
      $kkc = $LASTEXITCODE
      if ($kkc -eq 5) { Write-Output '押す枠に自分の印が無い（もう一台が外した・取った）。押していない。押さずに捨てて列に戻る（kakari.js toru で取り直す）'; exit 5 }
      if ($kkc -ne 0) { Write-Output ('列の印が見られなかった（' + $kkc + '）。見ずに押す') }
    }
    if ($n -eq 0) { Write-Output '押します（pre-push の検査は今までどおり走ります）' }
    else { Write-Output ('押し直します（' + $n + '/' + $MaxRetry + '・pre-push の検査は今までどおり走ります）') }
    if (-not $isKH) {
      # koushu-handan でない置き場は今のまま一度だけ押す
      & git.exe -C $Repo push
      $code = $LASTEXITCODE
      Write-Output ('git push の終了コード ' + $code)
      exit $code
    }
    $oshiC = @((Invoke-GitLines @('-C', $Repo, 'log', '--format=%H%x09%s', 'HEAD', '--not', '--remotes')).Lines | Where-Object { $_ -match '^[0-9a-f]{40}\t' })   # 枠 1314：送る commit（済みの印に使う）
    $r = Invoke-GitLines $pushArgs
    $r.Lines | ForEach-Object { Write-Output $_ }
    $code = $r.Code
    Write-Output ('git push の終了コード ' + $code)
    if ($code -eq 0) {
      if ($isWT) { Write-Output ('押した commit ' + ((& git.exe -C $Repo rev-parse HEAD) -join '') + '（main へ）') }
      Set-PushedSumi $Repo $kk $oshiC
      exit 0
    }
    if ((Get-PushReason $r.Lines) -ne 'oikoshi') { exit $code }   # ほかの訳：今と同じにそこで止まる
    if ($n -ge $MaxRetry) {
      $msg = ($MaxRetry.ToString() + ' 回とも先を越された。押していない')
      Write-Output $msg
      $isSecond = $false; try { $isSecond = [bool](Test-SecondMachine) } catch { $isSecond = $false }
      $ns = Join-Path $PSScriptRoot 'ntfy-say.ps1'
      if ((-not $isSecond) -and (Test-Path -LiteralPath $ns)) {
        try {
          $bf = Join-Path ([System.IO.Path]::GetTempPath()) ('push-mine-1797-' + [guid]::NewGuid().ToString('N') + '.txt')
          [System.IO.File]::WriteAllText($bf, $msg + "`n" + $Repo, (New-Object System.Text.UTF8Encoding($false)))
          & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $ns -Title $msg -BodyFile $bf | Out-Null
          Remove-Item -LiteralPath $bf -ErrorAction SilentlyContinue
        } catch { }
      }
      exit 6
    }
    Write-Output ('先を越された。' + $RetryWaitSec + ' 秒待ってから取り込む')
    Start-Sleep -Seconds $RetryWaitSec
    Invoke-FetchRetry $Repo   # 紙 1911：同じ取り直し
    if ($LASTEXITCODE -ne 0) { Write-Output 'fetch が通らなかった。押し直さない'; exit $code }
    $new = @(& git.exe -C $Repo rev-list HEAD..origin/main)
    if ($new.Count -eq 0 -or -not $new[0]) { Write-Output '追い越しの字は出たが、origin/main に手元に無い commit が無い。押し直さない'; exit $code }
    Show-OshimaeYomi $Repo   # 紙 2018：知らせるだけ
    $theirs = @(& git.exe -C $Repo -c core.quotepath=false diff --name-only 'HEAD...origin/main' | Where-Object { $_ })
    $mine = @(& git.exe -C $Repo -c core.quotepath=false diff --name-only 'origin/main...HEAD' | Where-Object { $_ })
    $same = @($mine | Where-Object { $theirs -contains $_ })
    if ($isWT -and $same.Count -gt 0) { Write-Output ('先に入った commit と同じファイルに触っている（' + (($same | Select-Object -First 5) -join '・') + '）。作業場なので取り込みに行く（ぶつかれば 8）'); $same = @() }   # 紙 1905
    if ($same.Count -gt 0) {
      Write-Output ('先に入った commit と同じファイルに触っている（' + (($same | Select-Object -First 5) -join '・') + '）。取り込まずに止めた。押していない')
      exit 7
    }
    # 作りかけ（まだ commit していない変更・新しいファイル）が先に入った commit と同じファイルなら、取り込まずに止める
    $dirtyT = @(@(& git.exe -C $Repo -c core.quotepath=false diff --name-only HEAD) | Where-Object { $_ } | Sort-Object -Unique)
    $dirtyU = @(@(& git.exe -C $Repo -c core.quotepath=false ls-files --others --exclude-standard) | Where-Object { $_ })
    $sameD = @(@($dirtyT + $dirtyU) | Where-Object { $theirs -contains $_ })
    if ($sameD.Count -gt 0) {
      Write-Output ('作りかけの変更が先に入った commit と同じファイルに在る（' + (($sameD | Select-Object -First 5) -join '・') + '）。取り込まずに止めた。押していない')
      exit 7
    }
    # 作りかけの字を控える（autostash を戻した時に core.autocrlf が改行だけ変える事がある。その時は元の字に戻す）
    $keep = @{}
    foreach ($f in $dirtyT) { $p = Join-Path $Repo $f; if (Test-Path -LiteralPath $p -PathType Leaf) { $keep[$f] = [System.IO.File]::ReadAllBytes($p) } }
    $stash0 = @(& git.exe -C $Repo stash list).Count
    if (-not (Test-Path -LiteralPath $bash) -or -not (Test-Path -LiteralPath $heavy)) { Write-Output 'git-heavy.sh か bash が無い。取り込まずに止めた。押していない'; exit 8 }
    $oldEnc = $null
    try { $oldEnc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { $oldEnc = $null }
    $hv = @(& $bash $heavy --repo $repoF -- rebase -q --autostash origin/main 2>&1 | ForEach-Object { [string]$_ })
    $rb = $LASTEXITCODE
    if ($oldEnc) { try { [Console]::OutputEncoding = $oldEnc } catch { } }
    $hv | ForEach-Object { Write-Output $_ }
    if ($rb -ne 0) {
      # 枠 1314：本当にぶつかった（CONFLICT）時だけ止める。autostash を作った後に常駐が書き換えて
      #   「cannot rebase: You have unstaged changes」で落ちた時は、戻してから取り込み直す（押し直しの数に数える）
      $butsu = (($hv -join "`n") -match 'CONFLICT')
      $yogore = (($hv -join "`n") -match 'unstaged changes|uncommitted changes')
      $rm = (& git.exe -C $Repo rev-parse --git-path rebase-merge); $ra = (& git.exe -C $Repo rev-parse --git-path rebase-apply)
      $naka = ((Test-Path -LiteralPath (Join-Path $Repo $rm)) -or (Test-Path -LiteralPath (Join-Path $Repo $ra)) -or (Test-Path -LiteralPath $rm) -or (Test-Path -LiteralPath $ra))
      if ($naka) { & $bash $heavy --repo $repoF -- rebase --abort }
      if ($naka -or $yogore) {
        $ra2 = Repair-Autostash $Repo $stash0 $theirs; $ra2.Msgs | ForEach-Object { Write-Output $_ }; $okA = $ra2.Ok
        $rd = Restore-Dirty $Repo $keep $theirs
        $rd.Msgs | ForEach-Object { Write-Output $_ }
        if ($okA -and -not $rd.Bad -and -not $butsu -and $yogore -and $n -lt $MaxRetry) {
          $n++; Write-Output ('取り込みの間に別の手が作りかけを書き換えて取り込みが落ちた。元に戻して取り込み直す（' + $n + '/' + $MaxRetry + '）'); continue
        }
        if ($naka) { Write-Output ('取り込みがぶつかった（' + $rb + '）。rebase --abort で元に戻して止めた。押していない') }
        else { Write-Output ('取り込みが始まらなかった（' + $rb + '）。押していない') }
      } else {
        Write-Output ('取り込みが始まらなかった（' + $rb + '）。押していない')
      }
      exit 8
    }
    $ra2 = Repair-Autostash $Repo $stash0 $theirs; $ra2.Msgs | ForEach-Object { Write-Output $_ }
    if (-not $ra2.Ok) { exit 8 }
    $rd = Restore-Dirty $Repo $keep $theirs
    $rd.Msgs | ForEach-Object { Write-Output $_ }
    if ($rd.Bad) { Write-Output '押していない'; exit 8 }
    $n++
    $short = $new[0].Substring(0, 7); if ($new.Count -gt 1) { $short = $short + ' ほか' + ($new.Count - 1) + '件' }
    Write-Output ('押し直し ' + $n + '/' + $MaxRetry + '・先に入った物 ' + $short)
  }
} finally {
  if ($gate -and $got) { try { $gate.ReleaseMutex() } catch { } }
  if ($gate) { try { $gate.Dispose() } catch { } }
}
