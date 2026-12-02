#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
export PATH="$HOME/.local/bin:$PATH"
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/share/jdk-21}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/.local/share/android-sdk}"
cd "$ROOT"
"$HOME/.local/bin/npm" run android:sync
python3 tools/build-android-assets.py
(
  cd android
  ./gradlew assembleDebug
)
mkdir -p releases
cp android/app/build/outputs/apk/debug/app-debug.apk releases/Duo-0.2.0-debug.apk
printf 'APK: %s\n' "$ROOT/releases/Duo-0.2.0-debug.apk"
