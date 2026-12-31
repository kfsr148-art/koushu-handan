#!/usr/bin/env bash
# 紙 1993 する事 7：README 7 の貼る一行を、終わりに「-Ie <写しの家> -NoKekka」だけを足して（ほかは一字も変えず GitHub の raw から取って）写しの家で回す。
#   bash ichigyou.sh <commit> <SHA256> <段>   段：hairu（本物の今の字の写しの家を作って貼る）／nidome（同じ家にもう一度）
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
C="$1"; S="$2"; STEP="$3"
T="$(cygpath -u "${TEMP:-/tmp}")/w1993-ichigyou"; mkdir -p "$T"
KEKKA="$REPO/w1993-matome/tameshi/kekka-ichigyou.txt"
RH="$HOME/.claude"
if [ "$STEP" = hairu ]; then
  H="$(mktemp -d "$T/ie-XXXX")"; echo "$H" > "$T/H.path"; mkdir -p "$H/hooks-w1166"
  for n in kensan.js kami-matsu.js reboot-soon.js turn-mark.js hayaku-ban.js heiretsu-check.js idle-wake.js mimawari-w953.js queue-next.js shadow-run.js stop-steps.js tsumari-ban.js push-plan.ps1 kumo-wait.ps1 jam-watch.ps1 nidaime-iki.ps1 nidaime-shigoto.ps1 settings.json push-mine.ps1 kami-in.js hataraki-dai.ps1 hooks-w1166/block-wait.js hooks-w1166/mae-timeout.js hooks-w1166/byou-tasu.js hooks-w1166/heavy-local.js; do
    [ -f "$RH/$n" ] && cp "$RH/$n" "$H/$n"
  done
else
  H="$(cat "$T/H.path")"
fi
HW="$(cygpath -w "$H")"
MD=""; [ "$STEP" = modosu ] && MD=" -Modosu"   # 段 modosu：README の戻し方（-Commit $c の後ろに -Modosu）
LINE="\$c='$C';\$f=\"\$env:TEMP\\ireru26-matome.ps1\";iwr -UseB \"https://raw.githubusercontent.com/kfsr148-art/koushu-handan/\$c/w1993-matome/ireru26.ps1\" -OutF \$f;if((Get-FileHash \$f).Hash-eq'$S'){powershell -NoProfile -ExecutionPolicy Bypass -File \$f -Commit \$c$MD -Ie '$HW' -NoKekka}else{'SHA違い・走らせていない'}"
o=$(timeout 58 powershell -NoProfile -ExecutionPolicy Bypass -Command "$LINE" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r'); code=$?
sn=""; for n in kensan.js kami-matsu.js hooks-w1166/sumi-gate.js hooks-w1166/block-wait.js nidaime-shigoto.ps1 nidaime-iki.ps1 reboot-soon.js settings.json; do [ -f "$H/$n" ] && sn="$sn $n $(sha256sum "$H/$n" | cut -c1-8)" || sn="$sn $n nai"; done
k=$(node "$REPO/w1993-matome/settings-tasu.js" katachi "$HW\\settings.json" 667410bf5151bbe58f8ecd415d29ca101208373d9f80b2b457265575b6ab7479 "$(echo "$HW\\hooks-w1166\\sumi-gate.js" | tr '\\' '/')")
t="$(printf '%s %s（commit %s・SHA256 %s）\n  %s\n  後の字：%s・settings の形 %s\n' "$(date '+%m-%d %H:%M:%S')" "$STEP" "${C:0:9}" "${S:0:8}" "$o" "$sn" "$k")"
wh="$(cygpath -w "$HOME")"; t="${t//"$wh"/\~}"; t="${t//"$HOME"/\~}"; echo "$t"; printf '%s\n' "$t" >> "$KEKKA"
