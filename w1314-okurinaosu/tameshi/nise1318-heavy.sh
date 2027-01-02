#!/usr/bin/env bash
# 枠 1318 分け 2：雲の試しだけで使う git-heavy.sh の作り値（本物の ~/.claude/git-heavy.sh は公開の倉に載せない）。
#   push-mine.ps1 が $PSScriptRoot の git-heavy.sh として「--repo <道> -- <git の引数>」で呼ぶ所だけを持つ。
#   本物は掴み見（handle64）で待ってから git を走らせる。ここでは掴み見をせず、W1318_HEAVY_SEC 秒（既定 0）待ってから git を走らせる。
repo=''
while [ $# -gt 0 ]; do
  case "$1" in
    --repo) repo="$2"; shift 2 ;;
    --) shift; break ;;
    *) shift ;;
  esac
done
if [ -z "$repo" ]; then echo 'nise-heavy: --repo が無い' >&2; exit 2; fi
if [ -n "${W1318_HEAVY_SEC:-}" ] && [ "${W1318_HEAVY_SEC}" != "0" ]; then sleep "${W1318_HEAVY_SEC}"; fi
git -C "$repo" "$@"
exit $?
