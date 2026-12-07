#!/usr/bin/env bash
# Writes Tessera Office's menu entries, icons, desktop shortcut and the `tessera-office` command.
# Called by install.sh, update.sh and the in-app updater.  Usage: launchers.sh DIR PORT
set -eu
DIR="${1:-$HOME/.local/share/tessera-office}"
PORT="${2:-47900}"
BIN="$HOME/.local/bin"
APPS="$HOME/.local/share/applications"
ICONS="$HOME/.local/share/icons/hicolor/256x256/apps"
CONF="$HOME/.config/tessera-office"
mkdir -p "$BIN" "$APPS" "$ICONS" "$CONF"
printf '%s\n' "$PORT" > "$CONF/port"
printf '%s\n' "$DIR" > "$CONF/dir"
install -m 755 "$DIR/pi/tessera-office" "$BIN/tessera-office"
for f in "$DIR"/icons/tessera-*.png; do [ -e "$f" ] && cp "$f" "$ICONS/"; done

entry() { # file  name  generic  comment  icon  args  categories  mimetypes
  {
    echo "[Desktop Entry]"
    echo "Type=Application"
    echo "Name=$2"
    echo "GenericName=$3"
    echo "Comment=$4"
    echo "Exec=$BIN/tessera-office $6 %F"
    echo "Icon=$ICONS/$5.png"
    echo "Terminal=false"
    echo "StartupNotify=true"
    echo "Categories=$7"
    [ -n "${8:-}" ] && echo "MimeType=$8"
    echo "Keywords=office;tessera;"
  } > "$APPS/$1"
  chmod 644 "$APPS/$1"
}

entry tessera-docs.desktop    "Tessera Docs"          "Word Processor"  "Write letters, reports and papers; opens Word files"   tessera-docs   "--app docs"   "Office;WordProcessor;" \
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document;text/markdown;"
entry tessera-sheets.desktop  "Tessera Sheets"        "Spreadsheet"     "Budgets, trackers and models; opens Excel files"      tessera-sheets "--app sheets" "Office;Spreadsheet;" \
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;application/vnd.oasis.opendocument.spreadsheet;text/csv;"
entry tessera-slides.desktop  "Tessera Slides"        "Presentation"    "Build and present slide decks; opens PowerPoint files" tessera-slides "--app slides" "Office;Presentation;" \
  "application/vnd.openxmlformats-officedocument.presentationml.presentation;"
entry tessera-mail.desktop    "Tessera Mail & Calendar" "Mail and Calendar" "Mail drafts, calendar and contacts"               tessera-mail   "--app mail"   "Office;Calendar;ContactManagement;"
entry tessera-notes.desktop   "Tessera Notes"         "Notebook"        "Notebooks with sections, pages and to-dos"           tessera-notes  "--app notes"  "Office;"
entry tessera-web.desktop     "Tessera Web Studio"    "Web Page Builder" "Design websites visually, then edit the code"       tessera-web    "--app web"    "Development;WebDevelopment;Office;"
entry tessera-image.desktop   "Tessera Image Studio"  "Image Editor"    "Edit photos, make thumbnails and GIFs"              tessera-image  "--app image"  "Graphics;2DGraphics;RasterGraphics;"
entry tessera-music.desktop   "Tessera Music Studio"  "Music Maker"     "Beats, melodies and recordings"                     tessera-music  "--app music"  "AudioVideo;Audio;"
entry tessera-video.desktop   "Tessera Video Studio"  "Video Editor"    "Edit videos with titles and music"                  tessera-video  "--app video"  "AudioVideo;Video;"
entry tessera-meet.desktop    "Tessera Meet"          "Team Chat"       "Team chat, video calls and screen sharing"          tessera-meet   "--app meet"   "Network;Chat;"

# main launcher (dashboard) with a right-click "Check for updates" action
cat > "$APPS/tessera-office.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Tessera Office
GenericName=Office Suite
Comment=Documents, spreadsheets, slides, mail, notes, web, images, music, video and team chat
Exec=$BIN/tessera-office %F
Icon=$ICONS/tessera-office.png
Terminal=false
StartupNotify=true
Categories=Office;
Keywords=office;word;excel;powerpoint;tessera;
Actions=update;

[Desktop Action update]
Name=Check for updates
Exec=$BIN/tessera-office --about
EOF

if [ -d "$HOME/Desktop" ]; then
  cp "$APPS/tessera-office.desktop" "$HOME/Desktop/tessera-office.desktop"
  chmod +x "$HOME/Desktop/tessera-office.desktop"
  command -v gio >/dev/null 2>&1 && gio set "$HOME/Desktop/tessera-office.desktop" metadata::trusted true 2>/dev/null || true
fi
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1 || true
exit 0
