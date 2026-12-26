#!/bin/bash
# Linux app: two pets, a new day (it grows) and the settings tabs
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export DISPLAY=:77 HOME=/tmp/pethome XDG_CONFIG_HOME=/tmp/pethome/.config TZ=America/Sao_Paulo; unset XDG_SESSION_TYPE WAYLAND_DISPLAY; rm -rf /tmp/pethome; mkdir -p /tmp/pethome/.config/pet-cursor /tmp/fb
echo "${AJ:-{\"pet\":\"fox\",\"friend\":\"cat\",\"name\":\"Luna\",\"growth\":{\"fox\":[\"2026-12-20\",3,\"2026-12-24\"]\}\}}" | sed 's/\\}/}/g' > /tmp/pethome/.config/pet-cursor/settings.json; cat /tmp/pethome/.config/pet-cursor/settings.json
Xvfb :77 -screen 0 1366x768x24 +extension Composite +extension RANDR -fbdir /tmp/fb >/tmp/xv.log 2>&1 & XV=$!; sleep 1
openbox >/tmp/ob.log 2>&1 & sleep .6; xcompmgr -n >/tmp/xc.log 2>&1 & sleep .4
xdotool mousemove 660 420; "${APP:-$ROOT/out/pet-cursor-x86_64}" --silent >/tmp/mc.log 2>&1 & MC=$!; sleep 2
shot(){ convert xwd:/tmp/fb/Xvfb_screen0 -crop ${C:-700x420+330+130} +repage /tmp/ld_$1.png; }
shot 1; for i in 2 3 4 5; do sleep .55; shot $i; done; sleep 2; shot 6
for i in $(seq 0 20); do xdotool mousemove $((660+i*12)) $((420-i*4)); sleep .016; done; shot 7; sleep .4; shot 8; for i in 9 10 11 12; do sleep 2.2; shot $i; done
top -b -n 2 -d 1.5 -p $MC | tail -1 | awk '{print "CPU:",$9"%  mem:",$6}'; cat /tmp/pethome/.config/pet-cursor/settings.json; echo; cat /tmp/mc.log
kill $MC; wait $MC 2>/dev/null; "${APP:-$ROOT/out/pet-cursor-x86_64}" >/tmp/mc2.log 2>&1 & MC=$!; sleep 2
W=$(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: [89]" && echo $w; done | tail -1); eval $(xdotool getwindowgeometry --shell $W); echo "window $X,$Y ${WIDTH}x$HEIGHT"
K=$(python3 -c "print($WIDTH/900)"); c(){ xdotool mousemove $(python3 -c "print(int($X+$1*$K),int($Y-20+$2*$K))"); sleep .3; xdotool click 1; sleep .4; }
C=1366x768+0+0; c 555 45; c 750 200; c 660 420; shot 13; c 680 45; c 520 490; sleep .5; shot 14; c 430 45; c 460 555; sleep 1; shot 15
cat /tmp/pethome/.config/pet-cursor/settings.json; echo; cat /tmp/mc2.log; kill $MC $XV; wait 2>/dev/null
