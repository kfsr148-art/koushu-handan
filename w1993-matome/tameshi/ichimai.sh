#!/usr/bin/env bash
# 紙 1993 する事 5：ireru26 を入れた後の写しの家（%TEMP%）で、紙を一枚、頭から終わりまで流す形で五つの働きを一つずつ出す。
#   使うのは写しの家に入った字だけ（本物の ~/.claude は写しの元として読むだけ）。一回に一つの段（前面の一手を短くするため）。
#   bash ichimai.sh <段>   段：ie（本物の写しの家を作り ireru26 で入れる）／toru（紙の頭：同じ道の紙が待つ・紙 1984）／
#        hajime（05:35・06:22 の時計で仕事が始まる・紙 1983）／byou（60 秒に縮む・紙 1980）／kensan（証拠の一行が記録に出る・紙 1982）／
#        sumi（検査に落ちると終われない・紙 1981）
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
T="$(cygpath -u "${TEMP:-/tmp}")/w1993-ichimai"; mkdir -p "$T"
KEKKA="$REPO/w1993-matome/tameshi/kekka-ichimai.txt"
RH="$HOME/.claude"
STEP="$1"
say() { local t="$1"; local wh; wh="$(cygpath -w "$HOME")"; t="${t//"$wh"/\~}"; t="${t//"$HOME"/\~}"; echo "$t"; printf '%s\n' "$t" >> "$KEKKA"; }
H="$(cat "$T/H.path" 2>/dev/null)"
HW="$(cygpath -w "${H:-x}")"
case "$STEP" in
  ie)
    H="$(mktemp -d "$T/ie-XXXX")"; echo "$H" > "$T/H.path"; mkdir -p "$H/hooks-w1166"
    for n in kensan.js kami-matsu.js reboot-soon.js turn-mark.js hayaku-ban.js heiretsu-check.js idle-wake.js mimawari-w953.js queue-next.js shadow-run.js stop-steps.js tsumari-ban.js push-plan.ps1 kumo-wait.ps1 jam-watch.ps1 nidaime-iki.ps1 nidaime-shigoto.ps1 settings.json push-mine.ps1 kami-in.js hataraki-dai.ps1 hooks-w1166/block-wait.js hooks-w1166/mae-timeout.js hooks-w1166/byou-tasu.js hooks-w1166/heavy-local.js; do
      [ -f "$RH/$n" ] && cp "$RH/$n" "$H/$n"
    done
    o=$(timeout 55 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1993-matome/ireru26.ps1")" -Src "$(cygpath -w "$REPO")" -Ie "$(cygpath -w "$H")" -NoKekka -LockName "Local\\w1993-ichimai-$$" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
    g=$(node -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8').replace(/^\uFEFF/,''));console.log(j.hooks.Stop.length+' 組・二つ目 '+JSON.stringify(j.hooks.Stop[1].hooks[0].args))" "$(cygpath -w "$H/settings.json")")
    say "$(printf '%s ie：写しの家に入れる\n  %s\n  settings.json の hooks.Stop：%s\n' "$(date '+%m-%d %H:%M:%S')" "$o" "$g")"
    [[ "$o" == *"入れた（十九とも後の字"* ]] ;;
  toru)
    # 紙 1984：写しの家に入った nidaime-shigoto.ps1 から Invoke-Matsu などを字の木で取り出し、入った kami-matsu.js で回す（紙 1984 の試しの台本）
    o=$(timeout 55 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1984-matsu/tameshi/tameshi26-ps.ps1")" -Shigoto "$HW\\nidaime-shigoto.ps1" -Km "$HW\\kami-matsu.js" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
    say "$(printf '%s toru：紙の頭（触・続の行）・入った shigoto %s と kami-matsu %s\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sha256sum "$H/nidaime-shigoto.ps1" | cut -c1-8)" "$(sha256sum "$H/kami-matsu.js" | cut -c1-8)" "$(echo "$o" | sed 's/^/  /')")"
    ! echo "$o" | grep -q '^NG' && echo "$o" | grep -q '^ok sawari B: no' && echo "$o" | grep -q 'all ok' ;;
  hajime)
    rows=""
    for hm in 05:35 06:22; do
      ts=$(node -e "const d=new Date('2026-12-31T'+process.argv[1]+':00+09:00');console.log(Math.floor(d/1000))" "$hm")
      RS_NOW=$ts RS_ROOT="$HW" node "$(cygpath -w "$H/reboot-soon.js")" --minutes 30 >/dev/null 2>&1; a=$?
      RS_NOW=$ts RS_ROOT="$HW" node "$(cygpath -w "$RH/reboot-soon.js")" --minutes 30 >/dev/null 2>&1; m=$?
      rows="$rows  $hm  入れた後の reboot-soon.js の答え $a（0＝始める）・前の字（本物の今の字を読んだだけ）の答え $m（3＝始めない）"$'\n'
    done
    # turn-mark.js（下請けの門）も入った字が reboot-soon を聞いて通すか：check() を直に呼ぶ
    tm=$(RS_NOW=$(node -e "console.log(Math.floor(new Date('2026-12-31T05:35:00+09:00')/1000))") node -e "const r=require(process.argv[1]);console.log(JSON.stringify(r.check(30)))" "$(cygpath -w "$H/reboot-soon.js")")
    say "$(printf '%s hajime：朝の刻で仕事が始まる\n%s  require して check(30) を 05:35 に：%s\n' "$(date '+%m-%d %H:%M:%S')" "$rows" "$tm")"
    echo "$rows" | grep -q '05:35  入れた後の reboot-soon.js の答え 0' && echo "$rows" | grep -q '06:22  入れた後の reboot-soon.js の答え 0' ;;
  byou)
    K="$(mktemp -d "$T/kabe-XXXX")"; L="$H/hooks-w1166/block-wait.log"; n0=$( [ -f "$L" ] && wc -l < "$L" || echo 0 )
    j='{"session_id":"w1993-ichimai","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"node tools/kazoe.js","timeout":120000,"description":"x"}}'
    o=$(echo "$j" | W1806_KABE_DIR="$(cygpath -w "$K")" node "$(cygpath -w "$H/hooks-w1166/block-wait.js")"; echo "code=$?")
    j2='{"session_id":"w1993-ichimai","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"git commit -m x","timeout":120000}}'
    o2=$(echo "$j2" | W1806_KABE_DIR="$(cygpath -w "$K")" node "$(cygpath -w "$H/hooks-w1166/block-wait.js")" 2>/dev/null; echo "code=$?")
    say "$(printf '%s byou：道具の時間切れ 120 秒の一手\n  node tools/kazoe.js → %s\n  git commit -m x → %s\n  写しの家の block-wait.log に足された行：\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(echo "$o" | tr '\n' ' ' | cut -c1-400)" "$(echo "$o2" | tr '\n' ' ')" "$(tail -n +$((n0+1)) "$L" | sed 's/^/    /')")"
    echo "$o" | grep -q '"timeout":60000' && echo "$o" | grep -q 'code=0' && echo "$o2" | grep -q 'code=2' && tail -n +$((n0+1)) "$L" | grep -q '縮めた' ;;
  kensan)
    R="$(mktemp -d "$T/root-XXXX")"; cp "$H/kensan.js" "$R/"
    o=$(timeout 55 powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO/w1982-kensan/tameshi/tameshi-shigoto.ps1")" -Shigoto "$HW\\nidaime-shigoto.ps1" -Root "$(cygpath -w "$R")" -Clone "$(cygpath -w "$REPO")" -Kumi "$(cygpath -w "$REPO/w1982-kensan/tameshi/kumi")" 2>&1 | iconv -f CP932 -t UTF-8 | tr -d '\r')
    kl=$(cat "$R"/iki/kensan.jsonl 2>/dev/null | wc -l)
    say "$(printf '%s kensan：返りの証拠の一行を走らせ直して記録（入った shigoto の Test-Kensan と入った kensan.js）\n%s\n  kensan.jsonl の行 %s\n' "$(date '+%m-%d %H:%M:%S')" "$(echo "$o" | grep -v '^Just before\|^When you hand' | sed -n '/--- 秒/,/--- rulesKensan/p' | sed 's/^/  /')" "$kl")"
    echo "$o" | grep -q '"au"' ;;
  sumi)
    # 紙 1981：入った sumi-gate.js（写しの家の settings.json の Stop が引く字）を、紙 1981 の試しの段 a（通る・落ちる→止める・2 回目も止める・3 回目は人へ）に掛ける
    gp=$(node -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8').replace(/^\uFEFF/,''));console.log(j.hooks.Stop[1].hooks[0].args[0])" "$(cygpath -w "$H/settings.json")")
    o=$(SUMI_GATE="$gp" SUMI_PARTS=a timeout 55 node "$(cygpath -w "$REPO/w1981-sumi/tameshi/test-sumi-gate.js")" 2>&1)
    say "$(printf '%s sumi：済んだと終わろうとする（Stop の見張り＝写しの家の settings.json の二つ目の組が引く %s）\n%s\n' "$(date '+%m-%d %H:%M:%S')" "$(sha256sum "$(cygpath -u "$gp")" | cut -c1-8)" "$(echo "$o" | grep -v '^SUMI_HOME' | sed 's/^/  /')")"
    echo "$o" | grep -q '^OK 2 落ちる時' && ! echo "$o" | grep -q '^NG' ;;
  *) echo "段が無い：$STEP"; exit 2 ;;
esac
