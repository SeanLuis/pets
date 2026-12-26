#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# Windows app with Wine: picks a pet, throws the ball
export DISPLAY=:78 HOME=/tmp/petw WINEDEBUG=-all WINEARCH=win64 PET_DEBUG=1; mkdir -p /tmp/fb2
Xvfb :78 -screen 0 1366x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb2 >/tmp/xv2.log 2>&1 & XV=$!; sleep 1
openbox >/tmp/ob2.log 2>&1 & sleep .4; xcompmgr -n >/dev/null 2>&1 & sleep .3
unset WINEPREFIX; mkdir -p $HOME; [ -d $HOME/.wine/drive_c/windows/system32 ] || { wineboot -i >/tmp/wb.log 2>&1; wineserver -w; }; find $HOME/.wine/drive_c/users -name settings.json -delete
shot(){ convert xwd:/tmp/fb2/Xvfb_screen0 /tmp/wp_$1.png; echo "shot $1 at $(($(date +%s%3N)-T0)) ms"; }; T0=$(date +%s%3N)
xdotool mousemove 640 300; wine "${APP:-$ROOT/out/Pet Cursor.exe}" >/tmp/mw.log 2>&1 & for i in $(seq 30); do sleep 1; xdotool search --name "^Pet Cursor$" >/dev/null 2>&1 && break; done; sleep 3; shot 1
W=$(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: [89]" && echo $w; done | tail -1); eval $(xdotool getwindowgeometry --shell $W); echo "window $X,$Y ${WIDTH}x$HEIGHT"
c(){ xdotool mousemove $((X+$1)) $((Y+${DY:-0}+$2)); sleep .3; xdotool click 1; sleep .4; }
c 830 278; sleep .8; shot 2; c 70 637; for i in 3 4 5 6 7; do sleep .28; shot $i; done; sleep 2; shot 8; c 170 637; sleep .9; shot 9
find $HOME/.wine/drive_c/users -name settings.json -exec cat {} \; ; echo; tail -3 /tmp/mw.log; wineserver -k; kill $XV; wait 2>/dev/null
