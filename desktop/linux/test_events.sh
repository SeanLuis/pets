#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# tests detection of real actions: types, copies, creates, deletes, downloads, opens windows…
export DISPLAY=:77 PET_DEBUG=1; C=$(mktemp -d); export HOME=$C XDG_CONFIG_HOME=$C/.config PET_SYS=$C/sys PET_ASOUND=$C/aso; unset XDG_SESSION_TYPE WAYLAND_DISPLAY XDG_DATA_HOME
mkdir -p $C/Desktop $C/Downloads $C/Documents $C/.config $C/.local/share/Trash/files $C/sys/AC $C/sys/BAT0 $C/aso/card0/pcm0p/sub0 /tmp/fb
printf 'XDG_DESKTOP_DIR="$HOME/Desktop"\nXDG_DOWNLOAD_DIR="$HOME/Downloads"\nXDG_DOCUMENTS_DIR="$HOME/Documents"\n' > $C/.config/user-dirs.dirs
echo Mains > $C/sys/AC/type; echo 0 > $C/sys/AC/online; echo Battery > $C/sys/BAT0/type; echo 30 > $C/sys/BAT0/capacity; echo Discharging > $C/sys/BAT0/status; echo closed > $C/aso/card0/pcm0p/sub0/status
Xvfb :77 -screen 0 1280x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb >/tmp/xv.log 2>&1 & XV=$!; sleep 1; openbox >/dev/null 2>&1 & sleep .5; xcompmgr -n >/dev/null 2>&1 & sleep .4
xterm -geometry 60x18+80+60 -bg white -fg black -e 'cat' & sleep 1
$ROOT/out/pet-cursor-$(uname -m) --silent >/tmp/mc.log 2>&1 & MC=$!; sleep 1.2
k=0; shot(){ convert xwd:/tmp/fb/Xvfb_screen0 -crop 260x250+${FX:-540}+${FY:-280} +repage /tmp/ls_$(printf %02d $k)_$1.png; k=$((k+1)); }
say(){ echo "— $1" >> /tmp/mc.log; }
xdotool mousemove 700 460; sleep 2.2
xdotool mousemove 300 200 click 1; sleep .6; xdotool mousemove 700 460; sleep 2; say type; xdotool type --delay 90 'hello there, this is a test'; shot type; say erase; for i in 1 2 3 4 5 6 7 8; do xdotool key BackSpace; sleep .07; done; shot erase; sleep 1.6
say "copy (selection)"; echo hello | xclip -selection clipboard -i; sleep .8; shot copy; sleep 1.8
say "ctrl+x"; xdotool key ctrl+x; echo bye | xclip -selection clipboard -i; sleep .8; shot cut; sleep 1.8
say "ctrl+v"; xdotool key ctrl+v; sleep .8; shot paste; sleep 1.6; say "ctrl+s"; xdotool key ctrl+s; xdotool key ctrl+q; sleep .8; shot save; sleep 1.6
say "new file"; echo hello > $C/Desktop/note.txt; sleep .8; shot create; sleep 1.8; say "new folder"; mkdir "$C/Documents/My stuff"; sleep .8; shot folder; sleep 1.8
say "temp files (must not react)"; echo x > $C/Documents/.~lock.a#; echo x > "$C/Downloads/movie.zip.crdownload"; rm $C/Documents/.~lock.a#; sleep 1
say "download finishes"; mv "$C/Downloads/movie.zip.crdownload" $C/Downloads/movie.zip; sleep .9; shot download; sleep 1.8
say "to the trash"; mv $C/Desktop/note.txt $C/.local/share/Trash/files/; sleep .8; shot trash; sleep 1.8; say "empty trash"; rm $C/.local/share/Trash/files/note.txt; sleep 1.5; shot empty; sleep 1.8
say "opens a program"; xterm -geometry 30x8+900+60 -e 'sleep 60' & X2=$!; sleep 1.2; shot open; sleep 9.5; say "closes"; kill $X2; sleep .9; shot close; sleep 2
say "plugs in"; echo 1 > $C/sys/AC/online; echo Charging > $C/sys/BAT0/status; sleep 2.2; shot plug; sleep 2; say "low battery"; echo 0 > $C/sys/AC/online; echo Discharging > $C/sys/BAT0/status; echo 12 > $C/sys/BAT0/capacity; sleep 2.3; shot battery; sleep 2
say "music"; echo 'state: RUNNING' > $C/aso/card0/pcm0p/sub0/status; sleep 11; shot music; say "stops"; echo closed > $C/aso/card0/pcm0p/sub0/status; sleep 2
say "print screen"; xdotool key Print; sleep .8; shot screenshot; sleep 1.5
cat /tmp/mc.log; kill $MC; sleep .3; kill $XV; wait 2>/dev/null; echo "temp dir: $C"
montage /tmp/ls_*.png -tile 6x -geometry +4+4 -background '#888' /tmp/ls.png
