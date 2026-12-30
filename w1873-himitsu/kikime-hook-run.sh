#!/bin/bash
# 紙 1873：kikime-hook.js make で作ったフォルダ一つで claude -p を一回走らせる。usage: kikime-hook-run.sh <名>
# w1839/kikime-run.sh と同じ形（--setting-sources project・--strict-mcp-config・許しは Read Glob Grep だけ）。
T="${W1873_TMP:-$LOCALAPPDATA/Temp/w1873-k07}"; D="$T/$1"
[ -d "$D/shi" ] || { echo "no $1"; exit 9; }
cd "$D/shi" || exit 9
timeout 50 claude -p "$(cat "$D/prompt.txt")" --model "${W1873_MODEL:-sonnet}" --setting-sources project --strict-mcp-config \
  --permission-mode default --tools "Read,Glob,Grep" --allowedTools Read Glob Grep --output-format json \
  < /dev/null > "$D/out.json" 2> "$D/err.txt"
echo "exit=$?" >> "$D/err.txt"
