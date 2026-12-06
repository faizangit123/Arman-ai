# Android handoff

## Source and installation

The Android app source for **1.12.1, version code 21**, is commit `835e1ac1efacacfc01d1e0c6dee47edbab76e1cf` on private `faizangit123/Arman-ai/main`. Later verification and documentation commits may follow that source revision. The Android 15 emulator upgraded from 1.12.0 full to 1.12.1 full. Android reported version name 1.12.1, code 21 and the registered `.MailAlerts` service. Both editions share the package name and release certificate, so the version number alone cannot identify the edition.

The signed full APK, sharing APK and Play bundle are under `releases/android-1.12.1/`. GitHub's SHA-256 digests matched all three local artifacts. Use the private release links and APK checksums in [the installation guide](docs/install-personal.md).

## What changed

- Build 21 fixes the case where Android emits “Get me ready for my next”, pauses, reports only “Meeting”, and ends the same recognition window with an empty result. The assistant combines the unfinished meeting frame and the final word.

- The phone remembers foreground system-speech consent separately from Android microphone permission. Settings can revoke consent. While Arman speaks in a foreground voice conversation, recognition accepts short interruption phrases, including “hold on” and “ruko”. The spoken text is checked for echo. The square stop control also releases playback immediately.
- The home screen combines voice and text entry, a short opening animation, and the user's calendar and reminders. It respects the system's reduced-motion preference. Listening uses Android microphone levels. Speaking and thinking use state animations. The full edition’s floating panel has expand and minimize controls, a notification entry point, and repositioning on rotation.
- Chat restores the latest local exchanges and the context needed for pending calendar questions, selected messages, contact disambiguation, and meeting follow-ups. The encrypted conversation checkpoint is separate from the model’s recent general-chat history. An unfinished draft still requires approval.
- Calendar creation collects a title, day and time across turns. Notes accept ordinary wording. Arman can store a named phone number locally and prepare a reviewed call to that number. Google Play requests open search results or a known listing for the user to review. Gmail and Outlook requests enter the existing account chooser and mailbox tools. WhatsApp requests use active authorized notification previews.
- Permission recovery from 1.11.1 remains in place for calendar reads and exports, reminders, camera, contacts, notification access, and reviewed communication. A reminder keeps the originally authorized time across the settings visit.

## Verification and remaining work

Local TypeScript and 53 mobile tests passed for the app source, including overlapping speech segments, bilingual meeting follow-ups, interruption commands and echo rejection, calendar detail collection, note wording and Play Store routing. The reminder regression test covers denial, preservation of the scheduled time, and duplicate prevention.

Build 20 on Android 15 passed note creation and transcript restoration, calendar draft continuation after restart, the Android Calendar permission round trip, a typed Hinglish location follow-up and the full floating-window workflow. Its virtual-microphone test exposed the issue fixed by build 21. [Build 21 CI](https://github.com/faizangit123/Arman-ai/actions/runs/47639596047)

On build 21 full, the calendar test denied access, opened Android Settings, granted access and returned to Arman. Meeting preparation resumed and the typed follow-up “Aur woh kahan hai” returned the generated calendar event’s exact room. The signed release is published. The historical branch `feat/desktop-secretary` was advanced to private `main` by fast-forward. [GitHub branch comparison](https://github.com/faizangit123/Arman-ai/compare/feat%2Fdesktop-secretary...main)

The Android 15 virtual microphone also passed the two-turn English test on build 21. The recording said “Get me ready for my next”, paused for 2.5 seconds, then said “meeting”. Arman started meeting preparation. A separate recording asked for the location without repeating the wake phrase. The observed answer was “It’s at Maple room.” Leaving the app ended the foreground voice session. The virtual microphone needed paced real-time audio after a cold boot. Build 21 also passed note and transcript restoration and resumed a calendar draft after process restart.

In a separate emulator check Arman remembered a fictional contact’s number across restart and opened a call review with the saved number. The test cancelled before dialling. “Install VLC” handed the search to Android. Actual installation is the user’s choice in Google Play. The full-edition floating orb also passed dragging, compact chat, minimize, notification hide/show, restoration at the saved edge, and quit on the final APK.

Production Gmail and Outlook actions need provider registration and mailbox consent. WhatsApp needs a signed-in phone with a live notification reply action. Independent online inference needs the owner's HTTPS relay, an expiring pass and a billing-disabled provider project. No provider secrets belong in the APK. Physical-device checks should cover Bluetooth audio, speaker echo and mixed Hindi/English transcription with the installed recognition languages.

Continue from the current private main. Read [the capability audit](docs/capability-audit.md) before treating an older emulator result as evidence for a new release. The GitHub visibility check detected public visibility before pushing this release. The owner-authorized switch to private was applied and verified before the push.
