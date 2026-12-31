#!/bin/bash
# 紙 1991：README の貼る一行（ireru24・紙 1982）を、終わりに -Ie <写しの家> -NoKekka だけ足して写しの家で通す。本物の ~/.claude は読んで写すだけ。
set -u
T=$(mktemp -d); mkdir -p "$T/ie"; cp "$HOME/.claude/nidaime-shigoto.ps1" "$T/ie/"
IE=$(cygpath -w "$T/ie")
LINE="\$c='566da52a90870e152d3c169de3c18108ea14a596';\$f=\"\$env:TEMP\\ireru24-kensan.ps1\";iwr -UseB \"https://raw.githubusercontent.com/kfsr148-art/koushu-handan/\$c/w1982-kensan/ireru24.ps1\" -OutF \$f;if((Get-FileHash \$f).Hash-eq'c108f47d00158da5fb264454514a563e86487b62c2052317758e05e991f87003'){powershell -NoProfile -ExecutionPolicy Bypass -File \$f -Commit \$c -Ie '$IE' -NoKekka}else{'SHA違い・走らせていない'}"
ji() { for n in nidaime-shigoto.ps1 kensan.js; do printf '%s %s ' "$n" "$( [ -f "$1/$n" ] && sha256sum < "$1/$n" | cut -c1-8 || echo 無い)"; done; echo; }
printf '前の家：'; ji "$T/ie"
for k in 1 2; do
  echo "== $k 回目"
  powershell -NoProfile -Command "$LINE; \"exit \$LASTEXITCODE\"" 2>&1 | tr -d '\r' | sed "s#$(printf '%s' "$IE" | sed 's#\\#\\\\#g')#<IE>#g"
  printf '家の字：'; ji "$T/ie"
done
printf '本物の字：'; ji "$HOME/.claude"
ls "$HOME/.claude/ireru24.log" 2>&1 | sed 's#.*/##'
