#!/bin/bash
# (hakari-tanomi.txt の <home> は走らせた時の本物の家の道。置き場には名を書かないので伏せてある)
# run.sh <mae|ato> <prompt> <out>   mae = 今の起こし方 / ato = 1863 の旗
cd "$(dirname "$0")/job"
H="$(cygpath -w "$USERPROFILE")\Desktop\mahjong\koushu-handan"
if [ "$1" = ato ]; then
  ENABLE_CLAUDEAI_MCP_SERVERS=false CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1 timeout 52 "$USERPROFILE/.local/bin/claude.exe" -p --permission-mode auto --output-format stream-json --verbose --add-dir "$H" --strict-mcp-config --settings ../karuku.json < "../$2" > "../$3.jsonl" 2> "../$3.err"
else
  CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1 timeout 52 "$USERPROFILE/.local/bin/claude.exe" -p --permission-mode auto --output-format stream-json --verbose --add-dir "$H" < "../$2" > "../$3.jsonl" 2> "../$3.err"
fi
echo rc=$?
