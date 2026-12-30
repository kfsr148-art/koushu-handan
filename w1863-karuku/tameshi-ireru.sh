#!/bin/bash
# 紙 1863：ireru-1863.ps1 を仮の Root で 8 通り試す（本物の ~/.claude は見るだけ）
H=$(cd "$(dirname "$0")" && pwd); T=$(mktemp -d); I="$H/ireru-1863.ps1"; M=$H/../w1855-mita
run() { powershell -NoProfile -ExecutionPolicy Bypass -File "$I" "$@" | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<tmp>#g"; echo "  -> exit ${PIPESTATUS[0]}"; }
mk() { mkdir -p "$T/$1"; cp "$M/moto/nidaime-shigoto.ps1" "$M/moto/nidaime-iki.ps1" "$T/$1/"; }
W() { cygpath -w "$T/$1"; }
echo '1 A を見る'; mk A; run -Root "$(W A)"
echo '2 A に入れる'; run -Do -Root "$(W A)"; sha256sum "$T"/A/nidaime-*.ps1 | cut -c1-8
echo '3 二度目'; run -Do -Root "$(W A)"
echo '4 戻す'; BK=$(ls -d "$T"/A/backup-w1863-*); run -Modosu "$(cygpath -w "$BK")" -Root "$(W A)"; sha256sum "$T"/A/nidaime-*.ps1 | cut -c1-8
echo '5 B（1855 だけ）に入れる'; mkdir -p "$T/B"; cp "$M/ato/nidaime-shigoto.ps1" "$M/ato/nidaime-iki.ps1" "$T/B/"; run -Do -Root "$(W B)"; sha256sum "$T"/B/nidaime-*.ps1 | cut -c1-8
echo '6 一つ違う（iki だけ 1855 後）'; mk C; cp "$M/ato/nidaime-iki.ps1" "$T/C/"; run -Do -Root "$(W C)"; sha256sum "$T"/C/nidaime-*.ps1 | cut -c1-8
echo '7 回りが走っている'; mk D; WP=$(powershell -NoProfile -Command "(Get-Process explorer | Select-Object -First 1).Id"); echo "$WP" | tr -d '\r' > "$T/D/nidaime-shigoto.lock"; run -Do -Root "$(W D)"
echo '8 本物の ~/.claude を見るだけ'; run
