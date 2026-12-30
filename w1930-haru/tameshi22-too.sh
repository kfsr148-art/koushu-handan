#!/bin/bash
# 紙 1930：tameshi22-too.ps1 を二回（どちらも 12 枚同時・新しい仮の所）回して、出を w1930-haru/kekka-too22.txt に足す
#   （切り離して起こす用・前面の 30 秒を越えるため）。
#   使い方：bash tameshi22-too.sh [<ireru22 を入れた写しの家（Windows の道）>]（無ければ env W1930_IE、それも無ければ tameshi22.sh hairu の家 %TEMP%\w1930-ie\hairu）
H=$(cd "$(dirname "$0")" && pwd); K="$H/kekka-too22.txt"; IE="${1:-${W1930_IE:-$(cygpath -w "$TEMP")\\w1930-ie\\hairu}}"
P=$(cygpath -w "$H/tameshi22-too.ps1")
rc=0
for k in 1 2; do
  o=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$P" -Ireta "$IE" -Kami 12 2>&1 | iconv -f cp932 -t utf-8 | tr -d '\r')
  printf '# tameshi22-too.ps1 -Ireta <ireru22 を入れた写しの家> -Kami 12 ・%s 回目（%s）\n%s\n' "$k" "$(date +%H:%M:%S)" "$o" >> "$K"
  printf '%s\n' "$o" | grep -q '^OK' || rc=1
done
exit $rc
