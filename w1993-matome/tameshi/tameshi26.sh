#!/usr/bin/env bash
# 紙 1993 する事 4：w1993-matome/ireru26.ps1 を写しの家（%TEMP%）で通す。一回に一つの場合（前面の一手を短くするため）。
#   本物の ~/.claude は読むだけ（写しの家の元に、本物の今の字を写す）。
#   bash tameshi26.sh <場合> [写しの置き場]
#   場合：hairu nidome modosu modosu2 hairu2 saki1982 saki1984 saki1980-1981 chigau miru motochigau otosu-ato otosu-naka matsu-kiri matsu-aku
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
W="$(cygpath -w "$REPO")"
CASE="$1"
T="${2:-$(cygpath -u "${TEMP:-/tmp}")/w1993-tameshi}"
mkdir -p "$T"
KEKKA="$REPO/w1993-matome/tameshi/kekka-tameshi26.txt"
RH="$HOME/.claude"
NAMES="kensan.js kami-matsu.js hooks-w1166/sumi-gate.js reboot-soon.js turn-mark.js hayaku-ban.js heiretsu-check.js idle-wake.js mimawari-w953.js queue-next.js shadow-run.js stop-steps.js tsumari-ban.js push-plan.ps1 kumo-wait.ps1 jam-watch.ps1 hooks-w1166/block-wait.js nidaime-iki.ps1 nidaime-shigoto.ps1"
mkie() {   # $1 = 家の道（本物の今の字の写し）
  mkdir -p "$1/hooks-w1166"
  for n in $NAMES settings.json push-mine.ps1 kami-in.js hataraki-dai.ps1 hooks-w1166/mae-timeout.js hooks-w1166/byou-tasu.js hooks-w1166/heavy-local.js; do
    [ -f "$RH/$n" ] && cp "$RH/$n" "$1/$n"
  done
}
run() {   # $1 = 家・残り = 引数
  local ie="$1"; shift
  timeout 55 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1993-matome/ireru26.ps1")" -Src "$W" -Ie "$(cygpath -w "$ie")" -NoKekka -LockName "Local\\w1993-tameshi-$$" -WaitStepSec 0.5 "$@" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r'
}
sh8() { if [ -f "$1" ]; then sha256sum "$1" | cut -c1-8; else echo nai; fi; }
snap() { local s=""; for n in $NAMES settings.json; do s="$s $(sh8 "$1/$n")"; done; echo "$s"; }
katachi() { node "$REPO/w1993-matome/settings-tasu.js" katachi "$(cygpath -w "$1/settings.json")" 667410bf5151bbe58f8ecd415d29ca101208373d9f80b2b457265575b6ab7479 "$(cygpath -w "$1/hooks-w1166/sumi-gate.js" | tr '\\' '/')"; }
MAE_SNAP="$(snap "$RH")"
ATO8="93f1d020 eba81d5f 688e8c92 789a2fc6 2afbc899 8629289a 7ba79781 a12b6134 fc6f58d7 04f40975 7d5a3e25 24672f58 9a0d42ef 2244f9da 88771279 721fe7a2 5627ffe5 0a3ff4ce 0cd24d69"
atook() { local s; s="$(snap "$1")"; [ "$(echo $s | cut -d' ' -f1-19)" = "$ATO8" ] && [ "$(katachi "$1")" = "ato" ]; }
say() { local o="$1" r="$2" what="$3"; local t; t=$(printf '%s\n  %s\n%s %s %s\n' "$(date '+%m-%d %H:%M:%S')" "$o" "$r" "$CASE" "$what"); local wh; wh="$(cygpath -w "$HOME")"; t="${t//"$wh"/\~}"; t="${t//"$HOME"/\~}"; echo "$t"; echo "$t" >> "$KEKKA"; }
# 写しの家は毎回新しい名（消さない）。hairu〜hairu2 は同じ家を続けて使う（道は $T/A.path）
nie() { mktemp -d "$T/ie-$1-XXXX"; }
if [ "$CASE" = hairu ]; then A="$(nie a)"; echo "$A" > "$T/A.path"; else A="$(cat "$T/A.path" 2>/dev/null)"; fi
case "$CASE" in
  hairu)   mkie "$A"; o=$(run "$A"); atook "$A" && [[ "$o" == *"入れた（十九とも後の字"* ]] && r=ok || r=NG; say "$o" $r "入る：十九とも後の字・settings は ato（$(katachi "$A")）" ;;
  nidome)  b="$(snap "$A")"; o=$(run "$A"); [[ "$o" == *"もう入っている"* && "$(snap "$A")" == "$b" ]] && r=ok || r=NG; say "$o" $r "二度貼る：何も変えない" ;;
  modosu)  o=$(run "$A" -Modosu); s="$(snap "$A")"
           # 前に無かった三つ（kensan・kami-matsu・sumi-gate）は残る。ほかの十六と settings.json は本物の今の字と同じ
           want="$(echo $MAE_SNAP | cut -d' ' -f4-20)"; got="$(echo $s | cut -d' ' -f4-20)"
           [[ "$o" == *"戻した（"* && "$want" == "$got" && "$(katachi "$A")" == "mae" && -f "$A/kensan.js" ]] && r=ok || r=NG; say "$o" $r "戻る：十六と settings.json が前の字（settings $(sh8 "$A/settings.json")）・前に無かった物は残る" ;;
  modosu2) b="$(snap "$A")"; o=$(run "$A" -Modosu); [[ "$o" == *"もう戻っている"* && "$(snap "$A")" == "$b" ]] && r=ok || r=NG; say "$o" $r "戻るを二度：何も変えない" ;;
  hairu2)  o=$(run "$A"); atook "$A" && [[ "$o" == *"入れた（"* ]] && r=ok || r=NG; say "$o" $r "戻した後にまた入る" ;;
  saki1982) B="$(nie 82)"; mkie "$B"; cp "$REPO/w1982-kensan/ato/nidaime-shigoto.ps1" "$REPO/w1982-kensan/ato/kensan.js" "$B/"; o=$(run "$B"); atook "$B" && [[ "$o" == *"入れた（"* ]] && r=ok || r=NG; say "$o" $r "紙 1982 だけ先に貼った家（shigoto 7dba2b46・kensan.js 在る）にも入る" ;;
  saki1984) B="$(nie 84)"; mkie "$B"; cp "$REPO/w1984-matsu/ato/nidaime-shigoto.ps1" "$REPO/w1984-matsu/ato/nidaime-iki.ps1" "$REPO/w1984-matsu/ato/kami-matsu.js" "$B/"; o=$(run "$B"); atook "$B" && [[ "$o" == *"入れた（"* ]] && r=ok || r=NG; say "$o" $r "紙 1984 だけ先に貼った家（shigoto 7d8a5157・iki 0a3ff4ce）にも入る" ;;
  saki1980-1981) B="$(nie 8081)"; mkie "$B"; cp "$REPO/w1945-haru/w1980/ato/block-wait.js" "$REPO/w1981-sumi/sumi-gate.js" "$B/hooks-w1166/"
           node "$REPO/w1993-matome/settings-tasu.js" tasu "$(cygpath -w "$B/settings.json")" 667410bf5151bbe58f8ecd415d29ca101208373d9f80b2b457265575b6ab7479 "$(cygpath -w "$B/hooks-w1166/sumi-gate.js" | tr '\\' '/')" "$(cygpath -w "$T/s8081.json")" >/dev/null && cp "$T/s8081.json" "$B/settings.json"
           s0=$(sh8 "$B/settings.json"); o=$(run "$B"); atook "$B" && [[ "$o" == *"入れた（"* && "$(sh8 "$B/settings.json")" == "$s0" ]] && r=ok || r=NG; say "$o" $r "紙 1980・1981 を先に貼った家（block-wait 5627ffe5・settings ato）にも入る・settings は替えない" ;;
  chigau)  B="$(nie chigau)"; mkie "$B"; printf '#other\n' >> "$B/nidaime-shigoto.ps1"; b="$(snap "$B")"; o=$(run "$B"); [[ "$o" == *"前の形でも後の形でもない"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "指紋違い（shigoto）：何も変えない" ;;
  miru)    B="$(nie miru)"; mkie "$B"; printf '//x\n' >> "$B/kami-in.js"; b="$(snap "$B")"; o=$(run "$B"); [[ "$o" == *"替えない六つの指紋が前提と違う"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "替えない物の違い（kami-in.js）：何も変えない" ;;
  motochigau) F="$(mktemp -d "$T/src-XXXX")"; cp -r "$REPO/w1993-matome" "$F/"; printf '//y\n' >> "$F/w1993-matome/ato/kami-matsu.js"
           B="$(nie moto)"; mkie "$B"; b="$(snap "$B")"
           o=$(timeout 55 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1993-matome/ireru26.ps1")" -Src "$(cygpath -w "$F")" -Ie "$(cygpath -w "$B")" -NoKekka -LockName "Local\\w1993-tameshi-$$" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
           [[ "$o" == *"元の SHA256 が違う"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "元の字違い：何も変えない" ;;
  otosu-ato)  B="$(nie oa)"; mkie "$B"; b="$(snap "$B")"; o=$(run "$B" -Otosu ato); s="$(snap "$B")"
           [[ "$o" == *"始める前の字に戻した"* && "$(echo $s | cut -d' ' -f4-20)" == "$(echo $b | cut -d' ' -f4-20)" ]] && r=ok || r=NG; say "$o" $r "置いた後に崩れる：十六と settings.json を前の字に戻した（前に無かった三つは残る）" ;;
  otosu-naka) B="$(nie on)"; mkie "$B"; b="$(snap "$B")"; o=$(run "$B" -Otosu naka); s="$(snap "$B")"
           [[ "$o" == *"始める前の字に戻した"* && "$(echo $s | cut -d' ' -f4-20)" == "$(echo $b | cut -d' ' -f4-20)" ]] && r=ok || r=NG; say "$o" $r "三つ目で落ちる：前の字に戻した" ;;
  matsu-kiri) B="$(nie mk)"; mkie "$B"; pp=$(powershell -NoProfile -Command '(Get-Process -Name explorer | Select-Object -First 1).Id' | tr -d '\r'); printf '%s' "$pp" > "$B/nidaime-slot-1.lock"; b="$(snap "$B")"
           o=$(run "$B" -WaitMaxMin 0.1); [[ "$o" == *"待っても動いたまま"* && "$(snap "$B")" == "$b" ]] && r=ok || r=NG; say "$o" $r "紙が走っている（slot の錠に生きた pid）：待ち切って何も変えない" ;;
  matsu-aku)  B="$(nie ma)"; mkie "$B"
           pp=$(powershell -NoProfile -Command '(Start-Process -PassThru -WindowStyle Hidden powershell -ArgumentList "-NoProfile","-Command","Start-Sleep 8").Id' | tr -d '\r'); printf '%s' "$pp" > "$B/nidaime-shigoto.lock"
           o=$(run "$B" -WaitMaxMin 0.5); atook "$B" && [[ "$o" == *"秒待った"* && "$o" == *"入れた（"* ]] && r=ok || r=NG; say "$o" $r "紙が走っている間は待ち、終わったら入る" ;;
  *) echo "場合が無い：$CASE"; exit 2 ;;
esac
[ "$r" = ok ]
