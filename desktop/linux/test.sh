#!/bin/bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# test desktop: Xvfb + openbox + compositor; xdotool moves the mouse
export DISPLAY=:77 HOME=/tmp/pethome XDG_CONFIG_HOME=/tmp/pethome/.config; unset XDG_SESSION_TYPE WAYLAND_DISPLAY; rm -rf /tmp/pethome; mkdir -p /tmp/pethome
mkdir -p /tmp/fb; Xvfb :77 -screen 0 1280x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb >/tmp/xv.log 2>&1 & XV=$!; sleep 1
openbox >/tmp/ob.log 2>&1 & sleep .6; [ "$SINCOMP" ] || { xcompmgr -n >/tmp/xc.log 2>&1 & sleep .4; }
xterm -geometry 60x18+80+60 -bg white -fg black -e 'cat /etc/os-release; sleep 100' & sleep 1
$ROOT/out/pet-cursor-$(uname -m) $ARG >/tmp/mc.log 2>&1 & MC=$!; sleep 1.2
shot(){ sleep .02; convert xwd:/tmp/fb/Xvfb_screen0 /tmp/lx_$1.png; }
xdotool mousemove 700 400; sleep .3; shot 1
xdotool search --name '^Pet Cursor$' | head; 
for i in $(seq 0 14); do xdotool mousemove $((200+i*60)) $((650-i*8)); sleep .016; done; shot 2; sleep .12; shot 3; sleep 1.2; shot 4
xdotool mousemove 330 200; sleep 1; xdotool mousedown 1; sleep .12; shot 5; xdotool mouseup 1; sleep .5
xdotool key ctrl+alt+m; sleep .5; shot 6; xdotool key ctrl+alt+m; sleep .8; shot 7
top -b -n 2 -d 2 -p $MC | tail -1 | awk '{print "CPU idle:",$9"%  mem:",$6}'
(for i in $(seq 0 150); do xdotool mousemove $((640+i%50*8)) $((400+i%30*6)); sleep .012; done) & top -b -n 2 -d 1.5 -p $MC | tail -1 | awk '{print "CPU running:",$9"%"}'; wait $!
cat /tmp/pethome/.config/pet-cursor/settings.json 2>/dev/null; echo; cat /tmp/mc.log
if [ "$CONTROLS" ]; then eval $(xdotool getwindowgeometry --shell $(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: 900x[67]" && echo $w; done | tail -1)); echo "window $X,$Y"
c(){ xdotool mousemove $((X+$1)) $((Y+$2)); sleep .3; xdotool click 1; sleep .4; }
c 725 110; shot a1; c 180 434; xdotool type --delay 60 'Michi '; sleep .5; shot a2; c 440 322; xdotool mousemove $((X+600)) $((Y+392)); sleep .2; xdotool mousedown 1; xdotool mousemove $((X+800)) $((Y+392)); sleep .2; xdotool mouseup 1; sleep .3; c 850 529; c 180 569; sleep 1; shot a3; xdotool key Tab; xdotool key Tab; sleep .4; shot a4; fi
$ROOT/out/pet-cursor-$(uname -m); echo "second copy exited with $?"; kill $MC; sleep .4; kill -0 $MC 2>/dev/null && echo "still running" || echo "closed cleanly"
kill $XV; wait 2>/dev/null
