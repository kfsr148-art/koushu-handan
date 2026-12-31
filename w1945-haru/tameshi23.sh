#!/bin/bash
# 紙 1945：ireru23.ps1 を写しの家（仮の .claude）で試す（w1930-haru/tameshi22.sh の形）。本物の ~/.claude は読むだけ（写しの元に写す・書かない）。
#   元は GitHub の代わりに -Src（この倉の w1945-haru/ato/・LF の字）。
#   写しの A（ireru20 の後＝ireru21 の前）＝本物の今の二代目の字の写し（12-31 に読んだ字：nidaime-shigoto 7d612090・sagyouba 37d2405b・
#     omosa-kazoe 4aaf50b7・byou-tasu 無い・block-wait 215c4ea5・nidaime-iki ca917696・kumo-set 75ec45ff・push-mine d783397e・mae-timeout 01441133・
#     hataraki-dai.ps1・kami-in.js・hataraki-dai.json 無い）。
#   写しの B（ireru21 の後）＝ A に倉の w1922-haru/ato の五つ。写しの C（ireru22 の後）＝ A に倉の w1930-haru/ato の七つ。
#   使い方：bash tameshi23.sh <名…>   名：hairu nidome ato21 ato22 chigau chigau2 motochigau json w1923 matsu rokujuppun otosu naka modoshi2
#     hairu／nidome／ato21／ato22  A・同じ家にもう一度・B・C に入れる（番号 0・二度目は「もう入っている」）
#     chigau     家の push-mine.ps1（替えない物）を一字崩す（何も変えない・番号 1）
#     chigau2    家の sagyouba.ps1（替える物）を一字崩す（何も変えない・番号 1）
#     motochigau 元の ato/kami-in.js を一字崩す（何も変えない・番号 1）
#     json       家に hataraki-dai.json が在る（二代目には無いはず：何も変えない・番号 1）
#     w1923      家に紙 1923 の kami-in.js と hataraki-dai.ps1（n 8 の字）が在る（受けない：何も変えない・番号 1）
#     matsu      nidaime-slot-12.lock に生きた pid → 4 秒後に死んだ pid（待ってから入れる・番号 0）
#     rokujuppun nidaime-shigoto.lock に生きた pid のまま（-WaitMaxMin 0.1 ＝ 6 秒で入れずに終わる・番号 1）
#     otosu      -Otosu ato（置いた後に shigoto を崩す → 前に在った七つが A に戻る・前に無かった三つは残る・番号 1）
#     naka       -Otosu naka（三つ目を置く所で落とす → A に戻る・番号 1）
#     modoshi2   otosu で戻った家にもう一度（残った三つは後の字なので受けて入る・番号 0）
set -u
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/.." && pwd); I=$(cygpath -w "$H/ireru23.ps1")
T=${TAMESHI23_T:-$(mktemp -d)}; mkdir -p "$T"
LK="Local\\tameshi23-$$"
NAMES="hataraki-dai.ps1 kami-in.js nidaime-iki.ps1 nidaime-shigoto.ps1 sagyouba.ps1 omosa-kazoe.js kumo-set.ps1 hooks-w1166/byou-tasu.js hooks-w1166/block-wait.js push-mine.ps1 hooks-w1166/mae-timeout.js hataraki-dai.json"
if [ ! -d "$T/mA" ]; then
  mkdir -p "$T/mA/hooks-w1166" "$T/mB/hooks-w1166" "$T/mC/hooks-w1166"
  for f in nidaime-shigoto.ps1 sagyouba.ps1 nidaime-iki.ps1 push-mine.ps1 omosa-kazoe.js kumo-set.ps1; do cp "$HOME/.claude/$f" "$T/mA/$f"; done
  cp "$HOME/.claude/hooks-w1166/block-wait.js" "$HOME/.claude/hooks-w1166/mae-timeout.js" "$T/mA/hooks-w1166/"
  cp -r "$T/mA/." "$T/mB/"; cp -r "$T/mA/." "$T/mC/"
  for f in nidaime-shigoto.ps1 sagyouba.ps1 omosa-kazoe.js; do git -C "$R" show "HEAD:w1922-haru/ato/$f" > "$T/mB/$f"; done
  for f in byou-tasu.js block-wait.js; do git -C "$R" show "HEAD:w1922-haru/ato/$f" > "$T/mB/hooks-w1166/$f"; done
  for f in nidaime-shigoto.ps1 sagyouba.ps1 omosa-kazoe.js nidaime-iki.ps1 kumo-set.ps1; do cp "$R/w1930-haru/ato/$f" "$T/mC/$f"; done
  for f in byou-tasu.js block-wait.js; do cp "$R/w1930-haru/ato/$f" "$T/mC/hooks-w1166/$f"; done
fi
SRC=$(cygpath -w "$R")
mk() { mkdir -p "$T/$1"; cp -r "$T/${2:-mA}/." "$T/$1/"; }
sha() { local o=''; for n in $NAMES; do if [ -f "$T/$1/$n" ]; then o="$o$(sha256sum < "$T/$1/$n" | cut -c1-8) "; else o="$o(無い) "; fi; done; echo "$o"; }
run() { local d=$1; shift; local s=$(date +%s); powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/$d")" -LockName "$LK" -NoKekka "$@" 2>&1 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<tmp>#g"; local c=${PIPESTATUS[0]}; echo "  -> exit $c ・ $(( $(date +%s) - s )) 秒 ・ 字 $(sha "$d")"; }
LIVE=$(powershell -NoProfile -Command "(Get-Process explorer | Select-Object -First 1).Id" | tr -d '\r')
echo "字の並び：$NAMES"
echo "写しの A：$(sha mA)／ireru21 の後 B：$(sha mB)／ireru22 の後 C：$(sha mC)"
for c in "$@"; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRC" ;;
    nidome) run hairu -Src "$SRC" ;;
    ato21) mk ato21 mB; run ato21 -Src "$SRC" ;;
    ato22) mk ato22 mC; run ato22 -Src "$SRC" ;;
    chigau) mk chigau; printf '#' >> "$T/chigau/push-mine.ps1"; run chigau -Src "$SRC" ;;
    chigau2) mk chigau2; printf '#' >> "$T/chigau2/sagyouba.ps1"; run chigau2 -Src "$SRC" ;;
    motochigau) mk mchi; mkdir -p "$T/srcbad/w1945-haru/ato"; cp "$H/ato/"* "$T/srcbad/w1945-haru/ato/"; printf '//' >> "$T/srcbad/w1945-haru/ato/kami-in.js"
           run mchi -Src "$(cygpath -w "$T/srcbad")" ;;
    json) mk json; cp "$H/dai-ichidai.json" "$T/json/hataraki-dai.json"; run json -Src "$SRC" ;;
    w1923) mk w1923; tr -d '\r' < "$R/w1923-ichi/ato/kami-in.js" > "$T/w1923/kami-in.js"; tr -d '\r' < "$R/w1923-ichi/ato/hataraki-dai.ps1" > "$T/w1923/hataraki-dai.ps1"; run w1923 -Src "$SRC" ;;
    matsu) mk matsu; printf '%s' "$LIVE" > "$T/matsu/nidaime-slot-12.lock"; ( sleep 4; printf '999999' > "$T/matsu/nidaime-slot-12.lock" ) &
           run matsu -Src "$SRC" -WaitStepSec 1 -WaitMaxMin 1; wait ;;
    rokujuppun) mk roku; printf '%s' "$LIVE" > "$T/roku/nidaime-shigoto.lock"; run roku -Src "$SRC" -WaitStepSec 1 -WaitMaxMin 0.1 ;;
    otosu) mk otosu; run otosu -Src "$SRC" -Otosu ato ;;
    naka) mk naka; run naka -Src "$SRC" -Otosu naka ;;
    modoshi2) run otosu -Src "$SRC" ;;
    *) echo "知らない名：$c" ;;
  esac
done
echo "（仮の所：$T）"
