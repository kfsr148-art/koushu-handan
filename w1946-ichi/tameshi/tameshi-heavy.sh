#!/bin/bash
# tameshi-heavy.sh — 紙 1946：w1909-tomari/tameshi/tameshi-heavy.sh の写し。変えたのは三つだけ：
#   (1) 古い包み＝一代目の今の git-heavy.sh（倉の w1242-ichi/git-heavy.sh を LF で読んだ写し・69a8ba33fb5b）、新しい包み＝w1946-ichi/ato/git-heavy.sh
#   (2) HOME を捨て場に向ける（包みが ~/.claude/git-ask-no.sh を書く事があるので、本物の ~/.claude には書かせない）
#   (3) 捨て場の名（w1946-heavy）
#   (4) この台では git の一手が約 3 秒かかる（12-31 に測った・add 2.7 秒・commit 3.2 秒）ので、捨て場の repo は junbi の段で
#       fast-import 一回で 3 つの commit を作り、rebase は 2 つ（--exec "sleep ${EX:-2}"・HEAD~2）にした（一手 30 秒の内に収める。EX と HT は作り値）
# 捨て場の repo で、本物の git rebase（--exec で一つ 3 秒・4 つで約 12 秒）を前面の timeout の下で回す。
#   偽の handle64（何も掴んでいないと返す）を使うので、受け口（phone-gate）を止める所には来ない。外の timeout は HT 秒（既定 5）。
#   一手 30 秒の内に収めるため、段を分ける：old → new → new-fg → look。何も消さない。
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
T="${W1946_T:-${TMPDIR:-/tmp}/w1946-heavy}"; mkdir -p "$T/home/.claude"
OLD="$T/old-git-heavy.sh"; [ -f "$OLD" ] || tr -d '\r' < "$HERE/../../w1242-ichi/git-heavy.sh" > "$OLD"
mk() { local r="$T/$1"; [ -d "$r/.git" ] && { echo "$r"; return; }; git init -q -b master "$r" 2>/dev/null
  { for i in 1 2 3; do printf 'commit refs/heads/master\ncommitter t <t@example.invalid> %s +0900\ndata 2\nc%s\n' "$((1798600000+i))" "$i"; printf 'M 100644 inline f%s.txt\ndata 2\n%s\n\n' "$i" "$i"; done; } | git -C "$r" fast-import --quiet
  git -C "$r" read-tree HEAD && git -C "$r" checkout-index -a; mkdir -p "$r-watch"; echo "$r"; }
ato() { [ -d "$1/.git/rebase-merge" ] && echo "跡あり（rebase-merge が残った）" || echo "跡なし"; }
LA="$T/la/Microsoft/WinGet/Packages/Microsoft.Sysinternals.Handle_w1946"; mkdir -p "$LA"; [ -f "$LA/handle64.exe" ] || cp /usr/bin/true.exe "$LA/handle64.exe"; export LOCALAPPDATA="$T/la"
export GIT_EDITOR=true GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid
export HOME="$T/home"
case "${1:-}" in
  junbi) for n in ${2:-old new newfg}; do mk "$n" >/dev/null; echo "$n：commit $(git -C "$T/$n" rev-list --count HEAD)・$(git -C "$T/$n" status --porcelain | wc -l) 件の書きかけ"; done;;
  old) R="$T/old"; timeout "${HT:-5}" bash "$OLD" --repo "$R" --watch "$R-watch" -- rebase -q --exec "sleep ${EX:-2}" HEAD~2 >"$T/old.out" 2>&1; rc=$?
       echo "古い包み：rc=$rc・$(ato "$R")・HEAD の枝 $(git -C "$R" symbolic-ref -q --short HEAD || echo 外れ)";;
  new) R="$T/new"; GH_RUN_D="$T/run" timeout "${HT:-5}" bash "$HERE/../ato/git-heavy.sh" --repo "$R" --watch "$R-watch" -- rebase -q --exec "sleep ${EX:-2}" HEAD~2 >"$T/new.out" 2>&1; rc=$?
       echo "新しい包み：rc=$rc（外の timeout は包みの終わりの後に返る）・返った時 $(ato "$R")・終わりの印 $(cat "$T/run"/*.done 2>/dev/null || echo 無し)・HEAD の枝 $(git -C "$R" symbolic-ref -q --short HEAD || echo 外れ)";;
  new-fg) R="$T/newfg"; GH_RUN_D="$T/runfg" GH_FG_SEC=2 bash "$HERE/../ato/git-heavy.sh" --repo "$R" --watch "$R-watch" -- rebase -q --exec "sleep ${EX:-2}" HEAD~2 >"$T/newfg.out" 2>&1; rc=$?
       echo "新しい包み（前面 2 秒）：rc=$rc・返った時 $(ato "$R")";;
  look) for n in old new newfg; do R="$T/$n"; echo "$n：$(ato "$R")・HEAD の枝 $(git -C "$R" symbolic-ref -q --short HEAD || echo 外れ)"; done
        echo "終わりの印 new：$(cat "$T/run"/*.done 2>/dev/null | tr '\n' ' ')・newfg：$(cat "$T/runfg"/*.done 2>/dev/null | tr '\n' ' ')"
        echo "== old.out"; cat "$T/old.out"; echo "== new.out"; cat "$T/new.out"; echo "== newfg.out"; cat "$T/newfg.out";;
  *) echo "使い方：bash tameshi-heavy.sh junbi [名…]|old|new|new-fg|look"; exit 2;;
esac
echo "捨て場（消していない）：$T"
