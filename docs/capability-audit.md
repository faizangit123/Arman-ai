# Arman capability summary

**[Product vision](../GOAL.md#product-vision)** · [Architecture](INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection)

Use the [revision 181 comparison](PHONE_MODEL_CATALOGUE.md#independent-review-of-revision-181). For each service distinguish configured credentials, eligible free access, live generation, useful accepted text, heard speech and completed effects. Record false rejection, false acceptance and timeouts separately. Treat an incorrect rejection reason as a diagnosis gap. Keep simulated candidate reviews out of production rankings. Include matching and mismatched controls by language, service and question type. Track useful answers lost before playback.

Track the breadth of the assistant through the evidence matrix below. Test each capability alongside a nearby conversational request that must have no external effect.

## Evidence for VISION-08

Open targets for implementation. For each, link the actual entry point, authorization, outcome evidence, spoken response, failure recovery and any unsupported variant. Retain the detailed capability records below.

- [ ] Files and office work. Find a provider folder, create one with authority, edit a spreadsheet cell or formula, preserve other content, export a supported document and reopen the saved file. Track Word, Excel, PDF and presentation support separately.
- [ ] Device and communication. Launch the correct supported app, retain voice context and handle denial. Verify a scoped WhatsApp, message or email reply with isolated recipients and provider evidence. Include opt-out and duplicate prevention.
- [ ] Personal productivity. Reconcile a calendar conflict, a corrected reminder after restart, a project change and an authorized time block. Verify affected records independently.
- [ ] Learning and creativity. Answer an unfamiliar question, adapt the explanation to the learner, refine a draft after feedback and save a usable artifact when requested.
- [ ] Proactive help. Demonstrate an enabled monitoring rule, a meaningful change, quiet hours, deduplicated notification, pause, revocation and honest reporting of Android background limits.
- [ ] Combined use. Preserve separate progress and evidence across a live comparison, a file task and a delegated reply while receiving a spoken correction.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Link each capability to the production entry point, V6 screen, verified effect and spoken outcome. Distinguish implementation, simulation, device observation and remaining gaps. Report losses and silent turns alongside successes.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Record each capability’s actual inference path, corrected memory, planned branches, observed effects and final delivery. Distinguish an unnecessary clarification, a lost clause and an unresolved provider from successful execution.

For [natural conversation and implied requests](NATURAL_CONVERSATION.md), record implied reads recovered, unintended calls, clarification quality and verified effects. Separate model inference, validation, simulated evidence and observed device behavior. Multiple phrasings of one task count as one capability.

For [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), record each capability family, language, actual engine, raw decision, accepted arguments, dispatched target, receipt and spoken outcome. Show model-only and rules-only wins on paired cases. Keep families reached only by explicit command marked partial.

Audit [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) by entry point and family. Identify remaining keyword gates, synthetic commands and prewritten replies. Record observed model selection, unauthorized or wrong-target reads, grounding failures and whether the user heard the current generated answer once.

For [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), track each route by surface, language, task, profile revision, actual model, evidence type, generated reply, rejected attempts, unintended silence, audible result and receipt. Record bypasses as open work. Keep the [conversation inventory](NATURAL_CONVERSATION.md#remaining-conversation-routes) linked to the checklist.

For [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification), record the actual decision and reply model, recognizer, synthesis voice, output route, qualification scope, first audible phrase, interruption and receipt alignment. Flag legacy prose, muted fallback, language errors and missing hardware proof separately.

For [automatic free model selection](ADAPTIVE_MODELS.md), compare correct tool outcomes across feasible local models on the same held-out goals. Record the actual model, device, language, peak memory, time to speech and reason for each override. Do not count model variants as extra capabilities.

For [independent Android operation](INTELLIGENCE.md#independent-android-use), label evidence by environment. Distinguish phone offline, direct cellular or Wi-Fi, primary hosted inference and paired desktop. Only standalone physical runs can close the corresponding PHONE criteria.

Track [intelligence, natural voice and autonomous execution](INTELLIGENCE.md) as a target. For each unfamiliar request record the actual engine, tool selection, observable effect, correction, language, audio evidence and limitations. Keep tests of phrase matching separate from successful reasoning and action.

Follow [the implementation workflow](IMPLEMENTATION_WORKFLOW.md) when collecting evidence. Reuse a verified run for each outcome it actually demonstrates. Record changed inputs, affected capability IDs and missing evidence before deciding what to exercise again.

## MULTI-01 Android evidence ledger

These rows link observable outcomes to the [original device checks](../ASTRA_CHECKLIST.md#resume-record). Dates identify the recorded batch. All inputs were typed on isolated API 37 emulators. A simulator result without Android execution, another wording or another site does not add a capability. No physical speech or current inventory is implied. Rerun the named Python entry in mobile/personal with the matching normal review edition, test permissions and disposable profile described in [BUILD.md](../design/v6/BUILD.md).

| ID | Android entry and result | Access and failure boundary | Recorded device check · 19 December 2026 |
| --- | --- | --- | --- |
| C-001 | Home → Chat → find the next meeting and its room | Calendar read. Missing access resumes through Settings | Shared A4A2A367D2AF · verify_meeting_lookup_access.py |
| C-002 | Chat → correct the lead time and schedule one meeting reminder, verified after restart | Calendar and notification access. Changed events require review | Full AB2998628B3E and Shared FA0DE6889A1D · verify_meeting_reminder.py |
| C-003 | Chat → open an installed application and return | Android launch intent. Shared returns without an overlay | Shared E5F7B144C666 · verify_handoff.py |
| C-004 | Floating icon → compact request → expand and return with the same response | Full overlay grant. Denial leaves the activity usable | Full B7B3E5555923 · verify_handoff.py |
| C-005 | Chat → open a website in the system browser | Installed browser. Launch alone establishes no page content | Full B7B3E5555923 · verify_handoff_target.py |
| C-006 | Chat → open the granted workspace in DocumentsUI | Persisted tree grant. System UI can hide the overlay | Full B7B3E5555923 · verify_handoff_target.py |
| C-007 | Workspace → choose and retain an Android folder | Android document picker. Missing write access stops saving | Shared E5F7B144C666 · verify_workspace_grant.py |
| C-008 | Chat → create a Trips subfolder and a readable workbook with corrected cells | Granted workspace. Existing names create numbered copies | Shared E5F7B144C666 · verify_travel_budget.py |
| C-009 | Chat → reopen a stored workbook and verify the saved totals | Granted workspace. No installed spreadsheet viewer on this image | Shared E5F7B144C666 · verify_travel_budget.py |
| C-010 | Workspace → append a paragraph to a Word copy while retaining its heading and original | Granted workspace. Unsupported edits remain outside coverage | Shared E5F7B144C666 · verify_workspace_office.py |
| C-011 | Workspace → export a PDF and read the text independently | Granted workspace. Only the tested single-page output is verified | Shared E5F7B144C666 · verify_workspace_office.py |
| C-012 | Workspace → forget a persisted folder grant and stop later writes | Android tree release. External revocation remains open | Shared E5F7B144C666 · verify_workspace_disconnect.py |
| C-013 | Chat → prepare an editable rail itinerary and switch to a flight after restart | Local draft. No seats, fare or ticket confirmed | Full C416073B9A76 · verify_trip_review.py |
| C-014 | Chat → keep a keyboard draft through dismissal and reopen it | No microphone required. Unsent process-death recovery remains open | Shared A4A2A367D2AF · verify_draft_back.py |

This ledger currently covers 14 distinct observed outcomes. It remains incomplete. Compare later builds with their own evidence before carrying these results forward.

Audit [open-web voice research](WEB_RESEARCH.md) separately from headline feeds. Record dynamic discovery, page reading, source comparison, automatic playback and failed access per provider.

Classify [live capabilities](ONLINE_FIRST.md) by the strongest observed result per provider and edition. Distinguish connected retrieval, source comparison, browser launch, provider confirmation and offline recovery. For each unsupported outcome give the missing dependency. Track real microphone evidence independently from typed input.

This summary separates the existing Android 1.25.1 baseline from the [approved V6 target](../GOAL.md). The baseline describes the source and prior release records. No new app behavior was tested during design preparation.

| Area | Existing baseline | What still needs evidence in V6 |
| --- | --- | --- |
| Voice and conversation | Speech sessions, typed fallback and meeting follow-ups. Earlier virtual microphone checks covered clipped speech and a follow-up. | Natural corrections across tasks, physical interruption, recovery from silence and conversation continuity across surfaces. |
| Local data | The app uses SQLite for chat, memory and other records. Saved facts and task state also use device storage. | Upgrade existing records safely. Verify forget, export, restore, temporary sessions, user separation and limits on remote context. |
| Personal work | Calendar, meeting preparation, reminders, notes, lists, reviewed routines and resumable goals have existing paths. | Recheck each path, denial recovery, partial failure, restart and correct task receipts through the new UI. |
| Communication | Contact review, mail adapters and an Android handoff exist. Full edition includes supported notification replies and single-segment SMS. | Verify permission scope, destination, provider result and edition restrictions separately. A prepared draft is still a draft. |
| Research | Android has public web and named feed readers. Separate provider settings govern backend research. | The earlier Shared typed question produced attributed page evidence. Keep new Full and Shared checks, follow-ups, source failures and physical English and Hinglish speech open. |
| Booking and payment | Calendar scheduling is separate from commercial reservations. | No end-to-end ticket merchant, discount, payment or ticket issuance is verified. Use authorized test facilities and never charge a real account during testing. |
| Visuals and ambient UI | Earlier Android visuals, the native companion, widget and full-edition overlay have existing code. | Confirm the V6 renderer, character, safe areas, drag and hide, revocation, motion quality, resource use and accessibility on real devices. |
| Distribution | Earlier releases have full and sharing editions with a common app identity. Windows has its own installation path. | Preserve data, signing continuity and edition boundaries. Test an actual upgrade and inspect each package before release. |

## V6 changes under review

- Flight and rail reviews keep departure, destination, local date, time, travellers, travel class and a whole-rupee total budget. Mode changes discard incompatible classes. Opening Google is a query handoff. No seat, current fare, merchant checkout, reservation, payment or ticket is verified by that action.

- Full binds a one-time WhatsApp reply to the reviewed Android profile, app, direct shortcut and sender. A changed alert, private screen, missing status channel, detected question or sensitive wording can stop the rule for review. This is a conservative text filter with limited vocabulary. Only a generic result is kept after the process ends. The [Kotlin test double](../design/v6/BUILD.md#one-whatsapp-reply) cannot establish recipient delivery.

- Voice and language checks the selected Android offline recognition language. A queued download still needs installation verification. Checking or downloading a model does not initiate listening.
- Travel budgets accept transport, lodging, food and other amounts in INR. Arman computes the total at export. This is a numeric snapshot and needs another correction in Arman to recalculate it. A new copy stays in the selected Android workspace. Drafts and reopen references are in memory for ten minutes. Unknown or changed copies cannot supply a verified readback.
- [Product comparison](mobile-v2/ROUTES.md#product-comparison) now includes query discovery, product metadata checks, explicit merchant handoffs and refresh before opening. Host tests cover changed price, variant, access, interruption and unknown charges. No connected merchant inventory or eligibility has been verified. Amazon and Flipkart remain handoff-only without approved access.
- On API 37 Full, Clock and a reserved browser URL opened with the enabled orb. The system file picker hid overlays. Arman returned through the service notification.

- For a selected timed meeting, ask “Pandrah minute pehle yaad dila dena”, then “Actually thirty”. Confirm the reviewed time once. “Check my meeting reminders” reads the Android schedule. The check cannot establish notification delivery.
- Camera, voice and keyboard share a dock. Spoken corrections can interrupt a meeting review. Audio quality and playback timing need a physical device.
- “Look up Bengaluru” requests Wikipedia search excerpts. Try “read source two”, “open the second article”, “compare sources” or “refresh sources”. Retrieval time refers to the search. Excerpts can be incomplete, and multiple Wikipedia articles share a publisher. After 15 minutes, follow-ups flag possible staleness. No new merchant, payment or paid service was added.

## Evidence and next steps

- [Earlier capability records, including Windows](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/docs/capability-audit.md) and [release observations](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/HANDOFF.md) preserve prior limitations and results. Use them for a specific historical question.
- [Existing Android entry points](mobile-v2/ANDROID_ENTRY_POINTS.md) and [V2 routes](mobile-v2/ROUTES.md) connect current behavior to planned work.
- [Acceptance checks](mobile-v2/ACCEPTANCE.md) define the evidence to collect. Update a row only with the source revision, test environment, edition, outcome and open limitations. Keep secrets and personal data out of the record.

## MODEL-09 conversation route audit

All routes below remain open. The common app path includes keyboard, recognition results and compact mode. The current evidence is host testing with simulated ports or local workstation inference. No Android engine, independent audio timing, physical caption alignment or recipient delivery has been established for these changes.

| Entry and family | Current integration | Remaining evidence and bypasses |
| --- | --- | --- |
| Home, setup, voice preview | Period, preferences, stage and playback eligibility feed local generation. No return replay queue. | Recheck unsupported names and Hindi or Hinglish wording, interruption, reentry and muted startup. |
| Chat, speech and compact mode | Registry decision, bounded local generation, typed observation validation and one repair attempt. Interface-only data stays out of conversational history. | Legacy command dispatch, manual review paths, partial speech, translated requests, language switching and overlay continuity. |
| Web research, Wikipedia and news | Exact attributed passages from current checked items. Source cards retain links and original check times. | Test independent live sources, contradictory pages, publisher errors, lists, article refresh, stale data and source-specific follow-ups. Legacy group summaries still need migration. |
| Trips, forecasts and reminders | Revised plan before dependent reads, typed findings, verified reminder stage and receipt. | Calendar ambiguity, complex revisions, unavailable inventory explanation and measured speech. No live fare provider verification. |
| Offers and payment | Refreshed listing status, named seller and shipping subtotal with unknown charges. | Complete multi-seller explanation, scoped eligibility, changed variants and handoff recovery. No payment was attempted. |
| Workbook and files | Scoped comparison with exact metric, periods, ties and amount. | Clarification across omitted metrics, other file edits, save receipts and protected file scope. |
| Android apps, communications and navigation | Current-turn reviewed phone proposals, selected receipt stages and explicit handoff status. | Legacy drafts, mailbox operations, contact resolution, settings, native status strings, queue resume and confirmation handling. |
| Failure and task recovery | Local generation for selected denial, interruption and failure states. Explicit interface detail when no validated answer exists. | Retire remaining handler prose, including task status, checklist, photo, calendar, saved memory and error branches. Verify each withheld and generated clause against the exact receipt. |

## MODEL-13 calendar and communication draft

| Entry | Evidence and boundaries | Still open |
| --- | --- | --- |
| Calendar form, goal time slot, conversation and permission return | Typed future draft, explicit recovery, changed time requires fresh conflict review. Native verification distinguishes an identical event from a new insert. Host tests cover relative dates across midnight, conflict override, stale approval and anchored wording. | Real local provider read-back on both editions, missing permission, observed utterances in three registers, corrections and floating handoff. |
| SMS, phone, WhatsApp and email review | Typed controls bind the visible review. A generic agreement cannot approve contact. Readback is verbatim on explicit request. Follow-ups require the original mailbox and matching target before and after local generation. Queued mail has a different observation from provider acceptance. | Physical review, cancellation, permission loss, changed destination and speech timing. No call, submission or recipient delivery test. |

Six host simulations extract the actual review handlers from App.tsx into a VM with mock stores, calendar, permission checks and communication ports. They check approval consumption, changed conflicts, uncertain results, stale addressees, double taps, explicit readback, permission interruption and follow-up scope. They cannot demonstrate delivery, real provider use or audible results.

After this migration the same inspection found 487 prose-bearing returns in 55 files, 205 in App.tsx and 87 in resolveQuestion. The three literal send sites and remaining adapter returns need individual review. Counts include interface labels. None are a physical speech pass.

### Device evidence tools

On an authorized ARM64 test phone with the listening review visible, `python -B verify_listener_panel.py SERIAL` in mobile/personal inspects a single foreground panel. It never starts speech, records audio or grades the listener check. It can only corroborate displayed stages during connected diagnostics. Confirm PC-off use separately. On a blank disposable emulator, `verify_draft_review.py` checks typed draft editing and recovery before dismissal. It requests no send, recipient delivery or composer handoff. Neither probe has recorded a device result for this revision.

## MODEL-13 static inventory and evidence limits

Run `node verification/voiceRoutes.mjs` in mobile/personal for grouped counts. Add `--locations` to inspect individual call sites. The voice trial draft included 519 return statements containing prose across 55 TypeScript files. App.tsx accounted for 236, including 109 inside resolveQuestion, 13 in mailboxRequest and 11 in resumePhoneAction. This is a conservative inspection list. It includes UI-only text and some metadata. A match cannot establish that a response was spoken. The native speech bridge has one Android synthesis call. Its previous fixed background acknowledgement has been removed.

The isolated worksheet trial now measures decision and response model use separately and compares preflight and playback voice paths. Physical evidence is still missing for English, Hindi and Hinglish on the main screen, floating surface and return from another app. Host tests reject changed routes, interrupted or missing playback, invalid output, timing alone and a superseded turn. Unreviewed claims, missing physical audio, non-worksheet trial coverage and the legacy branches in the table above remain open.

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Track each route from intent to verified effect and voice delivery. Audit reminder approval, permissions, memory, name changes, navigation, travel, web handoff and email or WhatsApp summaries. Record remaining scripted replies and unexpected silence independently of tool success.

**[Conversation accuracy](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Track false acceptance, false rejection, lost context and wrong-target reads per route. Include withheld replies and distinguish deliberate mute from delivery failure. Audit app and overlay separately.

**[Hinglish, memory and first response](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Audit direction, speaker, task scope, follow-up target, time to useful audio, rejected wording and recovery for each language. Include unsupported and silent outcomes in the totals.
