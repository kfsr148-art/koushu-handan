#!/bin/bash
# 紙 2003 する事 3：ireru30.ps1 を一代目の家の写し（%TEMP%）で試す。本物の ~/.claude は写しの元として読むだけ（書かない）。本物の予定表には登録しない（-YoteiMane）。
#   家の写し＝ireru28 の前の一代目の家：w1988-ichi/moto の四つと git-push.ps1 を CRLF にした字・w1946-ichi/ato/git-heavy.sh・
#     kakari.js・jou.js・secret-gate.js・run-hidden.vbs は本物の字の写し・machine-role.txt は first・hataraki-dai.json と働き手の台本は無い。
#   元（-Src）は、この倉の HEAD の LF の字を置き場に出した所（GitHub の raw と同じ字）。ireru30.ps1 は作業場の字。押しの錠は試しの名。
#   使い方：bash ireru30-tameshi.sh <置き場> <名…>（名を渡さなければ全部。同じ置き場で続けて回す：modosu は hairu の家を使う）
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../.." && pwd)"
T="${1:?置き場}"; shift; mkdir -p "$T"
CASES="${*:-hairu nidome yotei-aru tomaru28 tomaru29 kotowaru motochigau iemane modosu modosu2 saihairu}"
I="$(cygpath -w "$REPO/w2002-ichi/ireru30.ps1")"
LK="Local\\tameshi2003-$$"
RH="$HOME/.claude"
NAMES="push-mine.ps1 omosa-kazoe.js kumo-set.ps1 block-wait.js hataraki-dai.json hataraki-dai.ps1 sagyouba.ps1 kami-in.js kami-matsu.js kensan.js nidaime-iki.ps1 nidaime-shigoto.ps1"
crlf() { sed 's/$/\r/' "$1" > "$2"; }
S="$T/src"
if [ ! -d "$S" ]; then
  for p in w1988-ichi/ireru28.ps1 w2002-ichi/ireru29.ps1 \
           w1988-ichi/ato/push-mine.ps1 w1988-ichi/ato/omosa-kazoe.js w1988-ichi/ato/kumo-set.ps1 w1988-ichi/ato/block-wait.js w1923-ichi/dai-ichidai.json \
           w2002-ichi/ato/hataraki-dai.ps1 w2002-ichi/ato/nidaime-shigoto.ps1 w2002-ichi/dai-ichidai.json w1945-haru/ato/sagyouba.ps1 w1945-haru/ato/kami-in.js \
           w1993-matome/ato/kami-matsu.js w1993-matome/ato/kensan.js w1993-matome/ato/nidaime-iki.ps1; do
    mkdir -p "$S/$(dirname $p)"; git -C "$REPO" show "HEAD:$p" | tr -d '\r' > "$S/$p"
  done
fi
M="$T/moto-ie"
if [ ! -d "$M" ]; then
  mkdir -p "$M"
  for n in push-mine.ps1 omosa-kazoe.js kumo-set.ps1 block-wait.js git-push.ps1; do git -C "$REPO" show "HEAD:w1988-ichi/moto/$n" | tr -d '\r' > "$T/x"; crlf "$T/x" "$M/$n"; done
  git -C "$REPO" show HEAD:w1946-ichi/ato/git-heavy.sh | tr -d '\r' > "$M/git-heavy.sh"
  for n in kakari.js jou.js secret-gate.js run-hidden.vbs; do cp "$RH/$n" "$M/$n"; done
  printf 'first\r\n' > "$M/machine-role.txt"
  git init -q "$T/clone" && git -C "$T/clone" config core.hooksPath .githooks
  mkdir -p "$T/bin"; printf 'x' > "$T/bin/claude.exe"
fi
CL="$(cygpath -w "$T/clone")"; CX="$(cygpath -w "$T/bin/claude.exe")"; SRCW="$(cygpath -w "$S")"
mk() { mkdir -p "$T/ie-$1" "$T/yt-$1"; cp -r "$M/." "$T/ie-$1/"; }
sha() { local o=''; for n in $NAMES; do if [ -f "$T/ie-$1/$n" ]; then o="$o$(tr -d '\r' < "$T/ie-$1/$n" | sha256sum | cut -c1-8) "; else o="$o- "; fi; done; echo "$o"; }
zen() { (cd "$T/ie-$1" && find . -maxdepth 1 -type f ! -name 'ireru2*.log' ! -name 'ireru30.log' | sort | xargs sha256sum | sha256sum | cut -c1-12); }
yt() { if [ -f "$T/yt-$1/ClaudeIchidaiHataraki.txt" ]; then tr -d '\r' < "$T/yt-$1/ClaudeIchidaiHataraki.txt" | grep -E '^(LogonType|State|Interval|MultipleInstances)=' | tr '\n' ' '; else echo '(予定表の控え無し)'; fi; }
run() { local d=$1; shift; local s=$(date +%s)
  o=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/ie-$d")" -Clone "$CL" -ClaudeExe "$CX" -LockName "$LK" -NoKekka "$@" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<T>#g"; echo "RC=${PIPESTATUS[0]}")
  c=$(echo "$o" | tail -1 | sed 's/^RC=//'); o=$(echo "$o" | sed '$d'); echo "$o" | grep -E '^ireru(28|29|30):'; echo "  -> exit $c ・ $(( $(date +%s) - s )) 秒 ・ 字 $(sha "$d")・ 予定表 $(yt "$d")"; RC=$c; OUT="$o"; }
ym() { echo "-YoteiMane $(cygpath -w "$T/yt-$1")"; }
ATO="455c31bc 97c697d1 534e34bc 176d35b9 e67ffa60 67dd34c0 5d89ea48 29b3a627 eba81d5f 93f1d020 0a3ff4ce aab9d16c "
ATO28="455c31bc 97c697d1 534e34bc 176d35b9 df391238 - - - - - - - "
MAE="7979bf37 86f69e61 f779c5c2 371ce025 - - - - - - - - "
echo "字の並び：$NAMES"
echo "家（ireru28 の前・一代目の今）：$(mk M0; sha M0)"
OK=0; NG=0
hantei() { if eval "$1"; then OK=$((OK+1)); echo "  OK $2"; else NG=$((NG+1)); echo "  NG $2"; fi; }
for c in $CASES; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRCW" $(ym hairu)
      hantei '[ $RC -eq 0 ] && [ "$(sha hairu)" = "$ATO" ] && [[ "$(yt hairu)" == *"LogonType=Interactive"* ]] && [[ "$OUT" == *"予定表 ClaudeIchidaiHataraki：登録した"* ]]' '入る（ireru28 → ireru29 → 予定表・十二とも後の字・人数 4・Interactive）' ;;
    nidome) z0=$(zen hairu); y0=$(cat "$T/yt-hairu/ClaudeIchidaiHataraki.txt" | sha256sum); run hairu -Src "$SRCW" $(ym hairu)
      hantei '[ $RC -eq 0 ] && [ "$z0" = "$(zen hairu)" ] && [ "$y0" = "$(cat "$T/yt-hairu/ClaudeIchidaiHataraki.txt" | sha256sum)" ] && [[ "$OUT" == *"ireru28：もう入っている"* ]] && [[ "$OUT" == *"ireru29：もう入っている"* ]] && [[ "$OUT" == *"もう在る（状態 Ready・触っていない）"* ]]' '二度入れる（家の頭のファイルも予定表の控えも一バイトも変わらない）' ;;
    yotei-aru) mk ya; printf 'TaskName=ClaudeIchidaiHataraki\nState=Ready\nmae-kara\n' > "$T/yt-ya/ClaudeIchidaiHataraki.txt"; y0=$(sha256sum < "$T/yt-ya/ClaudeIchidaiHataraki.txt"); run ya -Src "$SRCW" $(ym ya)
      hantei '[ $RC -eq 0 ] && [ "$(sha ya)" = "$ATO" ] && [ "$y0" = "$(sha256sum < "$T/yt-ya/ClaudeIchidaiHataraki.txt")" ] && [[ "$OUT" == *"もう在る"* ]]' '予定表がもう在る（二つは入る・予定表は触らない）' ;;
    tomaru28) mk t28; printf '#' >> "$T/ie-t28/kumo-set.ps1"; z0=$(zen t28); run t28 -Src "$SRCW" $(ym t28)
      hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen t28)" ] && [ ! -f "$T/yt-t28/ClaudeIchidaiHataraki.txt" ] && [[ "$OUT" == *"止まった（ireru28 で"* ]] && [[ "$OUT" == *"ireru28：入っていない・ireru29：入っていない（呼んでいない）・予定表 ClaudeIchidaiHataraki：登録していない"* ]]' 'ireru28 で止まる（kumo-set.ps1 に一字・何も変わらない・予定表に登録しない）' ;;
    tomaru29) mk t29; mv "$T/ie-t29/run-hidden.vbs" "$T/run-hidden.vbs.nai-$$"; run t29 -Src "$SRCW" $(ym t29)
      hantei '[ $RC -eq 1 ] && [ "$(sha t29)" = "$ATO28" ] && [ ! -f "$T/yt-t29/ClaudeIchidaiHataraki.txt" ] && [[ "$OUT" == *"止まった（ireru29 で"* ]] && [[ "$OUT" == *"run-hidden.vbs が無い"* ]] && [[ "$OUT" == *"ireru28：入った・ireru29：入っていない・予定表 ClaudeIchidaiHataraki：登録していない"* ]]' 'ireru29 で止まる（run-hidden.vbs が無い・ireru28 は入ったまま・予定表に登録しない）' ;;
    kotowaru) mk kt; printf 'x' > "$T/yt-kt/kotowaru"; run kt -Src "$SRCW" $(ym kt)
      hantei '[ $RC -eq 2 ] && [ "$(sha kt)" = "$ATO" ] && [ ! -f "$T/yt-kt/ClaudeIchidaiHataraki.txt" ] && [[ "$OUT" == *"登録できなかった（アクセスが拒否されました"* ]]' '登録が断られる（二つは入ったまま・終わりの番号 2）' ;;
    motochigau) mk mc; cp -r "$S" "$T/srcbad"; printf '#' >> "$T/srcbad/w2002-ichi/ireru29.ps1"; z0=$(zen mc); run mc -Src "$(cygpath -w "$T/srcbad")" $(ym mc)
      hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen mc)" ] && [[ "$OUT" == *"ireru29.ps1 の SHA256 が違う"* ]] && [ ! -f "$T/yt-mc/ClaudeIchidaiHataraki.txt" ]' 'ireru29.ps1 の字が違う（何も呼ばない）' ;;
    iemane) mk im; z0=$(zen im); run im -Src "$SRCW"
      hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen im)" ] && [[ "$OUT" == *"-YoteiMane が要る"* ]]' '写しの家で -YoteiMane が無い（本物の予定表へ行かずに止まる）' ;;
    modosu) run hairu -Src "$SRCW" $(ym hairu) -Modosu
      hantei '[ $RC -eq 0 ] && [ "$(sha hairu)" = "7979bf37 86f69e61 f779c5c2 371ce025 df391238 - - - - - - - " ] && [[ "$(yt hairu)" == *"State=Disabled"* ]] && [ $(ls "$T"/ie-hairu/backup-w2002-modosu-*/atokara | wc -l) -eq 7 ]' '戻す（予定表を止める・消さない→ ireru29 → ireru28・四つは前の字・七つは atokara へ移した）' ;;
    modosu2) z0=$(zen hairu); run hairu -Src "$SRCW" $(ym hairu) -Modosu
      hantei '[ $RC -eq 0 ] && [ "$z0" = "$(zen hairu)" ] && [[ "$OUT" == *"もう止まっている"* ]] && [[ "$OUT" == *"ireru28：もう戻っている・ireru29：もう戻っている"* ]]' '二度戻す（何も変わらない）' ;;
    saihairu) run hairu -Src "$SRCW" $(ym hairu)
      hantei '[ $RC -eq 0 ] && [ "$(sha hairu)" = "$ATO" ] && [[ "$(yt hairu)" == *"State=Disabled"* ]] && [[ "$OUT" == *"Enable-ScheduledTask"* ]]' '戻した後にもう一度入る（予定表は止まったまま触らない）' ;;
    *) echo "知らない名：$c" ;;
  esac
done
echo "計 OK $OK・NG $NG"
[ $NG -eq 0 ]
