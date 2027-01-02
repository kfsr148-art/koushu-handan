# tameshi.ps1 (w1338 part 11) -- proof run: ONE second-machine worker (mae.ps1 -Slot 1, the copy of
#   nidaime-shigoto.ps1 from part 1) looks at a copy queue where 6 papers that wait for an earlier paper
#   (ato / "part 1 first") come first by name, and one paper it could take comes after them.
#   What part 5 read from the code: Invoke-Claim does not look at the {maeMada} answer of kakari toru-na,
#   so each waiting paper falls to "kakari toru-na said dame" and uses one of the 6 claim tries; after 6
#   the worker goes home with nothing ("no paper could be claimed in 6 tries") although a paper is free.
#   * KEEP THIS FILE ASCII-ONLY (as mae.ps1). Japanese words are built with \u escapes.
#   * Nothing real is touched (the same fake values as juuroku-mae.js of part 5):
#     - queue and papers: -FakeBranch <copy> and KAKARI_STORE = the same copy (gh is never called)
#     - -Root <copy>: kakari.js there is a copy of ~/.claude/kakari.js. No push-mine.ps1, sumi-akashi.js,
#       jou.js, tebanasu.js, kami-in.js, kami-matsu.js, nidaime-iki.ps1, role.ps1 in the copy Root.
#     - claude: -FakeClaude (waits a little, says MARK: OWARI). gh: NIDAIME_FAKE_GH (always exit 1).
#     - git: NIDAIME_SGB_CLONE, KAKARI_REPO = an empty copy folder, KAKARI_NOFETCH=1.
#     - no process is stopped: NIDAIME_FAKE_PROCS (empty list). Mutex: NIDAIME_MUTEX = a name of this run.
#     - KAKARI_HOME, KAKARI_SAIYUSEN_DIR, KAKARI_JIBUN_DIR, AKASHI_DIR = copy folders. USERPROFILE is kept.
#     - NIDAIME_FAKE_KAKARI = a small ps1 that runs the COPY kakari.js and writes each answer to
#       kakari-tee.jsonl (so the refusal words such as maeMada are seen; mae.ps1 itself logs only "dame").
#   * Use: powershell -NoProfile -ExecutionPolicy Bypass -File tameshi.ps1 [-Oki <dir>] [-KiruSec 27] [-Mae 6] [-TeeOn]
#     A folder that is there already is refused (nothing is deleted). Output: JSON lines on stdout and in
#     <Oki>/kekka.jsonl (kind = kakari / tori / matome).
param(
  [string]$Oki = 'C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad/w1338-11',
  [int]$KiruSec = 27,          # the worker is cut this many seconds after THIS script started (only the process this script started)
  [int]$Mae = 6,               # waiting papers put before the free one
  [switch]$TeeOn,              # kai-2: the tee costs about 1.5 s a try (a powershell per kakari call), so 6 tries did not fit in
                               #   27 s. Off (default): mae.ps1 calls the copy kakari.js itself, and after the run toru-na is asked
                               #   again (one node, the copy store) for each paper given back (kind = kakari-ato, not the live answer)
  [string]$Kaite = 'mae',      # part 2: the runner, a file <Kaite>.ps1 next to this script (mae = before the fix, ato = part 14)
  [string]$Retsu = 'mae-to-toreru'   # part 2: the queue. mae-to-toreru = Mae waiting papers + one free paper (as part 11);
                               #   jun-dake = the Mae waiting papers only (no free paper); kara = no paper at all (empty queue)
)
$ErrorActionPreference = 'Stop'
$swAll = [Diagnostics.Stopwatch]::StartNew()   # the cut counts from here, so the whole script ends near KiruSec
$U8 = New-Object System.Text.UTF8Encoding($false)
if ($Kaite -notmatch '^[A-Za-z0-9_-]+$') { [Console]::Error.WriteLine('refused: -Kaite is a file name without .ps1'); exit 2 }
if (@('mae-to-toreru', 'jun-dake', 'kara') -notcontains $Retsu) { [Console]::Error.WriteLine('refused: -Retsu is mae-to-toreru, jun-dake or kara'); exit 2 }
$MAE_PS1 = Join-Path $PSScriptRoot ($Kaite + '.ps1')
$KAKARI_MOTO = Join-Path $env:USERPROFILE '.claude\kakari.js'
$D = Join-Path $Oki 'kai-1'
if (Test-Path -LiteralPath $D) { [Console]::Error.WriteLine('refused: ' + $D + ' is there already (nothing is deleted; give another -Oki)'); exit 2 }
if (-not (Test-Path -LiteralPath $MAE_PS1)) { [Console]::Error.WriteLine('refused: mae.ps1 not there'); exit 2 }
if (-not (Test-Path -LiteralPath $KAKARI_MOTO)) { [Console]::Error.WriteLine('refused: kakari.js not there'); exit 2 }
function Get-Sha1([string]$p) { $s = [Security.Cryptography.SHA1]::Create(); try { return (($s.ComputeHash([IO.File]::ReadAllBytes($p)) | ForEach-Object { $_.ToString('x2') }) -join '') } finally { $s.Dispose() } }
function Write-U8([string]$p, [string]$t) { [IO.File]::WriteAllText($p, $t, $U8) }
$sha0 = Get-Sha1 $KAKARI_MOTO

# ---- the copy
$EDA = Join-Path $D 'eda'; $IE = Join-Path $D 'ie'; $KARA = Join-Path $D 'kara'; $FAKE = Join-Path $D 'fake'; $ROOT = Join-Path $D 'root-ni'
foreach ($x in @('shigoto', 'kekka', 'narabi', 'temachi', 'iki')) { New-Item -ItemType Directory -Force -Path (Join-Path $EDA $x) | Out-Null }
foreach ($x in @((Join-Path $IE '.claude'), $KARA, $FAKE, (Join-Path $D 'saiyu'), (Join-Path $D 'sgb'), (Join-Path $ROOT 'iki'))) { New-Item -ItemType Directory -Force -Path $x | Out-Null }
$KJ = Join-Path $ROOT 'kakari.js'
Copy-Item -LiteralPath $KAKARI_MOTO -Destination $KJ
$TEE = Join-Path $D 'kakari-tee.jsonl'
Write-U8 (Join-Path $FAKE 'gh.ps1') "[Console]::Error.WriteLine('fake gh: never calls GitHub'); exit 1`r`n"
Write-U8 (Join-Path $FAKE 'claude.ps1') "`$r = Get-Random -Minimum 300 -Maximum 900; Start-Sleep -Milliseconds `$r`r`n[Console]::Out.Write(`"fake answer``n``nMARK: OWARI``n`"); exit 0`r`n"
Write-U8 (Join-Path $FAKE 'procs.json') '[]'
# the kakari tee: runs the COPY kakari.js with the same arguments, gives its answer back byte for byte, keeps a line
$teeText = @(
  '$U8 = New-Object System.Text.UTF8Encoding($false)',
  '$psi = New-Object System.Diagnostics.ProcessStartInfo',
  '$psi.FileName = ''node''',
  ('$psi.Arguments = (@(''"' + $KJ.Replace('\', '/') + '"'') + @($args | ForEach-Object { ''"'' + ([string]$_).Replace(''"'', ''\"'') + ''"'' })) -join '' '''),
  '$psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true',
  '$psi.StandardOutputEncoding = $U8; $psi.StandardErrorEncoding = $U8',
  '$p = [Diagnostics.Process]::Start($psi); $so = $p.StandardOutput.ReadToEndAsync(); $se = $p.StandardError.ReadToEndAsync(); $p.WaitForExit()',
  '$o = $so.Result; $line = @($o -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1',
  '$row = ''{"kind":"kakari","ms":'' + [long]((Get-Date).ToUniversalTime() - [datetime]''1970-01-01'').TotalMilliseconds + '',"args":'' + (ConvertTo-Json -Compress -InputObject @($args | ForEach-Object { [string]$_ })) + '',"rc":'' + $p.ExitCode + '',"answer":'' + $(if ($line) { $line } else { ''null'' }) + ''}''',
  ('for ($i = 0; $i -lt 5; $i++) { try { [IO.File]::AppendAllText(''' + $TEE.Replace('\', '/') + ''', ($row + "`n"), $U8); break } catch { Start-Sleep -Milliseconds 50 } }'),
  '$b = $U8.GetBytes($o); $st = [Console]::OpenStandardOutput(); $st.Write($b, 0, $b.Length); $st.Flush()',
  'exit $p.ExitCode'
) -join "`r`n"
Write-U8 (Join-Path $FAKE 'kakari-tee.ps1') ($teeText + "`r`n")

# ---- the queue: frame 1901 is a split frame. wake-1 runs on the first machine (hashiru, its paper is not in
#      shigoto/ of the copy), wake-2 .. wake-(1+Mae) wait for wake-1 (ato). Frame 1902 has one free paper,
#      after them by name and by the queue order. Taken by no one, so the w1814 look-past (nt17) lets all through.
$W_JUN = [regex]::Unescape('\u9806'); $W_ATO = [regex]::Unescape('\u5206\u3051 1 \u304c\u6e08\u3093\u3067\u304b\u3089')
$W_RYOU = [regex]::Unescape('\u91cf\uff1a1\u5206'); $W_MOTO = [regex]::Unescape('\u5143\uff1a\u3059\u308b\u4e8b 1')
function Get-PaperText([string]$n, [bool]$jun) {
  $t = '# paper ' + $n + "`n`n" + $W_RYOU + "`n" + $W_MOTO + "`n`n1. read the notes and write a report`n"
  if ($jun) { $t += "`n## " + $W_JUN + "`n- " + $W_ATO + "`n" }
  return $t
}
$T0 = [long][Math]::Floor(((Get-Date).ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds)
$wk = @(); $ato = [ordered]@{}; $first = 'w1901-kami-wake-1.md'
for ($k = 1; $k -le (1 + $Mae); $k++) {
  $n = 'w1901-kami-wake-' + $k + '.md'; $wk += $n
  if ($k -ge 2) { if ($Retsu -ne 'kara') { Write-U8 (Join-Path $EDA ('shigoto/' + $n)) (Get-PaperText $n $true) }; $ato[$n] = @($first) }
}
$free = 'w1902-a.md'
if ($Retsu -eq 'mae-to-toreru') { Write-U8 (Join-Path $EDA ('shigoto/' + $free)) (Get-PaperText $free $false) }   # part 2: papers are only written when the queue has them (nothing is deleted)
$items = @(
  [ordered]@{ waku = '1901'; tier = 0; sys = 0; seq = 1; at = ($T0 - 599); taken = $null; sumi = $null; bubun = @(); kami = $wk; kamiSumi = @('w1901-kami.md')
    hashiru = @([ordered]@{ kami = $first; by = 'ichidai'; at = ($T0 - 60) }); ato = $ato
    wake = [ordered]@{ by = 'ichidai'; at = ($T0 - 300); kami = $wk; moto = @('w1901-kami.md') }
    wakeKai = @([ordered]@{ by = 'ichidai'; at = ($T0 - 300); shu = 'toru'; kami = $wk; moto = @('w1901-kami.md') }) },
  [ordered]@{ waku = '1902'; tier = 0; sys = 0; seq = 2; at = ($T0 - 598); taken = $null; sumi = $null; bubun = @(); kami = @($free) }
)
if ($Retsu -eq 'jun-dake') { $items = @($items[0]) }
if ($Retsu -eq 'kara') { $items = @() }
$narabi = [ordered]@{ v = 1; seq = 2; saisaki = $null; items = $items; iki = [ordered]@{ ichidai = [ordered]@{ at = $T0 }; nidaime = [ordered]@{ at = $T0 } } }
Write-U8 (Join-Path $EDA 'narabi/narabi.json') (ConvertTo-Json -InputObject $narabi -Depth 12)

# papers that can be taken now (not done, not running, the earlier paper done, no kekka)
function Get-Toreru {
  $q = ConvertFrom-Json ([IO.File]::ReadAllText((Join-Path $EDA 'narabi/narabi.json'), $U8))
  $kk = @(Get-ChildItem -LiteralPath (Join-Path $EDA 'kekka') -File | ForEach-Object { $_.Name })
  $o = @()
  foreach ($n in @(Get-ChildItem -LiteralPath (Join-Path $EDA 'shigoto') -File -Filter '*.md' | ForEach-Object { $_.Name } | Sort-Object)) {
    if ($kk -contains $n) { continue }
    $x = @($q.items | Where-Object { @($_.kami) -contains $n }) | Select-Object -First 1
    if (-not $x -or $x.sumi -or $x.temachi) { continue }
    if (@($x.kamiSumi) -contains $n -or @(@($x.hashiru) | Where-Object { $_ -and $_.kami -eq $n }).Count) { continue }
    if (-not $x.wake -and $x.taken) { continue }
    $need = @(); if ($x.ato -and $x.ato.PSObject.Properties[$n]) { $need = @($x.ato.$n) }
    if (@($need | Where-Object { @($x.kamiSumi) -notcontains $_ }).Count) { continue }
    $o += $n
  }
  return ,$o
}
$tr0 = Get-Toreru

# ---- one worker (only the env of this process and its children is set)
$envs = [ordered]@{
  KAKARI_STORE = $EDA; KAKARI_HOME = $IE; KAKARI_SAIYUSEN_DIR = (Join-Path $D 'saiyu'); KAKARI_FREE_MB = '4000'; KAKARI_IKI_MAI_S = $null
  KAKARI_NOW = $null; KAKARI_REPO = $KARA; KAKARI_NOFETCH = '1'; KAKARI_JIBUN_DIR = (Join-Path $D 'saiyu'); AKASHI_DIR = (Join-Path $D 'saiyu')
  NIDAIME_FAKE_GH = (Join-Path $FAKE 'gh.ps1'); NIDAIME_FAKE_PROCS = (Join-Path $FAKE 'procs.json'); NIDAIME_FAKE_FREE_MB = '8000'
  NIDAIME_FAKE_BOOT = (Get-Date).ToUniversalTime().AddHours(-1).ToString('o'); NIDAIME_FAKE_SESSION = '1'; NIDAIME_MUTEX = ('TameshiW1338' + $PID)
  NIDAIME_SGB_CLONE = $KARA; NIDAIME_SGB_BASE = (Join-Path $D 'sgb'); NIDAIME_NET_HOST = 'localhost'
  NIDAIME_FAKE_KAMIIN = (Join-Path $FAKE 'gh.ps1'); NIDAIME_FAKE_KAMIMATSU = (Join-Path $FAKE 'gh.ps1'); NIDAIME_FAKE_TEBANASU = (Join-Path $FAKE 'gh.ps1')
  NIDAIME_FAKE_KAKARI = $(if ($TeeOn) { (Join-Path $FAKE 'kakari-tee.ps1') } else { $null })
}
foreach ($e in $envs.GetEnumerator()) { Set-Item -Path ('Env:' + $e.Key) -Value $e.Value }
$qa = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $MAE_PS1, '-Slot', '1', '-Root', $ROOT, '-FakeBranch', $EDA,
  '-FakeClaude', (Join-Path $FAKE 'claude.ps1'), '-SkipRole', '-RunMaxSec', '120', '-MinLeftSec', '1', '-TailSec', '1', '-TimeoutSec', '20', '-StallSec', '15',
  '-GhSec', '10', '-CutSec', '5', '-MemWaitSec', '0')
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = 'powershell.exe'
$psi.Arguments = (@($qa | ForEach-Object { if ($_ -match '[ "]') { '"' + $_ + '"' } else { $_ } })) -join ' '
$psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true; $psi.WorkingDirectory = $D
$sw = [Diagnostics.Stopwatch]::StartNew()
$p = [Diagnostics.Process]::Start($psi); $so = $p.StandardOutput.ReadToEndAsync(); $se = $p.StandardError.ReadToEndAsync()
$kirareta = $false
$waitMs = [int][Math]::Max(1000, $KiruSec * 1000 - $swAll.ElapsedMilliseconds)
if (-not $p.WaitForExit($waitMs)) { $kirareta = $true; try { $p.Kill() } catch {}; [void]$p.WaitForExit(2000) }
$sec = [Math]::Round($sw.Elapsed.TotalSeconds, 2)

# ---- what happened
$lines = @()
$lg = Join-Path $ROOT 'nidaime-shigoto.log'
if (Test-Path -LiteralPath $lg) { $lines = @([IO.File]::ReadAllLines($lg, $U8)) }
$teeRows = @(); if (Test-Path -LiteralPath $TEE) { $teeRows = @([IO.File]::ReadAllLines($TEE, $U8) | Where-Object { $_.Trim() }) }
if (-not $TeeOn) {
  # the papers given back, asked again after the run in ONE node (copy store only)
  $back = @($lines | ForEach-Object { if ($_ -match '\] claim helper said no (\S+\.md) \(try ') { $Matches[1] } })
  if ($back.Count) {
    $js = "const K=require(process.argv[1]);const st=K.dirStore(process.argv[2]);for(const n of process.argv.slice(3)){const m=/^w([0-9]{4})-/.exec(n);" +
      "const r=K.toruNa(st,'nidaime',m?m[1]:'',n);console.log(JSON.stringify({kind:'kakari-ato',args:['toru-na',m?m[1]:'','--kami',n],answer:r}));}"
    $ap = @('-e', $js, $KJ, $EDA) + $back
    $ao = & node @ap 2>$null
    $teeRows = @($teeRows) + @($ao | Where-Object { $_ -and $_.Trim() })
  }
}
$toruNa = @($teeRows | ForEach-Object { ConvertFrom-Json $_ } | Where-Object { @($_.args)[0] -eq 'toru-na' })
$tori = @(); $tryN = 0
foreach ($l in $lines) {
  if ($l -match '\] claim helper said no (\S+\.md) \(try ([0-9]+)\)') {
    $tryN++; $n = $Matches[1]
    $a = @($toruNa | Where-Object { @($_.args) -contains $n }) | Select-Object -Last 1
    $keys = @(); if ($a -and $a.answer) { $keys = @($a.answer.PSObject.Properties | Where-Object { $_.Value -and $_.Value -ne $false } | ForEach-Object { $_.Name }) }
    $tori += [ordered]@{ kind = 'tori'; kai = [int]$Matches[2]; kami = $n; kotae = 'no'; kotowari = $(if ($a -and $a.answer -and $a.answer.maeMada) { 'maeMada' } else { '' }); maeMada = $(if ($a -and $a.answer) { @($a.answer.maeMada) } else { @() }); kakariKeys = $keys }
  } elseif ($l -match '\] claim lost (\S+\.md): (.*) \(try ([0-9]+)\)') {
    $tryN++; $tori += [ordered]@{ kind = 'tori'; kai = [int]$Matches[3]; kami = $Matches[1]; kotae = 'lost'; kotowari = $Matches[2]; maeMada = @(); kakariKeys = @() }
  }
}
$takes = @($lines | ForEach-Object { if ($_ -match '\] (?:re)?take (\S+\.md)') { $Matches[1] } })
$dame = @($lines | Where-Object { $_ -match 'kakari toru-na said dame' }).Count
$none6 = @($lines | Where-Object { $_ -match 'no paper could be claimed in 6 tries' }).Count -gt 0
$slotOut = ''; try { $slotOut = ([IO.File]::ReadAllText((Join-Path $ROOT 'nidaime-slot-1.out'), $U8)).Trim() } catch {}
$outcome = ($slotOut -split '\|')[0]
$tr1 = Get-Toreru
$sha1 = Get-Sha1 $KAKARI_MOTO
$miokuri = @($lines | Where-Object { $_ -match '\] claim helper: w1338, paper ' }).Count   # ato-b: looked past, not a lost try
$logAto = @($lines | Select-Object -Last 3)
$matome = [ordered]@{ kind = 'matome'; kaite = $Kaite; retsu = $Retsu; toki = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'); sec = $sec; logGyou = $lines.Count; miokuri = $miokuri; logAto = $logAto; kirareta = $kirareta; rc = $(if ($kirareta) { $null } else { $p.ExitCode })
  maeNoKami = $Mae; toreruHajime = $tr0.Count; toreruHajimeNa = $tr0; toriKaisuu = $tryN; maeMadaKaisuu = @($tori | Where-Object { $_.kotowari -eq 'maeMada' }).Count
  saidDame = $dame; totta = $takes; outcome = $outcome; noPaper6 = $none6
  teburaDeKaetta = ((-not $kirareta) -and $takes.Count -eq 0 -and $tr1.Count -gt 0); toreruKaeri = $tr1.Count; toreruKaeriNa = $tr1
  kakariYobi = $teeRows.Count; ghLines = @($lines | Where-Object { $_ -match '(?i)\bgh\b|\bput\b|\bpush\b' }).Count
  kakariSha1Mae = $sha0.Substring(0, 12); kakariSha1Ato = $sha1.Substring(0, 12); kakariKawaranai = ($sha0 -eq $sha1); oki = $D }
$out = @()
foreach ($r in $teeRows) { $out += $r }
foreach ($t in $tori) { $out += (ConvertTo-Json -Compress -Depth 6 -InputObject $t) }
$out += (ConvertTo-Json -Compress -Depth 6 -InputObject $matome)
[IO.File]::WriteAllText((Join-Path $Oki 'kekka.jsonl'), (($out -join "`n") + "`n"), $U8)
$tail = ''; try { $tail = [string]$se.Result } catch {}
if ($tail.Trim()) { [IO.File]::WriteAllText((Join-Path $D 'mae-stderr.txt'), $tail, $U8) }
foreach ($r in $out) { [Console]::Out.WriteLine($r) }
exit 0
