#!/usr/bin/env bash
# mine-usage.sh: evidence miner for the `subtract` audit skill.
#
# Read-only: reads config and transcripts, prints counts, writes nothing.
# Targets the Claude Code default layout (~/.claude). On another harness or a
# non-default layout, treat this as a starting point and adapt the patterns.
# See references/evidence-mining.md.
#
# A section that prints NOT FOUND is UNMEASURED, not zero. Spot-check at least
# two counts by hand before trusting any of them.
#
# Usage: mine-usage.sh [--root DIR] [--days N]
#   --root DIR   config root (default: ~/.claude)
#   --days N     evidence window in days (default: 180)

set -u

ROOT="${HOME}/.claude"
DAYS=180
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2 ;;
    --days) DAYS="$2"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

# GNU date first, BSD date fallback
SINCE="$(date -d "-${DAYS} days" +%F 2>/dev/null || date -v -"${DAYS}"d +%F 2>/dev/null)"
if [ -z "$SINCE" ]; then echo "could not compute date window" >&2; exit 2; fi

PROJECTS="$ROOT/projects"
MISSING=0

section() { printf '\n=== %s ===\n' "$1"; }
not_found() { echo "NOT FOUND: $1. Section UNMEASURED on this machine"; MISSING=1; }

# Transcripts newer than the window start. [w1862] -maxdepth 2 left out the
# subagent transcripts (<project>/<session>/subagents/*.jsonl, 686 of 1942 on
# this machine), so subagent calls were never counted. Now -maxdepth 4.
recent() { find "$PROJECTS" -maxdepth 4 -name '*.jsonl' -newermt "$SINCE" -type f 2>/dev/null; }
# [w1862] Only tool_use objects. The bare '"name":"mcp__..."' pattern also hit the
# tool definitions listed in every session (deferred tool lists), so a server
# with 0 calls showed 1000+ "calls". One pass over the corpus, kept in memory.
TOOLUSE=""
if [ -d "$PROJECTS" ]; then
  TOOLUSE="$(recent | xargs -r grep -ho '"type":"tool_use","id":"[^"]*","name":"[^"]*","input":{[^}]\{0,2000\}' 2>/dev/null \
    | sed 's/^"type":"tool_use","id":"[^"]*",//')"
fi
# [w1862] Git for Windows: "python3" is often the Microsoft Store stub, which
# prints "Python" and exits; command -v still finds it. Probe that it really runs.
PY=""
for c in python3 python py; do
  if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import json' >/dev/null 2>&1; then PY="$c"; break; fi
done

echo "subtract evidence miner"
echo "root: $ROOT   window: last $DAYS days (since $SINCE)"

section "Transcript corpus (denominator for every count below)"
if [ -d "$PROJECTS" ]; then
  N=$(recent | wc -l | tr -d ' ')
  echo "$N session transcripts in window"
  if [ "$N" -eq 0 ]; then
    echo "WARNING: zero transcripts in window. Every usage count below will be empty."
    echo "Widen --days, check --root, or treat usage as UNMEASURED."
    MISSING=1
  fi
else
  not_found "$PROJECTS"
fi

section "Transcript volume by project (what the workload actually is)"
if [ -d "$PROJECTS" ]; then
  recent | xargs -r du -k 2>/dev/null \
    | awk -F'\t' '{i=index($2,"/projects/"); r=substr($2,i+10); dir=substr(r,1,index(r,"/")-1); sz[dir]+=$1; c[dir]++}
        END {for (d in sz) printf "%8.1f MB %5d sessions  %s\n", sz[d]/1024, c[d], d}' \
    | sort -rn | head -25
else
  not_found "$PROJECTS"
fi

section "Model-invoked skills (Skill tool calls, per skill)"
if [ -d "$PROJECTS" ]; then
  printf '%s\n' "$TOOLUSE" | grep '^"name":"Skill"' \
    | grep -o '"skill":"[^"]*"' | sed 's/"skill":"//;s/"$//' \
    | sort | uniq -c | sort -rn
  echo "(empty output above = no Skill calls matched; spot-check the pattern"
  echo " against one raw transcript line before reading it as zero usage)"
else
  not_found "$PROJECTS"
fi

section "User-typed slash commands (history.jsonl, full history, not windowed)"
if [ -f "$ROOT/history.jsonl" ]; then
  grep -o '"display":"/[a-zA-Z0-9_:-]*' "$ROOT/history.jsonl" \
    | sed 's/"display":"//' | sort | uniq -c | sort -rn | head -40
else
  not_found "$ROOT/history.jsonl"
fi

section "MCP tool calls by server"
if [ -d "$PROJECTS" ]; then
  printf '%s\n' "$TOOLUSE" | grep -o '^"name":"mcp__[a-zA-Z0-9_-]*__[a-zA-Z0-9_]*"' \
    | sed 's/"name":"//;s/"$//' | awk -F'__' '{print $2}' \
    | sort | uniq -c | sort -rn
  echo "-- top individual MCP tools --"
  printf '%s\n' "$TOOLUSE" | grep -o '^"name":"mcp__[a-zA-Z0-9_-]*__[a-zA-Z0-9_]*"' \
    | sed 's/"name":"//;s/"$//' | sort | uniq -c | sort -rn | head -20
  echo "-- MCP servers offered in sessions (tool definitions seen, NOT calls) --"
  recent | xargs -r grep -ho '"name":"mcp__[a-zA-Z0-9_-]*__' 2>/dev/null \
    | sed 's/"name":"mcp__//;s/__$//' | sort -u
else
  not_found "$PROJECTS"
fi

section "Subagent dispatches (Agent/Task tool, per type)"
if [ -d "$PROJECTS" ]; then
  printf '%s\n' "$TOOLUSE" | grep -E '^"name":"(Agent|Task)"' \
    | sed -n 's/.*"subagent_type":"\([a-zA-Z0-9_:-]*\)".*/\1/p;t;s/.*/(no type given)/p' \
    | sort | uniq -c | sort -rn | head -25
else
  not_found "$PROJECTS"
fi

section "Installed skills vs. link integrity (join this against the counts above)"
if [ -d "$ROOT/skills" ]; then
  for d in "$ROOT"/skills/*; do
    [ -e "$d" ] || { echo "BROKEN  $(basename "$d") -> $(readlink "$d")"; continue; }
    if [ -L "$d" ]; then echo "link    $(basename "$d")"; else echo "dir     $(basename "$d")"; fi
  done
else
  not_found "$ROOT/skills"
fi

section "Broken symlinks across config dirs"
FOUND_ANY=0
for sub in skills commands rules agents; do
  [ -d "$ROOT/$sub" ] || continue
  FOUND_ANY=1
  find "$ROOT/$sub" -maxdepth 2 -xtype l 2>/dev/null | sed "s|^|BROKEN: |"
done
[ "$FOUND_ANY" -eq 1 ] || not_found "$ROOT/{skills,commands,rules,agents}"

section "Hook registrations per event (settings.json, the per-call tax)"
if [ -f "$ROOT/settings.json" ] && [ -n "$PY" ]; then
  "$PY" - "$ROOT/settings.json" <<'PYEOF'
import json, sys
try:
    cfg = json.load(open(sys.argv[1]))
except Exception as e:
    print(f"could not parse settings.json: {e}"); sys.exit(0)
hooks = cfg.get("hooks") or {}
if not hooks:
    print("no hooks registered")
for event, matchers in hooks.items():
    total = sum(len(m.get("hooks", [])) for m in matchers)
    print(f"{event}: {total} hook(s) across {len(matchers)} matcher group(s)")
    for m in matchers:
        pat = m.get("matcher", "*") or "*"
        print(f"  matcher {pat!r}: {len(m.get('hooks', []))}")
PYEOF
elif [ -f "$ROOT/settings.json" ] && command -v node >/dev/null 2>&1; then
  node -e '
    let cfg; try { cfg = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); } catch (e) { console.log("could not parse settings.json: " + e.message); process.exit(0); }
    const hooks = cfg.hooks || {}; if (!Object.keys(hooks).length) console.log("no hooks registered");
    for (const [ev, ms] of Object.entries(hooks)) {
      console.log(ev + ": " + ms.reduce((s, m) => s + (m.hooks || []).length, 0) + " hook(s) across " + ms.length + " matcher group(s)");
      for (const m of ms) console.log("  matcher " + JSON.stringify(m.matcher || "*") + ": " + (m.hooks || []).length + "  " + (m.hooks || []).map((h) => [h.command].concat(h.args || []).join(" ").replace(/.*[\\/]/, "")).join(", "));
    }' "$ROOT/settings.json"
elif [ -f "$ROOT/settings.json" ]; then
  echo "no working python or node; inspect the \"hooks\" key of $ROOT/settings.json by hand"
  MISSING=1
else
  not_found "$ROOT/settings.json"
fi

section "Hook fire evidence in transcripts (stops and recorded hook runs)"
# [w1862] Added. A silent pass leaves no line in the transcript; only stops
# ("hook error: [cmd]") and hooks that print something leave a trace. Zero here
# is "no visible fire", not "never ran": check the hook's own log if it keeps one.
if [ -d "$PROJECTS" ]; then
  echo "-- stops (tool result 'hook error: [...]'), per hook --"
  recent | xargs -r grep -ho '"content":"[A-Za-z]*:[A-Za-z|]* hook error: \[[^]]*\]' 2>/dev/null \
    | sed 's/.*hook error: \[//;s/\]$//;s/.*[\\/]//' | sort | uniq -c | sort -rn | head -20
  echo "-- recorded hook runs (attachment hook_*), per type --"
  recent | xargs -r grep -ho '"attachment":{"type":"hook_[a-z_]*","hookName":"[^"]*"' 2>/dev/null \
    | sed 's/"attachment":{"type":"//;s/","hookName":"/ /;s/"$//' | sort | uniq -c | sort -rn | head -20
else
  not_found "$PROJECTS"
fi

printf '\n=== done ===\n'
if [ "$MISSING" -eq 1 ]; then
  echo "One or more sections were UNMEASURED. Label the affected verdicts accordingly."
fi
echo "REMINDER: spot-check >= 2 counts with independent greps before trusting this output."
echo "NEXT (not scripted; see references/evidence-mining.md): corrections per item,"
echo "hook fire-vs-exist evidence, last-used dates for workhorses, capture-vs-digestion."
[ "$MISSING" -eq 1 ] && exit 1 || exit 0
