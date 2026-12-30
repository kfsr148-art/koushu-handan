#!/usr/bin/env bash
# 紙 1893：local-run.ps1 から切り離して走らせる包み。写しの置き場（本物の木の外）で
#   (1) sim.sh を 今の形・ア・イ の順に一回ずつ（4 の比べ）
#   (2) ア の置き場の大きさと作る秒（本物の倉の hardlink の写しから worktree を全部／sparse で作る・3 の測り）
# 結果は w1893-butsukari/kekka-*.txt に書く。push・本物の木の枝の切り替えはしない。
set -u
HERE=C:/Users/kokoa/Desktop/mahjong/koushu-handan/w1893-butsukari
P=C:/Users/kokoa/research/w1893-utsushi
cd "$HERE" || exit 9
for m in ima a i; do timeout 600 bash sim.sh $m "$P" > "kekka-sim-$m.txt" 2>&1; echo "rc=$?" >> "kekka-sim-$m.txt"; done
timeout 1800 bash wt-hakaru.sh "$P" > kekka-wt.txt 2>&1; echo "rc=$?" >> kekka-wt.txt
