#!/usr/bin/env bash
# Runs on a CI emulator: install the APK, check the game appears, then let
# Android's Monkey hammer it. Results are written as GitHub annotations.
set -u
PKG=com.lexikrause.solitaireclimb
fail() { echo "::error title=device test::$1"; adb logcat -d | grep -E "AndroidRuntime|CONSOLE" | tail -30; exit 1; }
shot() {
  adb exec-out screencap -p > "$1.png"
  convert "$1.png" -resize 300x -quality 45 "$1.jpg"
  echo "::notice title=shot-$1::$(base64 -w0 "$1.jpg")"
}

adb install -r app/build/outputs/apk/debug/app-debug.apk || fail "install failed"
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity || fail "app did not start"
sleep 8
[ -n "$(adb shell pidof $PKG)" ] || fail "app is not running after start"
shot start

for seed in 1 2 3; do
  adb shell am start -n $PKG/.MainActivity >/dev/null
  adb shell monkey -p $PKG -s $seed --throttle 40 --pct-touch 60 --pct-motion 30 --pct-appswitch 5 --pct-anyevent 5 -v 5000 > monkey-$seed.log 2>&1 \
    || { tail -30 monkey-$seed.log; fail "monkey seed $seed found a crash or hang"; }
done

adb logcat -d > logcat.txt
grep -q "FATAL EXCEPTION" logcat.txt && fail "Java crash in logcat"
grep -qE "CONSOLE.*(Uncaught|TypeError|ReferenceError)" logcat.txt && fail "JavaScript error in logcat"
adb shell am force-stop $PKG
adb shell am start -W -n $PKG/.MainActivity >/dev/null
sleep 6
shot after-monkey
echo "::notice title=device test::15000 Monkey events, no crash, hang or JavaScript error"
