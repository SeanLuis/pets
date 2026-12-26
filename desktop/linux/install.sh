#!/bin/bash
# Installs Pet Cursor for your user only. No password needed, nothing system-wide is touched.
#   bash install.sh            installs
#   bash install.sh --remove   uninstalls
set -e
cd "$(dirname "$(readlink -f "$0")")"
U=pet-cursor@pet.cursor
BIN="$HOME/.local/bin/pet-cursor"; DATA="${XDG_DATA_HOME:-$HOME/.local/share}"; CONF="${XDG_CONFIG_HOME:-$HOME/.config}"
MENU="$DATA/applications/pet-cursor.desktop"; ICON="$DATA/icons/hicolor/256x256/apps/pet-cursor.png"; EXT="$DATA/gnome-shell/extensions/$U"

if [ "$1" = "--remove" ]; then
  pkill -x pet-cursor 2>/dev/null || true
  command -v gnome-extensions >/dev/null && gnome-extensions disable "$U" 2>/dev/null || true
  rm -f "$BIN" "$MENU" "$ICON" "$CONF/autostart/pet-cursor.desktop"; rm -rf "$EXT" "$CONF/pet-cursor" "${XDG_CACHE_HOME:-$HOME/.cache}/pet-cursor"
  echo "Done, Pet Cursor has been removed."; exit 0
fi

wayland=0; { [ "$XDG_SESSION_TYPE" = wayland ] || [ -n "$WAYLAND_DISPLAY" ]; } && wayland=1
case ":$XDG_CURRENT_DESKTOP:" in *GNOME*|*gnome*) gnome=1;; *) gnome=0;; esac

if [ $gnome = 1 ] && command -v gnome-shell >/dev/null; then
  v=$(gnome-shell --version | grep -oE '[0-9]+' | head -1)
  if [ "$v" -ge 45 ]; then
    mkdir -p "$EXT"; cp -r "gnome-extension/." "$EXT/"
    # stays enabled for the next session
    enabled=$(gsettings get org.gnome.shell enabled-extensions 2>/dev/null || echo "[]")
    case "$enabled" in *"$U"*) ;; "@as []"|"[]") gsettings set org.gnome.shell enabled-extensions "['$U']" || true;; *) gsettings set org.gnome.shell enabled-extensions "${enabled%]}, '$U']" || true;; esac
    gsettings set org.gnome.shell disable-user-extensions false 2>/dev/null || true
    echo "Done. Log out and back in: a little paw shows up at the top right."
    echo "If it does not, turn it on in the Extensions app."; exit 0
  fi
  if [ $wayland = 1 ]; then echo "You have GNOME $v on Wayland and the extension needs GNOME 45 or newer."; echo "Log out and, before logging back in, pick \"GNOME on Xorg\" from the gear menu. Then run this again."; exit 1; fi
fi

case "$(uname -m)" in x86_64|amd64) A=x86_64;; aarch64|arm64) A=aarch64;; *) echo "There is no build for $(uname -m) processors."; exit 1;; esac
if [ $wayland = 1 ]; then
  echo "Note: your desktop uses Wayland, where the pet can only follow the mouse over some windows."
  echo "To have it everywhere, pick an X11 session when you log in, if your system offers one."
fi
mkdir -p "$(dirname "$BIN")" "$(dirname "$MENU")" "$(dirname "$ICON")"
pkill -x pet-cursor 2>/dev/null || true
install -m 755 "bin/pet-cursor-$A" "$BIN"; cp bin/pet-cursor.png "$ICON"
cat > "$MENU" <<F
[Desktop Entry]
Type=Application
Name=Pet Cursor
Comment=Swap your mouse arrow for a pet
Exec="$BIN"
Icon=$ICON
Categories=Utility;
StartupWMClass=Pet-cursor
F
command -v update-desktop-database >/dev/null && update-desktop-database "$DATA/applications" 2>/dev/null || true
echo "Done. Look for \"Pet Cursor\" in your app menu."
case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) echo "From a terminal: $BIN";; esac
if [ -n "$DISPLAY" ] && [ "$1" != "--no-launch" ]; then (setsid "$BIN" >/dev/null 2>&1 &); fi
