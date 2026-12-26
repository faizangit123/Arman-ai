# Android V2 acceptance checks

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../INTELLIGENCE.md#automatic-provider-and-model-selection)

First trace an authorized live question through the actual Android voice handler. Verify provider identity, a useful Hinglish reply, synchronized captions and interruption. Repeat on the second approved service with a different public question. Check revocation, quota and offline recovery. Prove actual device effects separately from simulation. Pair natural on-topic answers with fluent wrong-topic ones. Listen for the corrected meaning after a follow-up. Keep simulated cases separate from real voice evidence.

Follow a new multi-task request from microphone to evidence and spoken outcome. Change language and revise one part. Check person and object binding, negative constraints, actual tool effects and interruption. Count fluent speech separately from useful English fallbacks.

**[Voice-first execution](../NATURAL_CONVERSATION.md#voice-first-execution)** Require one corrected reminder after restart, a live result with its exact source and an interruption that stops audio. Record actual observed app, floating and return states against the V6 matrix.

**[Reasoning, memory and dynamic tasks](../REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Verify the corrected subject and actor across a language switch. Exercise scoped cancellation, an unanswered branch and a late result through each retained entry point.

Verify [natural conversation and implied requests](../NATURAL_CONVERSATION.md) with unseen speech, changed context and matched negative cases. Capture which tools actually ran, which effects were withheld and what the user heard. Keep typed results separate from real audio evidence.

Require [LLM-01 through LLM-05](../NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) for conversational acceptance. Compare new multilingual turns with and without model proposals, verify the corrected argument used by the real handler, and capture the actual spoken outcome on Android. Keep per-language failures visible.

Apply [LLM-06 through LLM-10](../NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) at release review. Reject conversational bypasses, static replies presented as generated speech, unrelated private reads and obsolete target dispatch. Verify everyday conversation and errors on physical Android with the PC off.

Require [MODEL-06 through MODEL-09](../ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) across English, Hindi and Hinglish. Demonstrate the actual automatic engine after restart, check a fallback and verify a spoken correction. Legacy fixed text and unintended silence fail conversational acceptance.

Under [MODEL-10 through MODEL-13](../ADAPTIVE_MODELS.md#android-voice-qualification), reject text-only promotion, callbacks counted as audible proof, mismatched voice profiles and unintended silence. Require a physical cold-start voice turn, an interruption and a safe fallback.

Add [automatic free model selection](../ADAPTIVE_MODELS.md) to the Android review matrix. Compare different memory conditions on the same handset, switch during a corrected task, verify restart after a failed upgrade and confirm actual speech on both supported editions.

Add [independent Android operation](../INTELLIGENCE.md#independent-android-use) to the physical test matrix. Check both editions with the PC off, no server configured, first on cellular and then offline after setup. Record actual speech, local effects, direct retrieval and duplicate-free recovery separately.

Apply [intelligence, natural voice and autonomous execution](../INTELLIGENCE.md) to both editions. Include unseen paraphrases, real voice input, interruption during an answer, mid-task correction, denied access and verified completion after restart. Record evidence for each stage separately.

Use [the verification workflow](../IMPLEMENTATION_WORKFLOW.md) to group checks by changed route and artifact. Run focused checks for immediate risks and retain the full required acceptance matrix at integration milestones. A stalled device check stays open while independent work proceeds.

Exercise [open-web voice research](../WEB_RESEARCH.md) with unseen topics and dynamically discovered domains. Verify the user hears the answer without another command. Record real speech separately from connected text.

## Connected Android acceptance

Use the [evidence matrix](../ONLINE_FIRST.md#live-09--prove-each-outcome-separately). For the same request, verify a fresh online answer, network loss, an accurately labeled fallback and a new read after reconnection. Correct a detail while retrieval is pending. Confirm only the latest result is spoken. Check separate shopping, rail and flight sources. Measure caption alignment and interruption on hardware. Rotate and resize during each critical state.

Record source revision, edition, device, OS, viewport, insets, text scale, reference version and what was actually observed. These are proposed checks, with no V2 passes recorded yet.

## Visual comparison

- Compare the app with the original 9:16 reference, then check adaptation targets at 360 × 640, 412 × 892, 432 × 960, 600 × 960 and 892 × 412 dp. Only score fidelity against owner-approved exports. Mark unapproved adaptations as layout checks. Use the actual available app window and system insets. Do not equate file pixels with dp.
- Match the same state and animation time. Check silhouette, eye centers, sphere placement, logo, title baseline, dock, shadow and corner radii. Mask only dynamic content and OS-owned pixels. Document remaining differences.
- Verify large text, TalkBack order, minimum 48 dp action targets, sufficient contrast and a reduced-motion path. No clipped buttons, fake status bars, full-screen screenshot controls or distorted character.
- Exercise idle, listening, speaking, interruption and task states using actual signals. Confirm GPU startup, low-memory fallback, resource release and session recovery on a physical phone.

## Check timing and earlier automation

Run focused checks while changing a risky permission, persistence or transaction path. Batch general checks after a complete interaction works. The Android workflow runs Node 24, npm ci, type checking and host tests for applicable paths. A documentation-only change does not trigger its normal Android path filters.

The existing verify_design.py and verify_motion.py target earlier labels, navigation and character placement. When migrating those screens, update affected selectors and sampling regions alongside the UI. Retain checks for keyboard fallback, permission behavior, visible motion and reduced motion. Run device scripts on disposable test profiles with synthetic data. Keep screenshots containing private art outside public CI.

## Functional checks

1. Install fresh, skip voice setup, type, grant voice access later and reopen. Verify that setup and permission prompts do not repeat unnecessarily. Revoke permission, recover and resume the intended action.
2. Test camera cancellation, denial, preview and retake. Check typing, rotation, system Back and restoration.
3. Interrupt speech on a handset. Verify stop, continued context, silence recovery and accessible transcript. Separate emulator and physical-device evidence.
4. Select among duplicate contacts. Edit a draft, decline it, then exercise an authorized test action with a controlled recipient. Check real receipts, failure, retry and restart without duplicate side effects.
5. Verify meetings, memory, reminders, notes and routines through create, edit and restart. Check offline behavior, expired accounts and partial task failure.
6. Test full and share variants independently. Verify overlay consent, drag, hide, reopen, keyboard avoidance and revocation. Confirm unsupported capabilities stay unavailable.
7. From mobile/personal run npm run typecheck and npm test after installing the locked dependencies in a compatible environment. Run existing Android packaging and upgrade checks for a release candidate. Preserve signing, data and edition boundaries. Record failures explicitly.

## End-to-end voice acceptance

- Run the meeting and reminder journey in PLAN.md. Verify one reminder survives reopening and no reminder is scheduled after refusal. Check the selected occurrence again after a calendar change.

- Say “Find me a ticket to Dubai next Friday,” then “after six in the evening,” “the second one,” “check for discounts” and “actually Saturday.” Keep the trip, update the date, invalidate the older offer and verify a fresh total. Restart mid-task and resume without charging.
- Use a real current public question. Open supporting sources and verify timestamps. Repeat with lost network and a depleted free quota. Show the real limitation.
- Exercise provider-approved test checkout or a sandbox with no real charge. Cover explicit voice approval, refusal, stale approval, changed fees, interrupted authentication, duplicate taps and timeout after submission. Reconcile with the provider before retry. Never call a sandbox outcome a live purchase.
- Save a preference, correct it by voice, relaunch, forget it and verify derived lookups no longer return it. Verify temporary sessions leave no chat or fact history after restart. Review request payloads and logs using synthetic data. Distinguish on-device storage from information sent to enabled providers.

**[Voice coverage and delivery](../ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Exercise plan, chat, short and document turns in all three language modes. Check speech intent, correct facts, single delivery, interruption and continuity after process restart. Record missing physical checks explicitly.

**[Conversation accuracy](../NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Pair valid clarifications with near misses in all three languages. Test corrected targets, ambiguous values, pauses, late results, conversational wording, interruptions and intentional silence.

**[Hinglish, memory and first response](../NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Exercise code-switching, missing arrival details, a sender asking for progress and an unrelated question after a document. Verify the actual reply, target and audio timing.
