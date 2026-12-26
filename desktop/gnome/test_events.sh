#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# tests event detection inside a nested GNOME Shell
U=pet-cursor@pet.cursor; C=$(mktemp -d); export DISPLAY=:79 HOME=$C XDG_RUNTIME_DIR=$C/run LIBGL_ALWAYS_SOFTWARE=1 XDG_CACHE_HOME=$C/.cache PET_DEBUG=1; unset XDG_DATA_HOME XDG_CONFIG_HOME; mkdir -p $C/.config $C/Desktop $C/Downloads $C/Documents $C/.local/share/gnome-shell/extensions/$U $XDG_RUNTIME_DIR /tmp/fb3; chmod 700 $XDG_RUNTIME_DIR; unzip -qo $ROOT/out/$U.shell-extension.zip -d $C/.local/share/gnome-shell/extensions/$U
printf 'XDG_DESKTOP_DIR="$HOME/Desktop"\nXDG_DOWNLOAD_DIR="$HOME/Downloads"\nXDG_DOCUMENTS_DIR="$HOME/Documents"\n' > $C/.config/user-dirs.dirs
Xvfb :79 -screen 0 1300x820x24 +extension GLX -fbdir /tmp/fb3 >/tmp/xv3.log 2>&1 & XV=$!; sleep 1; export DBUS_SYSTEM_BUS_ADDRESS=$(dbus-daemon --session --fork --print-address); export DBUS_SESSION_BUS_ADDRESS=$(dbus-daemon --session --fork --print-address)
gsettings set org.gnome.shell enabled-extensions "['$U']"; gsettings set org.gnome.shell disable-user-extensions false; gsettings set org.gnome.shell welcome-dialog-last-shown-version 99 2>/dev/null
MUTTER_DEBUG_DUMMY_MODE_SPECS=1280x800 timeout 140 gnome-shell --nested --wayland >/tmp/gshell.log 2>&1 & GS=$!; sleep 14
k=0; shot(){ convert xwd:/tmp/fb3/Xvfb_screen0 -crop 260x250+840+400 +repage /tmp/gs5_$(printf %02d $k)_$1.png; k=$((k+1)); }; say(){ echo "— $1" >> /tmp/gshell.log; }
xdotool key Escape; sleep 1.5; xdotool mousemove 500 500; sleep .5; xdotool key Escape; sleep 1
W=$(ls $XDG_RUNTIME_DIR | grep '^wayland-[0-9]*$' | head -1); say "opens window $W"; WAYLAND_DISPLAY=$W GDK_BACKEND=wayland zenity --entry --text=Hello >/dev/null 2>/tmp/zen.log & Z=$!; sleep 3; xdotool mousemove 1000 580; sleep .3; shot open; sleep 2.5; convert xwd:/tmp/fb3/Xvfb_screen0 /tmp/gs5_all.png
say type; xdotool type --delay 110 'hello there, this is a test'; shot type; say erase; for i in 1 2 3 4 5 6 7 8; do xdotool key BackSpace; sleep .08; done; shot erase; sleep 1.6
say wheel; for i in $(seq 1 40); do xdotool click 5; sleep .02; done; shot wheel; sleep 1.5
say copy; xdotool key ctrl+a; sleep .2; xdotool key ctrl+c; sleep .9; shot copy; sleep 1.7
say file; echo hello > $C/Desktop/note.txt; sleep .9; shot create; sleep 1.8; say folder; mkdir "$C/Documents/My stuff"; sleep .9; shot folder; sleep 1.8; say download; echo x > $C/Downloads/a.zip.part; sleep .4; mv $C/Downloads/a.zip.part $C/Downloads/a.zip; sleep 1; shot download; sleep 1.8
say trash; mv $C/Desktop/note.txt $C/.local/share/Trash/files/; sleep .9; shot trash; sleep 1.8; say empty; rm $C/.local/share/Trash/files/note.txt; sleep 1.6; shot empty; sleep 5; say closes; kill $Z; sleep 1; shot close; sleep 1
gnome-extensions disable $U; sleep .7; gnome-extensions enable $U; sleep 1; gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell --method org.gnome.Shell.Extensions.GetExtensionInfo $U | tr ',' '\n' | grep -i "state\|error"
grep -i "pet-cursor\|JS ERROR\|extension\|^—" /tmp/gshell.log | head -60; cat /tmp/zen.log | head -3; kill $GS $XV; wait 2>/dev/null; montage /tmp/gs5_[0-9]*.png -tile 6x -geometry +4+4 -background '#888' /tmp/gs5.png
