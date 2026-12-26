# Private Android review build

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Build an ordinary install with no developer gates and a separate diagnostic variant. Compare signed asset manifests privately, keep credentials out of bundles and verify first launch with the PC off.

Label the audited packages local-only for managed inference. Check the managed origin in both release variants before claiming online readiness. Record model identity and delivery on a licensed install.

Exercise the shipped native assets, animation, voice engine and loaded model together. Record actual device playback and PC-off operation independently from emulator signing and package checks.

**[Voice-first execution](../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Match review builds to the active source and edition. Separate package integrity, rendered surface review and audible device proof. Rebuild after connected changes instead of every wording experiment.

**[Reasoning, memory and dynamic tasks](../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Record the serving model and source revision. Keep packaging separate from cold latency comparisons. Verify the correct source, speech and research bridges in both review editions.

For [natural conversation and implied requests](../../docs/NATURAL_CONVERSATION.md), identify the exact model, active route and build used for unseen requests. Verify local interpretation independently of live provider and microphone evidence.

For [LLM-01 through LLM-05](../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), identify the exact app build and effective model used for each comparison. Pair model-enabled and disabled runs under identical conditions. Label emulated tools, connected checks and physical speech separately.

For [LLM-06 through LLM-10](../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), record the model and quantization actually used for each shared and full build. Confirm the generated speech path is active and demonstration dialogue is absent from production bundles.

For [MODEL-06 through MODEL-09](../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), record each Android build, model digest, profile revision, device class and active engine after restart. Test the installed build without a development server. Never add downloaded weights to Git.

For [MODEL-10 through MODEL-13](../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), record app edition, device, active language model, voice configuration and actual audible results. Keep emulator, host and physical handset evidence separate.

For [automatic free model selection](../../docs/ADAPTIVE_MODELS.md), identify the bundled model, compatible optional artifacts and runtime version per edition. Keep a working base package small. Verify the selected engine on hardware before attributing any performance result to the build.

For [independent Android operation](../../docs/INTELLIGENCE.md#independent-android-use), distinguish development builds from standalone Android artifacts. Verify bundled JavaScript, the mobile model and required assets without Metro, USB forwarding or remote configuration. Keep desktop-only assets outside the phone package.

For [intelligence, natural voice and autonomous execution](../../docs/INTELLIGENCE.md), record which inference route actually answered, whether audio was played, and which tool outcomes were verified. Keep candidate model downloads separate from standard review APKs.

Follow [the build workflow](../../docs/IMPLEMENTATION_WORKFLOW.md). Track each background build by edition, input revision, local changes, output and log. Keep Metro inputs stable while bundling, continue independent coding, and confirm which sources an artifact contains before attributing device results to it.

## Connected public research

Use the D environment on Windows. Build the normal editions before starting an empty read-only emulator. The checkout test entry is excluded from these builds. Use a dedicated emulator serial, check the AVD name and confirm there are no accounts, real personal inputs or retained workflows on the boot. The commands below exercise public, read-only questions through the keyboard. The app may speak if its settings and Android permit. Neither the UI nor a callback proves audible speech.

~~~powershell
Set-Location -LiteralPath 'D:\Projects\Arman-AI-V6' -ErrorAction Stop
. .\scripts\Use-ArmanD.ps1
$env:PYTHONUTF8='1'
$env:ARMAN_TEST_SUBJECT='solar eclipse'
$env:ARMAN_TEST_REFRESH='1'
python -B -u mobile/personal/verify_public_web.py adb $serial design/v6/review-apks/Arman-V7-full-emulator.apk
~~~

Set the subject to a new non-sensitive topic containing letters and spaces. Set ARMAN_TEST_MIXED to 1 for a Hinglish question. On an isolated boot initially in airplane mode with Wi-Fi off, set ARMAN_TEST_RECONNECT to 1 to restore the network between keyboard onboarding and the first question. This option changes connectivity on the chosen test emulator. Leave it unset for a connected start. Use a fresh boot for Shared with Arman-V7-shared-emulator.apk. Keep any captures and provider errors private. Record build, window, provider, source URLs, UTC times, scoped observation and any missing check in the handoff.

The grouped check in mobile/personal/verify_research_group.py accepts the same three command arguments. Confirm source attribution for each question by inspecting the active result after “read question two”. A grouped count alone cannot show that both were independently verified. For interruption, consider the read unfinished until a replacement answer or an explicit stopped state appears. Validate physical speech separately with the microphone permission and the owner's active recognition preference. Do not repeat a failed language download.

The connected evidence reader checks the publisher on each source button against the displayed link, the source's UTC time and a single answer with both attributions. Refresh needs two newer source checks. Use ARMAN_TEST_CORRECTION for a different public subject without overlapping words. Set ARMAN_TEST_TIMING to 1 for the optional typed timing panel. ARMAN_TEST_GROUP accepts two distinct public topics separated by a comma. Use only test subjects suitable for public disclosure. Swipe coordinates come from the current app scroll container.

For hardware verification, use the normal voice entry and the user's existing recognition preference. “Show turn timing” displays elapsed milliseconds after request acceptance, including progress, result readiness and available Android playback callbacks. A returned stop call does not show when sound stopped. Record actual audible onset, caption alignment and audible interruption separately for English and Hinglish. The app keeps one timing sample in memory and never stores audio in that sample. Keep any personal session details and device captures outside Git.

For the local synthetic workload use Node 24 with --experimental-strip-types --test mobile/personal/parallelReads.test.mjs. It reports peak jobs in progress and queue and settlement times. It makes no web requests. Run node --experimental-strip-types mobile/personal/verification/researchEvaluation.mjs for the language routing cases. Treat previously evaluated examples as regressions and use new unseen cases to measure subsequent improvements.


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

## Floating handoff

Use an empty read-only English ArmanV6 profile with Clock installed. Substitute the actual emulator serial. Run the primary check first, before changing floating preferences. It covers the denied path, then automatic Full handoff, moving the orb, asking for the time, checking the same answer across expansion and compact re-entry, Hide, Show, Quit and a subsequent Clock launch. With a Shared APK it checks only the return path without an orb.

~~~powershell
python -B mobile/personal/verify_handoff.py adb emulator-5570 design/v6/review-apks/Arman-V7-full-emulator.apk
~~~

On Full, the target check re-enables following in Connections. It checks the browser handoff using a reserved invalid domain. No website content or successful load is assumed. The folder variant needs a grant through Choose workspace on that disposable profile, containing a subfolder named ArmanFixture and no personal files. For a fresh disposable test profile, create the empty hierarchy with `adb -s emulator-5570 shell mkdir -p /sdcard/Download/ArmanWorkspace/ArmanFixture`. In Arman type “choose workspace”, select Download → ArmanWorkspace and confirm that directory. Check the reply before running the folder variant. These scripts change emulator permissions. Discard the test boot afterward.

~~~powershell
python -B mobile/personal/verify_handoff_target.py adb emulator-5570 design/v6/review-apks/Arman-V7-full-emulator.apk website
python -B mobile/personal/verify_handoff_target.py adb emulator-5570 design/v6/review-apks/Arman-V7-full-emulator.apk folder
~~~

## Offline speech recovery

On a fresh Android 13+ test profile with the default English (US) selection and microphone permission still denied, open Settings → Voice and language. Android owns the model files. The check below requests the English recognition model when it is missing and can use network data. It fails if Android has not confirmed installation. An accepted request or queued transfer is insufficient.

~~~powershell
python -B mobile/personal/verify_offline_language.py adb emulator-5572 design/v6/review-apks/Arman-V7-shared-emulator.apk
~~~

For synthetic interruption checks use the isolated bindings and local controller described in [the installation guide](../../docs/install-personal.md). On the managed workstation set the same test-process LOCALAPPDATA under D for both emulator discovery and verify_interrupt.py. Keep the local controller token private.

## Comparing product links

Run the Companion tests and mobile suite with the existing Node setup for simulated product data and handoffs. For the Android failure path use an isolated read-only test emulator in airplane mode with Wi-Fi off. Do not open an actual offer or checkout. The test submits synthetic links through the keyboard and stops at the follow-up question.

~~~powershell
python -B mobile/personal/verify_marketplace_offline.py adb emulator-5568 design/v6/review-apks/Arman-V7-full-emulator.apk
~~~

## Home geometry

Use a fresh disposable ArmanV6 emulator with default font scale. Confirm its serial first. These display overrides are for the read-only instance only. Substitute that instance's serial below.

~~~powershell
adb -s emulator-5568 shell wm size 824x1784
adb -s emulator-5568 shell wm density 320
python -B mobile/personal/verify_voice_dock.py adb emulator-5568 design/v6/review-apks/Arman-V7-shared-emulator.apk
~~~

The check measures the accessible controls on B01 at 412 × 892 dp and fails on a duplicate. Compare the rendered body separately from the stage bounds. With Home still visible, measure a private PNG of the full display using the Pillow environment used for motion checks. Keep captures outside Git.

~~~powershell
adb -s emulator-5568 shell screencap -p /sdcard/arman-home-final.png
adb -s emulator-5568 pull /sdcard/arman-home-final.png "$env:TEMP/arman-home-final.png"
uv run --offline --no-project --with pillow python -B mobile/personal/verify_home_frame.py "$env:TEMP/arman-home-final.png"
~~~

### Home viewport checks

On a disposable ArmanV6 boot with the same overrides and font scale 1.0, use the matching review APK. The first check temporarily changes the screen size and text scale and restores those settings in a finally block. It prints a private directory under TEMP containing eight PNGs and dock.json. Pass that directory to the second command. Keep it outside the repository.

~~~powershell
python -B mobile/personal/verify_voice_matrix.py adb emulator-5568 design/v6/review-apks/Arman-V7-full-emulator.apk
uv run --offline --no-project --with pillow python -B mobile/personal/verify_home_frame.py "$env:TEMP/arman-home-matrix-REPLACE"
~~~

The first check measures the camera, microphone and typing targets on all Atlas sizes and 390 × 844 dp. The second compares the connected coral body against the seven embedded B01 references. The Android still has a slightly different silhouette. The regression limits in dp are 2 horizontally, 6 vertically, 3 for width and 5 for height. The standard frame must also meet the implementation brief within 2 dp. These checks do not cover animated frames, TalkBack focus or split-screen transitions.

### Keyboard draft

On an onboarded disposable instance with an empty composer, verify the sample draft survives both Android Back and the in-app close button. This leaves unsent test text in the current process.

~~~powershell
python -B mobile/personal/verify_draft_back.py adb emulator-5568 design/v6/review-apks/Arman-V7-shared-emulator.apk
~~~

## Meeting review

Use an empty, read-only ArmanV6 emulator with no linked accounts, appointments or reminders. On a memory-constrained workstation, finish the build before starting the emulator. Confirm the test serial with adb and use a fresh read-only boot for each edition. After the D drive setup, run from the root, substituting the actual disposable serial and edition.

~~~powershell
python -B mobile/personal/verify_meeting_reminder.py adb emulator-5562 design/v6/review-apks/Arman-V7-full-emulator.apk
~~~

The script handles keyboard setup, grants Calendar read and Notifications on the test profile and creates one synthetic calendar. It checks refusal, a moved event, review after restart, a Hinglish request and correction, then one scheduled reminder after a second restart. It removes its calendar in cleanup. Discard the temporary emulator session to discard the test reminder. This exercises typed commands. Physical speech and notification delivery require separate checks.

## One WhatsApp reply

From the prepared Windows checkout run `& .\mobile\personal\verify_one_reply.ps1`. This invokes the Kotlin compiler in the existing Gradle 8.14.3 distribution. The fake in verification/OneReplyTest.kt supplies clocks, permission checks, status storage and the submission callback. The test never requests notification access or sends a message. It covers the production OneReply decision. After both review builds, run `python -B mobile/personal/verify_review_editions.py --current-sources`. This checks that the local APK bundles match the generated Gradle assets and verifies the top-level Metro TypeScript source contents against the working tree. It requires the local source maps. The verifier also checks the bundled model digest and uses aapt to check Full receiver and listener visibility and Shared exclusions. Omit the flag only when inspecting APKs without their generated outputs. That inspection cannot establish source correspondence. The Android listener, system action and persistence adapter need separate execution evidence.

For the negative Android test, use a fresh disposable Full ArmanV6 profile in airplane mode with Wi-Fi off, no WhatsApp installation and no listener grant. The check requests a review and verifies the disabled status. It never issues the enable command.

~~~powershell
python -B mobile/personal/verify_reply_unavailable.py adb emulator-5574 design/v6/review-apks/Arman-V7-full-emulator.apk
~~~

## Trip review

Use a fresh disposable English test boot with no saved conversations. The typed check opens a train review, restarts Arman, corrects the class and total budget, switches to flights and tests an unsupported purchase request before cancellation. It never taps Open Google search. Run offline on the test profile.

~~~powershell
python -B mobile/personal/verify_trip_review.py adb emulator-5574 design/v6/review-apks/Arman-V7-full-emulator.apk
~~~

## Travel workbook

Use a fresh disposable English ArmanV6 test boot. Run verify_workspace_grant.py below to create and choose the empty test directory. To select it manually instead, create it with `adb -s emulator-5572 shell mkdir -p /sdcard/Download/ArmanWorkspace`. In Arman enter “choose workspace” and grant that folder in Downloads. Leave it empty. The test writes two synthetic spreadsheets there. Discard this emulator boot afterward.

~~~powershell
uv pip install --target .arman-android/office-test-libs openpyxl==3.1.5 python-docx==1.2.0 pypdf==7.2.0
$env:PYTHONPATH=(Resolve-Path .arman-android/office-test-libs).Path
python -B mobile/personal/verify_workspace_grant.py adb emulator-5572 design/v6/review-apks/Arman-V7-shared-emulator.apk
python -B mobile/personal/verify_travel_budget.py adb emulator-5572 design/v6/review-apks/Arman-V7-shared-emulator.apk
python -B mobile/personal/verify_workspace_office.py adb emulator-5572 design/v6/review-apks/Arman-V7-shared-emulator.apk
python -B mobile/personal/verify_workspace_disconnect.py adb emulator-5572 design/v6/review-apks/Arman-V7-shared-emulator.apk
~~~

The Office test adds a synthetic protected workbook and Word file. It checks the originals, a revised Word copy and the text of a separate PDF. Run disconnect last. It releases the test grant through Arman and verifies another save requires a new selection. Do not run these tests on a personal workspace.

The independent reader checks B3 and B6 in both files and compares the first file before and after the correction. A viewer launch requires separate content inspection. With no viewer, check the in-app summary after Android reads the saved document again.

## Permission recovery

These tests require a disposable profile with no existing reminders. Each changes permissions for Arman in the test boot. The microphone test uses typed input after denying access. The notification test denies access on confirmation, moves the meeting, then restores the grant and checks cancellation after the revised review. Run them before the meeting review that intentionally leaves an alert.

~~~powershell
python -B mobile/personal/verify_mic_fallback.py adb emulator-5568 design/v6/review-apks/Arman-V7-shared-emulator.apk
python -B mobile/personal/verify_reminder_access.py adb emulator-5568 design/v6/review-apks/Arman-V7-shared-emulator.apk
~~~

For Calendar denial and return from Android Settings, use a profile with no reminders. This can follow the Home check on the same boot. The script denies the Calendar prompt, grants read access through ADB while Settings is open, returns to Arman, checks the location follow-up and verifies the empty meeting reminder list.

~~~powershell
python -B mobile/personal/verify_meeting_lookup_access.py adb emulator-5568 design/v6/review-apks/Arman-V7-shared-emulator.apk
~~~

**[Voice coverage and delivery](../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Record source revision, edition, ABI and bundled model for each artifact. Verify actual inference and voice separately on hardware. Work on independent routes during builds and reconcile any source drift.

**[Conversation accuracy](../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Record the tested revision, cold and warm startup evidence, task continuity and physical speech separately from package checks. Recheck any module changed after bundling.

**[Hinglish, memory and first response](../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Record app launch and model readiness separately from artifact build success. Label simulated handler replay and physical voice verification distinctly.
