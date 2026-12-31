#!/bin/bash
# 紙 2008（枠 1250 足し2）：直した ireru30.ps1（作業の木の字）を一代目の家の写し（%TEMP%）で通す。本物の ~/.claude（一代目の家）には入れない（写しの元として読むだけ）。
#   家の写しは ireru30-tameshi.sh の M（ireru28 の前の一代目の家）と同じ作り。元（-Src）は origin/main の字に、この紙で直した二つ
#   （w2002-ichi/ireru29.ps1・w2002-ichi/ato/nidaime-shigoto.ps1）だけ作業の木の字を重ねた所。本物の予定表には登録しない（-YoteiMane）。gh は呼ばない（-NoKekka・数えは -FakeOut）。
#   数え（足し1）は 30 分を 0 分に縮めて -Kazoe で回す：一人に絞った時は異変が一回出る・四人で働く時は出ない・二代目に譲っている間の紙は待つ紙に数えない。
#   使い方：bash ireru30-ninzu.sh <置き場>（終わりに、入った家の道を「家：」で出す＝ninzu12.ps1 -IeMoto に渡す）
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../.." && pwd)"
T="${1:?置き場}"; mkdir -p "$T"
DORE="${2:-zenbu}"   # zenbu／ireru（入る・二度入れるだけ）／kazoe（数えだけ・同じ置き場で ireru の後に）
I="$(cygpath -w "$REPO/w2002-ichi/ireru30.ps1")"
LK="Local\\tameshi2008-$$"
RH="$HOME/.claude"
crlf() { sed 's/$/\r/' "$1" > "$2"; }
OK=0; NG=0
hantei() { if eval "$1"; then OK=$((OK+1)); echo "  OK $2"; else NG=$((NG+1)); echo "  NG $2"; fi; }
if [ "$DORE" != kazoe ]; then
S="$T/src"
for p in w1988-ichi/ireru28.ps1 w2002-ichi/ireru29.ps1 \
         w1988-ichi/ato/push-mine.ps1 w1988-ichi/ato/omosa-kazoe.js w1988-ichi/ato/kumo-set.ps1 w1988-ichi/ato/block-wait.js w1923-ichi/dai-ichidai.json \
         w2002-ichi/ato/hataraki-dai.ps1 w2002-ichi/ato/nidaime-shigoto.ps1 w2002-ichi/dai-ichidai.json w1945-haru/ato/sagyouba.ps1 w1945-haru/ato/kami-in.js \
         w1993-matome/ato/kami-matsu.js w1993-matome/ato/kensan.js w1993-matome/ato/nidaime-iki.ps1; do
  mkdir -p "$S/$(dirname $p)"
  case $p in
    w2002-ichi/ireru29.ps1|w2002-ichi/ato/nidaime-shigoto.ps1) tr -d '\r' < "$REPO/$p" > "$S/$p" ;;
    *) timeout 20 git -C "$REPO" show "origin/main:$p" | tr -d '\r' > "$S/$p" ;;
  esac
done
M="$T/moto-ie"; mkdir -p "$M"
for n in push-mine.ps1 omosa-kazoe.js kumo-set.ps1 block-wait.js git-push.ps1; do timeout 20 git -C "$REPO" show "origin/main:w1988-ichi/moto/$n" | tr -d '\r' > "$T/x"; crlf "$T/x" "$M/$n"; done
timeout 20 git -C "$REPO" show origin/main:w1946-ichi/ato/git-heavy.sh | tr -d '\r' > "$M/git-heavy.sh"
for n in kakari.js jou.js secret-gate.js run-hidden.vbs; do cp "$RH/$n" "$M/$n"; done
printf 'first\r\n' > "$M/machine-role.txt"
git init -q "$T/clone" && git -C "$T/clone" config core.hooksPath .githooks
mkdir -p "$T/bin"; printf 'x' > "$T/bin/claude.exe"
CL="$(cygpath -w "$T/clone")"; CX="$(cygpath -w "$T/bin/claude.exe")"; SRCW="$(cygpath -w "$S")"
run() { local d=$1; shift
  OUT=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/ie-$d")" -Clone "$CL" -ClaudeExe "$CX" -LockName "$LK" -NoKekka -NoKazoe "$@" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r'; echo "RC=${PIPESTATUS[0]}")
  RC=$(echo "$OUT" | tail -1 | sed 's/^RC=//'); OUT=$(echo "$OUT" | sed '$d'); echo "$OUT" | grep -E '^ireru30:' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<T>#g"; }
sha8() { if [ -f "$1" ]; then tr -d '\r' < "$1" | sha256sum | cut -c1-8; else echo '-'; fi; }
echo "== hairu"
mkdir -p "$T/ie-hairu" "$T/yt-hairu"; cp -r "$M/." "$T/ie-hairu/"
run hairu -Src "$SRCW" -YoteiMane "$(cygpath -w "$T/yt-hairu")"
hantei '[ "$RC" = 0 ] && [ "$(sha8 "$T/ie-hairu/nidaime-shigoto.ps1")" = 2bcd6d02 ] && [[ "$OUT" == *"予定表 ClaudeIchidaiHataraki：登録した"* ]]' "入る（shigoto $(sha8 "$T/ie-hairu/nidaime-shigoto.ps1")・hataraki-dai.json $(sha8 "$T/ie-hairu/hataraki-dai.json")・予定表は写しの控え）"
echo "== nidome"
run hairu -Src "$SRCW" -YoteiMane "$(cygpath -w "$T/yt-hairu")"
hantei '[ "$RC" = 0 ] && [[ "$OUT" == *"ireru29：もう入っている"* ]]' '二度入れる（もう入っている）'
fi
sha8() { if [ -f "$1" ]; then tr -d '\r' < "$1" | sha256sum | cut -c1-8; else echo '-'; fi; }
# 数え：入った家の写しに、並びの控え・錠・印を置いて -Kazoe（0 分）
kazoe() { local d=$1 hito=$2 yuz=$3; local K="$T/kz-$d"; mkdir -p "$K/nidaime-run"; cp "$T/ie-hairu/hataraki-dai.json" "$K/"
  : > "$K/nidaime-list-shigoto.txt"; for i in $(seq -w 1 12); do printf 'w9208-ichi-%s.md\r\n' "$i" >> "$K/nidaime-list-shigoto.txt"; done
  printf '' > "$K/nidaime-list-kekka.txt"
  local wp; wp=$(cat /proc/$$/winpid)   # 生きた pid＝この試しの bash の Windows の pid
  for i in $(seq 1 "$hito"); do printf '%s' "$wp" > "$K/nidaime-slot-$i.lock"; printf '%s|0' "$wp" > "$K/nidaime-run/w9208-ichi-$(printf %02d $i).md.txt"; done
  : > "$K/nidaime-yuzuri.tsv"; now=$(date +%s)
  for i in $(seq -w 1 12); do if [ "$yuz" = ima ]; then printf 'w9208-ichi-%s.md\t%s\r\n' "$i" "$now" >> "$K/nidaime-yuzuri.tsv"; fi; done
  KOUT=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Kazoe -Ie "$(cygpath -w "$K")" -KazoeMin 0 -FakeOut "$(cygpath -w "$K/okurite")" -FakeFreeMb 20000 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
  echo "$KOUT" | grep -E '^ireru30:' | sed 's/^/    /'; }
if [ "$DORE" != ireru ]; then
echo "== kazoe（30 分は 0 分に縮めた・空きは偽の 20000 MB）"
kazoe hitori 1 nashi; hantei '[ -f "$T/kz-hitori/okurite/w2008-ninzu-ihen-ichidai.md" ] && [ -f "$T/kz-hitori/okurite/w2008-kazoe30-ichidai.md" ]' '一人に絞った時：異変が一回出る'
kazoe yonin 4 nashi; hantei '[ ! -f "$T/kz-yonin/okurite/w2008-ninzu-ihen-ichidai.md" ] && [ -f "$T/kz-yonin/okurite/w2008-kazoe30-ichidai.md" ]' '四人で働く時：異変は出ない'
kazoe yuzuru 1 ima; hantei '[ ! -f "$T/kz-yuzuru/okurite/w2008-ninzu-ihen-ichidai.md" ]' '一人でも、待つ紙が全部二代目に譲っている間（600 秒の内）なら異変は出ない'
fi
echo "計 OK $OK・NG $NG"
echo "家：$(cygpath -w "$T/ie-hairu")"
[ $NG -eq 0 ]
