#!/bin/bash
# 紙 1982：ireru24.ps1 を写しの家だけで試す（本物の ~/.claude は読むだけ＝shigoto の字を写しへ取るだけ）。
#   bash tameshi24.sh <clone> <組の番号 1|2|3>   … 一つの組は 30 秒の内に済む大きさ
set -u
C="$1"; KUMI="$2"
I="$C/w1982-kensan/ireru24.ps1"
SRC="$(cygpath -w "$C")"
REAL=/c/Users/kokoa/.claude/nidaime-shigoto.ps1
ATO_S=7dba2b465a0254360087babd71cc7ece3351c83e697123e64765271c9de57c3b
ATO_K=93f1d020f73ae40f6fe1d1c306d22576f4af63ada1625ff9c9f3cbc818b7b4b5
MAE_S=19e9042605831fe5248d30f20b7b2fa6f926f4030aa0d2e0c5ce2704fea55642
ie() { local d; d=$(mktemp -d); cp "$REAL" "$d/nidaime-shigoto.ps1"; echo "$d"; }
run() { powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$I")" -Src "$SRC" -Ie "$(cygpath -w "$1")" -NoKekka -LockName "Local\\Tameshi1982" -WaitStepSec 0.2 -WaitMaxMin 0.05 "${@:2}"; echo "番号 $?"; }
sha() { if [ -f "$1" ]; then sha256sum "$1" | cut -c1-64; else echo '(無い)'; fi; }
mi() { echo "  shigoto $(sha "$1/nidaime-shigoto.ps1" | cut -c1-8)・kensan.js $(sha "$1/kensan.js" | cut -c1-8)"; }
ok() { if [ "$1" = "$2" ]; then echo "  → 思った通り"; else echo "  → 違う（$1 / $2）"; fi; }
if [ "$KUMI" = 1 ]; then
  echo '## 1 前の形の家に入れる'; H=$(ie); run "$H"; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)$(sha $H/kensan.js)" "$ATO_S$ATO_K"
  echo '## 2 同じ家にもう一度'; run "$H"; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)" "$ATO_S"
  echo '## 3 指紋違い（shigoto の字が違う）'; H=$(ie); printf '#x\n' >> "$H/nidaime-shigoto.ps1"; B=$(sha $H/nidaime-shigoto.ps1); run "$H"; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)$(sha $H/kensan.js)" "$B(無い)"
elif [ "$KUMI" = 3 ]; then
  echo '## 4 指紋違い（前に無いはずの kensan.js が在る）'; H=$(ie); printf '//x\n' > "$H/kensan.js"; B=$(sha $H/kensan.js); run "$H"; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)$(sha $H/kensan.js)" "$MAE_S$B"
else
  echo '## 5 置いた後に字が崩れる → 戻る'; H=$(ie); run "$H" -Otosu ato; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)" "$MAE_S"
  echo '## 6 二つ目を置く所で落ちる → 戻る'; H=$(ie); run "$H" -Otosu naka; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)" "$MAE_S"
  echo '## 7 紙が走っている（生きた pid の錠）→ 待って入れない'; H=$(ie); WP=$(powershell -NoProfile -Command '(Get-Process explorer | Select-Object -First 1).Id' | tr -d '\r'); printf '%s' "$WP" > "$H/nidaime-slot-4.lock"; run "$H"; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)" "$MAE_S"
  echo '## 8 元が無い所（-Src が違う）'; H=$(ie); powershell -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$I")" -Src 'C:\nai-1982' -Ie "$(cygpath -w "$H")" -NoKekka; echo "番号 $?"; mi "$H"; ok "$(sha $H/nidaime-shigoto.ps1)" "$MAE_S"
fi
