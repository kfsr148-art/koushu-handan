#!/bin/bash
# 紙 1980：README 6 の貼る一行を、終わりに -Ie <写しの家> -NoKekka だけ足して写しの家で通す。本物の ~/.claude は読んで写すだけ。
set -u
T=$(mktemp -d); mkdir -p "$T/ie/hooks-w1166"; cp "$HOME/.claude/hooks-w1166/"*.js "$T/ie/hooks-w1166/"
IE=$(cygpath -w "$T/ie")
LINE="\$c='1ed90926740270200cdb3244a303b25de63be80e';\$f=\"\$env:TEMP\\ireru24.ps1\";iwr -UseB \"https://raw.githubusercontent.com/kfsr148-art/koushu-handan/\$c/w1945-haru/w1980/ireru24.ps1\" -OutF \$f;if((Get-FileHash \$f).Hash-eq'cedec810d24e47165b2b4060083695dde46f9d99d2bc95518ee68089aed3a8b9'){powershell -NoProfile -ExecutionPolicy Bypass -File \$f -Commit \$c -Ie '$IE' -NoKekka}else{'SHA違い・走らせていない'}"
for k in 1 2; do
  echo "== $k 回目"
  powershell -NoProfile -Command "$LINE; \"exit \$LASTEXITCODE\"" 2>&1 | tr -d '\r' | sed "s#$(printf '%s' "$IE" | sed 's#\\#\\\\#g')#<家>#g"
  printf '家の字：'; for n in block-wait byou-tasu mae-timeout; do printf '%s ' "$(sha256sum < "$T/ie/hooks-w1166/$n.js" | cut -c1-8)"; done; echo
done
printf '本物の字：'; for n in block-wait byou-tasu mae-timeout; do printf '%s ' "$(sha256sum < "$HOME/.claude/hooks-w1166/$n.js" | cut -c1-8)"; done; echo
ls "$HOME/.claude/ireru24.log" 2>&1 | sed 's#.*/##'
