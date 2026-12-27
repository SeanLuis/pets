#!/bin/bash
# Builds the three apps from source and writes the .zip files to downloads/.
# Runs on Linux (Ubuntu or Debian). Install these once:
#   sudo apt install git curl zip libglib2.0-bin libx11-dev libxext-dev libxfixes-dev libxi-dev libxrandr-dev python3-pip
# From a Mac or Windows PC with Docker, see "Building from source" in README.md.
set -e; cd "$(dirname "$0")"
bash desktop/setup.sh
(cd desktop && bash linux.sh && bash windows.sh && bash gnome.sh)
bash mac/build.sh
python3 - <<'P'
import os, time, zipfile
UUID = 'pet-cursor@pet.cursor'
def pack(target, root, entries):
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        def put(a, b):
            if os.path.isdir(a):
                for n in sorted(os.listdir(a)): put(f'{a}/{n}', f'{b}/{n}')
                return
            i = zipfile.ZipInfo(f'{root}/{b}', time.localtime(os.path.getmtime(a))[:6]); i.create_system = 3; i.compress_type = zipfile.ZIP_DEFLATED
            i.external_attr = (0o100755 if os.access(a, os.X_OK) else 0o100644) << 16; z.writestr(i, open(a, 'rb').read())
        for a, b in entries: put(a, b)
    print(target, os.path.getsize(target) // 1000, 'KB')
os.makedirs('downloads', exist_ok=True); D = 'desktop/'
pack('downloads/pet-cursor-mac.zip', 'Pet Cursor for Mac', [('mac/out/Pet Cursor.app', 'Pet Cursor.app'), ('mac/README.txt', 'Read me first.txt'), ('LICENSE', 'License.txt'), (D + 'LICENSES.txt', 'Third-party licenses.txt')])
pack('downloads/pet-cursor-windows.zip', 'Pet Cursor for Windows', [(D + 'out/Pet Cursor.exe', 'Pet Cursor.exe'), (D + 'out/Pet Cursor ARM.exe', 'Pet Cursor ARM.exe'), (D + 'windows/README.txt', 'Read me first.txt'), ('LICENSE', 'License.txt'), (D + 'LICENSES.txt', 'Third-party licenses.txt')])
pack('downloads/pet-cursor-linux.zip', 'Pet Cursor for Linux', [(D + 'linux/install.sh', 'install.sh'), (D + 'linux/README.txt', 'Read me first.txt'), ('LICENSE', 'License.txt'), (D + 'LICENSES.txt', 'Third-party licenses.txt'), (D + 'gnome/' + UUID, 'gnome-extension'), (D + 'linux/pet-cursor.png', 'bin/pet-cursor.png'), (D + 'out/pet-cursor-x86_64', 'bin/pet-cursor-x86_64'), (D + 'out/pet-cursor-aarch64', 'bin/pet-cursor-aarch64')])
P
(cd downloads && sha256sum pet-cursor-*.zip > SHA256SUMS.txt && cat SHA256SUMS.txt)
