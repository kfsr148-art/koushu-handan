#!/bin/bash
# junban.sh - w1922: the "juuni" group (12 papers at once + the other machine m1/m2) TWICE, one after another,
#   each in its own copy (~/research/w1922-utsushi/<label>-<stamp>/), cap 1200 s per run, and append each result to
#   w1922-haru/tameshi/kekka.md as soon as it ends. kakeru.js counts pushed / stopped / lost changes from what is in
#   the copy's toi.git main and in the branches of the copy's clone, the push lock waits and the smallest free memory.
#   (w1911 junban.sh with: 12 papers, w1922 paths and lock names. Copies are never removed by this script.)
#   Resumable: a label that already has "## done <label>" in kekka.md is skipped, so a cut run goes on from there.
D=$(cd "$(dirname "$0")" && pwd); K="$D/kekka.md"; [ -f "$K" ] || printf '# w1922 tameshi kekka\n\n' > "$K"
PAIRS=${*:-juuni-1:juuni juuni-2:juuni}   # w1922: labels may be given (e.g. juuni-3:juuni juuni-4:juuni after the sagyouba fix)
for pair in $PAIRS; do
  L=${pair%%:*}; G=${pair##*:}
  grep -q "^## done $L\$" "$K" && { echo "skip $L"; continue; }
  N="$L-$(date +%H%M%S)"; T="C:/Users/kokoa/research/w1922-utsushi/$N"
  bash "$D/tsukuru.sh" "$N" > /dev/null 2>&1 || { printf '## done %s\n\ntsukuru failed (%s)\n\n' "$L" "$N" >> "$K"; continue; }
  t0=$(date +%s); o=$(node "$D/kakeru.js" "$T" "$G" 1200 2>&1); t1=$(date +%s)
  { printf '## done %s\n\n- copy: %s / group %s / start %s / %s s\n\n```\n%s\n```\n' "$L" "$N" "$G" "$(date -d @$t0 +%H:%M:%S)" $((t1-t0)) "$o"
    printf '\n- "cannot lock ref" lines in the papers: %s / fetch retries (w1911 fix): %s\n' \
      "$(cat "$T"/kekka/*.json 2>/dev/null | grep -c 'cannot lock ref')" "$(cat "$T"/kekka/*.json 2>/dev/null | grep -c 'w1911 fetch retry')"
    printf '\n- places after the run (basho.ps1):\n\n```\n%s\n```\n' "$(powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$D/basho.ps1")" -T "$(cygpath -w "$T")" 2>&1 | tr -d '\r')"
    for f in "$T"/kekka/*.json; do printf '\n<details><summary>%s</summary>\n\n```\n%s\n```\n</details>\n' "$(basename "$f")" "$(cat "$f")"; done
    printf '\n'; } >> "$K"
done
echo "all groups done ($PAIRS)" >> "$K"
