#!/bin/bash
# 紙 1999：押しの試しの出を読む。bash kekka.sh <置き場> <回の名>
T="$1"; G="$2"; cd "$T"
n=0; ok=0; wsum=0
for f in out/$G-*.txt; do
  n=$((n+1)); s=$(iconv -f UTF-16LE -t UTF-8 "$f" 2>/dev/null | tr -d '\r'; tail -1 "$f" | tr -d '\r')
  e=$(echo "$s" | grep -o 'EXIT [0-9]*' | tail -1)
  w=$(echo "$s" | grep -o '錠を待った [0-9.]*' | grep -o '[0-9.]*$'); [ -n "$w" ] || w=0
  rb=$(echo "$s" | grep -c '取り込んだ'); re=$(echo "$s" | grep -c '押し直します')
  [ "$e" = "EXIT 0" ] && ok=$((ok+1))
  wsum=$(awk -v a=$wsum -v b=$w 'BEGIN{print a+b}')
  echo "$(basename $f .txt)  $e  錠待ち ${w}秒  取り込み $rb  押し直し $re"
done
echo "計 $n 本・押せた $ok・錠待ちの和 ${wsum}秒"
files=$(git -C origin.git ls-tree --name-only main | grep -c "^f-.*-$G.txt")
echo "main に在る $G の変更 $files"
echo "main の commit 数 $(git -C origin.git rev-list --count main)"
for h in out/hold-$G.txt; do [ -f "$h" ] && tr -d '\r\357\273\277' < "$h"; done
