#!/usr/bin/env bash
# 紙 1998 する事 5：README の貼る一行を、終わりに「-Ie <写しの家> -NoKekka」だけを足して（ほかは一字も変えず GitHub の raw から取って）写しの家で回す。
#   w1993-matome/tameshi/ichigyou.sh と同じ作り。本物の ~/.claude は写しの元として読むだけ。
#   bash ichigyou27.sh <commit> <SHA256> <段>   段：hairu（本物の今の字の写しの家を作って貼る）／nidome（同じ家にもう一度）／modosu（戻し方）
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
C="$1"; S="$2"; STEP="$3"
T="$(cygpath -u "${TEMP:-/tmp}")/w1998-ichigyou"; mkdir -p "$T"
KEKKA="$REPO/w1998-matome/tameshi/kekka-ichigyou27.txt"
RH="$HOME/.claude"
NAMES="hooks-w1166/kugiri.js hooks-w1811/kai/lib/shouko.js hooks-w1811/151/completion-hook.py hooks-w1166/butsukari.js hooks-w1166/block-wait.js hooks-w1166/kan-no-shiri.js"
MIRU="hooks-w1166/mae-timeout.js hooks-w1166/byou-tasu.js hooks-w1166/heavy-local.js hooks-w1166/tome-kiroku.js hooks-w1811/issho.js"
if [ "$STEP" = hairu ]; then
  H="$(mktemp -d "$T/ie-XXXX")"; echo "$H" > "$T/H.path"
  for n in $NAMES $MIRU settings.json; do if [ -f "$RH/$n" ]; then mkdir -p "$H/$(dirname "$n")"; cp "$RH/$n" "$H/$n"; fi; done
else
  H="$(cat "$T/H.path")"
fi
HW="$(cygpath -w "$H")"
MD=""; [ "$STEP" = modosu ] && MD=" -Modosu"   # 段 modosu：README の戻し方（-Commit $c の後ろに -Modosu）
LINE="\$c='$C';\$f=\"\$env:TEMP\\ireru27-matome.ps1\";iwr -UseB \"https://raw.githubusercontent.com/kfsr148-art/koushu-handan/\$c/w1998-matome/ireru27.ps1\" -OutF \$f;if((Get-FileHash \$f).Hash-eq'$S'){powershell -NoProfile -ExecutionPolicy Bypass -File \$f -Commit \$c$MD -Ie '$HW' -NoKekka}else{'SHA違い・走らせていない'}"
o=$(timeout 50 powershell -NoProfile -ExecutionPolicy Bypass -Command "$LINE" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
sn=""; for n in $NAMES settings.json; do [ -f "$H/$n" ] && sn="$sn $(basename $n) $(sha256sum "$H/$n" | cut -c1-8)" || sn="$sn $(basename $n) nai"; done
t="$(printf '%s %s（commit %s・SHA256 %s）\n  %s\n  後の字：%s（本物の settings.json %s）\n' "$(date '+%m-%d %H:%M:%S')" "$STEP" "${C:0:9}" "${S:0:8}" "$o" "$sn" "$(sha256sum "$RH/settings.json" | cut -c1-8)")"
wh="$(cygpath -w "$HOME")"; t="${t//"$wh"/\~}"; t="${t//"$HOME"/\~}"; echo "$t"; printf '%s\n' "$t" >> "$KEKKA"
