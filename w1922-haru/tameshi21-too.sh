#!/bin/bash
# 紙 1922：tameshi21-too.ps1 を二回（1 回目＝入れた形の写しの家で偽の紙を一枚・2 回目＝同じ所の続きの回）回して、
#   出を w1922-haru/kekka-too21.txt に足す（local-run.ps1 から切り離して起こす用・前面の 30 秒を越えるため）。
#   使い方：bash tameshi21-too.sh <入れた写しの家（Windows の道）>
H=$(cd "$(dirname "$0")" && pwd); K="$H/kekka-too21.txt"; IE="$1"
P=$(cygpath -w "$H/tameshi21-too.ps1")
o1=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$P" -Ireta "$IE" 2>&1 | iconv -f cp932 -t utf-8 | tr -d '\r')
printf '# tameshi21-too.ps1 -Ireta <ireru21 を入れた写しの家>（%s）\n%s\n' "$(date +%H:%M:%S)" "$o1" >> "$K"
B=$(printf '%s\n' "$o1" | sed -n 's/.*<home>\\AppData\\Local\\Temp\\\(tameshi1922-too-[0-9-]*\).*/\1/p' | tail -1)
if [ -n "$B" ]; then
  o2=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$P" -Ireta "$IE" -Tsuzuki "$(cygpath -w "$TEMP")\\$B" 2>&1 | iconv -f cp932 -t utf-8 | tr -d '\r')
  printf '# 続きの回 -Tsuzuki（%s）\n%s\n' "$(date +%H:%M:%S)" "$o2" >> "$K"
else
  printf '# 続きの回は回していない（1 回目の所が読めなかった）\n' >> "$K"
fi
printf '%s\n%s\n' "$o1" "${o2:-}" | grep -q '^NG' && exit 1
printf '%s\n' "$o1" | grep -q '^OK' || exit 1
exit 0
