# tameshi.ps1 (w1341, paper w1341-hyou-wake-10) -- the proof bench for the place where the second machine's
#   runner closes a paper: Close-Waku (and, in the fixed runner, New-AkashiHyou). It runs those functions AS THEY
#   ARE in the runner file given (-Mae = w1338-tobasu/mae.ps1, before the fix; -Ato = w1341-hyou/ato.ps1, after),
#   on a copy of the queue and a fake answer whose last line is MARK: OWARI.
#   * KEEP THIS FILE ASCII-ONLY. Japanese words are built with \u escapes (same as mae.ps1).
#   * How the runner is run "as it is": the runner file is parsed (PowerShell AST, nothing in it is run at parse
#     time) and every top-level function definition is taken word for word. Only the few script values those
#     functions read are set here ($Root, $Slot, $U8, $Onaji, $KakariSec, $log, $tagS, env KAKARI_ME); the head
#     of the runner (role, lock, gh listing, claude) is NOT run. Each case runs in its own scope.
#   * Nothing real is touched (same shutters as w1338-tobasu/juuroku-mae.js and w1340-sorou/tameshi.ps1):
#     - the queue and the paper: KAKARI_STORE = a copy folder (kakari.js never calls gh; narabi/narabi.json there).
#     - the helper: -Root = a copy folder holding copies of ~/.claude/kakari.js and sumi-akashi.js only
#       (jou.js, kimari-yomu.js, tebanasu.js, push-mine.ps1, kami-in.js are NOT copied). Invoke-Kakari runs
#       node <copy Root>\kakari.js. env NIDAIME_FAKE_KAKARI is taken off.
#     - KAKARI_HOME, KAKARI_SAIYUSEN_DIR, KAKARI_JIBUN_DIR, AKASHI_DIR: copy folders (kakari.js's default paths
#       never point at the real ~/.claude).
#     - git: KAKARI_REPO = a small fake clone made here (tane -> bare -> clone, with origin/main), KAKARI_NOFETCH=1.
#       sumi-akashi.js's commitOk also READS the real koushu-state (cat-file / merge-base only, no fetch, no write);
#       that read can not be shut off without changing kakari.js, and it writes nothing.
#     - claude, gh, ntfy, git push: never called (Close-Waku does not call them; no fake claude is needed because
#       the fake answer is given straight to Close-Waku). NIDAIME_FAKE_GH is set to an exit-1 ps1 anyway.
#     - NIDAIME_MUTEX: a name of this run only.
#   * Fake answers (-Kotae): commit = names the fake repo's main commit; kazu = one line "<label with the kanji
#     for count>: 3"; nashi = no commit and no count. All end in MARK: OWARI.
#   * Out: one JSON line per case to stdout and to <Oki>\kekka.jsonl:
#     {dai, kotae, kami, cmd (sumi | kaesu, as Close-Waku logged it), hyou (proof table written), shouKazu,
#      kakari (the helper's answer), uketa (the paper became kamiSumi / the frame sumi), kotowatta (the helper said
#      nokori / tashikame / dame), narabi {sumi, kamiSumi, nokori, tashikame, taken, akashiModoshi}, ms}
#     and a last line {hon: {kakari sha1 before/after, koushu-state nidaime refs before/after}, kawaranai}.
#   Use: powershell -NoProfile -ExecutionPolicy Bypass -File tameshi.ps1 [-Dai mae,ato] [-Kotae commit,kazu,nashi]
#          [-Mae <ps1>] [-Ato <ps1>] [-Oki <dir>] [-Hon <dir of the real .claude>]
#     -Oki must not exist yet (nothing is deleted, so a used folder is refused).
param(
  [string[]]$Dai = @('mae', 'ato'),
  [string[]]$Kotae = @('commit', 'kazu', 'nashi'),
  [string]$Mae = (Join-Path $PSScriptRoot '..\w1338-tobasu\mae.ps1'),
  [string]$Ato = (Join-Path $PSScriptRoot 'ato.ps1'),
  [string]$Oki = (Join-Path $env:TEMP ('tameshi1341-' + (Get-Date -Format 'HHmmss') + '-' + $PID)),
  [string]$Hon = (Join-Path $env:USERPROFILE '.claude'),
  [string]$State = (Join-Path $env:USERPROFILE 'Desktop\mahjong\koushu-state'),
  # -Sha <hex>: the number the commit answer names (default: the fake repo's origin/main). Kept apart from $sha
  #   (PowerShell names are not case-sensitive), so the parameter is $KotaeSha with the alias Sha.
  [Alias('Sha')][string]$KotaeSha = '',
  # w1341-3 fast-forward: -Fun <minutes> (0 = off, as before) with -Ippon <minutes a paper takes> (default 4.4, the
  #   median of one paper in the record) makes round(Fun / Ippon) answers, taken from -Mix in turn (repeated when
  #   short). Each case gets i and its fake minute (fun = i * Ippon, the clock is not moved, only labelled).
  #   -Mix takes commit / kazu / nashi / fusha (fusha = a commit answer naming -FuSha, a number not in any main).
  [double]$Fun = 0,
  [double]$Ippon = 4.4,
  [string[]]$Mix = @('commit', 'nashi', 'kazu', 'fusha', 'nashi', 'commit', 'nashi'),
  [string]$FuSha = '0123456789ab'
)
$ErrorActionPreference = 'Stop'
$U8 = New-Object System.Text.UTF8Encoding($false)
function J([string]$s) { return [regex]::Unescape($s) }
foreach ($d in $Dai) { if ($d -ne 'mae' -and $d -ne 'ato') { Write-Output ('NG  -Dai takes mae / ato, not ' + $d); exit 2 } }
foreach ($k in $Kotae) { if (@('commit', 'kazu', 'nashi', 'fusha') -notcontains $k) { Write-Output ('NG  -Kotae takes commit / kazu / nashi / fusha, not ' + $k); exit 2 } }
if ($Fun -gt 0) {
  foreach ($k in $Mix) { if (@('commit', 'kazu', 'nashi', 'fusha') -notcontains $k) { Write-Output ('NG  -Mix takes commit / kazu / nashi / fusha, not ' + $k); exit 2 } }
  if ($Ippon -le 0 -or $Mix.Count -lt 1) { Write-Output 'NG  -Ippon must be above 0 and -Mix not empty'; exit 2 }
  $nFun = [int][math]::Round($Fun / $Ippon); if ($nFun -lt 1) { $nFun = 1 }
  $Kotae = @(0..($nFun - 1) | ForEach-Object { $Mix[$_ % $Mix.Count] })
}
if ($FuSha -notmatch '^[0-9a-fA-F]{7,40}$') { Write-Output ('NG  -FuSha takes 7 to 40 hex, not ' + $FuSha); exit 2 }
if ($KotaeSha -and $KotaeSha -notmatch '^[0-9a-fA-F]{7,40}$') { Write-Output ('NG  -Sha takes 7 to 40 hex, not ' + $KotaeSha); exit 2 }
if (Test-Path -LiteralPath $Oki) { Write-Output ('NG  -Oki is there already (nothing is deleted, give a new folder): ' + $Oki); exit 2 }
foreach ($n in 'kakari.js', 'sumi-akashi.js') { if (-not (Test-Path -LiteralPath (Join-Path $Hon $n))) { Write-Output ('NG  no ' + $n + ' in ' + $Hon); exit 2 } }
$nd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $nd) { Write-Output 'NG  node not found'; exit 2 }
[void](New-Item -ItemType Directory -Force -Path $Oki)
$jsonl = Join-Path $Oki 'kekka.jsonl'

# ---- what the real things look like before (to see that nothing real was written)
function Get-Hon {
  $ka = (Get-FileHash -LiteralPath (Join-Path $Hon 'kakari.js') -Algorithm SHA1).Hash.ToLower().Substring(0, 12)
  $ErrorActionPreference = 'Continue'
  $refs = @(& git.exe -C $State for-each-ref '--format=%(refname) %(objectname:short=12)' refs/heads/nidaime refs/remotes/origin/nidaime 2>$null) -join ' | '
  return [ordered]@{ kakari = $ka; nidaime = $refs }
}
$hon0 = Get-Hon

# ---- the runner files: parse, take the top-level functions word for word
$fnText = @{}; $fnHas = @{}
foreach ($d in $Dai) {
  $p = $(if ($d -eq 'mae') { $Mae } else { $Ato })
  if (-not (Test-Path -LiteralPath $p)) { Write-Output ('NG  no runner file for ' + $d + ': ' + $p); exit 2 }
  $tk = $null; $er = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path -LiteralPath $p).Path, [ref]$tk, [ref]$er)
  if ($er -and $er.Count) { Write-Output ('NG  ' + $d + ' does not parse: ' + $er.Count + ' error(s)'); exit 2 }
  $fns = @($ast.EndBlock.Statements | Where-Object { $_ -is [System.Management.Automation.Language.FunctionDefinitionAst] })
  $names = @($fns | ForEach-Object { $_.Name })
  foreach ($must in 'Close-Waku', 'Invoke-Kakari', 'Log', 'Quote-Args', 'Get-WakuOf') { if ($names -notcontains $must) { Write-Output ('NG  ' + $d + ' has no function ' + $must); exit 2 } }
  $fnText[$d] = (@($fns | ForEach-Object { $_.Extent.Text }) -join "`r`n")
  $fnHas[$d] = ($names -contains 'New-AkashiHyou')
}

# ---- the fake repo (tane -> bare -> clone, origin/main); its main commit is what the commit answer names
$gc = @('-c', 'user.name=tameshi', '-c', 'user.email=tameshi@example.invalid', '-c', 'core.autocrlf=false', '-c', 'init.defaultBranch=main')
$tane = Join-Path $Oki 'tane'; $toi = Join-Path $Oki 'toi.git'; $kara = Join-Path $Oki 'kara'
[void](New-Item -ItemType Directory -Force -Path $tane)
[IO.File]::WriteAllText((Join-Path $tane 'ver.txt'), "1`n", $U8)
$ErrorActionPreference = 'Continue'
& git.exe @gc -C $tane init -q -b main 2>$null | Out-Null
& git.exe @gc -C $tane add -A 2>$null | Out-Null
& git.exe @gc -C $tane commit -q -m tane 2>$null | Out-Null
& git.exe @gc clone -q --bare $tane $toi 2>$null | Out-Null
& git.exe @gc clone -q $toi $kara 2>$null | Out-Null
$sha = ((@(& git.exe -C $kara rev-parse origin/main 2>$null) -join '').Trim()).ToLowerInvariant()
$ErrorActionPreference = 'Stop'
if ($sha -notmatch '^[0-9a-f]{40}$') { Write-Output 'NG  the fake repo has no origin/main'; exit 2 }
$fakeGh = Join-Path $Oki 'gh.ps1'
[IO.File]::WriteAllText($fakeGh, "[Console]::Error.WriteLine('fake gh: never calls GitHub'); exit 1`r`n", $U8)

# ---- the fake answers (last line MARK: OWARI)
$W_KAZU = J '\u6570\u3048\u305f\u672c\u6570'   # kazoeta honsuu (the count label; has the kanji for count)
$W_YONDA = J '\u8aad\u3093\u3067\u7d42\u3048\u305f'   # yonde oeta (read it and ended)
function Get-Kotae([string]$k) {
  switch ($k) {
    'commit' { $s = $(if ($KotaeSha) { $KotaeSha } else { $sha }); return ('tameshi answer' + "`n" + 'pushed commit ' + $s + "`n`n" + 'MARK: OWARI' + "`n") }
    'fusha'  { return ('tameshi answer' + "`n" + 'pushed commit ' + $FuSha + "`n`n" + 'MARK: OWARI' + "`n") }
    'kazu'   { return ('tameshi answer' + "`n" + '- ' + $W_KAZU + ': 3' + "`n`n" + 'MARK: OWARI' + "`n") }
    default  { return ('tameshi answer' + "`n" + $W_YONDA + "`n`n" + 'MARK: OWARI' + "`n") }
  }
}

# ---- one case: fresh copy of the queue and of the helper, then Close-Waku of the runner as it is
$W_SURU = J '\u3059\u308b\u4e8b'   # suru koto (the task heading the helper counts)
function Invoke-Case([string]$d, [string]$k, [int]$i = -1) {
  $D0 = Join-Path $Oki ($d + '-' + $k + $(if ($i -ge 0) { '-' + $i } else { '' }))
  $eda = Join-Path $D0 'eda'; $rt = Join-Path $D0 'root'; $ie = Join-Path $D0 'ie'; $sy = Join-Path $D0 'saiyu'; $ak = Join-Path $D0 'akashi'
  foreach ($x in (Join-Path $eda 'shigoto'), (Join-Path $eda 'kekka'), (Join-Path $eda 'narabi'), $rt, (Join-Path $ie '.claude'), $sy, $ak) { [void](New-Item -ItemType Directory -Force -Path $x) }
  foreach ($n in 'kakari.js', 'sumi-akashi.js') { Copy-Item -LiteralPath (Join-Path $Hon $n) -Destination (Join-Path $rt $n) }
  $name = 'w9341-hyou-' + $d + '-' + $k + '.md'; $w = '9341'
  [IO.File]::WriteAllText((Join-Path $eda ('shigoto\' + $name)), ('# ' + $name + "`n`n## " + $W_SURU + "`n`n1. tameshi`n"), $U8)
  $T = [DateTimeOffset]::Now.ToUnixTimeSeconds()
  $it = [ordered]@{ waku = $w; tier = 0; sys = 0; seq = 1; at = $T - 60; taken = [ordered]@{ by = 'nidaime'; at = $T - 30 }; sumi = $null; bubun = @(); kami = @($name); hashiru = @([ordered]@{ kami = $name; by = 'nidaime'; at = $T - 30 }) }
  $nb = [ordered]@{ v = 1; seq = 1; saisaki = $null; items = @($it); iki = [ordered]@{ nidaime = [ordered]@{ at = $T } } }
  [IO.File]::WriteAllText((Join-Path $eda 'narabi\narabi.json'), (ConvertTo-Json -InputObject $nb -Depth 8), $U8)
  $env:KAKARI_STORE = $eda; $env:KAKARI_HOME = $ie; $env:KAKARI_SAIYUSEN_DIR = $sy; $env:KAKARI_JIBUN_DIR = $sy; $env:AKASHI_DIR = $ak
  $env:KAKARI_REPO = $kara; $env:KAKARI_NOFETCH = '1'; $env:KAKARI_ME = 'nidaime'; $env:KAKARI_FREE_MB = '4000'
  $env:NIDAIME_FAKE_GH = $fakeGh; $env:NIDAIME_MUTEX = 'tameshi1341-' + $PID; $env:NIDAIME_SGB_CLONE = $kara
  Remove-Item Env:\NIDAIME_FAKE_KAKARI -ErrorAction SilentlyContinue
  $answer = Get-Kotae $k
  $t0 = Get-Date
  & {
    param($defs, $Root, $name, $answer)
    $ErrorActionPreference = 'Continue'
    $Slot = 1; $Onaji = $true; $KakariSec = 20; $U8 = New-Object System.Text.UTF8Encoding($false)
    $log = Join-Path $Root 'nidaime-shigoto.log'; $tagS = '[s1] '
    . ([scriptblock]::Create($defs))
    Close-Waku $name $answer
  } $fnText[$d] $rt $name $answer
  $ms = [int]((Get-Date) - $t0).TotalMilliseconds
  $lg = ''; $lf = Join-Path $rt 'nidaime-shigoto.log'; if (Test-Path -LiteralPath $lf) { $lg = [IO.File]::ReadAllText($lf, $U8) }
  $cmd = ''; $kk = $null
  foreach ($ln in @($lg -split "`r?`n")) { if ($ln -match ('frame ' + $w + ' (sumi|kaesu|tochuu) (.*)$')) { $cmd = $Matches[1]; $raw = $Matches[2]; if ($raw -ne 'no answer') { try { $kk = $raw | ConvertFrom-Json } catch { $kk = $raw } } } }
  $hf = Join-Path $rt 'nidaime-akashi-1.json'; $hyou = (Test-Path -LiteralPath $hf); $shouKazu = 0
  if ($hyou) { try { $h = [IO.File]::ReadAllText($hf, $U8) | ConvertFrom-Json; $shouKazu = @($h.koto[0].shou).Count } catch { $shouKazu = -1 } }
  $nx = $null; try { $nx = @(([IO.File]::ReadAllText((Join-Path $eda 'narabi\narabi.json'), $U8) | ConvertFrom-Json).items | Where-Object { $_.waku -eq $w }) | Select-Object -First 1 } catch { $nx = $null }
  $kamiSumi = ($nx -and @($nx.kamiSumi) -contains $name)
  $uketa = [bool](($nx -and $nx.sumi) -or $kamiSumi)
  $kotowatta = [bool]($kk -and ($kk.nokori -or $kk.tashikame -or $kk.dame))
  $o = [ordered]@{
    dai = $d; kotae = $k; kami = $name; akashiFn = [bool]$fnHas[$d]; cmd = $cmd; hyou = $hyou; shouKazu = $shouKazu; kakari = $kk
    uketa = $uketa; kotowatta = $kotowatta
    narabi = [ordered]@{ sumi = [bool]($nx -and $nx.sumi); kamiSumi = [bool]$kamiSumi; nokori = [bool]($nx -and $nx.nokori); tashikame = [bool]($nx -and $nx.tashikame); taken = [bool]($nx -and $nx.taken); akashiModoshi = $(if ($nx -and $nx.akashiModoshi) { [int]$nx.akashiModoshi } else { 0 }) }
    ms = $ms
  }
  if ($i -ge 0) { $o['i'] = $i; $o['fun'] = [math]::Round($i * $Ippon, 1) }
  return (ConvertTo-Json -InputObject $o -Depth 8 -Compress)
}

$env:KAKARI_ME = 'nidaime'
foreach ($d in $Dai) { for ($ci = 0; $ci -lt $Kotae.Count; $ci++) {
  $k = $Kotae[$ci]
  $line = $(if ($Fun -gt 0) { Invoke-Case $d $k $ci } else { Invoke-Case $d $k })
  [IO.File]::AppendAllText($jsonl, $line + "`n", $U8)
  Write-Output $line
} }
$hon1 = Get-Hon
$same = ($hon0.kakari -eq $hon1.kakari -and $hon0.nidaime -eq $hon1.nidaime)
$last = ConvertTo-Json -InputObject ([ordered]@{ hon = [ordered]@{ mae = $hon0; ato = $hon1 }; kawaranai = $same; oki = ($Oki -replace [regex]::Escape($env:USERPROFILE), '<home>') }) -Depth 6 -Compress
[IO.File]::AppendAllText($jsonl, $last + "`n", $U8)
Write-Output $last
if ($same) { exit 0 } else { exit 1 }
