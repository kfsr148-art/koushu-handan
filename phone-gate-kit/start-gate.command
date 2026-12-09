#!/bin/bash
# start-gate.command -- Mac: start the phone gate and the cloudflared quick tunnel. Keep this window open.
#   First time only: chmod +x start-gate.command stop-gate.command  (then double-click it in Finder)
#   Add --setup to show the setup page:  ./start-gate.command --setup
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "Node.js 22 or later is needed: https://nodejs.org/"; read -r; exit 1; }
if [ ! -x ./cloudflared ] && ! command -v cloudflared >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then brew install cloudflared || { echo "Could not install cloudflared."; read -r; exit 1; }
  else echo "cloudflared is needed: brew install cloudflared (or put the official binary here as ./cloudflared)"; read -r; exit 1; fi
fi
mkdir -p data; rm -f data/off.txt
while true; do
  node ./phone-gate.js "$@"
  [ -f data/off.txt ] && break
  echo "The gate stopped. Restarting in 20 seconds (close this window to stop) ..."
  node -e "setTimeout(function(){}, 20000)"
done
echo "The gate is stopped."
