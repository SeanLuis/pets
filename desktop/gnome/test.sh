#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# tests the extension in a nested GNOME Shell (Wayland) on Xvfb
U=pet-cursor@pet.cursor; export DISPLAY=:79 HOME=/tmp/petg XDG_RUNTIME_DIR=/tmp/xrg LIBGL_ALWAYS_SOFTWARE=1 XDG_CACHE_HOME=/tmp/petg/.cache; rm -rf $HOME $XDG_RUNTIME_DIR; mkdir -p $HOME/.local/share/gnome-shell/extensions/$U $XDG_RUNTIME_DIR /tmp/fb3; chmod 700 $XDG_RUNTIME_DIR; unzip -qo $ROOT/out/$U.shell-extension.zip -d $HOME/.local/share/gnome-shell/extensions/$U
Xvfb :79 -screen 0 1300x820x24 +extension GLX -fbdir /tmp/fb3 >/tmp/xv3.log 2>&1 & XV=$!; sleep 1; export DBUS_SYSTEM_BUS_ADDRESS=$(dbus-daemon --session --fork --print-address); export DBUS_SESSION_BUS_ADDRESS=$(dbus-daemon --session --fork --print-address)
gsettings set org.gnome.shell enabled-extensions "['$U']"; gsettings set org.gnome.shell disable-user-extensions false; gsettings set org.gnome.shell welcome-dialog-last-shown-version 99 2>/dev/null
MUTTER_DEBUG_DUMMY_MODE_SPECS=1280x800 timeout 90 gnome-shell --nested --wayland >/tmp/gshell.log 2>&1 & GS=$!; sleep 14
shot(){ sleep .03; convert xwd:/tmp/fb3/Xvfb_screen0 -crop 1280x800+0+0 +repage /tmp/gs_$1.png; }
xdotool key Escape; sleep 1.5; xdotool mousemove 500 500; sleep .5; xdotool key Escape; sleep 1; xdotool mousemove 700 420; sleep 1.5; shot 1
for i in $(seq 0 14); do xdotool mousemove $((700-i*30)) $((420+i*16)); sleep .016; done; shot 2; sleep .15; shot 3; sleep 1; xdotool mousedown 1; sleep .15; shot 4; xdotool mouseup 1; sleep .5; xdotool mousemove 600 300; sleep .8
gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell --method org.gnome.Shell.Extensions.GetExtensionInfo $U | tr ',' '\n' | grep -i "state\|error"
top -b -n 2 -d 2 -p $GS | tail -1 | awk '{print "CPU gnome-shell idle:",$9"%"}'
X=$(python3 -c "print(1165)"); for x in 1120 1150 1180 1100; do :; done; xdotool mousemove ${PX:-1201} 14; sleep .5; xdotool click 1; sleep 1.2; shot 5; xdotool mousemove 1150 ${MY:-62}; sleep .4; xdotool click 1; sleep 1; shot 8; xdotool mousemove 1120 ${GY:-195}; sleep .5; xdotool click 1; sleep 1; shot 9; gsettings --schemadir $HOME/.local/share/gnome-shell/extensions/$U/schemas get org.gnome.shell.extensions.pet-cursor settings; xdotool key Escape; sleep .5
xdotool mousemove 500 400; sleep .6; xdotool key ctrl+alt+m; sleep .8; shot 6; xdotool key ctrl+alt+m; sleep 1; shot 7
gnome-extensions disable $U; sleep 1; shot 10; gnome-extensions enable $U; sleep 1; xdotool mousemove 640 420; sleep 1; shot 11; grep -i "pet-cursor\|JS ERROR\|extension" /tmp/gshell.log | head -20; kill $GS $XV; wait 2>/dev/null
