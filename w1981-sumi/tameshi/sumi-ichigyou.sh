#!/bin/bash
# 紙 1991：README 6 の貼る一行（ireru25・紙 1981）を、終わりに -Ie <写しの家> -NoKekka だけ足して写しの家で通す。本物の ~/.claude は読んで写すだけ。
set -u
T=$(mktemp -d); mkdir -p "$T/ie/hooks-w1166"; cp "$HOME/.claude/hooks-w1166/"*.js "$T/ie/hooks-w1166/"; cp "$HOME/.claude/settings.json" "$T/ie/settings.json"
IE=$(cygpath -w "$T/ie")
LINE="\$c='21c3e776cab50b52944e43f6f44f2d1c98935e5f';\$f=\"\$env:TEMP\\ireru25-sumi.ps1\";iwr -UseB \"https://raw.githubusercontent.com/kfsr148-art/koushu-handan/\$c/w1981-sumi/ireru25.ps1\" -OutF \$f;if((Get-FileHash \$f).Hash-eq'406864c4065b8166c7995a999ebfb2a42ec6d69a0a1acbe81502bced1f0a1366'){powershell -NoProfile -ExecutionPolicy Bypass -File \$f -Commit \$c -Ie '$IE' -NoKekka}else{'SHA違い・走らせていない'}"
stop() { node -e "const s=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log(require('crypto').createHash('sha256').update(JSON.stringify(s.hooks.Stop)).digest('hex').slice(0,8)+' 組'+s.hooks.Stop.length)" "$1"; }
ji() { printf 'settings %s・Stop %s・sumi-gate %s\n' "$(sha256sum < "$1/settings.json" | cut -c1-8)" "$(stop "$1/settings.json")" "$( [ -f "$1/hooks-w1166/sumi-gate.js" ] && sha256sum < "$1/hooks-w1166/sumi-gate.js" | cut -c1-8 || echo 無い)"; }
printf '前の家：'; ji "$T/ie"
for k in 1 2; do
  echo "== $k 回目"
  powershell -NoProfile -Command "$LINE; \"exit \$LASTEXITCODE\"" 2>&1 | tr -d '\r' | sed "s#$(printf '%s' "$IE" | sed 's#\\#\\\\#g')#<IE>#g"
  printf '家の字：'; ji "$T/ie"
done
printf '本物の字：'; ji "$HOME/.claude"
ls "$HOME/.claude/ireru25.log" 2>&1 | sed 's#.*/##'
