#!/bin/bash
# builds the GNOME extension (45 to 50): wraps the engine in a module and zips it
set -e; cd "$(dirname "$0")"; U=pet-cursor@pet.cursor; D=gnome/$U; mkdir -p out
{ echo 'export function createEngine(host) { const window = host, document = host.document, performance = host.performance, requestAnimationFrame = host.requestAnimationFrame, cancelAnimationFrame = host.cancelAnimationFrame, setTimeout = host.setTimeout, clearTimeout = host.clearTimeout, addEventListener = host.addEventListener, getComputedStyle = () => ({});'; sed 's/\binnerWidth\b/window.innerWidth/g; s/\binnerHeight\b/window.innerHeight/g' ../pet-cursor.js; echo 'return host.PetCursor; }'; } > $D/engine.js
glib-compile-schemas --strict $D/schemas; rm -f out/$U.shell-extension.zip; (cd $D; zip -qr ../../out/$U.shell-extension.zip . ); ls -la out/$U.shell-extension.zip
