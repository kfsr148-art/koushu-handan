#!/usr/bin/env bash
# 紙 1893 の 3 ア：紙ごとの worktree の置き場の大きさと、作るのに掛かる秒を測る。
#   本物の倉（koushu-handan）は読むだけ：そこから hardlink の写し（clone --no-checkout）を作り、写しの中で worktree を作る。
#   本物の倉に worktree の記録・枝は足さない。押さない。消さない。
#   使い方：bash wt-hakaru.sh <置き場の親>
set -u
P=$1; R="$P/wt-$(date +%H%M%S)"; mkdir -p "$R"; cd "$R" || exit 9
SRC=C:/Users/kokoa/Desktop/mahjong/koushu-handan
G="git -c core.autocrlf=false -c gc.auto=0"
now() { date +%s.%N; }
sec() { awk "BEGIN{printf \"%.1f\", $2 - $1}"; }
free() { df -m "$R" | awk 'NR==2{print $4}'; }
echo "git: $(git --version)"
f0=$(free)
t=$(now); $G clone -q --no-checkout "$SRC" utsushi; echo "写し（hardlink・no-checkout）：$(sec $t $(now)) 秒・空きの減り $((f0 - $(free))) MB"
cd utsushi; BASE=$($G rev-parse HEAD); echo "元の commit：$BASE"

# 1) 全部を出す worktree
f0=$(free); t=$(now)
$G worktree add -q --detach "$R/wt-zenbu" "$BASE"
echo "worktree 全部：$(sec $t $(now)) 秒・空きの減り $((f0 - $(free))) MB・ファイル $(cd "$R/wt-zenbu" && git ls-files | wc -l)"

# 2) sparse（cone）：声の倉 voice/ と reports/ の中の声だけを外す＝ root・parts・tools・w*/ 等は出る
f0=$(free); t=$(now)
$G worktree add -q --no-checkout --detach "$R/wt-sparse1" "$BASE"
( cd "$R/wt-sparse1" && $G sparse-checkout set --no-cone '/*' '!/voice/' '!/reports/voice*/' '!/reports/**/*.m4a' && $G checkout -q --detach "$BASE" )
echo "worktree sparse（voice/ と reports の声を外す）：$(sec $t $(now)) 秒・空きの減り $((f0 - $(free))) MB・ファイル $(cd "$R/wt-sparse1" && find . -type f -not -path './.git' | wc -l)"

# 3) sparse（cone・最小）：root のファイルと parts/・tools/ だけ（本体と部品の紙の要る所）
f0=$(free); t=$(now)
$G worktree add -q --no-checkout --detach "$R/wt-sparse2" "$BASE"
( cd "$R/wt-sparse2" && $G sparse-checkout set --cone parts tools && $G checkout -q --detach "$BASE" )
echo "worktree sparse（root・parts・tools だけ）：$(sec $t $(now)) 秒・空きの減り $((f0 - $(free))) MB・ファイル $(cd "$R/wt-sparse2" && find . -type f -not -path './.git' | wc -l)"

# 4) 二つ目以降の作り（同じ写しに 2 本目の sparse2・続けて作る時の秒）
t=$(now)
$G worktree add -q --no-checkout --detach "$R/wt-sparse2b" "$BASE"
( cd "$R/wt-sparse2b" && $G sparse-checkout set --cone parts tools && $G checkout -q --detach "$BASE" )
echo "worktree sparse（最小）2 本目：$(sec $t $(now)) 秒"
du -sm "$R/wt-zenbu" "$R/wt-sparse1" "$R/wt-sparse2" 2>/dev/null | sed 's/^/du MB /'
$G worktree list
