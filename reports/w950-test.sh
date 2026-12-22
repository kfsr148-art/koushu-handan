#!/bin/bash
# 枠 950 の作り値の試し（回し直せるように残す）。偽の置き場で門（~/.claude/turn-mark.js）と段の台帳（job-sync.js の写し）を回す。本物の記録には書かない。
#   使い方：bash reports/w950-test.sh > reports/w950-test.txt
T=$(mktemp -d -p "$TEMP" koushu-w950-XXXX); W=$(cygpath -m "$T"); now=$(date +%s)
cp ~/.claude/*.js "$T/" 2>/dev/null
for i in 1 2 3 4 5 6 7; do printf '2026-12-22 13:00:00\t999\t拾い集め\tsonnet\thataraki-1\tfake%s\tlow\n' $i >> $T/agent-model.tsv; done
: > $T/subagents.jsonl
call(){ printf '{"tool_name":"Agent","tool_input":{"subagent_type":"%s","model":"%s","effort":"%s","prompt":"段の種：%s\\nfake","description":"t"}}' "$5" "$2" "$3" "$1" | TM_GATE_DIR=$W URA_LOG=$W/subagents.jsonl TM_FRAME=$4 node "$T/turn-mark.js" PreToolUse | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log('  止めた：'+JSON.parse(s).hookSpecificOutput.permissionDecisionReason.slice(0,70))}catch(e){console.log('  通した')}})"; }
echo "1 拾い集め・sonnet・深さ無し・枠999(7本)"; call 拾い集め sonnet "" 999 hataraki-1
echo "2 拾い集め・sonnet・low・枠999(7本)"; call 拾い集め sonnet low 999 hataraki-1
echo "3 同じもう一本・枠999(8本)"; call 拾い集め sonnet low 999 hataraki-1
echo "3b 裏取り係（見極め・opus・high）・枠999(9本)"; call 見極め opus high 999 uradori
echo "4 見極め・opus・medium（深さ違い）・枠998"; call 見極め opus medium 998 hataraki-2
for i in 1 2 3; do printf '{"ev":"start","id":"f%s","at":%s}\n' $i $now >> $T/subagents.jsonl; done
echo "5 見極め・opus・high・枠998・走っている 3 本"; call 見極め opus high 998 hataraki-2
echo "5b 裏取り係・走っている 3 本"; call 見極め opus high 998 uradori
printf '{"ev":"stop","id":"f1","at":%s}\n' $now >> $T/subagents.jsonl
echo "6 一本止まった後（走り 2 本）"; call 見極め opus high 998 hataraki-2
echo "7 書き替え・opus・medium・枠998"; call 書き替え opus medium 998 hataraki-3
echo
echo "== 止めた段を窓が自分で回し終える（試し 3 で止めた拾い集めの段）"
printf '仕事: 枠 999（試し）：上限\n枠: 2026-12-22 14:00:00\n[ ] 拾い集め：偽の記録の行を数える\n[ ] 札\n' > $T/job-steps.txt
echo "  止められた後の段："; grep '^\[' $T/job-steps.txt | sed 's/^/    /'
n=$(wc -l < $T/agent-model.tsv); echo "  窓が自分で数えた：偽の記録は $n 行"
JS_ROOT=$W timeout 30 node "$T/job-sync.js" step-done next </dev/null >/dev/null 2>&1
echo "  回し終えた後の段："; grep '^\[' $T/job-steps.txt | sed 's/^/    /'
echo
echo "agent-model.tsv の行（枠ごと）"; cut -f2 $T/agent-model.tsv | sort | uniq -c
