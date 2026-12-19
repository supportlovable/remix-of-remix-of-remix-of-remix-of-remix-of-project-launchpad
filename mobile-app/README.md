# Movie max Android app

Plain Java WebView app (no AndroidX) that opens the active website from Firebase `app_settings/active_site`.
Two builds from the same code: `phone` (com.moviemax.app) and `tv` (com.moviemax.tv, Android TV / Google TV with remote navigation from `app/src/tv/assets/tv.js`).

Release an update:
1. Raise `versionCode` and `versionName` in `app/build.gradle`.
2. Build: `gradle assemblePhoneRelease assembleTvRelease` (needs JDK 17 + Android SDK 34). Keep `app/moviemax.keystore` — updates must be signed with it.
3. Copy `app/build/outputs/apk/phone/release/app-phone-release.apk` to the website's `public/downloads/MovieMax.apk` and `.../tv/release/app-tv-release.apk` to `public/downloads/MovieMax-AndroidTV.apk`.
4. Set the same `versionCode`/`versionName` in the website's `public/app-update.json` (phone) and `public/tv-update.json` (TV) and publish the website. Leave `public/app-version.json` alone: only installs up to 1.0.4 read it, and they were signed with a key that was lost, so they cannot install newer builds.
Installed apps see the new version, download it automatically and show "tap to install".
