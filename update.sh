#!/usr/bin/env bash
# Update Tessera Office to the newest version from GitHub.
#   curl -fsSL https://raw.githubusercontent.com/CharlesPhillips3/tessera-office/main/update.sh | bash
# or from the app: Settings (gear icon) → Check for updates.
set -euo pipefail
CONF="$HOME/.config/tessera-office"
DIR="${TESSERA_DIR:-$(cat "$CONF/dir" 2>/dev/null || echo "$HOME/.local/share/tessera-office")}"
PORT="${TESSERA_PORT:-$(cat "$CONF/port" 2>/dev/null || echo 47900)}"
say() { printf '\033[1;36m==>\033[0m %s\n' "$*"; }

if [ ! -d "$DIR/.git" ]; then
  echo "Tessera Office isn't installed yet. Install it with:"
  echo "  curl -fsSL https://raw.githubusercontent.com/CharlesPhillips3/tessera-office/main/install.sh | bash"
  exit 1
fi
ver() { python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["version"])' "$DIR/version.json" 2>/dev/null || echo "?"; }
old="$(ver)"
branch="$(git -C "$DIR" rev-parse --abbrev-ref HEAD 2>/dev/null || echo main)"
[ "$branch" = "HEAD" ] && branch=main
say "Checking for updates (you have $old)…"
git -C "$DIR" fetch $([ "$(git -C "$DIR" rev-parse --is-shallow-repository 2>/dev/null)" = true ] && echo --depth 1) origin "$branch"
git -C "$DIR" reset --hard FETCH_HEAD >/dev/null
bash "$DIR/pi/launchers.sh" "$DIR" "$PORT"
if systemctl --user cat tessera-office.service >/dev/null 2>&1; then
  systemctl --user restart tessera-office.service
else
  pkill -f "tessera_server.py --port $PORT" 2>/dev/null || true
  nohup python3 "$DIR/server/tessera_server.py" --port "$PORT" --root "$DIR" >"$CONF/server.log" 2>&1 &
fi
new="$(ver)"
if [ "$old" = "$new" ]; then say "You already have the newest version ($new)."; else say "Updated Tessera Office $old → $new. Reload any open Tessera windows."; fi
