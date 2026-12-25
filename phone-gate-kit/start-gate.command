#!/bin/bash
# start-gate.command -- THE ONE start file (Mac). Double-click it in Finder and keep this window open.
#   First time only: chmod +x start-gate.command stop-gate.command
#   It finds Node.js 22+ (or fetches the official darwin tar from nodejs.org into ./node-dist, checked with SHASUMS256.txt),
#   fetches the official cloudflared (darwin tgz) if missing, starts the gate, shows the setup page + QR while the iPhone is not set up yet,
#   and keeps the Mac awake while it runs (caffeinate).   Add --setup to show the setup page again.
cd "$(dirname "$0")" || exit 1
HERE="$(pwd)"
ARCH="$(uname -m)"; if [ "$ARCH" = "arm64" ]; then NA=arm64; CA=arm64; else NA=x64; CA=amd64; fi
nodeok() { "$1" -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)" 2>/dev/null; }
NODE_BIN=""
if [ -x "$HERE/node-dist/bin/node" ] && nodeok "$HERE/node-dist/bin/node"; then NODE_BIN="$HERE/node-dist/bin/node"
elif command -v node >/dev/null 2>&1 && nodeok node; then NODE_BIN="$(command -v node)"
else
  echo "Node.js 22 or later was not found. Getting the official Node.js 22 from nodejs.org (checked with SHASUMS256.txt) ..."
  BASE="https://nodejs.org/dist/latest-v22.x"
  TMP="$(mktemp -d "${TMPDIR:-/tmp}/koushu-node.XXXXXX")"
  curl -fsSL -o "$TMP/SHASUMS256.txt" "$BASE/SHASUMS256.txt" || { echo "Could not reach nodejs.org."; read -r; exit 1; }
  LINE="$(grep -E " node-v22[0-9.]*-darwin-$NA\.tar\.gz\$" "$TMP/SHASUMS256.txt" | head -1)"
  WANT="${LINE%% *}"; NAME="${LINE##* }"
  [ -n "$NAME" ] || { echo "The Node.js file is not listed in SHASUMS256.txt."; read -r; exit 1; }
  curl -fSL -o "$TMP/$NAME" "$BASE/$NAME" || { echo "Could not download Node.js."; read -r; exit 1; }
  GOT="$(shasum -a 256 "$TMP/$NAME" | awk '{print $1}')"
  [ "$GOT" = "$WANT" ] || { echo "SHA-256 does not match SHASUMS256.txt - not using the download."; rm -rf "$TMP"; read -r; exit 1; }
  echo "SHA-256 matches SHASUMS256.txt"
  rm -rf "$HERE/node-dist"; mkdir -p "$HERE/node-dist"
  tar -xzf "$TMP/$NAME" -C "$HERE/node-dist" --strip-components=1 || { echo "Could not unpack Node.js."; read -r; exit 1; }
  rm -rf "$TMP"
  NODE_BIN="$HERE/node-dist/bin/node"
fi
if [ ! -x ./cloudflared ] && ! command -v cloudflared >/dev/null 2>&1; then
  echo "Downloading cloudflared from the official GitHub release ..."
  TMP2="$(mktemp -d "${TMPDIR:-/tmp}/koushu-cf.XXXXXX")"
  curl -fSL -o "$TMP2/cf.tgz" "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-$CA.tgz" || { echo "Could not download cloudflared."; read -r; exit 1; }
  tar -xzf "$TMP2/cf.tgz" -C "$HERE" cloudflared && chmod +x ./cloudflared || { echo "Could not unpack cloudflared."; read -r; exit 1; }
  rm -rf "$TMP2"
fi
mkdir -p data; rm -f data/off.txt
while true; do
  "$NODE_BIN" ./phone-gate.js --auto-setup "$@"; rc=$?
  # 3 = a gate is already running on this Mac. It was asked to open its setup page; the QR is shown above. Nothing was restarted.
  if [ "$rc" = 3 ]; then echo "A gate is already running on this Mac. Its setup page (home Wi-Fi only, 30 minutes) and the QR are shown above. The running gate was not stopped."; exit 0; fi
  [ -f data/off.txt ] && break
  echo "The gate stopped. Restarting in 20 seconds (close this window to stop) ..."
  "$NODE_BIN" -e "setTimeout(function(){}, 20000)"
done
echo "The gate is stopped."
