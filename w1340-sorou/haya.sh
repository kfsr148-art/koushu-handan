#!/bin/bash
# 紙 w1340-sorou-wake-3：分け 1 の ato.ps1 を分け 10 の台で 1時間ぶん（4倍の早回し・15分）回し、取れる紙が在るのに空いていた人の分を数える
cd 'C:/Users/kokoa/Desktop/mahjong/wt/4' || exit 9
echo "hajime $(date '+%F %T')"
out=$(powershell -NoProfile -ExecutionPolicy Bypass -File 'C:/Users/kokoa/Desktop/mahjong/wt/4/w1340-sorou/tameshi.ps1' -Kami 36 -Byou 75 -Tsugi 15 -Kagiri 900 -RunMax 1200 -Shigoto 'C:/Users/kokoa/Desktop/mahjong/wt/4/w1340-sorou/ato.ps1')
rc=$?
echo "$out"
echo "owari $(date '+%F %T') rc=$rc"
p=$(echo "$out" | grep -o '<home>[^）]*' | tail -1 | sed "s#<home>#$USERPROFILE#")
echo "dai=$(basename "$p")"
node 'C:/Users/kokoa/.claude/nidaime-jobs/w1340-sorou-wake-3/haya/kazoe.js' "$p/nidaime/root/nidaime-shigoto.log" 36 4
cp "$p/nidaime/root/nidaime-shigoto.log" 'C:/Users/kokoa/.claude/nidaime-jobs/w1340-sorou-wake-3/haya/shigoto.log' 2>/dev/null
cp "$p/kiroku.tsv" 'C:/Users/kokoa/.claude/nidaime-jobs/w1340-sorou-wake-3/haya/kiroku.tsv' 2>/dev/null
exit $rc
