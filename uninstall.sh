#!/usr/bin/env bash
# Remove Tessera Office (the app, its menu entries and background server).
# Your documents in ~/Documents/Tessera Office and the files saved inside your browser are kept.
set -uo pipefail
CONF="$HOME/.config/tessera-office"
DIR="$(cat "$CONF/dir" 2>/dev/null || echo "$HOME/.local/share/tessera-office")"
PORT="$(cat "$CONF/port" 2>/dev/null || echo 47900)"
systemctl --user disable --now tessera-office.service 2>/dev/null
rm -f "$HOME/.config/systemd/user/tessera-office.service"
systemctl --user daemon-reload 2>/dev/null
pkill -f "tessera_server.py --port $PORT" 2>/dev/null
rm -f "$HOME/.config/autostart/tessera-office-server.desktop"
rm -f "$HOME"/.local/share/applications/tessera-*.desktop "$HOME/.local/bin/tessera-office"
rm -f "$HOME"/.local/share/icons/hicolor/256x256/apps/tessera-*.png
rm -f "$HOME/Desktop/tessera-office.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$HOME/.local/share/applications" 2>/dev/null
case "$DIR" in "$HOME"/*) rm -rf "$DIR" ;; esac
rm -rf "$CONF"
echo "Tessera Office was removed. Your documents in ~/Documents/Tessera Office were kept."
