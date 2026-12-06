# Android handoff

## Android 1.15.1 · Mobile review

The signed release uses application commit `37bd8c1c24566ee5cb3da18b31edc5ceb059ae7a`, version code 25 and the existing full and sharing package ID. Both APKs passed signature, edition, bundled model, release bytecode, artwork and local credential checks. TypeScript and 63 tests passed, including numbered preview selection and source isolation. [Private CI](https://github.com/faizangit123/Arman-ai/actions/runs/47674483652) · [APKs and checksums](docs/install-personal.md) · [Design package](docs/design/arman-mobile/START_HERE.md)

Personalization shows the selected voice language on one row. Recent conversation searches the saved transcript on the phone. After retrieving mail or WhatsApp results in Chat, use **Browse inbox results** or **Browse WhatsApp previews**. Reading an email checks the selected mailbox. Reading a WhatsApp preview rechecks the live notification identity. **Prepare reply** enters the existing draft or dictation flow, followed by review before submission.

**Observed on the signed full APK, Android 15.** Before and after the update, the app could recall the SQLite note seeded in 1.14.0. The floating-window test opened the assistant over the Android launcher, retrieved local time, expanded, minimized, and exercised drag, hide, restore and quit. The mailbox request survived process restart, and the full edition queried the authorized WhatsApp listener and reported an empty list. Android dispatched its persisted mail job after the foreground process was closed. A fresh process read the queue, recorded completion and left the user in the launcher. This test used an empty queue without an authorized mailbox.

The isolated fresh-install test selected English (India), saved the chosen name, and continued with typing while Android microphone access remained off. After restarting the app, Recent showed the saved exchange, filtered it using a search query, restored it when the query was cleared, and continued the conversation. A native SQLite read returned the saved note. [Screenshots and signed APKs](https://github.com/faizangit123/Arman-ai/releases/tag/personal-android-1.15.1)

**Voice evidence.** A recording with 2.5 seconds of silence before “meeting” led to a meeting brief. A Hinglish follow-up in the same microphone conversation returned the correct seeded room. A spoken interruption 2.1 seconds into note playback kept “What” in the stored request and returned the local time. The first English follow-up run did not return the expected room. Android recorded “Where is it” as an interim transcript on that run. On a second English run the microphone failed to reopen after silence, before the room check. English hands-free continuation remains unreliable on this emulator. The release verification scripts are in commit 866635a. Reproduce with `verify_voice.py --split` and compare the final transcript to the room receipt.

**Remaining validation and design differences.** Live provider reads and sends require a registered mobile OAuth client and a consenting mailbox. WhatsApp reply submission needs a current notification with a compatible reply action. Test the microphone on the owner’s handset and Bluetooth headset. The shared APK was verified at package level for this release. Recent searches the existing rolling conversation. Dated message groups for older turns and a travel-aware timeline remain outside this build.

## Android 1.15.0 · Design review

The signed full and sharing APKs use version code 24 and app source `c47943b4f1da89d1b5f551e24c8c4eabc0aa0c55`. The owner-supplied design package arrived in `f202b07`. Its manifest matches the imported files, including all eight final boards. [Design guide](docs/design/arman-mobile/START_HERE.md) · [Installation and APK checksums](docs/install-personal.md)

Welcome holds for an explicit choice. Returning users go to the voice canvas, with Type, Talk and Recent connected to one conversation. The full edition uses the supplied 56 dp floating icon. Both editions keep the existing encrypted checkpoints, speech consent and local notes. My day, connected mail, memory editing, calendar and contact selection, task progress, and reviewed communications use the existing tools and storage.

Both signed APKs passed the release certificate, version, JS bytecode, companion artwork, model checksum, edition permissions and provider-credential checks. TypeScript and 62 tests passed locally and on private main. [CI result](https://github.com/faizangit123/Arman-ai/actions/runs/47670681072)

Android 15 device checks confirmed Home motion responds to Android’s reduced-motion setting. Restoring calendar access resumed meeting preparation, and a typed Hinglish follow-up returned the seeded room. Granting Android notification access resumed a WhatsApp query. Live email and WhatsApp submission need an authorized mailbox and an active compatible notification respectively. Physical microphone and Bluetooth performance still need handset verification.

The Android 15 test upgraded the full edition over 1.14.0 and recalled the existing SQLite note. In a fresh emulator profile, Welcome held, the chosen name survived a restart, typing left microphone access off, and Arman saved and recalled a new note. The floating control dragged to the opposite edge, opened a compact conversation that returned the device time, expanded, minimized, hid, restored its position and quit. A virtual-microphone run with a pause before “meeting” and a Hinglish follow-up passed. A separate English recording returned empty Android recognition segments and an interruption run missed the clock result. These results are specific to build 24.

## Android 1.14.0 · Voice, inbox and WhatsApp

The Android source commit is `536abd89c642ed1e013ff04c055e26e461bf4899`, version code 23, package `ai.arman.personal`. Both editions use the new blue, coral and magenta home and voice screens. The waveform responds to microphone levels while listening and honors reduced motion.

Foreground speech keeps the system recognizer on the phone microphone during playback and during the next foreground conversation turn. On Android 13 and later, Arman requests a 15-second minimum listening session with segment results. An earlier test build supplied a separate audio stream that the emulator recognizer silently ignored. If the recognizer rejects the mode, Arman falls back to single-shot recognition. Short overlapping hypotheses can complete familiar read-only questions in English or Hinglish. For an active meeting, Arman can use an alternate Android transcript when a Hinglish lead-in is ambiguous and the rest of the question agrees. Reviewed sends still require a separate confirmation.

The selected inbox or WhatsApp preview survives a conversation checkpoint. Switching to WhatsApp invalidates an earlier email as a target for an implicit reply. After displaying messages, say **read the second one**, **agla padho**, or **iska reply likho: I'll be there by eight**. Gmail keeps the pending goal before opening account selection. Full-edition WhatsApp rechecks notification access and the active conversation before preparing a reply. Its reply action must still exist at submission. The sharing edition accepts text explicitly shared to Arman.

TypeScript and 62 tests passed locally. [Private CI result](https://github.com/faizangit123/Arman-ai/actions/runs/47655674484)

**Signed artifacts.** Both files in `releases/android-1.14.0/` passed the release certificate, APK v2 signature, JS bytecode, model checksum and edition-boundary checks. Both passed the local check for packaged environment files and configured credential values. The installation guide lists the SHA-256 for each file. Earlier builds of version 23 in other local folders are superseded.

**Interruption evidence.** On Android 15, the emulator played a recording of “What time is it?” 4.5 seconds after the interruption microphone opened while Arman was reading a saved note aloud. Android reported “What”, then “What time”, then the full question. The app interrupted playback, returned the local time and retained the question in Chat. The preceding microphone build also passed at 2.1 seconds. To reproduce the later interruption, set `ARMAN_TEST_INTERRUPT_DELAY_SECONDS=4.5` and run `verify_interrupt.py` against the signed full APK.

**Conversation and messaging on the signed full APK.** Two separate microphone runs paused 2.5 seconds before “meeting”. The next utterance was “Where is it?” in one run and “Aur, where is it?” in the other. Both returned the room from the test calendar without another wake phrase. The emulator also restored a pending mailbox request after process restart and queried the authorized Android notification listener for WhatsApp. With no WhatsApp alerts present, Arman reported an empty list.

**Other device coverage.** The preceding 1.14.0 candidate at `95293b4` passed the Calendar permission-return and typed Hinglish location check. A two-source briefing saved to SQLite, survived restart and resumed with the remaining mailbox step pending. The follow-up reminder read also returned the expected result. The signed release also extends the listening window and prevents a WhatsApp follow-up from targeting an earlier email.

**Next live checks.** Test interruptions on the owner's handset and Bluetooth headset. Register the Gmail Android OAuth client and authorize a test mailbox for live reads, reviewed sends and reply monitoring. For WhatsApp, a consenting test conversation must generate an active notification with an Android reply action. A successful local submission does not establish recipient delivery.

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
