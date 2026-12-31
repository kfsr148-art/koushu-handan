#!/usr/bin/env bash
# 紙 1984 する事 5：ireru26.ps1 を写しの家（%TEMP%）で、入る・もう入っている・戻る（置いた後に崩す／途中で落ちる）・指紋違い・替えない物の違い を通す。
#   本物の ~/.claude は読むだけ（写しの家の元に、ireru23 の後の字＝main の w1945-haru/ato/ と、替えない物の今の字を写す）。
#   bash tameshi26-ireru.sh <clone の道>
set -u
REPO="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
W="$(cygpath -w "$REPO")"
T="$(mktemp -d "$(cygpath -u "${TEMP:-/tmp}")/w1984-ireru-XXXX")"
ng=0
mkie() {   # $1 = 家の道
  mkdir -p "$1/hooks-w1166"
  cp "$REPO/w1945-haru/ato/nidaime-shigoto.ps1" "$REPO/w1945-haru/ato/nidaime-iki.ps1" "$REPO/w1945-haru/ato/kami-in.js" "$REPO/w1945-haru/ato/hataraki-dai.ps1" "$1/"
  cp "$HOME/.claude/push-mine.ps1" "$1/"; cp "$HOME/.claude/hooks-w1166/mae-timeout.js" "$1/hooks-w1166/"
}
run() {   # $1 = 家・残り = 引数
  local ie="$1"; shift
  timeout 50 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1984-matsu/ireru26.ps1")" -Src "$W" -Ie "$(cygpath -w "$ie")" -NoKekka -LockName "Local\\w1984-tameshi-$$" -WaitStepSec 0.2 -WaitMaxMin 0.05 "$@" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r'
}
sh8() { sha256sum "$1" 2>/dev/null | cut -c1-8 || echo nai; }
check() { if [ "$1" = "1" ]; then echo "ok $2"; else echo "NG $2"; ng=$((ng+1)); fi; }

# 1 入る
A="$T/ie-a"; mkie "$A"; o=$(run "$A"); echo "  $o"
[[ "$o" == *"入れた（三つとも後の字"* && "$(sh8 "$A/nidaime-shigoto.ps1")" == "7d8a5157" && "$(sh8 "$A/nidaime-iki.ps1")" == "0a3ff4ce" && "$(sh8 "$A/kami-matsu.js")" == "eba81d5f" ]] && r=1 || r=0
check $r "1 enters: the three are the after text"
# 2 もう入っている
o=$(run "$A"); echo "  $o"; [[ "$o" == *"もう入っている"* ]] && r=1 || r=0; check $r "2 run again: already in, nothing changed"
# 3 戻る（置いた後に崩す）
B="$T/ie-b"; mkie "$B"; o=$(run "$B" -Otosu ato); echo "  $o"
[[ "$o" == *"戻した"* && "$(sh8 "$B/nidaime-shigoto.ps1")" == "19e90426" && "$(sh8 "$B/nidaime-iki.ps1")" == "2aefa3a7" ]] && r=1 || r=0
check $r "3 broken after putting: back to the before text (shigoto 19e90426, iki 2aefa3a7)"
# 4 戻る（二つ目で落ちる）
C="$T/ie-c"; mkie "$C"; o=$(run "$C" -Otosu naka); echo "  $o"
[[ "$o" == *"戻した"* && "$(sh8 "$C/nidaime-shigoto.ps1")" == "19e90426" && "$(sh8 "$C/nidaime-iki.ps1")" == "2aefa3a7" ]] && r=1 || r=0
check $r "4 falls at the 2nd: back to the before text"
# 5 指紋違い（家の shigoto が受けない字）
D="$T/ie-d"; mkie "$D"; printf '#other\n' >> "$D/nidaime-shigoto.ps1"; m0=$(sh8 "$D/nidaime-shigoto.ps1"); o=$(run "$D"); echo "  $o"
[[ "$o" == *"前の形でも後の形でもない"* && "$(sh8 "$D/nidaime-shigoto.ps1")" == "$m0" && ! -e "$D/kami-matsu.js" ]] && r=1 || r=0
check $r "5 fingerprint differs: nothing changed"
# 6 替えない物の違い（kami-in.js が ireru23 の後の字でない）
E="$T/ie-e"; mkie "$E"; printf '//x\n' >> "$E/kami-in.js"; o=$(run "$E"); echo "  $o"
[[ "$o" == *"替えない五つの指紋が前提と違う"* && "$(sh8 "$E/nidaime-shigoto.ps1")" == "19e90426" ]] && r=1 || r=0
check $r "6 a kept file differs (kami-in.js): nothing changed"
# 7 元の字が違う（元の kami-matsu.js を崩した写しの倉）
F="$T/src"; mkdir -p "$F/w1984-matsu/ato"; cp "$REPO/w1984-matsu/ato/"* "$F/w1984-matsu/ato/"; printf '//y\n' >> "$F/w1984-matsu/ato/kami-matsu.js"
G="$T/ie-g"; mkie "$G"; o=$(timeout 50 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1984-matsu/ireru26.ps1")" -Src "$(cygpath -w "$F")" -Ie "$(cygpath -w "$G")" -NoKekka -LockName "Local\\w1984-tameshi-$$" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r'); echo "  $o"
[[ "$o" == *"元の SHA256 が違う"* && "$(sh8 "$G/nidaime-shigoto.ps1")" == "19e90426" ]] && r=1 || r=0
check $r "7 source text differs: nothing changed"
# 8 走っている紙を待つ（slot の錠に生きた pid）→ 待ち切りで入れない
H="$T/ie-h"; mkie "$H"
pp=$(powershell -NoProfile -Command '(Get-Process -Name explorer | Select-Object -First 1).Id' | tr -d '\r'); printf '%s' "$pp" > "$H/nidaime-slot-1.lock"
o=$(run "$H"); echo "  $o"; [[ "$o" == *"待っても動いたまま"* && "$(sh8 "$H/nidaime-shigoto.ps1")" == "19e90426" ]] && r=1 || r=0
check $r "8 a paper runs (live slot lock): waits, then not put"
echo "copy homes: $T"
if [ $ng -eq 0 ]; then echo "all ok (ireru26)"; else echo "NG $ng"; exit 1; fi
