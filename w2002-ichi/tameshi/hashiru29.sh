#!/bin/bash
# 紙 2002：長い試しを手元で切り離して回す包み（local-run.ps1 -Script に渡す）。bash hashiru29.sh <ireru|too> [引数…]
#   ireru：ireru29-tameshi.sh を新しい置き場で全部（出は kekka-ireru29.txt）
#   too  ：tameshi29-too.ps1 を回の名ごとに（出は kekka-too29.txt）。引数は回の名（juuroku・aki・tomari）
W="$(cd "$(dirname "$0")" && pwd)"
K="$1"; shift
TB="$(cygpath -u "$TEMP")"
case "$K" in
  ireru)
    T="$TB/w2002-ireru-$(date +%H%M%S)"
    { echo "# bash ireru29-tameshi.sh <T> （$(date '+%m-%d %H:%M:%S')・置き場の道は <T>）"; bash "$W/ireru29-tameshi.sh" "$T" 2>&1; echo "END rc=$? $(date +%H:%M:%S)"; } > "$W/kekka-ireru29.txt"
    grep -q '^END rc=0' "$W/kekka-ireru29.txt" ;;
  too)
    rc=0
    for g in "$@"; do
      o=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$W/tameshi29-too.ps1")" -Kai "$g" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
      printf '# tameshi29-too.ps1 -Kai %s（%s）\n%s\n' "$g" "$(date +%H:%M:%S)" "$o" >> "$W/kekka-too29.txt"
      printf '%s\n' "$o" | grep -q '^OK' || rc=1
    done
    echo "END rc=$rc $(date +%H:%M:%S)" >> "$W/kekka-too29.txt"
    exit $rc ;;
esac
