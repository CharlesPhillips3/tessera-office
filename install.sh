#!/usr/bin/env bash
# Tessera Office installer for Raspberry Pi OS (Bookworm / Trixie), Debian and Ubuntu.
#   curl -fsSL https://raw.githubusercontent.com/CharlesPhillips3/tessera-office/main/install.sh | bash
# Running it again repairs or updates an existing install. Your files are never touched.
set -euo pipefail

main() {
REPO_URL="${TESSERA_REPO:-https://github.com/CharlesPhillips3/tessera-office.git}"
BRANCH="${TESSERA_BRANCH:-main}"
DIR="${TESSERA_DIR:-$HOME/.local/share/tessera-office}"
PORT="${TESSERA_PORT:-47900}"
CONF="$HOME/.config/tessera-office"

say()  { printf '\033[1;36m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!!\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31mXX\033[0m %s\n' "$*"; exit 1; }

[ "$(id -u)" -eq 0 ] && die "Run this as your normal user (not with sudo). It will ask for your password only if something needs installing."

say "Installing Tessera Office into $DIR"

# ---- 1. make sure git, python3 and a browser are present ----
missing=()
command -v git >/dev/null 2>&1 || missing+=(git)
command -v python3 >/dev/null 2>&1 || missing+=(python3)
browser=""
for b in chromium-browser chromium google-chrome firefox; do command -v "$b" >/dev/null 2>&1 && { browser="$b"; break; }; done
if [ ${#missing[@]} -gt 0 ] || [ -z "$browser" ]; then
  if [ "${TESSERA_SKIP_APT:-0}" = "1" ]; then
    warn "Skipping package install (TESSERA_SKIP_APT=1). Missing: ${missing[*]:-} ${browser:-browser}"
  elif command -v apt-get >/dev/null 2>&1; then
    say "Installing: ${missing[*]:-}$([ -z "$browser" ] && echo " chromium")"
    sudo apt-get update -y
    [ ${#missing[@]} -gt 0 ] && sudo apt-get install -y "${missing[@]}"
    if [ -z "$browser" ]; then sudo apt-get install -y chromium-browser 2>/dev/null || sudo apt-get install -y chromium || warn "Could not install Chromium; you can use any browser at http://127.0.0.1:$PORT"; fi
  else
    die "Please install: ${missing[*]} and a web browser, then run this again."
  fi
fi
command -v git >/dev/null 2>&1 || die "git is required."
command -v python3 >/dev/null 2>&1 || die "python3 is required."

# ---- 2. download (or refresh) the app ----
mkdir -p "$(dirname "$DIR")" "$CONF"
if [ -d "$DIR/.git" ]; then
  say "Existing install found — updating it"
  git -C "$DIR" remote set-url origin "$REPO_URL"
  git -C "$DIR" fetch $([ "$(git -C "$DIR" rev-parse --is-shallow-repository 2>/dev/null)" = true ] && echo --depth 1) origin "$BRANCH"
  git -C "$DIR" reset --hard FETCH_HEAD
else
  if [ -e "$DIR" ]; then mv "$DIR" "$DIR.old.$(date +%s)"; warn "Moved an old folder out of the way"; fi
  git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$DIR"
fi
VERSION="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["version"])' "$DIR/version.json" 2>/dev/null || echo "?")"

# ---- 3. menu entries, icons and the tessera-office command ----
bash "$DIR/pi/launchers.sh" "$DIR" "$PORT"

# ---- 4. background server that starts when you log in ----
UNIT="$HOME/.config/systemd/user/tessera-office.service"
if systemctl --user show-environment >/dev/null 2>&1; then
  mkdir -p "$(dirname "$UNIT")"
  cat > "$UNIT" <<EOF
[Unit]
Description=Tessera Office local server
After=default.target

[Service]
ExecStart=$(command -v python3) $DIR/server/tessera_server.py --port $PORT --root $DIR
Restart=on-failure
RestartSec=2

[Install]
WantedBy=default.target
EOF
  systemctl --user daemon-reload
  systemctl --user enable tessera-office.service >/dev/null 2>&1 || true
  systemctl --user restart tessera-office.service
  rm -f "$HOME/.config/autostart/tessera-office-server.desktop"
else
  warn "systemd user services aren't available — using a login autostart entry instead"
  mkdir -p "$HOME/.config/autostart"
  cat > "$HOME/.config/autostart/tessera-office-server.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Tessera Office server
Exec=$(command -v python3) $DIR/server/tessera_server.py --port $PORT --root $DIR
NoDisplay=true
X-GNOME-Autostart-enabled=true
EOF
  pkill -f "tessera_server.py --port $PORT" 2>/dev/null || true
  nohup python3 "$DIR/server/tessera_server.py" --port "$PORT" --root "$DIR" >"$CONF/server.log" 2>&1 &
fi

# ---- 5. wait for it to answer ----
ok=0
for _ in $(seq 1 40); do
  if python3 - "$PORT" <<'PY' 2>/dev/null; then ok=1; break; fi
import sys, urllib.request
urllib.request.urlopen(f"http://127.0.0.1:{sys.argv[1]}/api/info", timeout=1).read()
PY
  sleep 0.25
done
[ "$ok" = 1 ] || warn "The server didn't answer yet. Try: systemctl --user status tessera-office"

echo
say "Tessera Office $VERSION is installed."
echo "    Open it:    Menu → Office → Tessera Office   (or run: tessera-office)"
echo "    In browser: http://127.0.0.1:$PORT/"
echo "    Update:     Settings (gear icon) → Check for updates, or run: tessera-office --update"
echo "    Remove:     bash $DIR/uninstall.sh"
echo

if [ "${TESSERA_NO_LAUNCH:-0}" != "1" ] && { [ -n "${DISPLAY:-}" ] || [ -n "${WAYLAND_DISPLAY:-}" ]; }; then
  ("$HOME/.local/bin/tessera-office" >/dev/null 2>&1 &)
fi
}

main "$@"
