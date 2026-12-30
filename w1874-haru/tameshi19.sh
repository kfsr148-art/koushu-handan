#!/bin/bash
# 紙 1874：ireru19.ps1 を写しの家（%TEMP% の仮の .claude）で試す。本物の ~/.claude は見るだけ（読みもしない）。
#   元は GitHub の代わりに -Src（git の HEAD から LF の字のまま取り出した w1863-karuku/）。写しの家の A の形も HEAD の w1855-mita/moto から。
#   使い方：bash tameshi19.sh <名…>   名：hairu nidome matsu nijuppun jigachigau otosu naka kekka
#     hairu      A の家に入れる（1844fac5… / 962854a4… になる・番号 0）
#     nidome     hairu の家にもう一度（「もう入っている」・字は変わらない・番号 0）
#     matsu      nidaime-slot-3.lock に生きた pid → 4 秒後に死んだ pid に替える（待ってから入れる）
#     nijuppun   nidaime-shigoto.lock に生きた pid のまま（-WaitMaxMin 0.1 ＝ 6 秒で入れずに終わる・字は A のまま）
#     jigachigau 元の ato/nidaime-iki.ps1 の字を一字足して崩す（何も変えない・番号 1）
#     otosu      -Otosu ato（入れた後に崩す → 二つとも A に戻る・番号 1）
#     naka       nidaime-iki.ps1 を別の手が 6 秒掴む（ireru-1863 が shigoto だけ入れて止まる → ireru19 が二つとも A に戻す）
#     kekka      偽の gh を PATH の頭に置いて -Commit 0000000 で hairu と同じ（上げる字に家の道が無く ~ になっているか）
set -u
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/.." && pwd); I=$(cygpath -w "$H/ireru19.ps1")
T=${TAMESHI19_T:-$(mktemp -d)}; mkdir -p "$T"
LK="Local\\tameshi19-$$"
if [ ! -d "$T/src" ]; then
  mkdir -p "$T/src/w1863-karuku/ato" "$T/mA"
  for f in ireru-1863.ps1 ato/nidaime-shigoto.ps1 ato/nidaime-iki.ps1; do git -C "$R" show "HEAD:w1863-karuku/$f" > "$T/src/w1863-karuku/$f"; done
  for f in nidaime-shigoto.ps1 nidaime-iki.ps1; do git -C "$R" show "HEAD:w1855-mita/moto/$f" > "$T/mA/$f"; done
fi
SRC=$(cygpath -w "$T/src")
mk() { mkdir -p "$T/$1"; cp "$T/mA/nidaime-shigoto.ps1" "$T/mA/nidaime-iki.ps1" "$T/$1/"; }
sha() { sha256sum "$T/$1/nidaime-shigoto.ps1" "$T/$1/nidaime-iki.ps1" | cut -c1-8 | tr '\n' ' '; }
run() { local d=$1; shift; local s=$(date +%s); powershell -NoProfile -ExecutionPolicy Bypass -File "$I" -Ie "$(cygpath -w "$T/$d")" -LockName "$LK" "$@" 2>&1 | tr -d '\r' | sed "s#$(cygpath -w "$T" | sed 's#\\#\\\\#g')#<tmp>#g"; local c=${PIPESTATUS[0]}; echo "  -> exit $c ・ $(( $(date +%s) - s )) 秒 ・ 字 $(sha "$d")"; }
LIVE=$(powershell -NoProfile -Command "(Get-Process explorer | Select-Object -First 1).Id" | tr -d '\r')
echo "写しの A の字：$(sha256sum "$T/mA/nidaime-shigoto.ps1" "$T/mA/nidaime-iki.ps1" | cut -c1-8 | tr '\n' ' ')"
for c in "$@"; do
  echo "== $c"
  case $c in
    hairu) mk hairu; run hairu -Src "$SRC" -NoKekka ;;
    nidome) run hairu -Src "$SRC" -NoKekka ;;
    matsu) mk matsu; printf '%s' "$LIVE" > "$T/matsu/nidaime-slot-3.lock"; ( sleep 4; printf '999999' > "$T/matsu/nidaime-slot-3.lock" ) &
           run matsu -Src "$SRC" -NoKekka -WaitStepSec 1 -WaitMaxMin 1; wait ;;
    nijuppun) mk niju; printf '%s' "$LIVE" > "$T/niju/nidaime-shigoto.lock"; run niju -Src "$SRC" -NoKekka -WaitStepSec 1 -WaitMaxMin 0.1 ;;
    jigachigau) mk jiga; mkdir -p "$T/srcbad/w1863-karuku/ato"; cp "$T/src/w1863-karuku/ireru-1863.ps1" "$T/srcbad/w1863-karuku/"; cp "$T/src/w1863-karuku/ato/"* "$T/srcbad/w1863-karuku/ato/"
           printf '#' >> "$T/srcbad/w1863-karuku/ato/nidaime-iki.ps1"; run jiga -Src "$(cygpath -w "$T/srcbad")" -NoKekka ;;
    otosu) mk otosu; run otosu -Src "$SRC" -NoKekka -Otosu ato ;;
    naka) mk naka; W=$(cygpath -w "$T/naka/nidaime-iki.ps1")
          powershell -NoProfile -Command "\$s=[IO.File]::Open('$W','Open','Read','Read'); Start-Sleep -Seconds 6; \$s.Close()" &
          sleep 1.5; run naka -Src "$SRC" -NoKekka; wait; echo "  控え（ireru-1863 の）：$(ls -d "$T"/naka/backup-w1863-* 2>/dev/null | wc -l) 個" ;;
    kekka) mk kekka; mkdir -p "$T/gh"; GL=$(cygpath -w "$T/gh/log.txt")
           printf '@powershell -NoProfile -ExecutionPolicy Bypass -File "%%~dp0fake-gh.ps1" %%*\r\n' > "$T/gh/gh.cmd"
           cat > "$T/gh/fake-gh.ps1" <<'EOF'
$l = $env:FAKE_GH_LOG
Add-Content -LiteralPath $l -Value ('ARGS ' + ($args -join ' '))
$i = [Array]::IndexOf($args, '--input')
if ($i -ge 0) { $j = Get-Content -LiteralPath $args[$i + 1] -Raw | ConvertFrom-Json; $t = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($j.content)); Add-Content -LiteralPath $l -Value ('BRANCH ' + $j.branch); Add-Content -LiteralPath $l -Value $t -Encoding UTF8; exit 0 }
exit 1
EOF
           FAKE_GH_LOG="$GL" PATH="$T/gh:$PATH" run kekka -Src "$SRC" -Commit 0000000
           echo "  偽の gh の呼び：$(grep -c '^ARGS' "$T/gh/log.txt")・枝：$(grep '^BRANCH' "$T/gh/log.txt")・上げた字で家の道が残った行：$(sed -n '/^BRANCH/,$p' "$T/gh/log.txt" | grep -ci "$(cygpath -w "$HOME" | sed 's#\\#\\\\#g')")・~ の行：$(sed -n '/^BRANCH/,$p' "$T/gh/log.txt" | grep -c '~')" ;;
    *) echo "知らない名：$c" ;;
  esac
done
echo "（仮の所：$T）"
