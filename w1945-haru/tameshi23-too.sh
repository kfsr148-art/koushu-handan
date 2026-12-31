#!/bin/bash
# 紙 1945：tameshi/tameshi23-too.ps1 を二回（どちらも二代目 12 人＋一代目 4 人・新しい仮の所）回して、出を w1945-haru/kekka-too23.txt に足す
#   （切り離して起こす用・前面の 30 秒を越えるため）。使い方：bash tameshi23-too.sh <ireru23 を入れた写しの家（Windows の道）> [回の数（既定 2）]
H=$(cd "$(dirname "$0")" && pwd); K="$H/kekka-too23.txt"; IE="$1"
P=$(cygpath -w "$H/tameshi/tameshi23-too.ps1")
rc=0
for k in $(seq 1 ${2:-2}); do
  o=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$P" -Ireta "$IE" -Kami 16 -RunMax 420 2>&1 | iconv -f cp932 -t utf-8 | tr -d '\r')
  printf '# tameshi23-too.ps1 -Ireta <ireru23 を入れた写しの家> -Kami 16 -RunMax 420 ・%s 回目（%s）\n%s\n' "$k" "$(date +%H:%M:%S)" "$o" >> "$K"
  printf '%s\n' "$o" | grep -q '^OK' || rc=1
done
echo "END rc=$rc $(date +%H:%M:%S)" >> "$K"
exit $rc
