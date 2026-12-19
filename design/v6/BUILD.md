# Private Android review build

Verify [open-web voice research](../../docs/WEB_RESEARCH.md) on a normal connected Android build. Choose an unfamiliar non-news question. Record discovered domains and checked times separately from audible playback.

## Connected acceptance

Follow [LIVE-09](../../docs/ONLINE_FIRST.md#live-09--prove-each-outcome-separately) in each supported regular Android edition. Confirm the intended connected service and record the build identifier. Keep offline fixtures and sandbox entries isolated. Repeat a permitted public query on a connected device and record attributable results. Use physical hardware for speech timing and interruption. Keep purchases and messages out of live tests.

Run the commands below from the repository root using PowerShell. On the owner workstation first apply [Windows storage](../../docs/windows-storage.md) in each shell. The script uses the prepared D drive cache automatically. Elsewhere supply -Cache with your local Android toolchain path and set ANDROID_HOME to its SDK.

## Rebuild

```powershell
Push-Location mobile\personal
npm.cmd run typecheck
npm.cmd test
Pop-Location
.\design\v6\review-build.ps1 -Edition both
```

The local script uses Gradle 8.14.3, a portable JDK 17, SDK tools and the dependency cache under `D:\AV7-build` on the owner workstation. Keep `review-cache.gradle` next to the script. It uses the locally cached React Native and Hermes 0.81.5 libraries when both are available. Their SHA-512 hashes were compared with the Gradle module metadata. No system Java installation is required. The project needs its installed Node dependencies and the verified SmolLM2 model under `.arman-android\models`.

The script checks for the model, character stage, native x86_64 library and JS bundle, then signs with the Android debug keystore and verifies the signatures. The Gradle release variant embeds the bundle. These APKs are for emulator review only. Keep them private. They carry no production signature.

## Launch on the test emulator

```powershell
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"
& $adb devices
& $adb -s emulator-5554 install --no-incremental -r .\design\v6\review-apks\Arman-V7-full-emulator.apk
& $adb -s emulator-5554 shell am start -W -n ai.arman.personal/.MainActivity
```

Confirm the serial belongs to the test profile first. Both editions use `ai.arman.personal` and replace each other. Installing with `-r` retains app data when signatures match. On a signature mismatch use a separate test profile. Preserve the existing installation and its data.
