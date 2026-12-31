#!/usr/bin/env bash
# 紙 1998 する事 3：w1998-matome/ireru27.ps1 を写しの家（%TEMP%）で通す。一回に一つの場合（前面の一手を短くするため）。w1993-matome/tameshi/tameshi26.sh と同じ作り。
#   本物の ~/.claude は読むだけ（写しの家の元に、本物の今の字を写す）。
#   bash tameshi27.sh <場合> [写しの置き場]
#   場合：hairu nidome modosu modosu2 hairu2 chigau miru motochigau otosu-ato otosu-naka matsu-kiri matsu-aku
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
W="$(cygpath -w "$REPO")"
CASE="$1"
T="${2:-$(cygpath -u "${TEMP:-/tmp}")/w1998-tameshi}"
mkdir -p "$T"
KEKKA="$REPO/w1998-matome/tameshi/kekka-tameshi27.txt"
RH="$HOME/.claude"
NAMES="hooks-w1166/kugiri.js hooks-w1811/kai/lib/shouko.js hooks-w1811/151/completion-hook.py hooks-w1166/butsukari.js hooks-w1166/block-wait.js hooks-w1166/kan-no-shiri.js"
MIRU="hooks-w1166/mae-timeout.js hooks-w1166/byou-tasu.js hooks-w1166/heavy-local.js hooks-w1166/tome-kiroku.js hooks-w1811/issho.js"
mkie() {   # $1 = 家の道（本物の今の字の写し）
  for n in $NAMES $MIRU settings.json; do
    if [ -f "$RH/$n" ]; then mkdir -p "$1/$(dirname "$n")"; cp "$RH/$n" "$1/$n"; fi
  done
}
run() {   # $1 = 家・残り = 引数
  local ie="$1"; shift
  timeout 55 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1998-matome/ireru27.ps1")" -Src "$W" -Ie "$(cygpath -w "$ie")" -NoKekka -LockName "Local\\w1998-tameshi-$$" -WaitStepSec 0.5 "$@" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r'
}
sh8() { if [ -f "$1" ]; then sha256sum "$1" | cut -c1-8; else echo nai; fi; }
snap() { local s=""; for n in $NAMES settings.json; do s="$s $(sh8 "$1/$n")"; done; echo "$s"; }
MAE_SNAP="$(snap "$RH")"
ATO8="43ec967b 8eb4154d 57895382 891d008e 536954b5 a8ffea26"
atook() { [ "$(echo $(snap "$1") | cut -d' ' -f1-6)" = "$ATO8" ] && [ "$(sh8 "$1/settings.json")" = "$(sh8 "$RH/settings.json")" ]; }
say() { local o="$1" r="$2" what="$3"; local t; t=$(printf '%s\n  %s\n%s %s %s\n' "$(date '+%m-%d %H:%M:%S')" "$o" "$r" "$CASE" "$what"); local wh; wh="$(cygpath -w "$HOME")"; t="${t//"$wh"/\~}"; t="${t//"$HOME"/\~}"; echo "$t"; echo "$t" >> "$KEKKA"; }
# 写しの家は毎回新しい名（消さない）。hairu〜hairu2 は同じ家を続けて使う（道は $T/A.path）
nie() { mktemp -d "$T/ie-$1-XXXX"; }
if [ "$CASE" = hairu ]; then A="$(nie a)"; echo "$A" > "$T/A.path"; else A="$(cat "$T/A.path" 2>/dev/null)"; fi
case "$CASE" in
  hairu)   mkie "$A"; o=$(run "$A"); atook "$A" && [[ "$o" == *"入れた（六つとも後の字"* ]] && r=ok || r=NG; say "$o" $r "入る：六つとも後の字・settings.json は前と同じ字（$(sh8 "$A/settings.json")）" ;;
  nidome)  b="$(snap "$A")"; o=$(run "$A"); [[ "$o" == *"もう入っている"* && "$(snap "$A")" == "$b" ]] && r=ok || r=NG; say "$o" $r "二度貼る：何も変えない" ;;
  modosu)  o=$(run "$A" -Modosu); s="$(snap "$A")"
           # 前に無かった kugiri.js は残る。ほかの五つと settings.json は本物の今の字と同じ
           want="$(echo $MAE_SNAP | cut -d' ' -f2-7)"; got="$(echo $s | cut -d' ' -f2-7)"
           [[ "$o" == *"戻した（"* && "$want" == "$got" && -f "$A/hooks-w1166/kugiri.js" ]] && r=ok || r=NG; say "$o" $r "戻る：五つと settings.json が前の字（shouko $(sh8 "$A/hooks-w1811/kai/lib/shouko.js")・block-wait $(sh8 "$A/hooks-w1166/block-wait.js")）・前に無かった kugiri.js は残る" ;;
  modosu2) b="$(snap "$A")"; o=$(run "$A" -Modosu); [[ "$o" == *"もう戻っている"* && "$(snap "$A")" == "$b" ]] && r=ok || r=NG; say "$o" $r "戻るを二度：何も変えない" ;;
  hairu2)  o=$(run "$A"); atook "$A" && [[ "$o" == *"入れた（"* ]] && r=ok || r=NG; say "$o" $r "戻した後にまた入る" ;;
  chigau)  B="$(nie chigau)"; mkie "$B"; printf '//other\n' >> "$B/hooks-w1166/butsukari.js"; b="$(snap "$B")"; o=$(run "$B"); [[ "$o" == *"前の形でも後の形でもない"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "指紋違い（butsukari.js）：何も変えない" ;;
  miru)    B="$(nie miru)"; mkie "$B"; printf '//x\n' >> "$B/hooks-w1166/heavy-local.js"; b="$(snap "$B")"; o=$(run "$B"); [[ "$o" == *"替えない五つの指紋が前提と違う"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "替えない物の違い（heavy-local.js）：何も変えない" ;;
  motochigau) F="$(mktemp -d "$T/src-XXXX")"; cp -r "$REPO/w1998-matome" "$F/"; printf '//y\n' >> "$F/w1998-matome/ato/hooks-w1166/kugiri.js"
           B="$(nie moto)"; mkie "$B"; b="$(snap "$B")"
           o=$(timeout 55 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1998-matome/ireru27.ps1")" -Src "$(cygpath -w "$F")" -Ie "$(cygpath -w "$B")" -NoKekka -LockName "Local\\w1998-tameshi-$$" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
           [[ "$o" == *"元の SHA256 が違う"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "元の字違い：何も変えない" ;;
  otosu-ato)  B="$(nie oa)"; mkie "$B"; b="$(snap "$B")"; o=$(run "$B" -Otosu ato); s="$(snap "$B")"
           [[ "$o" == *"始める前の字に戻した"* && "$(echo $s | cut -d' ' -f2-7)" == "$(echo $b | cut -d' ' -f2-7)" ]] && r=ok || r=NG; say "$o" $r "置いた後に崩れる：五つと settings.json を前の字に戻した（前に無かった kugiri.js は残る）" ;;
  otosu-naka) B="$(nie on)"; mkie "$B"; b="$(snap "$B")"; o=$(run "$B" -Otosu naka); s="$(snap "$B")"
           [[ "$o" == *"始める前の字に戻した"* && "$(echo $s | cut -d' ' -f2-7)" == "$(echo $b | cut -d' ' -f2-7)" ]] && r=ok || r=NG; say "$o" $r "三つ目で落ちる：前の字に戻した" ;;
  matsu-kiri) B="$(nie mk)"; mkie "$B"; pp=$(powershell -NoProfile -Command '(Get-Process -Name explorer | Select-Object -First 1).Id' | tr -d '\r'); printf '%s' "$pp" > "$B/nidaime-slot-1.lock"; b="$(snap "$B")"
           o=$(run "$B" -WaitMaxMin 0.1); [[ "$o" == *"待っても動いたまま"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "紙が走っている（slot の錠に生きた pid）：待ち切って何も変えない" ;;
  matsu-aku)  B="$(nie ma)"; mkie "$B"
           pp=$(powershell -NoProfile -Command '(Start-Process -PassThru -WindowStyle Hidden powershell -ArgumentList "-NoProfile","-Command","Start-Sleep 8").Id' | tr -d '\r'); printf '%s' "$pp" > "$B/nidaime-shigoto.lock"
           o=$(run "$B" -WaitMaxMin 0.5); atook "$B" && [[ "$o" == *"秒待った"* && "$o" == *"入れた（"* ]] && r=ok || r=NG; say "$o" $r "紙が走っている間は待ち、終わったら入る" ;;
  *) echo "場合が無い：$CASE"; exit 2 ;;
esac
[ "$r" = ok ]
