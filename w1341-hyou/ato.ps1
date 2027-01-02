# nidaime-shigoto.ps1 (w1019) -- second machine only. Take ONE new paper from
#   koushu-state branch 'nidaime' folder shigoto/, run it with claude -p
#   (--permission-mode auto, no extra permissions), write the result to kekka/<same name>.
#   * KEEP THIS FILE ASCII-ONLY. Japanese words are built with \u escapes.
#   * Runs only when machine-role.txt says second (role.ps1). First machine: exit 0.
#   * No new paper -> exit without starting claude (same account as the first machine).
#   * The only place it writes outside ~/.claude is branch 'nidaime' (hard-coded, gh api contents).
#     It never pushes to main, senko, koushu-handan or any other repo.
#   * The name goes into nidaime-done.txt BEFORE claude starts, and a paper whose kekka/<name>
#     already exists is skipped.
#   * Power loss (w1036): a paper in nidaime-done.txt with no kekka/<same name> in the kekka/
#     listing (only the same name counts as a result) is taken ONE more time
#     (its name goes into nidaime-retry.txt before that run). If it is in nidaime-retry.txt
#     and still has no result, kekka/<name> says "ochita (ran twice, nothing came back)" and
#     the script goes on. "Not running now" = this run holds the lock (one at a time).
#   * If claude fails / gives nothing, kekka/<name> says "ochita" (in Japanese). Not so (w1039):
#     a time-out leaves NO kekka (the retake takes it, see (1)), and a usage-limit / network
#     fall leaves NO kekka and does not use the paper up (see (7)).
#   * First guard only: a paper whose TEXT contains words for the game file / panel / push /
#     commit / stable / another branch is refused (kekka/<name> says so, claude is not started).
#     This is a plain word match and can be slipped past by other wording. The last guard is
#     the rules text given to claude ($rules below) plus --permission-mode auto.
#   * Read-only papers (w1035): if the FIRST line of the paper is exactly <!-- yomu-dake -->,
#     the first guard matches COMMAND shapes (git commit, git push, gh api ... -X PUT, ...) and
#     the game file / panel file names, instead of bare words like "git" or "branch", so a
#     paper that only asks to read and look things up is not refused for naming git.
#     Why this shape: the guard still runs on every paper (never skipped by the mark), and the
#     rules text gets one more line "this paper is read-only". Only the first machine writes
#     this mark when it writes a paper; a paper without the mark gets the full word match.
#   * If listing shigoto/ or kekka/ fails (gh error other than 404), exit without starting claude.
#   * Lock: a lock whose PID is alive is honored only if it is younger than 80 minutes;
#     an older lock is treated as left over (killed run, PID reused) and taken over.
#     Without waiting 60 minutes (w1036): a lock whose PID is gone, or whose time is before
#     the machine's last boot (Win32_OperatingSystem LastBootUpTime), is taken over at once.
#   * Fake values for the proof run: -FakeBranch <dir> (a folder that stands for the branch:
#     reads and writes go there, gh is never called; a file <dir>/<list>.fail makes that
#     listing fail), -FakeClaude <ps1> (stands for claude),
#     -Root <dir> (where done/retry/lock/log live), -SkipRole,
#     env NIDAIME_FAKE_BOOT (a time, stands for LastBootUpTime).
#   * w1039 (#116):
#     (3) finally lets go of the lock ONLY when the lock still holds this run's $PID.
#     (4) every gh api call (list x2 kinds, read, sha, PUT) and the boot-time CIM read are cut
#         by time (Invoke-GhCut -GhSec 240 s / Invoke-CimCut -CutSec 60 s, taken from w1038).
#         A cut is an "outside fall" (soto-ochi, same as 7 below). The free memory is read
#         without WMI (Microsoft.VisualBasic ComputerInfo), so a stuck CIM cannot hold it.
#     (1) claude timed out: kekka is NOT written, the name stays in done, so the w1036 retake
#         (one more time, then "ochita (ran twice, nothing came back)") takes it. A part answer
#         is moved to out.txt.cut and nidaime-jobs/<name>/timeout.txt is written (6 reads it).
#     (7) outside fall -> kekka is NOT written, the name is taken out of done (and retry), the
#         log says soto-ochi. Two shapes:
#           exit not 0 / empty answer: a word of $SOTO_WORDS (wide) in out.txt or err.txt;
#           exit 0 with an answer: ONLY $SOTO_HEAD (narrow, at the head of out.txt / err.txt).
#         Why two: a clean research answer can say "rate limit", "preset" or "network".
#         Each fall adds one line '#soto <name>' to nidaime-retry.txt (no new record file; the
#         retry list is matched by exact name, so these lines never match a paper). The 3rd one
#         for the same paper writes kekka "ochita".
#     (6) on a retake, or for a paper that had an outside fall: if nidaime-jobs/<name>/out.txt
#         has text, err.txt is there and empty, out.txt is not an outside fall by Test-Soto
#         (the head shapes AND the wide words of $SOTO_WORDS), and there is
#         no timeout.txt newer than out.txt, that text is PUT without starting claude.
#     (1042-2) a time-out or a stall also leaves nidaime-jobs/<name>/partial.md: why, when, the
#         last 2000 chars of the part answer and the last 500 of err.txt, with the user name,
#         machine name, home path, mail and IP addresses masked (Hide-Private). When the paper
#         is written "ochita" at last (ran twice / 3rd outside fall), partial.md is added to kekka.
#         Stall cut: claude is killed (Stop-Tree: claude and only the children that started
#         after claude, leaves first, one by one; never taskkill /T) when, for -StallMin
#         (12) minutes, out.txt and err.txt did not grow AND claude.exe plus all its children
#         (found by parent PID, IkiPar as in nidaime-iki.ps1) used under 2 s of CPU (so one
#         command that never comes back does not hold the run for the whole 20 minutes). CPU is
#         looked at too because with --output-format text, out.txt is written only at the end.
#         The 2 s line was measured only with fake programs (proof run), not with a real claude.
#         A run that fell outside (7) has its out.txt moved to out.txt.soto, so (6) never puts it.
#         The last command claude ran is not seen (text output does not show it): partial.md says so.
#     Fake values: env NIDAIME_FAKE_GH (a ps1 that stands for gh; gh is never called then),
#     env NIDAIME_FAKE_CIM_SEC (seconds a CIM read stands still).
#   * w1111 (12 GB): papers side by side. The scheduled run (Slot 0, "the pool") takes no paper itself:
#     it lists shigoto/ and kekka/ once, then starts workers (this same script, -Slot k, k = 1..4), each
#     takes ONE paper exactly as before (guard, rules, claude -p --permission-mode auto, time-out, stall,
#     run-cut, outside fall, retake), and the pool starts the next worker while time is left, so a run no
#     longer ends after one paper (the 10-minute gap: 08:20 / 11:50 on 12-26, papers waiting, none running).
#     How many at once: nidaime-heiretsu.txt "n=2" (start 2, 1..4). The pool raises it by one for the
#     next run when this run had no trouble, papers were still waiting, the smallest free memory stayed
#     over gate + slot MB and the papers took under UpMaxMin minutes (median); it lowers it by one after a
#     time-out / run-cut / rest / a worker that died / free memory under the gate. A row per run goes to
#     nidaime-heiretsu.tsv. A worker after the first starts only with free >= gate + slot MB
#     (nidaime-mem.txt "slot=", default 1000) per running worker, and when free memory falls under the
#     gate while 2 or more run, the pool starts no more in this run.
#     One paper is never taken twice: nidaime-run\<name>.txt (made with CreateNew = only one process can
#     make it; holds "pid|start ticks") marks a paper being run. A mark whose process is gone (or has
#     another start time) is left over (power loss / killed) and the paper is a retake as before.
#     nidaime-fin.txt lists papers whose kekka was put by this machine (so a kekka list read a moment ago
#     can not make a finished paper look like a retake), and a retake reads kekka/<name> directly first.
#     done / retry / fin / children / the kept lists / the end rows are written under one named mutex.
#     Each worker has its own lock (nidaime-slot-<k>.lock), gh / put files and run-cut timer, and writes
#     its outcome to nidaime-slot-<k>.out for the pool. A PUT that fails with a 409 / conflict is tried
#     again (up to 3 times): two workers putting at once on the same branch can meet there.
#     Fake values: env NIDAIME_FAKE_FREE_FILE (a file holding one number: the free MB, read on every call),
#     env NIDAIME_FAKE_DIE_PAPER (a worker that took this paper ends at once after claude started, with no
#     clean-up: stands for a worker that falls), env NIDAIME_MUTEX (the mutex name, proof runs).
#   * w1166 (one switch, $Onaji below): $Onaji = $true = the second machine works the SAME as the
#     first machine: it does real fixes end to end, with the same gates. The old code of each
#     second-machine-only limit is kept (nothing deleted); $Onaji = $false gives back the w1151 behavior.
#     The four limits behind the switch:
#       (L1) the first guard's word table ($deny) no longer refuses a paper (the hits are only logged).
#       (L2) the read-only mark (<!-- yomu-dake -->) no longer adds the read-only line to $rules.
#            (It still counts as a light paper for the memory gate, Is-Light: that is not a limit.)
#       (L3) $rules "only research / summary, do not fix, do not push" is replaced by $rulesOnaji.
#       (L4) the hand-off where only the first machine writes (claude may put only kekka/<name>-<extra>.md
#            on branch nidaime) is replaced: claude edits and commits in its own koushu-handan clone
#            ($HandanDir) and pushes ONLY through the first machine's gates: pre-commit, pre-push
#            (core.hooksPath = .githooks), tools/split-build.js check, node serifu-extract.js --check,
#            node --check, and push-mine.ps1 (secret-gate.js + the push lock). Never --no-verify / --force.
#            kekka/<name> is still put by this script (the report: what was changed, the commit, the checks).
#     The claim helper (hand otsu, w1166) is called before a paper is taken: Invoke-Claim below asks
#     ~/.claude/kakari.js (ima, then toru or toru-bubun; wired in w1166 ichi). A "no" gives the paper back.
#     What this script itself writes is unchanged: only branch nidaime (kekka/, iki/).
#   * w1259 (the owner 1-1 09:41-09:49: "the machine that was restarted lets its work go once", "clear the work
#     given back", "start from zero", "no exceptions"): the pool (Slot 0) runs ~/.claude/tebanasu.js once before it
#     starts any worker. tebanasu.js does its work once per boot (tebanasu-boot.json): the papers this machine
#     held (in done / retry, not in fin, no kekka) leave done / retry (so the next take is a new take, never a
#     retake: (6) does not put an old out.txt), their job files move to nidaime-jobs/<name>/tebanashi-<stamp>/,
#     the queue marks of this machine come off (narabi.json taken / hashiru / bubun), its file tags and paper
#     marks go free. It answers 0 = done (now or before). Anything else (2 = a step fell, 3 = busy, no answer, cut)
#     -> no worker is started in this run (the next run calls it again). No tebanasu.js -> as before w1259.
param(
  [string]$FakeBranch = '',
  [string]$FakeClaude = '',
  [string]$Root = (Join-Path $env:USERPROFILE '.claude'),
  [string]$ClaudeExe = (Join-Path $env:USERPROFILE '.local\bin\claude.exe'),
  [int]$TimeoutMin = 60,
  [int]$TimeoutSec = 0,        # proof run only: >0 overrides TimeoutMin
  [int]$CutSec = 60,           # w1038: a CIM read is cut after this many seconds
  [int]$GhSec = 240,           # w1038: a gh call is cut after this many seconds
  [int]$StallMin = 12,         # w1039 (1042-2): claude is cut when nothing moved for this many minutes
                               #   (12 > the 10-minute cap of one Bash tool command)
  [int]$StallSec = 0,          # proof run only: >0 overrides StallMin
  [int]$RunMaxMin = 0,         # w1042 tashi 3-1: the whole run ends itself after this many minutes
                               #   (0 = 70 minutes, fixed: before the task's own limit PT75M, w1042c fix 3, w1147)
  [int]$RunMaxSec = 0,         # proof run only: >0 overrides RunMaxMin
  [int]$MemWaitSec = 30,        # w1042c: seconds between memory measurements when it is low (proof run: 0)
  [int]$MinLeftSec = 480,      # w1042c fix 3: under this many seconds left in the run, no paper is taken
  [int]$TailSec = 240,         # w1042c fix 3: the claude wait ends this many seconds before the run's end (240 = the kekka sha + put, each cut at 120 s)
                               #   (proof run only: other values)
  [int]$Slot = 0,              # w1111: 0 = the pool (the scheduled run), 1..4 = a worker started by the pool
  [int]$MaxSlots = 12,         # w1111: never more than this many workers at once (w1814: 4 -> 8, w1922: 8 -> 12)
                               #   w1922: the ONE number. The start number, the work places (wt\1..MaxSlots) and
                               #   the slot locks are all read from it.
  [int]$StartSlots = 0,        # w1111: how many at once when nidaime-heiretsu.txt is not there yet
                               #   (w1814: 2 -> 8; w1922: 0 = the same as MaxSlots; a heiretsu.txt written before
                               #   w1922 (no "v=1922", e.g. "n=7 v=1814" of the 8 form) also starts at this)
  [int]$UpMaxMin = 8,          # w1111: (w1814: no longer used; the raise looks only at waiting papers and free memory)
  [int]$PoolStepMs = 3000,     # w1111: how often the pool looks at its workers
  [int]$RelistSec = 120,      # w1814: the pool lists again at most this often (proof run only: other values)
  [switch]$ListFile,           # w1111: a worker reads the lists the pool wrote (no gh listing of its own)
  [switch]$SkipRole,
  # w1855: the mid-round alive sheet. The pool starts this same file with -IkiNaka (its own process, never
  #   waited on): it runs nidaime-iki.ps1 -Stage naka (same sheet, same mita read cut at 10 s) and puts ONLY
  #   iki/iki.json (one put), then ends. No lock, no run-cut timer, no head sheet, no paper.
  [switch]$IkiNaka,
  [int]$NakaMatsu = -1,        # w1855: papers waiting, counted by the pool the same way as at the head
  [int]$NakaN = -1,            # w1855: workers running now (for null_why.paper)
  [string]$NakaList = '',      # w1855: the pool's list state (ok / kept (...))
  # w1930: with -IkiNaka, -IkiOmosa = the mid-round put of iki/omosa.json only (no sheet, one put, only when it is
  #   newer than its last good put). The pool starts it right after a mid-round sheet ended well, as its own
  #   process cut after $NakaSec s like the sheet (so the sheet's own 15 s are not shared with a second put).
  [switch]$IkiOmosa,
  [int]$NakaSec = 15           # w1855: the pool cuts the mid-round sheet after this many seconds (proof run only: other values)
)
# w1039 (7): words of an outside fall (usage limit / network). Case-insensitive regex. ONE place.
$SOTO_WORDS = @('limit', 'reset', 'ECONN', 'ETIMEDOUT', 'network', 'getaddrinfo', 'ENOTFOUND',
                'EAI_AGAIN', 'socket hang up', 'overloaded', '\b429\b', '\b529\b',
                'Connection error', 'timed out')
# Narrow form: what a limit / network failure looks like at the HEAD of the answer. Used when
#   claude ended with exit 0 and an answer (the wide words above would hit a real answer there).
#   Also used first in the wide check (exit not 0 / empty). Matches claude's own shapes such as
#   "API Error: Connection error." / "API Error: Request timed out." / "API Error: 500 ...".
$SOTO_HEAD = '(?i)^\s*(Claude AI usage limit reached|.*limit reached.*reset|API Error:\s*(\d{3}|Connection error|Request timed out)|Request timed out|Connection error)'
$SOTO_MAX = 3                 # the 3rd outside fall in a row for one paper writes "ochita"
$ErrorActionPreference = 'Continue'
$Repo   = 'kfsr148-art/koushu-state'
$Branch = 'nidaime'          # the ONLY branch this script ever writes to
# w1166: ONE switch for the four second-machine-only limits (L1..L4 in the head). $true = same as the first machine.
$Onaji = $true
# w1166 (L4): the second machine's own clone of koushu-handan (claude edits, commits and pushes there)
$HandanDir = Join-Path $env:USERPROFILE 'Desktop\mahjong\koushu-handan'
# w1905: each paper works in its own place (a sparse git worktree of $HandanDir, one of wt\1..MaxSlots (w1922: 12), used again),
#   on branch nidaime/w<paper> cut from a fresh origin/main; push-mine.ps1 pushes it with HEAD:main.
#   A place with half-written work or a lock git left behind is not used (left as it is); all MaxSlots taken or
#   unclean -> no paper is taken this run (logged). $HandanDir is set to the place after the claim.
#   Off (back to the one shared clone): first line of ~/.claude/sagyouba.txt is 'off', or sagyouba.ps1 is missing.
if ($env:NIDAIME_SGB_CLONE) { $HandanDir = $env:NIDAIME_SGB_CLONE }   # proof runs only (a copy of the clone)
$CloneDir = $HandanDir
# w1923: which machine this runs on, from ONE place (hataraki-dai.ps1 reads <Root>\hataraki-dai.json).
#   No hataraki-dai.ps1 / no json -> the second machine's values as before (8 workers, wt\1..8, nidaime/w, iki/).
$hdF = Join-Path $Root 'hataraki-dai.ps1'
if (Test-Path -LiteralPath $hdF) { . $hdF; $DAI = Get-HatarakiDai $Root }
else { $DAI = @{ dai = 'nidaime'; daiNo = 2; machine = 'second'; n = 8; yukaMB = 1500; sgbBase = 'Desktop\mahjong\wt'; edaMae = 'nidaime/w'; ikiOki = 'iki'; yotei = 'ClaudeNidaime'; kotoba = 'this is the second machine, and it works the SAME as the first machine (w1166)'; from = 'default (no hataraki-dai.ps1)' } }
$env:KAKARI_ME = $DAI.dai   # kakari.js / kami-in.js name this machine on the queue the same way
if (-not $PSBoundParameters.ContainsKey('MaxSlots')) { $MaxSlots = [int]$DAI.n }
if (-not $PSBoundParameters.ContainsKey('StartSlots')) { $StartSlots = [int]$DAI.n }
# w1325: the numbers of the rules come from ONE sheet, <Root>\kimari.json (Get-Kimari in hataraki-dai.ps1).
#   A value given on the command line (proof runs) still wins; no sheet / no key / unreadable -> the value as before.
if (-not (Get-Command Get-Kimari -ErrorAction SilentlyContinue)) { function Get-Kimari([string]$Root, [string]$Kagi, $Ima, [double]$Min = 0, [double]$Max = [double]::MaxValue) { return $Ima } }
foreach ($kp in @('TimeoutMin', 'StallMin', 'MemWaitSec', 'MinLeftSec', 'TailSec', 'RelistSec', 'CutSec', 'GhSec', 'PoolStepMs')) {
  if (-not $PSBoundParameters.ContainsKey($kp)) { Set-Variable -Name $kp -Value (Get-Kimari $Root ('shigoto.' + $kp) (Get-Variable -Name $kp -ValueOnly) 1) }
}
$SOTO_MAX = Get-Kimari $Root 'shigoto.SOTO_MAX' $SOTO_MAX 1
$RUN_MAX_MIN = Get-Kimari $Root 'shigoto.RUN_MAX_MIN' 70 1
$SgbBase = $(if ([IO.Path]::IsPathRooted([string]$DAI.sgbBase)) { [string]$DAI.sgbBase } else { Join-Path $env:USERPROFILE ([string]$DAI.sgbBase) })
if ($env:NIDAIME_SGB_BASE) { $SgbBase = $env:NIDAIME_SGB_BASE }        # proof runs only
$script:sgb = $null
$SgbOn = $false
$sgbF = Join-Path $Root 'sagyouba.ps1'; $sgbOffF = Join-Path $Root 'sagyouba.txt'
if (Test-Path -LiteralPath $sgbF) {
  $sgbOff = $false
  if (Test-Path -LiteralPath $sgbOffF) { try { $sgbOff = (([string](@(Get-Content -LiteralPath $sgbOffF -TotalCount 1 -Encoding UTF8))[0]).Trim() -ceq 'off') } catch { $sgbOff = $false } }
  if (-not $sgbOff) { try { . $sgbF; $SgbOn = $true; $script:SgbEdaMae = [string]$DAI.edaMae } catch { $SgbOn = $false } }   # w1923: branch head per machine
}
# w1923: on the first machine the clone is the WINDOW's own clone, so a worker never works in it: no work place -> no run.
if ($DAI.dai -eq 'ichidai' -and -not $SgbOn -and -not $IkiNaka) { exit 0 }
# ==== w1166 HAND OTSU: CLAIM HELPER (wired, w1166 ichi) ====
#   Called once per paper, after this machine's own claim (mark + done line) and before claude starts.
#   Returns $true = this machine may take $name; $false = not now (the paper is given back).
#   1) node kakari.js ima  (before each item)
#      tomare (the saisaki flag is up): only a paper whose name carries the saisaki frame number
#        helps, through node kakari.js toru-bubun <frame>; a part got -> yes; no part -> no.
#        Any other paper -> no (it waits until the flag comes down).
#   2) otherwise node kakari.js toru-na <frame of the paper>: marked for this machine -> yes; not in the
#      queue -> yes; taken by the other machine / done / flag up / no answer -> no.
#      w1226: the paper's name goes with it (toru-na <frame> --kami <name>), so kakari counts the papers of one
#      frame that run at once (x.hashiru) and lets this machine take a 2nd / 3rd paper of a frame it holds;
#      a paper already done (kamiSunda) -> no. Close-Waku passes the same name to sumi / kaesu, so the frame
#      is done only when every paper of it is done (kakari x.kamiSumi). tochuu and toru-bubun are unchanged.
#   kakari ima with no answer -> yes, as before the helper (logged).
#   Every kakari call is cut after $KakariSec seconds. Test: env NIDAIME_FAKE_KAKARI = a ps1 that stands for it.
$KakariSec = Get-Kimari $Root 'shigoto.KakariSec' 90 1
$TebanasuSec = Get-Kimari $Root 'shigoto.TebanasuSec' 150 1   # w1259: tebanasu.js (gh calls for the queue and the paper marks) is cut after this
# w1173 (the four rules of the queue): (2) toru-na puts a new mark only while free memory is 1.5 GB or more
#   (else it answers tarinai -> no); (3) the alive stamp (narabi.json iki.nidaime) is renewed by ima / toru-na,
#   and by kakari nobasu every $IkiSec seconds in the pool loop while workers run (it was silent during work);
#   a stamp of the other machine older than 60 min (first) / 30 min (second) -> its marks go back to the queue;
#   (4) push-mine.ps1 asks kakari.js oseru before git push: exit 5 = the mark is gone, nothing is pushed.
$IkiSec = Get-Kimari $Root 'shigoto.IkiSec' 300 1
if ($env:NIDAIME_FAKE_IKI_SEC) { $IkiSec = [int]$env:NIDAIME_FAKE_IKI_SEC }   # w1855: proof run only
function Invoke-Kakari([string[]]$a) {
  $k = Join-Path $Root 'kakari.js'
  if ($env:NIDAIME_FAKE_KAKARI) {
    $file = 'powershell.exe'; $q = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $env:NIDAIME_FAKE_KAKARI) + $a
  } else {
    if (-not (Test-Path -LiteralPath $k)) { Log 'kakari: kakari.js not there'; return $null }
    $nd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $nd) { Log 'kakari: node not found'; return $null }
    $file = $nd.Source; $q = @($k) + $a
  }
  $oF = Join-Path $Root ('nidaime-kakari-' + $Slot + '.out'); $eF = Join-Path $Root ('nidaime-kakari-' + $Slot + '.err')
  $t0 = Get-Date
  $p = Start-Process -FilePath $file -ArgumentList (Quote-Args $q) -NoNewWindow -PassThru -RedirectStandardOutput $oF -RedirectStandardError $eF
  $null = $p.Handle
  if (-not $p.WaitForExit($KakariSec * 1000)) { Stop-Tree $p $t0; Log ('kakari ' + ($a -join ' ') + ' CUT after ' + $KakariSec + ' s'); return $null }
  $p.WaitForExit()
  $out = ''; try { $out = [IO.File]::ReadAllText($oF, $U8) } catch {}
  $line = @($out -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1
  if (-not $line) { Log ('kakari ' + ($a -join ' ') + ': no answer (exit ' + $p.ExitCode + ')'); return $null }
  try { return ($line | ConvertFrom-Json) } catch { Log ('kakari ' + ($a -join ' ') + ': answer is not JSON (exit ' + $p.ExitCode + ')'); return $null }
}
# w1259: run tebanasu.js once (it does its own work once per boot). True = go on (done now / before, or no
#   tebanasu.js), false = no worker in this run. Fake for the proof runs: env NIDAIME_FAKE_TEBANASU (a ps1).
function Invoke-Tebanasu {
  $k = Join-Path $Root 'tebanasu.js'
  if ($env:NIDAIME_FAKE_TEBANASU) { $file = 'powershell.exe'; $q = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $env:NIDAIME_FAKE_TEBANASU) }
  else {
    if (-not (Test-Path -LiteralPath $k)) { return $true }
    $nd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $nd) { Log 'w1259 tebanasu: node not found, no worker in this run'; return $false }
    $file = $nd.Source; $q = @($k)
  }
  $oF = Join-Path $Root 'nidaime-tebanasu.out'; $eF = Join-Path $Root 'nidaime-tebanasu.err'
  $t0 = Get-Date
  $p = Start-Process -FilePath $file -ArgumentList (Quote-Args $q) -NoNewWindow -PassThru -RedirectStandardOutput $oF -RedirectStandardError $eF
  $null = $p.Handle
  if (-not $p.WaitForExit($TebanasuSec * 1000)) { Stop-Tree $p $t0; Log ('w1259 tebanasu CUT after ' + $TebanasuSec + ' s, no worker in this run'); return $false }
  $p.WaitForExit()
  $out = ''; try { $out = [IO.File]::ReadAllText($oF, $U8) } catch {}
  $line = @($out -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1
  if ($p.ExitCode -ne 0) { Log ('w1259 tebanasu exit ' + $p.ExitCode + ', no worker in this run: ' + $line); return $false }
  if ($line -and $line -notmatch '"mae":true') { Log ('w1259 tebanasu (let go once after the boot): ' + $line) }
  return $true
}
function Invoke-Claim([string]$name) {
  $env:KAKARI_WAKU = $null; $env:KAKARI_BUBUN = $null
  if (-not (Invoke-Matsu $name)) { return $false }   # w1984: the "sawari" / "tsuzuki" lines of the paper head
  $im = Invoke-Kakari @('ima')
  if ($null -eq $im) { Log ('claim helper: kakari ima gave nothing, yes for ' + $name + ' (as before the helper)'); return $true }
  if ($im.hazushita) { Log ('claim helper: w1173 rule 3, took the stale marks of the other machine off: ' + ($im.hazushita | ConvertTo-Json -Compress)) }
  if ($im.tomare) {
    $w = [string]$im.tetsudau
    if (-not $w -or $name -notmatch ('(^|[^0-9])' + [regex]::Escape($w) + '([^0-9]|$)')) {
      Log ('claim helper: tomare (saisaki ' + $w + '), ' + $name + ' is not for it: no'); return $false
    }
    $b = Invoke-Kakari @('toru-bubun', $w)
    if ($b -and $b.bubun) {
      $env:KAKARI_WAKU = $w; $env:KAKARI_BUBUN = [string]$b.bubun
      Log ('claim helper: tomare, helps saisaki ' + $w + ' part ' + $b.bubun + $(if ($b.tsuzuki) { ' (own, continued)' } else { '' }) + ': yes for ' + $name)
      return $true
    }
    Log ('claim helper: tomare, saisaki ' + $w + ' has no free part: no for ' + $name); return $false
  }
  $w0 = Get-WakuOf $name
  if (-not $w0) { return (Invoke-KamiIn 'toru' $name) }   # w1923: a paper with no frame number: the paper mark on GitHub (kami-in.js)
  $t = Invoke-Kakari @('toru-na', $w0, '--kami', $name)   # w1226: the paper's name goes with the frame
  if ($null -eq $t) { Log ('claim helper: kakari toru-na gave nothing: no for ' + $name + ' (tried again next run)'); return $false }
  if ($t.tomare) { Log ('claim helper: the saisaki flag went up (' + $t.saisaki + ') between ima and toru-na: no for ' + $name); return $false }
  if ($t.hoka) { Log ('claim helper: frame ' + $w0 + ' is taken by ' + $t.hoka + ': no for ' + $name); return $false }
  if ($t.hazushita) { Log ('claim helper: w1173 rule 3, took the stale marks of the other machine off: ' + ($t.hazushita | ConvertTo-Json -Compress)) }
  if ($t.sunda) { Log ('claim helper: frame ' + $w0 + ' is done: no for ' + $name); return $false }
  if ($t.kamiSunda) { Log ('claim helper: w1226, paper ' + $t.kamiSunda + ' of frame ' + $w0 + ' is done already: no for ' + $name); return $false }
  if ($t.tarinai) { Log ('claim helper: w1173 rule 2, free memory ' + $t.akiMB + ' MB is under 1.5 GB: no new mark, no for ' + $name); return $false }
  if ($t.hako) { Log ('claim helper: w1270, frame ' + $w0 + ' is in the box (hako: neither machine can do it; Senko fixes the paper and runs kakari.js modosu): no for ' + $name); return $false }
  if ($t.yarenai) { Log ('claim helper: w1261, frame ' + $w0 + ' names what this machine does not have (' + (@($t.yarenai) -join ' ') + '): not taken, left in the queue, no for ' + $name); return $false }
  if ($t.yomenai) { Log ('claim helper: w1261, the paper of frame ' + $w0 + ' could not be read to see if this machine can do it: no for ' + $name + ' (tried again next run)'); return $false }
  if ($t.temachi) { Log ('claim helper: w1175, frame ' + $w0 + ' waits for a hand (temachi, returned mid-way 3 times): no for ' + $name); return $false }
  if ($t.saigoMatsu) { Log ('claim helper: w1176, frame ' + $w0 + ' is last-tier and ' + $t.nokori + ' other job(s) are not done yet: no for ' + $name); return $false }
  if ($t.nashi) { Log ('claim helper: frame ' + $w0 + ' is not in the queue: the paper mark for ' + $name); return (Invoke-KamiIn 'toru' $name) }   # w1945: no queue mark -> kami-in (as a paper with no number), so the two machines do not both take it
  if ($t.waku) { $env:KAKARI_WAKU = [string]$t.waku; Log ('claim helper: frame ' + $t.waku + ' marked: yes for ' + $name); return $true }
  Log ('claim helper: kakari toru-na said dame: no for ' + $name); return $false
}
# w1923: a paper with no frame number has no queue mark, so the two machines could take it at once. kami-in.js
#   puts ONE mark per paper on branch nidaime (narabi/kami-in/<name>.json) that only one machine can write
#   (contents API: create without sha / update with the sha read). toru: $true = ours now; $false = the other
#   machine holds it (until at + 90 min) or kami-in.js could not tell (tried again next run, nothing is taken).
#   hanasu: our mark is written 'free' (never removed) when the paper is given back.
#   No kami-in.js -> as before w1923 (yes, logged). Test: env NIDAIME_FAKE_KAMIIN = a ps1 that stands for it.
function Invoke-KamiIn([string]$cmd, [string]$name) {
  $k = Join-Path $Root 'kami-in.js'
  if ($env:NIDAIME_FAKE_KAMIIN) { $file = 'powershell.exe'; $q = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $env:NIDAIME_FAKE_KAMIIN, $cmd, $name) }
  else {
    if (-not (Test-Path -LiteralPath $k)) { Log ('kami-in: kami-in.js not there, ' + $cmd + ' ' + $name + ' let through (as before w1923)'); return $true }
    $nd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $nd) { Log 'kami-in: node not found'; return ($cmd -ne 'toru') }
    $file = $nd.Source; $q = @($k, $cmd, $name)
  }
  $oF = Join-Path $Root ('nidaime-kamiin-' + $Slot + '.out'); $eF = Join-Path $Root ('nidaime-kamiin-' + $Slot + '.err')
  $t0 = Get-Date
  $p = Start-Process -FilePath $file -ArgumentList (Quote-Args $q) -NoNewWindow -PassThru -RedirectStandardOutput $oF -RedirectStandardError $eF
  $null = $p.Handle
  if (-not $p.WaitForExit($KakariSec * 1000)) { Stop-Tree $p $t0; Log ('kami-in ' + $cmd + ' ' + $name + ' CUT after ' + $KakariSec + ' s: no'); return $false }
  $p.WaitForExit()
  $out = ''; try { $out = [IO.File]::ReadAllText($oF, $U8) } catch {}
  $line = @($out -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1
  $r = $null; if ($line) { try { $r = $line | ConvertFrom-Json } catch { $r = $null } }
  if ($null -eq $r) { Log ('kami-in ' + $cmd + ' ' + $name + ': no answer (exit ' + $p.ExitCode + '): no'); return $false }
  Log ('kami-in ' + $cmd + ' ' + $name + ' ' + $line.Trim())
  if ($cmd -eq 'toru') { if ($r.ok) { $script:kamiInHeld = $name } elseif ($r.hoka) { $script:kamiHoka = $true }; return [bool]$r.ok }   # w1945: held by the other machine
  if ($script:kamiInHeld -eq $name) { $script:kamiInHeld = $null }
  return $true
}
# w1984: two lines at the head of a paper make it wait (kami-matsu.js, the same on both machines):
#   "- <sawari>: <path>, <path>" -> not taken while a paper with a live mark on the same path runs on either
#   machine (one mark per path on branch nidaime, taken like kami-in: only one writer wins; a fallen worker's
#   mark runs out after 90 min, so the wait ends by itself); "- <tsuzuki>: <number>" -> not taken until every
#   kekka/<number>-*.md ends in MARK: OWARI (TOCHUU / a loop / a number that is nowhere -> nidaime-kami-matsu.json,
#   shown in iki.json kami_matsu). A paper that waits is looked past (not a lost try) and stays in the list.
#   A paper without the two lines: kami-matsu.js is not called (nothing changes). No kami-matsu.js -> let through.
#   Our path marks go free when the paper is given back or its kekka is put (Hanasu-Matsu).
#   Test: env NIDAIME_FAKE_KAMIMATSU = a ps1 that stands for it.
$MatsuRe = '(?m)^\s*-\s*[\u89e6\u7d9a]\s*[\uff1a:]'
function Invoke-KamiMatsu([string]$cmd, [string]$name, [string]$text) {
  $k = Join-Path $Root 'kami-matsu.js'
  $tf = Join-Path $Root ('nidaime-kamimatsu-' + $Slot + '.md')
  try { [IO.File]::WriteAllText($tf, $text, $U8) } catch { Log ('kami-matsu: paper text not written for ' + $name); return $null }
  $lists = @((Join-Path $Root 'nidaime-list-shigoto.txt'), (Join-Path $Root 'nidaime-list-kekka.txt'))
  if ($env:NIDAIME_FAKE_KAMIMATSU) { $file = 'powershell.exe'; $q = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $env:NIDAIME_FAKE_KAMIMATSU, $cmd, $name, $tf) + $lists }
  else {
    if (-not (Test-Path -LiteralPath $k)) { Log ('kami-matsu: kami-matsu.js not there, ' + $cmd + ' ' + $name + ' let through'); return @{ ok = $true; nashi = 1 } }
    $nd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $nd) { Log 'kami-matsu: node not found'; return $null }
    $file = $nd.Source; $q = @($k, $cmd, $name, $tf) + $lists
  }
  $oF = Join-Path $Root ('nidaime-kamimatsu-' + $Slot + '.out'); $eF = Join-Path $Root ('nidaime-kamimatsu-' + $Slot + '.err')
  $t0 = Get-Date
  $p = Start-Process -FilePath $file -ArgumentList (Quote-Args $q) -NoNewWindow -PassThru -RedirectStandardOutput $oF -RedirectStandardError $eF
  $null = $p.Handle
  if (-not $p.WaitForExit($KakariSec * 1000)) { Stop-Tree $p $t0; Log ('kami-matsu ' + $cmd + ' ' + $name + ' CUT after ' + $KakariSec + ' s'); return $null }
  $p.WaitForExit()
  $out = ''; try { $out = [IO.File]::ReadAllText($oF, $U8) } catch {}
  $line = @($out -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1
  $r = $null; if ($line) { try { $r = $line | ConvertFrom-Json } catch { $r = $null } }
  Log ('kami-matsu ' + $cmd + ' ' + $name + ' ' + $(if ($line) { $line.Trim() } else { 'no answer (exit ' + $p.ExitCode + ')' }) + ' (' + [int]((Get-Date) - $t0).TotalMilliseconds + ' ms)')
  return $r
}
function Invoke-Matsu([string]$name) {
  if ($null -eq $script:pre) { $script:pre = Get-Text ('shigoto/' + $name) }
  $tx = [string]$script:pre
  if ($null -eq $script:pre) { Log ('w1984: could not read ' + $name + ': no'); return $false }
  if ($tx -notmatch $MatsuRe) { return $true }
  $m = Invoke-KamiMatsu 'miru' $name $tx
  if ($null -eq $m -or $m.dame) { Log ('w1984: tsuzuki not told for ' + $name + ': no (tried again next run)'); return $false }
  if ($m.matsu) { $script:kamiHoka = $true; Log ('w1984: ' + $name + ' waits for paper ' + $m.n + ' (' + $m.why + '): looked past'); return $false }
  $s = Invoke-KamiMatsu 'toru' $name $tx
  if ($null -eq $s -or $s.dame) { Log ('w1984: path marks not told for ' + $name + ': no (tried again next run)'); return $false }
  if ($s.matsu) { $script:kamiHoka = $true; Log ('w1984: ' + $name + ' waits, path ' + $s.michi + ' is held by ' + $s.mochi.kami + ' (' + $s.mochi.dai + '): looked past'); return $false }
  if (-not $s.nashi) { $script:matsuHeld = $name; $script:matsuText = $tx }
  return $true
}
function Hanasu-Matsu([string]$name) {
  if (-not $script:matsuHeld -or $script:matsuHeld -ne $name) { return }
  try { [void](Invoke-KamiMatsu 'hanasu' $name $script:matsuText) } catch { }
  $script:matsuHeld = $null
}
# w1166 ichi2: the frame of a paper = the number in a name like w1234-xxx.md (one paper per frame); else ''
function Get-WakuOf([string]$n) { if ($n -match '^w([0-9]{4})-') { return $Matches[1] }; return '' }
# w1166 ichi2: papers of queued frames first, in the order of the queue (asked once per run); then the
#   others by name, as before. No answer from kakari -> by name.
function Get-PaperOrder($list) {
  $a = @($list | Where-Object { $_ -like '*.md' })
  if (-not $Onaji -or -not @($a | Where-Object { Get-WakuOf $_ }).Count) { return @($a | Sort-Object) }
  if ($null -eq $script:junban) { $r = Invoke-Kakari @('jun'); $script:junban = @(); if ($r -and $r.jun) { $script:junban = @($r.jun | ForEach-Object { [string]$_ }) } }
  return @($a | Sort-Object @{ Expression = { $k = [array]::IndexOf([string[]]$script:junban, (Get-WakuOf $_)); if ($k -lt 0) { 99999 } else { $k } } }, @{ Expression = { $_ } })
}
# w1166 ichi2: after kekka is put: OWARI on the last line -> the frame is done; anything else -> the mark
#   is taken off, so the frame goes back to the queue and is never left marked with nobody on it.
# w1175 (2): the rest paper of an answer that ended in MARK: TOCHUU. Shape (LF, UTF-8 without BOM):
#   [<!-- yomu-dake --> when the task paper starts with it] / "# tsuzuki: <name>" / one line "this paper is the rest
#   of a job that came back mid-way" / "## rest of the last answer" = the answer from its first line that names
#   the rest or the next step (nokori / tsugi no te) to the end, else its last 4000 chars (MARK lines left out) /
#   "## the task paper" between <!-- moto-kami --> and <!-- /moto-kami --> (a rest paper of a rest paper takes only
#   that block again, so it never grows). Written to $Root\nidaime-tsuzuki-<slot>.md; returns that path or $null.
function New-TsuzukiPaper([string]$name, [string]$answer) {
  $orig = $script:paper; if ($null -eq $orig) { $orig = $script:pre }
  if ($null -eq $orig) { $orig = Get-Text ('shigoto/' + $name) }
  if ($null -eq $orig) { return $null }
  $task = [string]$orig
  $i0 = $task.IndexOf('<!-- moto-kami -->'); $i1 = $task.LastIndexOf('<!-- /moto-kami -->')
  if ($i0 -ge 0 -and $i1 -gt $i0) { $task = $task.Substring($i0 + 18, $i1 - $i0 - 18).Trim([char[]]"`r`n") }
  $task = $task -replace "`r`n", "`n"
  $yomu = (((@($task -split "`n") | Select-Object -First 1) + '').TrimStart([char]0xFEFF).Trim() -eq '<!-- yomu-dake -->')   # same look as $yomuDake below
  $lines = @(([string]$answer -replace "`r`n", "`n") -split "`n" | Where-Object { $_.Trim() -notmatch '^MARK: (TOCHUU|OWARI)$' })
  $from = -1
  for ($k = 0; $k -lt $lines.Count; $k++) { if ($lines[$k] -match ('^\s*(#+\s*|[-*]\s*|\*\*)?(' + (J '\u6b8b\u308a') + '|' + (J '\u6b21\u306e\u624b') + ')')) { $from = $k; break } }
  if ($from -ge 0) { $rest = ($lines[$from..($lines.Count - 1)] -join "`n").Trim() }
  else { $rest = (J '\uff08\u524d\u306e\u7b54\u3048\u306b\u300c\u6b8b\u308a\u300d\u306e\u7bc0\u304c\u7121\u3044\u306e\u3067\u3001\u7d42\u308f\u308a\u306e 4000 \u5b57\u3092\u5199\u3057\u305f\uff09') + "`n" + (Get-Tail (($lines -join "`n").Trim()) 4000) }
  if (-not $rest.Trim()) { return $null }
  $t = ''
  if ($yomu) { $t += "<!-- yomu-dake -->`n" }
  $t += '# ' + (J '\u7d9a\u304d') + ': ' + $name + "`n`n"
  $t += (J '\u3053\u306e\u7d19\u306f\u9014\u4e2d\u3067\u8fd4\u3063\u305f\u4ed5\u4e8b\u306e\u7d9a\u304d\u3002\u4e0b\u306e\u300c\u5143\u306e\u7d19\u300d\u3092\u3001\u300c\u524d\u306e\u7b54\u3048\u306e\u6b8b\u308a\u300d\u3092\u898b\u3066\u6b8b\u308a\u3060\u3051\u3059\u308b\u3002') + "`n`n"
  $t += '## ' + (J '\u524d\u306e\u7b54\u3048\u306e\u6b8b\u308a') + "`n`n" + $rest + "`n`n"
  $t += '## ' + (J '\u5143\u306e\u7d19') + "`n`n<!-- moto-kami -->`n" + $task.Trim([char[]]"`r`n") + "`n<!-- /moto-kami -->`n"
  $f = Join-Path $Root ('nidaime-tsuzuki-' + $Slot + '.md')
  try { [IO.File]::WriteAllText($f, $t, $U8) } catch { Log ('w1175: rest paper not written: ' + $_.Exception.Message); return $null }
  return $f
}
#   w1175 (2): an answer that ends in MARK: TOCHUU gets a rest paper (New-TsuzukiPaper) and goes back through
#   kakari tochuu (the rest paper is put as shigoto/<name>-tsuzuki-N.md and the mark is taken off; the 3rd time
#   in a row the frame is set aside as temachi). If the paper can not be made or tochuu gives no good answer,
#   kaesu as before (one log line).
# w1341 (paper w1341-hyou-wake-1): before sumi, the commit numbers (7-40 hex, as kakari oshita reads them) and
#   the counts seen (a line "<label with the kanji for count>: <number>", ASCII or full-width colon) named in
#   the answer are written into a proof table <Root>\nidaime-akashi-<Slot>.json in the shape of sumi-akashi.js
#   ({waku, kotoKazu 1, koto [{no 1, shou [{shu commit, sha} | {shu kazu, na, atai}]}]}); it goes to kakari
#   sumi as --akashi. No commit and no count in the answer -> $null: no table, no sumi (kaesu as before).
function New-AkashiHyou([string]$w, [string]$answer) {
  $shou = New-Object System.Collections.ArrayList
  $seen = @{}
  foreach ($m in [regex]::Matches(('' + $answer), '(?i)\b[0-9a-f]{7,40}\b')) {
    $s = $m.Value.ToLowerInvariant(); if ($seen.ContainsKey($s)) { continue }; $seen[$s] = $true
    [void]$shou.Add([ordered]@{ shu = 'commit'; sha = $s })
  }
  foreach ($m in [regex]::Matches(('' + $answer), '(?m)^[ \t]*(?:[-*][ \t]*)?([^:\uff1a\r\n]{0,40}\u6570[^:\uff1a\r\n]{0,20}?)[ \t]*[:\uff1a][ \t]*(-?[0-9]+(?:\.[0-9]+)?)')) {
    $na = $m.Groups[1].Value.Trim(); if (-not $na) { continue }
    [void]$shou.Add([ordered]@{ shu = 'kazu'; na = $na; atai = [double]::Parse($m.Groups[2].Value, [Globalization.CultureInfo]::InvariantCulture) })
  }
  if ($shou.Count -eq 0) { return $null }
  $h = [ordered]@{ waku = [string]$w; kotoKazu = 1; koto = @([ordered]@{ no = 1; shou = $shou.ToArray() }) }
  $f = Join-Path $Root ('nidaime-akashi-' + $Slot + '.json')
  try { [IO.File]::WriteAllText($f, (ConvertTo-Json -InputObject $h -Depth 6 -Compress), $U8) } catch { Log ('w1341: proof table not written: ' + $_.Exception.Message); return $null }
  Log ('w1341: proof table for frame ' + $w + ': ' + $shou.Count + ' proof(s)')
  return $f
}
function Close-Waku([string]$name, [string]$answer) {
  if (-not $Onaji) { return }
  $w = Get-WakuOf $name; if (-not $w) { return }
  $last = [string](@($answer -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1)
  $cmd = $(if ($last.Trim() -ceq 'MARK: OWARI') { 'sumi' } else { 'kaesu' })
  if (('' + $last).Trim() -ceq 'MARK: TOCHUU') {
    $tf = $null; try { $tf = New-TsuzukiPaper $name $answer } catch { $tf = $null; Log ('w1175: rest paper threw ' + $name + ': ' + $_.Exception.Message) }
    if ($tf) {
      $r = Invoke-Kakari @('tochuu', $w, '--kami', $tf, '--moto', $name)
      if ($r -and -not $r.dame) { Log ('frame ' + $w + ' tochuu ' + ($r | ConvertTo-Json -Compress)); return }
      Log ('w1175: kakari tochuu ' + $w + ' ' + $(if ($r) { ($r | ConvertTo-Json -Compress) } else { 'no answer' }) + ': kaesu as before')
    } else { Log ('w1175: the rest paper of ' + $name + ' could not be made: kaesu as before') }
  }
  $akArgs = @()
  if ($cmd -eq 'sumi') {   # w1341: sumi goes with the proof table written from the answer (kakari sumi --akashi)
    $ak = $null; try { $ak = New-AkashiHyou $w $answer } catch { $ak = $null; Log ('w1341: proof table threw ' + $name + ': ' + $_.Exception.Message) }
    if ($ak) { $akArgs = @('--akashi', $ak) } else { $cmd = 'kaesu'; Log ('w1341: the answer of ' + $name + ' names no commit and no count: no proof table, kaesu as before') }
  }
  $r = Invoke-Kakari (@($cmd, $w, '--kami', $name) + $akArgs)   # w1226: only this paper is closed; the frame is done when all its papers are
  Log ('frame ' + $w + ' ' + $cmd + ' ' + $(if ($r) { ($r | ConvertTo-Json -Compress) } else { 'no answer' }))
}
# w1168 lock A (12-28/29: OWARI was written without looking at what was pushed): an answer that ends in
#   MARK: OWARI is "done" only when every commit it names is in origin/main of $HandanDir and no commit made
#   since this run began is left unpushed there. kakari.js oshita does the looking (git fetch origin main,
#   cut at 25 s) and counts the stop in jou.js (lock a: two stops and it is off for good, never put back).
#   Returns '' (let it be done) or the words to add; the caller then ends the answer with MARK: TOCHUU, so
#   Close-Waku gives the frame back (kaesu) and the result paper does not say OWARI.
#   No answer from kakari (missing, cut) -> '' as before the lock (logged).
function Test-JouA([string]$name, [string]$answer) {
  if (-not $Onaji) { return '' }
  $w = Get-WakuOf $name; if (-not $w) { $w = ($name -replace '\.md$', '') }
  $last = [string](@($answer -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1)
  if ($last.Trim() -cne 'MARK: OWARI') { return '' }
  $af = Join-Path $Root ('nidaime-jou-a-' + $Slot + '.txt')
  try { [IO.File]::WriteAllText($af, $answer, $U8) } catch { Log ('lock A: answer file not written: ' + $_.Exception.Message); return '' }
  $since = [long](($runT0.ToUniversalTime() - [datetime]'1970-01-01').TotalSeconds)
  $r = Invoke-Kakari @('oshita', $w, '--answer-file', $af, '--since', [string]$since, '--repo', $HandanDir)
  if ($null -eq $r) { Log ('lock A: kakari oshita gave nothing for ' + $name + ' (let through, as before the lock)'); return '' }
  if ($r.dame) { Log ('lock A stopped ' + $name + ': ' + ($r | ConvertTo-Json -Compress)); return [string]$r.kotoba }
  Log ('lock A: ' + $name + ' ok ' + ($r | ConvertTo-Json -Compress))
  return ''
}
# w1284 (1): Set-MatsuDake (frame 1284, owner 1-1 19:56 "with garlic"): an answer that ends MARK: TOCHUU but whose rest is
#   only to wait or to count later (the worker wrote the line of the rules) comes back as done: kakari.js matsu-dake
#   looks (the line is there, no word of work still left in the rest, nothing uncommitted in the clone); yes -> the last
#   line becomes MARK: OWARI with one line of why. Called before lock A, so a fix that is not pushed still goes back.
#   No answer from kakari / no -> the answer as it is (TOCHUU, as before).
function Set-MatsuDake([string]$name, [string]$answer) {
  if (-not $Onaji) { return $answer }
  $last = [string](@($answer -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1)
  if ($last.Trim() -cne 'MARK: TOCHUU') { return $answer }
  $mf = Join-Path $Root ('nidaime-matsu-' + $Slot + '.txt')
  try { [IO.File]::WriteAllText($mf, $answer, $U8) } catch { Log ('w1284: answer file not written: ' + $_.Exception.Message); return $answer }
  $r = Invoke-Kakari @('matsu-dake', '--answer-file', $mf, '--repo', $HandanDir)
  if ($null -eq $r) { Log ('w1284: kakari matsu-dake gave nothing for ' + $name + ' (TOCHUU as before)'); return $answer }
  if (-not $r.matsuDake) { if ($r.gyou) { Log ('w1284: ' + $name + ' wrote the wait-only line but stays TOCHUU: ' + [string]$r.why) }; return $answer }
  Log ('w1284: ' + $name + ' rest is only to wait / count later: returned as done (MARK: OWARI, lock A still looks)')
  $body = [regex]::Replace($answer.TrimEnd(), 'MARK: TOCHUU\s*$', '')
  return ($body.TrimEnd() + "`n`n" + (J '\uff08\u6b8b\u308a\u306f\u5f85\u3064\u30fb\u5f8c\u3067\u6570\u3048\u308b\u3060\u3051\u306a\u306e\u3067\u6e08\u307f\u3067\u8fd4\u3057\u305f\u30fb\u67a0 1284\uff09') + "`nMARK: OWARI")
}
# w1982 (w1890 shitagaki 2): once per answer that came back, kensan.js runs the answer's last check line again
#   in the clone ($HandanDir) and compares it with the line after it. RECORD ONLY for now: whatever it says,
#   the answer, its MARK and the frame are not changed and nothing is run again. kensan.js adds one row to
#   <Root>\iki\kensan.jsonl and writes the counts per day to <Root>\iki\kensan-hi.json (put by Push-Kensan).
#   No kensan.js / no node -> nothing (logged). Cut after 45 s (kensan.js cuts its own command at 20 s).
function Test-Kensan([string]$name, [string]$answer) {
  try {
    $kj = Join-Path $Root 'kensan.js'
    if (-not (Test-Path -LiteralPath $kj)) { return }
    $nd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nd) { Log ('w1982 kensan ' + $name + ': no node'); return }
    Test-Okure $name 'kensan'   # w2015: tell only, before the check runs in the place
    $kf = Join-Path $Root ('nidaime-kensan-' + $Slot + '.txt')
    [IO.File]::WriteAllText($kf, $answer, $U8)
    $kd = Join-Path $Root 'iki'
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $nd.Source
    $psi.Arguments = ('"' + $kj + '" "' + $kf + '" --dir "' + $HandanDir + '" --json --kiroku "' + $kd + '" --na "' + ($name -replace '"', '') + '"')
    $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
    $psi.StandardOutputEncoding = $U8
    $pr = [Diagnostics.Process]::Start($psi)
    $so = $pr.StandardOutput.ReadToEndAsync(); $null = $pr.StandardError.ReadToEndAsync()
    if (-not $pr.WaitForExit(45000)) { try { $pr.Kill() } catch { }; Log ('w1982 kensan ' + $name + ': cut at 45 s'); return }
    $o = ''; try { $o = [string]$so.Result } catch { $o = '' }
    $kk = ''; try { $j = $o | ConvertFrom-Json; $kk = ([string]$j.kekka + ' ' + [string]$j.why + ' ' + [string]$j.ms + ' ms ' + [string]$j.kiroku) } catch { $kk = $o.Trim() }
    if ($kk.Length -gt 300) { $kk = $kk.Substring(0, 300) }
    Log ('w1982 kensan ' + $name + ' exit ' + $pr.ExitCode + ' ' + $kk + ' (' + $sw.ElapsedMilliseconds + ' ms in all, record only)')
  } catch { Log ('w1982 kensan ' + $name + ' threw: ' + $_.Exception.Message) }
}
# w2015: how far origin/main of the place ($HandanDir) is behind the real main (okure.js: git ls-remote, gh compare
#   only when the commits are not here). TELL ONLY: one log line when 1 commit or more; nothing is stopped, fetched
#   or taken in. One row to <Root>\iki\okure.jsonl each time. No okure.js / no node -> nothing. Cut after 30 s.
function Test-Okure([string]$name, [string]$toki) {
  try {
    $oj = Join-Path $Root 'okure.js'
    if (-not (Test-Path -LiteralPath $oj)) { return }
    $nd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nd) { return }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $nd.Source
    $psi.Arguments = ('"' + $oj + '" --dir "' + $HandanDir + '" --kiroku "' + (Join-Path $Root 'iki') + '" --na "' + ($name -replace '"', '') + '" --toki ' + $toki)
    $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
    $psi.StandardOutputEncoding = $U8
    $pr = [Diagnostics.Process]::Start($psi)
    $so = $pr.StandardOutput.ReadToEndAsync(); $null = $pr.StandardError.ReadToEndAsync()
    if (-not $pr.WaitForExit(30000)) { try { $pr.Kill() } catch { }; Log ('w2015 okure ' + $name + ' ' + $toki + ': cut at 30 s'); return }
    $o = ''; try { $o = ([string]$so.Result).Trim() } catch { $o = '' }
    if ($o) { Log ('w2015 okure ' + $name + ' ' + $toki + ': ' + $o) }
  } catch { Log ('w2015 okure ' + $name + ' threw: ' + $_.Exception.Message) }
}
# w2022 (paper 2014): old locks at the start of a paper (rokutsu\jou.js --hajime). TELL ONLY: one log line when the
#   place (or its common git dir) has a lock older than 2 minutes with no live owner; nothing is taken off, renamed
#   or stopped. No rokutsu\jou.js / no node -> nothing. Cut after 30 s.
function Test-JouHajime([string]$name) {
  try {
    $jj = Join-Path $Root 'rokutsu\jou.js'
    if (-not (Test-Path -LiteralPath $jj)) { return }
    $nd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nd) { return }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $nd.Source
    $psi.Arguments = ('"' + $jj + '" --hajime "' + $HandanDir + '"')
    $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
    $psi.StandardOutputEncoding = $U8
    $pr = [Diagnostics.Process]::Start($psi)
    $so = $pr.StandardOutput.ReadToEndAsync(); $null = $pr.StandardError.ReadToEndAsync()
    if (-not $pr.WaitForExit(30000)) { try { $pr.Kill() } catch { }; Log ('w2014 jou ' + $name + ': cut at 30 s'); return }
    $o = ''; try { $o = ([string]$so.Result).Trim() } catch { $o = '' }
    if ($o) { Log ('w2014 jou ' + $name + ': ' + $o) }
  } catch { Log ('w2014 jou ' + $name + ' threw: ' + $_.Exception.Message) }
}
# ==== end of the claim helper ====
$U8     = New-Object System.Text.UTF8Encoding($false)
function J([string]$s) { return [regex]::Unescape($s) }
$W_OCHITA = J '\u843d\u3061\u305f'          # ochita
$W_UKENAI = J '\u53d7\u3051\u306a\u3044'    # ukenai
$W_SUMI   = J '\u6e08\u307f'                # sumi
$W_NIDO   = J '\uff08\u4e8c\u5ea6\u56de\u3057\u3066\u8fd4\u3089\u306a\u304b\u3063\u305f\uff09'   # (ran twice, nothing came back)
$W_SOTO   = J '\u5916\u306e\u843d\u3061'    # soto no ochi (outside fall)

$log  = Join-Path $Root 'nidaime-shigoto.log'
$done = Join-Path $Root 'nidaime-done.txt'
$lock = Join-Path $Root 'nidaime-shigoto.lock'
if ($Slot -gt 0) { $lock = Join-Path $Root ('nidaime-slot-' + $Slot + '.lock') }   # w1111: one lock per worker
$retry = Join-Path $Root 'nidaime-retry.txt'   # w1036: papers taken a second time
$finF  = Join-Path $Root 'nidaime-fin.txt'     # w1111: kekka put by this machine
$runD  = Join-Path $Root 'nidaime-run'         # w1111: nidaime-run\<name>.txt = a paper being run
$slotOut = Join-Path $Root ('nidaime-slot-' + $Slot + '.out')
$script:selfPath = $MyInvocation.MyCommand.Path   # w1111: the workers run this same file
$tagS = $(if ($Slot -gt 0) { '[s' + $Slot + '] ' } else { '' })
if ($IkiNaka) { $tagS = '[naka] ' }   # w1855
function Log([string]$m) {
  # w1111: several processes write here; a sharing clash is tried again (never throws)
  $l = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $tagS + $m + "`r`n"
  for ($i = 0; $i -lt 5; $i++) { try { [IO.File]::AppendAllText($log, $l, $U8); return } catch { Start-Sleep -Milliseconds (50 + 50 * $i) } }
}
# w1111: one named mutex for the shared books (done / retry / fin / children / kept lists / end rows)
$script:mxName = 'Local\NidaimeShigotoBook'; if ($env:NIDAIME_MUTEX) { $script:mxName = 'Local\' + $env:NIDAIME_MUTEX }
$script:mx = $null; $script:mxDepth = 0
function Enter-Book {
  if ($script:mxDepth -gt 0) { $script:mxDepth++; return $true }
  if (-not $script:mx) { $script:mx = New-Object System.Threading.Mutex($false, $script:mxName) }
  $got = $false
  try { $got = $script:mx.WaitOne(60000) } catch [System.Threading.AbandonedMutexException] { $got = $true }   # its holder died: ours now
  if ($got) { $script:mxDepth = 1 } else { Log 'book: mutex not got in 60 s' }
  return $got
}
function Exit-Book {
  if ($script:mxDepth -le 0) { return }
  $script:mxDepth--
  if ($script:mxDepth -eq 0) { try { $script:mx.ReleaseMutex() } catch {} }
}
function Get-Lines([string]$f) { if (Test-Path -LiteralPath $f) { try { return @(Get-Content -LiteralPath $f -Encoding UTF8) } catch {} }; return @() }
function Add-Line([string]$f, [string]$s) {
  [void](Enter-Book)
  try { for ($i = 0; $i -lt 5; $i++) { try { [IO.File]::AppendAllText($f, ($s + "`r`n"), $U8); break } catch { Start-Sleep -Milliseconds 100 } } } finally { Exit-Book }
}
# w1111: the mark of a paper being run. Alive = its process is there with the same start time.
function Get-MarkPath([string]$n) { return (Join-Path $runD ($n + '.txt')) }
function Get-StartTicks([int]$id) { try { $g = Get-Process -Id $id -ErrorAction Stop; $t = $g.StartTime.ToUniversalTime().Ticks; $g.Dispose(); return [long]$t } catch { return [long]0 } }
function Test-LiveMark([string]$n) {
  $mp = Get-MarkPath $n
  if (-not (Test-Path -LiteralPath $mp)) { return $false }
  # w1111 fix: a mark that can not be read or is short (empty, only \0) is alive only while it is new
  #   (last written under 60 s ago: being written); older = dead, so the paper can be taken again
  $f = @(); $bad = $false
  try { $f = @(([IO.File]::ReadAllText($mp)).Trim([char]0, ' ', "`r", "`n") -split '\|') } catch { $bad = $true }
  if (-not $bad -and ($f.Count -lt 2 -or -not $f[0] -or -not $f[1])) { $bad = $true }
  if ($bad) {
    $age = 0.0; try { $age = ((Get-Date).ToUniversalTime() - [IO.File]::GetLastWriteTimeUtc($mp)).TotalSeconds } catch { return $false }
    return ($age -lt 60)
  }
  $id = 0; $tk = [long]0; try { $id = [int]$f[0]; $tk = [long]$f[1] } catch { return $false }
  if ($id -eq $PID) { return $true }
  $now = Get-StartTicks $id
  return ($now -ne 0 -and $now -eq $tk)
}
function New-Mark([string]$n) {
  # $true = this run holds the mark now. A left-over mark (its process gone) is taken over.
  # w1111 fix: the look + take-over + CreateNew run under the book mutex (nests in a caller's hold)
  if (-not (Enter-Book)) { return $false }
  try {
    if (-not (Test-Path -LiteralPath $runD)) { New-Item -ItemType Directory -Force -Path $runD | Out-Null }
    $mp = Get-MarkPath $n
    if (Test-Path -LiteralPath $mp) {
      if (Test-LiveMark $n) { return $false }
      Log ('mark left over, taken over: ' + $n); try { Remove-Item -LiteralPath $mp -Force -ErrorAction Stop } catch { return $false }
    }
    $me = Get-StartTicks $PID
    try {
      $fs = New-Object IO.FileStream($mp, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::Read)
      $b = $U8.GetBytes([string]$PID + '|' + $me); $fs.Write($b, 0, $b.Length); $fs.Close(); return $true
    } catch { return $false }
  } finally { Exit-Book }
}
function Remove-MyMark([string]$n) {
  if (-not $n) { return }
  $mp = Get-MarkPath $n
  try { $f = ([IO.File]::ReadAllText($mp)).Trim() -split '\|'; if ($f[0] -eq [string]$PID) { Remove-Item -LiteralPath $mp -Force -ErrorAction SilentlyContinue } } catch {}
}

# w1039: not WMI / CIM (a stuck CIM read can hold the exit); ComputerInfo reads it directly.
#   Proof run only: env NIDAIME_FAKE_FREE_MB stands for the free memory. -1 = could not read.
#   w1042c: the fake may be a list "400,450,700" read one value per call (the last one repeats).
#   Every read also keeps the run's first and smallest value (for iki-log.tsv).
$script:fakeIdx = 0; $script:freeStart = $null; $script:freeMin = $null
function Get-FreeMb {
  $v = -1
  if ($env:NIDAIME_FAKE_FREE_FILE) {   # w1111 proof run: one number in a file, read on every call
    try { $v = [int](([IO.File]::ReadAllText($env:NIDAIME_FAKE_FREE_FILE)).Trim()) } catch { $v = -1 }
  } elseif ($env:NIDAIME_FAKE_FREE_MB) {
    $l = @($env:NIDAIME_FAKE_FREE_MB -split ',')
    $v = [int]$l[[Math]::Min($script:fakeIdx, $l.Count - 1)]; $script:fakeIdx++
  } else {
    try {
      Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction Stop
      $v = [int]([double](New-Object Microsoft.VisualBasic.Devices.ComputerInfo).AvailablePhysicalMemory / 1MB)
    } catch { $v = -1 }
  }
  if ($v -ge 0) {
    if ($null -eq $script:freeStart) { $script:freeStart = $v }
    if ($null -eq $script:freeMin -or $v -lt $script:freeMin) { $script:freeMin = $v }
    # w1042c fix 5: the run-cut timer writes the end row from these (it can not call this script)
    try { [NidaimeCut2]::FreeStart = [int]$script:freeStart; [NidaimeCut2]::FreeMin = [int]$script:freeMin } catch {}
  }
  return $v
}

# ---- role: second machine only ----
if (-not $SkipRole) {
  # w1923: hataraki-dai.json names the machine. It runs only when that name and machine-role.txt agree:
  #   nidaime <-> second (as before; no role.ps1 -> no run), ichidai <-> not second (role.ps1 may be missing there).
  $r = Join-Path $Root 'role.ps1'
  $isSecond = $false
  if (Test-Path -LiteralPath $r) { . $r; $isSecond = [bool](Test-SecondMachine) } elseif ($DAI.dai -ne 'ichidai') { exit 0 }
  if (($DAI.dai -eq 'nidaime') -ne $isSecond) { exit 0 }
}
# ---- w1042 tashi 3-1: the whole run ends itself (ClaudeNidaime is IgnoreNew) ----
#   Why: a run that stood still (18:36 take -> 19:54 timeout, lock 169 min) held the task, and the
#   60-minute stale-lock rule only helps a NEW run, which IgnoreNew does not start while the old one
#   holds the task. A .NET timer in this process (no extra powershell on the 4GB machine) fires after
#   RunMaxMin: it writes "run-cut" to the log and a "run-cut" row to iki/iki-omosa.tsv, stops claude
#   (its children started after claude first, deepest first, one at a time; never taskkill /T),
#   lets go of the lock if it still holds this PID, and ends this process (exit code 3).
#   w1042c fix 3: default 70 min (w1147), FIXED (before the task's own limit PT75M, so this timer, not the task,
#   ends a run that stands still). The claude wait is min(TimeoutMin, time left - TailSec), and with
#   under MinLeftSec left no paper is taken (not marked done).
#   w1042c fix 5: the timer also adds an "end" row (13 columns, outcome run-cut) to iki/iki-log.tsv,
#   with the first / smallest free memory copied into the class by every Get-FreeMb.
#   The class is built once into iki/NidaimeCut2.dll (a new name: a NidaimeCut.dll of the 4th paper
#   has no end row and is left as it is) and loaded after that.
#   If it cannot be built or loaded, the run goes on as before (log: run-cut not armed).
$runT0 = Get-Date
$runSw = [Diagnostics.Stopwatch]::StartNew()
$armSw = $runSw   # w1042c fix 3: time left is counted from the run-cut timer's start (set again right after Arm)
$runMaxMs = $(if ($RunMaxSec -gt 0) { $RunMaxSec * 1000 } elseif ($RunMaxMin -gt 0) { $RunMaxMin * 60000 } else { $RUN_MAX_MIN * 60000 })
if (-not $IkiNaka) { try {   # w1855: the mid-round sheet (-IkiNaka) arms no run-cut timer (the pool cuts it)
  $cdll = Join-Path $Root 'iki\NidaimeCut2.dll'
  if (-not ('NidaimeCut2' -as [type]) -and (Test-Path -LiteralPath $cdll)) { try { Add-Type -Path $cdll -ErrorAction Stop } catch {} }
  if (-not ('NidaimeCut2' -as [type])) {
    $cdir = Join-Path $Root 'iki'; if (-not (Test-Path -LiteralPath $cdir)) { New-Item -ItemType Directory -Force -Path $cdir | Out-Null }
    Add-Type -OutputAssembly $cdll -TypeDefinition @'
using System; using System.IO; using System.Threading; using System.Diagnostics; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class NidaimeCut2 {
  [StructLayout(LayoutKind.Sequential)] struct PBI { public IntPtr a; public IntPtr b; public IntPtr c; public IntPtr d; public IntPtr id; public IntPtr parent; }
  [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr h, int c, ref PBI p, int l, out int r);
  static int Parent(Process p) { try { PBI b = new PBI(); int r; if (NtQueryInformationProcess(p.Handle, 0, ref b, Marshal.SizeOf(b), out r) != 0) return -1; return b.parent.ToInt32(); } catch { return -1; } }
  static Timer t; static string logP, lockP, omP; static string shown;
  public static volatile int Child = 0;
  public static DateTime Since = DateTime.MinValue;
  public static DateTime T0 = DateTime.Now;
  public static volatile int FreeStart = -1;
  public static volatile int FreeMin = -1;
  static string ikiLogP, restP;
  public static void Arm(int ms, string log, string lk, string om, string shownMin, string ikiLog, string restF) { logP = log; lockP = lk; omP = om; shown = shownMin; ikiLogP = ikiLog; restP = restF; T0 = DateTime.Now; t = new Timer(Fire, null, ms, Timeout.Infinite); }
  static void W(string m) { try { File.AppendAllText(logP, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + m + "\r\n"); } catch {} }
  static void Stop(int top) {
    Process[] all = Process.GetProcesses();
    var kids = new Dictionary<int, List<Process>>();
    foreach (Process q in all) { if (q.Id == top) continue; int pp = Parent(q); if (pp <= 0) continue; DateTime st; try { st = q.StartTime; } catch { continue; } if (st < Since) continue; if (!kids.ContainsKey(pp)) kids[pp] = new List<Process>(); kids[pp].Add(q); }
    var order = new List<Process>(); var lvl = new List<int> { top }; var seen = new HashSet<int> { top };
    for (int d = 0; d < 20 && lvl.Count > 0; d++) { var nx = new List<int>(); foreach (int id in lvl) { if (!kids.ContainsKey(id)) continue; foreach (Process k in kids[id]) { if (seen.Add(k.Id)) { order.Add(k); nx.Add(k.Id); } } } lvl = nx; }
    order.Reverse();
    foreach (Process k in order) { if (k.ProcessName.ToLower() == "conhost") continue; try { k.Kill(); W("run-cut stopped " + k.ProcessName + " " + k.Id); } catch {} }
    // the top too only if it started after Since (claude's id may have been used again by another process)
    try { Process tp = Process.GetProcessById(top); if (tp.StartTime >= Since) { tp.Kill(); W("run-cut stopped claude " + top); } else { W("run-cut left pid " + top + " (started before this claude)"); } } catch {}
  }
  static void Fire(object o) {
    int me = Process.GetCurrentProcess().Id;
    W("run-cut after " + shown + ": this run ends itself (pid " + me + ")");
    int c = Child; if (c > 0) Stop(c);
    try { if (File.Exists(lockP) && File.ReadAllText(lockP).Trim() == me.ToString()) { File.Delete(lockP); W("run-cut let go of the lock"); } } catch {}
    try {
      double at = Math.Floor((DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalSeconds);
      double wall = Math.Floor((DateTime.Now - T0).TotalSeconds);
      if (File.Exists(omP)) File.AppendAllText(omP, at + "\t" + DateTime.UtcNow.AddHours(9).ToString("yyyy-MM-ddTHH:mm:ss") + "+09:00\trun-cut\t\t\t\t" + wall + "\t\t" + me + "\n");
    } catch {}
    // w1042c fix 5: the same 13 columns as the script's end row (t free_mb loop paper claude_n matsu ms
    //   stage free_start free_min run_min outcome rest_n), outcome run-cut
    try {
      if (File.Exists(ikiLogP)) {
        string rn = ""; try { if (File.Exists(restP)) rn = File.ReadAllText(restP).Trim(); } catch {}
        string rm = Math.Round((DateTime.Now - T0).TotalMinutes, 1).ToString(System.Globalization.CultureInfo.InvariantCulture);
        string[] er = { DateTime.UtcNow.AddHours(9).ToString("yyyy-MM-ddTHH:mm:ss") + "+09:00", "", "", "", "", "", "", "end",
                        FreeStart >= 0 ? FreeStart.ToString() : "", FreeMin >= 0 ? FreeMin.ToString() : "", rm, "run-cut", rn };
        File.AppendAllText(ikiLogP, String.Join("\t", er) + "\n");
      }
    } catch {}
    Environment.Exit(3);
  }
}
'@ -ErrorAction Stop
    Add-Type -Path $cdll -ErrorAction Stop
  }
  [NidaimeCut2]::Arm([int]$runMaxMs, $log, $lock, (Join-Path $Root 'iki\iki-omosa.tsv'), ([string][int]($runMaxMs / 1000) + ' s'), (Join-Path $Root 'iki\iki-log.tsv'), (Join-Path $Root 'nidaime-rest.txt'))
  $armSw = [Diagnostics.Stopwatch]::StartNew()
} catch { Log ('run-cut not armed: ' + $_.Exception.Message) } }

# w1042: the "alive" sheet (iki/iki.json + iki/iki-log.tsv), script only, never stops this run
#   w1111: the pool only (a worker's head would write the sheet 4 times at once)
if ($Slot -eq 0 -and -not $IkiNaka) { try { & (Join-Path $Root 'nidaime-iki.ps1') -Root $Root } catch {} }   # w1855: not for the mid-round sheet



# ---- w1039 (7): outside fall ----
$script:held = $null      # the paper this run marked in done / retry (set right after marking)
$script:inSoto = $false
function Remove-Name([string]$n) {
  # take the exact name out of done and retry ('#soto <name>' lines stay: they are the count)
  [void](Enter-Book)   # w1111
  try {
  foreach ($f in @($done, $retry)) {
    if (-not (Test-Path -LiteralPath $f)) { continue }
    $keep = @(Get-Content -LiteralPath $f -Encoding UTF8 | Where-Object { $_ -ne $n })
    $body = ''; if ($keep.Count -gt 0) { $body = ($keep -join "`r`n") + "`r`n" }
    [IO.File]::WriteAllText($f, $body, $U8)
  }
  } finally { Exit-Book }
}
function Soto-Ochi([string]$why, [switch]$NoCount) {
  $n = $script:held
  # w1039 (b): a usage limit is not one of the 3 outside falls: no '#soto' line, the name goes back
  if ($n -and $NoCount) { $script:outcome = 'limit'; Log ('limit wait, not counted ' + $n + ': ' + $why); Remove-Name $n; exit 0 }
  if (-not $n) { Log ('soto-ochi ' + $W_SOTO + ' (no paper held): ' + $why); exit 0 }
  if ($script:inSoto) { Log ('soto-ochi ' + $W_SOTO + ' again while writing ochita ' + $n + ': ' + $why); Remove-Name $n; exit 0 }
  $script:inSoto = $true
  Add-Line $retry ('#soto ' + $n)   # w1111: under the mutex
  $cnt = @(Get-Lines $retry | Where-Object { $_ -eq ('#soto ' + $n) }).Count
  $script:outcome = 'soto'
  Log ('soto-ochi ' + $W_SOTO + ' ' + $n + ' (' + $cnt + '/' + $SOTO_MAX + '): ' + $why)
  if ($cnt -ge $SOTO_MAX) {
    $t = '# kekka ' + $n + "`n`n" + (Get-Date -Format 'yyyy-MM-dd HH:mm') + (' / machine: ' + $DAI.machine) + "`n`n" + $W_OCHITA + ': ' + $W_SOTO + ' x' + $cnt + ' (' + (Hide-Private $why) + ')' + "`n" + (Get-Partial $n)
    if (Put-Text ('kekka/' + $n) $t ('kekka ' + $n)) { Log ('ochita soto ' + $n); exit 0 }
    Log ('put-failed ochita-soto ' + $n)
  }
  Remove-Name $n
  exit 0
}
function Hide-Private([string]$s) {
  # w1039 (1042-2): mask the home path, user / machine name, mail and IP addresses
  if (-not $s) { return '' }
  $h = $env:USERPROFILE
  if ($h) { foreach ($v in @($h, ($h -replace '\\', '/'), ($h -replace '\\', '\\'))) { $s = $s.Replace($v, '<home>') } }
  $s = [regex]::Replace($s, '(?i)[A-Z]:[\\/]+Users[\\/]+[^\\/\s"'']+', '<home>')
  foreach ($v in @($env:USERNAME, $env:COMPUTERNAME)) { if ($v -and $v.Length -ge 3) { $s = [regex]::Replace($s, ('(?i)\b' + [regex]::Escape($v) + '\b'), '<name>') } }
  $s = [regex]::Replace($s, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '<mail>')
  $s = [regex]::Replace($s, '\b[0-9]{1,3}(\.[0-9]{1,3}){3}\b', '<addr>')
  $s = [regex]::Replace($s, '(?i)\b([0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}\b', '<addr>')
  return $s
}
function Get-TreeCpu([int]$top, [datetime]$since) {
  # w1039b: CPU seconds of process $top and all its live children (parent PID, IkiPar as in
  #   nidaime-iki.ps1: loaded there into this same process, else from iki/IkiPar.dll, else built).
  #   Only processes started after $since are looked at (a reused PID is not a child).
  if (-not ('IkiPar' -as [type])) {
    $dll = Join-Path $Root 'iki\IkiPar.dll'
    if (Test-Path -LiteralPath $dll) { try { Add-Type -Path $dll -ErrorAction Stop } catch {} }
  }
  if (-not ('IkiPar' -as [type])) {
    # build it ONCE into the same iki/IkiPar.dll nidaime-iki.ps1 uses; later runs only load it
    $idir = Join-Path $Root 'iki'
    if (-not (Test-Path -LiteralPath $idir)) { New-Item -ItemType Directory -Force -Path $idir | Out-Null }
    Add-Type -ErrorAction Stop -OutputAssembly $dll -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class IkiPar {
  [StructLayout(LayoutKind.Sequential)] struct PBI { public IntPtr a; public IntPtr b; public IntPtr c; public IntPtr d; public IntPtr id; public IntPtr parent; }
  [DllImport("ntdll.dll")] static extern int NtQueryInformationProcess(IntPtr h, int c, ref PBI p, int l, out int r);
  public static int Parent(IntPtr h) { PBI p = new PBI(); int r; if (NtQueryInformationProcess(h, 0, ref p, Marshal.SizeOf(p), out r) != 0) return -1; return p.parent.ToInt32(); }
}
'@
    Add-Type -Path $dll -ErrorAction Stop
  }
  return (Get-Tree $top $since).Cpu
}
function Get-Tree([int]$top, [datetime]$since, [switch]$Keep) {
  # w1039c: the children of $top that started after $since, in BFS order (parents before
  #   children), and the CPU seconds of $top plus them. Every Process object is disposed,
  #   except with -Keep: then the tree's own objects come back in .Procs (not disposed; the
  #   caller kills them by these objects and disposes them after).
  #   This run ($PID) and its parents (the black window, the task that started it) are never
  #   in the list, even if a reused PID would make them look like children.
  #   w1039d: a child must have started at or after its parent (a process that started after
  #   $since but whose parent number was later reused by a tree member is not a child).
  $all = @([Diagnostics.Process]::GetProcesses())
  $mine = @{}
  try {
    $cur = $PID
    for ($k = 0; $k -lt 16 -and $cur -gt 0 -and -not $mine.ContainsKey($cur); $k++) {
      $mine[$cur] = $true
      $cp = $all | Where-Object { $_.Id -eq $cur } | Select-Object -First 1
      if (-not $cp) { break }
      $nx = -1; try { $nx = [IkiPar]::Parent($cp.Handle) } catch { $nx = -1 }
      $cur = $nx
    }
  } catch {}
  $kids = @{}   # parent -> list of processes
  $topP = $null; $seen = $null
  try {
    foreach ($q in $all) {
      if ($q.Id -eq $top) { $topP = $q; continue }
      if ($mine.ContainsKey($q.Id)) { continue }
      try { if ($q.StartTime -lt $since) { continue } } catch { continue }
      $pp = -1; try { $pp = [IkiPar]::Parent($q.Handle) } catch { continue }
      if (-not $kids.ContainsKey($pp)) { $kids[$pp] = New-Object System.Collections.ArrayList }
      [void]$kids[$pp].Add($q)
    }
    $sum = 0.0; $ids = New-Object System.Collections.ArrayList; $procs = New-Object System.Collections.ArrayList
    $startOf = @{}   # id -> StartTime of the tree members
    if ($topP) { try { $sum += $topP.TotalProcessorTime.TotalSeconds } catch {}; try { $startOf[$top] = $topP.StartTime } catch {} }
    $todo = New-Object System.Collections.Queue; $todo.Enqueue($top); $seen = @{ $top = $true }
    while ($todo.Count -gt 0) {
      $id = $todo.Dequeue()
      if (-not $kids.ContainsKey($id)) { continue }
      foreach ($c in $kids[$id]) {
        if ($seen.ContainsKey($c.Id)) { continue }
        # w1039d: child StartTime >= parent StartTime, else the parent number was reused
        $cs = $null; try { $cs = $c.StartTime } catch { continue }
        if ($startOf.ContainsKey($id) -and $cs -lt $startOf[$id]) { continue }
        $seen[$c.Id] = $true
        $startOf[$c.Id] = $cs
        try { $sum += $c.TotalProcessorTime.TotalSeconds } catch {}
        [void]$ids.Add($c.Id); [void]$procs.Add($c)
        $todo.Enqueue($c.Id)
      }
    }
    return @{ Cpu = $sum; Ids = @($ids); Procs = @($procs) }
  } finally {
    foreach ($q in $all) {
      if ($Keep -and $seen -and $seen.ContainsKey($q.Id) -and $q.Id -ne $top) { continue }   # kept for the caller
      try { $q.Dispose() } catch {}
    }
  }
}
function Stop-Tree($p, [datetime]$since) {
  # w1039c: cut claude and ONLY the children that started after $since, leaves first, one by
  #   one (no taskkill /T: a reused PID would take old processes such as the black window);
  #   the parent (Start-Process -PassThru) last.
  #   w1039d: killed through the Process objects Get-Tree held open (-Keep), not by number, and
  #   disposed only AFTER the kill: a number freed in between can not hit another process.
  $procs = @()
  try { $procs = @((Get-Tree $p.Id $since -Keep).Procs) } catch { Log ('tree list failed: ' + $_.Exception.Message) }
  for ($k = $procs.Count - 1; $k -ge 0; $k--) {
    try { if (-not $procs[$k].HasExited) { $procs[$k].Kill() } } catch {}
  }
  foreach ($q in $procs) { try { $q.Dispose() } catch {} }
  if (-not $p.HasExited) { try { $p.Kill() } catch {} }
  Log ('cut claude pid ' + $p.Id + ' and ' + $procs.Count + ' child(ren) started after ' + $since.ToString('HH:mm:ss'))
}
# ---- w1909 begin (an 362: cut by "is the output growing", only past 2 x the usual length) ----
# The usual length (s) of a paper's kind = the middle value of this log's "pool: worker N ended: sumi
#   <paper> (M min" rows (the last 4 MB). Kind = the first word after the number (1856-mimi2-yoji-2.md
#   -> mimi2). Under 3 rows of the kind: the middle of all sumi rows. No rows: -1 (old numbers stay).
#   Proof run only: env NIDAIME_USUAL_SEC gives the value.
function Get-UsualSec([string]$name) {
  if ($env:NIDAIME_USUAL_SEC) { return [double]$env:NIDAIME_USUAL_SEC }
  $kindOf = { param($n) (($n -replace '\.md$', '') -replace '^[0-9]+-', '').Split('-')[0] }
  $k = & $kindOf $name
  $txt = ''
  try {
    $fs = [IO.File]::Open($log, 'Open', 'Read', 'ReadWrite')
    try { if ($fs.Length -gt 4MB) { [void]$fs.Seek(-4MB, 'End') }; $sr = New-Object IO.StreamReader($fs, $U8); $txt = $sr.ReadToEnd() } finally { $fs.Dispose() }
  } catch { return -1 }
  $mine = New-Object System.Collections.ArrayList; $every = New-Object System.Collections.ArrayList
  foreach ($m in [regex]::Matches($txt, 'pool: worker [0-9]+ ended: sumi (\S+\.md) \(([0-9.]+) min')) {
    $v = 60 * [double]::Parse($m.Groups[2].Value, [Globalization.CultureInfo]::InvariantCulture)
    [void]$every.Add($v); if ((& $kindOf $m.Groups[1].Value) -eq $k) { [void]$mine.Add($v) }
  }
  $use = $mine; if ($mine.Count -lt 3) { $use = $every }
  if ($use.Count -lt 1) { return -1 }
  $s = @($use | Sort-Object); $n = $s.Count; $h = [int][Math]::Floor($n / 2)
  if ($n % 2) { return [double]$s[$h] }
  return ([double]$s[$h - 1] + [double]$s[$h]) / 2
}
# The output of a claude -p run: out/err + every .jsonl of its session folder (Claude Code adds a row per
#   message and tool result under projects\<the job folder, every non letter/digit as '-'>).
function Get-DashiSize([string]$jobDir, [string[]]$files) {
  $n = [long]0
  foreach ($f in $files) { try { $n += (New-Object IO.FileInfo($f)).Length } catch {} }
  $pd = Join-Path $Root ('projects\' + ($jobDir -replace '[^A-Za-z0-9]', '-'))
  try { foreach ($j in [IO.Directory]::GetFiles($pd, '*.jsonl', 'AllDirectories')) { try { $n += (New-Object IO.FileInfo($j)).Length } catch {} } } catch {}
  return $n
}
# The git folder of the clone (a worktree has a .git FILE: "gitdir: <path>").
function Get-CloneGitDir([string]$dir) {
  $g = Join-Path $dir '.git'
  try { if (Test-Path -LiteralPath $g -PathType Leaf) { $l = [IO.File]::ReadAllText($g).Trim(); if ($l -match '^gitdir:\s*(.+)$') { return $Matches[1].Trim() } } } catch {}
  return $g
}
# '' or what is under way: a push / an integration / a restart is never cut by the usual-length cut.
#   The clone: rebase-merge, rebase-apply, MERGE_HEAD, CHERRY_PICK_HEAD, REVERT_HEAD, index.lock.
#   claude's tree (children started after $since): git-remote-http(s), ssh, shutdown.
function Test-Tochuu($p, [datetime]$since, [string]$gitDir) {
  foreach ($m in @('rebase-merge', 'rebase-apply', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'index.lock')) {
    if ($gitDir -and (Test-Path -LiteralPath (Join-Path $gitDir $m))) { return ('git ' + $m) }
  }
  $hit = ''; $procs = @()
  try { $procs = @((Get-Tree $p.Id $since -Keep).Procs) } catch {}
  foreach ($q in $procs) { try { $nm = $q.ProcessName.ToLower(); if (-not $hit -and @('git-remote-https', 'git-remote-http', 'ssh', 'shutdown') -contains $nm) { $hit = $nm } } catch {} }
  foreach ($q in $procs) { try { $q.Dispose() } catch {} }
  return $hit
}
# The cut itself (no side effects, for the proof): '' = go on waiting.
function Get-KiruWhy([long]$ms, [long]$limMs, [long]$hardMs, [long]$lastMove, [long]$stallMs, [string]$tochuu) {
  if ($ms -ge $hardMs) { return ('timeout ' + [int]($hardMs / 1000) + ' s (the run ends)') }
  if ($ms -lt $limMs) { return '' }
  if (($ms - $lastMove) -lt $stallMs) { return '' }
  if ($tochuu) { return '' }
  return ('timeout (past 2 x usual ' + [int]($limMs / 1000) + ' s and the output did not grow for ' + [int]($stallMs / 1000) + ' s)')
}
# ---- w1909 end ----
function Get-HeldFile([string]$dir) {
  # w1111 fix (die): the first of prompt.txt / out.txt / err.txt of a job that some process still holds
  #   ('' = none held). A worker that fell can leave its claude (and the claude's children) running:
  #   they hold these files until they end (stdin / stdout / stderr).
  foreach ($nm in @('prompt.txt', 'out.txt', 'err.txt')) {
    $f = Join-Path $dir $nm
    if (-not (Test-Path -LiteralPath $f)) { continue }
    try { $fs = [IO.File]::Open($f, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None); $fs.Close() }
    catch [System.IO.FileNotFoundException] { continue }
    catch { return $nm }
  }
  return ''
}
function Give-Back([string]$n, [bool]$wasRetry) {
  # w1111 fix (die): undo this run's claim of $n (the retry line of a retake, else the done line), so
  #   the paper is taken again by a later worker / run and is never lost or called "ochita twice"
  if ($script:kamiInHeld -and $script:kamiInHeld -eq $n) { try { [void](Invoke-KamiIn 'hanasu' $n) } catch { } }   # w1923: our paper mark goes free too
  Hanasu-Matsu $n   # w1984: our path marks go free too
  [void](Enter-Book)
  try {
    $f = $(if ($wasRetry) { $retry } else { $done })
    if (Test-Path -LiteralPath $f) {
      $keep = @(Get-Content -LiteralPath $f -Encoding UTF8 | Where-Object { $_ -ne $n })
      $body = ''; if ($keep.Count -gt 0) { $body = ($keep -join "`r`n") + "`r`n" }
      [IO.File]::WriteAllText($f, $body, $U8)
    }
  } finally { Exit-Book }
}
function Get-Tail([string]$s, [int]$n) { if (-not $s) { return '' }; if ($s.Length -le $n) { return $s }; return $s.Substring($s.Length - $n) }
function Get-Partial([string]$n) {
  # the partial.md of a paper (for the last "ochita"), or '' when there is none
  $pf = Join-Path $Root ('nidaime-jobs\' + ($n -replace '\.md$','') + '\partial.md')
  if (-not (Test-Path -LiteralPath $pf)) { return '' }
  try { return "`n" + [IO.File]::ReadAllText($pf, $U8) } catch { return '' }
}
function Test-Soto([string]$a, [string]$b) {
  # wide: the head shapes first, then any word of $SOTO_WORDS (only for a run that did not end
  #   with exit 0 and an answer)
  $h = Test-SotoHead $a $b; if ($h) { return $h }
  foreach ($w in $SOTO_WORDS) { if ($a -match ('(?i)' + $w) -or $b -match ('(?i)' + $w)) { return $w } }
  return ''
}
function Test-SotoHead([string]$a, [string]$b) {
  # narrow: the fixed failure shapes at the head of the text
  foreach ($x in @($a, $b)) { if ($x -match $SOTO_HEAD) { return 'head: ' + $Matches[1] } }
  return ''
}

# ---- w1038: cut by time (w1039: a cut is an outside fall) ----
# A CIM read runs in its own runspace (same process, no new powershell on the 4GB machine).
# Returns what the block returned, or $null when it threw. Not back after CutSec s -> CUT, exit.
function Invoke-CimCut([string]$what, [string]$code) {
  Log ($what + ' begin (cut after ' + $CutSec + ' s)')
  if ($env:NIDAIME_FAKE_CIM_SEC) { $code = 'Start-Sleep -Seconds ' + [int]$env:NIDAIME_FAKE_CIM_SEC + '; ' + $code }
  $ps = [powershell]::Create()
  [void]$ps.AddScript($code)
  $h = $ps.BeginInvoke()
  if (-not $h.AsyncWaitHandle.WaitOne($CutSec * 1000)) {
    Log ($what + ' CUT after ' + $CutSec + ' s: this run does nothing more')
    try { [void]$ps.BeginStop($null, $null) } catch {}
    # w1042c fix 5: the boot-time read is outside the try / finally, so the end row is written here
    #   (End-Row writes once per run, so a call inside the try does not give two rows)
    $script:outcome = 'cim-cut'; End-Row
    Soto-Ochi ($what + ' CUT after ' + $CutSec + ' s')
  }
  $o = $null
  try { $o = @($ps.EndInvoke($h)) } catch { $o = $null }
  $bad = $ps.HadErrors
  $ps.Dispose()
  if ($null -eq $o -or $o.Count -eq 0 -or $bad) { Log ($what + ' done (no value)'); return $null }
  Log ($what + ' done')
  return $o[0]
}
# w1042c (tashi 7-6): name lookup and TCP connect of the API host, each in its own runspace cut at
#   20 s (same shape as Invoke-CimCut). Proof run: env NIDAIME_NET_HOST stands for the host.
function Measure-Net {
  $hostN = 'api.github.com'; if ($env:NIDAIME_NET_HOST) { $hostN = $env:NIDAIME_NET_HOST }
  $code = '$h = "' + $hostN + '"; $sw = [Diagnostics.Stopwatch]::StartNew(); $a = $null; try { $a = [Net.Dns]::GetHostAddresses($h) } catch { }; $d = $sw.ElapsedMilliseconds; ' +
          'if (-not $a) { return "dns fail " + $d + " ms" }; $sw.Restart(); $t = New-Object Net.Sockets.TcpClient; $ok = $false; ' +
          'try { $ok = $t.ConnectAsync($a[0], 443).Wait(20000) } catch { }; $c = $sw.ElapsedMilliseconds; try { $t.Close() } catch { }; ' +
          'return ("dns " + $d + " ms, tcp " + $(if ($ok) { [string]$c + " ms" } else { "fail " + $c + " ms" }))'
  try {
    $ps = [powershell]::Create(); [void]$ps.AddScript($code); $h = $ps.BeginInvoke()
    if (-not $h.AsyncWaitHandle.WaitOne(45000)) { try { [void]$ps.BeginStop($null, $null) } catch {}; return 'dns+tcp not back in 45 s' }
    $o = @($ps.EndInvoke($h)); $ps.Dispose()
    if ($o.Count -gt 0) { return [string]$o[0] } else { return 'dns+tcp no value' }
  } catch { return ('dns+tcp not measured: ' + $_.Exception.Message) }
}
# A gh call runs as its own process with stdout / stderr in files. Returns @{ Code; Out; Err }.
# Not back after GhSec s -> killed, CUT, exit.
function Invoke-GhCut([string]$what, [string[]]$a) {
  Log ($what + ' begin (cut after ' + $GhSec + ' s)')
  $q = @($a | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } })
  if ($env:NIDAIME_FAKE_GH) {   # proof run only: a ps1 stands for gh
    $ghFile = 'powershell.exe'; $q = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $env:NIDAIME_FAKE_GH) + $q
  } else {
    $gh = Get-Command gh -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $gh) { Log ($what + ' gh not found'); return @{ Code = 1; Out = @(); Err = 'gh not found' } }
    $ghFile = $gh.Source
  }
  # nidaime-gh.out / .err are left in place (not removed): the next call overwrites them, and the
  #   last pair shows what gh said when a run stood still or fell.
  $oF = Join-Path $Root 'nidaime-gh.out'; $eF = Join-Path $Root 'nidaime-gh.err'
  if ($Slot -gt 0) { $oF = Join-Path $Root ('nidaime-gh-' + $Slot + '.out'); $eF = Join-Path $Root ('nidaime-gh-' + $Slot + '.err') }   # w1111
  if ($IkiNaka) { $oF = Join-Path $Root 'nidaime-gh-naka.out'; $eF = Join-Path $Root 'nidaime-gh-naka.err' }   # w1855: never the pool's own pair
  # w1042c (tashi 7-6): the FIRST gh of a run was slow (23:35 cut at 120 s, 23:43 112 s, the next one
  #   2 s). Its time is split: name lookup (DNS) and TCP connect of the API host, measured right
  #   before it (each cut at 20 s, no WMI), the process start (spawn) and the whole call.
  $first = -not $script:ghSeen; $script:ghSeen = $true
  $net = ''
  if ($first) { $net = Measure-Net }
  $swg = [Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath $ghFile -ArgumentList $q -NoNewWindow -PassThru `
       -RedirectStandardOutput $oF -RedirectStandardError $eF
  $null = $p.Handle   # keep the handle, or ExitCode comes back empty
  $spawnMs = $swg.ElapsedMilliseconds
  if (-not $p.WaitForExit($GhSec * 1000)) {
    try { $p.Kill() } catch {}
    if ($first) { Log ('gh-split ' + $what + ': ' + $net + ', spawn ' + $spawnMs + ' ms, whole call CUT at ' + $swg.ElapsedMilliseconds + ' ms') }
    if ($script:ghSoft) {
      # w1042c (tashi 7-7/8): a listing / alive-sheet put that is cut does not end the run
      Log ($what + ' CUT after ' + $GhSec + ' s (soft: the run goes on)')
      return @{ Code = -9; Out = @(); Err = 'CUT'; Cut = $true }
    }
    Log ($what + ' CUT after ' + $GhSec + ' s: this run does nothing more')
    Soto-Ochi ($what + ' CUT after ' + $GhSec + ' s')
  }
  $p.WaitForExit()
  if ($first) { Log ('gh-split ' + $what + ': ' + $net + ', spawn ' + $spawnMs + ' ms, whole call ' + $swg.ElapsedMilliseconds + ' ms') }
  $out = ''; $err = ''
  try { $out = [IO.File]::ReadAllText($oF, $U8) } catch {}
  try { $err = [IO.File]::ReadAllText($eF, $U8) } catch {}
  Log ($what + ' done (exit ' + $p.ExitCode + ')')
  # w1042 tashi 5-1: a gh that fell leaves its exit code, the free memory and the head of err (masked),
  #   so a fall from low memory can be told from a network fall
  if ($p.ExitCode -ne 0) {
    $eh = (Hide-Private $err) -replace "[`r`n`t]+", ' '
    if ($eh.Length -gt 200) { $eh = $eh.Substring(0, 200) }
    Log ($what + ' fell: exit ' + $p.ExitCode + ', free ' + (Get-FreeMb) + 'MB, err: ' + $(if ($eh.Trim()) { $eh.Trim() } else { '(empty)' }))
  }
  return @{ Code = $p.ExitCode; Out = @($out -split "`r?`n" | Where-Object { $_ }); Err = $err }
}

# ---- branch access: real = gh api git trees on branch nidaime / fake = a folder ----
# Returns an array (possibly empty, kept by the leading comma) or $null when the listing failed.
# w1160: the contents API lists at most 1,000 entries of a folder, so kekka/ and shigoto/ are listed
#   with the Git Trees API instead (no 1,000 cap): (1) the tree of the branch head, non-recursive,
#   gives the sha of the folder's tree, (2) that tree, non-recursive, gives the names. If GitHub says
#   truncated (a non-recursive tree over its own cap), the old contents listing is used and a WARN
#   line is logged. Same return shape as before.
function Get-NamesByContents([string]$dir) {
  $g = Invoke-GhCut ('gh list ' + $dir) @('api', ('repos/' + $Repo + '/contents/' + $dir + '?ref=' + $Branch), '--jq', '.[].name')
  if ($g.Code -ne 0) {
    if ($g.Err -match 'Not Found|HTTP 404') { return ,@() }   # folder not made yet = empty
    return $null
  }
  return ,@($g.Out | Where-Object { $_ })
}
function Get-Names([string]$dir) {
  if ($FakeBranch) {
    if (Test-Path -LiteralPath (Join-Path $FakeBranch ($dir + '.fail'))) { return $null }
    $p = Join-Path $FakeBranch $dir
    if (-not (Test-Path -LiteralPath $p)) { return ,@() }
    return ,@(Get-ChildItem -LiteralPath $p -File | ForEach-Object { $_.Name })
  }
  # (1) the branch head's tree: first line is .truncated, then one "type<TAB>sha<TAB>path" per entry
  $g = Invoke-GhCut ('gh tree ' + $Branch + ' (for ' + $dir + ')') @('api', ('repos/' + $Repo + '/git/trees/' + $Branch), '--jq', '.truncated, (.tree[] | [.type, .sha, .path] | @tsv)')
  if ($g.Code -ne 0) {
    if ($g.Err -match 'Not Found|HTTP 404') { return ,@() }   # branch not made yet = empty (as before)
    return $null
  }
  $rows = @($g.Out | Where-Object { $_ })
  if ($rows.Count -lt 1 -or ($rows[0] -ne 'true' -and $rows[0] -ne 'false')) {
    Log ('WARN gh tree ' + $Branch + ': answer not understood, listing ' + $dir + ' with contents (max 1000)')
    $x = Get-NamesByContents $dir; if ($null -eq $x) { return $null }; return ,@($x)
  }
  $rootCut = ($rows[0] -eq 'true')
  $sha = ''
  foreach ($r in @($rows | Select-Object -Skip 1)) {
    $c = $r -split "`t"
    if ($c.Count -ge 3 -and $c[0] -eq 'tree' -and $c[2] -eq $dir) { $sha = $c[1]; break }
  }
  if (-not $sha) {
    if ($rootCut) {
      Log ('WARN gh tree ' + $Branch + ': truncated and ' + $dir + ' not in it, listing with contents (max 1000)')
      $x = Get-NamesByContents $dir; if ($null -eq $x) { return $null }; return ,@($x)
    }
    return ,@()   # folder not made yet = empty
  }
  # (2) the folder's own tree, non-recursive: first line is .truncated, then one name per entry
  $g = Invoke-GhCut ('gh list ' + $dir) @('api', ('repos/' + $Repo + '/git/trees/' + $sha), '--jq', '.truncated, (.tree[] | .path)')
  if ($g.Code -ne 0) { return $null }
  $rows = @($g.Out | Where-Object { $_ })
  if ($rows.Count -lt 1 -or ($rows[0] -ne 'true' -and $rows[0] -ne 'false')) {
    Log ('WARN gh list ' + $dir + ': tree answer not understood, listing with contents (max 1000)')
    $x = Get-NamesByContents $dir; if ($null -eq $x) { return $null }; return ,@($x)
  }
  if ($rows[0] -eq 'true') {
    Log ('WARN gh list ' + $dir + ': tree truncated at ' + ($rows.Count - 1) + ' entries, listing with contents (max 1000)')
    $x = Get-NamesByContents $dir; if ($null -eq $x) { return $null }; return ,@($x)
  }
  return ,@($rows | Select-Object -Skip 1)
}
function Get-Text([string]$path) {
  if ($FakeBranch) { return [IO.File]::ReadAllText((Join-Path $FakeBranch $path), $U8) }
  $g = Invoke-GhCut ('gh read ' + $path) @('api', ('repos/' + $Repo + '/contents/' + $path + '?ref=' + $Branch), '--jq', '.content')
  if ($g.Code -ne 0) { return $null }
  return $U8.GetString([Convert]::FromBase64String((($g.Out -join '') -replace '\s','')))
}
function Put-Text([string]$path, [string]$text, [string]$msg) {
  if ($FakeBranch) {
    $p = Join-Path $FakeBranch $path
    $d = Split-Path -Parent $p
    if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
    if (Test-Path -LiteralPath $p) { Log ('put overwrites existing ' + $path) }   # stands for the sha path below
    [IO.File]::WriteAllText($p, $text, $U8)
    if ($path -like 'kekka/*') { Add-Line $finF ($path.Substring(6)) }   # w1111
    return $true
  }
  # GET the sha first: if the file is already there (e.g. claude put it), overwrite WITH the sha,
  # so the script's own record (ochita / sumi) always lands.
  # w1111: two workers putting at once can meet on the branch head (409 / conflict): try again, 3 times
  $tmp = Join-Path $Root 'nidaime-put.json'
  if ($Slot -gt 0) { $tmp = Join-Path $Root ('nidaime-put-' + $Slot + '.json') }
  if ($IkiNaka) { $tmp = Join-Path $Root 'nidaime-put-naka.json' }   # w1855
  $ok = $false
  for ($try = 1; $try -le 3 -and -not $ok; $try++) {
    $g = Invoke-GhCut ('gh sha ' + $path) @('api', ('repos/' + $Repo + '/contents/' + $path + '?ref=' + $Branch), '--jq', '.sha')
    $sha = $g.Out; if ($g.Code -ne 0) { $sha = '' }
    $obj = @{ message = $msg; branch = $Branch; content = [Convert]::ToBase64String($U8.GetBytes($text)) }
    $sha = (($sha -join '') -replace '\s','')
    if ($sha) { $obj.sha = $sha; Log ('put overwrites existing ' + $path) }
    $body = $obj | ConvertTo-Json -Compress
    [IO.File]::WriteAllText($tmp, $body, $U8)
    $g = Invoke-GhCut ('gh put ' + $path) @('api', '-X', 'PUT', ('repos/' + $Repo + '/contents/' + $path), '--input', $tmp)
    $ok = ($g.Code -eq 0)
    Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
    if (-not $ok) {
      if (([string]$g.Err) -match '(?i)\b409\b|conflict|does not match|is at [0-9a-f]+ but expected') { Log ('put met another put (' + $try + '/3): ' + $path); Start-Sleep -Milliseconds (1500 + (Get-Random -Maximum 3000)) }
      else { break }
    }
  }
  if ($ok -and $path -like 'kekka/*') { Add-Line $finF ($path.Substring(6)) }   # w1111: a kekka put by this machine
  return $ok
}

# w1042: put iki/iki.json and iki/iki-log.tsv (only its header + last 500 lines) on branch nidaime
#   w1042c (tashi 7-8): soft (a cut does not end the run). The rows stay in the local iki-log.tsv, so a
#   put that failed is carried by the next put that goes through (it sends the last 500 rows);
#   iki/iki-pending.txt counts the puts that did not go through since the last good one.
# w1930: iki/omosa.json is newer than its last good put (iki/omosa-put.txt), or was never put
function Test-OmosaNew {
  $om = Join-Path $Root 'iki\omosa.json'; $omS = Join-Path $Root 'iki\omosa-put.txt'
  try { return ((Test-Path -LiteralPath $om) -and ((-not (Test-Path -LiteralPath $omS)) -or ((Get-Item -LiteralPath $om).LastWriteTimeUtc -gt (Get-Item -LiteralPath $omS).LastWriteTimeUtc))) } catch { return $false }
}
# w1930: the omosa.json put (moved out of Push-Iki unchanged, so the mid-round -IkiOmosa process makes the same put)
function Push-Omosa {
  if (-not (Test-OmosaNew)) { return }
  $om = Join-Path $Root 'iki\omosa.json'; $omS = Join-Path $Root 'iki\omosa-put.txt'
  $ot = ''; try { $ot = [IO.File]::ReadAllText($om, $U8) } catch { $ot = '' }
  if ($ot) { if (Put-Text ($DAI.ikiOki + '/omosa.json') $ot 'iki') { Log 'put iki/omosa.json'; try { [IO.File]::WriteAllText($omS, (Get-Date).ToString('o'), $U8) } catch {} } else { Log 'put-failed iki/omosa.json' } }
}
# w1982: iki/kensan-hi.json (the counts per day of Test-Kensan: au / awanai / hashiranai / katanashi) when it is
#   newer than its last good put (iki/kensan-put.txt). Same as Push-Omosa: a failed put is tried again next time.
function Push-Kensan {
  $kh = Join-Path $Root 'iki\kensan-hi.json'; $khS = Join-Path $Root 'iki\kensan-put.txt'
  try { if (-not (Test-Path -LiteralPath $kh)) { return }; if ((Test-Path -LiteralPath $khS) -and (Get-Item -LiteralPath $kh).LastWriteTimeUtc -le (Get-Item -LiteralPath $khS).LastWriteTimeUtc) { return } } catch { return }
  $kt = ''; try { $kt = [IO.File]::ReadAllText($kh, $U8) } catch { $kt = '' }
  if ($kt) { if (Put-Text ($DAI.ikiOki + '/kensan-hi.json') $kt 'iki') { Log 'put iki/kensan-hi.json'; try { [IO.File]::WriteAllText($khS, (Get-Date).ToString('o'), $U8) } catch {} } else { Log 'put-failed iki/kensan-hi.json' } }
}
function Push-Iki([switch]$JsonOnly) {   # w1855: -JsonOnly = the mid-round put (iki.json only, one put)
  if ($Slot -gt 0) { return }   # w1111: the pool puts the sheet, workers do not
  $ij =Join-Path $Root 'iki\iki.json'; $il = Join-Path $Root 'iki\iki-log.tsv'; $pf = Join-Path $Root 'iki\iki-pending.txt'
  $pend = 0; if (Test-Path -LiteralPath $pf) { try { $pend = [int](([IO.File]::ReadAllText($pf)).Trim()) } catch { $pend = 0 } }
  $script:ghSoft = $true
  $okAll = $true
  try {
    if (Test-Path -LiteralPath $ij) {
      $t = ''; try { $t = [IO.File]::ReadAllText($ij, $U8) } catch { $t = '' }
      if ($t) { if (Put-Text ($DAI.ikiOki + '/iki.json') $t 'iki') { Log 'put iki/iki.json' } else { $okAll = $false; Log 'put-failed iki/iki.json' } }
    }
    if ($okAll -and -not $JsonOnly -and (Test-Path -LiteralPath $il)) {
      $ls = @()
      try { $ls = @(Get-Content -LiteralPath $il -Encoding UTF8 -TotalCount 1) + @(Get-Content -LiteralPath $il -Encoding UTF8 -Tail 500) } catch { $ls = @() }
      if ($ls.Count -gt 1 -and $ls[1] -eq $ls[0]) { $ls = @($ls | Select-Object -Skip 1) }   # short file: header read twice
      if ($ls.Count -gt 0) {
        if (Put-Text ($DAI.ikiOki + '/iki-log.tsv') (($ls -join "`n") + "`n") 'iki') { Log ('put iki/iki-log.tsv (' + ($ls.Count - 1) + ' rows' + $(if ($pend -gt 0) { ', carries ' + $pend + ' put(s) that did not go through' } else { '' }) + ')') }
        else { $okAll = $false; Log 'put-failed iki/iki-log.tsv' }
      }
    }
    # w1912 (w1896 ni): iki/omosa.json (the watch weights, nidaime-iki.ps1 head stage) when it is newer than
    #   its last good put (iki/omosa-put.txt). A failed put here does not count in iki-pending.txt (tried again next time).
    #   w1930: the same put is also made mid-round by its own process (-IkiNaka -IkiOmosa, see Watch-IkiNaka).
    if ($okAll -and -not $JsonOnly) { Push-Omosa }
    if ($okAll -and -not $JsonOnly) { Push-Kensan }   # w1982: iki/kensan-hi.json when newer
  } finally { $script:ghSoft = $false }
  if ($JsonOnly -and $okAll) { return }   # w1855: a good iki.json-only put carries no log rows: the count stays
  try { [IO.File]::WriteAllText($pf, [string]$(if ($okAll) { 0 } else { $pend + 1 }), $U8) } catch {}
}

# ==== w1855: the mid-round alive sheet (this file started by the pool with -IkiNaka) ====
#   The same sheet as the pool's own list stage (nidaime-iki.ps1, its mita read cut after 10 s; a value not
#   read stays as it was), written with -Stage naka, then ONE put of iki/iki.json (iki-log.tsv waits for the
#   pool's end put, which sends its last 500 rows). The pool does not wait for this process: it looks at it on
#   every step and cuts it after $NakaSec s (15). Nothing here touches the lock, the marks or the queue.
if ($IkiNaka) {
  $script:ghSeen = $true   # no dns+tcp measure here (up to 45 s): this is not the run's first gh
  $nsw = [Diagnostics.Stopwatch]::StartNew()
  if ($IkiOmosa) {   # w1930: the mid-round omosa.json put only (no sheet); soft like Push-Iki (a cut does not end anything)
    if ($Slot -gt 0) { exit 0 }
    $wasNew = Test-OmosaNew
    $script:ghSoft = $true
    try { Push-Omosa } finally { $script:ghSoft = $false }
    Log ('iki naka omosa: ' + $(if ($wasNew) { 'put tried' } else { 'not newer, no put' }) + ' in ' + $nsw.ElapsedMilliseconds + ' ms')
    exit 0
  }
  try { & (Join-Path $Root 'nidaime-iki.ps1') -Root $Root -Stage naka -Matsu $NakaMatsu -ListState $NakaList -Hataraki $NakaN } catch {}
  $sheetMs = $nsw.ElapsedMilliseconds
  Push-Iki -JsonOnly
  Log ('iki naka: sheet ' + $sheetMs + ' ms, put ' + ($nsw.ElapsedMilliseconds - $sheetMs) + ' ms (' + $NakaN + ' running, ' + $NakaMatsu + ' waiting)')
  exit 0
}

# ==== w1794: rest by a sign (iki/yasumi-ni.json on branch nidaime) ====
#   {"on":true,"at":s} = rest: no new paper (and so no queue job) is taken. A paper already running is NOT
#   stopped: it goes to its end and is put as usual. {"on":false,"at":s} or no file = awake.
#   Only the first machine's receiver writes the sign; this script only reads it (never puts it).
#   Read right before papers are taken: by the pool after its listing and again before each worker start
#   (at most once every $YasumiSec s). Unreadable / not understood -> the state last read stays.
#   The state is kept in <Root>\nidaime-yasumi.json {on, at, seen, how}: nidaime-iki.ps1 copies "on" into
#   iki.json "yasumi"; a worker only reads this file (no gh). The 10-minute run, the alive sheet and its put
#   go on while resting; when the sign is off, the next run takes papers again (no hand needed).
#   Proof run: with -FakeBranch, <FakeBranch>\iki\yasumi-ni.json; <FakeBranch>\iki\yasumi-ni.json.fail = unreadable.
$yasF = Join-Path $Root 'nidaime-yasumi.json'
$YasumiSec = Get-Kimari $Root 'shigoto.YasumiSec' 30 1
if ($env:NIDAIME_FAKE_YASUMI_SEC) { $YasumiSec = [int]$env:NIDAIME_FAKE_YASUMI_SEC }   # proof run only
$script:yasAt = $null
function Get-YasumiKept {
  # the state last read: $true = resting; no file / not understood -> $false (awake)
  try { if (Test-Path -LiteralPath $yasF) { $o = ConvertFrom-Json ([IO.File]::ReadAllText($yasF, $U8)); if ($o.on -is [bool]) { return [bool]$o.on } } } catch {}
  return $false
}
function Read-Yasumi {
  if ($null -ne $script:yasAt -and ((Get-Date) - $script:yasAt).TotalSeconds -lt $YasumiSec) { return (Get-YasumiKept) }
  $script:yasAt = Get-Date
  $prev = Get-YasumiKept
  $txt = $null; $how = ''
  if ($FakeBranch) {
    $fp = Join-Path $FakeBranch 'iki\yasumi-ni.json'
    if (Test-Path -LiteralPath ($fp + '.fail')) { $how = 'yomenai' }
    elseif (-not (Test-Path -LiteralPath $fp)) { $how = 'nashi' }
    else { try { $txt = [IO.File]::ReadAllText($fp, $U8) } catch { $how = 'yomenai' } }
  } else {
    $g = $null
    $script:ghSoft = $true
    try { $g = Invoke-GhCut 'gh read iki/yasumi-ni.json' @('api', ('repos/' + $Repo + '/contents/iki/yasumi-ni.json?ref=' + $Branch), '--jq', '.content') } catch { $g = $null } finally { $script:ghSoft = $false }
    if ($null -eq $g) { $how = 'yomenai' }
    elseif ($g.Code -eq 0) { try { $txt = $U8.GetString([Convert]::FromBase64String((($g.Out -join '') -replace '\s', ''))) } catch { $how = 'yomenai' } }
    elseif (([string]$g.Err) -match 'Not Found|HTTP 404') { $how = 'nashi' }
    else { $how = 'yomenai' }
  }
  $on = $prev; $at = $null
  if ($null -ne $txt) {
    $o = $null; try { $o = ConvertFrom-Json $txt } catch { $o = $null }
    if ($null -ne $o -and $o.on -is [bool]) { $on = [bool]$o.on; $how = 'yonda'; try { if ($null -ne $o.at) { $at = [long]$o.at } } catch {} }
    else { $how = 'yomenai' }
  } elseif ($how -eq 'nashi') { $on = $false }
  if ($how -ne 'yomenai') {
    $now = [long][Math]::Floor(([DateTime]::UtcNow - (New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc))).TotalSeconds)
    try { [IO.File]::WriteAllText($yasF, ([ordered]@{ on = $on; at = $at; seen = $now; how = $how } | ConvertTo-Json -Compress) + "`n", $U8) } catch {}
  }
  if ($how -eq 'yomenai') { Log ('yasumi: iki/yasumi-ni.json could not be read: kept ' + $(if ($on) { 'on (resting)' } else { 'off (awake)' })) }
  elseif ($on -ne $prev) { Log ('yasumi: sign ' + $(if ($on) { 'on: no new paper is taken (a paper running goes to its end)' } else { 'off: papers are taken again' }) + ' (' + $how + ')') }
  return $on
}

# ---- w1042c (tashi 6): low memory does not stop the work at once ----
#   The user (23:41): stopping at once for low memory leaves no work done. So, before any gh call:
#   (2) make room first: close ONLY (a) Edge when NO Edge process has a window (as kekka/0018) and
#       (b) this script's own left-over claude -p (recorded in nidaime-children.txt with its start
#       time) whose runner (the run that started it) is gone, with its children started after it.
#       Never: the black window, the remote screen, Defender, McAfee, anything with a window, any
#       claude not recorded here (a name list below refuses them even if a record pointed at them).
#   (3) measure again: MEM_WAIT_N times, MEM_WAIT_SEC apart. Back over the gate -> the whole list.
#       Not back but over MEM_HARD_MB -> light papers only (first lines hold <!-- karui --> or
#       <!-- yomu-dake -->; any other paper counts heavy and waits in the list, the list goes on).
#       Why this mark: yomu-dake already means "only read and write the answer", and the first
#       machine writes it; an unmarked paper may do more, so it is the safe side to call it heavy.
#   (5) under MEM_HARD_MB even after that: make room and measure again (MEM_ROUNDS rounds in this run,
#       not the next 10-minute run). Still under: "rest", nidaime-rest.txt counts rests in a row (0
#       again when a paper is taken); iki.json shows it.
#   (4) the numbers are the lines below; nidaime-mem.txt (one line "gate=500 hard=250") overrides them,
#       so they can be lowered to what iki-log.tsv shows without touching this script.
#   (tashi 9-2) a swing of a few MB around the gate (00:2x: 605 MB at the head, 598 MB after the lists)
#       does not change anything: free memory counts as "over the gate" from MEM_GATE_MB - MEM_SLACK_MB.
#       The rest rule (under MEM_HARD_MB after MEM_ROUNDS rounds) is not changed by this.
#   (tashi 9-1) a run that rests still writes and puts the alive sheet (see Rest-Now): it uses gh only,
#       never claude.
$MEM_GATE_MB = Get-Kimari $Root 'shigoto.MEM_GATE_MB' 600
$MEM_HARD_MB = Get-Kimari $Root 'shigoto.MEM_HARD_MB' 250
$MEM_SLACK_MB = Get-Kimari $Root 'shigoto.MEM_SLACK_MB' 30
$MEM_WAIT_N = Get-Kimari $Root 'shigoto.MEM_WAIT_N' 3 1
$MEM_ROUNDS = Get-Kimari $Root 'shigoto.MEM_ROUNDS' 2
$MEM_SLOT_MB = Get-Kimari $Root 'shigoto.MEM_SLOT_MB' 1000   # w1111: free MB kept for each worker already running before one more starts
                      #   (the biggest drop in one paper on the 4 GB machine was 583 MB, 12-25 08:52)
# w1814: the pool starts one more worker only while free >= MEM_YUKA_MB + MEM_SLOT_MB NOW (2500 MB with the
#   defaults). Free memory is read after the running workers took theirs, so the line is no longer
#   "gate + slot x running" (that counted them twice: worker 8 needed 7.6 GB and never started). A worker
#   that has just started has not taken its memory yet: the next one waits MEM_NEXT_SEC after it. Under
#   MEM_YUKA_MB no new worker starts (the first one too); running workers are never stopped for it.
#   nidaime-mem.txt "yuka=" overrides MEM_YUKA_MB ("slot=" still overrides MEM_SLOT_MB).
$MEM_YUKA_MB = [int]$DAI.yukaMB   # w1923: from hataraki-dai.json (default 1500)
$MEM_NEXT_SEC = Get-Kimari $Root 'shigoto.MEM_NEXT_SEC' 60
$memF = Join-Path $Root 'nidaime-mem.txt'
if (Test-Path -LiteralPath $memF) {
  try {
    $ml = [IO.File]::ReadAllText($memF)
    if ($ml -match 'gate\s*=\s*([0-9]+)') { $MEM_GATE_MB = [int]$Matches[1] }
    if ($ml -match 'hard\s*=\s*([0-9]+)') { $MEM_HARD_MB = [int]$Matches[1] }
    if ($ml -match 'slack\s*=\s*([0-9]+)') { $MEM_SLACK_MB = [int]$Matches[1] }
    if ($ml -match 'slot\s*=\s*([0-9]+)') { $MEM_SLOT_MB = [int]$Matches[1] }
    if ($ml -match 'yuka\s*=\s*([0-9]+)') { $MEM_YUKA_MB = [int]$Matches[1] }
    if ($ml -match 'tsugi\s*=\s*([0-9]+)') { $MEM_NEXT_SEC = [int]$Matches[1] }
  } catch {}
}
$MEM_OK_MB = $MEM_GATE_MB - $MEM_SLACK_MB   # "over the gate" from here (570 with the defaults)
$kidsF = Join-Path $Root 'nidaime-children.txt'
$restF = Join-Path $Root 'nidaime-rest.txt'
$script:outcome = 'none'; $script:mode = 'full'
function Get-RestN { if (Test-Path -LiteralPath $restF) { try { return [int](([IO.File]::ReadAllText($restF)).Trim()) } catch {} }; return 0 }
function Set-RestN([int]$n) { try { [IO.File]::WriteAllText($restF, [string]$n, $U8) } catch {} }
function Get-Procs {
  # [pscustomobject]{ Id; Ppid; Name; Win (has a window); Ticks (start, UTC ticks or 0); Sess (session id) }
  if ($env:NIDAIME_FAKE_PROCS) { $fj = ConvertFrom-Json ([IO.File]::ReadAllText($env:NIDAIME_FAKE_PROCS, $U8)); return ,@($fj) }
  try { [void](Get-TreeCpu $PID (Get-Date)) } catch {}   # loads IkiPar
  $o = @()
  foreach ($p in [Diagnostics.Process]::GetProcesses()) {
    $pp = -1; try { $pp = [IkiPar]::Parent($p.Handle) } catch { $pp = -1 }
    $tk = 0; try { $tk = $p.StartTime.ToUniversalTime().Ticks } catch { $tk = 0 }
    $w = $false; try { $w = ($p.MainWindowHandle -ne [IntPtr]::Zero) } catch { }
    $se = -1; try { $se = $p.SessionId } catch { $se = -1 }
    $o += [pscustomobject]@{ Id = $p.Id; Ppid = $pp; Name = $p.ProcessName; Win = $w; Ticks = $tk; Sess = $se }
  }
  return ,$o
}
function Get-MySess {
  # w1042c fix 2c: the session this run is in (proof run: env NIDAIME_FAKE_SESSION)
  if ($env:NIDAIME_FAKE_SESSION) { return [int]$env:NIDAIME_FAKE_SESSION }
  try { return [Diagnostics.Process]::GetCurrentProcess().SessionId } catch { return -2 }
}
function Get-NowTicks([int]$id) {
  # w1042c fix 2b: the start time of process $id RIGHT NOW (UTC ticks), 0 = gone / not readable.
  #   Proof run: env NIDAIME_FAKE_PROCS_NOW (a second fake list = the machine at stop time), else the
  #   fake list itself.
  if ($env:NIDAIME_FAKE_PROCS) {
    $nf = $env:NIDAIME_FAKE_PROCS; if ($env:NIDAIME_FAKE_PROCS_NOW) { $nf = $env:NIDAIME_FAKE_PROCS_NOW }
    $fj = ConvertFrom-Json ([IO.File]::ReadAllText($nf, $U8)); $l = @($fj)
    $hit = @($l | Where-Object { [int]$_.Id -eq $id }); if ($hit.Count -gt 0) { return [long]$hit[0].Ticks } else { return 0 }
  }
  try { $g = Get-Process -Id $id -ErrorAction Stop; return [long]$g.StartTime.ToUniversalTime().Ticks } catch { return 0 }
}
$NEVER = '(?i)^(cmd|conhost|powershell|pwsh|wscript|explorer|dwm|csrss|winlogon|lsass|services|svchost|msmpeng|nissrv|mpdefendercoreservice|securityhealth.*|remoting.*|mc.*|mfe.*|mmsshost|modulecoreservice|.*mcafee.*)$'
function Stop-One($q, [string]$why) {
  if ($q.Id -eq $PID -or $q.Id -le 4) { return $false }
  if ([string]$q.Name -match $NEVER) { Log ('room: refused ' + $q.Name + ':' + $q.Id + ' (never closed)'); return $false }
  # w1042c fix 2b: right before the stop, the process must still have the start time seen in the list
  #   (a number used again by another process in between is not closed)
  $nt = Get-NowTicks ([int]$q.Id)
  if ([long]$q.Ticks -le 0 -or $nt -ne [long]$q.Ticks) { Log ('room: left ' + $q.Name + ':' + $q.Id + ' (start time changed or gone: ' + $q.Ticks + ' -> ' + $nt + ')'); return $false }
  if ($env:NIDAIME_FAKE_PROCS) { Log ('room: (fake) would stop ' + $q.Name + ':' + $q.Id + ' ' + $why); return $true }
  try { Stop-Process -Id $q.Id -Force -ErrorAction Stop; Log ('room: stopped ' + $q.Name + ':' + $q.Id + ' ' + $why); return $true } catch { return $false }
}
function Make-Room([switch]$LeftOnly) {
  # -LeftOnly (w1042c fix 3): only (b), the left-over claude -p, whatever the free memory is
  $ps = Get-Procs; $n = 0
  $alive = @{}; foreach ($q in $ps) { $alive[[int]$q.Id] = $q }
  # (a) Edge without any window, in THIS run's session only (w1042c fix 2c: a task started in another
  #     session sees the user's Edge with MainWindowHandle 0 too, so other sessions are never touched)
  $mySess = Get-MySess
  $edgeAll = @($ps | Where-Object { $_.Name -eq 'msedge' })
  $edge = @($edgeAll | Where-Object { $null -ne $_.Sess -and [int]$_.Sess -eq $mySess })
  if ($LeftOnly) { $edge = @() }
  elseif ($edgeAll.Count -gt $edge.Count) { Log ('room: ' + ($edgeAll.Count - $edge.Count) + ' edge process(es) in another session, left alone') }
  if ($edge.Count -gt 0) {
    if (@($edge | Where-Object { $_.Win }).Count -gt 0) { Log ('room: edge has a window (' + $edge.Count + ' processes), left alone') }
    else {
      $ids = @{}; foreach ($q in $edge) { $ids[[int]$q.Id] = 1 }
      $kids = @($edge | Where-Object { $ids.ContainsKey([int]$_.Ppid) }); $tops = @($edge | Where-Object { -not $ids.ContainsKey([int]$_.Ppid) })
      foreach ($q in @($kids + $tops)) { if (Stop-One $q '(edge, no window)') { $n++ } }
    }
  }
  # (b) own left-over claude -p: "claudePid|claudeTicks|runnerPid|runnerTicks" per line
  #   w1111: read and written again under the mutex (workers add lines at the same time)
  [void](Enter-Book)
  try {
  if (Test-Path -LiteralPath $kidsF) {
    $keep = @()
    foreach ($l in @(Get-Content -LiteralPath $kidsF -Encoding UTF8)) {
      $f = $l -split '\|'; if ($f.Count -lt 4) { continue }
      $c = $alive[[int]$f[0]]
      if (-not $c -or [string]$c.Ticks -ne $f[1]) { continue }            # gone (or the id is someone else now): drop the line
      $r = $alive[[int]$f[2]]
      if ($r -and [string]$r.Ticks -eq $f[3]) { $keep += $l; continue }   # its run is still there: not a left-over
      if ([string]$c.Name -ne 'claude' -or $c.Win) { $keep += $l; continue }
      # its children started after it, deepest first, then the claude
      $order = @(); $lvl = @($c); $seen = @{ [int]$c.Id = 1 }
      for ($d = 0; $d -lt 20 -and $lvl.Count -gt 0; $d++) {
        $nx = @()
        # w1042c fix 2a: a child must have started at or after ITS parent $x (as Get-Tree, w1039d)
        foreach ($x in $lvl) { foreach ($k in @($ps | Where-Object { $_.Ppid -eq $x.Id -and [long]$_.Ticks -ge [long]$x.Ticks -and -not $seen.ContainsKey([int]$_.Id) })) { $seen[[int]$k.Id] = 1; $nx += $k; $order = @($k) + $order } }
        $lvl = $nx
      }
      foreach ($k in $order) { if ($k.Win) { continue }; if (Stop-One $k '(child of a left-over claude -p)') { $n++ } }
      if (Stop-One $c '(left-over claude -p, its run is gone)') { $n++ }
    }
    try { [IO.File]::WriteAllText($kidsF, $(if ($keep.Count -gt 0) { ($keep -join "`r`n") + "`r`n" } else { '' }), $U8) } catch {}
  }
  } finally { Exit-Book }
  Log ('room: ' + $n + ' process(es) closed' + $(if ($LeftOnly) { ' (left-over claude -p only)' } else { '' }))
}
function Wait-Mem([int]$line = $MEM_OK_MB) {
  $m = Get-FreeMb
  for ($i = 1; $i -le $MEM_WAIT_N -and $m -lt $line; $i++) {
    if ($MemWaitSec -gt 0) { Start-Sleep -Seconds $MemWaitSec }
    $m = Get-FreeMb
    Log ('free-mem again ' + $m + 'MB (' + $i + '/' + $MEM_WAIT_N + ')')
  }
  return $m
}
function Add-KeptKekka([string]$n) {
  # w1111: also nidaime-fin.txt (kekka put by this machine), both under the mutex
  $f = Join-Path $Root 'nidaime-list-kekka.txt'
  if (Test-Path -LiteralPath $f) { Add-Line $f $n }
  Add-Line $finF $n
}
function Is-Light([string]$t) {
  if (-not $t) { return $false }
  $top = (@($t -split "`r?`n" | Select-Object -First 3) -join ' ')
  return ($top -match '<!--\s*(karui|yomu-dake)\s*-->')
}
$script:endDone = $false
function End-Row {
  if ($script:endDone) { return }; $script:endDone = $true   # one end row per run
  # w1111: a worker writes its outcome for the pool first (one line: outcome|paper|minutes|free_min)
  if ($Slot -gt 0) { try { [IO.File]::WriteAllText($slotOut, ($script:outcome + '|' + $script:held + '|' + [Math]::Round(((Get-Date) - $runT0).TotalMinutes, 2).ToString([Globalization.CultureInfo]::InvariantCulture) + '|' + $(if ($null -ne $script:freeMin) { $script:freeMin } else { -1 })), $U8) } catch {} }
  # w1111: end rows of several workers: one at a time
  [void](Enter-Book)
  try { & (Join-Path $Root 'nidaime-iki.ps1') -Root $Root -Stage end -RunWallS ((Get-Date) - $runT0).TotalSeconds -RunSwS $runSw.Elapsed.TotalSeconds -FreeStart $(if ($null -ne $script:freeStart) { $script:freeStart } else { -1 }) -FreeMin $(if ($null -ne $script:freeMin) { $script:freeMin } else { -1 }) -Outcome $script:outcome -RestN (Get-RestN) } catch {} finally { Exit-Book }
}
function Rest-Now([string]$why) {
  $rn = (Get-RestN) + 1; Set-RestN $rn
  $script:outcome = 'rest'
  Log ('rest ' + $why + ' (rests in a row: ' + $rn + ')')
  # w1042c fix 1b: the alive sheet was written before this rest (rest_n one behind) and a resting run
  #   called no gh, so the branch kept an old sheet: write it again now and put it (soft; a put that
  #   does not go through is counted in iki/iki-pending.txt and carried by the next good one)
  #   w1111: the pool writes and puts the sheet; a worker that rests tells the pool by its .out line
  if ($Slot -eq 0) {
    try { & (Join-Path $Root 'nidaime-iki.ps1') -Root $Root -Stage rest } catch {}
    Push-Iki
  }
}
# ---- w1111: the pool (Slot 0) ----
$heiF = Join-Path $Root 'nidaime-heiretsu.txt'; $heiT = Join-Path $Root 'nidaime-heiretsu.tsv'
function Get-SlotN {
  $n = $(if ($StartSlots -gt 0) { $StartSlots } else { $MaxSlots })   # w1922
  # w1814: only a number written by this form is read; an older file starts at StartSlots (= MaxSlots)
  #   w1922: the mark is now "v=1922": a number written when the top was 8 ("v=1814") is not read, so it can
  #   not hold the pool at 8 or under (the raise is only one a run)
  if (Test-Path -LiteralPath $heiF) { try { $ht = [IO.File]::ReadAllText($heiF); if ($ht -match 'v\s*=\s*1922' -and $ht -match 'n\s*=\s*([0-9]+)') { $n = [int]$Matches[1] } } catch {} }
  return [int][Math]::Max(1, [Math]::Min($MaxSlots, $n))
}
# w1814: the waiting papers this machine cannot take now. Same rules as kakari.js toru / toru-na and as
#   w1782 in nidaime-jibun-saiki.ps1: the frame of the paper on the queue (narabi.json) is sumi / temachi /
#   ichidaiDake / taken by the first machine / last tier (saigo) while other work is left, or saigo for the
#   other machine. A paper whose frame is not on the queue (or has no wNNNN- head) is takeable.
#   Returns a hashtable of the names not takeable, or $null when the queue cannot be read (then the
#   papers are counted as before). The answer is kept $NtKeepSec s (the pool looks every few seconds);
#   -Fresh reads again. A proof run with -FakeBranch reads the queue only from env KAKARI_STORE.
$NtKeepSec = 60; $NtCutSec = 30
$script:ntAt = [datetime]::MinValue; $script:ntKey = ''; $script:ntVal = $null
function Get-NoToru([string[]]$names, [switch]$Fresh) {
  $key = ($names -join '|')
  if (-not $Fresh -and $key -eq $script:ntKey -and ((Get-Date) - $script:ntAt).TotalSeconds -lt $NtKeepSec) { return $script:ntVal }
  $script:ntAt = Get-Date; $script:ntKey = $key; $script:ntVal = $null
  if ($names.Count -eq 0) { $script:ntVal = @{}; return $script:ntVal }
  $kj = Join-Path $Root 'kakari.js'
  if (-not (Test-Path -LiteralPath $kj)) { return $null }
  if ($FakeBranch -and -not $env:KAKARI_STORE) { return $null }
  $js = @(
    "const K=require(process.argv[1]);",
    "const st=process.env.KAKARI_STORE?K.dirStore(process.env.KAKARI_STORE):K.ghStore();",
    "const g=st.get('narabi/narabi.json');if(!g){process.stdout.write('yomenai');process.exit(0);}",
    "const its=JSON.parse(g.text).items;if(!Array.isArray(its)){process.stdout.write('yomenai');process.exit(0);}",
    "const t=x=>(x.tier!=null?Number(x.tier):(x.sys?1:0));",
    "const hk=(JSON.parse(g.text).hako||[]).map(y=>String(y.waku));",
    "const mae=its.filter(x=>t(x)!==-1&&!x.sumi&&!x.temachi).length;",
    "const nt=x=>!!x.sumi||!!x.temachi||(!!x.taken&&x.taken.by!=='nidaime')||(t(x)===-1&&mae>0)||(!!K.yarenaiIma&&K.yarenaiIma(x,'nidaime'));",
    "const o=[];for(const n of require('fs').readFileSync(0,'utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){",
    "const m=/^w([0-9]{4})-/.exec(n);const x=m?its.find(y=>String(y.waku)===m[1]):null;if(!x&&m&&hk.includes(m[1])){o.push('no '+n);continue;}if(x&&nt(x))o.push('no '+n);}",
    "o.push('ok');process.stdout.write(o.join('\n'));"
  ) -join ''
  # w1824: the same rules as kakari.js toru-na of w1226 (frames 1225 / 1226), letter by letter for who = nidaime
  #   (the lines above are kept; nt17 takes the place of nt where a paper is looked at):
  #   sumi -> no; taken by the first machine -> no (kakari: hoka); taken by this machine -> yes, except a paper
  #   already in x.kamiSumi that is not running (kakari: tsuzuki / kamiSunda); not taken: temachi, saigo of the
  #   other machine, saigo while work before it is left (w1225: for a saigo with no dai the frames only the first
  #   machine may take are not counted), ichidaiDake, a paper already in x.kamiSumi -> no. Free memory (tarinai)
  #   w1261: ichidaiDake and dai (the marks that name a machine) are gone; a frame this machine found it cannot do
  #   (kakari.js yarenai[nidaime], under 15 min old, K.yarenaiIma) is not counted, so the pool does not spin on it.
  #   is not looked at here (the pool has its own memory line). A mark of the first machine whose alive stamp
  #   is older than 60 min (kakari w1173 rule 3 takes it off in toru-na) counts as not taken.
  # w1265: the last tier (t(x)===-1) waits only for what this machine can do (kakari.js saigoMaeMiru, maeN below)
  $nt17 = "const dd=JSON.parse(g.text);const nowS=Number(process.env.KAKARI_NOW)||Math.floor(Date.now()/1000);" +
    "let ikiI=dd.iki&&dd.iki.ichidai?Number(dd.iki.ichidai.at)||0:0;for(const y of its)if(y.taken&&y.taken.by==='ichidai'&&Number(y.taken.at)>ikiI)ikiI=Number(y.taken.at);" +
    "const kire=nowS-ikiI>3600;" +
    "let maeC=null;const maeN=()=>{if(maeC===null)maeC=K.saigoMaeMiru?K.saigoMaeMiru(st,new Map(),dd,'nidaime').length:its.filter(y=>t(y)!==-1&&!y.sumi&&!y.temachi).length;return maeC;};" +
    "const nt17=(x,n)=>{if(x.sumi)return true;const ks=x.kamiSumi||[];" +
    "const tk=x.taken&&!(x.taken.by==='ichidai'&&kire&&t(x)<3)?x.taken:null;" +
    "if(tk){if(tk.by!=='nidaime')return true;if((x.hashiru||[]).some(h=>h.kami===n))return false;return ks.includes(n);}" +
    "if(x.temachi)return true;" +
    "if(t(x)===-1&&maeN()>0)return true;" +
    "if(!!K.yarenaiIma&&K.yarenaiIma(x,'nidaime',nowS))return true;return ks.includes(n);};"
  if (([regex]::Matches($js, [regex]::Escape('const o=[];'))).Count -eq 1 -and ([regex]::Matches($js, [regex]::Escape('if(x&&nt(x))'))).Count -eq 1) {
    $js = $js.Replace('const o=[];', $nt17 + 'const o=[];').Replace('if(x&&nt(x))', 'if(x&&nt17(x,n))')
  } else { Log 'pool: w1824 nt17 not put in (the queue rule of w1814 is used)' }
  $ans = ''
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'node'
    $psi.Arguments = '-e "' + ($js -replace '"', '\"') + '" "' + $kj + '"'
    $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.CreateNoWindow = $true
    $psi.StandardOutputEncoding = $U8
    $pr = [Diagnostics.Process]::Start($psi)
    $bi = $U8.GetBytes(($names -join "`n")); $pr.StandardInput.BaseStream.Write($bi, 0, $bi.Length); $pr.StandardInput.Close()
    $so = $pr.StandardOutput.ReadToEndAsync(); $se = $pr.StandardError.ReadToEndAsync()
    if (-not $pr.WaitForExit($NtCutSec * 1000)) { try { $pr.Kill() } catch {}; Log ('pool: queue read cut after ' + $NtCutSec + ' s: waiting papers counted as before'); return $null }
    if ($pr.ExitCode -eq 0) { $ans = $so.Result }
    $pr.Dispose()
  } catch { return $null }
  $ls = @($ans -split "`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  if ($ls.Count -eq 0 -or $ls[-1] -ne 'ok') { return $null }
  $h = @{}; foreach ($l in $ls) { if ($l.StartsWith('no ')) { $h[$l.Substring(3)] = 1 } }
  $script:ntVal = $h
  return $h
}
function Test-SlotFree([int]$k) {
  $lf = Join-Path $Root ('nidaime-slot-' + $k + '.lock')
  if (-not (Test-Path -LiteralPath $lf)) { return $true }
  try {
    $o = ([IO.File]::ReadAllText($lf)).Trim()
    if (((Get-Date) - (Get-Item -LiteralPath $lf).LastWriteTime).TotalMinutes -ge 80) { return $true }
    if ($o -match '^[0-9]+$' -and (Get-Process -Id ([int]$o) -ErrorAction SilentlyContinue)) { return $false }
  } catch { return $false }
  return $true
}
function Get-MarkPids {
  $s = @{}
  if (Test-Path -LiteralPath $runD) { foreach ($f in @(Get-ChildItem -LiteralPath $runD -File -ErrorAction SilentlyContinue)) { try { $s[(([IO.File]::ReadAllText($f.FullName)).Trim() -split '\|')[0]] = 1 } catch {} } }
  return $s
}
function Count-Waiting($papers, $results, [bool]$fromKept, [switch]$Fresh) {
  $fl = Get-Lines $finF; $dl = Get-Lines $done; $rl = Get-Lines $retry; $c = 0
  # w1814: names not in kekka / fin first, then the ones the queue says this machine cannot take are
  #   left out (Get-NoToru; queue unreadable -> $null -> counted as before)
  $cand = @(@($papers | Where-Object { $_ -like '*.md' }) | Where-Object { -not ($results -contains $_ -or $fl -contains $_) })
  $nt = Get-NoToru $cand -Fresh:$Fresh
  $script:ntN = 0
  foreach ($n in $cand) {
    if ($fromKept -and ($dl -contains $n -or $rl -contains $n)) { continue }
    if ($null -ne $nt -and $nt.ContainsKey($n)) { $script:ntN++; continue }
    if (Test-LiveMark $n) { continue }
    $c++
  }
  return $c
}
function Quote-Args([object[]]$a) { return @($a | ForEach-Object { $s = [string]$_; if ($s -match '[\s"]' -or $s -eq '') { '"' + ($s -replace '"', '\"') + '"' } else { $s } }) }
# w1855: the mid-round alive sheet. Started next to kakari nobasu (so at most once per $IkiSec s, only while
#   workers run), as its own process the pool never waits for; Watch-IkiNaka looks at it on every pool step,
#   logs the seconds it took, and cuts it (and the gh / powershell it started) after $NakaSec s. A cut or a
#   failed put leaves the sheet put before on the branch (the "previous values"); the next try is $IkiSec s later.
$script:naka = $null
function Start-IkiNaka([int]$m, [int]$n, [string]$ls, [switch]$Omosa) {   # w1930: -Omosa = the omosa.json-only put
  if ($null -ne $script:naka) { Log ('pool: iki naka still running (pid ' + $script:naka.P.Id + '): not started again'); return }
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $script:selfPath, '-IkiNaka', '-Root', $Root, '-GhSec', $NakaSec,
         '-NakaMatsu', $m, '-NakaN', $n, '-NakaList', $ls)
  if ($Omosa) { $a += '-IkiOmosa' }
  if ($FakeBranch) { $a += @('-FakeBranch', $FakeBranch) }
  if ($SkipRole) { $a += '-SkipRole' }
  try {
    $t0 = Get-Date
    $p = Start-Process -FilePath 'powershell.exe' -ArgumentList (Quote-Args $a) -NoNewWindow -PassThru
    $null = $p.Handle
    $script:naka = @{ P = $p; T0 = $t0; Sw = [Diagnostics.Stopwatch]::StartNew(); Om = [bool]$Omosa; M = $m; N = $n; Ls = $ls }
  } catch { Log ('pool: iki naka not started: ' + $_.Exception.GetType().Name) }
}
function Watch-IkiNaka([switch]$Last) {
  $x = $script:naka; if ($null -eq $x) { return }
  if ($Last -and -not $x.P.HasExited) { $r = [int]($NakaSec * 1000 - $x.Sw.ElapsedMilliseconds); if ($r -gt 0) { [void]$x.P.WaitForExit($r) } }
  $kind = $(if ($x.Om) { 'iki naka omosa' } else { 'iki naka' })   # w1930
  $c = -1
  if ($x.P.HasExited) {
    try { $c = $x.P.ExitCode } catch {}
    Log ('pool: ' + $kind + ' ended in ' + [Math]::Round($x.Sw.Elapsed.TotalSeconds, 1) + ' s (exit ' + $c + ')')
  } elseif ($x.Sw.Elapsed.TotalSeconds -ge $NakaSec) {
    Stop-Tree $x.P $x.T0
    Log ('pool: ' + $kind + ' CUT after ' + [Math]::Round($x.Sw.Elapsed.TotalSeconds, 1) + ' s (over ' + $NakaSec + ' s): the branch keeps the ' + $(if ($x.Om) { 'omosa.json' } else { 'sheet' }) + ' put before')
  } else { return }
  try { $x.P.Dispose() } catch {}
  $script:naka = $null
  # w1930: a mid-round sheet that ended well is followed (not at the last watch before the end put, so the two
  #   puts do not meet) by ONE omosa.json-only process, only when iki/omosa.json is newer than its last good put
  #   (the naka stage of nidaime-iki.ps1 now starts the count; its .tmp becomes omosa.json at a later stage).
  if (-not $x.Om -and -not $Last -and $c -eq 0 -and (Test-OmosaNew)) { Start-IkiNaka $x.M $x.N $x.Ls -Omosa }
}
# w2008: workers of an earlier round that still run (their slot lock holds a live pid); $mine = the slots this pool started
function Get-OtherLive($mine) {
  $c = 0; for ($i = 1; $i -le $MaxSlots; $i++) { if (-not ($mine -and $mine.ContainsKey($i)) -and -not (Test-SlotFree $i)) { $c++ } }
  return $c
}
function Run-Pool($papers, $results, [bool]$fromKept) {
  # w2008: every round starts at MaxSlots (12); the number goes down at once when a worker falls and back up one at a time in the round
  $N = $MaxSlots; $n0 = $N
  # w2008: workers of the last round may still run (they have their own 70 min): renew the alive stamp for their marks once here
  $oth0 = Get-OtherLive $null
  if ($oth0 -gt 0) { $nb0 = Invoke-Kakari @('nobasu'); Log ('pool: kakari nobasu at the head (' + $oth0 + ' worker(s) of an earlier round run) ' + $(if ($nb0) { 'iki ' + [string]$nb0.iki } else { 'no answer' })) }
  $wait = Count-Waiting $papers $results $fromKept
  if ($wait -eq 0) { Set-RestN 0; Log 'pool: no paper waiting'; return }
  if (Get-YasumiKept) { $script:outcome = 'yasumi'; Log ('pool: yasumi (iki/yasumi-ni.json on): ' + $wait + ' paper(s) waiting, none taken this run'); return }   # w1794
  Log ('pool: ' + $wait + ' paper(s) waiting, up to ' + $N + ' at once (max ' + $MaxSlots + ', slot ' + $MEM_SLOT_MB + ' MB)')
  try { [void](Get-TreeCpu $PID (Get-Date)) } catch {}   # builds iki\IkiPar.dll once here, so two workers never build it at the same time
  $ws = @{}; $outs = @(); $launched = 0; $squeeze = $false; $stop = $false; $stopWhy = ''; $memHeld = 0; $atFull = $false
  $freeMinRun = Get-FreeMb; $lastList = Get-Date; $poolSw = [Diagnostics.Stopwatch]::StartNew(); $maxAtOnce = 0
  $ikiLast = Get-Date   # w1173 rule 3: when the alive stamp was last renewed from this loop
  $lsNow = [string]$listState; $script:naka = $null   # w1855: the list state the mid-round sheet carries (ok after a good list again)
  $noneAt = $null; $noneN = 0; $noneRow = 0; $lastStart = [datetime]::MinValue; $yukaHeld = 0   # w1814
  $nDown = 0; $nUp = 0; $nLow = $N   # w2008: the mid-round downs and ups, and the smallest number in this round
  while ($true) {
    Watch-IkiNaka   # w1855: the mid-round sheet: never waits; cuts it after $NakaSec s (before a new one may start below)
    # w1173 rule 3: while workers run (they hold marks), renew the alive stamp every $IkiSec s (kakari nobasu:
    #   the file marks and narabi.json iki.nidaime), so the first machine does not take the marks off mid-work
    # w2008: also while only workers of an earlier round run (they outlive their pool now)
    if (((Get-Date) - $ikiLast).TotalSeconds -ge $IkiSec -and ($ws.Count -gt 0 -or (Get-OtherLive $ws) -gt 0)) {
      $ikiLast = Get-Date; $nb = Invoke-Kakari @('nobasu')
      Log ('pool: kakari nobasu (alive stamp, ' + $ws.Count + ' running) ' + $(if ($nb) { 'iki ' + [string]$nb.iki } else { 'no answer' }))
      # w1855: the alive sheet (t, mita, free_mb, ...) is written again at the same time and put once (own process)
      $nkM = @($papers | Where-Object { $_ -like '*.md' -and ($results -notcontains $_) }).Count   # the same count as the head's matsu
      Start-IkiNaka $nkM $ws.Count $lsNow
    }
    foreach ($k in @($ws.Keys)) {
      $w = $ws[$k]
      if (-not $w.P.HasExited) { continue }
      $code = -1; try { $code = $w.P.ExitCode } catch {}
      $line = ''; try { $line = ([IO.File]::ReadAllText((Join-Path $Root ('nidaime-slot-' + $k + '.out')))).Trim() } catch {}
      $f = @($line -split '\|')
      $o = $f[0]
      if ($o -eq 'started' -or -not $o) { $o = $(if ($code -eq 0) { 'none' } elseif ($code -eq 3) { 'run-cut' } else { 'died' }) }
      $mn = -1.0; if ($f.Count -ge 3) { try { $mn = [double]::Parse($f[2], [Globalization.CultureInfo]::InvariantCulture) } catch {} }
      $outs += [pscustomobject]@{ Slot = $k; O = $o; Paper = $(if ($f.Count -ge 2) { $f[1] } else { '' }); Min = $mn; Code = $code }
      Log ('pool: worker ' + $k + ' ended: ' + $o + ' ' + $(if ($f.Count -ge 2) { $f[1] } else { '' }) + ' (' + $mn + ' min, exit ' + $code + ')')
      try { $w.P.Dispose() } catch {}
      $ws.Remove($k)
      # w2008: no-time is no longer a stop (each worker has its own 70 min, so it only ends one worker)
      if (-not $stop -and @('limit', 'soto', 'list-failed', 'cim-cut', 'rest', 'yasumi') -contains $o) { $stop = $true; $stopWhy = 'a worker ended with ' + $o }
      # w2008: a worker that fell lowers the number at once; a worker that ended well gives one back (one at a time, up to MaxSlots)
      if (@('timeout', 'run-cut', 'rest', 'died') -contains $o) { $N = [Math]::Max(1, $N - 1); $nDown++; if ($N -lt $nLow) { $nLow = $N }; Log ('pool: worker ' + $k + ' fell (' + $o + '): ' + $N + ' at once from now') }
      elseif (@('sumi', 'refuse') -contains $o -and $N -lt $MaxSlots) { $N++; $nUp++; Log ('pool: worker ' + $k + ' ended well: one more, ' + $N + ' at once from now') }
      # w1814: "none" (no paper could be taken) ends only that worker; the round goes on. No new worker
      #   until a new list is read (at most every 2 minutes, below), so the same papers do not spin.
      # w2008: a no-time end waits for the next list the same way (so it can not spin)
      if ($o -eq 'none' -or $o -eq 'no-time') { $noneAt = Get-Date; $noneN++; $noneRow++; Log ('pool: worker ' + $k + ' found no paper: no new worker until the lists are read again') } else { $noneRow = 0 }
    }
    $fm = Get-FreeMb
    if ($fm -ge 0 -and ($freeMinRun -lt 0 -or $fm -lt $freeMinRun)) { $freeMinRun = $fm }
    # w2008: free under the gate no longer ends the starts for the whole round: the number goes down to the ones running (none is cut), and comes back one at a time (good ends, free over the start line)
    if ($fm -ge 0 -and $fm -lt $MEM_GATE_MB -and $ws.Count -ge 2 -and $N -gt $ws.Count) { $squeeze = $true; $N = $ws.Count; $nDown++; if ($N -lt $nLow) { $nLow = $N }; Log ('pool: free ' + $fm + ' MB under the gate ' + $MEM_GATE_MB + ' with ' + $ws.Count + ' running: ' + $N + ' at once from now') }
    $left = $runMaxMs - $armSw.ElapsedMilliseconds
    # w2008: a worker has its own run time (the length of one round, from its own start), so the time left in this pool no longer holds the starts
    $canStart = (-not $stop)
    $wait = 0
    if ($canStart) {
      $wait = Count-Waiting $papers $results $fromKept
      # w1814: after a "none" the lists are read again too (same 2-minute step), whatever $wait says
      if (($wait -eq 0 -or ($null -ne $noneAt -and $noneAt -ge $lastList)) -and $ws.Count -lt $N -and ((Get-Date) - $lastList).TotalSeconds -ge $RelistSec) {
        # papers put on the branch while this run went on: list once more (soft, every 2 minutes at most)
        $lastList = Get-Date; $script:ghSoft = $true
        $p2 = Get-Names 'shigoto'; $r2 = $null; if ($null -ne $p2) { $r2 = Get-Names 'kekka' }
        $script:ghSoft = $false
        if ($null -ne $p2 -and $null -ne $r2) {
          $papers = $p2; $results = $r2; $fromKept = $false; $lsNow = 'ok'   # w1855
          [void](Enter-Book)
          try { [IO.File]::WriteAllText((Join-Path $Root 'nidaime-list-shigoto.txt'), (($papers -join "`r`n") + "`r`n"), $U8); [IO.File]::WriteAllText((Join-Path $Root 'nidaime-list-kekka.txt'), (($results -join "`r`n") + "`r`n"), $U8); [IO.File]::WriteAllText((Join-Path $Root 'nidaime-list-state.txt'), 'ok', $U8) } catch {} finally { Exit-Book }
          $wait = Count-Waiting $papers $results $fromKept -Fresh
          Log ('pool: listed again, ' + $wait + ' waiting' + $(if ($script:ntN) { ' (' + $script:ntN + ' not takeable by this machine now)' } else { '' }))
        }
      }
      $mp = Get-MarkPids
      $unclaimed = @($ws.Keys | Where-Object { -not $mp.ContainsKey([string]$ws[$_].P.Id) }).Count
      if ($ws.Count -ge $N -and $wait -gt $unclaimed) { $atFull = $true }
      $noneHold = ($null -ne $noneAt -and $noneAt -ge $lastList)   # w1814: a "none" since the last list
      $sLine = $(if ($ws.Count -ge 1) { $MEM_YUKA_MB + $MEM_SLOT_MB } else { $MEM_YUKA_MB })   # w1814
      if ($ws.Count -lt $N -and $wait -gt $unclaimed -and -not $noneHold) {
        if ($fm -ge 0 -and $fm -lt $sLine) {
          if ($memHeld -eq 0) { Log ('pool: free ' + $fm + ' MB under ' + $sLine + ': worker ' + ($ws.Count + 1) + ' waits') }
          $memHeld++
        } elseif ($ws.Count -ge 1 -and ((Get-Date) - $lastStart).TotalSeconds -lt $MEM_NEXT_SEC) {
          $yukaHeld++   # w1814: the worker started last has not taken its memory yet
        } else {
          $k = 0; for ($i = 1; $i -le $MaxSlots; $i++) { if (-not $ws.ContainsKey($i) -and (Test-SlotFree $i)) { $k = $i; break } }
          # w1794: the sign is read once more right before a worker is started (at most every $YasumiSec s);
          #   on -> no more workers in this run, the ones running go to their end
          if ($k -gt 0 -and (Read-Yasumi)) { $stop = $true; $stopWhy = 'yasumi'; Log ('pool: yasumi on: no more workers in this run (' + $ws.Count + ' running go to their end)'); $k = 0 }
          if ($k -gt 0) {
            try { [IO.File]::WriteAllText((Join-Path $Root ('nidaime-slot-' + $k + '.out')), 'started|', $U8) } catch {}
            # w2008: -RunMaxSec = its own whole round (70 min) from its own start, not what is left of this pool
            $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $script:selfPath, '-Slot', $k, '-ListFile', '-Root', $Root,
                   '-ClaudeExe', $ClaudeExe, '-TimeoutMin', $TimeoutMin, '-TimeoutSec', $TimeoutSec, '-CutSec', $CutSec, '-GhSec', $GhSec,
                   '-StallMin', $StallMin, '-StallSec', $StallSec, '-RunMaxSec', [Math]::Max(1, [int]($runMaxMs / 1000)), '-MemWaitSec', $MemWaitSec,
                   '-MinLeftSec', $MinLeftSec, '-TailSec', $TailSec, '-MaxSlots', $MaxSlots)   # w1922: the worker takes a place of the same MaxSlots
            if ($FakeBranch) { $a += @('-FakeBranch', $FakeBranch) }
            if ($FakeClaude) { $a += @('-FakeClaude', $FakeClaude) }
            if ($SkipRole) { $a += '-SkipRole' }
            try {
              $wp = Start-Process -FilePath 'powershell.exe' -ArgumentList (Quote-Args $a) -NoNewWindow -PassThru
              $null = $wp.Handle
              $ws[$k] = @{ P = $wp; T0 = Get-Date }; $launched++; $lastStart = Get-Date
              if ($ws.Count -gt $maxAtOnce) { $maxAtOnce = $ws.Count }
              Set-RestN 0
              Log ('pool: worker ' + $k + ' started (pid ' + $wp.Id + ', ' + $ws.Count + ' running, free ' + $fm + ' MB, ' + $wait + ' waiting)')
            } catch { $stop = $true; $stopWhy = 'worker start failed: ' + $_.Exception.Message; Log ('pool: ' + $stopWhy) }
          }
        }
      }
    }
    if ($ws.Count -eq 0 -and (-not $canStart -or $wait -eq 0)) { break }
    # w1814: nothing running and the last 3 workers all found no paper (each after a new list): the round ends
    # w1814: nothing running and free under MEM_YUKA_MB: no worker can start, the round ends (the next run looks again)
    if ($ws.Count -eq 0 -and $canStart -and $wait -gt 0 -and $fm -ge 0 -and $fm -lt $MEM_YUKA_MB) { Log ('pool: free ' + $fm + ' MB under ' + $MEM_YUKA_MB + ' with none running: the round ends (' + $wait + ' waiting)'); break }
    if ($ws.Count -eq 0 -and $noneRow -ge 3) { Log ('pool: ' + $noneRow + ' workers in a row found no paper (' + $wait + ' counted as waiting): the round ends'); break }
    if ($left -lt 5000) { Log ('pool: run time over with ' + $ws.Count + ' running (they end by their own cut)'); break }
    Start-Sleep -Milliseconds $PoolStepMs
  }
  Watch-IkiNaka -Last   # w1855: before the end put, so the two puts do not meet
  # ---- the number for the next run ----
  $bad  = @($outs | Where-Object { @('timeout', 'run-cut', 'rest', 'died') -contains $_.O })
  $good = @($outs | Where-Object { @('sumi', 'refuse') -contains $_.O })
  $mins = @($good | Where-Object { $_.Min -ge 0 } | ForEach-Object { $_.Min } | Sort-Object)
  $med = -1.0; if ($mins.Count -gt 0) { $med = [double]$mins[[int][Math]::Floor(($mins.Count - 1) / 2)] }
  $why = 'same'
  if ($bad.Count -gt 0 -or $squeeze -or ($freeMinRun -ge 0 -and $freeMinRun -lt $MEM_GATE_MB)) {
    $N = [Math]::Max(1, $N - 1)
    $why = 'down: ' + $(if ($bad.Count -gt 0) { (@($bad | ForEach-Object { $_.O }) -join ',') } elseif ($squeeze) { 'free under the gate' } else { 'free min ' + $freeMinRun })
  } elseif (-not $stop -and $atFull -and $N -lt $MaxSlots -and $freeMinRun -ge ($MEM_YUKA_MB + $MEM_SLOT_MB)) {
    # w1814: up only by "papers waited with all busy" and "free stayed over the start line"; the paper minutes are not looked at
    $N = [Math]::Min($MaxSlots, $N + 1); $why = 'up: papers waited with all ' + $n0 + ' busy, free min ' + $freeMinRun
  } elseif ($stop) { $why = 'same: ' + $stopWhy }
  if ($noneN -gt 0 -or $yukaHeld -gt 0) { $why += ' (none ' + $noneN + ', waits after a start ' + $yukaHeld + ')' }   # w1814
  # w2008: the mid-round changes go into the same row (the next round starts at MaxSlots again; the n written below is a record only)
  if ($nDown -gt 0 -or $nUp -gt 0) { $why += ' (mid-round down ' + $nDown + ', up ' + $nUp + ', lowest ' + $nLow + ')' }
  try { [IO.File]::WriteAllText($heiF, ('n=' + $N + "`r`nv=1922"), $U8) } catch {}   # w1922 (was v=1814)
  if (-not (Test-Path -LiteralPath $heiT)) { try { [IO.File]::WriteAllText($heiT, ("t`tn_before`tn_after`tlaunched`tmax_at_once`tgood`tbad`tfree_min`tmedian_min`tpool_s`twhy`n"), $U8) } catch {} }
  try { [IO.File]::AppendAllText($heiT, ((Get-Date -Format 'yyyy-MM-ddTHH:mm:ss') + "`t" + $n0 + "`t" + $N + "`t" + $launched + "`t" + $maxAtOnce + "`t" + $good.Count + "`t" + $bad.Count + "`t" + $freeMinRun + "`t" + $med + "`t" + [int]$poolSw.Elapsed.TotalSeconds + "`t" + $why + "`n"), $U8) } catch {}
  $script:outcome = 'pool'
  Log ('pool: done, ' + $launched + ' worker(s), ' + $good.Count + ' good, ' + $bad.Count + ' bad, next run ' + $N + ' at once (' + $why + ')')
  Push-Iki
}
$m0 = Get-FreeMb
# fix 9-2 (2nd): a run that was over the line at the head keeps a band at the claude gate: there the
#   line is MEM_OK_MB - MEM_SLACK_MB (540), so 575 at the head and 566 before claude changes nothing
$script:gateMb = $(if ($m0 -lt 0 -or $m0 -ge $MEM_OK_MB) { $MEM_OK_MB - $MEM_SLACK_MB } else { $MEM_OK_MB })
if ($m0 -ge 0 -and $m0 -lt $MEM_OK_MB) {
  $m = $m0
  for ($round = 1; $round -le $MEM_ROUNDS; $round++) {
    Log ('low-mem ' + $m + 'MB (gate ' + $MEM_GATE_MB + ', hard ' + $MEM_HARD_MB + ', slack ' + $MEM_SLACK_MB + '): make room and measure again, round ' + $round)
    Make-Room
    $m = Wait-Mem
    if ($m -ge $MEM_OK_MB) { Log ('free-mem back ' + $m + 'MB: the whole list'); break }
    if ($m -ge $MEM_HARD_MB) { $script:mode = 'light'; Log ('free-mem ' + $m + 'MB: light papers only'); break }
  }
  if ($m -ge 0 -and $m -lt $MEM_HARD_MB) { Rest-Now ('free-mem ' + $m + 'MB under ' + $MEM_HARD_MB + ' after ' + $MEM_ROUNDS + ' rounds (head, before gh)'); End-Row; exit 0 }
}

# ---- one at a time ----
# w1111 fix (race): the lock is made with CreateNew, so of two runs started at the same moment only one
#   makes it; the other ends here (before, Test-Path then WriteAllText let both pools run). A left-over
#   lock (same rules as before: 60 min / before boot / its pid gone) is taken over only under the book
#   mutex: looked at once more, removed and made again with CreateNew, so two runs never both take it.
function New-LockFile {
  try {
    $fs = New-Object System.IO.FileStream($lock, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::Read)
    try { $bb = $U8.GetBytes([string]$PID); $fs.Write($bb, 0, $bb.Length) } finally { $fs.Close() }
    return $true
  } catch { return $false }
}
function Get-LockStale {
  # '' = alive (leave it), else the log line for taking it over; 'gone' = the file is not there now
  if (-not (Test-Path -LiteralPath $lock)) { return 'gone' }
  $old = ''; try { $old = ([IO.File]::ReadAllText($lock)).Trim() } catch { return '' }
  $lockTime = $null; try { $lockTime = (Get-Item -LiteralPath $lock -ErrorAction Stop).LastWriteTime } catch { return 'gone' }
  $age = ((Get-Date) - $lockTime).TotalMinutes
  if (-not $old -and $age -lt 0.2) { return '' }   # made a moment ago, its pid not written yet
  $alive = ($old -match '^[0-9]+$' -and (Get-Process -Id ([int]$old) -ErrorAction SilentlyContinue))
  if ($age -ge 80) { return ('stale-lock taken (age ' + [int]$age + ' min, pid ' + $old + ')') }
  if ($script:lkBoot -and $lockTime -lt $script:lkBoot) { return ('stale-lock taken (before boot ' + $script:lkBoot.ToString('yyyy-MM-dd HH:mm') + ', pid ' + $old + ')') }
  if ($alive) { return '' }
  return ('stale-lock taken (pid ' + $old + ' gone)')
}
$gotLock = New-LockFile
if (-not $gotLock) {
  # w1036: a lock written before the last boot is left over from a power loss (its PID may be
  # reused by another program after the boot), so it does not wait for 60 minutes.
  $script:lkBoot = $null
  if ($env:NIDAIME_FAKE_BOOT) { try { $script:lkBoot = [datetime]$env:NIDAIME_FAKE_BOOT } catch { $script:lkBoot = $null } }
  else { try { $b0 = Invoke-CimCut 'cim boot' '(Get-CimInstance Win32_OperatingSystem -ErrorAction Stop).LastBootUpTime'; if ($null -ne $b0) { $script:lkBoot = [datetime]$b0 } } catch { $script:lkBoot = $null } }
  if (Enter-Book) {
    try {
      for ($lt = 1; $lt -le 3 -and -not $gotLock; $lt++) {
        $st = Get-LockStale
        if ($st -eq '') { break }
        if ($st -ne 'gone') { try { Remove-Item -LiteralPath $lock -Force -ErrorAction Stop } catch { break }; Log $st }
        $gotLock = New-LockFile
      }
    } finally { Exit-Book }
  }
}
if (-not $gotLock) { exit 0 }
try {
  # w1042c fix 3: a left-over claude -p of an earlier run (run-cut / killed, recorded in
  #   nidaime-children.txt, its run gone) is closed first, whatever the free memory is, so a retake
  #   never runs next to the old one
  if ((Test-Path -LiteralPath $kidsF) -and ([IO.File]::ReadAllText($kidsF)).Trim()) { Make-Room -LeftOnly }
  # w1042c (tashi 7-7): a listing that falls or is cut does not throw the run away. It is tried once
  #   more in this run; still no list -> the lists kept from the last good listing
  #   (nidaime-list-shigoto.txt / nidaime-list-kekka.txt). From a kept list, a paper already in
  #   nidaime-done.txt is never taken (no retake, no "ochita twice"): the kept kekka list may be old,
  #   so done + the lock are what keep a paper from running twice.
  $lsF = Join-Path $Root 'nidaime-list-shigoto.txt'; $lkF = Join-Path $Root 'nidaime-list-kekka.txt'
  $lstF = Join-Path $Root 'nidaime-list-state.txt'   # w1111: 'ok' or 'kept', written by the pool
  if ($Slot -gt 0 -and $ListFile) {
    # w1111: a worker uses the lists the pool wrote a moment ago (no gh listing). Papers finished since
    #   are in nidaime-fin.txt, papers being run have a live mark: both are skipped below.
    [void](Enter-Book)
    try { $papers = @(Get-Lines $lsF | Where-Object { $_ }); $results = @(Get-Lines $lkF | Where-Object { $_ }); $lsState = @(Get-Lines $lstF) } finally { Exit-Book }
    $fromKept = (($lsState -join '') -match 'kept')
    $results = @($results) + @(Get-Lines $finF | Where-Object { $_ })
  } else {
  $script:ghSoft = $true
  $papers = Get-Names 'shigoto'
  if ($null -eq $papers) { Log 'list shigoto again (same run)'; $papers = Get-Names 'shigoto' }
  $results = $null
  if ($null -ne $papers) { $results = Get-Names 'kekka'; if ($null -eq $results) { Log 'list kekka again (same run)'; $results = Get-Names 'kekka' } }
  $script:ghSoft = $false
  $fromKept = $false; $listState = 'ok'
  if ($null -eq $papers -or $null -eq $results) {
    if ((Test-Path -LiteralPath $lsF) -and (Test-Path -LiteralPath $lkF)) {
      $papers = @(Get-Content -LiteralPath $lsF -Encoding UTF8 | Where-Object { $_ }); $results = @(Get-Content -LiteralPath $lkF -Encoding UTF8 | Where-Object { $_ })
      $fromKept = $true; $listState = 'kept (listing cut/failed, kept ' + (Get-Item -LiteralPath $lsF).LastWriteTime.ToString('MM-dd HH:mm') + ')'
      Log ('list-failed twice: using the kept lists (' + $listState + ')')
    } else {
      $listState = 'failed (no kept list)'
      Log 'list-failed shigoto/kekka twice and no kept list'
      $script:outcome = 'list-failed'
      try { & (Join-Path $Root 'nidaime-iki.ps1') -Root $Root -ListState $listState } catch {}
      Push-Iki
      exit 0
    }
  } else {
    [void](Enter-Book)   # w1111
    try { [IO.File]::WriteAllText($lsF, (($papers -join "`r`n") + "`r`n"), $U8); [IO.File]::WriteAllText($lkF, (($results -join "`r`n") + "`r`n"), $U8) } catch {} finally { Exit-Book }
  }
  try { [IO.File]::WriteAllText($lstF, $(if ($fromKept) { 'kept' } else { 'ok' }), $U8) } catch {}   # w1111: for the workers
  # w1042: the alive sheet once more with the number of waiting papers, then put iki/ on the
  #   branch (w1042c: soft, a cut does not end the run; see Push-Iki)
  $matsuN = @($papers | Where-Object { $_ -like '*.md' -and ($results -notcontains $_) }).Count
  if ($Slot -eq 0) { try { [void](Read-Yasumi) } catch { Log ('yasumi: read threw: ' + $_.Exception.GetType().Name) } }   # w1794: before iki.json (its "yasumi") and before the pool takes papers
  try { & (Join-Path $Root 'nidaime-iki.ps1') -Root $Root -Matsu $matsuN -ListState $listState } catch {}
  Push-Iki
  # w1111: the pool takes no paper itself: it runs the workers and ends here
  if ($Slot -eq 0) {
    if (-not (Invoke-Tebanasu)) { $script:outcome = 'tebanasu'; exit 0 }   # w1259: let go once after a boot, before any worker
    Run-Pool $papers $results $fromKept; exit 0
  }
  }   # w1111: end of the pool's own listing
  # w1794: a worker takes no paper while the sign is on (the state the pool read a moment ago; no gh here)
  if (Get-YasumiKept) { $script:outcome = 'yasumi'; Log 'yasumi on (kept state): this worker takes no paper'; exit 0 }
  $doneList = Get-Lines $done
  $retryList = Get-Lines $retry
  $finList = Get-Lines $finF   # w1111
  # w1036: "a result came back" = kekka/<same name> only. No head-number match: extra files
  #   (kekka/<name>-<extra>.md, a "started" note) would look like a result and the paper that
  #   fell mid-run would never be taken again.
  # w1042c fix 1a: the pick and the memory gate are one pass; a heavy pick with 250-600 MB free turns
  #   the run to light and picks again (the heavy one waits in the list). Two passes at most.
  $script:lost = @()   # w1111: papers another worker claimed first (this run looks past them)
  # w1905: a work place first. None free and clean -> no paper is taken (nothing claimed, nothing to give back)
  if ($SgbOn) {
    $g = $null; try { $g = Get-Sagyouba -Clone $CloneDir -Base $SgbBase -N $MaxSlots } catch { $g = @{ Ok = $false; Why = ('threw: ' + $_.Exception.Message); Seen = @() } }
    if (-not $g.Ok) { $script:outcome = 'none'; Log ('w1905: no work place, no paper taken: ' + $g.Why + ' | ' + (@($g.Seen) -join ' ; ')); exit 0 }
    $script:sgb = $g
    Log ('w1905: work place ' + $g.Dir + $(if (@($g.Seen).Count) { ' (looked past: ' + (@($g.Seen) -join ' ; ') + ')' } else { '' }))
  }
  for ($claimTry = 1; $claimTry -le 6; $claimTry++) {   # w1111: pick + claim, again when the claim was lost
  for ($pass = 1; $pass -le 2; $pass++) {
  $pick = $null; $isRetry = $false; $script:pre = $null; $heavyLater = 0
  # w1814: papers the queue says this machine cannot take now are looked past (not claimed, not counted
  #   as a lost claim), so a worker does not use up its 6 tries on them; queue unreadable -> as before
  $ntW = Get-NoToru @(@($papers | Where-Object { $_ -like '*.md' }) | Where-Object { -not ($results -contains $_ -or $finList -contains $_) })
  foreach ($n in @(Get-PaperOrder $papers)) {
    $script:pre = $null
    if ($results -contains $n) { continue }
    if ($null -ne $ntW -and $ntW.ContainsKey($n)) { continue }   # w1814
    if ($finList -contains $n -or $script:lost -contains $n) { continue }   # w1111: finished here / claimed by another
    if (Test-LiveMark $n) { continue }                                     # w1111: another worker runs it now
    if ($fromKept -and ($doneList -contains $n -or $retryList -contains $n)) { continue }   # w1042c: kept list -> never a paper in done
    if ($script:mode -eq 'light') {
      # w1042c (tashi 6-3): low memory -> only a light paper; a heavy one waits in the list
      $tx = Get-Text ('shigoto/' + $n)
      if ($null -eq $tx) { Log ('light check: could not read ' + $n + ', left for later'); continue }
      if (-not (Is-Light $tx)) { $heavyLater++; Log ('heavy paper left for later (low memory): ' + $n); continue }
      $script:pre = $tx
    }
    if ($doneList -contains $n) {
      # taken before but no result came back (power loss / killed run)
      if ($retryList -contains $n) {
        # second time with nothing back: say so in kekka/<name> and go on to the next paper.
        # Look once more with a direct read first: the listing can be cut (1000 names), and a
        # result that did come back must not be overwritten with "ochita".
        $back = $null; try { $back = Get-Text ('kekka/' + $n) } catch { $back = $null }
        if ($null -ne $back) { Log ('result found by direct read ' + $n); continue }
        # w1111 fix: under the book, fin is read again; the mark is made only when $n is not in it
        $gotMk = $false
        if (Enter-Book) { try { if (-not ((Get-Lines $finF) -contains $n)) { $gotMk = New-Mark $n } } finally { Exit-Book } }
        if (-not $gotMk) { $script:lost += $n; continue }   # w1111: only one worker writes it
        $st2 = Get-Date -Format 'yyyy-MM-dd HH:mm'
        $t2 = '# kekka ' + $n + "`n`n" + $st2 + (' / machine: ' + $DAI.machine) + "`n`n" + $W_OCHITA + $W_NIDO + "`n" + (Get-Partial $n)   # w1039: how far it got
        if (Put-Text ('kekka/' + $n) $t2 ('kekka ' + $n)) { Log ('ochita twice ' + $n); $results = @($results) + @($n); Add-Line $finF $n } else { Log ('put-failed ochita-twice ' + $n) }
        Remove-MyMark $n
        continue
      }
      $pick = $n; $isRetry = $true; break
    }
    $pick = $n; break
  }
  if (-not $pick) {                     # nothing new (or only heavy papers in light mode): claude is NOT started
    if ($heavyLater -gt 0) { Rest-Now ('only heavy papers waiting (' + $heavyLater + ') and memory is low') }
    else { Set-RestN 0 }                # w1042c fix 1c: no paper waiting is not a rest
    exit 0
  }
  # ---- free memory gate (w1030; w1042c): read again (the listings took time). Under the gate:
  #      make room and measure again once; over MEM_HARD_MB with a light paper -> go on; else the
  #      paper is NOT taken (not marked done; the lock is let go in finally) and the run rests.
  #      Proof run only: env NIDAIME_FAKE_FREE_MB stands for the free memory.
  $freeMb = Get-FreeMb
  Log ('free-mem ' + $freeMb + 'MB (line here ' + $script:gateMb + ')')
  if ($freeMb -ge 0 -and $freeMb -lt $script:gateMb -and -not ($script:mode -eq 'light' -and $freeMb -ge $MEM_HARD_MB)) {
    Make-Room
    $freeMb = Wait-Mem $script:gateMb
    if ($freeMb -lt $script:gateMb) {
      if ($freeMb -ge $MEM_HARD_MB) {
        if ($null -eq $script:pre) { $script:pre = Get-Text ('shigoto/' + $pick) }
        if (-not (Is-Light $script:pre)) {
          if ($script:mode -ne 'light') { $script:mode = 'light'; Log ('free-mem ' + $freeMb + 'MB and ' + $pick + ' is heavy: pick again, light papers only (the heavy one waits)'); continue }
          Rest-Now ('free-mem ' + $freeMb + 'MB and ' + $pick + ' is heavy'); exit 0
        }
        $script:mode = 'light'; Log ('free-mem ' + $freeMb + 'MB: ' + $pick + ' is light, goes on')
      } else { Rest-Now ('free-mem ' + $freeMb + 'MB under ' + $MEM_HARD_MB + ' before claude'); exit 0 }
    }
  }
  break
  }
  # w1042c fix 3: with under MinLeftSec left before the run-cut, the paper is not taken (not marked
  #   done, no retake used up); the next run takes it with a whole run in front of it
  $leftMs = $runMaxMs - $armSw.ElapsedMilliseconds
  # w1909 (an 362): the paper is taken only when 2 x the usual length of its kind fits before the claude
  #   wait ends (left - TailSec); else it would be cut before 2 x (12 of 23 cuts 12-26..12-30 were so).
  #   At most 69 minutes (a whole run), so a long kind is still taken at the start of a run.
  $needSec = $MinLeftSec; $usualSec = Get-UsualSec $pick
  if ($usualSec -gt 0) { $needSec = [int][Math]::Max($MinLeftSec, [Math]::Min(69 * 60, 2 * $usualSec + $TailSec)) }
  if ($leftMs -lt $needSec * 1000) { $script:outcome = 'no-time'; Log ('no time: ' + [int]($leftMs / 1000) + ' s left in this run (under ' + $needSec + ' s = max(' + $MinLeftSec + ', 2 x usual ' + [int]$usualSec + ' s + ' + $TailSec + ' s)), ' + $pick + ' not taken'); exit 0 }
  # w1111: a retake reads kekka/<name> directly first (a list read a moment ago may miss a result)
  if ($isRetry) {
    $back = $null; try { $back = Get-Text ('kekka/' + $pick) } catch { $back = $null }
    if ($null -ne $back) { Log ('result found by direct read ' + $pick + ' (before a retake)'); Add-Line $finF $pick; $script:lost += $pick; $doneList = Get-Lines $done; $retryList = Get-Lines $retry; $finList = Get-Lines $finF; continue }
  }
  # w1111: claim = the mark (CreateNew) + the done / retry line, in one go under the mutex; the books
  #   are read again inside, so a paper that changed hands since the pick is let go
  $claimed = $false; $why0 = ''
  if (Enter-Book) {
    try {
      $fl = Get-Lines $finF; $dl = Get-Lines $done; $rl = Get-Lines $retry
      if ($fl -contains $pick) { $why0 = 'finished meanwhile' }
      elseif (-not (New-Mark $pick)) { $why0 = 'another worker runs it' }
      elseif (($dl -contains $pick) -ne $isRetry -or ($isRetry -and $rl -contains $pick)) { $why0 = 'taken meanwhile'; Remove-MyMark $pick }
      else {
        if ($isRetry) { [IO.File]::AppendAllText($retry, ($pick + "`r`n"), $U8) }   # mark BEFORE running: one retry only
        else { [IO.File]::AppendAllText($done, ($pick + "`r`n"), $U8) }              # mark BEFORE running
        $claimed = $true
      }
    } finally { Exit-Book }
  } else { $why0 = 'mutex not got' }
  if (-not $claimed) {
    Log ('claim lost ' + $pick + ': ' + $why0 + ' (try ' + $claimTry + ')')
    $script:lost += $pick; $doneList = Get-Lines $done; $retryList = Get-Lines $retry; $finList = Get-Lines $finF
    continue
  }
  # w1166: the claim helper (hand otsu) BEFORE the paper is taken. A "no" (or a throw) gives the
  #   paper back (done / retry line and the mark) and the pick goes on to the next paper.
  if ($Onaji) {
    $okClaim = $false; $script:kamiHoka = $false
    try { $okClaim = [bool](Invoke-Claim $pick) } catch { Log ('claim helper threw ' + $pick + ': ' + $_.Exception.Message); $okClaim = $false }
    if (-not $okClaim) {
      Give-Back $pick $isRetry; Remove-MyMark $pick; $claimed = $false
      Log ('claim helper said no ' + $pick + ' (try ' + $claimTry + '): given back')
      # w1945: a paper the other machine holds by its paper mark is looked past, not a lost try (as w1814 for frames):
      #   with 12 papers held there, the 6 tries of the first machine were used up on them and it took nothing
      if ($script:kamiHoka) { $claimTry-- }
      $script:lost += $pick; $doneList = Get-Lines $done; $retryList = Get-Lines $retry; $finList = Get-Lines $finF
      continue
    }
  }
  break
  }   # w1111: end of pick + claim
  if (-not $claimed) { $script:outcome = 'none'; Log 'no paper could be claimed in 6 tries'; exit 0 }
  Set-RestN 0
  if ($isRetry) { Log ('retake ' + $pick + ' (in done, no result)') } else { Log ('take ' + $pick) }
  $script:held = $pick   # w1039: from here a cut / outside fall takes the name out of done again
  # w1905: branch nidaime/w<paper> from a fresh origin/main in the place; failing -> given back (like 'held')
  if ($script:sgb) {
    $e = $null; try { $e = Start-SagyoubaEda $script:sgb $pick $CloneDir } catch { $e = @{ Ok = $false; Why = ('threw: ' + $_.Exception.Message) } }
    if (-not $e.Ok) {
      Give-Back $pick $isRetry
      $script:outcome = 'held'; Log ('w1905: branch not cut in ' + $script:sgb.Dir + ' for ' + $pick + ': ' + $e.Why + ' (given back for a later worker)')
      exit 0
    }
    $HandanDir = $script:sgb.Dir
    Log ('w1905: ' + $pick + ' works in ' + $HandanDir + ' on ' + $e.Branch + ' at ' + $e.Head)
    Test-Okure $pick 'hajime'   # w2015: tell only
    Test-JouHajime $pick   # w2022 (paper 2014): tell only
  }

  # ---- w1039 (6): an answer from an earlier run of THIS paper is put without starting claude.
  #      Only on a retake, or when this paper had an outside fall before ('#soto <name>' in retry):
  #      then out.txt can only be from this paper (e.g. power loss / cut between claude and PUT).
  $job = Join-Path $Root ('nidaime-jobs\' + ($pick -replace '\.md$',''))
  $outFile = Join-Path $job 'out.txt'; $errFile = Join-Path $job 'err.txt'
  $toFile = Join-Path $job 'timeout.txt'   # written by (1); newer than out.txt -> out.txt is a cut-off run
  # w1111 fix (die): a worker that fell may have left its claude running on this paper, holding
  #   prompt.txt / out.txt / err.txt. Wait (as long as a claude wait, inside this run's time) until no
  #   process holds them: then out.txt is whole and (6) below can put it, or claude starts afresh.
  #   Still held -> the claim is given back (Give-Back) and the run ends 'held': the paper is not lost,
  #   not run twice at once, and a later worker takes it again.
  $hf = Get-HeldFile $job
  if ($hf) {
    $hLim = $TimeoutMin * 60000; if ($TimeoutSec -gt 0) { $hLim = $TimeoutSec * 1000 }
    $hCap = [long]$runMaxMs - $armSw.ElapsedMilliseconds - $MinLeftSec * 1000
    if ($hCap -lt $hLim) { $hLim = [Math]::Max(0, $hCap) }
    Log ('job files held (' + $hf + ') ' + $pick + ': waiting up to ' + [int]($hLim / 1000) + ' s for the old run to end')
    $hSw = [Diagnostics.Stopwatch]::StartNew()
    while ($hf -and $hSw.ElapsedMilliseconds -lt $hLim) { Start-Sleep -Milliseconds 500; $hf = Get-HeldFile $job }
    if ($hf) {
      Give-Back $pick $isRetry
      $script:outcome = 'held'; Log ('job files still held (' + $hf + ') after ' + [int]($hSw.ElapsedMilliseconds / 1000) + ' s: ' + $pick + ' given back for a later worker')
      exit 0
    }
    Log ('job files free after ' + [int]($hSw.ElapsedMilliseconds / 1000) + ' s ' + $pick)
  }
  $hadSoto = $false
  if (Test-Path -LiteralPath $retry) { $hadSoto = (@(Get-Content -LiteralPath $retry -Encoding UTF8) -contains ('#soto ' + $pick)) }
  if (($isRetry -or $hadSoto) -and (Test-Path -LiteralPath $outFile) -and (Test-Path -LiteralPath $errFile)) {
    $o6 = ''; $e6 = 'x'
    try { $o6 = [IO.File]::ReadAllText($outFile, $U8); $e6 = [IO.File]::ReadAllText($errFile, $U8) } catch { $o6 = '' }
    # w1039c: wide check (head shapes + words): a limit / network note is not an answer. A real
    #   answer that says "limit" is not put from here either; claude simply runs again.
    $w6 = Test-Soto $o6 ''
    $cut6 = $false
    if (Test-Path -LiteralPath $toFile) {
      $cut6 = ((Get-Item -LiteralPath $toFile).LastWriteTimeUtc -ge (Get-Item -LiteralPath $outFile).LastWriteTimeUtc)
    }
    if ($cut6) { Log ('out.txt not used (timeout.txt is newer) ' + $pick) }
    if ($o6.Trim() -and -not $e6.Trim() -and -not $w6 -and -not $cut6) {
      $st6 = Get-Date -Format 'yyyy-MM-dd HH:mm'
      Test-Kensan $pick $o6           # w1982: record only (before lock A adds its words)
      $o6 = Set-MatsuDake $pick $o6   # w1284 (1): the rest is only to wait -> done (lock A below still looks)
      $ja6 = Test-JouA $pick $o6      # w1168 lock A (the same look for an answer taken from out.txt)
      if ($ja6) { $o6 = $o6.TrimEnd() + "`n`n" + $ja6 + "`nMARK: TOCHUU" }
      $t6 = '# kekka ' + $pick + "`n`n" + $st6 + (' / machine: ' + $DAI.machine) + "`n`n" + $W_SUMI + "`n`n" + $o6.TrimEnd() + "`n"
      if (Put-Text ('kekka/' + $pick) $t6 ('kekka ' + $pick)) { $script:outcome = 'sumi'; Add-KeptKekka $pick; Hanasu-Matsu $pick; Close-Waku $pick $o6; Log ('sumi from out.txt, claude not started ' + $pick) }
      else { Soto-Ochi ('put failed (answer from out.txt) ' + $pick) }
      exit 0
    }
  }

  $paper = $(if ($null -ne $script:pre) { $script:pre } else { Get-Text ('shigoto/' + $pick) })   # w1042c: read once in light mode
  $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm'
  $head  = '# kekka ' + $pick + "`n`n" + $stamp + (' / machine: ' + $DAI.machine) + "`n`n"
  if ($null -eq $paper) {
    [void](Put-Text ('kekka/' + $pick) ($head + $W_OCHITA + ': paper could not be read' + "`n") ('kekka ' + $pick))
    $script:outcome = 'ochita'; Log ('ochita read ' + $pick); exit 0
  }
  # first guard only (plain word match, case-insensitive). Japanese words are \u escapes.
  $deny = @(
    '\bgit\b', '\bcommit', '\bpush', '\bstable\b', '\bmerge\b', '\brebase\b',
    '-X\s*(PUT|POST|PATCH|DELETE)', '--method\s+(PUT|POST|PATCH|DELETE)',
    '\bbranch\b', '\bref(s)?\b\s*[:=/]', 'heads/',
    (J '\u30d7\u30c3\u30b7\u30e5'),       # pusshu (push)
    (J '\u30b3\u30df\u30c3\u30c8'),       # komitto (commit)
    (J '\u679d'),                         # eda (branch)
    (J '\u5b89\u5b9a\u7248')              # anteiban (stable)
  )
  # w1035: read-only mark on the first line -> before matching, cut out of the text ONLY these
  #   six exact strings (backticks included, same case, ONE [regex]::Replace pass over the six, each escaped):
  #   `git status -uno --porcelain` `git status -uno` `git status --porcelain` `git status`
  #   `git version` `git ls-files | Measure-Object`. The rest is matched with the SAME full list
  #   above (nothing taken out, '\bgit\b' too) plus '(?i)\bgit_'. $rules gets a read-only line.
  #   Why: only six exact strings are cut, so on what is left the guard is as hard as for an
  #   unmarked paper (each cut span becomes one space, so the letters around it stay apart).
  #   The mark never skips the guard. Only the first machine writes this mark.
  $firstLine = (($paper -split "`n")[0]).TrimStart([char]0xFEFF).Trim()
  $yomuDake = ($firstLine -eq '<!-- yomu-dake -->')
  # w1863: the MCP servers (claude.ai GitHub / Docs connectors) are loaded ONLY for a paper whose head (the lines
  #   before the first '## ', at most 40) has the line "dougu: MCP" (Japanese words are \u escapes, either colon).
  #   Any other paper: claude starts with --strict-mcp-config and ENABLE_CLAUDEAI_MCP_SERVERS=false (that claude only).
  $mcpTsukau = $false
  foreach ($hl in @(($paper -split "`n") | Select-Object -First 40)) {
    if ($hl -match '^\s*##\s') { break }
    if ($hl -match '(?i)^\s*(?:[-*]\s*)?\u9053\u5177\s*[:\uff1a]\s*MCP\b') { $mcpTsukau = $true; break }
  }
  $checkText = $paper
  if ($yomuDake) {
    $bq = [string][char]96
    $allow = @('git status -uno --porcelain', 'git ls-files | Measure-Object', 'git status --porcelain',
               'git status -uno', 'git status', 'git version') |
             Sort-Object -Property Length -Descending
    # replace with ONE SPACE, not '': a space keeps the word edges the backticks made (no deny
    #   pattern can match a backtick), so no match outside the allowed span is lost (4th check).
    # ONE pass over the text (one regex of the six, each escaped, longest first, case-sensitive):
    #   cutting one by one let leftovers join into another allowed span and be cut too (5th check).
    $alt = (@($allow | ForEach-Object { [regex]::Escape($bq + $_ + $bq) }) -join '|')
    $checkText = [regex]::Replace($checkText, ('(?:' + $alt + ')'), ' ')
    $deny = @($deny) + @('(?i)\bgit_')
  }
  $hit = @($deny | Where-Object { $checkText -match $_ })
  # w1166 (L1): with $Onaji the table only logs its hits; the paper is not refused (old refuse kept below)
  if ($Onaji -and $hit.Count -gt 0) { Log ('guard words seen, not refused (Onaji, w1166) ' + $pick + ' hit=' + ($hit -join ' ')) }
  if ($hit.Count -gt 0 -and -not $Onaji) {
    [void](Put-Text ('kekka/' + $pick) ($head + $W_UKENAI + ': the paper names the game file / panel / git / push / commit / stable / a branch (first guard, word match)' + "`n") ('kekka ' + $pick))
    $script:outcome = 'refuse'
    Log ('refuse ' + $pick + $(if ($yomuDake) { ' (yomu-dake)' } else { '' }) + ' hit=' + ($hit -join ' ')); exit 0
  }

  # ---- run claude -p in its own empty folder ----
  New-Item -ItemType Directory -Force -Path $job | Out-Null   # $job / $outFile / $errFile: set above (w1039 6)
  $rules = 'Rules: this is the second machine. Only research / summary. Do not edit koushu-handan.html, the panel, or any repository you did not make for this paper. Do not git push anywhere. Do NOT put kekka/' + $pick + ' yourself: write your whole answer to stdout and this script puts it there. If the paper asks for an extra file, put it ONLY as kekka/' + ($pick -replace '\.md$','') + '-<extra>.md of repo kfsr148-art/koushu-state branch nidaime with gh api contents (PUT), nothing else; never use the name of any other paper. Do not commit or PUT to any other branch or repository. Do not change settings, permissions, hooks, scheduled tasks or Defender. Never print keys, tokens, notice names or addresses. Your whole answer is printed to stdout and becomes the result paper. Answer in Japanese.'
  # w1166 (L3 + L4): the old $rules above is kept for $Onaji = $false. With $Onaji the second machine fixes
  #   end to end like the first machine, through the same gates. Paths are this machine's own (home).
  $pushMine = Join-Path $Root 'push-mine.ps1'
  # w1982 (w1890 shitagaki 1 + its three words): the two check lines at the end of the answer (read again by
  #   kensan.js, see Test-Kensan), and the same two lines asked of a helper (the Agent tool) in its prompt.
  $K1 = J '\u78ba\u304b\u3081\uff1a'; $K2 = J '\u51fa\u308b\u306f\u305a\uff1a'; $K3 = J '\u901a\u308b/\u843d\u3061\u308b'
  $rulesKensan = 'Just before the MARK line, write two lines that let a machine check your main claim: "' + $K1 + '<one read-only command: git show/log/ls-tree/grep/rev-parse/cat-file/ls-files/diff/rev-list, or node --check <file>, run with no shell in the clone above; no ; && | > < $( ) or newline>" and "' + $K2 + '<text that appears in its output, or a number, or ' + $K3 + '>". ' +
    'Check only what is in that clone (a commit or file of another repository is not found there); give git grep a path (git grep <word> <commit> -- <path>); never write a check that always matches (such as a count that is 0 whenever nothing is there). ' +
    'When you hand work to a helper (the Agent tool), put this line into its prompt: "End your reply with two lines for your main claim: ' + $K1 + '<one read-only git command or node --check <file>, no shell signs> and ' + $K2 + '<text or number its output shows>"; run that check yourself before you use the reply. '
  $rulesMatsu = 'When the fix the paper asks for is in and pushed and all that is left is only to wait (a cloud run to end, a page to change) or to count on a later day, write the line "' + (J '\u6b8b\u308a\u306e\u7a2e\uff1a\u5f85\u3064\u3060\u3051') + '" just before the two check lines and end with MARK: TOCHUU: the script then returns the paper as done (w1284). Never write that line while a fix, a push or a person''s hand is still left.'
  # w1302 (paper w1302-kanarazu, the person 1-2: split every job you take; after 30 minutes alone split the rest): the
  #   worker of a paper with a frame number splits it in its first move (kakari.js wakeru), or writes why it can not
  #   (kakari.js wakenai, counted) and goes on; kakari.js mite tells it when 30 minutes are up (split the rest, or why not).
  # w1326 (paper w1326-juurokunin-wake-2): a trial that runs workers at the same time always uses the one tool
  #   w1326-juurokunin/juurokunin.js of the clone (always 16 workers, twice; it has no way to change the count).
  $rulesDoji = 'Concurrent trials (w1326): whenever a test, big or small, needs workers running at the same time (taking, finishing or returning papers at once), run it with node w1326-juurokunin/juurokunin.js in the clone (always 16 workers, twice; it has no way to change the count); do not write a trial script of your own for it and do not run it with another count. '
  $wW = Get-WakuOf $pick; $kjW = Join-Path $Root 'kakari.js'
  $rulesWake = ''
  if ($wW) { $rulesWake = 'Split the work, always (w1302): this paper is ' + $pick + ' of frame ' + $wW + ' on the queue. Your first move: node "' + $kjW + '" mite ' + $wW + ' --kami ' + $pick + ' (if it says nai, just do the paper). When it says suru wakeru with hajime true, split the paper, always (w1327 wake-7): the work is the numbered lines under its heading する事 (N lines). Big work (N is 32 or more, or the shares add up to more than 320 minutes) goes into exactly 32 papers with the amount of work divided evenly; small work (N is 1 to 31 and the shares add up to 320 minutes or less) goes into exactly N papers, one numbered line of する事 in each, split by what is in it as far as it goes, never merged. Each paper says what to do, what it touches and the words of the person it needs, copies the words of its line of する事, and has one line 元：する事 <number> and one line with its share of the work: 量：<minutes>分; a paper that touches the same file as an earlier one waits for it (write 分け <N> が済んでから, or use --jun); put each as a file outside the clone; never make a paper for work that is not in する事 (no paper only to fill the count, such as a read-only check) and never make the count with an empty paper or with papers of the same content: wakeru refuses them. Run node "' + $kjW + '" wakeru ' + $wW + ' --moto ' + $pick + ' --kami <file> --kami <file>... (32 or N --kami), do no more of it, list the pieces in your answer and end with MARK: TOCHUU (the pieces wait in the queue for any free worker; the frame is done when every piece is). When you have just taken the paper (hajime true) you can not use wakenai. While you work, run the same mite between your steps: when it says suru wakeru with sanjuppun true (you have held the paper 30 minutes), commit and push what is done, split what is left the same way (32 even papers, or one paper for each numbered line of する事 when it is small) with wakeru (--moto ' + $pick + ') and end with MARK: TOCHUU; only there, if what is left truly can not be split, run node "' + $kjW + '" wakenai ' + $wW + ' --kami ' + $pick + ' --wake "<why, one line>" and go on (mite asks again 30 minutes later). ' }
  $rulesOnaji = 'Rules: ' + $DAI.kotoba + ': do the paper end to end, real fixes included. ' +
    'Follow CLAUDE.md of the repository you work in. Edit and commit ONLY in your own clone of koushu-handan: ' + $HandanDir + ' (or a repository you made for this paper). ' +
    'Gates, all of them, the same as the first machine (never skip one, never use --no-verify, --force or -c core.hooksPath=...): ' +
    '(1) git -C <clone> config core.hooksPath must be .githooks (if it is not, stop and say so; do not change it yourself); ' +
    '(2) before a commit: node --check on every .js you changed; node tools/split-build.js check <name> for each parts/<name> you touched; node serifu-extract.js --check when you touched any line of speech; ' +
    '(3) git commit with the pre-commit hook running (a stop from it is fixed forward, not bypassed); ' +
    '(4) push ONLY with: powershell -NoProfile -ExecutionPolicy Bypass -File "' + $pushMine + '" -Repo "' + $HandanDir + '" (it runs secret-gate.js and git push with the pre-push hook). Never run git push yourself. ' +
    'If a gate stops you, or push-mine.ps1 ends without pushing, do NOT try another way: write the command and the text it printed into your answer and stop there. ' +
    'push-mine.ps1 first asks kakari.js oseru (w1173 rule 4): exit 5 means the mark of this frame on the queue is no longer this machine''s (the other machine took it off): do not push, never push it another way, keep your commits aside with git -C <clone> branch sute/w<frame>-<yyyyMMddHHmm>, then ONLY when git -C <clone> status --porcelain prints nothing run git -C <clone> switch -C main origin/main (never reset --hard, never checkout -f, never clean: the commits stay on the sute branch; if anything is uncommitted, do not switch: leave it and write it into your answer), and end with MARK: TOCHUU (the frame goes back to the queue). ' +
    'Do not move or make the stable tag. Do not push to any other repository or branch than the clone above (main). ' +
    'Do NOT put kekka/' + $pick + ' yourself: write your whole answer to stdout and this script puts it there (say what you changed, the commit hash, the version, and which gates ran with their result). ' +
    'Do not change settings, permissions, hooks, scheduled tasks or Defender. Never print keys, tokens, notice names or addresses. Answer in Japanese. ' +
    $rulesWake + $rulesDoji + $rulesKensan +
      'The LAST line of your answer is exactly MARK: OWARI only when the whole paper is finished (and pushed, when the paper asks for a fix); in every other case it is exactly MARK: TOCHUU. ' + $rulesMatsu
  # w1905: in a work place the clone above is the place (a sparse worktree on its own branch). Two words change:
  #   exit 5 does not switch to main (main is checked out in the shared clone; the place keeps its branch),
  #   and a folder that is not in the place is added with sparse-checkout add (not taken from the shared clone).
  if ($script:sgb) {
    $swOld = 'then ONLY when git -C <clone> status --porcelain prints nothing run git -C <clone> switch -C main origin/main (never reset --hard, never checkout -f, never clean: the commits stay on the sute branch; if anything is uncommitted, do not switch: leave it and write it into your answer), '
    $swNew = 'do NOT switch (this work place keeps its own branch; never reset --hard, never checkout -f, never clean; if anything is uncommitted, leave it and write it into your answer), '
    $rulesOnaji = $rulesOnaji.Replace($swOld, $swNew)
    $rulesOnaji = $rulesOnaji.Replace(('(or a repository you made for this paper). '),
      ('(or a repository you made for this paper). This clone is this paper''s own work place: a sparse git worktree of ' + $CloneDir + ' on its own branch, cut from a fresh origin/main; push-mine.ps1 takes in origin/main (rebase) and pushes it to main, so in your answer name ONLY the commit hash it prints after the push (it can differ from the one you made); never write the hash you made before the push, because after the rebase that one is not in origin/main and the frame would be stopped as not pushed. ' +
       'If a folder you need is not there (a new folder too, before you write in it), add it with git -C <clone> sparse-checkout add <folder> (never edit in ' + $CloneDir + ' itself). '))
  }
  if ($Onaji) { $rules = $rulesOnaji }
  # w1166 (L2): the read-only line is added only when $Onaji is off (old line kept)
  if ($yomuDake -and -not $Onaji) { $rules += ' This paper is read-only (yomu-dake): only read and look things up. Do not run any command that writes or changes anything (no git commit / push, no gh api PUT / POST, no file edits), and do not put any extra file.' }
  $promptFile = Join-Path $job 'prompt.txt'
  try { [IO.File]::WriteAllText($promptFile, ($rules + "`n`n----- paper -----`n" + $paper), $U8) }
  catch {
    # w1111 fix (die): never throw here (a throw ended the worker with the paper claimed and no run)
    Give-Back $pick $isRetry
    $script:outcome = 'held'; Log ('prompt.txt could not be written ' + $pick + ': ' + $_.Exception.Message + ' (given back for a later worker)')
    exit 0
  }
  if ($FakeClaude) {
    $exe = 'powershell.exe'; $args0 = @('-NoProfile','-ExecutionPolicy','Bypass','-File',$FakeClaude)
  } else {
    $exe = $ClaudeExe; $args0 = @('-p','--permission-mode','auto','--output-format','text','--add-dir',$HandanDir)
    # w1863: tools not used are not read. No MCP unless the paper's head asks for it (above). Every paper: the
    #   skills synced from claude.ai (anthropic-skills:*, never called) are left out with a settings file of this
    #   job only (syncClaudeAiSkills false, via --settings); own skills (~/.claude/skills, the clone's .claude/skills),
    #   hooks and --permission-mode auto stay as they are. ~/.claude/settings.json and .claude.json are not touched.
    if (-not $mcpTsukau) { $args0 += @('--strict-mcp-config') }
    $karukuF = Join-Path $job 'karuku-settings.json'
    try {
      [IO.File]::WriteAllText($karukuF, '{"syncClaudeAiSkills":false}', $U8)
      $args0 += @('--settings', $(if ($karukuF -match '\s') { '"' + $karukuF + '"' } else { $karukuF }))
    } catch { Log ('karuku-settings.json could not be written (claude.ai skills stay listed): ' + $_.Exception.Message) }
  }
  Log ('claude tools: mcp ' + $(if ($mcpTsukau) { 'on (paper head asks)' } else { 'off' }) + ', claude.ai skills off')
  $code = -1; $why = ''
  # w1039b: load / build IkiPar BEFORE claude starts (building it can take ~10 s on a busy machine,
  #   which must not eat the stall window)
  try { [void](Get-TreeCpu $PID (Get-Date)) } catch { Log ('tree cpu not ready: ' + $_.Exception.Message) }
  $since = (Get-Date).AddSeconds(-1)   # w1039c: children of claude are only processes started after this
  try {
    $env:CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD = '1'
    if ($mcpTsukau) { $env:ENABLE_CLAUDEAI_MCP_SERVERS = $null } else { $env:ENABLE_CLAUDEAI_MCP_SERVERS = 'false' }   # w1863: this claude only
    $p = Start-Process -FilePath $exe -ArgumentList $args0 -WorkingDirectory $job -NoNewWindow -PassThru `
         -RedirectStandardInput $promptFile -RedirectStandardOutput $outFile -RedirectStandardError $errFile
    $null = $p.Handle   # keep the handle, or ExitCode comes back empty (Start-Process -PassThru)
    try { [NidaimeCut2]::Since = $since; [NidaimeCut2]::Child = $p.Id } catch {}   # w1042 tashi 3-1
    # w1042c (tashi 6-2): record it, so a later run can close it if this run dies and leaves it
    try { $ct = $p.StartTime.ToUniversalTime().Ticks; $me = [Diagnostics.Process]::GetCurrentProcess(); Add-Line $kidsF ([string]$p.Id + '|' + $ct + '|' + $PID + '|' + $me.StartTime.ToUniversalTime().Ticks) } catch {}   # w1111: under the mutex
    if ($env:NIDAIME_FAKE_THROW_AFTER_START) { throw 'proof run: a throw after Start-Process' }   # proof run only
    if ($env:NIDAIME_FAKE_DIE_PAPER -and $env:NIDAIME_FAKE_DIE_PAPER -eq $pick) { Log ('proof: this worker falls now (' + $pick + ')'); [Environment]::Exit(9) }   # w1111 proof run only: no clean-up at all
    $waitWall0 = Get-Date
    # w1909 (an 362): the usual-length cut. limMs = 2 x the usual length of this kind (Get-UsualSec;
    #   no rows: TimeoutMin as before; proof run: TimeoutSec). Before limMs nothing is cut. After it,
    #   claude is cut only when its output (Get-DashiSize: out/err + the session .jsonl) did not grow for
    #   stallMs, and never while a push / an integration / a restart is under way (Test-Tochuu).
    #   CPU is no longer a move (a live process is not a working one). hardMs = the run's end (the task
    #   limit PT75M is outside this script and is not changed here).
    $limMs = [long]$TimeoutMin * 60000; $uS = Get-UsualSec $pick
    if ($uS -gt 0) { $limMs = [long](2000 * $uS) }
    if ($TimeoutSec -gt 0) { $limMs = [long]$TimeoutSec * 1000 }
    # w1042c fix 3: the claude wait ends TailSec before the run-cut (room for the kekka put)
    $capMs = [long]$runMaxMs - $armSw.ElapsedMilliseconds - $TailSec * 1000
    $hardMs = [long][Math]::Max(1000, $capMs)
    Log ('claude wait: cut after ' + [int]($limMs / 1000) + ' s (2 x usual ' + [int]$uS + ' s) only if the output stops, run end at ' + [int]($hardMs / 1000) + ' s')
    $stallMs = $StallMin * 60000; if ($StallSec -gt 0) { $stallMs = $StallSec * 1000 }
    $stepMs = [Math]::Min(15000, [Math]::Max(500, [int]([Math]::Min($stallMs, $limMs) / 4)))
    $gitDir = Get-CloneGitDir $HandanDir
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $lastSize = -1; $lastMove = 0; $ended = $false; $heldSaid = $false
    while ($true) {
      if ($p.WaitForExit($stepMs)) { $ended = $true; break }
      $ms = $sw.ElapsedMilliseconds
      [void](Get-FreeMb)   # w1042c: keeps the smallest free memory of the run (no WMI)
      $size = Get-DashiSize $job @($outFile, $errFile)
      if ($size -ne $lastSize) { $lastSize = $size; $lastMove = $ms }
      $toch = ''; if ($ms -ge $limMs -and ($ms - $lastMove) -ge $stallMs) { $toch = Test-Tochuu $p $since $gitDir }
      if ($StallSec -gt 0) { Log ('wait step ' + $ms + ' ms output ' + $size + ' last move ' + $lastMove + ' ms tochuu ' + $toch) }   # proof run only
      $why = Get-KiruWhy $ms $limMs $hardMs $lastMove $stallMs $toch
      if ($why) { break }
      if ($toch -and -not $heldSaid) { $heldSaid = $true; Log ('not cut: past 2 x usual with no output, but ' + $toch + ' is under way') }
    }
    if ($why) { $why += ' (wall ' + [int]((Get-Date) - $waitWall0).TotalSeconds + ' s)' }   # w1042 tashi 3-2: wall much over the cut = the machine stood still or slept
    if (-not $ended) {
      # w1039c: with its children started after $since only (a tool command left alone would
      #   hold out.txt / run on); never taskkill /T (see Stop-Tree)
      Stop-Tree $p $since
      try { [NidaimeCut2]::Child = 0 } catch {}   # w1042b: claude is gone, its id may be used again
      [void]$p.WaitForExit(15000)   # let the killed process let go of out.txt (proof run 6 F3: file was still held)
    }
    else { $p.WaitForExit(); $code = $p.ExitCode }
    try { [NidaimeCut2]::Child = 0 } catch {}   # w1042b: after claude, the run-cut timer stops nothing
  } catch {
    try { [NidaimeCut2]::Child = 0 } catch {}   # w1042b: a throw after Start-Process must not leave an id for the run-cut timer
    $why = 'start failed: ' + $_.Exception.Message
  }
  if ($env:NIDAIME_FAKE_THROW_AFTER_START) { try { Log ('proof child=' + [NidaimeCut2]::Child) } catch {} }   # proof run only
  $ans = ''
  if (Test-Path -LiteralPath $outFile) {
    try { $ans = [IO.File]::ReadAllText($outFile, $U8) }
    catch { if (-not $why) { $why = 'answer file could not be read' }; Log ('read-out failed ' + $pick + ': ' + $_.Exception.Message) }
  }
  # w1039 (1): timed out -> kekka is NOT written and the name stays in done (and retry), so the
  #   w1036 retake takes it once more and, if that times out too, writes "ochita (ran twice ...)".
  #   A cut-off part answer is moved to out.txt.cut so (6) never puts it as the answer.
  if ($why -like 'timeout*') {
    # w1039 (1042-2): how far it got -> partial.md (masked), added to kekka when it is "ochita" at last
    $e1 = ''; if (Test-Path -LiteralPath $errFile) { try { $e1 = [IO.File]::ReadAllText($errFile, $U8) } catch { $e1 = '' } }
    $pt = '## partial (' + (Get-Date -Format 'yyyy-MM-dd HH:mm') + ', ' + $why + ')' + "`n`n" +
          'last command: not seen (claude -p --output-format text does not show the commands it ran)' + "`n`n" +
          '### last 2000 chars of the answer so far' + "`n`n" + $(if ($ans.Trim()) { Get-Tail (Hide-Private $ans) 2000 } else { '(nothing written)' }) + "`n`n" +
          '### last 500 chars of err.txt' + "`n`n" + $(if ($e1.Trim()) { Get-Tail (Hide-Private $e1) 500 } else { '(empty)' }) + "`n"
    try { [IO.File]::WriteAllText((Join-Path $job 'partial.md'), $pt, $U8) } catch { Log ('partial.md write failed ' + $pick + ': ' + $_.Exception.Message) }
    if ($ans.Trim()) {
      try { [IO.File]::WriteAllText(($outFile + '.cut'), $ans, $U8); [IO.File]::WriteAllText($outFile, '', $U8) }
      catch { Log ('move part answer failed ' + $pick + ': ' + $_.Exception.Message) }
    }
    # written LAST, so it is newer than out.txt even when out.txt could not be emptied:
    #   (6) does not put an out.txt that is older than this file.
    try { [IO.File]::WriteAllText($toFile, ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $why + "`r`n"), $U8) }
    catch { Log ('timeout.txt write failed ' + $pick + ': ' + $_.Exception.Message) }
    # w1039 (a): timed out with the network gone -> an outside fall (Measure-Net: up to 45 s)
    $nw = Measure-Net
    if ($nw -match 'fail|not back|no value|not measured') { Soto-Ochi ('timeout and net: ' + $nw + ', ' + $why) }
    $script:outcome = 'timeout'
    Log ('timeout ' + $pick + ' ' + $why + ': kekka not written, left in done' + $(if ($isRetry) { ' (2nd time)' } else { ' (for the retake)' }))
    exit 0
  }
  # w1039 (7): outside fall. exit not 0 / empty answer -> wide words; exit 0 with an answer ->
  #   only the narrow head shapes (a real answer may say "rate limit", "preset", "network").
  $errTxt = ''
  if (Test-Path -LiteralPath $errFile) { try { $errTxt = [IO.File]::ReadAllText($errFile, $U8) } catch { $errTxt = '' } }
  $gotAnswer = ((-not $why) -and $code -eq 0 -and $ans.Trim())
  if ($gotAnswer) { $w7 = Test-SotoHead $ans $errTxt } else { $w7 = Test-Soto $ans $errTxt }
  if ($w7) {
    # w1039b: this out.txt is a failure note, not an answer: move it to out.txt.soto so (6) never
    #   puts it (a gh cut on the kekka PUT of a good answer does not come here: that out.txt stays)
    if ($ans) {
      try { [IO.File]::WriteAllText(($outFile + '.soto'), $ans, $U8); [IO.File]::WriteAllText($outFile, '', $U8) }
      catch {
        Log ('move soto answer failed ' + $pick + ': ' + $_.Exception.Message)
        # w1039c: same mark as a time-out: timeout.txt newer than out.txt -> (6) never puts it
        try { [IO.File]::WriteAllText($toFile, ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' soto ' + $w7 + "`r`n"), $U8) }
        catch { Log ('timeout.txt write failed ' + $pick + ': ' + $_.Exception.Message) }
      }
    }
    # w1039 (b): a usage limit (word of the table AND a limit phrase in out/err) is not counted
    $lim = ($w7 -match '(?i)limit|reset') -and (($ans + "`n" + $errTxt) -match '(?i)usage limit|hit your limit|(session|weekly|5-hour) limit')
    Soto-Ochi ('word "' + $w7 + '" in out/err, ' + $(if ($why) { $why } else { 'exit ' + $code })) -NoCount:$lim }
  if ($why -or $code -ne 0 -or -not $ans.Trim()) {
    if (-not $why) { $why = 'exit ' + $code + $(if (-not $ans.Trim()) { ', empty answer' } else { '' }) }
    $text = $head + $W_OCHITA + ': ' + $why + "`n"
    $script:outcome = 'ochita'; Log ('ochita ' + $pick + ' ' + $why)
  } else {
    Test-Kensan $pick $ans           # w1982: record only (before lock A adds its words)
    $ans = Set-MatsuDake $pick $ans  # w1284 (1): the rest is only to wait -> done (lock A below still looks)
    $jaA = Test-JouA $pick $ans      # w1168 lock A: not pushed to main -> the answer ends in TOCHUU, not OWARI
    if ($jaA) { $ans = $ans.TrimEnd() + "`n`n" + $jaA + "`nMARK: TOCHUU" }
    $text = $head + $W_SUMI + "`n`n" + $ans.TrimEnd() + "`n"
    $script:outcome = 'sumi'; Log ('sumi ' + $pick)
  }
  if (-not (Put-Text ('kekka/' + $pick) $text ('kekka ' + $pick))) { Log ('put-failed ' + $pick) } else { Add-KeptKekka $pick; Hanasu-Matsu $pick; Close-Waku $pick $(if ($script:outcome -eq 'sumi') { $ans } else { '' }) }
} finally {
  # w1039 (3): let go of the lock only while it still holds THIS run's PID (another run may
  #   have taken it over as stale; its lock must stay).
  $mine = ''
  try { $mine = ([IO.File]::ReadAllText($lock)).Trim() } catch { $mine = '' }
  if ($mine -eq [string]$PID) { Remove-Item -LiteralPath $lock -ErrorAction SilentlyContinue }
  elseif ($mine) { Log ('lock left as is (holds pid ' + $mine + ', not mine ' + $PID + ')') }
  Remove-MyMark $script:held   # w1111: the paper's mark goes with this run (only while it holds this PID)
  if ($script:sgb) { try { Exit-Sagyouba $script:sgb } catch { } }   # w1905: the place is free again (its mark only; files stay)
  # w1042 tashi 3-2: how long this whole run took (wall clock and Stopwatch) -> iki/iki-omosa.tsv
  End-Row   # w1042c: + first / smallest free memory, outcome, rests in a row
}
