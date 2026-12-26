#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# tests the Windows app with Wine on a virtual desktop
export DISPLAY=:78 HOME=/tmp/petw WINEDEBUG=-all WINEARCH=win64 PET_DEBUG=1; mkdir -p /tmp/fb2
Xvfb :78 -screen 0 1280x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb2 >/tmp/xv2.log 2>&1 & XV=$!; sleep 1
openbox >/tmp/ob2.log 2>&1 & sleep .4; xcompmgr -n >/dev/null 2>&1 & sleep .3
unset WINEPREFIX; mkdir -p $HOME; [ -d $HOME/.wine/drive_c/windows/system32 ] || { wineboot -i >/tmp/wb.log 2>&1; wineserver -w; }
shot(){ sleep .02; convert xwd:/tmp/fb2/Xvfb_screen0 /tmp/wn_$1.png; }
xdotool mousemove 640 300; wine notepad >/dev/null 2>&1 & sleep 4
wine "$ROOT/out/Pet Cursor.exe" $ARG >/tmp/mw.log 2>&1 & sleep 4; shot 1
xdotool mousemove 900 640; sleep 1.5; shot 2
for i in $(seq 0 14); do xdotool mousemove $((900-i*50)) $((640-i*20)); sleep .016; done; shot 3; sleep 1; xdotool mousedown 1; sleep .12; shot 4; xdotool mouseup 1; sleep .4
xdotool key ctrl+alt+m; sleep .6; shot 5; xdotool key ctrl+alt+m; sleep .8; shot 6
P=$(pgrep -f "Pet Cursor.exe" | tail -1); top -b -n 2 -d 2 -p $P | tail -1 | awk '{print "CPU idle:",$9"%  mem:",$6}'
find $HOME/.wine/drive_c/users -name settings.json -exec cat {} \; ; cat /tmp/mw.log | head; 
wine "$ROOT/out/Pet Cursor.exe"; echo "second copy: $?"; sleep 1; shot 7
[ "$KEYS" ] && eval "$KEYS"
if [ "$CONTROLS" ]; then eval $(xdotool getwindowgeometry --shell $(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: 900x[67]" && echo $w; done | tail -1)); echo "window $X,$Y"
c(){ xdotool mousemove $((X+$1)) $((Y+$2)); sleep .3; xdotool click 1; sleep .4; }
c 725 110; shot a1; c 180 434; xdotool type --delay 60 'Michi '; sleep .5; shot a2; c 440 322; xdotool mousemove $((X+600)) $((Y+392)); sleep .2; xdotool mousedown 1; xdotool mousemove $((X+800)) $((Y+392)); sleep .2; xdotool mouseup 1; sleep .3; c 850 529; c 180 569; sleep 1; shot a3; xdotool key Tab; xdotool key Tab; sleep .4; shot a4; fi
wineserver -k; kill $XV; wait 2>/dev/null
