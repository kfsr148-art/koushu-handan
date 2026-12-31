#!/bin/bash
# 紙 1980 する事 4：写しの block-wait.log（nagasu-1980.js の ato の置き場）を仮の家に置き、omosa-kazoe.js が「縮めた」を弾いたと数えないのを見る（読むだけ）
#   使い方：bash omosa-miru.sh <nagasu の出の json> [<omosa-kazoe.js>]
set -u
J=$1; K=${2:-$(dirname "$0")/../../ato/omosa-kazoe.js}
TMPD=$(node -e 'console.log(require(process.argv[1]).res.tmp)' "$J")
H=$(mktemp -d); mkdir -p "$H/hooks-w1166" "$H/projects"
L="$TMPD/ato/block-wait.log"
# 刻を今日に揃える（写しの行は今日の刻で書かれている）
cp "$L" "$H/hooks-w1166/block-wait.log"
echo "写しの記録：$(grep -c '  弾いた（' "$L") 弾いた・$(grep -c '  足した（' "$L") 足した・$(grep -c '  縮めた（' "$L") 縮めた"
node "$K" --home "$H" --days 1 2>/dev/null
# 縮めた行だけの家
H2=$(mktemp -d); mkdir -p "$H2/hooks-w1166" "$H2/projects"; grep '  縮めた（' "$L" > "$H2/hooks-w1166/block-wait.log"
echo "縮めた行だけ：$(wc -l < "$H2/hooks-w1166/block-wait.log") 行"
node "$K" --home "$H2" --days 1 2>/dev/null
