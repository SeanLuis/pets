#!/bin/bash
# builds the Windows app for x64 and ARM64
set -e; cd "$(dirname "$0")"; mkdir -p obj out; Q=lib/quickjs P=lib/plutovg; Z="python3 -m ziglang"
python3 common/embed.py obj/data.c ../pet-cursor.js common/bridge.js font/baloo-600.ttf font/baloo-800.ttf
for A in ${1:-x86_64 aarch64}; do D=obj/win-$A; mkdir -p $D; C="$Z cc -target $A-windows-gnu -O2 -fno-sanitize=all -DPLUTOVG_BUILD -DPLUTOVG_BUILD_STATIC -I$Q -I$P/include -Icommon -Wno-everything"
  for f in $Q/quickjs.c $Q/libregexp.c $Q/libunicode.c $Q/dtoa.c $P/source/*.c; do o=$D/$(basename $f .c).o; [ $o -nt $f ] || $C -c $f -o $o; done
  $C -c common/core.c -o $D/core.o; $C -c windows/main.c -o $D/main.o; $C -c obj/data.c -o $D/data.o; (cd windows; $Z rc /:target ${A/x86_64/x64} /fo ../$D/resources.res resources.rc)
  N="Pet Cursor.exe"; [ $A = aarch64 ] && N="Pet Cursor ARM.exe"
  $C -s -municode -Wl,--subsystem,windows $D/*.o $D/resources.res -lgdi32 -luser32 -lshell32 -lole32 -ladvapi32 -lwinmm -lwinhttp -o "out/$N"; ls -la "out/$N"; done; rm -f out/*.pdb
