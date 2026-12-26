#!/bin/bash
# Builds "Pet Cursor.app" (universal: Apple Silicon and Intel) from Linux, without the Apple SDK.
set -e; cd "$(dirname "$0")"
RC=${RCODESIGN:-$PWD/../desktop/lib/rcodesign}; ZIG="python3 -m ziglang cc"; APP="out/Pet Cursor.app"
rm -rf stubs out; python3 stubs.py; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" obj
for a in aarch64 x86_64; do
  $ZIG -target $a-macos.11.0 -DNO_SDK -fblocks -fobjc-exceptions -fexceptions -Os -Wall -Wno-deprecated-declarations -c main.m -o obj/$a.o
  $ZIG -target $a-macos.11.0 obj/$a.o -o obj/$a -Fstubs -Lstubs -lobjc -framework Foundation -framework CoreFoundation -framework AppKit -framework WebKit -framework CoreGraphics -framework CoreAudio -framework CoreServices -framework Carbon -Wl,-undefined,dynamic_lookup
  python3 - obj/$a <<'P'
# declares SDK 14.0 so macOS uses a known behaviour
import sys,struct
p=sys.argv[1]; b=bytearray(open(p,'rb').read()); n=struct.unpack_from('<I',b,16)[0]; o=32
for _ in range(n):
    c,l=struct.unpack_from('<II',b,o)
    if c==0x32: struct.pack_into('<I',b,o+16,14<<16)
    o+=l
open(p,'wb').write(b)
P
done
$RC macho-universal-create -o "$APP/Contents/MacOS/PetCursor" obj/aarch64 obj/x86_64
chmod 755 "$APP/Contents/MacOS/PetCursor"
cp Info.plist "$APP/Contents/"; printf 'APPL????' > "$APP/Contents/PkgInfo"
cp ../pet-cursor.js resources/; cp resources/* AppIcon.icns "$APP/Contents/Resources/"
$RC sign "$APP" 2>&1 | tail -3
