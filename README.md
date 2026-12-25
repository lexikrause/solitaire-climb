# Solitaire Climb

Klondike solitaire for Android, seen from above, on a fantasy climb:
Tavern Barrel, Wizard's Desk, Dragon's Hoard, Cloud Top, Moon Rock.
Every 3 wins opens the next table. Every deal can be won, and Hint follows a real winning line.

Tap a card to send it to its best spot, or drag it. Draw 1 or draw 3, unlimited undo (last 200 moves) and redeals.

## Get the APK

Open **Actions > Build APK**, pick the newest successful run and download `solitaire-climb-apk` (you must be signed in to GitHub).
Unzip it on your phone, open the `.apk` and allow installing from that app.
It is a debug build for your own phone, not a Play Store release.

## Work on it

- Game: `app/src/main/assets/` (plain HTML and JavaScript). Android wrapper: `MainActivity.java`.
- Rule, solver and hint tests: `node --test test/*.test.js`
- Random-input test in a browser: `node tools/monkey.js [players] [actions]`
- Play every listed deal by hints: `node tools/hint-player.js 600`
- New list of winnable deals (after changing deal or shuffle code): `node tools/make-deals.js`
- Android Monkey test: runs on an emulator in the Build APK workflow (`tools/device-test.sh`)
- Browser play-through (needs Playwright): `node tools/screens.js <outdir>`
- Local APK (needs the Android SDK, platform 35): `gradle :app:assembleDebug`
