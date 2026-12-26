#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# nested GNOME: opens the paw menu and throws the ball (PY = height of the menu row)
U=pet-cursor@pet.cursor; export DISPLAY=:79 HOME=/tmp/petg XDG_RUNTIME_DIR=/tmp/xrg LIBGL_ALWAYS_SOFTWARE=1 XDG_CACHE_HOME=/tmp/petg/.cache; rm -rf $HOME $XDG_RUNTIME_DIR; mkdir -p $HOME/.local/share/gnome-shell/extensions/$U $XDG_RUNTIME_DIR /tmp/fb3; chmod 700 $XDG_RUNTIME_DIR; unzip -qo ${ZIP:-$ROOT/out/$U.shell-extension.zip} -d $HOME/.local/share/gnome-shell/extensions/$U
Xvfb :79 -screen 0 1300x820x24 +extension GLX -fbdir /tmp/fb3 >/tmp/xv3.log 2>&1 & XV=$!; sleep 1; export DBUS_SYSTEM_BUS_ADDRESS=$(dbus-daemon --session --fork --print-address); export DBUS_SESSION_BUS_ADDRESS=$(dbus-daemon --session --fork --print-address)
gsettings set org.gnome.shell enabled-extensions "['$U']"; gsettings set org.gnome.shell disable-user-extensions false; gsettings set org.gnome.shell welcome-dialog-last-shown-version 99 2>/dev/null
gsettings --schemadir $HOME/.local/share/gnome-shell/extensions/$U/schemas set org.gnome.shell.extensions.pet-cursor settings '{"pet":"turtle","color":"green","head":"none"}'
MUTTER_DEBUG_DUMMY_MODE_SPECS=1280x800 timeout 90 gnome-shell --nested --wayland >/tmp/gshell.log 2>&1 & GS=$!; sleep 14
shot(){ convert xwd:/tmp/fb3/Xvfb_screen0 -crop 1280x800+0+0 +repage /tmp/gq_$1.png; }
xdotool key Escape; sleep 1.5; xdotool mousemove 500 500; sleep .5; xdotool key Escape; sleep 1; xdotool mousemove 500 420; sleep 1.5; shot 1
gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell --method org.gnome.Shell.Extensions.GetExtensionInfo $U | tr ',' '\n' | grep -i "state\|error"
xdotool mousemove ${PX:-1201} 14; sleep .5; xdotool click 1; sleep 1.2; shot 2; xdotool mousemove 1120 ${PY:-588}; sleep .6; shot 3; xdotool click 1; for i in 4 5 6 7 8; do sleep .3; shot $i; done; sleep 2; shot 9
grep -i "pet-cursor\|JS ERROR" /tmp/gshell.log | head; kill $GS $XV; wait 2>/dev/null
