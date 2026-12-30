#!/bin/bash
# tameshi-heavy.sh — 紙 1909 の 4（取り込みの途中は切らない）：捨て場の repo で、本物の git rebase（--exec で一つ 3 秒・4 つで約 12 秒）を
#   前面の timeout の下で回す。古い包み（~/.claude/git-heavy.sh・読むだけで呼ぶ）と新しい包み（ato/git-heavy.sh）を比べる。
#   handle64 の前の確かめが約 20 秒かかる（12-30 に測った）ので、本物の handle64 では一手 30 秒に収まらないので偽の handle64 を使い、外の timeout は HT 秒（既定 5・git は約 12 秒＝途中で切られる）。
#   一手 30 秒の内に収めるため、段を分ける：old → new → look（look は後で一度だけ見る）。
#   本物の ~/.claude には書かない（GH_RUN_D は捨て場）。何も消さない。
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
T="${W1909_T:-${TMPDIR:-/tmp}/w1909-heavy}"; mkdir -p "$T"
mk() { local r="$T/$1"; git init -q "$r" 2>/dev/null; for i in 1 2 3 4 5; do echo "$i" > "$r/f$i.txt"; git -C "$r" -c core.autocrlf=false add "f$i.txt"; git -C "$r" -c user.name=t -c user.email=t@example.invalid commit -q -m "c$i"; done; mkdir -p "$r-watch"; echo "$r"; }
ato() { [ -d "$1/.git/rebase-merge" ] && echo "跡あり（rebase-merge が残った）" || echo "跡なし"; }
# 偽の handle64（何も掴んでいないと返す＝Git の true.exe の写し）を捨て場に置き、両方の包みに同じく渡す（包みの中身は変えない）
LA="$T/la/Microsoft/WinGet/Packages/Microsoft.Sysinternals.Handle_w1909"; mkdir -p "$LA"; [ -f "$LA/handle64.exe" ] || cp /usr/bin/true.exe "$LA/handle64.exe"; export LOCALAPPDATA="$T/la"
export GIT_EDITOR=true GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid
case "${1:-}" in
  old) R=$(mk old); timeout "${HT:-5}" bash "$HOME/.claude/git-heavy.sh" --repo "$R" --watch "$R-watch" -- rebase -q --exec "sleep 3" HEAD~4 >"$T/old.out" 2>&1; rc=$?
       echo "古い包み：rc=$rc・$(ato "$R")・HEAD の枝 $(git -C "$R" symbolic-ref -q --short HEAD || echo 外れ)";;
  new) R=$(mk new); GH_RUN_D="$T/run" timeout "${HT:-5}" bash "$HERE/../ato/git-heavy.sh" --repo "$R" --watch "$R-watch" -- rebase -q --exec "sleep 3" HEAD~4 >"$T/new.out" 2>&1; rc=$?
       echo "新しい包み：rc=$rc（包みは外の timeout に切られた）・切られた直後 $(ato "$R")"
       # 同じ一手の中で 18 秒まで終わりの印を見る（一手の終わりで消されるのか、外の timeout で消されるのかを分ける）
       i=0; while [ -z "$(ls "$T/run"/*.done 2>/dev/null)" ] && [ "$i" -lt 18 ]; do sleep 1; i=$((i+1)); done
       echo "新しい包み：切られてから ${i} 秒・終わりの印 $(cat "$T/run"/*.done 2>/dev/null || echo 無し)・$(ato "$R")・HEAD の枝 $(git -C "$R" symbolic-ref -q --short HEAD || echo 外れ)";;
  # new-fg：外の timeout は無し、前面の待ちを 2 秒にして包みが自分から 6 で返る（git は裏で続く）。一手の後は look で見る
  new-fg) R=$(mk new); GH_RUN_D="$T/run" GH_FG_SEC=2 bash "$HERE/../ato/git-heavy.sh" --repo "$R" --watch "$R-watch" -- rebase -q --exec "sleep 3" HEAD~4 >"$T/new.out" 2>&1; rc=$?
       echo "新しい包み（前面 2 秒）：rc=$rc・返った時 $(ato "$R")";;
  look) for n in old new; do R="$T/$n"; echo "$n：$(ato "$R")・HEAD の枝 $(git -C "$R" symbolic-ref -q --short HEAD || echo 外れ)・終わりの印 $(cat "$T/run"/*.done 2>/dev/null | tr '\n' ' ' || true)"; done
        echo "== old.out"; cat "$T/old.out"; echo "== new.out"; cat "$T/new.out"; echo "== new の切り離した git の記録"; cat "$T/run"/*.log 2>/dev/null;;
  *) echo "使い方：bash tameshi-heavy.sh old|new|look"; exit 2;;
esac
echo "捨て場（消していない）：$T"
