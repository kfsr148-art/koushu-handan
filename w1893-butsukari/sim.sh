#!/usr/bin/env bash
# 紙 1893 の 4：写しの置き場と偽の遠くで、同時に 8 枚（うち 3 枚は同じファイルに触る）を回す。
#   使い方：bash sim.sh <ima|a|i> <置き場の親（写し・本物の木の外）>
#   ima＝今の形（一つの木・名指し add・push-mine と同じ押し直し）
#   a  ＝紙ごとの git worktree・押す所だけ一つずつ
#   i  ＝一つの木のまま、触る物を先に名乗らせ、重なる紙は後に回す
# 偽の遠く：git push は使わない（見張り 錠オ・「push-mine を通らない git push は打たない」）。
#   遠くは同じ倉の中の ref「refs/toi/main」で真似る。押す＝錠の中で「今の遠くが自分の祖先なら進める・でなければ断る」
#   （non-fast-forward の真似）。取り込み＝refs/toi/main を refs/remotes/origin/main へ写す。どこの倉へも何も送らない。
# 本物の ~/.claude・koushu-handan には触らない。ファイルは消さない（毎回新しい置き場）。
set -u
MODE=$1; PARENT=$2
ROOT="$PARENT/$MODE-$(date +%H%M%S)"
mkdir -p "$ROOT"; cd "$ROOT" || exit 9
export GIT_EDITOR=true GIT_TERMINAL_PROMPT=0 GIT_AUTHOR_NAME=sim GIT_AUTHOR_EMAIL=sim@example.invalid GIT_COMMITTER_NAME=sim GIT_COMMITTER_EMAIL=sim@example.invalid
G="timeout 20 git -c core.autocrlf=false -c advice.detachedHead=false -c gc.auto=0"
mkdir -p log claims locks
$G init -q -b main mado; (
  cd mado; mkdir -p reports
  for n in $(seq 1 20); do echo "line $n"; done > reports/voice-kana.tsv
  echo other > other.txt
  $G add -A; $G commit -qm seed
  $G update-ref refs/toi/main HEAD; $G update-ref refs/remotes/origin/main HEAD )

lk() { until mkdir "$ROOT/locks/$1" 2>/dev/null; do sleep 0.2; done; }   # push-mine の Local\ClaudeGitPushGate の代わり
ul() { rmdir "$ROOT/locks/$1"; }
ts() { local l; while IFS= read -r l; do echo "$l @$(awk "BEGIN{printf \"%.1f\", $(date +%s.%N) - $T0}")"; done; }   # 行の終わりに始まりからの秒
toru() { $G update-ref refs/remotes/origin/main "$($G rev-parse refs/toi/main)"; }   # fetch の真似
okuru() { local cur; lk toi; cur=$($G rev-parse refs/toi/main)                        # push の真似（早送りだけ通す）
  if $G merge-base --is-ancestor "$cur" HEAD; then $G update-ref refs/toi/main "$($G rev-parse HEAD)" "$cur"; ul toi; return 0; fi
  ul toi; return 1; }

# もう一台（偽）：2 秒目に共有ファイルの 10 行目、5 秒目に other.txt を、遠くへ直に足す（作業木は使わない・別の index）
tadai1() { local tip ix=$ROOT/tadai.idx t b c; cd "$ROOT/mado"
  lk toi; tip=$($G rev-parse refs/toi/main)
  GIT_INDEX_FILE=$ix $G read-tree "$tip"
  b=$($G show "$tip:$2" | sed "$3" | $G hash-object -w --stdin)
  GIT_INDEX_FILE=$ix $G update-index --cacheinfo 100644,"$b","$2"
  t=$(GIT_INDEX_FILE=$ix $G write-tree); c=$(echo "$1" | $G commit-tree "$t" -p "$tip")
  $G update-ref refs/toi/main "$c" "$tip"; ul toi; }
tadai() { sleep 2; tadai1 tadai1 reports/voice-kana.tsv 's/^line 10$/line 10 tadai/'; sleep 3; tadai1 tadai2 other.txt '$a tadai2'; }

# git を一つ打ち、index.lock で断られたら 1 秒おきに 3 回まで打ち直す（記録に「錠」）
gl() { local k=$1 t out rc; shift; for t in 1 2 3 4; do
  out=$($G "$@" 2>&1); rc=$?
  if echo "$out" | grep -q 'index.lock'; then echo "錠 $1" | ts >> "$ROOT/log/p$k"; sleep 1; continue; fi
  echo "$out" >> "$ROOT/log/p$k.git"; return $rc; done; echo "止まった 錠 $1" | ts >> "$ROOT/log/p$k"; return 99; }

# 押す：push-mine と同じ（断られたら取り込んで 5 回まで・作りかけが同じファイルなら止める 7・ぶつかれば戻して止める 8）
oshi() { local k=$1 n inc dirty same; lk push
  for n in 1 2 3 4 5; do
    if okuru; then ul push; echo "押した $n" | ts >> "$ROOT/log/p$k"; return 0; fi
    echo "先を越された $n" | ts >> "$ROOT/log/p$k"; toru
    inc=$($G diff --name-only HEAD...origin/main); dirty=$($G status --porcelain | cut -c4-)
    same=$(comm -12 <(echo "$inc" | sort -u) <(echo "$dirty" | sort -u) | grep .)
    if [ -n "$same" ]; then echo "止まった 7 同じファイルの書きかけ $same" | ts >> "$ROOT/log/p$k"; ul push; return 7; fi
    if ! gl $k rebase -q --autostash origin/main; then $G rebase --abort >/dev/null 2>&1; echo "止まった 8 取り込みがぶつかった" | ts >> "$ROOT/log/p$k"; ul push; return 8; fi
  done; ul push; echo "止まった 6 五回とも" | ts >> "$ROOT/log/p$k"; return 6; }

# 一枚の紙：自分のファイルを半分書く→間→残り。1〜3 枚目は共有ファイルの k 行目も書き替える。
kaku() { local k=$1
  mkdir -p "w-p$k"; echo "p$k start" > "w-p$k/note.txt"
  [ "$k" -le 3 ] && sed -i "s/^line $k\$/line $k p$k/" reports/voice-kana.tsv
  sleep $(( (k * 7) % 4 + 1 )); echo "p$k-done" >> "w-p$k/note.txt"; }
files() { echo "w-p$1/note.txt"; [ "$1" -le 3 ] && echo reports/voice-kana.tsv; }

paper_ima() { local k=$1; cd "$ROOT/mado"; kaku $k
  gl $k add $(files $k) || return
  if ! gl $k commit -qm "p$k" -- $(files $k); then echo "止まった commit できず" | ts >> "$ROOT/log/p$k"; return; fi
  oshi $k; }

paper_a() { local k=$1 n; cd "$ROOT/mado"
  lk wtadd; $G worktree add -q -b p$k "$ROOT/wt$k" refs/toi/main >>"$ROOT/log/p$k.git" 2>&1; ul wtadd   # config.lock のかち合いを避ける錠
  cd "$ROOT/wt$k"; kaku $k
  $G add $(files $k); $G commit -qm "p$k" >>"$ROOT/log/p$k.git" 2>&1
  lk push
  for n in 1 2 3 4 5; do
    toru; if ! $G rebase -q origin/main >>"$ROOT/log/p$k.git" 2>&1; then $G rebase --abort; echo "止まった 8 取り込みがぶつかった（枝 p$k に残る）" | ts >> "$ROOT/log/p$k"; break; fi
    if okuru; then echo "押した $n" | ts >> "$ROOT/log/p$k"; break; fi
    echo "先を越された $n" | ts >> "$ROOT/log/p$k"; done
  ul push; }

paper_i() { local k=$1 f w=0 want; local -a got; cd "$ROOT/mado"; want=$(files $k | wc -l)
  while :; do got=()      # 名乗り：触る物を全部取れたら始める。一つでも先客なら放して後に回す
    for f in $(files $k); do if mkdir "$ROOT/claims/${f//\//_}" 2>/dev/null; then got+=("${f//\//_}"); else break; fi; done
    [ ${#got[@]} -eq "$want" ] && break
    for f in "${got[@]}"; do rmdir "$ROOT/claims/$f"; done; w=$((w+1)); sleep 0.5; done
  [ $w -gt 0 ] && echo "後に回した $w" | ts >> "$ROOT/log/p$k"
  kaku $k
  lk git; gl $k add $(files $k); gl $k commit -qm "p$k" -- $(files $k); ul git
  lk git; oshi $k; ul git
  for f in "${got[@]}"; do rmdir "$ROOT/claims/$f"; done; }

T0=$(date +%s.%N)
( tadai ) &
for k in 1 2 3 4 5 6 7 8; do ( paper_$MODE $k ) & done
wait
T1=$(date +%s.%N)

# 数える：遠く（refs/toi/main）に入った物／手元（木・枝・stash）に残った物／どこにも無い物（＝失った変更）
cd "$ROOT/mado"
pushed=0; lost=0; kept=0; lostlist=""
where() { local d r
  $G show "refs/toi/main:$2" 2>/dev/null | grep -qx -- "$1" && { echo toi; return; }
  for d in "$ROOT/mado" "$ROOT"/wt*; do [ -f "$d/$2" ] && grep -qx -- "$1" "$d/$2" && { echo ki; return; }; done
  for r in $($G for-each-ref --format='%(refname)' refs/heads refs/stash) $($G stash list --format=%H 2>/dev/null); do
    $G show "$r:$2" 2>/dev/null | grep -qx -- "$1" && { echo eda; return; }; done
  echo nai; }
for k in 1 2 3 4 5 6 7 8; do
  r=$(where "p$k-done" "w-p$k/note.txt"); case $r in toi) pushed=$((pushed+1));; nai) lost=$((lost+1)); lostlist="$lostlist p$k:note";; *) kept=$((kept+1));; esac
  if [ $k -le 3 ]; then r=$(where "line $k p$k" reports/voice-kana.tsv); case $r in toi) pushed=$((pushed+1));; nai) lost=$((lost+1)); lostlist="$lostlist p$k:kana";; *) kept=$((kept+1));; esac; fi
done
[ "$(where 'line 10 tadai' reports/voice-kana.tsv)" = toi ] || { lost=$((lost+1)); lostlist="$lostlist tadai1"; }
[ "$(where tadai2 other.txt)" = toi ] || { lost=$((lost+1)); lostlist="$lostlist tadai2"; }
L() { cat "$ROOT"/log/p? 2>/dev/null; }
printf 'MODE=%s 置き場=%s\n秒=%s 分=%s\n押せた紙=%d/8 止まった=%d（同じファイルの書きかけ %d・錠 %d・ぶつかり %d）／待った・やり直した=%d（先を越された %d・錠 %d・後に回した %d）\n変更 11 件：遠くに入った=%d 手元に残った=%d 失った=%d%s／もう一台の 2 件は遠くに在る＝%s\n' \
  "$MODE" "$ROOT" "$(awk "BEGIN{printf \"%.1f\", $T1 - $T0}")" "$(awk "BEGIN{printf \"%.2f\", ($T1 - $T0)/60}")" \
  "$(grep -l '^押した' "$ROOT"/log/p? 2>/dev/null | wc -l)" "$(L | grep -c '^止まった')" "$(L | grep -c '^止まった 7')" "$(L | grep -c '^止まった 錠')" "$(L | grep -c '^止まった 8')" \
  "$(L | grep -c '^先を越された\|^錠 \|^後に回した')" "$(L | grep -c '^先を越された')" "$(L | grep -c '^錠 ')" "$(L | grep -c '^後に回した')" \
  "$pushed" "$kept" "$lost" "${lostlist:+（$lostlist）}" "$(echo "$lostlist" | grep -q tadai && echo いいえ || echo はい)"
for k in 1 2 3 4 5 6 7 8; do echo "p$k: $(tr '\n' '/' < "$ROOT/log/p$k" 2>/dev/null)"; done
