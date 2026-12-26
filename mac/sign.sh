#!/bin/bash
# Optional: ships the app without the macOS warning. Runs on a Mac with Xcode and an Apple Developer account.
# Once, beforehand:  xcrun notarytool store-credentials pet-cursor
# Usage:  ./sign.sh "Developer ID Application: Your Name (TEAMID)" "/path/to/Pet Cursor.app"
set -e; ID="$1"; APP="$2"; [ -d "$APP" ] || { echo "Missing the path to the app"; exit 1; }
codesign --force --options runtime --timestamp --sign "$ID" "$APP"
T=$(mktemp -d); ditto -c -k --keepParent "$APP" "$T/app.zip"
xcrun notarytool submit "$T/app.zip" --keychain-profile pet-cursor --wait
xcrun stapler staple "$APP"
mkdir "$T/dmg"; cp -R "$APP" "$T/dmg/"; ln -s /Applications "$T/dmg/Applications"
hdiutil create -volname "Pet Cursor" -srcfolder "$T/dmg" -ov -format UDZO "Pet Cursor.dmg"
codesign --timestamp --sign "$ID" "Pet Cursor.dmg"; echo "Done: Pet Cursor.dmg"
