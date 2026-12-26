#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# Linux app on a virtual desktop: picks a pet, throws the ball and kicks it with the pointer
export DISPLAY=:77 HOME=/tmp/pethome XDG_CONFIG_HOME=/tmp/pethome/.config; unset XDG_SESSION_TYPE WAYLAND_DISPLAY; rm -rf /tmp/pethome; mkdir -p /tmp/pethome /tmp/fb
Xvfb :77 -screen 0 1366x768x24 +extension Composite +extension RANDR -fbdir /tmp/fb >/tmp/xv.log 2>&1 & XV=$!; sleep 1
openbox >/tmp/ob.log 2>&1 & sleep .6; xcompmgr -n >/tmp/xc.log 2>&1 & sleep .4; 
"${APP:-$ROOT/out/pet-cursor-x86_64}" >/tmp/mc.log 2>&1 & MC=$!; sleep 1.5
shot(){ convert xwd:/tmp/fb/Xvfb_screen0 /tmp/lp_$1.png; }
xdotool mousemove 700 400; sleep .5; shot 1
W=$(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: [89]" && echo $w; done | tail -1); eval $(xdotool getwindowgeometry --shell $W); echo "window $X,$Y ${WIDTH}x$HEIGHT"
K=$(python3 -c "print($WIDTH/900)"); c(){ xdotool mousemove $(python3 -c "print(int($X+$1*$K),int($Y-20+$2*$K))"); sleep .3; xdotool click 1; sleep .4; }
c 747 190; sleep .8; shot 2; c 70 637; for i in 3 4 5 6 7; do sleep .28; shot $i; done; sleep 2.5; shot 8; c 170 637; sleep .9; shot 9; c 810 658; sleep .5
top -b -n 2 -d 1.5 -p $MC | tail -1 | awk '{print "CPU:",$9"%  mem:",$6}'; cat /tmp/pethome/.config/pet-cursor/settings.json; echo; cat /tmp/mc.log; kill $MC $XV; wait 2>/dev/null
