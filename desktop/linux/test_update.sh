#!/bin/bash
# Linux app: the new version notice. A local server plays the website; notify-send and xdg-open are stand-ins that only write down what they were asked.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export DISPLAY=:77 PET_DEBUG=1 HOME=/tmp/pethome XDG_CONFIG_HOME=/tmp/pethome/.config PET_UPDATE_URL=http://127.0.0.1:8099/version.txt; unset XDG_SESSION_TYPE WAYLAND_DISPLAY; rm -rf /tmp/pethome /tmp/upd; mkdir -p /tmp/pethome/.config/pet-cursor /tmp/fb /tmp/upd/www /tmp/upd/bin; S=/tmp/pethome/.config/pet-cursor/settings.json; bad=0
for p in notify-send xdg-open; do printf '#!/bin/bash\necho "$@" >> /tmp/upd/%s.log\n' $p > /tmp/upd/bin/$p; chmod +x /tmp/upd/bin/$p; done; export PATH=/tmp/upd/bin:$PATH
(cd /tmp/upd/www && exec python3 -m http.server 8099 --bind 127.0.0.1) >/tmp/upd/server.log 2>&1 & WEB=$!
Xvfb :77 -screen 0 1280x800x24 +extension Composite +extension RANDR -fbdir /tmp/fb >/tmp/xv.log 2>&1 & XV=$!; sleep 1; openbox >/dev/null 2>&1 & sleep .5
APP="${APP:-$ROOT/out/pet-cursor-$(uname -m)}"
start(){ "$APP" --silent >/tmp/mc.log 2>&1 & MC=$!; sleep 2.5; }
stop(){ kill $MC; wait $MC 2>/dev/null; }
fresh(){ echo "$1" > $S; rm -f /tmp/upd/*-*.log; : > /tmp/upd/server.log; }
count(){ local n; n=$(grep -c "$2" "$1" 2>/dev/null); echo "${n:-0}"; }
expect(){ if [ "$2" "$3" "$4" ]; then echo "ok    $1"; else echo "FAIL  $1 ($2 $3 $4)"; bad=1; fi; }
asked(){ count /tmp/upd/server.log GET; }; told(){ count /tmp/upd/notify-send.log available; }
echo 99.1 > /tmp/upd/www/version.txt
fresh '{"pet":"fox"}'; start; expect "asks once" $(asked) -eq 1; expect "tells you" $(told) -eq 1
"$APP"; sleep 1; W=$(xdotool search --name '^Pet Cursor$' | while read w; do xdotool getwindowgeometry $w | grep -q "Geometry: [89]" && echo $w; done | tail -1); WIDTH=$(xwininfo -id $W | awk '/Width/{print $2}'); X=$(xwininfo -id $W | awk '/Absolute upper-left X/{print $4}'); Y=$(xwininfo -id $W | awk '/Absolute upper-left Y/{print $4}')
tap(){ xdotool mousemove $((X+$1*WIDTH/900)) $((Y+$2*WIDTH/900)); sleep .3; xdotool click 1; }
tap 810 42; sleep 1; convert xwd:/tmp/fb/Xvfb_screen0 /tmp/update.png; tap 430 657; sleep .8; expect "the button opens the page" $(count /tmp/upd/xdg-open.log '^https://seanluis.github.io/pets/#getIt$') -eq 1; stop
start; expect "doesn't ask again the same week" $(asked) -eq 1; expect "doesn't tell you twice" $(told) -eq 1; stop
fresh '{"pet":"fox","checked":1000,"newest":"8.0"}'; start; expect "asks again a week later" $(asked) -eq 1; stop
fresh '{"pet":"fox","updates":false}'; start; expect "turned off: never asks" $(asked) -eq 0; expect "turned off: says nothing" $(told) -eq 0; stop
fresh '{"pet":"fox","quiet":true}'; start; expect "quiet mode: asks" $(asked) -eq 1; expect "quiet mode: no notice" $(told) -eq 0; stop
cp "$ROOT/../VERSION" /tmp/upd/www/version.txt; fresh '{"pet":"fox"}'; start; expect "up to date: asks" $(asked) -eq 1; expect "up to date: says nothing" $(told) -eq 0; stop
echo 1.0 > /tmp/upd/www/version.txt; fresh '{"pet":"fox"}'; start; expect "older on the website: says nothing" $(told) -eq 0; stop
echo '<html>99.9</html>' > /tmp/upd/www/version.txt; fresh '{"pet":"fox"}'; start; expect "a strange answer is ignored" $(told) -eq 0; stop
rm /tmp/upd/www/version.txt; fresh '{"pet":"fox"}'; start; expect "page missing: says nothing" $(told) -eq 0; kill -0 $MC && echo "ok    still running"; stop
kill $WEB; fresh '{"pet":"fox"}'; start; expect "no connection: says nothing" $(told) -eq 0; kill -0 $MC && echo "ok    still running"; stop
kill $XV; exit $bad
