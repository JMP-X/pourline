#!/bin/sh
# Builds build/Pourline.apk. Ubuntu 24.04 packages:
#   apt install openjdk-21-jdk-headless nodejs aapt apksigner zipalign dalvik-exchange libandroid-23-java
#
# Without settings the APK is signed with a debug key that is made on the first run.
# For a release, set KEYSTORE, KEY_ALIAS and KEYSTORE_PASSWORD.
set -e
cd "$(dirname "$0")"
node --check assets/tint.js && node --check assets/app.js
SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
rm -rf build/classes build/*.apk build/*.dex && mkdir -p build/classes

if [ -z "$KEYSTORE" ]; then
    KEYSTORE=debug.keystore; KEY_ALIAS=debug; KEYSTORE_PASSWORD=android
    [ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASSWORD" -alias "$KEY_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Pourline debug"
fi
export KEYSTORE_PASSWORD

javac -nowarn -source 8 -target 8 -bootclasspath "$SDK" -d build/classes src/app/pourline/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A assets -I "$SDK" -F build/raw.apk
(cd build && aapt add raw.apk classes.dex >/dev/null)
python3 patch_manifest.py build/raw.apk build/patched.apk
zipalign -f 4 build/patched.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-key-alias "${KEY_ALIAS:-pourline}" --ks-pass env:KEYSTORE_PASSWORD --min-sdk-version 26 --out build/Pourline.apk build/aligned.apk
apksigner verify --min-sdk-version 26 -v build/Pourline.apk | head -4
