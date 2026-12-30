#!/bin/bash
# 紙 1930：ireru22.ps1 を写しの家（仮の .claude）で試す。本物の ~/.claude は読むだけ（写しの元に写す・書かない）。
#   元は GitHub の代わりに -Src（この倉の w1930-haru/ato/・LF の字）。
#   写しの A（ireru21 の前）＝本物の今の二代目の九つの写し（12-30 22:4x に読んだ字：nidaime-shigoto 7d612090・sagyouba 37d2405b・
#     omosa-kazoe 4aaf50b7・byou-tasu 無い・block-wait 215c4ea5・nidaime-iki ca917696・kumo-set 75ec45ff・push-mine d783397e・mae-timeout 01441133）。
#   写しの B（ireru21 の後）＝ A に倉の w1922-haru/ato の五つを置いた物。
#   使い方：bash tameshi22.sh <名…>   名：hairu nidome ato21 k1927 chigau chigau2 motochigau matsu rokujuppun otosu naka modoshi2
#     hairu      A の家に入れる（七つとも後の字・番号 0）
#     nidome     hairu の家にもう一度（「もう入っている」・字は変わらない・番号 0）
#     ato21      B（ireru21 が入った後）の家に入れる（番号 0）
#     k1927      A の kumo-set.ps1 を紙 1927 の一行で入れた字（作業場の CRLF の写し 037e65ed）にした家に入れる（番号 0）
#     chigau     家の push-mine.ps1（替えない物）を一字崩す（何も変えない・番号 1）
#     chigau2    家の sagyouba.ps1（替える物）を一字崩す（何も変えない・番号 1）
#     motochigau 元の ato/block-wait.js を一字崩す（何も変えない・番号 1）
#     matsu      nidaime-slot-11.lock に生きた pid → 4 秒後に死んだ pid（待ってから入れる・番号 0）
#     rokujuppun nidaime-shigoto.lock に生きた pid のまま（-WaitMaxMin 0.1 ＝ 6 秒で入れずに終わる・字は A のまま・番号 1）
#     otosu      -Otosu ato（置いた後に shigoto を崩す → 前に在った六つが A に戻る・byou-tasu は残る・番号 1）
#     naka       -Otosu naka（三つ目を置く所で落とす → A に戻る・番号 1）
#     modoshi2   otosu で戻った家にもう一度（残った byou-tasu を受けて入る・番号 0）
set -u
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/.." && pwd); I=$(cygpath -w "$H/ireru22.ps1")
T=${TAMESHI22_T:-$(mktemp -d)}; mkdir -p "$T"
LK="Local\\tameshi22-$$"
NAMES="nidaime-iki.ps1 nidaime-shigoto.ps1 sagyouba.ps1 omosa-kazoe.js kumo-set.ps1 hooks-w1166/byou-tasu.js hooks-w1166/block-wait.js push-mine.ps1 hooks-w1166/mae-timeout.js"
if [ ! -d "$T/mA" ]; then
  mkdir -p "$T/mA/hooks-w1166" "$T/mB/hooks-w1166"
  for f in nidaime-shigoto.ps1 sagyouba.ps1 nidaime-iki.ps1 push-mine.ps1 omosa-kazoe.js kumo-set.ps1; do cp "$HOME/.claude/$f" "$T/mA/$f"; done
  cp "$HOME/.claude/hooks-w1166/block-wait.js" "$HOME/.claude/hooks-w1166/mae-timeout.js" "$T/mA/hooks-w1166/"
  cp -r "$T/mA/." "$T/mB/"
  for f in nidaime-shigoto.ps1 sagyouba.ps1 omosa-kazoe.js; do git -C "$R" show "HEAD:w1922-haru/ato/$f" > "$T/mB/$f"; done
  for f in byou-tasu.js block-wait.js; do git -C "$R" show "HEAD:w1922-haru/ato/$f" > "$T/mB/hooks-w1166/$f"; done
fi
SRC=$(cygpath -w "$R")
mk() { mkdir -p "$T/$1"; cp -r "$T/${2:-mA}/." "$T/$1/"; }
sha() { local o=''; for n in $NAMES; do if [ -f "$T/$1/$n" ]; then o="$o$(sha256sum < "$T/$1/$n" | cut -c1-8) "; else o="$o(無い) "; fi; done; echo "$o"; }
run() { local d=$1; shift; local s=$(date +%s); powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/$d")" -LockName "$LK" -NoKekka "$@" 2>&1 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<tmp>#g"; local c=${PIPESTATUS[0]}; echo "  -> exit $c ・ $(( $(date +%s) - s )) 秒 ・ 字 $(sha "$d")"; }
LIVE=$(powershell -NoProfile -Command "(Get-Process explorer | Select-Object -First 1).Id" | tr -d '\r')
echo "字の並び：$NAMES"
echo "写しの A：$(sha mA)／ireru21 の後 B：$(sha mB)"
for c in "$@"; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRC" ;;
    nidome) run hairu -Src "$SRC" ;;
    ato21) mk ato21 mB; run ato21 -Src "$SRC" ;;
    k1927) mk k1927; git -C "$R" show "HEAD:w1927-daicho/kumo-set.ps1" | sed 's/$/\r/' > "$T/k1927/kumo-set.ps1"; echo "  kumo-set を $(sha256sum < "$T/k1927/kumo-set.ps1" | cut -c1-8) にした"; run k1927 -Src "$SRC" ;;
    chigau) mk chigau; printf '#' >> "$T/chigau/push-mine.ps1"; run chigau -Src "$SRC" ;;
    chigau2) mk chigau2; printf '#' >> "$T/chigau2/sagyouba.ps1"; run chigau2 -Src "$SRC" ;;
    motochigau) mk mchi; mkdir -p "$T/srcbad/w1930-haru/ato"; cp "$H/ato/"* "$T/srcbad/w1930-haru/ato/"; printf '//' >> "$T/srcbad/w1930-haru/ato/block-wait.js"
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
