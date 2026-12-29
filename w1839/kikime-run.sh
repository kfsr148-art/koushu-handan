#!/bin/bash
# 紙 1839：使い捨てのフォルダ一つで claude -p を一回走らせる。usage: kikime-run.sh <名>
# 本物の settings（user）は読ませない（--setting-sources project・--strict-mcp-config）。許しは meta の allow/deny だけ。
T="${W1839_TMP:-$LOCALAPPDATA/Temp/w1839}"; N="$1"; D="$T/shi/$N"; M="$T/meta/$N"
[ -d "$D" ] && [ -d "$M" ] || { echo "no $N"; exit 9; }
mkdir -p "$T/out"
mapfile -t A < "$M/allow.txt"; mapfile -t X < "$M/deny.txt"
XA=(); [ ${#X[@]} -gt 0 ] && [ -n "${X[0]}" ] && XA=(--disallowedTools "${X[@]}")
cd "$D" || exit 9
timeout 50 claude -p "$(cat "$M/prompt.txt")" --model "${W1839_MODEL:-sonnet}" --setting-sources project --strict-mcp-config \
  --permission-mode default --tools "$(cat "$M/tools.txt")" --allowedTools "${A[@]}" "${XA[@]}" --output-format json \
  < /dev/null > "$T/out/$N.json" 2> "$T/out/$N.err"
echo "exit=$?" >> "$T/out/$N.err"
