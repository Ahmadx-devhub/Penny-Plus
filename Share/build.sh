#!/usr/bin/env bash
BT=$(printenv BT || true); SDK=$(printenv SDK || true)
set -eu
cd "$(dirname "$0")"
if [ -z "$BT" ];then BT="$ANDROID_HOME/build-tools/35.0.0";fi
if [ -z "$SDK" ];then SDK="$ANDROID_HOME/platforms/android-35/android.jar";fi
mkdir -p build/{dex,gen,classes}
"$BT/aapt2" compile --dir res -o build/resources.zip
"$BT/aapt2" link -I "$SDK" --manifest AndroidManifest.xml --java build/gen -A www -o build/base.apk build/resources.zip
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$SDK:$BT/core-lambda-stubs.jar" -d build/classes src/*.java build/gen/com/penny/dailyexpenses/share/R.java
"$BT/d8" --lib "$SDK" --min-api 23 --output build/dex build/classes/com/penny/dailyexpenses/*.class build/classes/com/penny/dailyexpenses/share/*.class
(cd build/dex && zip -q -0 ../base.apk classes.dex)
"$BT/zipalign" -f 4 build/base.apk build/aligned.apk
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:PASS --out build/Penny-Plus-Share-6.1.apk build/aligned.apk
"$BT/apksigner" verify --verbose build/Penny-Plus-Share-6.1.apk
