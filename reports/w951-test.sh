#!/bin/bash
# 枠 951 の作り値の試し。台本の写しと偽の置き場で回す（本物の台帳・控え・知らせには触らない）。
T=$(mktemp -d -p "$TEMP" koushu-w951-XXXX); W=$(cygpath -m "$T")
cp ~/.claude/*.js "$T/" 2>/dev/null
SP=C:/Users/user/AppData/Local/Temp/claude/s/078682082510/scratchpad
mk() {   # 偽の仕事を一つ置く
  printf '仕事: 枠 9999（試し）：裏取りの繰り返し\n枠: 2026-12-22 14:00:00\n[x] 直す\n[ ] 札\n' > "$T/job-steps.txt"
  printf '開始: 2026-12-22 14:00:00\n枠: 2026-12-22 14:00:00\n件名: 枠 9999（試し）：裏取りの繰り返し\n見込み: 5分\n待ち: なし\n' > "$T/work-note.txt"
  printf '受領時刻\t番号\t項目\t状態\n2026-12-22 14:00:00\t橋（文書の枠を読む）\t（橋）枠 9999（試し）\t未了：受領\n' > "$T/orders-open.tsv"
  printf '%s\n' '- [ ] 2026-12-22 14:00:00  橋の鈴：枠 9999' > "$T/inbox.txt"
}
ng() { printf '裏取り：枠 9999\n条件1：記録がある｜合格｜a\n条件2：数が揃う｜不合格｜%s\n判定：不合格\n' "$1" > "$T/ura-ng.txt"; }
ok() { printf '裏取り：枠 9999\n条件1：記録がある｜合格｜a\n条件2：数が揃う｜合格｜b\n判定：合格\n' > "$T/ura-ok.txt"; }
run() { JS_ROOT=$W JS_NOW="2026-12-22 14:0$1:00" timeout 50 node "$T/job-sync.js" card-out --done "試し" --files "a.js b.md" --ura "$2" $3 </dev/null 2>&1 | grep -o 'job-sync: .*\|裏取り.*' | head -2 | cut -c1-200; echo "  終了 ${PIPESTATUS[0]}"; }
steps() { grep '^\[' "$T/job-steps.txt" | sed 's/^/  段 /' | cut -c1-90; }
{
echo "== 甲：不合格→直し→合格（本人の手なし）"
mk; : > "$T/ura-log.tsv"
ng "一回目の訳"; echo "-- 1 回目（不合格）"; run 1 "$W/ura-ng.txt" --force; steps
echo "-- 窓が足された段を回す（直す・裏取りし直す）"; JS_ROOT=$W timeout 30 node "$T/job-sync.js" step-done next </dev/null >/dev/null 2>&1; JS_ROOT=$W timeout 30 node "$T/job-sync.js" step-done next </dev/null >/dev/null 2>&1; steps
ok; echo "-- 2 回目（合格）"; run 2 "$W/ura-ok.txt" --force; grep '^完了\|^題' "$T/work-note.txt" | cut -c1-120; cut -f4 "$T/orders-open.tsv" | tail -1 | sed 's/^/  台帳の行：/'
echo "  ura-log："; cut -f2-4 "$T/ura-log.tsv" | cut -c1-80 | sed 's/^/    /'
echo
echo "== 乙：3 回不合格で止める（一回ごとに別の node の走り＝会話を切っても ura-log.tsv の数が続く）"
mk; : > "$T/ura-log.tsv"
for i in 1 2 3; do ng "訳その$i"; echo "-- $i 回目（不合格）"; run $i "$W/ura-ng.txt" --force; done
echo "  札の題と中身："; grep '^題\|^完了' "$T/work-note.txt" | cut -c1-1500 | sed 's/^/    /'
cut -f4 "$T/orders-open.tsv" | tail -1 | sed 's/^/  台帳の行：/'; sed 's/^/  受信箱：/' "$T/inbox.txt"
echo "  ura-log："; cut -f2-4 "$T/ura-log.tsv" | cut -c1-80 | sed 's/^/    /'
echo "-- 偽の送り手（watch-notify.ps1 2778〜2782 行の題の選びを同じ正規表現で当てる・送らない）"; grep "^完了" "$T/work-note.txt" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const t=/本人の(手が要る|一手|一言が要る)|断られた/.test(s)?'🙋 本人の一言が要る止まりがあります':'✅ 終わりました（返事不要）';console.log('  題：'+t)})"
echo "-- 止めた後、ledger-close.js に⛔の題を渡す"; LC_ROOT=$W node "$T/ledger-close.js" "🙋 本人の一言が要る止まりがあります"; echo "  終了 $?"; cut -f4 "$T/orders-open.tsv" | tail -1 | sed 's/^/  台帳の行：/'
echo "-- 止めた後に次の枠へ進む（frame-in）"; JS_ROOT=$W timeout 50 node "$T/job-sync.js" frame-in "2026-12-22 14:10:00" "枠 9998（試し）：次の枠" --steps "a|札" --mikomi 5 --nosplit "試し" </dev/null 2>&1 | grep "仕事「" | tail -1 | cut -c1-80; grep "^仕事" "$T/job-steps.txt" | sed "s/^/  今の仕事：/"
} 2>&1 | tee C:/Users/user/Desktop/mahjong/koushu-handan/reports/w951-test.txt
