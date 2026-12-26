#!/bin/bash
# Fetches what the builds need (on Linux): QuickJS-ng, PlutoVG, the X11 headers, zig and rcodesign.
set -e; cd "$(dirname "$0")"; mkdir -p lib linux/inc
[ -d lib/quickjs ] || { git clone https://github.com/quickjs-ng/quickjs.git lib/quickjs; git -C lib/quickjs checkout -q d1593db5c1a9da7dd94911eaddfb91006b26fe42; }
[ -d lib/plutovg ] || { git clone https://github.com/sammycage/plutovg.git lib/plutovg; git -C lib/plutovg checkout -q e37550c3e921957a62b369d9315897c5695ab050; }
cp -rL /usr/include/X11 linux/inc/   # packages: libx11-dev libxext-dev libxfixes-dev libxi-dev libxrandr-dev
python3 -m ziglang version >/dev/null 2>&1 || pip install ziglang==0.17.1 || pip install --break-system-packages ziglang==0.17.1
[ -x lib/rcodesign ] || { V=apple-codesign-0.29.0-$(uname -m | sed s/arm64/aarch64/)-unknown-linux-musl; curl -fsSL "https://github.com/indygreg/apple-platform-rs/releases/download/apple-codesign%2F0.29.0/$V.tar.gz" | tar xz -C lib; mv lib/$V/rcodesign lib/rcodesign; rm -r lib/$V; } # ad-hoc signature for the Mac app
echo "Ready: bash linux.sh, bash windows.sh and bash gnome.sh leave everything in out/"
