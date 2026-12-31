#!/usr/bin/env bash
# 紙 1998 する事 4：ireru27 で入れた後の写しの家（%TEMP%）で、前の紙の組と働きを一つずつ流す。一回に一つの段（前面の一手を短くするため）。
#   使うのは写しの家に入った字だけ（本物の ~/.claude は写しの元として読むだけ）。前の紙の試しの台本は、元の字の置き場（$SRC＝git の字を出した所）から
#   一時の木（$R）へ写し、その木の ato/ を写しの家に入った字に替えて回す（前の台本の「後」＝入った字）。os.homedir() は USERPROFILE で写しの家の上に向ける。
#   bash ichimai27.sh <段> [元の字の置き場]
#   段：ie（写しの家を作り ireru27 で入れ、一時の木を作る）／kumi92 <組…>（nagasu-1992 kumi：41・1992・1996）／stop（7 回：#150・#151・#154）／
#       kumi94 <組…>（nagasu-1994 kumi：kumi-1994・41・1992・1996・1828）／jikkou／byou（60 秒に縮む）／sumi（sumi-gate）／kensan／matsu（kami-matsu）／
#       onaji94・onaji92 <束>／doji-matsu・doji-kensan・doji-sumi-setup・doji-sumi-1・doji-sumi-2（12 人同時で二回）／hayasa（一手番で増える秒）
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
T="$(cygpath -u "${TEMP:-/tmp}")/w1998-ichimai"; mkdir -p "$T"
SRC="${SRC:-$(cygpath -u "${TEMP:-/tmp}")/w1998/src}"
HERE="$REPO/w1998-matome/tameshi"
KEKKA="$HERE/kekka-ichimai27.txt"
RH="$HOME/.claude"
STEP="$1"; shift
say() { local t="$1"; local wh; wh="$(cygpath -w "$HOME")"; t="${t//"$wh"/\~}"; t="${t//"$HOME"/\~}"; echo "$t"; printf '%s\n' "$t" >> "$KEKKA"; }
H="$(cat "$T/H.path" 2>/dev/null)"; R="$(cat "$T/R.path" 2>/dev/null)"
HW="$(cygpath -w "${H:-x}")"; C="${H:-x}/.claude"; CW="$(cygpath -w "$C")"
uh() { USERPROFILE="$HW" HOME="$H" "$@"; }   # os.homedir() を写しの家の上へ
sh8() { if [ -f "$1" ]; then sha256sum "$1" | cut -c1-8; else echo nai; fi; }
case "$STEP" in
  ie)
    H="$(mktemp -d "$T/home-XXXX")"; echo "$H" > "$T/H.path"; C="$H/.claude"; mkdir -p "$C"
    cp -r "$RH/hooks-w1166" "$RH/hooks-w1811" "$C/"
    for n in settings.json kensan.js kami-matsu.js nidaime-shigoto.ps1; do [ -f "$RH/$n" ] && cp "$RH/$n" "$C/$n"; done
    o=$(timeout 45 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1998-matome/ireru27.ps1")" -Src "$(cygpath -w "$REPO")" -Ie "$(cygpath -w "$C")" -NoKekka -LockName "Local\\w1998-ichimai-$$" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
    R="$(mktemp -d "$T/r-XXXX")"; echo "$R" > "$T/R.path"
    cp -r "$SRC/w1985-kugiri" "$SRC/w1994-touroku" "$SRC/w1828" "$R/"
    for n in kugiri.js block-wait.js butsukari.js; do cp "$C/hooks-w1166/$n" "$R/w1985-kugiri/ato/$n"; done
    cp "$C/hooks-w1811/kai/lib/shouko.js" "$R/w1985-kugiri/ato/kai/lib/shouko.js"; cp "$C/hooks-w1811/151/completion-hook.py" "$R/w1985-kugiri/ato/151/completion-hook.py"
    for n in block-wait.js kan-no-shiri.js; do cp "$C/hooks-w1166/$n" "$R/w1994-touroku/ato/$n"; done
    s=""; for n in hooks-w1166/kugiri.js hooks-w1811/kai/lib/shouko.js hooks-w1811/151/completion-hook.py hooks-w1166/butsukari.js hooks-w1166/block-wait.js hooks-w1166/kan-no-shiri.js settings.json; do s="$s $(basename $n) $(sh8 "$C/$n")"; done
    say "$(printf '%s ie：写しの家に入れる\n  %s\n  入った字：%s（settings.json は本物と同じ %s）\n  一時の木の ato/ は入った字に替えた\n' "$(date '+%m-%d %H:%M:%S')" "$o" "$s" "$(sh8 "$RH/settings.json")")"
    [[ "$o" == *"入れた（六つとも後の字"* ]] ;;
  kumi92)
    o=$(uh timeout 50 node "$(cygpath -w "$R/w1985-kugiri/tameshi/nagasu-1992.js")" kumi "$@" 2>&1)
    f="$R/w1985-kugiri/tameshi/kekka-kumi-$(IFS=_; echo "$*").md"; [ -f "$f" ] && cp "$f" "$HERE/kekka-kumi92-$(IFS=_; echo "$*").md"
    say "$(printf '%s kumi92 %s（nagasu-1992・後＝入った block-wait %s・kugiri %s・butsukari %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$*" "$(sh8 "$C/hooks-w1166/block-wait.js")" "$(sh8 "$C/hooks-w1166/kugiri.js")" "$(sh8 "$C/hooks-w1166/butsukari.js")" "$(echo "$o" | sed 's/^/  /')")" ;;
  stop)
    o1=$(uh timeout 25 node "$(cygpath -w "$R/w1985-kugiri/tameshi/tome-stop.js")" 2>&1)
    o2=$(uh timeout 25 python "$(cygpath -w "$R/w1985-kugiri/tameshi/tome-151.py")" 2>&1)
    say "$(printf '%s stop（#150 入った shouko %s・#151 入った completion-hook %s）\n%s\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/hooks-w1811/kai/lib/shouko.js")" "$(sh8 "$C/hooks-w1811/151/completion-hook.py")" "$(echo "$o1" | tail -8 | sed 's/^/  /')" "$(echo "$o2" | tail -8 | sed 's/^/  /')")" ;;
  kumi94)
    o=$(uh timeout 50 node "$(cygpath -w "$R/w1994-touroku/tameshi/nagasu-1994.js")" kumi "$@" 2>&1)
    f="$R/w1994-touroku/tameshi/kekka-kumi-$(IFS=-; echo "$*").md"; [ -f "$f" ] && cp "$f" "$HERE/kekka-kumi94-$(IFS=-; echo "$*").md"
    say "$(printf '%s kumi94 %s（nagasu-1994・後＝入った block-wait %s・kan-no-shiri %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$*" "$(sh8 "$C/hooks-w1166/block-wait.js")" "$(sh8 "$C/hooks-w1166/kan-no-shiri.js")" "$(echo "$o" | sed 's/^/  /')")" ;;
  kumi94t)   # kumi94t <組の名> <i/n>：組を n 束に分けた i 番目（taba27.js が束の木を作る・台本と字は同じ）
    nf="$(node "$(cygpath -w "$HERE/taba27.js")" "$(cygpath -w "$R")" "$1" "$2")"
    o=$(uh timeout 50 node "$nf" kumi "$1" 2>&1)
    f="$(dirname "$(cygpath -u "$nf")")/kekka-kumi-$1.md"; [ -f "$f" ] && cp "$f" "$HERE/kekka-kumi94-$1-taba$(echo "$2" | tr '/' 'o').md"
    say "$(printf '%s kumi94t %s 束 %s（nagasu-1994・後＝入った block-wait %s・kan-no-shiri %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$1" "$2" "$(sh8 "$C/hooks-w1166/block-wait.js")" "$(sh8 "$C/hooks-w1166/kan-no-shiri.js")" "$(echo "$o" | sed 's/^/  /')")" ;;
  jikkou)
    o=$(uh timeout 50 node "$(cygpath -w "$R/w1994-touroku/tameshi/nagasu-1994.js")" jikkou 2>&1)
    say "$(printf '%s jikkou（bash の $?・入った block-wait）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(echo "$o" | sed 's/^/  /')")" ;;
  onaji94)
    o=$(uh timeout 50 node "$(cygpath -w "$R/w1994-touroku/tameshi/nagasu-1994.js")" onaji 12 2 2>&1)
    say "$(printf '%s onaji94（12 人同時 × 2 回・待ちの登録・入った block-wait）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(echo "$o" | sed 's/^/  /')")" ;;
  onaji92)
    o=$(uh timeout 50 node "$(cygpath -w "$R/w1985-kugiri/tameshi/nagasu-1992.js")" onaji 12 2 --taba "$1" 2>&1)
    say "$(printf '%s onaji92 束 %s（12 人同時 × 2 回・入った block-wait と kugiri）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$1" "$(echo "$o" | sed 's/^/  /')")" ;;
  byou)
    K="$(mktemp -d "$T/kabe-XXXX")"; L="$C/hooks-w1166/block-wait.log"; n0=$( [ -f "$L" ] && wc -l < "$L" || echo 0 )
    j='{"session_id":"w1998-ichimai","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"node tools/kazoe.js","timeout":120000,"description":"x"}}'
    o=$(echo "$j" | W1806_KABE_DIR="$(cygpath -w "$K")" node "$(cygpath -w "$C/hooks-w1166/block-wait.js")"; echo "code=$?")
    j2='{"session_id":"w1998-ichimai","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"git commit -m x","timeout":120000}}'
    o2=$(echo "$j2" | W1806_KABE_DIR="$(cygpath -w "$K")" node "$(cygpath -w "$C/hooks-w1166/block-wait.js")" 2>/dev/null; echo "code=$?")
    say "$(printf '%s byou：道具の時間切れ 120 秒の一手（入った block-wait %s）\n  node tools/kazoe.js → %s\n  git commit -m x → %s\n  写しの家の block-wait.log に足された行：\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/hooks-w1166/block-wait.js")" "$(echo "$o" | tr '\n' ' ' | cut -c1-400)" "$(echo "$o2" | tr '\n' ' ')" "$(tail -n +$((n0+1)) "$L" | sed 's/^/    /')")"
    echo "$o" | grep -q '"timeout":60000' && echo "$o" | grep -q 'code=0' && echo "$o2" | grep -q 'code=2' && tail -n +$((n0+1)) "$L" | grep -q '縮めた' ;;
  sumi)
    gp="$(cygpath -w "$C/hooks-w1166/sumi-gate.js" | tr '\\' '/')"
    o=$(SUMI_GATE="$gp" SUMI_PARTS=a timeout 50 node "$(cygpath -w "$SRC/w1981-sumi/tameshi/test-sumi-gate.js")" 2>&1)
    say "$(printf '%s sumi：済んだと終わろうとする（写しの家の sumi-gate.js %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/hooks-w1166/sumi-gate.js")" "$(echo "$o" | grep -v '^SUMI_HOME' | sed 's/^/  /')")"
    echo "$o" | grep -q '^OK 2 落ちる時' && ! echo "$o" | grep -q '^NG' ;;
  kensan)
    K2="$(mktemp -d "$T/root-XXXX")"; cp "$C/kensan.js" "$K2/"
    o=$(timeout 50 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$SRC/w1982-kensan/tameshi/tameshi-shigoto.ps1")" -Shigoto "$CW\\nidaime-shigoto.ps1" -Root "$(cygpath -w "$K2")" -Clone "$(cygpath -w "$REPO")" -Kumi "$(cygpath -w "$SRC/w1982-kensan/tameshi/kumi")" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
    kl=$(cat "$K2"/iki/kensan.jsonl 2>/dev/null | wc -l)
    say "$(printf '%s kensan：返りの証拠の一行を走らせ直して記録（写しの家の shigoto %s の Test-Kensan と kensan.js %s）\n%s\n  kensan.jsonl の行 %s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/nidaime-shigoto.ps1")" "$(sh8 "$C/kensan.js")" "$(echo "$o" | grep -v '^Just before\|^When you hand' | sed -n '/--- 秒/,/--- rulesKensan/p' | sed 's/^/  /')" "$kl")"
    echo "$o" | grep -q '"au"' ;;
  matsu)
    o=$(timeout 50 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$SRC/w1984-matsu/tameshi/tameshi26-ps.ps1")" -Shigoto "$CW\\nidaime-shigoto.ps1" -Km "$CW\\kami-matsu.js" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
    say "$(printf '%s matsu：紙の頭（写しの家の shigoto %s と kami-matsu %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/nidaime-shigoto.ps1")" "$(sh8 "$C/kami-matsu.js")" "$(echo "$o" | sed 's/^/  /')")"
    ! echo "$o" | grep -q '^NG' && echo "$o" | grep -q 'all ok' ;;
  doji-matsu)  o=$(timeout 50 node "$(cygpath -w "$SRC/w1984-matsu/tameshi/tameshi26.js")" "$CW\\kami-matsu.js" 2>&1); say "$(printf '%s doji-matsu（kami-matsu.js %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/kami-matsu.js")" "$(echo "$o" | grep -i 'dou\|all ok\|^NG' | sed 's/^/  /')")"; ! echo "$o" | grep -q '^NG' && echo "$o" | grep -q 'dou round 2' ;;
  doji-kensan) O="$(mktemp -d "$T/oki-XXXX")"; o=$(timeout 50 node "$(cygpath -w "$SRC/w1982-kensan/tameshi/doji12.js")" "$CW\\kensan.js" "$(cygpath -w "$REPO")" "$(cygpath -w "$O")" "$(cygpath -w "$SRC/w1982-kensan/tameshi/kumi")" 2>&1); say "$(printf '%s doji-kensan（kensan.js %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/kensan.js")" "$(echo "$o" | sed 's/^/  /')")" ;;
  doji-sumi-setup) G="$(cygpath -w "$C/hooks-w1166/sumi-gate.js")"; o=$(SUMI_GATE="$G" timeout 50 node "$(cygpath -w "$SRC/w1981-sumi/tameshi/doji12.js")" setup 2>&1 | grep -v '^warning'); echo "$o" | grep '^DOJI_HOME=' | cut -d= -f2- > "$T/DOJI.path"; say "$(printf '%s doji-sumi-setup（sumi-gate.js %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sh8 "$C/hooks-w1166/sumi-gate.js")" "$(echo "$o" | sed 's/^/  /')")" ;;
  doji-sumi-1|doji-sumi-2) k="${STEP#doji-sumi-}"; G="$(cygpath -w "$C/hooks-w1166/sumi-gate.js")"; o=$(DOJI_HOME="$(cat "$T/DOJI.path")" SUMI_GATE="$G" timeout 50 node "$(cygpath -w "$SRC/w1981-sumi/tameshi/doji12.js")" run "$k" 2>&1 | grep -v '^warning'); say "$(printf '%s doji-sumi 回 %s\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$k" "$(echo "$o" | sed 's/^/  /')")" ;;
  hayasa)
    o=$(uh timeout 50 node "$(cygpath -w "$HERE/hayasa27.js")" "$(cygpath -w "$C")" "$(cygpath -w "$RH")" 2>&1)
    say "$(printf '%s hayasa：一手番で増える秒（同じ組を前＝本物の今の字の写し・後＝入った字の block-wait と kan-no-shiri に流す）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(echo "$o" | sed 's/^/  /')")" ;;
  *) echo "段が無い：$STEP"; exit 2 ;;
esac
