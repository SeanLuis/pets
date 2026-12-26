#!/bin/bash
# builds the headless test with gcc; run it from desktop/: ./obj/test
set -e; cd "$(dirname "$0")"; mkdir -p obj; Q=lib/quickjs P=lib/plutovg
python3 common/embed.py obj/data.c ../pet-cursor.js common/bridge.js font/baloo-600.ttf font/baloo-800.ttf
F="-O2 -ffast-math -D_GNU_SOURCE -DPLUTOVG_BUILD -DPLUTOVG_BUILD_STATIC -I$Q -I$P/include -Icommon"
for f in $Q/quickjs.c $Q/libregexp.c $Q/libunicode.c $Q/dtoa.c; do o=obj/$(basename $f .c).o; [ $o -nt $f ] || gcc -O2 -D_GNU_SOURCE -I$Q -c $f -o $o; done
for f in $P/source/*.c; do o=obj/$(basename $f .c).o; [ $o -nt $f ] || gcc $F -c $f -o $o; done
gcc -Wall -O2 -D_GNU_SOURCE -DPLUTOVG_BUILD_STATIC -I$Q -I$P/include -Icommon common/core.c common/test.c obj/data.c obj/quickjs.o obj/libregexp.o obj/libunicode.o obj/dtoa.o obj/plutovg*.o -lm -lpthread -o obj/test
