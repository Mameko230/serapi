#!/bin/bash
# Serapi - reset local browser session (macOS)
#
# A Chromium profile written by an older Electron major can make memoQ reject
# login with HTTP 400 ("服务器不可用"). The Windows build has
# Windows equivalent: clear the login state manually under %LOCALAPPDATA%\Serapi. The app also self-migrates on
# a Chromium major change, so this script is the manual escape hatch.
#
# Run:  bash reset-login.command     (or chmod +x reset-login.command once)

set -u
cd "$(dirname "$0")" || exit 1

APPDIR="$HOME/Library/Application Support/Serapi"

echo "=========================================================="
echo "  Serapi - reset local browser session"
echo "=========================================================="
echo "  Clears ONLY local browser state: cookies, cache, service"
echo "  workers and the saved cookie snapshot."
echo "  Server address, settings and your memoQ account are kept."
echo "  You will need to log in to memoQ once more."
echo "=========================================================="
echo

if pgrep -x "Electron" >/dev/null 2>&1 || pgrep -x "Serapi" >/dev/null 2>&1; then
  echo "[STOP] Serapi is still running. Quit it first (menu bar icon -> Quit)."
  echo
  read -r -p "Press Enter to close..." _
  exit 1
fi

echo "Clearing..."
rm -rf "$APPDIR"
rm -f "$HOME/Documents/Serapi/cookies.json"
rm -f "$HOME/.serapi/cookies.json"
rm -f "${TMPDIR:-/tmp}/serapi-cookies.json"
echo "Done."
echo

if [ ! -d "electron/node_modules/electron" ]; then
  echo "[ERROR] Electron is not installed. Run: cd electron && npm install"
  echo
  read -r -p "Press Enter to close..." _
  exit 1
fi

echo "Starting Serapi (latest source) with a clean session..."
echo "  Log in to memoQ once; the login will then be remembered."
echo
cd electron || exit 1
ELECTRON_RUN_AS_NODE= npm start -- --no-sandbox
