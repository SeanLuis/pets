#!/bin/bash
# Linux app: game mode (steps aside in full screen, comes back, the shortcut wins), quiet mode and meeting mode (no reactions),
# the nap (comes back by itself) and see-through while typing.
# Needs wmctrl, xterm and dmz-cursor-theme (without a cursor theme, X doesn't say that the pointer is over text)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export DISPLAY=:77 PET_DEBUG=1 PET_NAP=5 XCURSOR_THEME=DMZ-White XCURSOR_SIZE=24 PET_ASOUND=/tmp/petaso HOME=/tmp/pethome XDG_CONFIG_HOME=/tmp/pethome/.config; unset XDG_SESSION_TYPE WAYLAND_DISPLAY; rm -rf /tmp/pethome; mkdir -p /tmp/pethome/.config/pet-cursor /tmp/fb; S=/tmp/pethome/.config/pet-cursor/settings.json; bad=0
Xvfb :77 -screen 0 1280x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb >/tmp/xv.log 2>&1 & XV=$!; sleep 1; openbox >/dev/null 2>&1 & sleep .5; xcompmgr -n >/dev/null 2>&1 & sleep .4
seen(){ for w in $(xwininfo -root -children | grep -oE '^ +0x[0-9a-f]+'); do xprop -id $w WM_CLASS 2>/dev/null | grep -q 'not found' || continue; xwininfo -id $w | tr '\n' ' ' | grep -E 'Depth: 32.*IsViewable' ; done | wc -l; }
check(){ local n; n=$(seen); if { [ "$2" = yes ] && [ "$n" -gt 0 ]; } || { [ "$2" = no ] && [ "$n" -eq 0 ]; }; then echo "ok    $1"; else echo "FAIL  $1 (pet windows: $n, expected $2)"; bad=1; fi; }
start(){ echo "$1" > $S; xdotool mousemove 640 420; "${APP:-$ROOT/out/pet-cursor-$(uname -m)}" --silent >/tmp/mc.log 2>&1 & MC=$!; sleep 1.5; xdotool mousemove 660 430; sleep .7; }
stop(){ kill $MC; wait $MC 2>/dev/null; }
full(){ xdotool search --class xterm windowactivate --sync; wmctrl -r :ACTIVE: -b $1,fullscreen; sleep 1.8; }
xterm -geometry 60x18+80+60 -e cat & sleep 1
start '{"pet":"fox"}'; check "visible on the desktop" yes
full add; check "steps aside in full screen" no
xdotool key ctrl+alt+m; sleep .8; check "the shortcut brings it back anyway" yes
xdotool key ctrl+alt+m; sleep .8; check "and sends it away again" no
xdotool key ctrl+alt+m; sleep .5; full remove; check "visible after leaving" yes
full add; check "steps aside the next time too" no
full remove; check "comes back by itself" yes
xdotool key ctrl+alt+m; sleep .8; full add; full remove; check "a rest you asked for isn't undone" no
stop; start '{"pet":"fox","gameMode":false}'; full add; check "game mode off: stays" yes; full remove; stop
start '{"pet":"fox"}'; echo a | xclip -selection clipboard -i; sleep .6; stop; grep -q 'event copy' /tmp/mc.log && echo "ok    reacts to a copy" || { echo "FAIL  reacts to a copy"; bad=1; }
start '{"pet":"fox","quiet":true}'; echo b | xclip -selection clipboard -i; sleep .6; check "quiet mode: still there" yes; stop; grep -q 'event copy' /tmp/mc.log && { echo "FAIL  quiet mode: no reactions"; bad=1; } || echo "ok    quiet mode: no reactions"
mic(){ mkdir -p $PET_ASOUND/card0/pcm0c/sub0; echo "$1" > $PET_ASOUND/card0/pcm0c/sub0/status; sleep 4; }
copies(){ grep -c 'event copy' /tmp/mc.log; }
expect(){ if [ "$2" "$3" "$4" ]; then echo "ok    $1"; else echo "FAIL  $1 ($2 $3 $4)"; bad=1; fi; }
mic closed; start '{"pet":"fox"}'; mic 'state: RUNNING'; echo c | xclip -selection clipboard -i; sleep .6; check "meeting: still there" yes; expect "meeting: no reactions" $(copies) -eq 0
mic closed; echo d | xclip -selection clipboard -i; sleep .6; expect "meeting over: reacts again" $(copies) -eq 1; stop
start '{"pet":"fox","meeting":false}'; mic 'state: RUNNING'; echo e | xclip -selection clipboard -i; sleep .6; expect "meeting mode off: reacts anyway" $(copies) -eq 1; stop; mic closed
# how much the pet darkens a white window, before and while typing over it
ink(){ convert xwd:/tmp/fb/Xvfb_screen0 -crop 230x170+$1 +repage -colorspace gray -format '%[fx:int(10000*(1-mean))]' info:; }
xterm -geometry 90x30+300+200 -bg white -fg white -cr white -e cat & XT=$!; sleep 1
for f in true false; do
  start "{\"pet\":\"fox\",\"fade\":$f,\"hideArrow\":true}"; xdotool mousemove 560 420 click 1; sleep 2.5; a=$(ink 500+340); convert xwd:/tmp/fb/Xvfb_screen0 /tmp/modes_before_$f.png
  xdotool type --delay 70 'typing over the text for a while'; b=$(ink 500+340); convert xwd:/tmp/fb/Xvfb_screen0 /tmp/modes_typing_$f.png; sleep 2.6; c=$(ink 500+340)
  if [ $f = true ]; then expect "fades while typing" $((b * 2)) -lt $a; expect "comes back afterwards" $((c * 10)) -gt $((a * 6)); else expect "option off: doesn't fade" $((b * 10)) -gt $((a * 7)); fi; stop
done; kill $XT
start '{"pet":"fox"}'; "${APP:-$ROOT/out/pet-cursor-$(uname -m)}"; sleep 1; W=$(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: [89]" && echo $w; done | tail -1); WIDTH=$(xwininfo -id $W | awk '/Width/{print $2}'); X=$(xwininfo -id $W | awk '/Absolute upper-left X/{print $4}'); Y=$(xwininfo -id $W | awk '/Absolute upper-left Y/{print $4}')
tap(){ xdotool mousemove $((X+$1*WIDTH/900)) $((Y+$2*WIDTH/900)); sleep .3; xdotool click 1; }
tap 810 42; sleep 1; convert xwd:/tmp/fb/Xvfb_screen0 /tmp/modes.png
tap 672 657; sleep 1; check "nap: goes away" no; convert xwd:/tmp/fb/Xvfb_screen0 /tmp/modes_nap.png; sleep 5.5; check "nap over: comes back by itself" yes
tap 672 657; sleep 1; xdotool key ctrl+alt+m; sleep .8; check "nap: the shortcut wakes it early" yes
xdotool key ctrl+alt+m; sleep 6; check "a rest without a time limit doesn't end" no; stop
kill $XV; exit $bad
