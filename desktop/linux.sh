#!/bin/bash
# builds the Linux app for x86_64 and aarch64 (glibc 2.28 or newer)
set -e; cd "$(dirname "$0")"; mkdir -p obj out; Q=lib/quickjs P=lib/plutovg; Z="python3 -m ziglang"
python3 common/embed.py obj/data.c ../pet-cursor.js common/bridge.js font/baloo-600.ttf font/baloo-800.ttf
for A in ${1:-x86_64 aarch64}; do D=obj/linux-$A; mkdir -p $D; C="$Z cc -target $A-linux-gnu.2.28 -O2 -fno-sanitize=all -D_GNU_SOURCE -DPLUTOVG_BUILD -DPLUTOVG_BUILD_STATIC -I$Q -I$P/include -Icommon -Ilinux/inc -Wno-everything"
  for f in $Q/quickjs.c $Q/libregexp.c $Q/libunicode.c $Q/dtoa.c $P/source/*.c; do o=$D/$(basename $f .c).o; [ $o -nt $f ] || $C -ffast-math=0 -c $f -o $o 2>/dev/null || $C -c $f -o $o; done
  $C -c common/core.c -o $D/core.o; $C -c linux/main.c -o $D/main.o; $C -c obj/data.c -o $D/data.o
  $C -s $D/*.o -lm -ldl -lpthread -o out/pet-cursor-$A; ls -la out/pet-cursor-$A; done
