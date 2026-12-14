# Arman capability audit

For Android V2, consult [the route map](mobile-v2/ROUTES.md) and [acceptance checks](mobile-v2/ACCEPTANCE.md). All entries below are historical snapshots of their named versions. Earlier statements about visual approval apply only to those versions.

## Android 1.25.1 · Calendar context and voice recovery

Direct event questions read Android Calendar without importing notes or starting the briefing job. Follow-ups query the selected occurrence again. A missing, moved or expired event needs a new selection. The separate meeting preparation workflow uses saved materials and can notify when its brief is ready. The offline chat path filters common unsupported execution claims and repeated provider warnings. That filter cannot guarantee factual model output. [Runtime evidence and limits](../HANDOFF.md)

## Android 1.25.0 · Voice and dependent results

The six December 12 boards replace the earlier visual direction. The app now uses an Android GL surface, generated geometry, shader materials, native compact artwork and updated branding. Home, voice and task detail are driven by the conversation and executor. Task progress counts results persisted by the executor. The calendar and reminder queries produced a combined verified phone note on the Android 10 emulator. After force-stop and relaunch, “Read the second result” returned the saved reminder observation. A saved lookup can supply a reviewed outgoing draft. No live message delivery was demonstrated. [Source and device evidence](../HANDOFF.md)

Earlier entries document their respective builds. They do not establish current design fidelity, 60 FPS, account authorization, voice recognition quality or background availability.

## Android 1.24.0 · Connected execution

The full APK on Android 10 read the calendar, wrote a persistent note and opened Clock from one request. A changed calendar event required a new reminder review and the revised reminder was verified in Android. A note-to-SMS task resolved a real local contact and opened a populated, cancellable recipient review. Live delivery and automatic tracking after reminder registration remain unverified. [Device evidence and source](../HANDOFF.md)

## Android 1.23.0 · Recurring personal briefings

On Android 10, a conversational request selected the calendar and a phone-note write. The user reviewed the scope, enabled the routine and changed the time in conversation. With the activity closed, the registered Android worker saved a uniquely named event. The test removed the original calendar entry before opening Arman, then read the saved name from phone notes. The test explicitly dispatched the job in its due window. Unattended dispatch latency, signed-in mail reads and physical microphone performance need separate evidence. [Handoff](../HANDOFF.md)

## Android 1.22.0 · Proactive overview

Android 15 verified calendar conflict reporting, recovery of the offered event after restart, closed-activity execution of the registered overview worker, and narrowing a blocked goal before saving. Android 10 verified note persistence and the overview on a small low-memory emulator. The worker test explicitly dispatched the registered job through Android. It does not measure unattended scheduling latency. Live provider submission and handset audio routes require separate checks. [Evidence](../HANDOFF.md)

## Android 1.21.1 · Voice and contact tools

The signed full edition retained both sentences of a spoken goal on an Android 15 emulator, read a uniquely named event from tomorrow’s Android calendar and saved the result in phone notes. Contact lookup queries the Android address book, and a subsequent call request revalidates the saved contact and number before showing call approval. The emulator exercised this review with a local test contact. Live calls and provider message delivery were outside this check. [Release evidence](../HANDOFF.md)

## Android 1.21 · Goal execution

The voice session, chat, Home continuation and Activity now share persistent goals. The runner records permission failures and verified observations separately, retries eligible reads and preserves approvals. It can prepare a free-slot proposal, save a briefing, prepare a reviewed message and schedule a confirmed reminder derived from open work. Android 15 verified the calendar → briefing → free-slot review and unfinished work → restart → reminder paths. The task detail shows the exact sources used. [Device evidence and release history](../HANDOFF.md)

The model operates within a registered tool set. Important-notification access requires the full edition and a connected Android listener. Mail reads require the selected authorized account. Calendar changes and communications continue to use the existing review flows. Restricted background scheduling, locked devices, account access and the installed Android voice service affect availability.

## Android 1.20.0

Both Android editions support on-device personal checklists. Checklist details, item status and the selected list survive process restarts. Conversation receipts retain their list ID. Calendar-linked lists use the event ID and occurrence start time. Reviewed reminders still require Android notification access. Account and speech prerequisites for the other tools are unchanged. See [current device evidence](../HANDOFF.md).

## Android 1.19.0

Build 30 adds native speech synthesis and audio-focus ownership, calendar draft editing, recurring reminder creation, combined note and reminder collection, component-specific app launches and an on-device message-check screen. Current hands-on results and remaining device/provider checks are recorded in [HANDOFF.md](../HANDOFF.md). Both signed packages passed release identity, permission and bytecode checks.

## Android 1.17.0

The [30-screen table](design/arman-mobile/implementation.md) maps each design surface to its entry point and implementation. The release adds explicit receipt, draft and permission state to the conversation and recovery screens. Local workflow checks and frame samples are recorded separately from provider and handset validation in [the handoff](../HANDOFF.md). The Outlook Sent-folder adapter test exercises positive matches, a different recipient and a change of account with read-only provider fixtures. A live account is needed to verify the provider result.

## Android 1.16.1

My day and numbered calendar results can prepare a specific timed appointment using its Android event ID and occurrence start. The conversation retains the selection across restart and rechecks the native calendar for changes. Follow-up location, time and reminder requests use the selected brief. This workflow uses the phone calendar and works without a connected mailbox. TypeScript and 65 logic tests passed. See the [Android handoff](../HANDOFF.md) for release and device evidence.

On the signed full APK, a calendar move invalidated the old selection, note edits survived restart, and Android retained and cancelled a recurring reminder. English and Hinglish microphone follow-ups and a first-word interruption passed on a fresh Android 15 emulator session. An earlier run on the same APK returned no speech while the Windows audio driver reported a lost buffer. Physical microphone, Bluetooth and lower-memory device performance remain unverified.

## Android 1.16.0

Both signed editions contain native daily calendar reads, a today/tomorrow timeline, contextual reminder collection, source-selectable briefings, individual source retries, a note editor and contact-relationship browsing. Existing Android, Gmail, Outlook, SMS and WhatsApp operations retain their prior authorization and edition requirements. New logic tests cover reminder corrections, restart serialization, bilingual time input, expiry, and restrictions on which calendar and mailbox sources a compound read may use. Device-specific results and limitations are recorded in [the release handoff](../HANDOFF.md).

## Android 1.15.1

Build 25 adds an optional voice-language picker at setup, local conversation search and tappable results backed by the selected mailbox or notification identity. Runtime speech and action dispatch are shared with build 24. On the signed full edition, Android 15 preserved the first word during a spoken interruption and answered a Hinglish meeting follow-up. Two English runs missed the expected room or failed to reopen the microphone after silence. Both APKs passed package and signature verification. Private CI passed 63 tests. Live account access, a reply-capable notification and physical audio routes require separate checks. [Current handoff](../HANDOFF.md)

## Android 1.15.0

Build 24 brings the supplied companion into the Android app, from first-run setup to Home, live conversation and the full-edition floating control. The app has action review cards, resumable source-by-source briefings and a searchable, editable personal memory view. Both signed artifacts passed identity, content and edition verification. Private CI passed TypeScript and 62 tests. Android 15 verified reduced motion, calendar permission recovery and notification access recovery. Release-specific evidence and open device/account checks are recorded in [the Android handoff](../HANDOFF.md).

## Android 1.14.0

Build 23 adds segmented recognition during spoken replies, conservative joining of split read-only questions, and English/Hinglish conversation navigation for email and WhatsApp previews. Selecting a WhatsApp preview checks its live notification identity. A pending mailbox request is saved before Android opens account selection. The refreshed home and active voice screens retain accessible controls and reduced-motion support. TypeScript and 62 local tests passed. The release evidence and account requirements are in [the handoff](../HANDOFF.md).

## Android 1.13.0

Build 22 adds a next-action home screen, spoken requests during playback, resumable briefings across local and connected sources, and a follow-up that saves a completed briefing as a verified phone note. The release source passed TypeScript and 56 tests. Account authorization and WhatsApp reply availability depend on the user's phone. Release-specific Android evidence and open checks are in [the handoff](../HANDOFF.md).

The signed full APK passed Android 15 checks for interrupting spoken note playback with a clock request, preserving a paused meeting request, answering a follow-up without the wake phrase, restoring an unfinished calendar draft, opening a saved-number call review, handing off a Play Store search, and exercising the floating window. The two-source briefing test verified both the saved result and partial recovery when a mailbox was unavailable. Android also returned the real empty WhatsApp notification list and restored the pending Google account chooser after restart. Live provider delivery and physical Bluetooth speech were outside these device checks.

## Android 1.12.1

Build 21 retains an unfinished meeting request when Android replaces its interim recognition text inside the same listening window. The test replays the observed sequence “Get me ready for my next”, “Meet”, “Meeting”, then an empty final result. It also checks that a new command can replace the unfinished request. The source passed TypeScript and 53 tests locally and in CI. [Private CI run](https://github.com/faizangit123/Arman-ai/actions/runs/47639596047)

On Android 15, the installed full APK recognized a recorded meeting request with a 2.5-second pause before “meeting”. A second recording asked for the location without a wake phrase and Arman returned the exact calendar room. Separate device checks verified resuming after a calendar permission grant, answering a typed Hinglish follow-up, saving a note and restoring both conversation and calendar-draft state after a process restart. The sharing APK passed signing, version, packaged-model and edition-boundary checks. [Release and signed downloads](https://github.com/faizangit123/Arman-ai/releases/tag/personal-android-1.12.1)

In the preceding signed build 20, device tests verified a note saved from natural language, conversation and calendar-draft restoration after process restart, return from Android Calendar settings, and a typed Hinglish follow-up that returned the exact test event location. The full-edition orb passed drag, compact chat, minimize, hide, restore and quit checks. The build-20 audio test exposed the transcript replacement fixed in build 21. See [the handoff](../HANDOFF.md) for the final device results. Sections below retain the evidence for their named releases.

## Android 1.12.0 and the 1.11.1 permission update

| Capability | Evidence and limits |
|---|---|
| Voice consent and interruption | Android checks the actual microphone grant on entry. Arman stores revocable consent for the system recognition service. During foreground playback, “hold on” or “ruko” interrupts; the tap control stops playback immediately. Ordinary approvals, dictation and tool requests are ignored during playback. Automated tests cover interruption wording and playback echo. Physical speech accuracy depends on the installed recognizer. |
| Meeting and calendar dialogue | The app retains trailing words across recognition windows. English and Hinglish location, start and agenda follow-ups use the selected meeting. Calendar drafts collect missing details, resolve relative dates when supplied, and still go through calendar selection, conflict detection and review. |
| Permission recovery | Android 1.11.1 extended recovery to calendar, camera, contacts, exports, reminders, notification services and the overlay. Reviewed calls and SMS remain drafts when returning from Android Settings. A reminder regression test checks the original scheduled time, expiry and duplicate prevention. |
| Conversation, contacts and mail | The encrypted local checkpoint restores recent conversations and tool selections. Named numbers prepare a reviewed call. Outlook requires a configured mobile client. Gmail and Outlook direct sending still need account consent. WhatsApp previews are limited to the authorized full edition and replies require an active action. |
| Home and floating controls | Voice and text share the home screen. The entrance respects reduced motion, a live input meter drives the listening waveform, and foreground playback has a stop control. The full edition's floating panel can expand or minimize, and the orb repositions when the display rotates. The interaction design drew on caption and interruption controls documented for Gemini Live. [Google's voice controls](https://support.google.com/gemini/answer/15274899?hl=en-GB) |
| Store actions | “Install VLC” opens Google Play results and leaves installation to the user. The app reports which handoff Android accepted. |

The 1.12.0 source passed TypeScript and 52 tests locally and in private CI. See [the release handoff](../HANDOFF.md) for the exact tested APK, emulator results and outstanding checks. [Private CI run](https://github.com/faizangit123/Arman-ai/actions/runs/47633199435)

## Android 1.11.0

| Try on the phone | Implementation and evidence |
|---|---|
| Answer “What should I call you?” or say “Skip for now” | First launch speaks the introduction when audio is allowed, then requests microphone access and listens. The preferred name is saved in encrypted storage. Existing profiles retain their preferences. The parser tests exercise English, Hindi, names with accents, skipping and going directly to a task. Actual speech depends on the Android recognition and voice services. |
| “Show important WhatsApp messages”, “Reply to the second one” | The full edition lists accessible active previews and binds the selection to a notification and its content. It collects the dictated reply and presents a readback for approval. The sharing edition accepts text through Android Share. Live WhatsApp submission requires a current reply action on the selected alert. |
| “Check my email”, “Read email one”, “Reply saying I can attend” | The Android Google account chooser can authorize a mailbox and return to the pending inbox request. Full Gmail reads verify the selected account, message and thread before extracting a plain-text body. Arman labels the provider preview when a body is unavailable. The reviewed draft, scheduled send and follow-up paths retain their existing approval requirements. No live mailbox was authorized in this build. |
| Return from Android permissions | WhatsApp preview requests, calendar event preparation and contact relationship requests store the pending goal. Arman checks Android access on return or restart and resumes an eligible task. The original event or message still requires review before submission. |
| Choose a voice language or go online | The picker offers 11 locales and defaults to US English. Recognition and available voices vary by device. Automatic routing uses an authorized private HTTPS service when configured and otherwise uses the bundled model. Online setup takes a temporary access pass. |

The 1.11.0 source passed TypeScript and 46 mobile tests locally and on the private Linux CI runner. These checks cover selection, mail parsing, voice turn assembly and task state. Live mailbox delivery, WhatsApp receipt and microphone accuracy on physical phones require separate evidence. [Private CI run](https://github.com/faizangit123/Arman-ai/actions/runs/47624539712)

Both build-18 APKs matched their final compiled JavaScript, offline model hash and existing signing certificate. The sharing APK excludes direct SMS permission and the notification listener. The full APK installed over the previous signed build on Android 15. With notification access revoked, “Show important WhatsApp messages” opened the real permission flow. Granting access and returning resumed the original request. The emulator had no real WhatsApp conversation to reply to. See `mobile/personal/verify_conversation_access.py`.

## Android 1.10.0

This section supersedes the corresponding 1.8 and 1.9 findings below. The mobile deliverable is the React Native app in `mobile/personal`. The responsive layout in Plan.pdf also applies to the desktop web interface.

| Workflow | Current evidence and boundary |
|---|---|
| “Show my notes and current time” | Named reads start immediately in spoken order. The phone checkpoints each completed read in encrypted storage. Activity can cancel the remaining steps or resume unfinished ones after restart. Notes, reminders, clock, meeting briefs, commitments and preferences are supported. The planner cannot add an unrequested source or insert a write. See `readTask.ts`, `devicePlan.ts`, `App.tsx` and `readTask.test.mjs`. |
| “Remind me if they don’t reply within two days” | Both mailbox adapters implement reviewed sending and reply checks. For monitored Outlook sends, Arman verifies an immutable draft reference and exact recipients before requesting submission. It checks the original sent item and looks for a newer message from the reviewed recipient in that conversation. Missing or inconsistent metadata requires attention. See `mailbox.ts`, `mailProtocol.ts` and `outlook.test.mjs`. Live Gmail and Outlook tests still need registered clients and account consent. |
| “Show my mail tasks” | A persisted Android job can start the mail runtime after the app process exits. Connections now shows each job’s next check and outcome and offers cancellation or retry when eligible. Optional generic alerts keep mail details inside the app. An ambiguous send is never automatically replayed. See `MailConnections.tsx`, `mailJobs.ts`, `MailWork.kt` and `mailJobs.test.mjs`. |
| Paused speech and follow-ups | `voiceTurns.ts` retains unfinished English, Hindi and Hinglish meeting phrases. `spokenIntent.ts` routes selected commands for meeting time, agenda, reminders, memories, mail jobs and message dictation. Partial-transcript approvals use the normalized command. Physical microphones, Bluetooth routes and unrestricted mixed-language dictation still need handset testing. |
| Notifications and messages | The full edition distinguishes a withheld SMS body from readable content, also in the diagnostic count. A WhatsApp notification reply confirms Android submission; carrier or recipient delivery needs independent evidence. The share APK uses Android handoffs. |
| USB pairing | Desktop controls and desktop Ollama read the same saved pairing. Replacing or forgetting a pair commits the token and certificate together. Existing pairs work after upgrade. See `desktopPair.ts`, `desktopPair.test.mjs` and `verify_pairing.py`. |

The release uses version code 17. On Windows, TypeScript checking and 43 mobile tests passed. On GitHub's Linux runner, a clean dependency install, TypeScript and the tests also passed. Both APKs matched the app bytecode from the final Gradle build, the offline model checksum and the existing signing certificate. The share APK omits the full edition's notification listener and SMS permission. [Private CI run](https://github.com/faizangit123/Arman-ai/actions/runs/47619389230)

On Android 15, the signed sharing edition passed a cold-start mail check after the original app process exited. Android dispatched it without forcing the job. An earlier full build recognized a virtual-microphone request with 2.5 seconds of silence before “meeting”, then answered “Where is it?” from the test calendar. The final 1.10.0 microphone replay timed out at the emulator audio interface. The final build recovered a checkpointed read task. Earlier checks exercised reviewed commitment persistence, confirmed deletion, Gmail chooser cancellation and opted-in active notification previews.

Android withheld the body of the emulator SMS. Arman identified the unavailable text; the SMS priority banner remains unverified. The provider/adapter tests exercise synthetic data and make no live mail delivery claim.

General-purpose cross-app automation, traffic estimates and unattended background hotword listening remain outside these verified workflows. Live account tests, real WhatsApp conversations and carrier receipts require an authorized account or handset.

## Android 1.9.1

Approved mail now uses a persisted, network-constrained Android job. Both APK editions use the same encrypted queue and the same sending code when Arman is open or closed. Opening the updated app registers waiting tasks from 1.9.0. The updated worker uses silent authorization for the previously connected account and records an actionable failure if consent is needed again.

On Android 15, the scheduler started a new Arman process after the old process exited, read the encrypted queue and recorded completion while the launcher stayed on screen. The diagnostic needed neither a forced scheduler command nor a mailbox. Separate tests with a simulated provider exercised approved submission, competing foreground and background triggers, pre-submission retries, uncertain sends and cancellation. Actual acceptance by Gmail or Outlook still needs an authorized mobile test account. A recipient address alone cannot grant permission to send.

Speech recognition now retains an unfinished clause when Android ends a recognition turn during a pause, including when its final result is empty after usable interim words. A new command can replace the fragment. The app requires a clearer confirmation when a pending action's approval is recognized only provisionally.

The signed full APK passed an Android 15 virtual-microphone test with “Get me ready for my next”, 2.5 seconds of silence, then “meeting”. “Where is it?” returned the test calendar location without another wake phrase. Unpaused speech passed separately. An earlier playback began just before the Android microphone restarted and lost the beginning of the sentence. The paused test passed with playback aligned to the listening window. Physical microphones and other speech engines remain unverified. The release passed TypeScript checking and 33 mobile tests. Download checksums for the published APKs appear in the installation guide.

## December 6 mobile development

Android 1.8.3 is the verified starting release for this work. The 1.9.0 entries below distinguish phone acceptance, tests using sample provider responses, and features that still need a real account or handset.

### Android 1.9.0 installed release results

Both owner-signed APKs report version code 15. Their offline model, signatures and edition-specific permissions passed verification. The release checker also rejected an older signed APK. TypeScript passed and all 28 mobile logic tests passed. The published private APK and bundle hashes match their local files.

| Android 15 emulator check | Observed result |
|---|---|
| Type a goal with the keyboard open, search YouTube, open email, Calendar and Clock | The editable draft and Send button stayed above the keyboard. Each requested Android app became the foreground activity. When mail previews were enabled, “Check my email” returned the available preview status inside Arman. |
| Save a commitment, restart, recall its original wording, delete it and restart | Passed with the full APK. |
| Connect Gmail and cancel | The real Android account chooser opened. Cancellation returned to Connections. Live mail still requires a registered app and account consent. |
| Turn on previews for an active app | Passed. Android posted an ordinary test notification, and Arman returned its unique text. After its body changed, the priority list showed the new text. Android withheld the bodies of real SMS alerts on this emulator and supplied “Sensitive notification content hidden”. The diagnostics count can include these system placeholders. |
| Move and use the floating assistant | Passed. The overlay moved to the opposite edge, answered in compact chat, minimized, hid, returned at the saved edge and quit. |
| “Get me ready for my next meeting”, then “Where is it?” | Passed on repeat using audio through the Android emulator's virtual microphone. The first attempt lost the last spoken word and missed the follow-up. The repeat recognized both turns, returned the fixture meeting's actual location, and stopped listening when backgrounded. Physical-microphone accuracy remains unverified. |
| Review a calendar conflict | Passed. A conflict arriving between review and save required renewed approval. Cancelling kept the calendar unchanged. Explicit override saved exactly one event. |

| Capability and example | Status and evidence |
|---|---|
| “Schedule a meeting tomorrow at 3 PM for 45 minutes” | **Implemented and tested on Android 1.8.3.** Two submissions produced one event. A newly arrived conflict required a second review. Cancellation, an explicit “save anyway”, adjacent time slots and events marked free passed. See `MeetingPrepModule.kt`, `verify_phone_calendar.py` and `verify_calendar_conflicts.py`. |
| “My manager is Robin Jones”, then “Call my manager” | **Implemented and tested on Android 1.8.3.** The contact link survived restart, the dialer received the selected number and the relationship could be removed. See `communication.ts`, `App.tsx` and `verify_phone_calendar.py`. |
| “Mom asked me to finish the project by 9 tonight” | **Implemented.** Local tests check the precise deadline, source words and sensitive-input filtering. Reviewed memories support search, correction, expiry and deletion. The phone can use a saved address to open Maps. See `personalFacts.ts`, `factStore.ts` and `mobileAssistant.test.mjs`. |
| “Check my important emails, prepare a reply and remind me if they don’t respond” | **Partially verified.** The phone selects the authorized mailbox, retrieves provider-flagged unread mail, checks available excerpts for requests and prepares a draft on the phone. If several messages match, the user chooses one. The review shows the account and recipient. Local tests check intent, recipients, MIME, attachments and reply matching. Live provider reads and submissions still require OAuth registration and consent. See `mailProtocol.ts`, `mailbox.ts`, `MailAuthorization.kt` and `mobileAssistant.test.mjs`. |
| “Send it tomorrow at 9 am” and “Show my mail tasks” | **Implemented but not tested with a live mailbox.** Scheduled sends persist after approval. The foreground app processes due tasks and retries transient reply reads. After an uncertain send, it asks the user to check Sent. Gmail monitoring verifies the original message, recipient and time. Outlook monitoring and guaranteed closed-app delivery remain open. See `mailJobs.ts` and `App.tsx`. |
| Personalized greetings and mixed-language requests | **Partially implemented.** Name, local time, quiet hours, call state, unlock events, recent interaction, reminders and speech preferences guide greetings. Selected Hindi and Hinglish commands are covered by logic tests. Unrestricted multilingual conversation quality, Bluetooth routing and manufacturer-specific background behavior require handset tests. See `presence.ts`, `spokenIntent.ts` and `DeviceApps.kt`. |
| “Show my notification previews” | **Partially implemented.** The full APK distinguishes permission, listener connection and visible text. It can include user-selected active apps. A prior real SMS reached Android Messages but its expected text was unavailable to Arman. A test notification and a real messaging app are separate acceptance cases. See `MailPreview.kt` and `verify_mobile_next.py`. |
| “Get me ready for my next meeting” then “Remind me an hour before the meeting” | **Partially verified.** Earlier Android microphone tests passed meeting prep and a follow-up without a second wake phrase. The new reminder path checks the saved event ID and time against Android before scheduling. See `MeetingPrepService.kt`, `MeetingPrepModule.kt` and `assistant.ts`. |
| Traffic estimates, travel-time departure alerts and arbitrary cross-app workflows | **Not implemented.** Maps can open directions. Arman has no routing-data provider for its own traffic estimates. The local planner supports a bounded set of tools. |
| Gmail/Outlook live delivery, WhatsApp consumer replies and physical carrier receipts | **Blocked by external requirements.** The owner has supplied a test email address. OAuth registration/consent, a signed-in WhatsApp account with a reply-capable notification, and a handset on a carrier are separate prerequisites. |

## Android 1.8.2 and Windows 1.4.0

Both APK signatures, the release identities (version code 13) and the offline model in each release file were verified. The phone build has 21 passing logic tests and passes TypeScript checking. Windows has 71 passing backend tests, including five new reply-monitoring cases. The tests use temporary databases and provider fixtures. Physical-handset speech and carrier delivery require separate evidence.

| Request | Implementation and verification |
|---|---|
| What are the latest world headlines? | Implemented and tested on Android 15. The installed APK returned current headlines and source links. The native feed reader checks HTTPS article hosts and tries a second publisher if needed. `NewsModule.kt` and `verify_read_tools.py`. |
| Please show my reminders and the current time | Implemented and tested. The installed app returned both results from phone-local tools in one answer. |
| Text Robin saying bring the folder | Implemented and tested on the full edition using microphone audio. Without a second wake phrase, Arman accepted a spoken revision to “bring the blue folder” and a final “Send it”. The emulator radio confirmed submission. A carrier delivery receipt was outside this test. `verify_spoken_message.py`. |
| Schedule a meeting called Design review tomorrow at 3 PM for 45 minutes | The phone shows the time, duration and writable calendar for review. If Android offers several calendars, choose a number. “Save it” inserts a calendar event, reads its fields back and checks an identical entry before inserting. “Cancel” discards the pending request. |
| Remember that my manager is Robin Jones | The phone accepts an exact, unique address-book name and stores its contact ID with Android secure storage. “Call my manager” resolves that contact’s current number for review. “Forget who my manager is” removes the relationship. An ambiguous name requires clarification. |
| Attach a document and resume the email draft | Passed on the installed sharing edition. The phone recorded the digest and size of a 48-byte document, restored the draft and Android read permission across restart, and handed it to Gmail. No email was sent. A newly selected document replaces the previous retained grant. |
| Email a contact and remind me if they have not replied in two days | Windows includes the Gmail recipient and monitoring period in the send review. A successful Gmail send receipt starts a persistent check of that thread. At the deadline, a matching incoming sender closes it. If no matching reply is present, Arman creates a private follow-up note and a Planner notice. A failed read waits to retry. Reconnecting a different account or cancelling in Planner stops the check. This requires the desktop service to be running. The follow-up draft requires a separate send request. |
| Windows provider sign-in | The 1.4.0 installer ran on Windows. In the installed Electron app, an offline request, pinning, restoring and deleting history entries, and saving private AI settings passed. Both provider callbacks returned to its actual loopback port and handled cancellation. Live mailbox consent, send receipts and reply monitoring still need an authorized account and recipient. |

### Device acceptance checklist

| Requested result | Evidence so far |
|---|---|
| Open WhatsApp and reply to a supported notification | Blocked on the emulator by the absence of a signed-in WhatsApp account and a reply-capable notification. |
| Direct call, resolve a misspelled name and send an approved SMS | An Android 15 emulator recorded an outgoing call after reviewing a spelling correction. The SMS radio callback returned success for a synthetic destination. A physical carrier receipt remains unverified. |
| Read unread email, identify an important email and send an approved reply | Desktop provider integrations and approval are implemented. Direct phone OAuth, multiple same-provider accounts and a live mailbox acceptance run remain open. Notification previews cover only content the OS exposes. |
| Make a note, set a reminder and deliver it with Arman closed | Earlier signed builds passed on Android 15. Their evidence appears in the release sections below. |
| Receive and summarize a new notification | Partially implemented. On Android 15 the phone received the synthetic SMS and Arman counted two active supported alerts. The requested priority text did not appear in the app. The end-to-end priority summary and banner remain unverified. |
| Create a calendar event and prepare tomorrow’s schedule | Android 1.8.1 introduces reviewed event creation. Calendar-to-Excel supports tomorrow; the earlier workbook check verified a real event and location for today. |
| Remember a commitment across restarts | Explicit notes persist. Automatic commitment extraction from conversations remains open. |
| Open the Excel Play listing and create a real workbook | Android 1.8.2 produced an actual workbook. An independent reader checked the event title, literal formula-like text and location. The test also found the correct success and failure statuses after restart. The emulator has no enabled activity for market links, and Android handed the Play URL to Chrome. The Excel listing and installation remain unverified on that image. |
| Answer a current-events question with sources | Passed on the installed Android 1.8.2 sharing edition. A live request returned headlines with source links. Feeds cover world, technology and business. |
| Multi-turn voice and desktop-independent execution | Previous signed builds completed “Get me ready for my next meeting” and “Where is it?” in one voice session and answered offline. The 1.8.2 full APK also passed a three-turn spoken SMS test. Recognition accuracy on the owner's handset remains unverified. |
| Operate, hide, restore and quit the floating assistant | An earlier emulator run showed a draggable overlay and opened its compact conversation. The complete communication and notification-control sequence requires independent verification. |
| Recover from a missing provider or denied permission | The phone has a bundled model; earlier device tests exercised offline chat, calendar permission denial and revoked desktop pairing. These checks do not cover every provider or phone. |

Implementation and regression checks are in `calendarRequest.ts`, `relationships.ts`, `DeviceApps.kt`, `verify_phone_calendar.py`, `backend/core/reply_watches.py` and `backend/tests/test_reply_watches.py`. The scheduled check uses Gmail thread metadata and sender headers. [Gmail thread lookup](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.threads/get)

## Historical baseline for Android 1.8.0 and Windows 1.3.1

The starting revision was `00e4ebc` on private main. The desktop-secretary branch was already an ancestor. The React Native phone dispatched a few structured Android operations, then passed remaining requests to the selected conversation model. Its launcher accepted a whole instruction as an app name. Its activity view treated any returned string, including an Android failure, as successful completion. The capability response contained a hardcoded YouTube example, and restarting the app supplied previous conversations to the small local model. These are identifiable routes to irrelevant context. The original handset's repeated model response has no captured inference trace.

### Communication and execution

Both signed Android APKs report package `ai.arman.personal`, version code 11 and the original release certificate. The release checks verified the bundled offline model in both APKs and the Play bundle. The mobile suite passed 19 tests and the backend passed 66.

On Windows, the packaged app now sends Google and Microsoft sign-in back to the loopback port it actually opened. The packaged runtime test followed both providers’ generated callback URLs with a cancellation response and completed an offline clock request. Live authorization and delivery still require a connected test mailbox.

| Capability | Scope and evidence |
|---|---|
| Phone communication review | `communication.ts`, `App.tsx` and `DeviceApps.kt` implement recipient lookup, numbered disambiguation, explicit approval, edited wording, local draft regeneration, encrypted draft storage and cancellation. The UI offers the receiving app as the final sender for phone email and ordinary personal WhatsApp messages. |
| SMS and phone calls | The full edition requests SMS permission when sending a reviewed, single-segment message. Its callback distinguishes failure, submission and timeout. The sharing edition offers the Android composer. Both editions support an approved Android call and a dialer handoff. A placed call does not establish who answered. |
| Windows connected mail | Google and Microsoft authorization already exist for one account per provider per profile. The approval card now accepts changes to cloud email body and editable subject. CC and BCC are resolved as explicit addresses, displayed in the preview and require review even for trusted routines. The 66-test backend suite includes edited MIME and Graph payloads, duplicate approval rejection and uncertain external writes. Provider responses in these tests are fixtures. There were zero connected test mailboxes in the databases checked. |
| Mail receipts | Gmail must return a message ID. The result retains its thread ID when provided. Outlook must return HTTP 202. Acceptance is distinguished from delivery. [Gmail API](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send) · [Microsoft Graph](https://learn.microsoft.com/en-us/graph/api/user-sendmail) |
| Proactive messages | The full edition supports explicitly enabled local attention alerts for supported messaging and mail notifications. A request, deadline or confirmation keyword can trigger a private banner between 08:00 and 21:00 outside DND. Deduplication lasts one day and banners are spaced at least two minutes apart. These previews use active notifications. A WhatsApp reply requires an active reply action with the same captured conversation key and notification content at approval. A successful Android dispatch cannot verify remote delivery. |
| Phone scheduling and files | Calendar-to-Excel uses visible Android calendar instances, a real OOXML workbook, Downloads and read-back verification. It supports today, tomorrow or the next seven days on Android 10+. Single reminders understand additional local clock expressions such as “at 9 tonight to check the oven.” |
| Local inference | A failed selected desktop or online chat falls back to the bundled phone model. Restarting the app starts a fresh model context while retaining the separate conversation archive. Android users can select a speech language and speed. Accuracy with Hinglish or a particular handset's recognizer requires testing on that device. |
| Multi-step reads and news | The phone builds a list of explicitly requested calendar, reminder, memory or clock reads. Its local model may order these through a constrained JSON schema. Invalid model output uses the same permitted reads in a deterministic order. World, business and technology headlines use the corresponding BBC RSS feed with article links and publication dates. |
| Floating assistant | The full edition implements a user-enabled foreground service with a visible notification and a draggable orb. A tap opens the same React conversation in a compact activity. Microphone recognition runs in the foreground conversation. Notification actions control hiding, restoration and quitting the orb service. |

### Open requirements

| Requested acceptance workflow | Current verification boundary |
|---|---|
| Open WhatsApp; send a notification reply | The emulator has no installed, signed-in WhatsApp client. A supported active notification with a live reply action is required. Neither remote delivery nor unrestricted WhatsApp history has been verified. |
| Retrieve unread mail; reply to a thread; approve sending by voice; switch email accounts | Desktop has delegated provider integrations and draft approval. The Android email flow uses its installed mail client. Live mailbox operations need an authorized, connected test account and recipient. |
| Schedule email; watch for replies; automatically follow up | Timed reminders and desktop routines exist. A durable, verified per-thread no-reply workflow is still missing. |
| Calendar creation; tomorrow's schedule; commitment across restart | Desktop can submit a calendar event through a connected provider. Phone read access is sufficient for schedule export and meeting briefs. A stored note survives restart; automatic commitment extraction and phone calendar event creation remain open. |
| Notes, reminders, closed-app reminder delivery and offline execution | Earlier signed releases saved and retrieved notes across restart, delivered an emulator reminder in the background and completed multi-turn meeting preparation in airplane mode. Exact historical tests and versions appear below. |
| Provider loss and denied permissions | The phone has a local model fallback. Prior emulator verification covered a denied calendar permission and revoked desktop pairing. Remote sign-in, carrier delivery, real-world audio accuracy and all failure paths require separate tests. |

Mobile does not yet have independent Gmail or Outlook OAuth, verified direct email sending, multiple accounts from one provider, reply-all, forwarding, attachment discovery across apps or durable scheduled mail and no-reply monitoring. Phone address-book relationships require an actual matching name or explicit destination. Windows has connected mail and workbook attachments but live provider delivery, account switching and reply monitoring still need acceptance tests. A Firebase identity authorizes tester distribution separately from mail access.

The phone handles a defined set of structured actions. General multi-step tool planning, open-ended internet research beyond supported headline feeds, traffic-aware travel estimates, arbitrary app automation, personalized notification sources and quiet hours, unrestricted background wake words, and cross-device task synchronization remain partial or unavailable. Profile-wide permissions and the Android floating window are subject to the installed OS and device policy. An emulator result cannot establish physical-device Play Protect eligibility, microphone accuracy or carrier delivery.

## Android 1.7.0 · Direct installation and spoken actions

| Capability | Classification | Evidence |
|---|---|---|
| Signed APK for direct sharing | Implemented and tested on Android 15 emulator | The sharing edition installs as `ai.arman.personal`, version code 10. Inspection of the signed manifest and compiled classes confirms that it contains no notification listener. The full edition contains the original listener for opt-in mail previews. Both have the original release certificate and the same verified offline model. |
| Work with text from mail and messaging apps | Implemented and tested | Android delivered both a cold-start and a second text share to the running app. After a tap, the scam checker flagged the request for a private code. In airplane mode the local summarizer returned the location in a sample meeting message. Input stays in memory and analysis starts only after an explicit selection. |
| Follow through on an offered action | Implemented for day briefs, meeting preparation, mail and reminders | An offer carries one executable action. Declining or moving on clears it. Suggestions produced solely by the language model cannot initiate actions. A day brief uses the next visible timed event, matching local material, and up to five scheduled reminders. A spoken summary leaves the full details available in Chat. |
| Install decision on a physical phone | Requires device verification | The screenshot matches Google's documented fraud-prevention warning. The full edition declares notification-listener access for mail previews. The sharing edition uses explicit Android text shares instead. Google Play Protect and manufacturer policy determine the final install decision on the recipient's device. [Google developer guidance](https://developers.google.com/android/play-protect/warning-dev-guidance) |

Relevant source files include `mobile/personal/nextAction.ts`, `App.tsx`, `Dashboard.tsx`, `meetingPrep.ts`, `onDevice.ts`, the Android `DeviceApps.kt` bridge and the separate `full` and `shared` source directories. The APK and bundle checks are reproducible with `verify_editions.py`. `verify_shared_text.py` exercises Android share delivery, `verify_next_action.py` uses a real emulator microphone, calendar event and scheduled reminder, and `verify_actions.py` checks the full edition's app launches and notification access.

The final sharing APK answered the spoken “What should we do next?” followed by “Do that” in airplane mode. The screen showed the exact test meeting and reminder created on the device. Declining a previous offer and then saying “Do that” did not run the declined action. The backend suite passed 66 tests, the mobile suite passed 16 and mobile TypeScript checking passed. The full Play bundle passed signature verification; publishing that bundle to Google Play requires a Play Console account.

The final full APK replaced the sharing edition in place. The draft and Send button stayed above the emulator keyboard. Requests opened YouTube, Gmail, Calendar and Clock. The test then enabled notification access, read the empty mail-alert list and revoked access.

## Android 1.6.1 and Windows 1.2.1

| Change | Verification |
|---|---|
| Start Ollama when it is needed | An isolated Windows loopback port started with no service listening. Arman launched the installed Ollama executable and discovered the tool-capable Llama 3.1 8B model. The test stopped only its own process. No model download was required. |
| Count people by month and status | The command **In Attendance.csv, count distinct employees marked Absent in December 2026** returned one distinct employee across two matching rows. A separate test covered a previous-month absence, a different status and ambiguous date columns. This calculation uses local workbook data and works with outbound connections blocked. |
| Work with local files on first launch | Windows uses **Documents / Arman Files** unless a managed folder is already configured. A natural-language Word creation request succeeded with the default folder. A separate local Llama request selected the backup tool, requested approval and produced a byte-identical copy of a real DOCX. |
| Protect newly saved Gemini credentials | The desktop and setup command store newly saved credentials using Windows user-scoped Data Protection. The tests saved a disposable key, verified the file contained ciphertext and reloaded the original value. Existing owner-managed environment keys continue to work. |
| Continue an online conversation | The private relay received a real initial question and follow-up over HTTPS, and Flash-Lite answered both. It rejected an expired pass. Phone-side tests checked the three-exchange limit, opt-in, and discarding a late reply after a connection change. The relay was tested on loopback. Independent operation on an always-on host requires provisioning that host. |
| Local cost and model limits | A zero-paid lock blocks cloud inference by default. The installed Nomic model offers embeddings only. Llama 3.1 8B supports tools, but may request clarification or choose invalid arguments on unfamiliar workflows. External email, calendar synchronization and paid messaging require account configuration and appropriate approval. |

Verification of this update includes 66 backend tests, 13 mobile tests and mobile TypeScript checking. The signed APK is for Android 7.0 and newer; independent model inference requires a 64-bit Android process. Physical handset speech quality, broad unsupervised app control, and cross-device task synchronization are still open.

The Windows installer upgraded the existing per-user installation to 1.2.1. In a fresh test profile, its installed window returned the time offline, pinned the request, hid and restored its history, and deleted the request. Saving private routing in Settings persisted the preference and kept the zero-paid lock. The installed runtime matched the corresponding source for the verified model, document and device components. The Windows installer has no publisher signature.

On the Android 15 emulator, the signed 1.6.1 update answered a question in airplane mode and saved the conversation. After USB pairing, it ran the Windows battery tool and answered “Tokyo” using desktop Ollama. Revoking the device token then returned HTTP 401. In a separate microphone test, “Hey Arman”, “Get me ready for my next meeting” and “Where is it?” retrieved the location from a test calendar event. The second question required no wake word. The session closed after inactivity.

A separate airplane-mode test recognized the spoken France question and answered “Paris” on both runs. Android missed the first “Open my calendar” recording. On repeat, the same recording opened the installed Calendar app. These checks exercise the emulator microphone and its installed recognizer. They do not measure recognition accuracy or voice quality on the owner's handset.

With the keyboard open, both the typed draft and Send button fit above the keyboard. Typed requests brought YouTube, Gmail, Calendar and Clock to the foreground. After the test granted notification access, the mail-preview tool reported the empty list of active email alerts. The test used no personal mailbox and restored notification access afterward.

The corresponding implementation and repeatable tests are in `backend/core/llm.py`, `backend/core/config.py`, `backend/core/key.py`, `backend/core/sheet_analysis.py`, `backend/mobile_relay.py`, `backend/tests/test_spreadsheets.py`, `backend/verify_personal.py` and `mobile/personal/verify_voice.py`.

## Earlier release verification · Android 1.6.0 and Windows 1.2.0

| Capability | Classification | Evidence |
|---|---|---|
| Windows model and hardware discovery | Implemented and tested | The live Ollama installation reported Llama 3.1 8B Q4_K_M with completion and tools, and Nomic Embed Text F16 with embedding capability. The PC reported an AMD Ryzen 7 5800H, 16 logical CPUs, 13.86 GiB system RAM and 4 GiB NVIDIA RTX 3050 VRAM. |
| Offline conversation and streaming | Implemented and tested | With external connections denied in the desktop test process, the managed router streamed the correct answer to a simple arithmetic question and returned the complete text. The first call took 26.23 s during concurrent builds. Ollama reported 5.25 GiB resident model memory, including 2.20 GiB VRAM. These are measurements on this PC. |
| Local tools and fallback | Implemented and tested for the listed cases | The real model produced the requested tool name and validated word. An unavailable cloud credential fell back to a real local reply. The automated suite injected HTTP 429 to check the cooldown and independently checked local-only, privacy and zero-paid routing. |
| Offline Excel cleanup | Implemented and tested | Import Expenses.csv with Item and Amount columns. Ask “In Expenses.csv, remove duplicate rows, calculate the total Amount and create a report.” The deterministic path uses the normal profile permissions and approval. The test downloaded and reopened the source revision and report, verified two retained rows and a total of 20, and checked the duplicate count. A local model acting alone had failed to assemble this workflow reliably. |
| Desktop files and speech | Implemented and tested for the listed cases | An offline natural-language request created a DOCX after approval and preserved the quoted paragraph. In the packaged runtime, document readback verified PDF merge and extraction, Word append, file copies and PowerPoint slides. The installed offline speech model recognized the test words “milk tomorrow morning”. The first word of the recording was transcribed as “by” instead of “buy”. |
| Windows settings and private routing | Implemented and tested | The packaged Electron window submitted an offline clock request, pinned it, hid and restored history, then deleted the test request. The same renderer saved privacy-first mode through Settings. A backend read confirmed the persisted preference, zero-paid lock and detected hardware. |
| Android 1.6 local and USB chat | Implemented and tested on Android 15 emulator | The clean, signed APK generated “green” in airplane mode and saved it in conversation history. In desktop mode it returned “Tokyo” through pinned TLS, ran the Windows battery tool and received HTTP 401 after the desktop revoked its device token. Desktop inference uses the two loopback USB ports documented in the installation guide. |
| Android voice and meeting follow-up | Implemented and tested on Android 15 emulator | In airplane mode the virtual microphone delivered “Hey Arman”, “Get me ready for my next meeting” and “Where is it?”. Arman answered from the seeded calendar event, then closed the session after inactivity. A separate spoken question produced “Paris”, and a spoken request opened Calendar. The initial wake-word trials missed the recording. The successful repeat used buffered playback through the emulator microphone. |
| Windows installer | Implemented and tested on this PC | The per-user installer registered Arman 1.2.0. The installed executable opened a fresh test profile, completed a clock request, updated its history and saved privacy-first routing. |
| Free-tier cloud generation | Implemented and tested on the configured account | Google's model endpoint advertised generation for gemini-4-hydrogen, gemini-3.8-flash and gemini-3.5-flash-lite. Flash-Lite generated a live reply. The optional mobile service also answered a real question over HTTPS and rejected expired credentials. The relay test used the Windows loopback interface. |
| Independent online phone service | Blocked for off-laptop deployment | The phone can select an owner-managed HTTPS endpoint. No always-on host, domain or public endpoint was provided. The APK contains no Google secret. Version 1.6.0 sent only the current turn. Version 1.6.1 adds session-scoped follow-ups for newly connected accounts. |
| Offline operation across the entire specification | Partially implemented | Full offline PowerPoint and PDF workflows, open-ended coding, sustained unattended multi-app control, exact remaining cloud quota, cross-device task synchronization, and recovery from every provider failure still need end-to-end verification. Interrupted external deliveries require reconciliation. |

Windows starts with a cloud inference lock. Local model inference incurs no per-token API fee. The machine consumes electricity and optional downloads use network bandwidth. The optional online relay requires a billing-disabled Google project and an available host. Model availability, free quotas and hosting costs can change. [Google API pricing](https://aistudio.google.com/docs/pricing)

Source entry points include `backend/core/engine.py`, `backend/core/llm.py`, `backend/skills/spreadsheet_skill.py`, `backend/api/mobile.py`, `backend/mobile_relay.py`, `frontend/src/components/AIEngine.tsx`, and `mobile/personal/MobileEngine.tsx`. The tests that contact real providers are `backend/check_engine.py`, `backend/check_relay.py`, and `backend/verify_personal.py`.

The repeat test with a resident model returned the arithmetic answer in 5.28 seconds. A configured Google client with outbound sockets blocked also recovered to local inference. The backend suite passed 63 tests and the mobile suite passed 12. The release Android bundle passed TypeScript checking. Local model metadata identified the Llama 3.1 Community License and the Apache License for Nomic Embed Text. The smaller Qwen 3 choices are optional downloads. No additional weights were installed in these tests.

In Windows 1.2.0, the sample distinct-employee count with a month filter was unreliable with Llama 3.1 8B. It chose invalid arguments and the assistant reported the calculation as unverified. The approved full-row cleanup example above passed. No real emails, SMS messages or payments were sent during these checks.

| Private release file | Size in bytes | SHA-256 |
|---|---:|---|
| Arman-personal.apk · Android 1.6.0 | 447,250,540 | `88276bbccab4b4ff07d71941f8cabaad1c9a3f2d0dbb737f029161bb1dd3c970` |
| Arman-Setup-1.2.0.exe · Windows x64 | 249,693,524 | `7a1b27022e619bf3fbb30da6dae0b9640013f14d0f82a600f3c7b0c5d278f6b0` |

## December delivery review, Android 1.5 and Windows 1.1

The starting revision was `d92addd` on private `main`. The other remote branch, `feat/desktop-secretary`, was already an ancestor of that revision. The baseline passed 53 backend tests, nine mobile tests, the Vite production build and both TypeScript checks. The staged Windows runtime served the React frontend and completed an offline clock request against a fresh SQLite database.

| Requested area | Status and evidence |
| --- | --- |
| Windows file and Office actions | **Implemented and tested** for copying a file, extracting Word paragraphs and tables, appending paragraphs to a new DOCX, merging PDFs and extracting selected pages. `backend/skills/files_skill.py` exposes these actions to the existing approval flow. `desktop/verify_documents.py` reopens the files, checks PDF page order, confirms the source DOCX survived the edit, verifies identical backup bytes and tests rejected output paths and page numbers. Try “Extract pages 2 and 1 from packet.pdf into review.pdf.” |
| Android communications | **Implemented and tested** for contact-name lookup, dialer and SMS draft handoff. `mobile/personal/communication.ts`, `App.tsx` and `DeviceApps.kt` resolve an exact device contact or ask for the number. `verify_communications.py` verified a synthetic contact's actual number in the dialer and the requested body in Android Messages. Try “Text Robin saying Bring the blue folder.” WhatsApp draft routing is implemented; testing a real personal WhatsApp installation and delivery requires the owner's device and account. |
| Local model selection | **Implemented and tested** on this Windows PC. With no Google key, `backend/check_local.py` discovered the installed tool-capable GGUF through loopback Ollama and got the requested structured tool call from `llama3.1:8b`. The initial cold request timed out while the model loaded. A preload completed in about 90 seconds and the warmed check passed. Existing model weights were used. Arman does not automatically download a model. |
| Phone and Windows pairing | **Implemented and tested** on the signed APK and packaged Windows backend. `mobile/personal/verify_pairing.py` created a fresh desktop profile, requested a short-lived code and entered it in the Android app over an ADB reverse mapping. The phone initiated a Windows battery task. Desktop revocation made the next request return HTTP 401. Wireless transport and arbitrary remote desktop interaction remain open. |
| Personal memory on Android | **Implemented and tested.** `mobile/personal/verify_memory_schedule.py` saved a unique note, searched it, edited it, restarted the app and verified the updated note. Approving deletion removed it from search. Open **My notes** to manage local notes. |
| Repeating Android notifications | **Implemented and tested** for scheduling, persistence, duplicate detection and cancellation of a daily reminder. “Remind me every day at 9 AM to stretch” registered an Android schedule. After process restart, the same request reported the existing reminder; cancellation removed it. Weekly time parsing has regression coverage. This run did not wait a full day or week for repeated delivery. |
| Spreadsheet completion evidence | **Implemented and tested** for a named workbook count. Initially the agent accepted a final model turn without a workbook calculation. It now includes matching owned workbook IDs in the request context, retries an unsupported calculation once before any tool dispatch and reports an error if there is still no calculation evidence. In the live retest, “In Attendance.csv, count distinct employees marked Absent in December 2026” returned one person across two matching rows. A regression rejects a text-only completion. |
| Providers and recovery | **Partially implemented.** Live Hydrogen answered using the configured billing-disabled project. A forced Flash fallback timed out on one check and returned HTTP 503 on another. Bounded timeouts, fallback arguments and manual tool dispatch have backend regression coverage. The existing desktop tool system executes through Gemini or Ollama. A text response from either model does not prove an external action occurred. [Google model pricing](https://ai.google.dev/gemini-api/docs/pricing) |
| Workflow persistence and permissions | **Partially implemented.** SQLite stores requests, scheduled routines, workflow jobs, approvals and follow-up checkpoints. Backend tests exercise duplicate prevention, restart handling and changes in account versions. General recovery at every step and unattended execution across arbitrary external apps remain incomplete. |
| Research and desktop automation | **Partially implemented.** Approved web search returns citations, and desktop tools support scoped file operations, app launch and screen capture. A general browser session controller, form filling, cross-application accessibility control, and a user-approved command runner remain outstanding. Search, navigation and submission require independent verification at their destinations. |
| Scheduling and spreadsheets | **Partially implemented.** Local event conflict checks, reminders, recurring routines and versioned workbooks exist. See the tested operations below. Native Excel pivots, arbitrary workbook fidelity, cloud calendar modifications and the complete multi-account tracker-to-email workflow remain unverified. |
| Account-backed communication | **Blocked for live delivery** by the need for authorized mail accounts, a designated test recipient and a personal messaging device. Gmail/Outlook integration code and tests exist; this run did not send real messages. WhatsApp's business phone API does not grant access to a private personal inbox. [Meta platform documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview) |
| Wider document processing and connectivity | **Not implemented** for general scanned-PDF OCR, unrestricted remote desktop control, arbitrary personal WhatsApp history, and general bidirectional file synchronization. The phone's explicit USB bridge uses a scoped revocable token on loopback. Network TLS remote-desktop transport requires separate implementation. |
| Distribution and hardware | **Partially implemented.** The Android package includes a local model and the Windows installer includes Electron and the backend runtime. Physical phone interaction, Hindi voice accuracy, exhaustive UI coverage, and a signed Windows publisher identity remain open. |

The final backend suite passed 57 tests. The mobile TypeScript check and 12 regression tests passed. The Electron renderer opened the workspace, the packaged backend completed a real offline time request, and the packaged document tools reopened their output files. Offline Windows transcription recognized “milk tomorrow morning” in the test recording. The final signed Android APK is 447,246,444 bytes, SHA-256 `f6ac6c87335cea485b3adae4c09306bb342fc77a313b8b7d8696123dea4568ed`. Android v2 and v3 signature verification passed.

## Android 1.4.0 on December 4, 2026

The signed React Native APK is version code 5, 447,238,252 bytes. Its SHA-256 is `42aee3ce1d93e16c3aa0f4ebd03e273d27e269d6b06dd618ba06cfb38490ea60`. Signature verification passed for v2 and v3. The mobile TypeScript check and nine regression tests passed.

| Capability | Status and evidence |
| --- | --- |
| Key-free voice chat and spoken actions | Implemented and tested in airplane mode. Android transcribed “What is the capital of France?” through the emulator microphone. The bundled model answered with Paris. “Open my calendar” brought Android Calendar to the foreground. See `mobile/personal/App.tsx`, `onDevice.ts` and `verify_voice_chat.py`. |
| Follow-up after a meeting request | Implemented and tested. The Android 15 recognizer heard “Hey Arman”, “Get me ready for my next meeting” and “Where is it?”. Arman retrieved the test event and answered “It’s at Maple room.” See `voiceTurns.ts`, `meetingPrep.ts` and `verify_voice.py --wake`. |
| Opening installed apps and searches | Implemented and tested on Android 15. “Open youtube and d search game”, “Check my email”, “Open calendar” and “Open Clock” launched YouTube, Gmail, Calendar and Clock. Connections read launchable apps from the Android package manager. See `deviceIntent.ts`, `android/app/src/main/java/ai/arman/personal/DeviceApps.kt` and `verify_actions.py`. Results inside external services depend on the installed app, account and connectivity. |
| Keyboard and draft visibility | Implemented and tested. With Gboard open, the entire draft field and Send button were above the keyboard on a 1080 × 2340 emulator. The test typed and sent the YouTube request with the keyboard visible. See `MainActivity.kt`, `App.tsx` and `verify_actions.py`. |
| Motion and accessibility | Implemented and tested for the home orbit. Pixel comparisons showed movement with Android animations enabled and a stationary orbit with reduced motion. The voice view uses microphone, task and speech events to select its four phases. See `VoiceArt.tsx`, `App.tsx` and `verify_motion.py`. |
| Mail previews | Partially verified. On the signed APK, “Check my email” opened Gmail before access was granted. The consent flow opened Android notification settings. With listener access enabled on the disposable profile, Connections showed Enabled and the same request correctly reported an empty notification list inside Arman. Reading a live incoming mail title from a signed-in mailbox remains unverified. |

Voice tests used English recordings played into a virtual microphone. On a cold start, the emulator missed an initial wake recording. The repeatable test plays speech after Android reopens the microphone after silence. Physical microphone sensitivity, accent coverage, Hindi recognition, audible voice quality and response times on the owner's phone remain unverified. App control supports explicit Android actions. Full mailbox synchronization and arbitrary multi-step control inside third-party apps remain open.

## Android 1.3.0 on-device conversation

This release implements the owner's mobile design in React Native. The home screen, chat, voice, activity, tools and settings use the provided Arman identity. The activity list shows requests from the current session. Notes and reminders show device data. The Android app has no Gemini setup screen or cloud chat endpoint.

The signed APK is 447,225,964 bytes with SHA-256 `2cf9a04365088eccdfdf0d9060121ac63842eef9e904fe33c18b12703e00a70c`. APK signature schemes v2 and v3 passed. The bundled model's SHA-256 matched its pinned source. A fresh Android 15 emulator profile in airplane mode answered “what can you do” and generated “I get a shade of green” for a question about mixing blue and yellow paint. The test verified the generated reply in conversation history. The phone TypeScript check and seven regression tests passed.

With airplane mode enabled, Android's on-device recognizer transcribed the virtual microphone question “What is the capital of France?” The local model generated a reply containing Paris and the voice session reopened the microphone. The first cold-start test missed the injected clip. The repeatable check waits for the Android recognizer's second listening window before playing the clip.

Model generation requires a 64-bit Android process. A first open-ended question copies the bundled 271 MB model to private storage. Response quality and latency vary with the prompt and device. Photo labeling is implemented with the bundled Android image labeler. Physical-handset camera and acoustic tests remain open.

## Android 1.2.0 voice conversation

The signed APK at `releases/android/Arman-personal.apk` is version code 3, 64,607,556 bytes, SHA-256 `90CEDD859167D5B195E8752619718563BAC2B52CD3EA5383A117DA2DE4D59D77`. A foreground conversation accepts follow-up turns after Arman speaks. The app binds meeting questions to the specific saved brief and reads its location, start time or agenda locally. Older briefs still open in full.

On Android 15, `mobile/personal/verify_voice.py` played synthesized speech into the emulator's virtual microphone. From **Listen for “Hey Arman”**, the installed Android recognizer heard the wake phrase, “Get me ready for my next meeting” and then “Where is it?” The signed app answered “It’s at Maple room.” and ended the session after the 30-second idle window. Starting with **Speak to Arman** also returned the event location without a wake phrase, and leaving the app ended that session. One tap-to-talk run missed the second audio clip. A rerun with a longer microphone warm-up passed. The mobile TypeScript check and seven regression tests passed. Physical-handset microphone accuracy, audible speaker quality and response latency remain unverified.

## Android 1.1.0 meeting preparation

Version code 2 was 64,603,460 bytes, SHA-256 `37DF4D1066D4EFA2ED02EA23445724506663C9368CD2D9D17033EA08450CEFED`. Earlier Android hashes refer to preceding builds at the same path.

The phone supports “Get me ready for my next meeting” locally. Android runs the calendar lookup and notification job independently of the foreground activity. The brief combines the calendar entry with up to three matching excerpts from recent saved notes and user-selected text files. It suggests preparation and retains the latest 20 results locally. The Android notification omits calendar and document contents. The separate Gemini tool handles other phrasings when the provider selects it.

Verified on an Android 15 emulator using the signed 1.1.0 APK. The typed goal selected a real timed event in a disposable local calendar. Tapping the actual Android notification opened a saved brief containing the expected agenda, location, selected file excerpt, saved note and proposed preparation time. Denying calendar access produced the permission explanation. The mobile TypeScript check and five existing mobile regression tests passed. Acoustic voice input, a physical handset and live Gemini selection of the new tool were outside this release check.

With notifications disabled and the test calendar removed, the same release saved an empty-calendar result that opened through **Phone tools → Open latest meeting brief**. The full emulator scenario is reproducible with `mobile/personal/verify_meeting.py`.

## Personal assistant experience

- **Conversation.** Desktop streams response text. Android streams generated text from its local model and speaks after generation finishes. Once a foreground voice conversation starts, follow-ups do not require a wake phrase. Everyday follow-ups that refer to a person, file or pending task across devices, and interruption by speaking, need end-to-end checks.
- **Speed.** Five offline “What time is it?” commands took 80–123 ms from command submission to observed completion in a running backend with a fresh profile (median 94 ms). This measures only the local command path. End-of-speech to first audible reply on a real phone, and time to first visible text on mobile data, remain unmeasured.
- **Suggestions and notifications.** The desktop monitor checks deadlines and scheduled jobs. Android has verified background delivery for its own scheduled reminders. Personalized suggestions based on a combination of calendar, tasks and habits, and phone alerts for desktop task completion or a pending approval, remain open. Closing the Windows window stops its bundled scheduler.
- **Appearance.** Desktop already has an animated assistant visual. The Windows packaging configuration uses the default application icon. A shared Arman character for the Android launcher, Windows and in-app listening or working states remains a design and implementation gap.

## What still prevents everyday use, 4 December 2026

The release evidence below takes precedence over the dated baseline. The personal APK is React Native with TypeScript. The older Java USB client remains in a separate directory.

This gap review reran 53 backend tests, five mobile tests and the mobile TypeScript check. All passed. Both release files matched their recorded SHA-256 hashes. A clean-profile check reproduced the document setup problem with the message “Set DESKTOP_FOLDER to a folder you want Arman to manage.” Hardware and external-service results below are from earlier release checks.

| Area | Current gap | Source inspected |
|---|---|---|
| Giving the phone a goal | The mobile model can save a note, schedule a reminder or request a meeting brief. Meeting preparation also works directly on the phone and combines multiple local data sources. The model accepts one tool call per request. General multi-step execution across contacts, files, camera and message drafts remains open. | `mobile/personal/assistant.ts`, `meetingPrep.ts`, `App.tsx` |
| Connecting the devices | Pairing uses USB port forwarding with a manual ADB command. The bridge supports specific exchanges such as laptop status and note sharing. Screen viewing, remote keyboard and mouse control, and automatic two-way memory or task synchronization are missing. | `mobile/personal/DesktopLink.tsx`, `backend/api/mobile.py`, `docs/install-personal.md` |
| Managing Android notifications and apps | Arman schedules its own notifications. No cross-app notification listener or general Android accessibility controller appears in the personal app. The scam checker runs on supplied English text. | Android app manifest, `mobile/personal/App.tsx`, `scam.ts` |
| Talking naturally | Android ends hands-free listening when the app leaves the foreground, filters each final phrase for “Hey Arman” plus a command, and requests US English recognition. Background wake-up, speaking over Arman and Hindi/Hinglish acceptance are open. | `mobile/personal/App.tsx` |
| First Windows document | The desktop document tool requires a configured, existing managed folder. Its default is empty. The Word acceptance test supplies a temporary folder programmatically. The installed UI has no folder picker for this setting. | `backend/core/config.py`, `backend/skills/files_skill.py`, `backend/verify_personal.py`, `desktop/main.cjs`, `frontend/src` |
| Desktop, browser and coding work | Calculator/editor launch, scoped file tools, search and approved screen inspection exist. General accessibility-driven app interaction, browser form workflows and a repository editing/testing agent are missing. | `backend/skills/desktop_skill.py`, `web_research_skill.py`, `screen_skill.py`, `registry.py` |
| Verifying work and recovering | The desktop orchestrator executes one tool at a time. A response containing only model text can end a task as completed. Individual tools verify some outcomes. General independent verification, parallel planning and restart recovery outside the recorded follow-up boundary are open. | `backend/core/agent.py`, `backend/main.py`, `backend/tests/test_followup_recovery.py` |
| Models and background work | Fallback is error-driven. Complexity and quota routing are missing. The mobile model request has no explicit timeout or fallback for a rejected network request. Electron quits when the last window closes, stopping the bundled backend and its scheduler. | `backend/core/llm.py`, `mobile/personal/assistant.ts`, `desktop/main.cjs` |

### Acceptance evidence still needed

- A physical Android phone completing a microphone conversation, reading a selected file and contact, interpreting a photo, and opening the correct recipient and body in SMS or WhatsApp.
- A normal user pairing the actual APK and EXE and receiving a desktop task result on the phone. Current cross-device evidence is at the protocol level.
- A live approved email with transmission verified, a live cloud-calendar invitation, and a recurring connected-account workflow. These require appropriate test accounts, consent and a designated recipient where applicable.
- A goal-driven cited research report, a visible desktop application task with its result inspected, and real native Excel or cloud Sheets automation. Existing workbook and document tests cover narrower operations.
- End-to-end tests of the emergency stop from the installed UI and of permission enforcement when reading untrusted web content. Backend pause tests already cover late results.

The broader gaps in Office editing, file backup, semantic memory, proactive scheduling, specialist workflows and distribution are detailed under **Remaining master-spec coverage** below.

## Updated personal release, 4 December 2026

| Capability | Classification and release evidence |
|---|---|
| Windows installation and startup | Implemented and tested on this PC. Ran the rebuilt NSIS installer and the final installer upgrade, verified the installed backend source against the checkout, checked the Windows registration and launched the installed `Arman.exe` with a fresh test profile. `desktop/verify_window.py` observed the rendered assistant workspace. `desktop/verify.py` verified the installed server, UI and offline “What time is it?” goal. The installer has no Windows publisher signature. |
| Windows speech dependency | Implemented and tested with the rebuilt runtime. `desktop/build.ps1` includes the voice extra. `desktop/verify_voice.py` posted a spoken WAV to the actual transcription endpoint using the packaged Python interpreter, a cached Whisper model and outbound network connections disabled. The returned words included “buy milk tomorrow morning.” |
| Android reminder dates | Implemented and tested. `mobile/personal/reminderTime.ts` validates both user-entered and AI-selected reminder times. In the signed release the Android emulator rejected February 31, showed an empty schedule afterward, scheduled a valid reminder and verified its cancellation. In a separate delivery check, Arman confirmed a 09:37 reminder and was sent to the background. Android posted the unique reminder text by 09:38:15 within its inexact alarm window. |
| Indirect requests for private codes | Implemented and tested for the covered English wording. On the emulator, “That message looks odd” followed by “Please send me the six digits we just texted you” triggered the private-code warning. The same APK saved a note and recalled it after restarting the process. See `mobile/personal/scam.ts` and `verify_android.py`. |
| Resume after creating an approved expense report | Partially implemented. `backend/core/agent.py` persists the pending next step and reopens it at startup. `backend/tests/test_followup_recovery.py` simulated an interruption between steps. A fresh backend instance loaded the same SQLite database, retained one generated XLSX with total 25, and prepared an email approval referencing that XLSX. A second regression checks that finishing an earlier task keeps its running successor available to the pause control. Model selections and the Outlook connection were test fixtures. Live email and recovery after an uncertain external action remain unverified. |
| Build and model checks | 53 backend tests and five mobile tests passed. The mobile TypeScript check and desktop production build passed. A live Gemini goal produced a Word document whose requested sentence was read back from the DOCX. The initial spreadsheet run hit a provider error. A repeat counted one distinct absent employee in the December CSV across two absence rows. A missing-primary probe initially timed out at 35 seconds. With a 100-second timeout, one live fallback returned an answer using `gemini-3.8-flash` and another timed out. The Word, spreadsheet and fallback checks used the billing-disabled project. |
| PDF and PowerPoint tools | Implemented and tested at tool level in the installed Windows runtime. `desktop/verify_documents.py` extracted the exact sentence from a text PDF and reopened an actual generated two-slide PPTX, comparing its titles and bodies. Visual layout and live model selection for these two tools remain unverified. |

| Updated artifact | Size in bytes | SHA-256 |
|---|---:|---|
| releases/android/Arman-personal.apk | 64,599,364 | 7E6C1CB33433804E71CAE4702E80A977F26364A2DF1EAB8DA01901F70342263F |
| releases/desktop-verified/Arman Setup 1.0.0.exe | 323,525,619 | 3BE09569CA3913AEC6E089C1AA365D7F3E0B8B9D9B424FC983A54B0425EB647E |

The baseline and preceding release below record the state at those earlier inspections.

## Pre-fix release recheck, 4 December 2026

The current release is partially implemented. This verification pass reran all 51 backend tests, all three scam-checker tests, the mobile TypeScript check, the desktop frontend production build and the packaged Windows runtime smoke test. All passed. Both distribution files matched the SHA-256 values recorded below. The Android emulator demonstrations below are from the previous release test of that same APK.

| Finding | Reproduction and impact |
|---|---|
| Windows offline voice transcription dependency missing | The bundled Windows Python interpreter could import the Office libraries but could not find faster_whisper. backend/core/voice.py imports it for local transcription. desktop/build.ps1 exports the Excel extra only. The packaged offline Whisper path is unavailable. |
| Android manual reminder date validation is incomplete | mobile/personal/App.tsx checks the text format and passes it to the JavaScript Date constructor. Exercising this parser in Node with 2028-02-31 09:30 produced March 2. This is a parser-level check; the invalid-date scenario was not rerun on Android. |
| The offline scam checker misses indirect code requests | Running the actual checker on “Please send me the six digits we just texted you.” returned the no-common-warning-sign response. The app still recommends verifying the sender. |

This pass exercised local behavior. Live email and messaging, physical-handset voice and camera, and successful provider failover still lack release acceptance evidence. The feature and platform gaps below remain open.

## Baseline, 3 December 2026

| Requested capability | Classification at inspection | Source and scope |
|---|---|---|
| React desktop interface | Implemented and tested (production build) | frontend/src/App.tsx, frontend/src/components. TypeScript and Vite completed. Hardware and interaction coverage is separate. |
| Windows installer, Electron, tray, automatic server startup | Not implemented | frontend/package.json has Vite scripts. README starts two terminals. |
| React Native mobile assistant | Not implemented | mobile/android contained a Java Activity with native widgets. |
| Mobile independence, camera, reminders, personal memory, notification access, voice | Not implemented on Android | The Java Activity pairs, shares text and polls the desktop. |
| Cross-device authentication, SMS draft and dialer handoff | Partially implemented | backend/api/mobile.py, companion_skill.py, MainActivity.java. USB loopback bridge with pairing and revocation. No remote desktop display/input. |
| Goal execution, tool discovery, approvals and emergency stop | Partially implemented | backend/core/agent.py, llm.py, skills/registry.py, api/approvals.py. Bounded tool loop. Startup marks interrupted conversations as errors. General checkpoint recovery and independent result verification incomplete. |
| Hydrogen, Flash fallback and cost controls | Partially implemented | backend/core/config.py and llm.py. Existing defaults Flash then Flash-Lite. Error-triggered fallback. No verification of the project's billing tier. |
| Voice and first launch | Partially implemented | VoiceSession.tsx, useVoiceRecorder.ts, backend/core/voice.py. Browser speech recognition, wake phrase filter, spoken responses and optional local transcription. Exact first-launch speech, hands-free interruption and Android voice need device checks. |
| Desktop control and screen understanding | Partially implemented | desktop_skill.py, screen_skill.py. Approved Calculator/editor launch, resource queries and scoped text files. No general accessibility-driven application controller. |
| Browser navigation and research | Partially implemented | youtube_skill.py, food_search_skill.py, web_research_skill.py. Search tools and URL handoff. No general browser interaction engine. |
| Personal memory, notes, contacts, local calendar and reminders | Partially implemented | memory_skill.py, notebook_skill.py, contacts_skill.py, calendar_skill.py, reminders_skill.py. SQLite records. Semantic retrieval and autonomous schedule optimization incomplete. |
| Excel and file management | Partially implemented | spreadsheet_skill.py, backend/core/workbooks.py, native_excel.py, files_skill.py. Import, export and workbook revisions. Native Office interaction needs separate verification. |
| Word, PDF and PowerPoint | Partially implemented | backend/api/documents.py imports UTF-8 text. files_skill.py creates DOCX/PPTX and extracts PDF text. Editing arbitrary existing documents is outside the implemented tool. |
| Email, cloud calendar, Sheets, WhatsApp and SMS delivery | Blocked by external requirements for live verification | cloud_action_skill.py, cloud_read_skill.py, phone_skill.py and core/cloud.py. Provider credentials, consent and applicable messaging charges. Draft and handoff differ from confirmed delivery. |
| Scheduling, monitoring, workflow editing | Partially implemented | core/monitor.py, routines.py, workflows.py and frontend/src/components/Workflows.tsx. Desktop backend must be running. |
| Privacy, permissions, history and device revocation | Partially implemented | core/auth.py, vault.py, database.py and api/mobile.py. Desktop assumes a trusted local user. Phone-wide notification control requires platform permission. |
| Specialized coding, career, finance, travel, shopping and specialist agents | Not implemented as general execution workflows | Registry contains specific personal tools. No repository-wide coding agent or specialist orchestration runtime. |
| Release installation, device tests, full acceptance scenarios | Not implemented | No tracked release APK, packaged desktop EXE or installer verification harness. |

Slack and Teams have no matching integration in the inspected backend or frontend. They are outside the personal assistant scope. A successful tool test with a supplied tool name does not establish that a live model understood the equivalent spoken request.

## Verification after implementation

| Capability and status | Evidence | Command or interaction exercised |
|---|---|---|
| Packaged Windows runtime, implemented and tested | desktop/main.cjs, server.py, verify.py. A fresh data directory migrated successfully, served the built React UI and completed an offline task through the commands API. | “What time is it?” returned the Windows local time. |
| Word creation with approval, implemented and tested | backend/verify_personal.py and skills/files_skill.py. Real Gemini requested a filesystem action. A first run missed exact paragraph text. After clarifying paragraph handling, the approved DOCX reopened with the requested sentence. | Create a Word file named field-notes.docx, title it “Field Notes,” and put “The blue folder is ready.” in the body. |
| Local spreadsheet operations, implemented and tested at tool level | tests/test_spreadsheets.py tests real CSV/XLS files, distinct counts, recovery and cross-profile isolation. Tool selection is supplied by the test. | Import Attendance.csv, deduplicate it, approve, then restore its first revision. |
| Contacts, reminders, notebooks, notifications and calendar, implemented and tested at tool or API level | tests/test_secretary.py, test_assistant_upgrade.py, test_api.py. Records and conflicts checked in disposable SQLite databases. | Contact, reminder and calendar arguments are supplied directly. Live phrasing for these tools remains unverified. |
| Approvals, pause, profile access and history, implemented and tested at API level | tests/test_access_and_pause.py, test_history.py, test_approvals.py and test_assistant_upgrade.py. Permission changes and record isolation checked. | Pause during a run, reject a late result, revoke a device and reject its token. |
| Cross-device bridge, implemented and tested at protocol level | backend/api/mobile.py, mobile/personal/DesktopLink.tsx, tests/test_assistant_upgrade.py. Pair, save note, report battery, request desktop time, check restricted actions, consume a job once, revoke. | Paired client requests desktop time. Backend returns actual OS time. Physical USB and SMS delivery remain separate checks. |
| Gemini model access, implemented and tested | Google's authenticated model listing advertised generateContent for gemini-4-hydrogen and gemini-3.8-flash. The project owner confirmed billing disabled. Live DOCX test used the actual provider. tests/test_provider.py exercises fallback with a simulated outage. | Model listing and natural-language Word command. No live provider outage was induced. |
| Personal productivity connectors, partially implemented | Registry includes cloud_action, cloud_read, cloud_spreadsheet, phone_inbox, phone_delivery, coordinate, sheet_attachment and sheet_feed. Tests cover approvals and mocked provider responses. Account delivery, read receipts and live cloud edits are unverified. | No external mail, SMS or WhatsApp was sent during verification. |
| Research, partially implemented | web_research, food_search, youtube provide search or handoff. No live multi-source browser research acceptance test. | No verified natural-language research demonstration. |
| Desktop documents and screen, partially implemented | desktop_documents creates DOCX and PPTX, reads text from PDF, creates directories and moves files inside a configured folder. inspect_screen supports vision; desktop launches supported apps. General UI automation, OCR and screen-driven verification remain open. | Live DOCX example above. No verified PPTX/PDF conversion, desktop GUI sequence or screen reasoning demonstration. |
| Workflows, scheduling and recovery, partially implemented | workflow_builder, schedule_routine and schedule. Tests exercise queues, deduplication and pause. Interrupted external deliveries are marked uncertain. Automatic general task resumption remains open. | No live recurring external delivery test. |
| Voice, partially implemented | frontend/src/components/Introduction.tsx and VoiceSession.tsx, mobile/personal/App.tsx. Exact first introduction, foreground listening, wake-phrase filtering, spoken responses and interruption controls. Hardware audio quality, background wake word and hands-free barge-in remain unverified. |
| Mobile assistant, partially implemented | App.tsx, assistant.ts, DesktopLink.tsx, android/. Phone SQLite memory and chat, Android speech and reminders, contacts, text picker, on-device photo labeling, message handoffs, USB bridge. TypeScript check passed. | Device-specific results are recorded separately below. |
| Specialist coding, full remote desktop, all-app notification management and general application control | Not implemented | No arbitrary remote desktop display/control, cross-application notification listener or general Android accessibility executor. |

Google lists free standard text input and output for both selected model IDs. Eligibility depends on the project and feature. [Models](https://ai.google.dev/gemini-api/docs/models) · [Pricing](https://ai.google.dev/gemini-api/docs/pricing)

The initial backend run had 35 passes and 15 failures when tests tried to create a key in the real Windows user vault. The fixture now isolates that directory. The full suite passed all 50 tests. The extended bridge regression also passed. The test provider in backend/tests/conftest.py supplies synthetic model decisions. Provider-specific tests use mocks unless explicitly identified above as live.

## Additional acceptance checks

- After adding pre-dispatch argument correction, **51 backend tests passed**. The new regression verifies a rejected tool argument can be corrected and produces exactly one real SQLite reminder. Invalid calls are bounded. External writes are never replayed by this recovery path.
- The packaged Electron renderer launched from its EXE with a fresh profile. An independent renderer inspection found the actual React workspace. The standalone packaged-runtime check also returned the real Windows clock. The signed-publisher and automatic-update requirements remain open.
- Both requested Gemini IDs appeared in the project’s authenticated model list. A live Word test passed before migrating the checkout’s explicitly quoted model overrides. The subsequent Hydrogen-first test encountered a Google server error. Two live fallback checks ended with HTTP 503. Unit coverage verifies the control flow. Live fallback service availability remains unconfirmed. The live spreadsheet scenario did not finish; its local transformation tests passed.
- The phone uses a scoped device token for the USB bridge. It can request a local desktop status task and receive the outcome. It cannot view or manipulate arbitrary desktop windows. Read-only contact access, the Android file picker and explicit photo confirmation constrain access on the handset.

## Remaining master-spec coverage

| Area | Remaining classification and scope |
|---|---|
| Model routing and autonomy | Partially implemented. Tool schema discovery, bounded execution, fallback on selected errors and one retry on a temporary fallback failure exist. Complexity-based routing, token budgets, quota metering, parallel dependency planning and general crash checkpoints are incomplete. |
| Agent specialists and coding | Not implemented. No autonomous code editing, dependency installation, terminal/Git/PR execution, deployment or testing agent. Tool plugins are trusted Python modules, with no sandbox for user-supplied code or MCP client. |
| General desktop and browser control | Partially implemented. Time, resources, file actions, approved app launches, screen capture and model inspection exist. No general accessibility tree controller, arbitrary form filling, browser session navigation, OS maintenance or mouse and keyboard agent. |
| Personal memory | Partially implemented. Desktop SQLite preferences and text recall, phone-local notes and conversation history. Semantic embeddings, encrypted full databases, cross-device synchronization and automatic preference learning remain open. |
| Files and office | Partially implemented. Verified examples include a scoped Word backup, Word append, PDF merge and page extraction, PowerPoint slide creation and workbook revisions. General backup scheduling, archive extraction, arbitrary version restore, OCR of scans, PDF forms and cross-device file transfer remain open. |
| Spreadsheet breadth | Partially implemented. spreadsheet_skill.py declares workbook creation, sheet copy/rename, cell and formula updates, rows/columns, conditional formatting, validation, deduplication, analysis, comparisons, merging, pivot-style output, reports and dashboards. Only the operations identified in the tests have run evidence. Native Excel, Graph and Google Sheets need separate live service checks. |
| Communications and scheduling | Partially implemented. Local drafts, approved handoffs, calendars, reminders, queues and templates. Live OAuth, transmission, invitations and cloud bookings depend on authorized accounts. Folder/label management, meeting transcription, general priority queues and parallel job dependencies remain open. |
| Proactive work, job seeking, finance, travel and shopping | Partially implemented through deadline watches, notes, searches and spreadsheet templates. Job applications, eligibility matching, subscriptions or investment feeds, comparisons with verified prices, reservations, purchases and order tracking lack end-to-end execution. |
| Android breadth | Partially implemented. Phone-local tasks can run with desktop off. A foreground recognition session filters a wake phrase. Always-on background activation, interruption by speech during TTS, universal app control, screen understanding across apps, all-app notifications and device-to-device memory sync remain open. |
| Permissions and privacy | Partially implemented. Scoped files, device tokens, approvals, pause, profile checks, encrypted OAuth tokens and Windows user-scoped encryption for newly saved Gemini credentials exist. Desktop assumes a trusted loopback session. Full storage encryption, an independent security review and comprehensive testing with malicious content remain open. |
| Production distribution | Partially implemented. Personal Windows installer and Android release build workflow. No signed Windows publisher, store publication, automatic updates, service-level availability guarantees or broad hardware compatibility testing. |

## Implemented but not tested on the target hardware or service

| Specific action | Implementation and available tool | Missing verification |
|---|---|---|
| Open Calculator or the system editor | backend/skills/desktop_skill.py, desktop.open_app | Launching and inspecting the target application's visible window |
| Generate a slide deck and extract PDF text | backend/skills/files_skill.py, desktop_documents.create_slides and read_pdf | End-to-end natural-language runs and manual output inspection |
| Read the screen through a vision model | backend/skills/screen_skill.py, inspect_screen | Approved capture and accurate interpretation on a real desktop |
| Speech recognition and spoken completion | VoiceSession.tsx and mobile/personal/App.tsx | An actual microphone conversation, interruption and audible speaker output |
| Android file reading, contact lookup and camera reasoning | mobile/personal/App.tsx, Android picker, contacts and camera modules | Real handset permission prompts, file/contact readback and photo interpretation |
| SMS and WhatsApp drafts | mobile/personal/App.tsx and DesktopLink.tsx | Recipient and body in the installed messaging application on a physical phone |
| Live cloud delivery, including email, SMS and WhatsApp | backend/core/cloud.py and phone_skill.py | Authorized accounts and explicit recipient/delivery testing. A locally prepared draft is insufficient evidence. |

The personal Windows build stages an explicit source allowlist. A release check found zero local environment, database or private-key files in the bundled backend. Research calls that might incur provider charges now require approval and display the search query and provider.

## Previous Android handoff, 4 December

The offline English scam-message checker is implemented in mobile/personal/scam.ts and connected to the conversation and phone tools in App.tsx. It assesses common wording patterns. It cannot authenticate the sender. The standalone regression suite is mobile/personal/scam.test.mjs.

The native Android release built, was signed with the personal release key, passed APK signature verification and installed on the Android 15 emulator. All three scam-checker regression tests and the mobile TypeScript check passed. With no phone Gemini credential and no desktop pairing, the emulator accepted “That message looks odd”, prompted for the text, and explained the warning sign in “Please send your OTP”. It also saved a personal note, read it back after process restart, scheduled an Android reminder, listed it from Android and verified cancellation. Physical handset, microphone, camera and real-time notification delivery remain unverified.

| Artifact | Size in bytes | SHA-256 |
|---|---:|---|
| releases/android/Arman-personal.apk | 64,595,268 | 5692DFBE047BF0F3944CCA9BC1FB6B0229E53C3CB5B6FF13D87BF97834C958DC |
| releases/desktop/Arman Setup 1.0.0.exe | 191,450,505 | 2C989B34A64B02020327F38199FC388580604EF9939468AA6FFDB8F38039255C |
