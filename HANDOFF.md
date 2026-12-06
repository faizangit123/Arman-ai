# Android handoff

## Android 1.13.0 · Voice and task continuity

The release app source is `bdbd662acaf82a30038f4961555f9006a03c7177`, version code 22, package `ai.arman.personal`. Android 1.12.1 evidence below is historical. Both editions share the same package and signing certificate. The full edition includes the opt-in floating window and notification listener.

- The homepage uses a layered ribbon, local greeting and a reduced-motion opening. An unfinished briefing, mailbox connection, pending permission or partial calendar event can surface a continuation on Home. Listening responds to microphone levels. The other states follow the assistant's actual activity.
- While Arman speaks during a foreground voice conversation, an addressed new request can interrupt playback. A recognized direct clock, notes or location question can also interrupt. Arman queues one request until the prior operation releases its lock. Playback echo and spoken approval during a review are excluded. Android microphone permission and revocable system-speech consent are separate.
- Read plans can combine the selected mailbox's unread email, authorized WhatsApp previews, notes, reminders, calendar, commitments, preferences and local time. Successful steps are checkpointed. Failed sources can be retried separately. Say **Save that briefing as a note** after completion. Arman verifies the SQLite write. A missing provider remains a pending step. The sharing edition accepts explicitly shared WhatsApp text.
- For a less familiar turn, a local example-based selector ranks supported read tools and proposes a next step when it can identify one clearly. A subsequent affirmative answer invokes the existing tool. Direct calling still requires a reviewed destination. General conversation remains available.
- The interaction references informed spoken interruption, continued conversation and making unfinished work visible. [Gemini Live controls](https://support.google.com/gemini/answer/15274899) · [New Computer's Dot](https://new.computer/dot) · [Dot’s ongoing responsibilities](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot)

TypeScript and 56 JavaScript tests passed on the release source. Live Gmail and Outlook need registered OAuth clients and a consenting mailbox. Live WhatsApp submission needs the full edition, notification access, and a current notification with a reply action. Physical microphone, Bluetooth and accent coverage require a real phone.

### Signed release and Android 15 checks

The private [Android 1.13.0 release](https://github.com/faizangit123/Arman-ai/releases/tag/personal-android-1.13.0) contains both signed APKs. Local files are under `releases/android-1.13.0-final/`. Both match their local release JS bundles, pinned model and the previous release certificate. The full and sharing manifests passed the SMS, overlay and notification-listener separation checks. Neither APK contained an `.env` file or the configured secret values used in the scan. [Checksums](docs/install-personal.md) · [Release-source CI](https://github.com/faizangit123/Arman-ai/actions/runs/47644663118)

On the installed full APK, Arman saved a uniquely named note, combined notes and Android reminders, and saved the completed briefing as a verified note after process restart. With no mailbox connected it returned the local clock reading, left the inbox step pending and restored **1 of 2 sources checked** on Home. A paraphrased reminders request proposed the correct tool and confirmation returned the actual reminder list. The floating assistant passed drag, compact chat, minimize, hide, restore and quit. Two English recordings passed the 2.5-second pause before “meeting” and a location follow-up without a wake phrase. A saved number survived restart and opened a call review. A separate install request opened Google Play search. No call was placed or third-party app installed in that test.

The Android 15 virtual microphone interrupted active note playback with a new “What time is it?” request. An independent UI snapshot captured the original note in the Speaking state during injection. The final response was a standalone local clock value. An earlier attempt near the end of an Android recognition window captured only “What”. Retest different audio routes and timings on a physical phone. Calendar creation also restored the incomplete draft after restart, collected its missing time and accepted cancellation without creating an event.

The full APK restored an outstanding mailbox request after process restart and reopened its Google account control. With notification access granted, the live Android listener reported that no WhatsApp previews were present. An actual WhatsApp notification reply and provider mail acceptance still require their respective accounts.

The signed sharing edition also ran on Android 15. With airplane mode enabled, it received both cold and warm text shares, checked a synthetic message for scam signals and summarized another shared passage on-device. The full edition was then restored on the emulator.

## Historical Android 1.12.1 installation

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
