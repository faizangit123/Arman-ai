# Android route and state map

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../INTELLIGENCE.md#automatic-provider-and-model-selection)

Retain active context across app switches and process recovery. Return from authentication or payment to the pending task. Reconcile receipts before claiming completion. Never send a user to a provider screen after an outage.

Preserve the chosen privacy mode across navigation. Recovery from a failed answer must return to the user's request without repeating an approved action. Place research details behind the useful answer.

Use one model-led interpretation for ordinary speech, memory, live research and work. Keep read-only personal context separate from external operations. Route a task change to its existing owner and preserve other active tasks.

**[Voice-first execution](../NATURAL_CONVERSATION.md#voice-first-execution)** Keep conversation free of unnecessary tool planning. When a task needs an app, file or website, confirm the destination actually opened before transferring the active turn to an allowed floating surface.

**[Reasoning, memory and dynamic tasks](../REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Map goals and dependencies to stable task IDs. Keep each corrected fact and receipt tied to its revision. Restore only eligible work and reject delayed completions for an earlier target.

Trace [natural conversation and implied requests](../NATURAL_CONVERSATION.md) through intent, authorized context, missing evidence, tool validation, execution and spoken result. A missed keyword must not prevent semantic planning. Guard against stale results and duplicate dispatch after plan reconciliation.

Under [LLM-01 through LLM-05](../NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), trace the first matching handler, model proposal, validation decision and final dispatch. Check whether an early product, trip or document handler swallows a valid paraphrase. Keep a general interpretation route for unmatched and ambiguous requests.

Implement [LLM-06 through LLM-10](../NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) by replacing per-screen phrase dispatch with typed capability calls. Trace turn revision, validated arguments, actual observation and generated utterance. Remove any handler that converts model output back to command text for another parser.

Trace [MODEL-06 through MODEL-09](../ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) from PhoneTrialPanel and phoneTrial through storeScore, profile reload, decide and model loading. Follow the real response through observed, composeReply and finishReply. Track migrated handlers and remove earlier fixed responses, including reminder, navigation and message handoffs.

Trace [MODEL-10 through MODEL-13](../ADAPTIVE_MODELS.md#android-voice-qualification) from qualification.ts through adaptive.ts and onDevice.ts into the speech pipeline. Follow remaining handler returns through finishReply and playback. Migrate direct strings to typed observations and preserve verified controls.

For [automatic free model selection](../ADAPTIVE_MODELS.md), keep the chosen engine and profile version attached to the turn. Pass validated state to the next engine at a safe boundary and ignore obsolete callbacks after a switch.

Apply [independent Android operation](../INTELLIGENCE.md#independent-android-use) to routing. Keep the conversation and tool plan on Android. Separate local inference, primary online inference and live retrieval. Preserve task identity, receipts and cancellation across network changes.

For [intelligence, natural voice and autonomous execution](../INTELLIGENCE.md), map each live turn from recognition or typed input through model selection, context, validated actions, observed results and speech. Restore the same task across Home, Chat, Activity and supported overlay handoffs.

Implement related routes through execution, voice feedback and recovery in [one connected batch](../IMPLEMENTATION_WORKFLOW.md). Reuse evidence for untouched paths. Include affected shared navigation, permissions and state transitions in the next integration check.

## Multiple requests in one turn

Route explicit local reads and public questions separately, even in a mixed request. Never pass an unresolved compound command to a search provider. Bind each result to the correct goal, sources, checked time and follow-up. Provide one spoken status across active work and retain individual interruption, correction, review and recovery. Follow [MULTI-01 through MULTI-05](../MULTITASKING.md) for concurrency, privacy and Android acceptance.

During [open-web voice research](../WEB_RESEARCH.md), carry stable source IDs from question through comparison, automatic answer, page handoff and return. Invalidate old results on correction. Unknown topics should still reach discovery.

## Connected route contract

Apply [LIVE-01 through LIVE-06](../ONLINE_FIRST.md) at every relevant entry. Carry the active turn, constraints, selected item, provider, source links, checked time and expiry from search through comparison, review, handoff and return. Invalidate obsolete results on correction. Restore uncertain writes as status checks. Keep browser acceptance and provider completion separate.

Source review at d671a73. Names below are files or handlers under mobile/personal. Catalog IDs describe desired coverage. They do not imply that each state already has a standalone route.

| Target | Existing entry points | Migration notes |
| --- | --- | --- |
| A01–A19 launch and setup | Signature.tsx, App.tsx | Current setup has welcome, personalize, voice and ready. Preserve skipped setup and stored preferences. Add a clear optional microphone test, connection handoff and return path. |
| B01–B03 Home and navigation | Signature.tsx, App.tsx, Dashboard.tsx, AssistantMenu.tsx | Move activity from the bell into the drawer. Keep quick settings and the camera, voice and keyboard actions reachable. |
| B04–B12 live voice | VoiceArt.tsx, VoiceStage.tsx, App.tsx, voiceTurns.ts | Preserve ArmanCompanion phase, level, progress, touch and reduced-motion inputs. Working covers several states. Derive any finer distinctions from the actual controller. |
| B13–B21 compose, vision and history | App.tsx, SharedText.tsx, onDevice.ts | Existing photo() captures and describes a shot. Design preview, retake, cancel and question entry explicitly. Keep keyboard focus, back behavior and session restore. |
| Screen C01–C16 tasks and routines | GoalCenter.tsx, goalRunner.ts, actionProgram.ts, RoutineList.tsx | Preserve clarification, approvals, scheduled work, concurrent steps, partial failures, verified results and retry. |
| D01–D13 communication | ContactBook.tsx, AppLibrary.tsx, MessagePicker.tsx, MessageCheck.tsx, MailConnections.tsx, mailbox.ts | Distinguish ambiguous contacts, drafts, approved handoff and provider result. Keep share edition limits. |
| E01–E14 agenda and memory | DayAgenda.tsx, EventComposer.tsx, TimeChoice.tsx, ReminderList.tsx, ReminderStudio.tsx, NoteBook.tsx, ChecklistScreen.tsx, PersonalDesk.tsx, MemoryLibrary.tsx | Cover meeting materials, editing, conflict resolution, confirm deletion and empty states. |
| F01–F15 settings | App.tsx, PhonePermissions.tsx, MailConnections.tsx, MobileEngine.tsx, DesktopLink.tsx | Keep voice, language, display size, assistant activation, provider access, offline mode, pairing and diagnostics discoverable. |
| G01–G10 Android surfaces | VoiceArt.tsx, App.tsx compact mode and native Android resources | Trace native launch, overlay service, widget and notification entry points. Verify grants and build edition before exposing controls. |

## Preserve navigation depth

The current menu declares 25 destinations including a conditional WhatsApp entry. The proposed drawer has fewer direct choices. Keep agenda, personal overview, meetings, notes, checklists, reminders and goals reachable through a grouped tools or day view. Expose contacts and installed apps through actions. Route permission recovery, display controls, voice, activation, local engine, desktop link and About through settings. Include search and Back. Recheck the source before implementing.

Shared styles live in design.ts and AssistantUI.tsx. Signature.tsx also hardcodes gradients and a 1,450 ms opening timeout. Audit these alongside native art and launch resources. Changing a palette alone leaves earlier visuals in place.

## New voice journeys

- H01–H02. Extend voiceTurns.ts, spokenIntent.ts and App.tsx around the current conversation. Existing voiceTurns.ts defines a 30-second follow-up window. Keep longer-lived task context separate from microphone lifetime.
- H03–H06. Inspect the existing backend/skills/web_research_skill.py provider policy and approval flow before deciding what can be shared with Android. App.tsx calls ArmanNews.headlines through NewsModule.kt for news feeds. Keep that narrow path. The inspected Android goalPlan.ts source list has no general web research operation. A desktop search skill does not establish working mobile search.
- I01–I12. Extend real planning, review and recovery paths in goalPlan.ts, goalRunner.ts and actionProgram.ts with a supported provider integration. Existing meeting-slot booking must remain distinct from purchasing a ticket. There is no verified ticket supplier or payment connection in this handoff.
- J01–J06. Audit assistant.ts SQLite personal.db, factStore.ts, personalFacts.ts, MemoryLibrary.tsx, goal persistence and onlineSession.ts. Preserve existing data and verify local retention, export, forget and temporary-mode boundaries before making privacy claims.

## Meeting reminder execution map

| Atlas state | Runtime path and access | Recovery and evidence needed |
| --- | --- | --- |
| B01, B05, B10, B13, E02 | App.tsx send → spokenIntent / voiceTurns → inspectCalendar → MeetingPrepModule.inspectOccurrence with calendar read access | conversation.checkpoint stores the occurrence key for location and lead follow-ups. Check mixed scripts, interruptions and revocation. |
| E06, DAY04, DAY06 | App.tsx reminder card and meetingReminder.ts → readOccurrence → Android calendar | Review the selected occurrence and both local times. A correction must replace only the draft. A moved event needs fresh review. |
| DAY07–09, E07 | processReminder → assistant.ts scheduleReminder → Expo Notifications with notification access → meetingReceipt / ReminderList | Confirm explicitly. Recheck after permission recovery, reject stale actions and read back the exact key after restart. A schedule entry cannot prove delivery. |

These are states in a conversation. DayAgenda and goalRunner also support batches which keep their own selection and approval. TemporaryChat has no tool interface.

B01, B13–15 and DAY06 share camera, voice and keyboard actions. IvoryStage owns live input. App.tsx switches between the conversation dock and a requested ChatComposer, with the draft kept in memory. Activity and Tools are available in the menu. On Shared, verify_draft_back.py checked reopening after Back and Close. The typed meeting runs covered IME dismissal on submit and review after restart. TalkBack focus order is still open.

### Permission recovery

On Home, listen checks microphone access. The recovery sheet can open ChatComposer without granting recording permission. A denied calendar lookup saves the specific field and occurrence in the pending phone action. On return, resumePhoneAction checks access before reading again. A blocked meeting reminder goes through recheckReminder before the user can approve the current times. See the [emulator checks](../../design/v6/BUILD.md#permission-recovery).

### Offline speech

Voice and language and the microphone error sheet use OfflineLanguagePanel → ArmanSpeech → OfflineRecognition.kt on Android 13+. The selected locale is mapped through spokenLocale. Hinglish uses en-IN for input. A check reads Android model state without recording. Only the download button starts a transfer. A success callback triggers a separate installed-language check. Android controls scheduling, storage and cancellation. No automatic switch to online speech follows a download failure.

## One WhatsApp reply

| Entry | Execution | State and recovery |
| --- | --- | --- |
| Full voice or typed rule | companionTurn → DeviceApps.automaticReply → MailPreview | One visible direct alert. Review expires in one minute. Stop and disconnect cancel permission. |
| Notification update | MailAlerts → MailPreview.incoming → reviewed Android RemoteInput | Require the same sender, package and shortcut. Hold sensitive or uncertain cases for review. Never retry a submission. |
| Status | Auto reply status or service notification | Keep names and message text out of durable status. Delivery needs separate evidence. |

## Travel search

I01–I11 use the reviewed trip in App.tsx. Keep the current search available without a provider. With an explicitly connected test service, bind selection, terms and approval to the reviewed trip. Use a separate encrypted attempt record before dispatch. Read status after interruption. No payment, password or OTP belongs in conversation.

For a route with several constraints, tripLanguage.ts keeps date, local time, class, people and total budget separate. A short correction changes the reviewed fields. The normal editions disclose missing live rail or flight inventory. A seat, baggage or refund question stays on the reviewed trip. “Search now” or the search button opens the reviewed query explicitly. A current Google result still cannot show provider acceptance.


| Entry | Execution | State and recovery |
| --- | --- | --- |
| Plan a trip, flight or train request | App.tsx → searchReview.ts → SearchReviewCard.tsx | Conversation checkpoint retains the travel details. A saved departure may fill an empty city. Require a specific response for ambiguous times. |
| Open the reviewed search | DeviceApps.openWebsite → browser | Submit one encoded search query. Search has no inventory, discount, reservation or payment authority. Retain the draft if launch fails. |

## Travel budget

| Entry | Execution | State and recovery |
| --- | --- | --- |
| B01 voice or keyboard | App.tsx → normalizeTurn → companionTurn → workbook draft | Collect named rupee costs. Allow a correction before any file write. |
| Save in a new folder | Choose workspace → Android tree grant → DeviceApps.voiceFile → VoiceFiles | Require the selected tree. Verify the bytes, folder and provider display name. Preserve the draft on access failure. |
| Open the result | Companion follow-up → Android document viewer | Require the verified copy and a current grant. Explain missing viewers. |

## Floating session

| Companion state | Runtime and access | Recovery |
| --- | --- | --- |
| B01 / app launch | App.tsx → DeviceApps.launch → Full FloatingAssistant when enabled and Android allows overlays | The destination can still open without the orb. Quit and Hide suspend following. |
| Orb and compact conversation | CompanionOrb → MainActivity floating panel → App.tsx Chat. Microphone permission is independent of overlay permission. | Restore the conversation checkpoint on recreation. Stop capture before minimizing or changing window. |
| Hidden, locked, dismissed | FloatingAssistant service and AssistantSpeech → React Native voice session | Cancel pending microphone starts and playback. Keep edge preferences separate from the current task. |

## Product comparison

App.tsx routes public offer requests to productReview.ts, shopSearch.ts, marketplace.ts and offerReview.ts. “Compare offers for [model and variant]” uses anonymous Mwmbl and Wiby discovery. Naming stores restricts the results. “Amazon aur Flipkart pe is phone ka best offer dekho” asks for missing model details first. Private clauses and account details stay out of the query. A search hit provides only a candidate link. The card shows access status, the exact destination and UTC check times.

For other eligible public product pages, PublicWeb.kt checks the site's robots rules and accepts bounded structured data from direct HTTPS responses. A single in-stock INR offer must match the requested model. Shipping needs one flat rate for India. A matching GTIN and comparable conditions allow a subtotal comparison. Separate terms cover delivery, seller, inventory, condition, expiry, fees, tax and discount eligibility where available. A subtotal cannot establish the final checkout amount.

The normal build has no approved Amazon India or Flipkart inventory connection. [Flipkart restricts automated collection](https://www.flipkart.com/pages/terms). Supplied public links and matching search hits remain unverified handoffs. “Open Flipkart search” explicitly opens a store search. “Show the second one” chooses the second listing. A bare “yes” does not open a page. The active comparison is held in memory. A selection expires after two minutes. Refresh checks the requested variant again. A changed price, seller, eligibility or other recorded term stops a verified listing handoff for review. Arman never submits a purchase.

“Shipping mila ke kitna?” and “How much including delivery?” recheck the same links. An unknown charge, condition or unmatched variant prevents an unconditional subtotal. The final amount and buyer eligibility still require the merchant.

## Public reference follow-ups

H03–06 accept typed or recognized public questions in App.tsx. The webTurn function in webResearch.ts keeps the current public topic and selection. The ArmanNews bridge in NewsModule.kt passes eligible reads to PublicWeb.kt. Explicit news uses the separate publisher adapter. Temporary chat remains local. Public terms go to the discovery services and the selected websites receive direct anonymous requests. The terms, passages, links, timestamps and selected index stay in the existing encrypted conversation checkpoint.

Discovery starts with [Mwmbl v2](https://developer.mwmbl.org/) on its anonymous plan of 1 request per second and 1,000 per month per IP. If coverage is weak, the app tries the [Wiby JSON interface](https://wiby.me/about/) and a refined Mwmbl search. No API credential or automatic paid tier is configured. The app limits each turn to three searches and seven page attempts within 30 seconds. A quota response stops further calls to that provider for the turn. Search results supply candidates only. The native client rejects redirects, credentials, nonpublic addresses and non-HTML page responses. It reads up to 1.6 MB per page without running scripts or using browser cookies.

The page comparison uses short matching passages from distinct site groups. It can identify overlapping terms and flag different measurements. It cannot establish publisher ownership, verify every condition or confirm inventory. “Which site said that?” repeats the selected finding and checked time. “Open the second source” requires a fresh matching passage and persists the selection before the DeviceApps handoff. “Check again” runs a new read. A failed refresh labels earlier results with their original times. Interrupting the active turn cancels pending reads. Hardware voice checks and typed emulator checks are tracked separately in the [handoff](../../HANDOFF.md).

Explicit Wikipedia lookups use App.tsx → researchTopic → research.ts publicLookup and the existing Wikipedia search endpoint. Only the requested public topic is sent. Results belong to the active conversation and can be stopped, refreshed or opened through Android. Keep spoken selections tied to that result list and its retrieval time. Excerpts from one publisher do not independently verify a current claim.

**[Voice coverage and delivery](../ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Extend the execution map with requested task, actual model, language, structured outcome, approval revision, playback and fallback reason. Start with reminder review and permission return, then cover handoffs, inbox and memory.

**[Conversation accuracy](../NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Record the prior and corrected target, actual reads, confirmed facts and next focus for each multi-turn path. Verify a pause produces no unintended forecast or external action.

**[Hinglish, memory and first response](../NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Follow each route through resolveQuestion to final read arguments, verified result and voice. Trace general discussion and ambiguous requests even when resolveContext returns no decision.
