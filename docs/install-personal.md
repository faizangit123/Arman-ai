# Install Arman

## Android phone

The personal app lives in `mobile/personal`. It uses native Android views through React Native, TypeScript and Expo native modules. The Java USB client is retained separately for users of the old pairing workflow.

The signed APK declares Android 7.0 (API 24) as its minimum. It contains 32-bit and 64-bit ARM and x86 native libraries. Release testing used an Android 15 emulator.

1. Sign in to the owner's GitHub account on the phone and download **Arman-personal.apk** from the [private Android 1.4.0 release](https://github.com/faizangit123/Arman-ai/releases/tag/android-v1.4.0). You can also copy `releases/android/Arman-personal.apk` to Downloads by USB.
2. Open the APK from Files, allow that file manager to install the app if Android prompts, and tap **Install**. Open **Arman**.
3. To try it with the laptop switched off, type **Remember the bicycle is in the garage** and tap **Ask Arman**. Close and reopen the app. Type **Read my notes**.
4. Type an open-ended question or tap **Speak to Arman**. Chat runs on the phone using the bundled SmolLM2-360M-Instruct model. No account or API key is required. Model inference supports 64-bit Android processes. Allow at least 300 MB of additional free space for the first chat, beyond the installed app. Camera input uses bundled image labeling.
5. **Phone tools** includes reminders, text files selected through Android's picker, contacts, SMS and WhatsApp drafts. Grant permissions when using a feature. Open **Tools** or the composer’s **+** button. The recipient's messaging app handles the final send. Reminders use Android notifications and are subject to system timing and permissions.
6. **Speak to Arman** opens a conversation immediately. **Settings → Listen for “Hey Arman”** waits for the wake phrase once. After Arman answers, the microphone listens for the next turn. The conversation closes after 30 seconds without another turn, when you leave the app, when you say **Stop listening**, or when you tap **End voice conversation**. **Stop speaking** interrupts the spoken reply. The microphone uses Android's recognition service and installed language support.

Open **Tools → Connections** to see which apps Android can launch. Type or say **Open YouTube and search game**, **Open Calendar**, **Open Clock**, or **Check my email**. Searches open the target app or a web browser. Your mail app manages its own signed-in account. Optional **Mail previews** reads the titles of up to five active notifications from supported mail apps when you ask. Enable or revoke access through Android's notification-access settings.

In **Settings**, tap **Voice language** to cycle between your phone language, English (India), English (US) and Hindi (India). Android's installed language packs determine local recognition support. **Try system speech** asks permission before using the device speech service, which may process audio online. The voice screen shows interim words when the recognizer supplies them. **Use these words** submits the displayed transcript. The rings, glow and waveform reflect Idle, Listening, Working and Speaking. Android’s reduced-motion setting makes them static.

Optional USB link: use the desktop pairing code and `adb reverse tcp:8765 tcp:8765` with an authorized USB connection. Open **Link a desktop** on the phone. Supported actions include sharing a note, checking laptop battery, and retrieving a desktop-requested SMS or dialer handoff. Phone-local features do not need this link.

For an unexpected text, say **That message looks odd**, then paste the message. You can also paste it first and choose **Phone tools → Check a suspicious message**. Arman explains specific warning signs and suggests how to check with the sender independently. This English-language check runs on the phone, never opens links, and keeps the pasted text out of chat history and cloud requests.

### Prepare for the next meeting

Type **Get me ready for my next meeting**, or use **Speak to Arman** and say it. Allow calendar access and notifications on the first request. You can put the phone away once Arman queues the brief. Tap **Meeting preparation** in Android notifications to read it. With notifications turned off, use **Phone tools → Open latest meeting brief**.

For a voice follow-up, keep Arman in the foreground and wait for **Listening**. Ask **Where is it?**, **When does it start?**, **What’s on the agenda?**, or **Read me the brief**. Arman answers from the same saved calendar entry and keeps its contents on the phone.

Arman checks the next timed event on visible phone calendars within 30 days. The brief includes the time, any location and agenda on the event, matching saved notes or text excerpts, and a suggested preparation time when there are at least 15 minutes left. To include a document, use **Phone tools → Add a text file for meeting prep** to save a local copy. Reimport it after changing the original. The app matches words in the event title against recent notes and imported files. The brief stays on the phone and the example request works without a laptop or AI key.

## Windows PC

Open `releases/desktop-verified/Arman Setup 1.0.0.exe`. Start **Arman** from the Start menu. Electron starts the bundled Python server on a private loopback port. The desktop data directory is per Windows user. This installer has no publisher signature. The source checkout's database and secrets are excluded. Configure your personal integrations in the installed app.

For local speech transcription, use an internet connection for the first recording so Arman can download the Whisper speech model. Later recordings can use the cached model offline.

## Build and verify from source on Windows

The existing browser development instructions remain in README.md. For a native release, use Python 3.11+, uv, Node 22+ and npm. Android requires JDK 17 and the Android SDK (API 36, build tools, NDK 27.1.12297006). Use the checked-in Android project, including its loopback-only network policy.

```powershell
npm.cmd --prefix frontend ci
.\desktop\build.ps1 -OutputDirectory releases/desktop-verified
python desktop/verify.py releases/desktop-verified/win-unpacked/resources/runtime releases/desktop-verified/win-unpacked/resources/ui
npm.cmd --prefix mobile/personal ci
npm.cmd --prefix mobile/personal run typecheck
.\mobile\personal\build.ps1
```

The build downloads the pinned quantized model into the ignored build cache and verifies SHA-256 before packaging. Model weights and private credentials stay outside source control. The APK includes the model's Apache 2.0 license. [Model weights and attribution](https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/blob/7be6f65f1db715fe5dc5a4634c0d459b4eed42ec/README.md)

The Android build picks up JAVA_HOME and ANDROID_HOME or uses the project-local toolchain under `.arman-android`. It signs the output using the personal key in `.arman-signing` and verifies the APK signature. Keep that private directory secure for future upgrades. Its password is protected by Windows DPAPI for the current account. The developer smoke test installs on a selected disposable emulator and verifies memory after a process restart.

```powershell
python mobile/personal/verify_android.py adb emulator-5584 releases/android/Arman-personal.apk --delivery
```

For meeting preparation, use a disposable emulator with no upcoming calendar events. The check creates its own calendar and selects a sample file using Android's picker.

```powershell
python mobile/personal/verify_meeting.py adb emulator-5584 releases/android/Arman-personal.apk
```

The voice test uses Android's installed English recognizer on a disposable Android 15 emulator with an empty calendar. Start the emulator with its token-protected localhost controller (`-grpc 8562 -grpc-use-token`) and audio enabled. The test injects synthesized recordings through the virtual microphone. Run from the project root on Windows.

```powershell
python -m pip install --target .arman-android/voice-test-libs grpcio grpcio-tools Pillow
.\mobile\personal\prepare_voice_test.ps1
$env:PYTHONPATH = (Resolve-Path .arman-android/voice-test-libs).Path
python mobile/personal/verify_voice.py adb emulator-5584 releases/android/Arman-personal.apk
python mobile/personal/verify_voice.py adb emulator-5584 releases/android/Arman-personal.apk --wake
python mobile/personal/verify_voice_chat.py adb emulator-5584 releases/android/Arman-personal.apk
python mobile/personal/verify_actions.py adb emulator-5584 releases/android/Arman-personal.apk
python mobile/personal/verify_motion.py adb emulator-5584 releases/android/Arman-personal.apk
```

To repeat the live provider checks from the source checkout, use the configured Gemini project with billing disabled. The first command tests failover. The other two use disposable local files and check the resulting document or spreadsheet value.

```powershell
.\backend\.venv\Scripts\python.exe -m backend.check_gemini --verify-fallback
.\backend\.venv\Scripts\python.exe -m backend.verify_personal --scenario word
.\backend\.venv\Scripts\python.exe -m backend.verify_personal --scenario spreadsheet
```
