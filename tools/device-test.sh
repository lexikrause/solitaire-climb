#!/usr/bin/env bash
# Runs on a CI emulator: install the APK, check the game appears, then let
# Android's Monkey hammer it. Results are written as GitHub annotations.
set -u
PKG=com.lexikrause.solitaireclimb
adb() { timeout 420 "$(type -P adb)" "$@"; }  # a dead emulator must not hang the job
alive() { timeout 30 "$(type -P adb)" shell true >/dev/null 2>&1; }
fail() {
  [ -f "monkey-${seed:-}.log" ] && { echo "Last things Monkey did:"; grep -vE "^ +//" "monkey-$seed.log" | tail -60; }
  alive || { echo "::error title=device test::the emulator died ($1); not an app result"; exit 1; }
  echo "::error title=device test::$1"
  # Android's own record of why the app's process ended.
  why=$(adb shell dumpsys activity exit-info $PKG | grep -E "reason=|description=|status=" | head -6 | tr '\n\r' '  ')
  log=$(adb logcat -d | grep -E "$PKG|FATAL|AndroidRuntime: (java|	at)|CONSOLE|lowmemorykiller|DEBUG +:" | grep -v "uid 2000" | tail -25 | cut -c20-220)
  echo "::error title=exit-info::${why:-none}"
  echo "::error title=logcat::$(printf '%s' "$log" | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
  exit 1
}
shot() {
  adb exec-out screencap -p > "$1.png"
  convert "$1.png" -resize 240x -quality 40 -strip "$1.jpg"
  # Annotations are cut at 4096 characters, so send the picture in numbered pieces.
  base64 -w0 "$1.jpg" | fold -w 4000 | head -4 | awk -v n="$1" '{ printf "::notice title=shot-%s-%d::%s\n", n, NR, $0 }'
}

adb install -r app/build/outputs/apk/debug/app-debug.apk || fail "install failed"
sleep 30 # let a freshly booted emulator settle
# Keep Monkey's swipes off the status bar, whose quick settings can power the device off.
adb shell cmd statusbar send-disable-flag statusbar-expansion quick-settings
adb logcat -G 16M
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity || fail "app did not start"
sleep 8
[ -n "$(adb shell pidof $PKG)" ] || fail "app is not running after start"
shot start

system=$(adb shell pidof system_server)
total=0
for seed in "${@:-1}"; do
  adb shell am start -n $PKG/.MainActivity >/dev/null
  adb shell monkey -p $PKG -s $seed --throttle 100 --ignore-crashes --ignore-timeouts --pct-touch 60 --pct-motion 30 --pct-appswitch 10 --pct-syskeys 0 --pct-anyevent 0 -v 4000 > monkey-$seed.log 2>&1
  status=$?
  grep -qE "// (CRASH|NOT RESPONDING): $PKG" monkey-$seed.log && { grep -A20 -E "// (CRASH|NOT RESPONDING)" monkey-$seed.log; fail "monkey seed $seed: the app crashed or hung"; }
  [ $status -eq 0 ] || { grep -E "CRASH|NOT RESPONDING|System appears|Events injected" monkey-$seed.log; fail "monkey seed $seed stopped early, not traced to the app (exit $status)"; }
  total=$((total + 4000))
done

adb logcat -d > logcat.txt
grep -A3 "FATAL EXCEPTION" logcat.txt | grep -q "$PKG" && fail "Java crash in logcat"
grep -qE "CONSOLE.*(Uncaught|TypeError|ReferenceError)" logcat.txt && fail "JavaScript error in logcat"
adb shell am force-stop $PKG
adb shell am start -W -n $PKG/.MainActivity >/dev/null
sleep 6
shot after-monkey
[ "$(adb shell pidof system_server)" = "$system" ] || fail "Android restarted during the run, so the run proves nothing"
adb shell dumpsys activity activities | grep -E "ResumedActivity" | grep -q "$PKG" || fail "the game is not on screen after Monkey"
echo "::notice title=device test::$total Monkey events, no crash, hang or JavaScript error"
