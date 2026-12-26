#!/bin/bash
# Windows app with Wine: two pets, a new day and the tabs
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export DISPLAY=:78 HOME=/tmp/petw WINEDEBUG=-all WINEARCH=win64 PET_DEBUG=1 TZ=America/Sao_Paulo; mkdir -p /tmp/fb2
Xvfb :78 -screen 0 1366x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb2 >/tmp/xv2.log 2>&1 & XV=$!; sleep 1
openbox >/tmp/ob2.log 2>&1 & sleep .4; xcompmgr -n >/dev/null 2>&1 & sleep .3
unset WINEPREFIX; mkdir -p $HOME; [ -d $HOME/.wine/drive_c/windows/system32 ] || { wineboot -i >/tmp/wb.log 2>&1; wineserver -w; }; D=$(find $HOME/.wine/drive_c/users -name settings.json | head -1); [ -n "$D" ] || D="$HOME/.wine/drive_c/users/$(whoami)/AppData/Roaming/Pet Cursor/settings.json"; mkdir -p "$(dirname "$D")"; echo "$D"
echo '{"pet":"fox","friend":"cat","name":"Luna","growth":{"fox":["2026-12-20",3,"2026-12-24"]}}' > "$D"
shot(){ convert xwd:/tmp/fb2/Xvfb_screen0 /tmp/wd_$1.png; }
xdotool mousemove 640 300; wine "${APP:-$ROOT/out/Pet Cursor.exe}" >/tmp/mw.log 2>&1 & for i in $(seq 30); do sleep 1; xdotool search --name "^Pet Cursor$" >/dev/null 2>&1 && break; done; sleep 3; shot 1
W=$(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: [89]" && echo $w; done | tail -1); eval $(xdotool getwindowgeometry --shell $W); echo "window $X,$Y ${WIDTH}x$HEIGHT"
c(){ xdotool mousemove $((X+$1)) $((Y+${DY:-0}+$2)); sleep .3; xdotool click 1; sleep .4; }
c 555 70; c 750 225; sleep .5; shot 2; c 680 70; c 520 515; sleep .6; shot 3
cat "$D"; echo; tail -3 /tmp/mw.log; wineserver -k; kill $XV; wait 2>/dev/null
