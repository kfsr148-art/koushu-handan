#!/bin/bash
# 紙 1839：names.txt の <start> 行目から <count> 本を同時に回す（一本ずつ kikime-run.sh・各 50 秒で切る）。
T="${W1839_TMP:-$LOCALAPPDATA/Temp/w1839}"; H="$(cd "$(dirname "$0")" && pwd)"
for n in $(sed -n "$1,$(( $1 + $2 - 1 ))p" "$T/names.txt"); do
  [ -s "$T/out/$n.json" ] && continue
  bash "$H/kikime-run.sh" "$n" &
done
wait
echo "batch $1+$2 done"
