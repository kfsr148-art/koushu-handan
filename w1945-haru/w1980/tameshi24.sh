#!/bin/bash
# 紙 1980：ireru24.ps1 を写しの家（仮の .claude）で試す（w1945-haru/tameshi23.sh の形）。本物の ~/.claude は読むだけ（写しの元に写す・書かない）。
#   写しの A ＝ 本物の今の二代目の hooks-w1166\*.js の写し（block-wait d25228c2・byou-tasu ada39793・mae-timeout 01441133）。
#   元は GitHub の代わりに -Src（この倉の w1945-haru/w1980/ato/・LF の字）。
#   使い方：bash tameshi24.sh <名…>   名：hairu nidome chigau miru motochigau otosu modoshi2
#     hairu      A に入れる（番号 0）／nidome 同じ家にもう一度（もう入っている・番号 0）
#     chigau     家の block-wait.js（替える物）を一字崩す（何も変えない・番号 1）
#     miru       家の byou-tasu.js（替えない物）を一字崩す（何も変えない・番号 1）
#     motochigau 元の block-wait.js を一字崩す（何も変えない・番号 1）
#     otosu      -Otosu ato（置いた後に崩す → 前の字に戻す・番号 1）／modoshi2 otosu の後にもう一度（入る・番号 0）
set -u
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/../.." && pwd); I=$(cygpath -w "$H/ireru24.ps1")
T=${TAMESHI24_T:-$(mktemp -d)}; mkdir -p "$T"
if [ ! -d "$T/mA" ]; then mkdir -p "$T/mA/hooks-w1166"; cp "$HOME/.claude/hooks-w1166/"*.js "$T/mA/hooks-w1166/"; fi
SRC=$(cygpath -w "$R")
mk() { mkdir -p "$T/$1"; cp -r "$T/mA/." "$T/$1/"; }
sha() { for n in block-wait.js byou-tasu.js mae-timeout.js; do printf '%s ' "$(sha256sum < "$T/$1/hooks-w1166/$n" | cut -c1-8)"; done; }
run() { local d=$1; shift; powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/$d")" -NoKekka "$@" 2>&1 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<tmp>#g"; echo "  -> exit ${PIPESTATUS[0]} ・ 字（block-wait・byou-tasu・mae-timeout）$(sha "$d")・記録の行 $(cat "$T/$d/hooks-w1166/block-wait.log" 2>/dev/null | wc -l)"; }
echo "写しの A：$(sha mA)"
for c in "$@"; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRC" ;;
    nidome) run hairu -Src "$SRC" ;;
    chigau) mk chigau; printf '//' >> "$T/chigau/hooks-w1166/block-wait.js"; run chigau -Src "$SRC" ;;
    miru) mk miru; printf '//' >> "$T/miru/hooks-w1166/byou-tasu.js"; run miru -Src "$SRC" ;;
    motochigau) mk mchi; mkdir -p "$T/srcbad/w1945-haru/w1980/ato"; cp "$H/ato/block-wait.js" "$T/srcbad/w1945-haru/w1980/ato/"; printf '//' >> "$T/srcbad/w1945-haru/w1980/ato/block-wait.js"; run mchi -Src "$(cygpath -w "$T/srcbad")" ;;
    otosu) mk otosu; run otosu -Src "$SRC" -Otosu ato ;;
    modoshi2) run otosu -Src "$SRC" ;;
    *) echo "知らない名：$c" ;;
  esac
done
echo "（仮の所：$T）"
