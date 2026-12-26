#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# tests action detection on Windows with Wine
export DISPLAY=:78 HOME=/tmp/petw WINEDEBUG=-all WINEARCH=win64 PET_DEBUG=1; mkdir -p /tmp/fb2 /run/user/0; pkill -f "Xvfb :78" ; sleep .3
Xvfb :78 -screen 0 1280x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb2 >/tmp/xv2.log 2>&1 & XV=$!; sleep 1
openbox >/dev/null 2>&1 & sleep .4; xcompmgr -n >/dev/null 2>&1 & sleep .3
unset WINEPREFIX; [ -d $HOME/.wine/drive_c/windows/system32 ] || { wineboot -i >/tmp/wb.log 2>&1; wineserver -w; }
U=$(ls -d $HOME/.wine/drive_c/users/*/ | grep -v Public | head -1); mkdir -p "$U/Desktop" "$U/Downloads" "$U/Documents"; ls -la "$U" | head -20
wine notepad >/dev/null 2>&1 & sleep 4
wine "$ROOT/out/Pet Cursor.exe" --silent >/tmp/mw.log 2>&1 & sleep 4
k=0; shot(){ convert xwd:/tmp/fb2/Xvfb_screen0 -crop 260x250+840+400 +repage /tmp/ws_$(printf %02d $k)_$1.png; k=$((k+1)); }
say(){ echo "— $1" >> /tmp/mw.log; }
D=$(readlink -f "$U/Desktop"); W=$(readlink -f "$U/Downloads"); O=$(readlink -f "$U/Documents")
xdotool mousemove 400 300 click 1; sleep .5; xdotool mousemove 1000 580; sleep 2.5; say type; xdotool type --delay 90 'hello there, this is a test'; shot type; for i in 1 2 3 4 5 6 7 8; do xdotool key BackSpace; sleep .07; done; shot erase; sleep 1.6
say "ctrl a, ctrl c"; xdotool key ctrl+a; sleep .1; xdotool key ctrl+c; sleep .9; shot copy; sleep 1.7; say "ctrl v"; xdotool keydown ctrl keydown v; sleep .08; xdotool keyup v keyup ctrl; sleep .9; shot paste; sleep 1.7
say "new file"; echo hello > "$D/note.txt"; sleep .9; shot create; sleep 1.8; say "folder"; mkdir "$O/My stuff"; sleep .9; shot folder; sleep 1.8; say "temp"; echo x > "$W/movie.zip.crdownload"; sleep .5; say "download finishes"; mv "$W/movie.zip.crdownload" "$W/movie.zip"; sleep .9; shot download; sleep 1.8
say "opens a program"; wine winver >/dev/null 2>&1 & sleep 2.4; shot open; sleep 1; say "closes"; sleep 7; pkill -f winver; sleep 2.6; shot close; sleep 1.5; say "print screen"; xdotool keydown Print; sleep .08; xdotool keyup Print; sleep .9; shot screenshot; sleep 1.6
rm -rf "$D/note.txt" "$O/My stuff" "$W/movie.zip"; cat /tmp/mw.log | grep -v loops; P=$(pgrep -f "Pet Cursor.exe" | tail -1); top -b -n 2 -d 2 -p $P | tail -1 | awk '{print "CPU:",$9"%  mem:",$6}'; grep loops /tmp/mw.log | tail -2
wineserver -k; kill $XV; wait 2>/dev/null; montage /tmp/ws_*.png -tile 6x -geometry +4+4 -background '#888' /tmp/ws.png
