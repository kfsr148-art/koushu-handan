#!/bin/bash
# junban.sh - w1907: run the groups ONE AFTER ANOTHER in copies (~/research/w1907-utsushi/<label>-<stamp>/),
#   cap 600 s per group, and append each result to w1907-tameshi/kekka.md as soon as it ends.
#   Resumable: a label that already has "## done <label>" in kekka.md is skipped, so a cut run goes on from there.
D='C:/Users/kokoa/Desktop/mahjong/koushu-handan/w1907-tameshi'; K="$D/kekka.md"; [ -f "$K" ] || printf '# w1907 tameshi kekka\n\n' > "$K"
for pair in hitotsu-1:hitotsu hachi-a:hachi hachi-b:hachi kiru1-1:kiru1 kiru2-1:kiru2 butsukaru-1:butsukaru mon-1:mon; do
  L=${pair%%:*}; G=${pair##*:}
  grep -q "^## done $L\$" "$K" && { echo "skip $L"; continue; }
  N="$L-$(date +%H%M%S)"; T="C:/Users/kokoa/research/w1907-utsushi/$N"
  bash "$D/tameshi/tsukuru.sh" "$N" > /dev/null 2>&1 || { printf '## done %s\n\ntsukuru failed (%s)\n\n' "$L" "$N" >> "$K"; continue; }
  t0=$(date +%s); o=$(node "$D/tameshi/kakeru.js" "$T" "$G" 600 2>&1); t1=$(date +%s)
  { printf '## done %s\n\n- copy: %s / group %s / start %s / %s s\n\n```\n%s\n```\n' "$L" "$N" "$G" "$(date -d @$t0 +%H:%M:%S)" $((t1-t0)) "$o"
    if [ "$G" = kiru1 ] || [ "$G" = kiru2 ]; then
      printf '\nplaces after (basho.ps1):\n```\n%s\n```\n' "$(powershell -NoProfile -ExecutionPolicy Bypass -File "$D/tameshi/basho.ps1" -T "$T" 2>&1)"
      for i in 1 2 3 4 5 6 7 8; do [ -d "$T/wt/$i" ] || continue; gd=$(git -C "$T/wt/$i" rev-parse --absolute-git-dir 2>/dev/null); [ -n "$gd" ] && [ -f "$gd/index.lock" ] && echo "- wt/$i: index.lock LEFT ($gd/index.lock)"; s=$(git -C "$T/wt/$i" status --porcelain 2>/dev/null | head -3 | tr '\n' ' '); [ -n "$s" ] && echo "- wt/$i: not clean: $s"; done
    fi
    for f in "$T"/kekka/*.json; do printf '\n<details><summary>%s</summary>\n\n```\n%s\n```\n</details>\n' "$(basename "$f")" "$(cat "$f")"; done
    printf '\n'; } >> "$K"
done
echo "all groups done" >> "$K"
