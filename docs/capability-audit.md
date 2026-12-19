# Arman capability summary

For [natural conversation and implied requests](NATURAL_CONVERSATION.md), record implied reads recovered, unintended calls, clarification quality and verified effects. Separate model inference, validation, simulated evidence and observed device behavior. Multiple phrasings of one task count as one capability.

For [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), record each capability family, language, actual engine, raw decision, accepted arguments, dispatched target, receipt and spoken outcome. Show model-only and rules-only wins on paired cases. Keep families reached only by explicit command marked partial.

Audit [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) by entry point and family. Identify remaining keyword gates, synthetic commands and prewritten replies. Record observed model selection, unauthorized or wrong-target reads, grounding failures and whether the user heard the current generated answer once.

For [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), track each route by surface, language, task, profile revision, actual model, evidence type, generated reply, rejected attempts, unintended silence, audible result and receipt. Record bypasses as open work. Keep the [conversation inventory](NATURAL_CONVERSATION.md#remaining-conversation-routes) linked to the checklist.

For [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification), record the actual decision and reply model, recognizer, synthesis voice, output route, qualification scope, first audible phrase, interruption and receipt alignment. Flag legacy prose, muted fallback, language errors and missing hardware proof separately.

For [automatic free model selection](ADAPTIVE_MODELS.md), compare correct tool outcomes across feasible local models on the same held-out goals. Record the actual model, device, language, peak memory, time to speech and reason for each override. Do not count model variants as extra capabilities.

For [independent Android operation](INTELLIGENCE.md#independent-android-use), label evidence by environment. Distinguish phone offline, direct cellular or Wi-Fi, optional hosted inference and paired desktop. Only standalone physical runs can close the corresponding PHONE criteria.

Track [intelligence, natural voice and autonomous execution](INTELLIGENCE.md) as a target. For each unfamiliar request record the actual engine, tool selection, observable effect, correction, language, audio evidence and limitations. Keep tests of phrase matching separate from successful reasoning and action.

Follow [the implementation workflow](IMPLEMENTATION_WORKFLOW.md) when collecting evidence. Reuse a verified run for each outcome it actually demonstrates. Record changed inputs, affected capability IDs and missing evidence before deciding what to exercise again.

Audit [open-web voice research](WEB_RESEARCH.md) separately from headline feeds. Record dynamic discovery, page reading, source comparison, automatic playback and failed access per provider.

Classify [live capabilities](ONLINE_FIRST.md) by the strongest observed result per provider and edition. Distinguish connected retrieval, source comparison, browser launch, provider confirmation and offline recovery. For each unsupported outcome give the missing dependency. Track real microphone evidence independently from typed input.

This summary separates the existing Android 1.25.1 baseline from the [approved V6 target](../GOAL.md). The baseline describes the source and prior release records. No new app behavior was tested during design preparation.

| Area | Existing baseline | What still needs evidence in V6 |
| --- | --- | --- |
| Voice and conversation | Speech sessions, typed fallback and meeting follow-ups. Earlier virtual microphone checks covered clipped speech and a follow-up. | Natural corrections across tasks, physical interruption, recovery from silence and conversation continuity across surfaces. |
| Local data | The app uses SQLite for chat, memory and other records. Saved facts and task state also use device storage. | Upgrade existing records safely. Verify forget, export, restore, temporary sessions, user separation and limits on remote context. |
| Personal work | Calendar, meeting preparation, reminders, notes, lists, reviewed routines and resumable goals have existing paths. | Recheck each path, denial recovery, partial failure, restart and correct task receipts through the new UI. |
| Communication | Contact review, mail adapters and an Android handoff exist. Full edition includes supported notification replies and single-segment SMS. | Verify permission scope, destination, provider result and edition restrictions separately. A prepared draft is still a draft. |
| Research | Android has a native headline reader. The backend offers a separately configured web research skill with provider controls. | General live Android search, source retrieval, current prices and follow-up comparisons need their own integration and verification. |
| Booking and payment | Calendar scheduling is separate from commercial reservations. | No end-to-end ticket merchant, discount, payment or ticket issuance is verified. Use authorized test facilities and never charge a real account during testing. |
| Visuals and ambient UI | Earlier Android visuals, the native companion, widget and full-edition overlay have existing code. | Confirm the V6 renderer, character, safe areas, drag and hide, revocation, motion quality, resource use and accessibility on real devices. |
| Distribution | Earlier releases have full and sharing editions with a common app identity. Windows has its own installation path. | Preserve data, signing continuity and edition boundaries. Test an actual upgrade and inspect each package before release. |

## V6 changes under review

- Flight and rail reviews keep departure, destination, local date, time, travellers, travel class and a whole-rupee total budget. Mode changes discard incompatible classes. Opening Google is a query handoff. No seat, current fare, merchant checkout, reservation, payment or ticket is verified by that action.

- Full binds a one-time WhatsApp reply to the reviewed Android profile, app, direct shortcut and sender. A changed alert, private screen, missing status channel, detected question or sensitive wording can stop the rule for review. This is a conservative text filter with limited vocabulary. Only a generic result is kept after the process ends. The [Kotlin test double](../design/v6/BUILD.md#one-whatsapp-reply) cannot establish recipient delivery.

- Voice and language checks the selected Android offline recognition language. A queued download still needs installation verification. Checking or downloading a model does not initiate listening.
- Travel budgets accept transport, lodging, food and other amounts in INR. Arman computes the total at export. This is a numeric snapshot and needs another correction in Arman to recalculate it. A new copy stays in the selected Android workspace. Drafts and reopen references are in memory for ten minutes. Unknown or changed copies cannot supply a verified readback.
- [Product comparison](mobile-v2/ROUTES.md#product-comparison) checks public Amazon India and Flipkart links supplied by the user. Host tests use fixtures for single in-stock offers in INR, countrywide shipping, price differences and an unavailable source. A matching identifier and comparable shipping are required for ranking. Live availability, account-specific eligibility, final price and checkout need separate evidence.
- On API 37 Full, Clock and a reserved browser URL opened with the enabled orb. The system file picker hid overlays. Arman returned through the service notification.

- For a selected timed meeting, ask “Pandrah minute pehle yaad dila dena”, then “Actually thirty”. Confirm the reviewed time once. “Check my meeting reminders” reads the Android schedule. The check cannot establish notification delivery.
- Camera, voice and keyboard share a dock. Spoken corrections can interrupt a meeting review. Audio quality and playback timing need a physical device.
- “Look up Bengaluru” requests Wikipedia search excerpts. Try “read source two”, “open the second article”, “compare sources” or “refresh sources”. Retrieval time refers to the search. Excerpts can be incomplete, and multiple Wikipedia articles share a publisher. After 15 minutes, follow-ups flag possible staleness. No new merchant, payment or paid service was added.

## Evidence and next steps

- [Earlier capability records, including Windows](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/docs/capability-audit.md) and [release observations](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/HANDOFF.md) preserve prior limitations and results. Use them for a specific historical question.
- [Existing Android entry points](mobile-v2/ANDROID_ENTRY_POINTS.md) and [V2 routes](mobile-v2/ROUTES.md) connect current behavior to planned work.
- [Acceptance checks](mobile-v2/ACCEPTANCE.md) define the evidence to collect. Update a row only with the source revision, test environment, edition, outcome and open limitations. Keep secrets and personal data out of the record.
