#!/bin/bash
# 紙 1874：tameshi19-too.ps1 を切り離して走らせる包み（偽の紙 10 枚は 1 枚 25 秒ほどかかり前面の 55 秒に収まらないので local-run.ps1 から呼ぶ）。
#   使い方：bash tameshi19-too.sh [入れた写しの家（既定は tameshi19.sh hairu の家 %TEMP%\tameshi19-a\hairu）] [Nemuru]
H=$(cd "$(dirname "$0")" && pwd)
D=${1:-$(cygpath -w "$TEMP")\\tameshi19-a\\hairu}
powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$H/tameshi19-too.ps1")" -Ireta "$D" -Nemuru "${2:-8}" 2>&1 | tr -d '\r'
exit ${PIPESTATUS[0]}
