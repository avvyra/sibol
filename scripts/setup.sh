#!/bin/sh
# One-command setup for judges, run from a fresh clone:  sh scripts/setup.sh
# Checks the Mac, installs and builds the app, downloads Gemma 4 E2B through
# LM Studio, and installs the SIBOL launcher app (Spotlight: "SIBOL"). Safe to re-run: every step
# skips what is already done.
set -e
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"
MODEL="google/gemma-4-e2b"
# /Applications is writable for admin users without sudo; otherwise use ~/Applications.
if [ -w /Applications ]; then APP_DIR=/Applications; else APP_DIR="$HOME/Applications"; fi
APP="$APP_DIR/SIBOL.app"

say() { printf '\n\033[1m%s\033[0m\n' "$1"; }
fail() { printf '\n\033[31mStopped: %s\033[0m\n' "$1" >&2; exit 1; }

say "1/5  Checking this Mac"
[ "$(uname -s)" = "Darwin" ] || fail "SIBOL's edge server needs macOS (LM Studio's MLX build runs on Apple Silicon)."
[ "$(uname -m)" = "arm64" ] || fail "This Mac is not Apple Silicon; the MLX model needs an M-series chip."
command -v node >/dev/null || fail "Node.js not found. Install Node 24 from https://nodejs.org, then re-run this script."
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 22 ] || fail "Node $(node -v) is too old. Install Node 24 from https://nodejs.org."
LMS="$HOME/.lmstudio/bin/lms"
[ -x "$LMS" ] || LMS="$(command -v lms || true)"
[ -n "$LMS" ] || fail "LM Studio not found. Install it from https://lmstudio.ai, open it once (that installs its 'lms' tool), then re-run this script."
echo "macOS on Apple Silicon, Node $(node -v), LM Studio CLI at $LMS"

say "2/5  Installing the app's packages (npm ci)"
npm ci --no-audit --no-fund

say "3/5  Building the app (npm run build)"
npm run build

say "4/5  Downloading Gemma 4 E2B in LM Studio (about 4.4 GB, once)"
if "$LMS" ls 2>/dev/null | grep -q "$MODEL"; then
  echo "$MODEL is already downloaded."
else
  "$LMS" get "$MODEL" --mlx --yes
fi

say "5/5  Installing the SIBOL app"
if command -v swiftc >/dev/null && sh scripts/make-launcher-app.sh "$APP"; then
  echo "Installed: $APP (find it in Spotlight as SIBOL)"
else
  echo "Launcher build unavailable. Install the Xcode Command Line Tools or start SIBOL by hand (see below)."
  APP=""
fi

say "Done."
if [ -n "$APP" ]; then
  echo "Opening SIBOL. Press START, wait for the green READY, then open http://localhost:8787"
  open "$APP"
else
  echo "Start SIBOL with:  node scripts/edge-hub.mjs   then open http://localhost:8787"
  echo "(LM Studio's server must be running:  $LMS server start  and  $LMS load $MODEL)"
fi
