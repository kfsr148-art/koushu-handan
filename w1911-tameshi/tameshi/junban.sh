#!/bin/bash
# junban.sh - w1911: the "hachi" group (8 papers at once + the other machine m1/m2) TWICE, one after another,
#   each in its own copy (~/research/w1911-utsushi/<label>-<stamp>/), cap 900 s per run (the eda fetch now waits
#   for the push lock, so a run may take longer than the 600 s of w1907), and append each result to
#   w1911-tameshi/kekka.md as soon as it ends. kakeru.js counts pushed / stopped / lost changes from what is in
#   the copy's toi.git main and in the branches of the copy's clone.
#   Resumable: a label that already has "## done <label>" in kekka.md is skipped, so a cut run goes on from there.
D='C:/Users/kokoa/Desktop/mahjong/koushu-handan/w1911-tameshi'; K="$D/kekka.md"; [ -f "$K" ] || printf '# w1911 tameshi kekka\n\n' > "$K"
for pair in hachi-1:hachi hachi-2:hachi; do
  L=${pair%%:*}; G=${pair##*:}
  grep -q "^## done $L\$" "$K" && { echo "skip $L"; continue; }
  N="$L-$(date +%H%M%S)"; T="C:/Users/kokoa/research/w1911-utsushi/$N"
  bash "$D/tameshi/tsukuru.sh" "$N" > /dev/null 2>&1 || { printf '## done %s\n\ntsukuru failed (%s)\n\n' "$L" "$N" >> "$K"; continue; }
  t0=$(date +%s); o=$(node "$D/tameshi/kakeru.js" "$T" "$G" 900 2>&1); t1=$(date +%s)
  { printf '## done %s\n\n- copy: %s / group %s / start %s / %s s\n\n```\n%s\n```\n' "$L" "$N" "$G" "$(date -d @$t0 +%H:%M:%S)" $((t1-t0)) "$o"
    printf '\n- "cannot lock ref" lines in the papers: %s / fetch retries (w1911 fix): %s\n' \
      "$(cat "$T"/kekka/*.json 2>/dev/null | grep -c 'cannot lock ref')" "$(cat "$T"/kekka/*.json 2>/dev/null | grep -c 'w1911 fetch retry')"
    for f in "$T"/kekka/*.json; do printf '\n<details><summary>%s</summary>\n\n```\n%s\n```\n</details>\n' "$(basename "$f")" "$(cat "$f")"; done
    printf '\n'; } >> "$K"
done
echo "all groups done" >> "$K"
