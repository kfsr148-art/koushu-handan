#!/bin/bash
# 紙 1912：ireru20.ps1 を写しの家（仮の .claude）で試す。本物の ~/.claude は push-mine.ps1 を写しの元に読むだけ（書かない）。
#   元は GitHub の代わりに -Src（この倉の w1912-haru/ato/・LF の字）。写しの家の A の形は HEAD の w1855-mita/moto の二つ＋本物の push-mine.ps1 の写し。
#   使い方：bash tameshi20.sh <名…>   名：hairu nidome b19 chigau motochigau matsu nijuppun otosu naka modoshi2
#     hairu      A の家に入れる（五つとも後の字・番号 0）
#     nidome     hairu の家にもう一度（「もう入っている」・字は変わらない・番号 0）
#     b19        ireru19 を貼った後の形（1844fac5 / 962854a4）の家に入れる（番号 0）
#     chigau     家の push-mine.ps1 を一字崩す（指紋が違う：何も変えない・番号 1）
#     motochigau 元の ato/nidaime-iki.ps1 を一字崩す（何も変えない・番号 1）
#     matsu      nidaime-slot-3.lock に生きた pid → 4 秒後に死んだ pid（待ってから入れる・番号 0）
#     nijuppun   nidaime-shigoto.lock に生きた pid のまま（-WaitMaxMin 0.1 ＝ 6 秒で入れずに終わる・字は A のまま・番号 1）
#     otosu      -Otosu ato（置いた後に iki を崩す → 三つとも A に戻る・番号 1）
#     naka       -Otosu naka（三つ目を置く所で落とす → 三つとも A に戻る・番号 1）
#     modoshi2   otosu で戻った家にもう一度（前に無かった二つが後の字で残っていても入る・番号 0）
set -u
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/.." && pwd); I=$(cygpath -w "$H/ireru20.ps1")
T=${TAMESHI20_T:-$(mktemp -d)}; mkdir -p "$T"
LK="Local\\tameshi20-$$"
NAMES="nidaime-shigoto.ps1 nidaime-iki.ps1 push-mine.ps1 sagyouba.ps1 omosa-kazoe.js"
if [ ! -d "$T/mA" ]; then
  mkdir -p "$T/mA" "$T/mB"
  for f in nidaime-shigoto.ps1 nidaime-iki.ps1; do git -C "$R" show "HEAD:w1855-mita/moto/$f" > "$T/mA/$f"; git -C "$R" show "HEAD:w1863-karuku/ato/$f" > "$T/mB/$f"; done
  cp "$HOME/.claude/push-mine.ps1" "$T/mA/"; cp "$HOME/.claude/push-mine.ps1" "$T/mB/"
fi
SRC=$(cygpath -w "$R")
mk() { mkdir -p "$T/$1"; cp "$T/${2:-mA}/"* "$T/$1/"; }
sha() { local o=''; for n in $NAMES; do if [ -f "$T/$1/$n" ]; then o="$o$(sha256sum "$T/$1/$n" | cut -c1-8) "; else o="$o(無い) "; fi; done; echo "$o"; }
run() { local d=$1; shift; local s=$(date +%s); powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/$d")" -LockName "$LK" -NoKekka "$@" 2>&1 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<tmp>#g"; local c=${PIPESTATUS[0]}; echo "  -> exit $c ・ $(( $(date +%s) - s )) 秒 ・ 字 $(sha "$d")"; }
LIVE=$(powershell -NoProfile -Command "(Get-Process explorer | Select-Object -First 1).Id" | tr -d '\r')
echo "字の並び：$NAMES"
echo "写しの A：$(sha mA)／ireru19 の後：$(sha mB)"
for c in "$@"; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRC" ;;
    nidome) run hairu -Src "$SRC" ;;
    b19) mk b19 mB; run b19 -Src "$SRC" ;;
    chigau) mk chigau; printf '#' >> "$T/chigau/push-mine.ps1"; run chigau -Src "$SRC" ;;
    motochigau) mk mchi; mkdir -p "$T/srcbad/w1912-haru/ato"; cp "$H/ato/"* "$T/srcbad/w1912-haru/ato/"; printf '#' >> "$T/srcbad/w1912-haru/ato/nidaime-iki.ps1"
           run mchi -Src "$(cygpath -w "$T/srcbad")" ;;
    matsu) mk matsu; printf '%s' "$LIVE" > "$T/matsu/nidaime-slot-3.lock"; ( sleep 4; printf '999999' > "$T/matsu/nidaime-slot-3.lock" ) &
           run matsu -Src "$SRC" -WaitStepSec 1 -WaitMaxMin 1; wait ;;
    nijuppun) mk niju; printf '%s' "$LIVE" > "$T/niju/nidaime-shigoto.lock"; run niju -Src "$SRC" -WaitStepSec 1 -WaitMaxMin 0.1 ;;
    otosu) mk otosu; run otosu -Src "$SRC" -Otosu ato ;;
    naka) mk naka; run naka -Src "$SRC" -Otosu naka ;;
    modoshi2) run otosu -Src "$SRC" ;;
    *) echo "知らない名：$c" ;;
  esac
done
echo "（仮の所：$T）"
