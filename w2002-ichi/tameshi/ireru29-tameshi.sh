#!/bin/bash
# 紙 2002 する事 4：ireru29.ps1 を一代目の家の写し（%TEMP%）で試す。本物の ~/.claude は写しの元として読むだけ（書かない）。
#   家の写し＝ireru28 の後の一代目の家：w1988-ichi/ato の四つ・w1988-ichi/moto/git-push.ps1・w1946-ichi/ato/git-heavy.sh・
#     w1923-ichi/dai-ichidai.json（n=4）を CRLF にした字。kakari.js・jou.js・secret-gate.js・run-hidden.vbs は本物の字の写し。machine-role.txt は first。
#   働き手の台本は、無い家（A）と、紙 1923 の字が在る家（B・w1923-ichi/ato の五つ）の二つ。
#   元（-Src）は、この倉の HEAD の LF の字を %TEMP% に出した所（GitHub の raw と同じ字）。押しの錠は試しの名。
#   使い方：bash ireru29-tameshi.sh <置き場> <名…>（名を渡さなければ全部）
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../.." && pwd)"
T="${1:?置き場}"; shift; mkdir -p "$T"
CASES="${*:-hairu nidome hairu-b ninzuu3 modosu modosu2 chigau miru nai jsonnai motochigau naka ato jsonotosu matsu role second-modosu}"
I="$(cygpath -w "$REPO/w2002-ichi/ireru29.ps1")"
LK="Local\\tameshi2002-$$"
RH="$HOME/.claude"
NAMES="hataraki-dai.ps1 sagyouba.ps1 kami-in.js kami-matsu.js kensan.js nidaime-iki.ps1 nidaime-shigoto.ps1 hataraki-dai.json push-mine.ps1 omosa-kazoe.js kumo-set.ps1 block-wait.js git-push.ps1 git-heavy.sh"
crlf() { sed 's/$/\r/' "$1" > "$2"; }
# 元の置き場（LF の字）
S="$T/src"
if [ ! -d "$S" ]; then
  for p in w2002-ichi/ato/hataraki-dai.ps1 w2002-ichi/ato/nidaime-shigoto.ps1 w2002-ichi/dai-ichidai.json w1945-haru/ato/sagyouba.ps1 w1945-haru/ato/kami-in.js \
           w1993-matome/ato/kami-matsu.js w1993-matome/ato/kensan.js w1993-matome/ato/nidaime-iki.ps1 w1923-ichi/dai-ichidai.json; do
    mkdir -p "$S/$(dirname $p)"; { tr -d '\r' < "$REPO/$p"; } 2>/dev/null > "$S/$p" || git -C "$REPO" show "HEAD:$p" | tr -d '\r' > "$S/$p"
  done
fi
# 一代目の家の写しの元（ireru28 の後）
M="$T/moto-ie"
if [ ! -d "$M" ]; then
  mkdir -p "$M/A" "$M/B"
  for n in push-mine.ps1 omosa-kazoe.js kumo-set.ps1 block-wait.js; do git -C "$REPO" show "HEAD:w1988-ichi/ato/$n" | tr -d '\r' > "$T/x"; crlf "$T/x" "$M/A/$n"; done
  git -C "$REPO" show HEAD:w1988-ichi/moto/git-push.ps1 | tr -d '\r' > "$T/x"; crlf "$T/x" "$M/A/git-push.ps1"
  git -C "$REPO" show HEAD:w1946-ichi/ato/git-heavy.sh | tr -d '\r' > "$M/A/git-heavy.sh"
  git -C "$REPO" show HEAD:w1923-ichi/dai-ichidai.json | tr -d '\r' > "$T/x"; crlf "$T/x" "$M/A/hataraki-dai.json"
  for n in kakari.js jou.js secret-gate.js run-hidden.vbs; do cp "$RH/$n" "$M/A/$n"; done
  printf 'first\r\n' > "$M/A/machine-role.txt"
  cp -r "$M/A/." "$M/B/"
  for n in hataraki-dai.ps1 kami-in.js nidaime-iki.ps1 nidaime-shigoto.ps1 sagyouba.ps1; do git -C "$REPO" show "HEAD:w1923-ichi/ato/$n" | tr -d '\r' > "$T/x"; crlf "$T/x" "$M/B/$n"; done
  # 仮の clone（hooksPath .githooks）と仮の claude
  git init -q "$T/clone" && git -C "$T/clone" config core.hooksPath .githooks
  mkdir -p "$T/bin"; printf 'x' > "$T/bin/claude.exe"
fi
CL="$(cygpath -w "$T/clone")"; CX="$(cygpath -w "$T/bin/claude.exe")"
mk() { mkdir -p "$T/ie-$1"; cp -r "$M/${2:-A}/." "$T/ie-$1/"; }
sha() { local o=''; for n in $NAMES; do if [ -f "$T/ie-$1/$n" ]; then o="$o$(tr -d '\r' < "$T/ie-$1/$n" | sha256sum | cut -c1-8) "; else o="$o- "; fi; done; echo "$o"; }
zen() { (cd "$T/ie-$1" && find . -maxdepth 1 -type f ! -name 'ireru29.log' | sort | xargs sha256sum | sha256sum | cut -c1-12); }   # 家の頭のファイル全部（バイトのまま）
run() { local d=$1; shift; local s=$(date +%s)
  o=$(powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/ie-$d")" -Clone "$CL" -ClaudeExe "$CX" -LockName "$LK" -NoKekka "$@" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<T>#g"; echo "RC=${PIPESTATUS[0]}")
  c=$(echo "$o" | tail -1 | sed 's/^RC=//'); o=$(echo "$o" | sed '$d'); echo "$o"; echo "  -> exit $c ・ $(( $(date +%s) - s )) 秒 ・ 字 $(sha "$d")"; RC=$c; OUT="$o"; }
LIVE=$(powershell -NoProfile -Command "(Get-Process explorer | Select-Object -First 1).Id" | tr -d '\r')
SRCW="$(cygpath -w "$S")"
echo "字の並び：$NAMES"
echo "家 A（ireru28 の後・働き手の台本は無い）：$(mk A0 A; sha A0)"
echo "家 B（ireru28 の後＋紙 1923 の五つ）：$(mk B0 B; sha B0)"
OK=0; NG=0
hantei() { if eval "$1"; then OK=$((OK+1)); echo "  OK $2"; else NG=$((NG+1)); echo "  NG $2"; fi; }
for c in $CASES; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRCW"; hantei '[ $RC -eq 0 ] && [[ "$OUT" == *"入れた（八つとも後の字・人数 4"* ]]' '入る（A・人数は json の 4 のまま）' ;;
    nidome) z0=$(zen hairu); run hairu -Src "$SRCW"; hantei '[ $RC -eq 0 ] && [[ "$OUT" == *"もう入っている"* ]] && [ "$z0" = "$(zen hairu)" ]' '二度入れる（何も変えない）' ;;
    hairu-b) mk hb B; run hb -Src "$SRCW"; hantei '[ $RC -eq 0 ] && [[ "$OUT" == *"入れた（八つとも後の字"* ]] && [ "$(sha hb)" = "$(sha hairu)" ]' '入る（B・紙 1923 の字から・A と同じ字になる）' ;;
    ninzuu3) run hairu -Src "$SRCW" -Ninzuu 3; hantei '[ $RC -eq 0 ] && [[ "$OUT" == *"置いた 1"* ]] && grep -q "\"n\": 3," "$T/ie-hairu/hataraki-dai.json"' '人数 3（json の n だけ）' ;;
    modosu) mk md; z0=$(zen md); run md -Src "$SRCW" >/dev/null; run md -Src "$SRCW" -Modosu
            hantei '[ $RC -eq 0 ] && [ "$z0" = "$(zen md)" ] && [ $(ls "$T"/ie-md/backup-w2002-modosu-*/atokara | wc -l) -eq 7 ]' '入る→戻す（家の頭のファイルがバイトまで前と同じ・前に無かった七つは atokara へ移した）' ;;
    modosu2) run md -Src "$SRCW" -Modosu; hantei '[ $RC -eq 0 ] && [[ "$OUT" == *"もう戻っている"* ]]' '二度戻す' ;;
    chigau) mk chigau B; printf '#' >> "$T/ie-chigau/sagyouba.ps1"; z0=$(zen chigau); run chigau -Src "$SRCW"; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen chigau)" ] && [[ "$OUT" == *"sagyouba.ps1"* ]]' '指紋違い（替える物 sagyouba.ps1 に一字・何も変えない）' ;;
    miru) mk miru; git -C "$REPO" show HEAD:w1988-ichi/moto/push-mine.ps1 > "$T/ie-miru/push-mine.ps1"; z0=$(zen miru); run miru -Src "$SRCW"; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen miru)" ] && [[ "$OUT" == *"push-mine.ps1"* ]]' '替えない物の指紋違い（push-mine.ps1 が ireru28 の前の字）' ;;
    nai) mk nai; mv "$T/ie-nai/kakari.js" "$T/kakari.js.nai-$$"; z0=$(zen nai); run nai -Src "$SRCW"; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen nai)" ] && [[ "$OUT" == *"kakari.js が無い"* ]]' '要る物が無い（kakari.js・名を書いて止まる）' ;;
    jsonnai) mk jn; mv "$T/ie-jn/hataraki-dai.json" "$T/json.nai-$$"; z0=$(zen jn); run jn -Src "$SRCW"; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen jn)" ] && [[ "$OUT" == *"ireru28 の後の家でない"* ]]' 'ireru28 の前の家（json が無い）' ;;
    motochigau) mk mc; cp -r "$S" "$T/srcbad"; printf '//' >> "$T/srcbad/w1993-matome/ato/kensan.js"; z0=$(zen mc); run mc -Src "$(cygpath -w "$T/srcbad")"; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen mc)" ] && [[ "$OUT" == *"元の SHA256 が違う"* ]]' '元の指紋違い（kensan.js）' ;;
    naka) mk naka B; z0=$(zen naka); run naka -Src "$SRCW" -Otosu naka; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen naka)" ]' '三つ目で落ちる（全部戻る・バイトまで同じ）' ;;
    ato) mk ato; z0=$(zen ato); run ato -Src "$SRCW" -Otosu ato; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen ato)" ] && [ ! -f "$T/ie-ato/nidaime-shigoto.ps1" ]' '置いた後に shigoto の字が崩れる（全部戻る・前に無かった物は家に残らない）' ;;
    jsonotosu) mk jo; z0=$(zen jo); run jo -Src "$SRCW" -Otosu json; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen jo)" ]' 'json を置く所で落ちる（七つを置いた後でも全部戻る）' ;;
    matsu) mk matsu; printf '%s' "$LIVE" > "$T/ie-matsu/nidaime-slot-2.lock"; ( sleep 4; printf '999999' > "$T/ie-matsu/nidaime-slot-2.lock" ) &
           run matsu -Src "$SRCW" -WaitStepSec 1 -WaitMaxMin 1; wait; hantei '[ $RC -eq 0 ] && [[ "$OUT" == *"秒待った"* ]]' '紙の走りが終わるのを待ってから入る' ;;
    role) mk role; printf 'second\r\n' > "$T/ie-role/machine-role.txt"; z0=$(zen role); run role -Src "$SRCW"; hantei '[ $RC -eq 1 ] && [ "$z0" = "$(zen role)" ] && [[ "$OUT" == *"second"* ]]' '二代目の台（machine-role.txt が second）' ;;
    second-modosu) mk sm B; z0=$(zen sm); run sm -Src "$SRCW" >/dev/null; printf '#' >> "$T/ie-sm/kensan.js"; z1=$(zen sm); run sm -Src "$SRCW" -Modosu; hantei '[ $RC -eq 1 ] && [ "$z1" = "$(zen sm)" ]' '戻す時に知らない字が在る（kensan.js に一字・何も変えない）' ;;
    *) echo "知らない名：$c" ;;
  esac
done
echo "計 OK $OK・NG $NG"
[ $NG -eq 0 ]
