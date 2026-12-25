#!/usr/bin/env bash
# Read-only. No installation, uninstall, upload, or permission changes.
set -u
adb="$HOME/Android/Sdk/platform-tools/adb"
if [ ! -x "$adb" ]; then adb=$(command -v adb || true); fi
if [ -z "$adb" ]; then echo "ADB missing. Check Android SDK Platform Tools."; exit 1; fi
devices=$(timeout 12 "$adb" devices) || { echo "ADB server unavailable."; exit 1; }
count=$(printf '%s\n' "$devices" | awk 'NR>1 && NF>1 {n++} END {print n+0}')
if [ "$count" -gt 1 ]; then echo "Connect only the Pixel 6."; exit 1; fi
case "$devices" in
 *unauthorized*) echo "Unlock phone and approve USB debugging only for your trusted laptop.";exit 1;;
 *offline*) echo "Device offline. Reconnect cable and unlock.";exit 1;;
 *"no permissions"*) echo "Linux USB access error. Check Android udev rules.";exit 1;;
esac
if [ "$count" -eq 0 ]; then
 if command -v lsusb >/dev/null && lsusb -d 18d1: >/dev/null 2>&1; then
 echo "Google USB visible. Check USB debugging, authorization and Android udev rules."
 else echo "No ADB device. Unlock phone, check USB data cable and USB debugging.";fi
 exit 1
fi
echo "Connected. Android API level:"
timeout 6 "$adb" shell getprop ro.build.version.sdk
if timeout 6 "$adb" shell pm path com.penny.dailyexpenses.auto | grep -q '^package:';then echo "Auto already present for this user.";else echo "Auto not found for this user.";fi
echo "Recent Android installer codes (could include other apps):"
codes=$(timeout 10 "$adb" logcat -d -t 5000 2>/dev/null | grep -oE 'INSTALL_(FAILED|PARSE_FAILED)_[A-Z0-9_]+' | tail -4)
if [ -n "$codes" ]; then echo "$codes";else echo "No install code found. Run immediately after the error.";fi
