#!/bin/bash
# 紙 2001：juuroku28.js を手元の長い走りとして回す包み（local-run.ps1 -Script に渡す）。bash hashiru28.sh <置き場> <回>
#   置き場と回は、包みの名（hashiru28-<回>.sh の写し）からでなく引数で受ける。引数が無い時は下の既定。
W="$(cd "$(dirname "$0")" && pwd)"
T="${1:-C:/Users/kokoa/AppData/Local/Temp/w2001-juuroku}"
K="${2:-zenbu}"
node "$W/juuroku28.js" "$T" "$K"
