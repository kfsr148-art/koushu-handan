#!/bin/bash
# 枠 950 の作り値の試し（回し直せるように残す）。偽の置き場で門（~/.claude/turn-mark.js）と段の台帳（job-sync.js の写し）を回す。本物の記録には書かない。
#   使い方：bash reports/w950-test.sh > reports/w950-test.txt
#   前面の一手が 30 秒を超える時（裏取り二回目の直し）：台本を先に写した置き場を W950_T で渡し、W950_PART=1・2・3 に分けて回す。
#     W950_T=<置き場> W950_PART=1 bash reports/w950-test.sh > reports/w950-test.txt
#     W950_T=<置き場> W950_PART=2 bash reports/w950-test.sh >> reports/w950-test.txt
#     W950_T=<置き場> W950_PART=3 bash reports/w950-test.sh >> reports/w950-test.txt
P=${W950_PART:-all}
if [ -n "$W950_T" ]; then T=$W950_T; else T=$(mktemp -d -p "$TEMP" koushu-w950-XXXX); cp ~/.claude/*.js "$T/" 2>/dev/null; fi
W=$(cygpath -m "$T")
call(){ printf '{"tool_name":"Agent","tool_input":{"subagent_type":"%s","model":"%s","effort":"%s","prompt":"段の種：%s\\nfake","description":"t"}}' "$5" "$2" "$3" "$1" | TM_GATE_DIR=$W URA_LOG=$W/subagents.jsonl TM_FRAME=$4 node "$T/turn-mark.js" PreToolUse | { r=$(grep -o '"permissionDecisionReason":"[^"]*' | sed 's/^"permissionDecisionReason":"//; s/。.*/。/'); [ -n "$r" ] && echo "  止めた：$r" || echo "  通した"; }; }   # 裏取り二回目の直し：node を一回減らす
if [ "$P" = all ] || [ "$P" = 1 ]; then
now=$(date +%s); echo $now > $T/now.txt
: > $T/agent-model.tsv
for i in 1 2 3 4 5 6 7; do printf '2026-12-22 13:00:00\t999\t拾い集め\tsonnet\thataraki-1\tfake%s\tlow\n' $i >> $T/agent-model.tsv; done
: > $T/subagents.jsonl
echo "1 拾い集め・sonnet・深さ無し・枠999(7本)"; call 拾い集め sonnet "" 999 hataraki-1
echo "2 拾い集め・sonnet・low・枠999(7本)"; call 拾い集め sonnet low 999 hataraki-1
echo "3 同じもう一本・枠999(8本)"; call 拾い集め sonnet low 999 hataraki-1
echo "3b 裏取り係（見極め・opus・high）・枠999(8本・3 は止めたので増えていない)"; call 見極め opus high 999 uradori
echo "4 見極め・opus・medium（深さ違い）・枠998"; call 見極め opus medium 998 hataraki-2
fi
if [ "$P" = all ] || [ "$P" = 2 ]; then
now=$(cat $T/now.txt)
for i in 1 2 3; do printf '{"ev":"start","id":"f%s","at":%s}\n' $i $now >> $T/subagents.jsonl; done
echo "5 見極め・opus・high・枠998・走っている 3 本"; call 見極め opus high 998 hataraki-2
echo "5b 裏取り係・走っている 3 本"; call 見極め opus high 998 uradori
printf '{"ev":"stop","id":"f1","at":%s}\n' $now >> $T/subagents.jsonl
echo "6 一本止まった後（走り 2 本）"; call 見極め opus high 998 hataraki-2
echo "7 書き替え・opus・medium・枠998"; call 書き替え opus medium 998 hataraki-3
fi
if [ "$P" = all ] || [ "$P" = 3 ]; then
now=$(cat $T/now.txt)
# 裏取り二回目の指摘 3（門の同時を id ごとの start と stop の組で数える・型を除く）
printf '{"ev":"start","id":"f1","at":%s}\n' $((now+1)) >> $T/subagents.jsonl
echo "8 止まった f1 を起こし直した（走り 3 本：f1 f2 f3）"; call 見極め opus high 998 hataraki-2
printf '{"ev":"stop","id":"f2","at":%s}\n' $((now+2)) >> $T/subagents.jsonl
printf '{"ev":"start","id":"k1","type":"fork","at":%s}\n{"ev":"start","id":"k2","type":"shireitou","at":%s}\n' $((now+2)) $((now+2)) >> $T/subagents.jsonl
echo "9 f2 が止まり、fork と shireitou が走る（数える走り 2 本：f1 f3）"; call 見極め opus high 998 hataraki-2
printf '{"ev":"start","id":"f4","type":"hataraki-1","at":%s}\n' $((now-2800)) >> $T/subagents.jsonl
echo "10 46 分前に起こして止まりの無い f4 を足す（45 分の外・数える走り 2 本）"; call 見極め opus high 998 hataraki-2
echo
echo "== 止めた段を窓が自分で回し終える（試し 3 で止めた拾い集めの段）"
printf '仕事: 枠 999（試し）：上限\n枠: 2026-12-22 14:00:00\n[ ] 拾い集め：偽の記録の行を数える\n[ ] 札\n' > $T/job-steps.txt
echo "  止められた後の段："; grep '^\[' $T/job-steps.txt | sed 's/^/    /'
n=$(wc -l < $T/agent-model.tsv); echo "  窓が自分で数えた：偽の記録は $n 行"
JS_ROOT=$W timeout 30 node "$T/job-sync.js" step-done next </dev/null >/dev/null 2>&1
echo "  回し終えた後の段："; grep '^\[' $T/job-steps.txt | sed 's/^/    /'
echo
echo "agent-model.tsv の行（枠ごと）"; cut -f2 $T/agent-model.tsv | sort | uniq -c
fi
