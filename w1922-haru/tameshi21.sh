#!/bin/bash
# 紙 1922：ireru21.ps1 を写しの家（仮の .claude）で試す。本物の ~/.claude は読むだけ（写しの A の元に写す・書かない）。
#   元は GitHub の代わりに -Src（この倉の w1922-haru/ato/・LF の字）。写しの家の A の形＝ireru20 の後の今の二代目：
#   HEAD の w1912-haru/ato の nidaime-shigoto・sagyouba・nidaime-iki・push-mine・omosa-kazoe と、
#   HEAD の w1914-byou/ato/ni の元（本物の hooks-w1166/block-wait.js と mae-timeout.js の写し）。
#   使い方：bash tameshi21.sh <名…>   名：hairu nidome b1914 chigau chigau2 motochigau matsu rokujuppun otosu naka modoshi2
#     hairu      A の家に入れる（五つとも後の字・番号 0）
#     nidome     hairu の家にもう一度（「もう入っている」・字は変わらない・番号 0）
#     b1914      紙 1914 の分だけ先に当てた家（block-wait d0cf1563・byou-tasu・omosa-kazoe 2f18de83）に入れる（番号 0）
#     chigau     家の push-mine.ps1（替えない物）を一字崩す（何も変えない・番号 1）
#     chigau2    家の sagyouba.ps1（替える物）を一字崩す（何も変えない・番号 1）
#     motochigau 元の ato/block-wait.js を一字崩す（何も変えない・番号 1）
#     matsu      nidaime-slot-11.lock に生きた pid → 4 秒後に死んだ pid（待ってから入れる・番号 0）
#     rokujuppun nidaime-shigoto.lock に生きた pid のまま（-WaitMaxMin 0.1 ＝ 6 秒で入れずに終わる・字は A のまま・番号 1）
#     otosu      -Otosu ato（置いた後に shigoto を崩す → 前に在った四つが A に戻る・byou-tasu は残る・番号 1）
#     naka       -Otosu naka（三つ目を置く所で落とす → A に戻る・番号 1）
#     modoshi2   otosu で戻った家にもう一度（残った byou-tasu を前の形として受けて入る・番号 0）
set -u
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/.." && pwd); I=$(cygpath -w "$H/ireru21.ps1")
T=${TAMESHI21_T:-$(mktemp -d)}; mkdir -p "$T"
LK="Local\\tameshi21-$$"
NAMES="nidaime-shigoto.ps1 sagyouba.ps1 omosa-kazoe.js hooks-w1166/byou-tasu.js hooks-w1166/block-wait.js nidaime-iki.ps1 push-mine.ps1 hooks-w1166/mae-timeout.js"
if [ ! -d "$T/mA" ]; then
  mkdir -p "$T/mA/hooks-w1166" "$T/mB/hooks-w1166"
  for f in nidaime-shigoto.ps1 sagyouba.ps1 nidaime-iki.ps1 push-mine.ps1 omosa-kazoe.js; do git -C "$R" show "HEAD:w1912-haru/ato/$f" > "$T/mA/$f"; done
  cp "$HOME/.claude/hooks-w1166/block-wait.js" "$HOME/.claude/hooks-w1166/mae-timeout.js" "$T/mA/hooks-w1166/"
  cp -r "$T/mA/." "$T/mB/"
  git -C "$R" show "HEAD:w1914-byou/ato/ni/block-wait.js" > "$T/mB/hooks-w1166/block-wait.js"
  git -C "$R" show "HEAD:w1914-byou/byou-tasu.js" > "$T/mB/hooks-w1166/byou-tasu.js"
  git -C "$R" show "HEAD:w1914-byou/ato/kazoe/kazoe.js" > "$T/mB/omosa-kazoe.js"
fi
SRC=$(cygpath -w "$R")
mk() { mkdir -p "$T/$1"; cp -r "$T/${2:-mA}/." "$T/$1/"; }
sha() { local o=''; for n in $NAMES; do if [ -f "$T/$1/$n" ]; then o="$o$(sha256sum "$T/$1/$n" | cut -c1-8) "; else o="$o(無い) "; fi; done; echo "$o"; }
run() { local d=$1; shift; local s=$(date +%s); powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/$d")" -LockName "$LK" -NoKekka "$@" 2>&1 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<tmp>#g"; local c=${PIPESTATUS[0]}; echo "  -> exit $c ・ $(( $(date +%s) - s )) 秒 ・ 字 $(sha "$d")"; }
LIVE=$(powershell -NoProfile -Command "(Get-Process explorer | Select-Object -First 1).Id" | tr -d '\r')
echo "字の並び：$NAMES"
echo "写しの A：$(sha mA)／紙 1914 だけ当てた後：$(sha mB)"
for c in "$@"; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRC" ;;
    nidome) run hairu -Src "$SRC" ;;
    b1914) mk b1914 mB; run b1914 -Src "$SRC" ;;
    chigau) mk chigau; printf '#' >> "$T/chigau/push-mine.ps1"; run chigau -Src "$SRC" ;;
    chigau2) mk chigau2; printf '#' >> "$T/chigau2/sagyouba.ps1"; run chigau2 -Src "$SRC" ;;
    motochigau) mk mchi; mkdir -p "$T/srcbad/w1922-haru/ato"; cp "$H/ato/"* "$T/srcbad/w1922-haru/ato/"; printf '//' >> "$T/srcbad/w1922-haru/ato/block-wait.js"
           run mchi -Src "$(cygpath -w "$T/srcbad")" ;;
    matsu) mk matsu; printf '%s' "$LIVE" > "$T/matsu/nidaime-slot-11.lock"; ( sleep 4; printf '999999' > "$T/matsu/nidaime-slot-11.lock" ) &
           run matsu -Src "$SRC" -WaitStepSec 1 -WaitMaxMin 1; wait ;;
    rokujuppun) mk roku; printf '%s' "$LIVE" > "$T/roku/nidaime-shigoto.lock"; run roku -Src "$SRC" -WaitStepSec 1 -WaitMaxMin 0.1 ;;
    otosu) mk otosu; run otosu -Src "$SRC" -Otosu ato ;;
    naka) mk naka; run naka -Src "$SRC" -Otosu naka ;;
    modoshi2) run otosu -Src "$SRC" ;;
    *) echo "知らない名：$c" ;;
  esac
done
echo "（仮の所：$T）"
