# Install Arman

**[Product vision](../GOAL.md#product-vision)** · [Architecture](INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection)

## Everyday installation target

Open Arman and tap **Talk with Arman**. Allow the microphone when ready. You can also select **Use keyboard** or **Use keyboard instead** if you declined. Personalization is optional. To set a reminder, describe it, review the proposed time and allow notifications. If you change the time, review the updated reminder.

**Online help and privacy** controls public questions and separate public research access. The audited review builds provide local answers and have no managed online connection. A provider key is unnecessary for local use. The [managed release target](MANAGED_CHAT.md#ordinary-android-release) makes eligible online answers available through ordinary privacy choices. Voice playback and natural conversation still need verification.

## Developer and legacy provider controls

The following notes apply only to earlier review builds, developer diagnostics and previously configured accounts. Skip them on an ordinary install. Preserve existing grants and use **Online help and privacy** for supported choices. Do not paste credentials into a chat or issue.

Open **Automatic · Free online AI** to configure a destination. Enter credentials only in the secure fields on the phone. Keep credentials out of chats, screenshots and issue reports.

- **OpenRouter** checks [free account status](https://openrouter.ai/docs/api/reference/limits) and uses the [free model router](https://openrouter.ai/docs/guides/routing/routers/free-router). Its model can vary. Zero price caps, restricted data collection and zero retention [preferences](https://openrouter.ai/docs/guides/routing/provider-selection) can leave no eligible model. Account safety retention can still apply.
- **Cloudflare Workers AI** defaults to [Gemma 4](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/). Revision 201 includes an optional [Llama 3.3 70B conversation trial](PHONE_MODEL_CATALOGUE.md#local-200-ordinary-llama-trial). Use Workers Free with no paid products. An account-scoped token needs Workers AI Read and Edit and Billing Read for the preflight checks. If subscription details or model access cannot be verified, the route stays unavailable. Check the provider’s [processing policy](https://developers.cloudflare.com/workers-ai/platform/data-usage/) and [daily limits](https://developers.cloudflare.com/workers-ai/platform/pricing/). No paid upgrade is required.
- **Review each turn** and **Review every Cloudflare turn** show exactly which text would go to that service. Automatic permission instead applies to future eligible public text until changed. Keep private information out of public questions. No raw audio, files, private journal or tool receipts belong in the request.
- **Allow both and automatic switching** requires two saved credentials and separate approval. It replaces per-turn review. One other service may receive the original public question after a temporary failure before response content arrives. Cancellation never triggers a switch.
- **Allow previous public question** permits only the immediately preceding approved question on the same service for up to three minutes. **Clear and disable follow-ups** revokes that permission. Optional OpenRouter research planning shares a numbered list of public search terms to prioritize queued questions. Android checks the order and retains control of the queries.
- **On this phone** stops model transfers. **Remove OpenRouter key** and **Remove Cloudflare access** delete credentials individually. Revoke an exposed key at its provider as well.

**Checking a live answer.** In revision 201 open **Check a free service** in AI Engine. Choose English, Hindi or Hinglish. Read the public question and choose **Check account and review** for Llama 3.3 70B. Verify the model shown after the response. A successful account check alone cannot demonstrate live speech. **Share once** sends the approved question and leaves review on the phone. **Share and check** allows the same service to check the public question and its reply once if needed. This may use a different model and more free quota. Stop or clear the test at any time. Judge whether the answer was useful and whether you heard it in full.

**When Llama is unavailable.** Follow [provider recovery](ONLINE_FIRST.md#provider-recovery). With a separately configured and approved free OpenRouter account, review a new public question in that service. Check the reported model, free eligibility, answer and audio. A successful alternative leaves Llama unverified. Keep paid access disabled. If neither approved route is available, use the local mode and keep live trials open.

**Trying a conversation.** With an eligible account in **Review every Cloudflare turn**, choose **Review each turn with Llama 3.3 70B**. Ask a fresh public question that does not need a search. Review what will be shared. Within existing sharing permissions, try a [continuous Hinglish conversation](NATURAL_CONVERSATION.md#live-hinglish-conversations) with a spontaneous follow-up, a correction and an indirect reference to the revised answer. Check which model answered and what you actually heard. **End manual Llama trial** clears that preference.

**Automatic mode.** The **Allow qualified Workers models** preference permits model selection based on verified listener results. It does not force Llama for ordinary questions. No such qualification is recorded yet. **Use Gemma 4 only** restores the original preference. Optional additional answer checks have separate consent and may consume extra free quota. Check the [known limitations](PHONE_MODEL_CATALOGUE.md#independent-review-of-revision-206).

**Checking sources.** In AI Engine, **Allow automatic public searches** is a separate opt-in for the current mode. **Turn off automatic public searches** withdraws it. **Check public sources** and **Search once** apply to one request only. [Automatic public research](WEB_RESEARCH.md#automatic-public-research) may return incomplete evidence even when pages were found. A web result alone does not prove a model answered.

**Trying a correction.** If offered, choose **Review correction** within three minutes. Inspect both public questions before approving. The previous reply and private history stay out of the correction. If you choose **Share and check**, the new public reply may also go to the same service for review. Try an unfamiliar voice question outside settings. Compare the actual spoken answer with the caption. See [ROUTE-24](INTELLIGENCE.md#live-online-intelligence).

**Last online request** shows the chosen service, model when known and processing time. **Unrated** means the app lacks a qualifying listener review. Revision 206 has no approved grades, so a selected service carries no guarantee of better answer quality. **Reported $0** means the provider returned a zero cost field. **Free eligibility only** means the service passed the free-account check and supplied usage counters without reporting a dollar cost. Neither confirms your statement balance.

**Account checks** and **Consent** are durations. Times prefixed with a plus sign are offsets from the start of the app turn. **Request** marks dispatch to the Android adapter, including its final account check. **First content** is the first assistant text in the stream. It stays private until verification. **Accepted** marks approval of the complete model response. **Android playback callbacks** come from the speech engine. A missing value stays blank. Only a listener can confirm what was heard. If no route can answer safely, local generation may be more limited. Reconnecting never resends an interrupted request.

Revision 179 supports multiple reminder drafts alongside research. A planning timeout can leave verified drafts available for review. Check each subject and time before approving it. An unapproved draft is unscheduled. A declined viewer can leave a successfully saved copy intact. After interruption, check the actual entry or file before retrying. Both revision 206 emulator editions passed package checks. Physical phone delivery remains under review. Verify the selected action and permission on the phone. Complete payment yourself and check the actual receipt before retrying.

The current packages are x86_64 emulator reviews. Physical phone operation, account eligibility and live spoken delivery still need direct verification.

## Earlier installation guidance

Target Automatic setup discloses the provider and offers a persistent local-only choice. Verify a connected answer and disconnected recovery on the phone. Earlier release and relay instructions below apply to their own builds.

Identify what was bundled, installed, selected and loaded. With the PC off, try a natural follow-up, a live search, an interruption, a local file edit and an offline request. Record hardware, audio and external outcomes separately.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Verify the installed edition, active model and actual voice. Exercise a corrected reminder after restart and an authorized handoff. Document unavailable device or audio evidence explicitly.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Try a harmless plan in one language, replace the activity in another and ask what you are doing and when. Check the subject and unchanged day. Then try two independent read-only requests together.

To check [natural conversation and implied requests](NATURAL_CONVERSATION.md), use your own wording after setting a destination and time. Ask whether to take an umbrella, then change the destination. Verify the answer uses the new location and that no reminder was created.

For [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), verify the active engine after installation and with the PC off. Check an unfamiliar request, a correction and a follow-up by voice. Record any fallback, download constraint or missing permission separately from model quality.

Use [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) as the upgrade target. Verify the downloaded revision, task qualification, actual active model and rollback with the PC off. Verify ordinary dialogue as well as tool use. A listed download or a successful load alone proves no quality gain.

To verify [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), leave the phone in Automatic mode. Allow an eligible 4B trial under the existing download policy. Check the engine actually serving a request before and after restarting with the PC off. Record the specific fallback reason if it does not qualify.

Verify [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification) with Automatic mode and the PC off. Check that Qwen3 4B completed the relevant voice stages after restart. Report pending qualification, inaccessible audio or a fallback accurately. Do not require manual model selection.

## Automatic on this phone

The V6 target is [automatic free model selection](ADAPTIVE_MODELS.md). Start with the included engine. AI Engine should display the active local model and why it fits. Optional upgrades show their size and network policy. A declined or failed download must keep local chat working. Check the [acceptance record](../ASTRA_CHECKLIST.md) for availability in a particular build.

## Phone setup without a PC

For [independent Android operation](INTELLIGENCE.md#independent-android-use), install a compatible Android package and use its on-device model. Skip desktop pairing, USB debugging and private AI service setup. On the phone, check microphone access and install supported offline speech and voice packs before going offline. Verify an open-ended local reply and a saved reminder after restart. Use cellular data for fresh web results. The optional Windows and relay instructions below describe additional configurations. See the [checklist](../ASTRA_CHECKLIST.md) for current coverage.

For [intelligence, natural voice and autonomous execution](INTELLIGENCE.md), compare the phone baseline with a permitted zero-fee connected option. Confirm the active runtime, privacy mode, quota and fallback before testing. Treat candidate models as evaluation options until setup and real inference are verified. Keep credentials and model files out of version control.

For [open-web voice research](WEB_RESEARCH.md), document the configured discovery provider, quota and required access. Verify an unfamiliar question. Keep service credentials outside the app and preserve the zero-paid default.

### Local controls in the current V6 source

See the [phone model catalogue](PHONE_MODEL_CATALOGUE.md) for the exact downloads, selection limits, and evidence still needed.

Open **AI Engine** and select **On this phone**. The bundled SmolLM2 360M runs without a model download. Speech recognition and spoken replies use separate Android language resources. If a voice is missing, use **Open speech settings** to install a local voice. You can keep typing. **Use system speech** is optional and may send microphone audio to the Android speech provider.

**Automatic on this phone** selects locally by default. **Check phone model** runs seven synthetic planning examples on the handset. It shows raw decisions, results after validation, timing and available device counters. This check does not run the proposed tools. Device charge changes include other apps. Physical microphone and playback tests are separate.

The optional [Qwen2.5 0.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) uses the [Q4_K_M file](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf) under Apache 2.0. Allow about 492 MB for the download and keep free space for the bundled engine. Downloads pause when you leave the screen. Return to **AI Engine** to resume. The app checks the file size and SHA-256 before offering manual selection. Choose the model to run a local structured inference probe. Repeat the same check after switching. Use **SmolLM2 360M · bundled** to restore the bundled option. This candidate has no verified handset quality advantage yet.

To resume a mixed request after a dropped connection, use **Refresh plan**. If more than one city matches, choose a region before using its forecast. Check **Reminders** before taking any action on an uncertain previous reminder. **Forget active plan** clears the local plan and leaves scheduled reminders and chat history intact.

## Connected feature setup

Review [online-first behavior](ONLINE_FIRST.md) before checking live features. Use a connected Android device and a permitted source. Verify provider access separately from model installation. Keep credentials outside the APK and repository. Ask before using a new service for speech or private information. If offline, preserve local work and label old results until a fresh check succeeds.

## Recorded downloads for Android 1.25.1 and Windows 1.4.0

These links and checksums belong to earlier releases. This guide describes their existing controls. The [Android V2 handoff](../HANDOFF.md) describes planned changes. The source repository is public. Keep personal credentials, original artwork and private test data out of public uploads.

| Download | SHA-256 |
|---|---|
| [Android 1.25.1 sharing edition](https://github.com/faizangit123/Arman-ai/releases/download/personal-android-1.25.1/Arman-share.apk) | 5b9876ade065c0967e7fdda102fcbe85dd20e962f77df29919e9fc58a13758e3 |
| [Android 1.25.1 full edition](https://github.com/faizangit123/Arman-ai/releases/download/personal-android-1.25.1/Arman-personal.apk) | 14cb1c81e74b7ef0e1b93cdd8ad08dc90c2c8b7b3c608ec6d59a3d60c71e1179 |
| [Windows 1.4.0 installer](https://github.com/faizangit123/Arman-ai/releases/download/personal-windows-1.4.0/Arman.Setup.1.4.0.exe) | `8de5670de87238ff13ce0ee6d349a255a0d9aa718e0e2196936421a58fc5c82f` |

## Android phone

### Update or start fresh

Install the APK over the previous owner-signed Arman app to keep local data. On first launch choose **Get Started** to personalize voice or **Use keyboard** for local text. Android checks microphone access separately from consent for the speech service. Tap the keyboard, mic or voice settings on Home. The bell opens activity. The top-right menu includes **Conversation history**, **Connections**, **Memory and context**, **My day** and **Scheduled briefings**. The Android widget picker has a **Tap to talk to Arman** widget. Its shortcut still needs foreground access and consent.

The full edition offers **Connections → Start floating assistant** when Android overlay access is enabled. The icon opens the compact conversation. Its foreground notification offers Hide, Show and Quit.

Open **My day** and choose **Today** or **Tomorrow** to see visible calendar events and Arman reminders. **Prepare my briefing** lets you choose sources. Under **Tasks → View briefing results**, you can retry one source or save checked results. **My notes** opens the note editor, and **Voice and language** holds playback and speech-service settings.

### Mail, voice and task recovery

Try **Check my calendar tomorrow then save it as a note then open Clock**. Task detail keeps the actual result of each step. For meeting alerts, ask **Remind me 15 minutes before my meetings tomorrow**. You can say **only meeting 2**, change the lead time, or choose from the review in **My day**. Confirm the selected reminders to register them with Android. If an appointment changes during review, **Recheck changed meetings** retrieves its updated time when available.

To schedule a repeating briefing, say **Every weekday at eight thirty am, check my calendar and save the summary**. Review the sources and say **Enable this routine**. Open **Personal overview → Scheduled briefings** to see the last result, change the time or pause the routine. An enabled schedule can run with Arman's screen closed. Android may defer work, particularly when the device is idle. The personal and sharing editions use the same application ID and signing key, so installing either over the other preserves app data.

Say **show my personal overview** for actual appointments, goals, due work, reminders and mail tasks. **Handle that** rechecks the item Arman just suggested. **Enable automatic follow-ups** registers recurring work with Android. **Turn off automatic follow-ups** cancels it. The last stored automatic check appears in **Home → Personal overview**. Android controls background timing. Force-stopping the app can interrupt scheduled work.

After checking Gmail or listing WhatsApp previews, try **read the second one**, then **iska reply likho: I’ll be there at eight**. Arman prepares a draft for review. A WhatsApp preview must still be present and offer a reply action. After a meeting brief, try **Aur, where is it?** without repeating the wake phrase.

To prepare one event, open its details in **My day** and tap **Prepare this meeting**, or ask **Show my calendar tomorrow**, then **Prepare the second meeting**. If the event moves, ask for the calendar again.

To stop playback in a voice conversation, tap the square control or say **hold on** or **ruko**. To revoke permission to use the system speech service, choose **Voice and language → Forget system speech consent**. Android microphone permission is managed separately in the phone’s app settings.

Try **Walk me through my notes and my reminders**, then **Save that briefing as a note**. After an unfinished briefing, Home shows the remaining work. **Catch me up on my unread email and the current time** requires a connected mailbox for the email step. During a foreground voice reply, try **What time is it?** or **Arman,** followed by your new request. Android’s recognizer and audio route determine whether both voices can be heard.

Try **Schedule a meeting tomorrow** and answer the follow-up questions. **Make a note that …** saves a note. **Install VLC** opens Google Play results for you to review. Recent tool outcomes and unfinished calendar questions are saved locally; returning to Chat restores them. [Observed release checks](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/HANDOFF.md)

On first launch, tap **Meet Arman** and enter your preferred name, or choose **Use keyboard**. Change the name later with **My name is …**. Open **Menu → Voice and language** to select the recognition and playback language. Android must have a voice and a recognition service for that language.

If Arman asks for phone access, tap **Open Android settings**, grant the named permission and return. Meeting preparation, calendar exports, contact lookup, camera capture and reminders can continue from that point. The original reminder time is preserved. If it has passed, Arman asks you to choose another. Calls and direct SMS reopen the reviewed draft after a trip to Settings. **Resume request** and **Cancel waiting request** are available in Chat.

Try **Get me ready for my next … meeting** with a pause before the last word. While the voice session is open, ask **Where are we meeting?**, **Aur woh kahan hai?**, or **Meeting kitne baje hai?** Arman uses the calendar event selected for that conversation. For Hindi speech, select **हिन्दी** under **Voice language** if the English recognizer transcribes the words incorrectly.

In the full edition, try **Show important WhatsApp messages**, **Reply to the second one**, then dictate the reply. Arman reads it back for confirmation. When a request needs notification access, say **Open notification settings**, enable Arman and return to the app. If Android withholds a preview or WhatsApp removes its reply action, Arman will tell you. In the sharing edition, share selected text from WhatsApp into Arman.

Open **Menu → Connections → Gmail and Outlook** to choose a mailbox. A connected account lets Arman retrieve unread messages and prepare reviewed replies. The phone's general chat and voice work without a mailbox or Gemini key.

For Gmail, the owner must enable the Gmail API and register an Android OAuth client for `ai.arman.personal` with release certificate SHA-1 `94:77:AD:F9:67:D4:B5:88:3C:7B:62:8C:FF:E5:E8:3A:B6:17:52:98`. An OAuth app in testing also needs the intended tester on its consent screen. Connect the account using the Android account chooser. For Outlook, register a public mobile client with redirect URI `ai.arman.personal.mail:/oauth2redirect`, and set its public app ID as `ARMAN_OUTLOOK_CLIENT_ID` before building. The app requests delegated mailbox permissions. A mobile client secret is unnecessary.

Try **Check my important emails**, **Reply to email 1 saying I’ll review it tomorrow**, then **Read the draft**. Review the recipients and say **Send it** to authorize submission. A Gmail message ID or an Outlook acceptance response is evidence of provider acceptance. A recipient delivery receipt is a separate event.

To schedule a reviewed message, say **Send it tomorrow at 9 am**, review the recipient, account, text and time, then confirm. Android registers a persistent network job. You can leave Arman, swipe it away, or reboot. The job becomes eligible at the scheduled time. Battery restrictions, Doze and connectivity can delay it. Reopen Arman once after using Android’s **Force stop**, after upgrading from 1.9.0 to migrate waiting jobs, or when the provider requests consent again. **Show my mail tasks** displays the result. If a send is marked **check Sent**, inspect the provider’s Sent folder before sending again. [Android job scheduling](https://developer.android.com/reference/android/app/job/JobInfo.Builder)

**Cancel mail task 1** cancels a waiting task. A reviewed Gmail or Outlook draft accepts **Remind me if they don’t reply within two days**. Outlook requires delegated `User.Read`, `Mail.ReadWrite`, `Mail.Send` and offline access. Reconnect an older Outlook grant if Microsoft requests consent. **Connections → Scheduled mail and reply checks** shows the last outcome and the next scheduled attempt. Use **Mail task alerts** for a private update when background work finishes. When a reply check needs attention, reconnect the original account and choose **Retry reply check**. **Check background mail scheduling** tests Android’s ability to start the worker with the app closed.

Try **Show my notes and current time**. If the app closes midway, open **Activity → Resume phone task**. Completed reads keep their saved results. **Cancel phone task** stops further reads. For a spoken meeting follow-up, try **meeting kitne baje hai?** or **मीटिंग से एक घंटे पहले याद दिलाना** after preparing the meeting. For a reviewed message, try **Robin ko WhatsApp bhejo ki lunch 2 बजे**.

For memory, say **I need to finish the project by 9 tonight**, then **Do that** when Arman offers to remember it. **Show my commitments** displays the saved words and memory number. **Forget memory 1** requests confirmation before removal. In Settings you can choose a greeting name, spoken greetings and the follow-up listening time.

The personal app lives in `mobile/personal`. It uses native Android views through React Native, TypeScript and Expo native modules. The Java USB client is retained separately for users of the old pairing workflow.

The signed APK declares Android 7.0 (API 24) as its minimum. It contains 32-bit and 64-bit ARM and x86 native libraries. Release testing used an Android 15 emulator.

1. Choose **Arman-share.apk** for direct installation. The owner can download it from the recorded release and send the file to testers. A recipient can install the shared file without access to the source repository. Both editions have the same app identity and owner signature. Installing one updates the existing app in place.
2. Open the APK from Files, allow that file manager to install the app if Android prompts, and tap **Install**. Open **Arman**.
3. To try it with the laptop switched off, type **Remember the bicycle is in the garage** and tap **Ask Arman**. Close and reopen the app. Type **Read my notes**.
4. Type an open-ended question or tap **Speak to Arman**. The earlier release described here may prefer a connected private service in Automatic mode. Choose on-device processing to stay local on that build. The target V6 Automatic mode uses verified free online AI after consent, with a local-only choice and automatic fallback when unavailable. The bundled SmolLM2-360M-Instruct model remains available on compatible 64-bit devices. For optional private relay chat, open **Menu → AI Engine → Connect private online service** and enter the HTTPS address and temporary access pass from your service. Provider keys stay on that server. Allow at least 300 MB of additional free space for first-time offline inference. Camera input uses bundled image labeling.
5. **Phone tools** includes reminders, text files selected through Android's picker, contacts, SMS and WhatsApp drafts. Grant permissions when using a feature. Open **Tools** or the composer’s **+** button. The share edition opens the messaging app for the final send. The full edition can submit an approved single-segment SMS through Android or reply to a supported active WhatsApp notification. Reminders use Android notifications and are subject to system timing and permissions.
6. **Speak to Arman** opens a conversation immediately. **Settings → Listen for “Hey Arman”** waits for the wake phrase once. After Arman answers, the microphone listens for the next turn. The conversation closes after 30 seconds without another turn, when you leave the app, when you say **Stop listening**, or when you tap **End voice conversation**. **Stop speaking** interrupts the spoken reply. The microphone uses Android's recognition service and installed language support.

Open **Tools → Connections** to see which apps Android can launch. Type or say **Open YouTube and search game**, **Open Calendar**, **Open Clock**, or **Check my email**. Searches open the target app or a web browser. A connected mailbox can return actual unread messages. Without a connected account, Arman uses the available preview or mail-app handoff.

To preview a message in either edition, select text in your mail or messaging app, tap **Share → Arman**, then choose **Summarize on this phone** or **Check for a scam**. The summary uses the bundled phone model even when your chat is configured to use a remote provider. The sharing edition has no notification listener. The full edition additionally supports reading up to five active mail notification titles after you enable **Mail previews**. Both editions can post their own reminder and meeting notifications.

### Direct downloads and tester invitations

Google documents the exact “App blocked to protect your device” warning for internet-downloaded apps declaring sensitive capabilities, including notification access. That check happens before the user can grant an app permission. The sharing edition uses Android's text-sharing interface for mail input. Keep Play Protect enabled. Google and the phone manufacturer determine the installation decision on each phone. [Google Play Protect developer guidance](https://developers.google.com/android/play-protect/warning-dev-guidance)

For invitation-based testing, register the Android package `ai.arman.personal` in the owner's Firebase project, open **App Distribution**, upload **Arman-share.apk**, and select the intended testers. A Play Console account is unnecessary for APK distribution through Firebase. Send the APK itself when using a private Drive transfer or a messaging app. Share only builds authorized for distribution. **Arman-full.aab** is the signed bundle for a future Play Console release. [Firebase APK distribution](https://firebase.google.com/docs/app-distribution/android/distribute-console)

Type or say **Call Robin**. Check the suggested contact and number, then say **Call now**. **Dial Robin** opens the dialer. If Android declines direct-call permission, say **Open dialer**. Similar names produce a numbered choice. To save a relationship, say **Remember my manager is Robin Jones** using the name of a unique phone contact. Then say **Dial my manager**. **Forget who my manager is** clears the association.

Say **Text Robin saying I’ll arrive at seven**. Review the recipient and wording. Try **Change the message to I’ll arrive at eight**, **Read it aloud**, or **Cancel**. **Resume my draft** restores an unfinished draft after restarting. On the full edition **Send it** can send one SMS segment using the default SIM and Android permission. Standard carrier charges may apply. The sharing edition opens the reviewed message in the SMS app. **Draft an SMS to Robin saying hello** always uses the composer.

**Send an email to Robin saying I will be late** produces an editable phone preview. The phone hands off to the email app for account selection and final sending. On Windows, connect Google or Outlook in Planner to submit mail directly. The approval card allows subject and body edits. Review all To, CC and BCC addresses before approval.

For a calendar workbook on Android 10 or newer, say **Open Excel and write my meeting schedule** or **Export my meetings to Excel for tomorrow**. Grant calendar permission. Look in Downloads for the verified workbook. Arman also tries to open it in Microsoft Excel when installed.

In the full edition, go to **Settings → Connections** to allow the floating assistant in Android, return and choose **Start floating assistant**. Drag the orb to move it. Tap it to type or speak, then minimize to return to the underlying app. The persistent notification offers Hide, Show and Quit. Priority message alerts have their own switch. Enable the sources you want in Connections, or say **Set quiet hours from 21:00 to 08:00**. Quiet hours and Android Do Not Disturb suppress priority alerts. With notification access, ask **Show my important messages**. **Reply to my latest WhatsApp notification saying thank you** requires an active notification offering a free-text reply. Review the named conversation before confirming. The sharing edition uses explicitly shared text.

**My notes** supports searching, editing and deleting saved notes. For a recurring notification, say **Remind me every Friday at 9 AM to pack my folder** or **Remind me every day at 8 PM to stretch**. Confirm the schedule. Use **Reminders** to cancel it later. These features run on the phone.

In **Settings**, tap **Voice language** to cycle between your phone language, English (India), English (US) and Hindi (India). Android's installed language packs determine local recognition support. **Try system speech** asks permission before using the device speech service, which may process audio online. The voice screen shows interim words when the recognizer supplies them. **Use these words** submits the displayed transcript. The rings, glow and waveform reflect Idle, Listening, Working and Speaking. Android’s reduced-motion setting makes them static.

Optional USB link: use the desktop pairing code and both USB mappings, `adb reverse tcp:8765 tcp:8765` and `adb reverse tcp:8766 tcp:8766` with an authorized USB connection. Open **Link a desktop** on the phone. Supported actions include sharing a note, checking laptop battery, and retrieving a desktop-requested SMS or dialer handoff. Phone-local features do not need this link.

For an unexpected text, say **That message looks odd**, then paste the message. You can also paste it first and choose **Phone tools → Check a suspicious message**. Arman explains specific warning signs and suggests how to check with the sender independently. This English-language check runs on the phone, never opens links, and keeps the pasted text out of chat history and cloud requests.

### Prepare for the next meeting

For a briefing with both meeting preparation and reminders, tap **Brief me on my day** or say **What should we do next?** When Arman offers a day brief, say **Do that**. Leave the app open for a spoken follow-up. The brief includes the next timed meeting on your visible phone calendars, related material you saved in Arman, and up to five scheduled reminders. It can include a future meeting if you have none today. If one source is unavailable, Arman reports that and still checks the other. Open **Read reply aloud** in Chat to hear the full written reply.

**Do that** accepts the current offer once. An unrelated question, declining, or sending Arman to the background clears the offer. You can also ask for help reviewing reminders, preparing a meeting, or checking email. Mail previews depend on Android notification access. Otherwise Arman opens the email app where your account is signed in.

Type **Get me ready for my next meeting**, or use **Speak to Arman** and say it. Allow calendar access and notifications on the first request. You can put the phone away once Arman queues the brief. Tap **Meeting preparation** in Android notifications to read it. With notifications turned off, use **Phone tools → Open latest meeting brief**.

For a voice follow-up, keep Arman in the foreground and wait for **Listening**. Ask **Where is it?**, **When does it start?**, **What’s on the agenda?**, or **Read me the brief**. Arman answers from the same saved calendar entry and keeps its contents on the phone.

Arman checks the next timed event on visible phone calendars within 30 days. The brief includes the time, any location and agenda on the event, matching saved notes or text excerpts, and a suggested preparation time when there are at least 15 minutes left. To include a document, use **Phone tools → Add a text file for meeting prep** to save a local copy. Reimport it after changing the original. The app matches words in the event title against recent notes and imported files. The brief stays on the phone and the example request works without a laptop or AI key.

## Windows PC

Download the **Windows 1.4.0 installer** in the downloads table, or open `releases/windows-1.4.0/Arman Setup 1.4.0.exe`. Start **Arman** from the Start menu. Electron starts the bundled Python server on a private loopback port. The desktop data directory is per Windows user. This installer has no publisher signature. The source checkout's database and secrets are excluded. Configure your personal integrations in the installed app. Uninstall through **Settings → Apps → Installed apps → Arman → Uninstall**. On Android, use **App info → Uninstall**. Export any personal data you need before removing the app.

Open **Settings / AI Engine**. Keep **Zero paid AI usage** enabled for local processing. The first local inference request starts an installed Ollama service if it is stopped. The setup link is available for PCs without Ollama. Pick a compatible installed model or approve a recommended download. After importing an Excel file with an Amount column, try **In Expenses.csv, remove duplicate rows, calculate the total Amount and create a report.** Review the workbook revision before approving. Arman saves the report in the spreadsheet workspace.

### Connect a Windows mailbox

The owner registers the desktop app once per provider. For Gmail, register a **Desktop app** OAuth client in the Google Cloud project, enable the Gmail API, and list your mailbox as a test user if the consent screen is in testing. For Outlook, register a desktop public client in Microsoft Entra, select the account types you intend to use, and add the mobile/desktop redirect URI `http://localhost/api/connections/outlook/callback`. Arman chooses a loopback port at startup. [Google desktop authorization](https://developers.google.com/identity/protocols/oauth2/native-app) · [Microsoft desktop registration](https://learn.microsoft.com/en-us/entra/identity-platform/scenario-desktop-app-registration)

Set `GOOGLE_CLIENT_ID` and the supplied `GOOGLE_CLIENT_SECRET`, or `OUTLOOK_CLIENT_ID`, in your Windows user environment or in the installed app’s per-user `.env` next to its `.env.example` under the roaming application-data folder. For a source run, use `backend/.env`. Restart Arman, open **Planner**, choose the provider, and sign in through the provider’s page. Chat and offline phone voice work without a mailbox or Gemini key. To track a sent Gmail message, ask for a reminder if the recipient has not replied within your chosen time and review the send. Arman checks while the desktop service is running. Overdue checks resume on the next start.

On Android, open **Settings / AI Engine / Use paired desktop Ollama** after pairing with this Windows release. Authorize USB debugging and set both USB mappings above. When upgrading a previously paired phone, forget the old pairing, revoke it in Windows and pair again to enroll the desktop certificate. **Use this phone offline** switches back to the bundled model at any time.

Only the optional private relay configuration described here requires an owner-operated HTTPS endpoint. Core Android operation and direct public web access must work without that relay. The optional service in `backend/mobile_relay.py` serves only `POST /chat`. On an always-on host, configure the server-side Gemini credential for a billing-disabled project, set `ARMAN_BILLING_DISABLED=confirmed`, and generate a random access pass with at least 32 bytes of entropy. Configure `ARMAN_MOBILE_PASS_HASH` as the lowercase SHA-256 hex digest of its UTF-8 text and `ARMAN_MOBILE_PASS_EXPIRES` as a Unix timestamp within the next seven days. Run `python -m uvicorn backend.mobile_relay:app --host 127.0.0.1 --port 8770 --no-access-log` behind an HTTPS reverse proxy on the same host. Trust forwarded HTTPS only from that proxy. Enter the HTTPS /chat address and temporary pass under **Connect private online service** on the phone. Replacing the hash revokes the old pass. Hosting and network charges depend on the host. The personal release includes no hosted endpoint. New online connections can send the last three exchanges from the same session for follow-up questions. Switching modes or restarting the app clears that context. Existing online connections keep current-message-only behavior until you reconnect them.

Windows creates **Documents / Arman Files** on the first file task. Put documents there for Arman to use. An explicitly configured `DESKTOP_FOLDER` takes precedence. Try **Merge agenda.pdf and notes.pdf in that order into packet.pdf**, **Extract pages 2 and 1 from packet.pdf to review.pdf**, or **Copy report.docx to backup.docx**. Review the source and destination before approving. The document tools require a new destination filename.

For local speech transcription, use an internet connection for the first recording so Arman can download the Whisper speech model. Later recordings can use the cached model offline.

## Build and verify from source on Windows

On the owner workstation, follow [Windows storage](windows-storage.md) at the start of each shell, before the first tool command. This keeps packages, temporary files, Android tools and local models on the D drive.

For a native release, use Python 3.11+, uv, Node 24 and npm. Android requires JDK 17 and the Android SDK (API 36, build tools, NDK 27.1.12297006). Use the checked-in Android project and preserve its network configuration. Run the relevant commands from the project root. Build Windows separately when needed.

```powershell
npm.cmd --prefix frontend ci
.\desktop\build.ps1 -OutputDirectory releases/desktop-verified
python desktop/verify.py releases/desktop-verified/win-unpacked/resources/runtime releases/desktop-verified/win-unpacked/resources/ui
```

### Android checks and owner-signed packaging

The release script uses the owner’s signing setup. Confirm the correct key and expected certificate before packaging. Keep review outputs in an isolated local folder. The following examples use `releases/android-review`. For a new run, use a fresh folder consistently for both the build and device checks. Stop on a failed command and verify the output belongs to the tested revision.

```powershell
npm.cmd --prefix mobile/personal ci
npm.cmd --prefix mobile/personal run typecheck
npm.cmd --prefix mobile/personal test
.\mobile\personal\build.ps1 -Edition Both -PlayBundle -OutputDirectory releases/android-review
```

The build downloads the pinned quantized model into the ignored build cache and verifies SHA-256 before packaging. Model weights and private credentials stay outside source control. The APK includes the model's Apache 2.0 license. [Model weights and attribution](https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/blob/7be6f65f1db715fe5dc5a4634c0d459b4eed42ec/README.md)

The Android build picks up JAVA_HOME and ANDROID_HOME or uses the project-local toolchain under `.arman-android`. It signs the output using the personal key in `.arman-signing` and verifies the APK signature. Keep that private directory secure for future upgrades. Its password is protected by Windows DPAPI for the current account.

### Android device checks

The developer smoke test installs on a selected disposable emulator and verifies memory after a process restart. Replace the example serial `emulator-5584` with the actual disposable device serial from `adb devices`. These examples target existing controls. See [V2 acceptance checks](mobile-v2/ACCEPTANCE.md) before adapting selectors or motion capture regions.

```powershell
python mobile/personal/verify_android.py adb emulator-5584 releases/android-review/Arman-personal.apk --delivery
```

For meeting preparation, use a disposable emulator with no upcoming calendar events. The check creates its own calendar and selects a sample file using Android's picker.

```powershell
python mobile/personal/verify_meeting.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_selected_meeting.py adb emulator-5584 releases/android-review/Arman-personal.apk
```

The voice test uses Android's installed English recognizer on a disposable Android 15 emulator with an empty calendar. Start the emulator with its token-protected localhost controller (`-grpc 8562 -grpc-use-token`) and audio enabled. The test injects synthesized recordings through the virtual microphone. Run from the project root on Windows.

```powershell
python -m pip install --target .arman-android/voice-test-libs grpcio grpcio-tools Pillow
.\mobile\personal\prepare_voice_test.ps1
$env:PYTHONPATH = (Resolve-Path .arman-android/voice-test-libs).Path
python mobile/personal/verify_voice.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_voice.py adb emulator-5584 releases/android-review/Arman-personal.apk --wake
python mobile/personal/verify_voice.py adb emulator-5584 releases/android-review/Arman-personal.apk --split
python mobile/personal/verify_voice.py adb emulator-5584 releases/android-review/Arman-personal.apk --hinglish
python mobile/personal/verify_interrupt.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_meeting_access.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_conversational_release.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_saved_number_store.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_voice_chat.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_actions.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_design.py adb emulator-5584 releases/android-review/Arman-personal.apk
python mobile/personal/verify_motion.py adb emulator-5584 releases/android-review/Arman-personal.apk
```

### Optional Windows provider checks

To repeat the live provider checks from the source checkout, use the configured Gemini project with billing disabled. The first command tests failover. The other two use disposable local files and check the resulting document or spreadsheet value.

```powershell
.\backend\.venv\Scripts\python.exe -m backend.check_gemini --verify-fallback
.\backend\.venv\Scripts\python.exe -m backend.verify_personal --provider gemini --scenario word
.\backend\.venv\Scripts\python.exe -m backend.verify_personal --provider gemini --scenario spreadsheet
```

On Windows, keys saved through Connect Gemini or the setup command use Windows Data Protection for the current Windows user. Existing manually configured environment keys remain readable. Keep the zero-paid lock enabled for local inference. For an attendance sheet with Date, Employee and Status columns, try **In Attendance.csv, count distinct employees marked Absent in December 2026**.

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** For physical verification choose a supported ARM64 phone, retain Automatic mode, check the installed candidate and opt into foreground listening checks. Confirm the model that actually ran after restart with the PC off. Repeat across short questions, chat and document work before reporting coverage.

**[Conversation accuracy](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** On a compatible physical phone, verify a destination correction, a follow-up using the corrected city, a pause and a topic switch. Check what was actually spoken with the workstation off in each supported language.

**[Hinglish, memory and first response](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** On a compatible ARM64 handset, record first use after process death, a warm correction, an overlay return and a reload after pressure. Verify actual speech with the PC off before marking these checks complete.
