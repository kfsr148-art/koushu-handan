#!/usr/bin/env bash
# 紙 1993 の「同」：ireru26 を入れた後の写しの家（ichimai.sh ie で作った家）に入った字を、前の紙の同時の試しに掛ける。12 人同時で二回。
#   bash doji.sh <段>   段：matsu（kami-matsu.js・二重に取った紙・同じ道が重なって動いた数／紙 1984 の tameshi26.js）／
#        kensan（kensan.js --kiroku・失われた行／紙 1982 の doji12.js）／sumi-setup・sumi-1・sumi-2（sumi-gate.js・間違って止めた数／紙 1981 の doji12.js）
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
T="$(cygpath -u "${TEMP:-/tmp}")/w1993-ichimai"
KEKKA="$REPO/w1993-matome/tameshi/kekka-doji.txt"
H="$(cat "$T/H.path")"; HW="$(cygpath -w "$H")"
say() { local t="$1"; local wh; wh="$(cygpath -w "$HOME")"; t="${t//"$wh"/\~}"; t="${t//"$HOME"/\~}"; echo "$t"; printf '%s\n' "$t" >> "$KEKKA"; }
GATE="$(cygpath -w "$H/hooks-w1166/sumi-gate.js")"
case "$1" in
  matsu)  o=$(timeout 58 node "$(cygpath -w "$REPO/w1984-matsu/tameshi/tameshi26.js")" "$HW\\kami-matsu.js" 2>&1); say "$(printf '%s matsu（入った kami-matsu.js %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sha256sum "$H/kami-matsu.js" | cut -c1-8)" "$(echo "$o" | grep -i 'dou\|all ok\|^NG' | sed 's/^/  /')")"; ! echo "$o" | grep -q '^NG' && echo "$o" | grep -q 'dou round 2' ;;
  kensan) O="$(mktemp -d "$T/oki-XXXX")"; o=$(timeout 58 node "$(cygpath -w "$REPO/w1982-kensan/tameshi/doji12.js")" "$HW\\kensan.js" "$(cygpath -w "$REPO")" "$(cygpath -w "$O")" "$(cygpath -w "$REPO/w1982-kensan/tameshi/kumi")" 2>&1); say "$(printf '%s kensan（入った kensan.js %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sha256sum "$H/kensan.js" | cut -c1-8)" "$(echo "$o" | sed 's/^/  /')")" ;;
  sumi-setup) o=$(SUMI_GATE="$GATE" timeout 58 node "$(cygpath -w "$REPO/w1981-sumi/tameshi/doji12.js")" setup 2>&1 | grep -v '^warning'); echo "$o" | grep '^DOJI_HOME=' | cut -d= -f2- > "$T/DOJI.path"; say "$(printf '%s sumi-setup（入った sumi-gate.js %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sha256sum "$H/hooks-w1166/sumi-gate.js" | cut -c1-8)" "$(echo "$o" | sed 's/^/  /')")" ;;
  sumi-1|sumi-2) k="${1#sumi-}"; o=$(DOJI_HOME="$(cat "$T/DOJI.path")" SUMI_GATE="$GATE" timeout 58 node "$(cygpath -w "$REPO/w1981-sumi/tameshi/doji12.js")" run "$k" 2>&1 | grep -v '^warning'); say "$(printf '%s sumi 回 %s（入った sumi-gate.js）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$k" "$(echo "$o" | sed 's/^/  /')")" ;;
  *) echo "段が無い：$1"; exit 2 ;;
esac
