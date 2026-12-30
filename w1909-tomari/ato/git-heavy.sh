#!/bin/bash
# git-heavy.sh — 枠 713：koushu-handan で多くのファイルを書き替える git（rebase・merge・abort・pull・switch・checkout）を通す包み。
#   使い方：bash ~/.claude/git-heavy.sh [--check-only] [--repo <道>] [--watch <見る道>] -- <git の引数…>
#     例：bash ~/.claude/git-heavy.sh -- rebase -q --autostash origin/main
#   1 待たずに落とす：GIT_ASK_YESNO に「exit 1 だけの台本」を渡す（Windows の git は消せない時に y/n を訊いて止まる。これで訊かずに失敗で返る）。
#   2 前の確かめ：--watch（既定は声の置き場 voice/）を handle64 で見る。
#       掴んでいるのが窓の起こした物（受け口の node＝phone-gate）なら止めて進み、終われば起こし直す（作法55）。
#       それ以外（Defender など）は git を始めず、名前と pid を出して終わる（終了 3）。窓が起こしていない手順は止めない。
#       ＊管理者でない handle64 は SYSTEM の手順（Defender の MsMpEng 等）を見られない。見えない掴みは 1 の即失敗で受ける。
#   3 小分け・裏：3 分を超えそうな物（声の取り込み）は、この包みを local-run.ps1 の台本の中から呼ぶ（窓の前面で回さない・作法40）。
#   終了：0＝git が通った／3＝掴みがあって始めなかった／4＝handle64 が無い／6＝git は裏で続いている（紙 1909・切らない）／それ以外＝git の終了コード。
set -u
REPO='C:/Users/kokoa/Desktop/mahjong/koushu-handan'; WATCH=''; CHECK=0
while [ $# -gt 0 ]; do case "$1" in
  --repo) REPO="$2"; shift 2;; --watch) WATCH="$2"; shift 2;; --check-only) CHECK=1; shift;; --) shift; break;; *) break;; esac; done
[ -n "$WATCH" ] || WATCH="$REPO/voice"
ASK="$HOME/.claude/git-ask-no.sh"; [ -f "$ASK" ] || printf '#!/bin/sh\nexit 1\n' > "$ASK"
export GIT_ASK_YESNO="$ASK"
H=$(ls "$LOCALAPPDATA"/Microsoft/WinGet/Packages/Microsoft.Sysinternals.Handle_*/handle64.exe 2>/dev/null | head -1)
[ -n "$H" ] || { echo "handle64 が無い（winget install Microsoft.Sysinternals.Handle）"; exit 4; }
WIN=$(cygpath -w "$WATCH" 2>/dev/null || echo "$WATCH")
OUT=$("$H" -accepteula -nobanner "$WIN" 2>&1 | tr -d '\r' | grep -E 'pid: *[0-9]+' || true)
GATE_PIDS=''; OTHER=''
while IFS= read -r l; do [ -n "$l" ] || continue
  name=$(echo "$l" | awk '{print $1}'); pid=$(echo "$l" | sed -E 's/.*pid: *([0-9]+).*/\1/')
  cmd=$(powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=$pid').CommandLine" 2>/dev/null | tr -d '\r')
  if [ "$name" = "node.exe" ] && echo "$cmd" | grep -q 'phone-gate'; then GATE_PIDS="$GATE_PIDS $pid"; echo "掴み（窓の起こした受け口）：$name pid $pid"
  else OTHER="$OTHER"$'\n'"$l"; fi
done <<< "$OUT"
if [ -n "$OTHER" ]; then echo "掴み（窓が起こしていない手順・止めない）："; printf "%s\n" "$OTHER" | sed "s/\\\\n/\n/g" | grep -v "^$"; echo "git を始めない"; exit 3; fi
[ "$CHECK" = 1 ] && { echo "掴み無し（受け口 ${GATE_PIDS:-無し}）"; exit 0; }
for p in $GATE_PIDS; do powershell -NoProfile -Command "Stop-Process -Id $p -Confirm:\$false" && echo "受け口を止めた（pid $p・$(date +%H:%M:%S)）"; done
# 紙 1909（案 362）：取り込み・押しの途中は時間で切らない。git は local-run.ps1 と同じ形（PowerShell の Start-Process で
#   git-bash を起こす）で包みから切り離して走らせる＝外の timeout の TERM（印の群れへ送られる）は git に届かない。
#   包み自身も git の間は TERM・INT・HUP を受け流し、git の終わりまで待つ（Bash の道具は一手が終わる時に子を止めるので、
#   包みが先に返ると git も消える＝12-30 の試し。一手が道具の時間切れを越えた時は道具が背後へ回し、そのまま済む）。
#   GH_FG_SEC>0 の時だけ（PowerShell の道具・local-run から呼ぶ時。一手の後も git が生き残るのを試しで見た）その秒で
#   git を止めずに 6 で返す。出し＝記録 <id>.log、終わりの印＝<id>.done（local-run と同じ「OK」／「FAIL rc=N」）。
#   その時の続きは作法40 のとおり kumo-set.ps1 -Workflow local:<その .done> で待ちに載せて手番を閉じる。
#   （node の detached で切り離す案は、窓の一手が終わる時に子と一緒に消えた＝試しで rebase-merge が残った。だから使わない）
RUN_D="${GH_RUN_D:-$HOME/.claude/git-heavy-run}"; mkdir -p "$RUN_D"
RID="$(date +%Y%m%d-%H%M%S)-$$"; LOGF="$RUN_D/$RID.log"; DONEF="$RUN_D/$RID.done"; RUNF="$RUN_D/$RID.sh"
FG="${GH_FG_SEC:-0}"
trap 'echo "外から止めの合図が来たが、取り込み・押しの途中なので受け流した（紙 1909）"' TERM INT HUP
{ printf 'export GIT_ASK_YESNO=%q\n' "$ASK"
  printf 'git -C %q' "$REPO"; printf ' %q' "$@"; printf ' >%q 2>&1; rc=$?\n' "$LOGF"
  printf 'if [ $rc -eq 0 ]; then echo OK; else echo "FAIL rc=$rc"; fi > %q; mv %q %q\n' "$DONEF.tmp" "$DONEF.tmp" "$DONEF"
} > "$RUNF"
WRUN=$(cygpath -m "$RUNF" 2>/dev/null || echo "$RUNF")
GPID=$(powershell -NoProfile -Command "(Start-Process -FilePath 'C:/Program Files/Git/bin/bash.exe' -ArgumentList '\"$WRUN\"' -WindowStyle Hidden -PassThru).Id" | tr -d '\r')
[ -n "$GPID" ] || { echo "git を切り離して起こせなかった（台本 $RUNF）"; exit 127; }
echo "git を切り離して起こした（pid $GPID・記録 $LOGF）"
i=0; while [ ! -f "$DONEF" ] && { [ "$FG" -le 0 ] || [ "$i" -lt "$FG" ]; }; do sleep 1; i=$((i+1)); done
trap - TERM INT HUP
if [ ! -f "$DONEF" ]; then
  echo "git は ${FG} 秒で終わらず、裏で続いている（切らない・pid $GPID）。出し：$LOGF ／ 終わりの印：$DONEF"
  echo "続き：kumo-set.ps1 -State waiting … -Workflow local:$(cygpath -m "$DONEF" 2>/dev/null || echo "$DONEF") で待ちに載せて手番を閉じる（作法40）"
  [ -n "$GATE_PIDS" ] && echo "受け口は止めたまま：start-gate.cmd の輪が起こし直す（輪が無い時は git が済んでから起動の vbs で）"
  exit 6
fi
cat "$LOGF"; d=$(cat "$DONEF"); if [ "$d" = "OK" ]; then rc=0; else rc=$(echo "$d" | sed -E 's/.*rc=([0-9]+).*/\1/'); [ -n "$rc" ] || rc=1; fi
# 受け口は start-gate.cmd の輪が起こし直す。輪が無い時は起動の vbs で起こす（作法55・刻を出す）
if [ -n "$GATE_PIDS" ]; then
  n=$(powershell -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { \$_.CommandLine -match 'phone-gate' }).Count" | tr -d '\r')
  [ "$n" = "0" ] && wscript "C:/Users/kokoa/AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup/MahjongPhoneGateW625.vbs"
  echo "受け口を起こし直した（$(date +%H:%M:%S)）"
fi
exit $rc
